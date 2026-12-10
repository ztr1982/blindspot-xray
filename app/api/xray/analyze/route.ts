import { enforceIpRateLimit, guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { readStored, writeStored } from "@/lib/prism-store";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import type { Locale, XRayStreamEvent } from "@/components/xray/xray-types";
import { analyzeXRayQuestion, normalizeXRayQuery, XRayAnalysisError, type XRayExternalLinkInput, type XRaySupplementInput } from "@/lib/xray-live";
import { prepareXRayQuestion } from "@/lib/xray-question-intent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
const headers = { "Cache-Control": "private, no-store" };
const runIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const runResultTtl = 300;
type TerminalEvent = Extract<XRayStreamEvent, { type: "done" | "suggestion" | "error" }>;
type RunResult = TerminalEvent | { type: "pending" };

function failure(error: unknown, locale: Locale) {
  if (error instanceof ServerPolicyError || error instanceof XRayAnalysisError)
    return { type: "error" as const, error: error.code, message: error.message, status: error.status };
  return { type: "error" as const, error: "ANALYSIS_UNAVAILABLE", status: 503,
    message: locale === "en" ? "Unable to analyze this question right now. Please try again later." : "暂时无法整理这个问题，请稍后重试。" };
}

function progressResponse(
  query: string,
  locale: Locale,
  deadline: number,
  fresh: boolean,
  runKey?: string,
  supplement?: XRaySupplementInput,
) {
  const encoder = new TextEncoder();
  let closed = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(text)); }
        catch { closed = true; clearInterval(heartbeat); }
      };
      const send = (event: XRayStreamEvent) => write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      heartbeat = setInterval(() => write(": heartbeat\n\n"), 10000);
      write(": " + " ".repeat(2048) + "\n\n");
      void (async () => {
        let result: TerminalEvent;
        try {
          send({ type: "stage", phase: "preparing" });
          if (runKey) await writeStored(runKey, { type: "pending" }, runResultTtl).catch(() => {});
          const preparation = await prepareXRayQuestion(query, locale);
          if (preparation.kind === "suggestion") result = { type: "suggestion", preparation };
          else {
            const data = await analyzeXRayQuestion(query, locale, deadline, send, { fresh, supplement });
            result = { type: "done", data };
          }
        } catch (error) { result = failure(error, locale); }
        try {
          // A proxy can close the response while the analysis continues in this invocation.
          if (runKey) await writeStored(runKey, result, runResultTtl).catch(() => {});
          send(result);
        } finally {
          clearInterval(heartbeat);
          if (!closed) { closed = true; controller.close(); }
        }
      })();
    },
    // A disconnected reader must not throw into a paid generation or its shared cache write.
    cancel() { closed = true; clearInterval(heartbeat); },
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no",
  } });
}

export async function GET(request: NextRequest) {
  const runId = request.headers.get("x-xray-run-id");
  if (!runId || !runIdPattern.test(runId)) return new Response(null, { status: 400, headers });
  try {
    await enforceIpRateLimit(request, "read");
    const result = await readStored<RunResult>("xray:run:" + runId);
    if (!result) return new Response(null, { status: 404, headers });
    if (result.type === "pending") return new Response(null, { status: 202, headers });
    return NextResponse.json(result, { headers });
  } catch (error) { return policyErrorResponse(error); }
}

export async function POST(request: NextRequest) {
  // Leave time for shared-cache writes and the response before the UI's 175s limit.
  const deadline = Date.now() + 150000;
  let locale: Locale = "zh";
  try {
    await guardJsonPost(request);
    if (Number(request.headers.get("content-length") || 0) > 12000) {
      throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述或补充内容太长，请适当缩短。");
    }
    const body = await readRequestText(request, 12000);
    if (body.length > 10000) throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述或补充内容太长，请适当缩短。");
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      throw new XRayAnalysisError("INVALID_JSON", 400, "问题提交格式有误，请重新输入。");
    }
    const obj = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : null;
    const query = normalizeXRayQuery(obj?.query);
    locale = obj?.locale === "en" ? "en" : "zh";
    // 显式重跑标记：只有客户端点「重新分析」时才带，服务端另有 45 秒冷却兜底。
    const fresh = obj?.fresh === true;
    const supplement: XRaySupplementInput | undefined =
      typeof obj?.personalSupplement === "string" || Array.isArray(obj?.externalLinks)
        ? {
            ...(typeof obj?.personalSupplement === "string" ? { noteText: obj.personalSupplement } : {}),
            ...(Array.isArray(obj?.externalLinks)
              ? { externalLinks: obj.externalLinks as XRayExternalLinkInput[] }
              : {}),
          }
        : undefined;
    // All size, Origin, IP and input checks run before opening a stream.
    if (request.headers.get("accept")?.includes("text/event-stream")) {
      const runId = obj?.runId;
      const runKey = typeof runId === "string" && runIdPattern.test(runId) ? "xray:run:" + runId : undefined;
      return progressResponse(query, locale, deadline, fresh, runKey, supplement);
    }
    const preparation = await prepareXRayQuestion(query, locale);
    if (preparation.kind === "suggestion") {
      return NextResponse.json({ preparation }, { headers });
    }
    const data = await analyzeXRayQuestion(query, locale, deadline, undefined, { fresh, supplement });
    return NextResponse.json({ data }, { headers });
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    const result = failure(error, locale);
    return NextResponse.json({ error: result.error, message: result.message }, { status: result.status, headers });
  }
}
