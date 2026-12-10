import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/components/xray/xray-types";
import { enforceIpRateLimit, guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { AI_DEADLINES } from "@/lib/llm-deadlines";
import { classifyCheckupInput } from "@/lib/checkup-input-fit";
import {
  askPreMortem,
  generateCheckupQuestions,
  normalizeDecision,
  planPreMortem,
  PreMortemError,
} from "@/lib/pre-mortem-live";
import { allLocalDefinitions } from "@/components/pre-mortem/checkup-content";
import { validateLocalDefinition } from "@/components/pre-mortem/checkup-schema";
import {
  JOURNEY_CONSTANTS,
  parseJourneyRequest,
  type JourneyEventData,
  type JourneyStreamEvent,
} from "@/components/pre-mortem/journey-schema";
import { loadPersonalContext } from "@/lib/personal-context-loader";
import { resolveJourneyCatalog } from "@/lib/decision-journey-catalog";
import { buildModelSources, resolveJourneySources } from "@/lib/decision-journey-sources";
import {
  evaluateCustomMoveLive,
  generateJourneyEvents,
  generateNextLiveStation,
} from "@/lib/decision-journey-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const HEADERS = { "Cache-Control": "private, no-store" };
const MAX_BODY = 6000;
const MAX_STEP_BODY = 64000;

/** A 表：人工预写内容在构建/提交前校验，任何一句不合格都阻止上线（不静默回落）。 */
const LOCAL_CONTENT_ERRORS: string[] = [];
for (const [name, definition] of Object.entries(allLocalDefinitions())) {
  LOCAL_CONTENT_ERRORS.push(...validateLocalDefinition(definition, name));
}
if (LOCAL_CONTENT_ERRORS.length > 0) {
  throw new Error("CHECKUP_LOCAL_CONTENT_INVALID: " + LOCAL_CONTENT_ERRORS.slice(0, 8).join(" | "));
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanLine(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/** sessionId 只做形态收敛，不做任何业务解释；迟到响应由客户端按它丢弃。 */
function cleanSessionId(value: unknown): string {
  return typeof value === "string" ? value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) : "";
}

function sanitizeEvidence(raw: unknown): Array<{ quote: string; authorName: string | null }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ quote: string; authorName: string | null }> = [];
  for (let i = 0; i < raw.length && out.length < 3; i++) {
    const item = raw[i];
    if (!record(item)) continue;
    const quote = cleanLine(item.quote, 300);
    if (quote.length < 6) continue;
    out.push({
      quote,
      authorName: typeof item.authorName === "string" ? cleanLine(item.authorName, 40) || null : null,
    });
  }
  return out;
}

export async function POST(request: NextRequest) {
  const inputFitDeadline = Date.now() + AI_DEADLINES.inputFitServer;
  let locale: Locale = "zh";
  try {
    await guardJsonPost(request, { rateBucket: "ingress" });

    if (Number(request.headers.get("content-length") || 0) > MAX_STEP_BODY) {
      throw new PreMortemError("REQUEST_TOO_LARGE", 413, "请求体积过大，请精简后重试。");
    }
    const rawBody = await readRequestText(request, MAX_STEP_BODY);
    if (Buffer.byteLength(rawBody, "utf8") > MAX_STEP_BODY) {
      throw new PreMortemError("REQUEST_TOO_LARGE", 413, "请求内容过长，请精简后重试。");
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      await enforceIpRateLimit(request, "ip");
      throw new PreMortemError("INVALID_JSON", 400, "请求格式有误，请重试。");
    }
    if (!record(body)) {
      await enforceIpRateLimit(request, "ip");
      throw new PreMortemError("INVALID_JSON", 400, "请求参数需为 JSON 对象。");
    }

    const mode = typeof body.mode === "string" ? body.mode : "";
    const hasEnContentLocale = body.contentLocale === "en";
    locale = body.locale === "en" || (mode.startsWith("journey") && hasEnContentLocale) || hasEnContentLocale ? "en" : "zh";
    const isEn = locale === "en";

    await enforceIpRateLimit(request, mode === "journey_warm" ? "warm" : "ip");

    if (mode !== "journey_custom_eval" && mode !== "journey_step" && rawBody.length > MAX_BODY) {
      throw new PreMortemError(
        "REQUEST_TOO_LARGE",
        413,
        isEn ? "Request payload is too large; please shorten and retry." : "请求内容过长，请精简后重试。",
      );
    }

    if (mode === "input_fit") {
      const decision = normalizeDecision(body.decision, locale);
      const classification = await classifyCheckupInput(decision, locale, inputFitDeadline, request.signal);
      return NextResponse.json({ kind: "input_fit", classification }, { headers: HEADERS });
    }

    if (mode === "journey_warm") {
      try {
        const decision = normalizeDecision(body.decision, locale);
        await resolveJourneySources(decision, { timeoutMs: 14000, warm: true });
      } catch (error) {
        if (error instanceof ServerPolicyError) throw error;
        /* 仅静默预热知乎素材，任何失败均不影响主链路 */
      }
      return NextResponse.json({ ok: true }, { headers: HEADERS });
    }

    if (mode === "journey") {
      // 第二部分：独立解析 contentLocale（不沿用旧分支的 body.locale 变量），SSE 分阶段返回。
      // 旧 questions / plan / ask / classify 分支一行不动。
      const forceRetry = body.retry === true || body.force === true;
      const parsed = parseJourneyRequest(body);
      if (!parsed.value) {
        throw new PreMortemError(
          "INVALID_JOURNEY_REQUEST",
          400,
          isEn ? "Journey request could not be validated." : "推演请求未通过校验，请重试。",
        );
      }
      const journeyRequest = parsed.value;
      const personalContext = await loadPersonalContext(request, body, journeyRequest.decision);
      const startedAt = Date.now();
      const upstream = new AbortController();
      const onUpstreamAbort = () => upstream.abort();
      request.signal.addEventListener("abort", onUpstreamAbort, { once: true });
      const encoder = new TextEncoder();
      let seq = 0;
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const write = (text: string) => {
            try { controller.enqueue(encoder.encode(text)); } catch { /* 客户端已断开 */ }
          };
          const send = (data: JourneyEventData) => {
            const event: JourneyStreamEvent = {
              ...data,
              schemaVersion: 1,
              sessionId: journeyRequest.sessionId,
              requestId: journeyRequest.requestId,
              contentLocale: journeyRequest.contentLocale,
              seq: ++seq,
            } as JourneyStreamEvent;
            write(`data: ${JSON.stringify(event)}\n\n`);
          };
          write(": journey-stream-open\n\n");
          try {
            const collection = await resolveJourneySources(journeyRequest.decision, {
              signal: upstream.signal,
              timeoutMs: 15000,
              forceRefresh: forceRetry,
            });
            const modelSources = buildModelSources(collection.candidates, journeyRequest.decision);
            const generator = generateJourneyEvents({
              request: journeyRequest,
              personalContext,
              catalog: collection.catalog,
              modelSources,
              candidates: collection.candidates,
              stoppedBy: collection.stoppedBy,
              signal: upstream.signal,
              deadline: startedAt + JOURNEY_CONSTANTS.PREFETCH_WALL_TIMEOUT_MS,
              degradations: collection.degradations,
            });
            for await (const data of generator) send(data);
          } catch (err) {
            if (!upstream.signal.aborted) {
              const code = err instanceof ServerPolicyError ? err.code : "NETWORK";
              send({ type: "error", code });
            }
          } finally {
            try { controller.close(); } catch { /* 已关闭 */ }
            request.signal.removeEventListener("abort", onUpstreamAbort);
          }
        },
        cancel() { upstream.abort(); },
      });
      return new Response(stream, {
        headers: {
          ...HEADERS,
          "Content-Type": "text/event-stream; charset=utf-8",
          "X-Accel-Buffering": "no",
        },
      });
    }

    if (mode === "journey_custom_eval") {
      const contentLocale = body.contentLocale === "en" ? "en" : "zh";
      const customLocale: Locale = contentLocale === "en" || isEn ? "en" : "zh";
      const decision = normalizeDecision(body.decision, customLocale);
      const customText = cleanLine(body.customText, 80);
      if (customText.length < 2) {
        throw new PreMortemError(
          "INVALID_CUSTOM_MOVE",
          400,
          customLocale === "en"
            ? "Please write down your next move first."
            : "请先写下你的下一步打算。",
        );
      }
      const family = body.family === "general" ? "general" : "resource";
      const chipLv = (v: unknown) => (v === "wide" || v === "tight" || v === "depleted" ? v : "tight");
      const rawChips = record(body.currentChips) ? body.currentChips : {};
      const nextStations = Array.isArray(body.availableNextStations)
        ? body.availableNextStations
            .filter(record)
            .slice(0, 6)
            .map((s) => ({
              id: cleanLine(s.id, 80),
              timeLabel: cleanLine(s.timeLabel, 80),
              situation: cleanLine(s.situation, 200),
            }))
        : [];
      const evalResult = await evaluateCustomMoveLive({
        personalContext: await loadPersonalContext(request, body, decision),
        decision,
        family,
        contentLocale,
        stationTimeLabel: cleanLine(body.stationTimeLabel, 80),
        stationSituation: cleanLine(body.stationSituation, 220),
        stationRisk: cleanLine(body.stationRisk, 100),
        customText,
        currentChips: {
          runway: chipLv(rawChips.runway),
          window: chipLv(rawChips.window),
          stamina: chipLv(rawChips.stamina),
        },
        availableNextStations: nextStations,
        clientCatalog: await resolveJourneyCatalog(decision, body.sourceCatalog),
        signal: request.signal,
      });
      return NextResponse.json(evalResult, { headers: HEADERS });
    }

    if (mode === "journey_step") {
      const contentLocale = body.contentLocale === "en" ? "en" : "zh";
      const stepLocale: Locale = contentLocale === "en" || isEn ? "en" : "zh";
      const decision = normalizeDecision(body.decision, stepLocale);
      const family = body.family === "general" ? "general" : "resource";
      const stepIndex = typeof body.stepIndex === "number" && Number.isInteger(body.stepIndex) ? Math.min(4, Math.max(2, body.stepIndex)) : 2;
      const rawChips = record(body.currentChips) ? body.currentChips : {};
      const chipLv = (v: unknown) => (v === "wide" || v === "tight" || v === "depleted" ? v : "tight");
      const priorVisits = Array.isArray(body.priorVisits)
        ? body.priorVisits.filter(record).slice(0, 4).map((v) => ({
            stationId: cleanLine(v.stationId, 80),
            timeLabel: cleanLine(v.timeLabel, 80),
            choiceLabel: cleanLine(v.choiceLabel, 80),
          }))
        : [];
      const station = await generateNextLiveStation({
        personalContext: await loadPersonalContext(request, body, decision),
        decision,
        family,
        contentLocale,
        stepIndex,
        priorVisits,
        lastChoiceLabel: cleanLine(body.lastChoiceLabel, 80),
        lastCustomText: typeof body.lastCustomText === "string" ? cleanLine(body.lastCustomText, 80) : undefined,
        currentChips: {
          runway: chipLv(rawChips.runway),
          window: chipLv(rawChips.window),
          stamina: chipLv(rawChips.stamina),
        },
        flags: Array.isArray(body.flags) ? body.flags.filter((f): f is string => typeof f === "string").slice(0, 20) : [],
        clientCatalog: await resolveJourneyCatalog(decision, body.sourceCatalog),
        signal: request.signal,
      });
      return NextResponse.json({ station }, { headers: HEADERS });
    }

    if (mode === "questions") {
      // 决策体检第一期：开场唯一一次生成。旧 plan / ask 链路不变，供其它调用方继续使用。
      const decision = normalizeDecision(body.decision, locale);
      const family = body.family === "resource" ? "resource" : "general";
      const xrayContext = typeof body.xrayContext === "string" && body.xrayContext.trim()
        ? cleanLine(body.xrayContext, 1200)
        : undefined;
      const payload = await generateCheckupQuestions({
        personalContext: await loadPersonalContext(request, body, decision),
        decision,
        locale,
        family,
        sessionId: cleanSessionId(body.sessionId),
        ...(xrayContext ? { xrayContext } : {}),
      });
      return NextResponse.json(payload, { headers: HEADERS });
    }

    if (mode === "plan") {
      const decision = normalizeDecision(body.decision, locale);
      const plan = await planPreMortem(decision, locale);
      return NextResponse.json(plan, { headers: HEADERS });
    }

    if (mode === "ask") {
      const decision = normalizeDecision(body.decision, locale);
      const gapLabel = cleanLine(body.gapLabel, 80);
      if (gapLabel.length < 2) {
        throw new PreMortemError(
          "INVALID_GAP",
          400,
          isEn ? "Pick a risk to dig into first." : "请先选择要深挖的那颗雷。",
        );
      }
      const roundRaw = Number(body.round);
      const round = roundRaw === 2 ? 2 : 1;
      const question = cleanLine(body.question, 240);
      const evidence = sanitizeEvidence(body.evidence);
      const result = await askPreMortem({
        decision,
        locale,
        gapLabel,
        question,
        round,
        evidence,
      });
      return NextResponse.json(result, { headers: HEADERS });
    }

    if (mode === "classify") {
      // 归类在客户端本地完成（零模型）；这里只保留一个合规的空响应。
      return NextResponse.json(
        { kind: "classify", presetId: null, confidence: "low", title: "" },
        { headers: HEADERS },
      );
    }

    throw new PreMortemError(
      "INVALID_MODE",
      400,
      isEn ? "Unknown mode." : "未知的请求模式。",
    );
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    if (error instanceof PreMortemError) {
      return NextResponse.json(
        { error: error.code, message: error.message },
        { status: error.status, headers: HEADERS },
      );
    }
    return NextResponse.json(
      {
        error: "PRE_MORTEM_UNAVAILABLE",
        message:
          locale === "en"
            ? "Live pre-mortem is temporarily unavailable. The four verified scripts still work."
            : "实时验尸暂时不可用，四份已验剧本仍然可用。",
      },
      { status: 503, headers: HEADERS },
    );
  }
}
