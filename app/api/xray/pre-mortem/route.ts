import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/components/xray/xray-types";
import { guardJsonPost, policyErrorResponse } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import {
  askPreMortem,
  normalizeDecision,
  planPreMortem,
  PreMortemError,
} from "@/lib/pre-mortem-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const HEADERS = { "Cache-Control": "private, no-store" };
const MAX_BODY = 6000;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanLine(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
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
  let locale: Locale = "zh";
  try {
    await guardJsonPost(request);

    if (Number(request.headers.get("content-length") || 0) > MAX_BODY) {
      throw new PreMortemError("REQUEST_TOO_LARGE", 413, "请求体积过大，请精简后重试。");
    }
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY) {
      throw new PreMortemError("REQUEST_TOO_LARGE", 413, "请求内容过长，请精简后重试。");
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      throw new PreMortemError("INVALID_JSON", 400, "请求格式有误，请重试。");
    }
    if (!record(body)) {
      throw new PreMortemError("INVALID_JSON", 400, "请求参数需为 JSON 对象。");
    }

    locale = body.locale === "en" ? "en" : "zh";
    const isEn = locale === "en";
    const mode = typeof body.mode === "string" ? body.mode : "";

    if (mode === "plan") {
      const decision = normalizeDecision(body.decision);
      const plan = await planPreMortem(decision, locale);
      return NextResponse.json(plan, { headers: HEADERS });
    }

    if (mode === "ask") {
      const decision = normalizeDecision(body.decision);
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
