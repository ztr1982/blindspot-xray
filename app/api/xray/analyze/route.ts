import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import type { Locale, XRayStreamEvent } from "@/components/xray/xray-types";
import { analyzeXRayQuestion, normalizeXRayQuery, XRayAnalysisError } from "@/lib/xray-live";
import { prepareXRayQuestion } from "@/lib/xray-question-intent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
const headers = { "Cache-Control": "private, no-store" };

function failure(error: unknown, locale: Locale) {
  if (error instanceof ServerPolicyError || error instanceof XRayAnalysisError)
    return { type: "error" as const, error: error.code, message: error.message, status: error.status };
  return { type: "error" as const, error: "ANALYSIS_UNAVAILABLE", status: 503,
    message: locale === "en" ? "Unable to analyze this question right now. Please try again later." : "暂时无法整理这个问题，请稍后重试。" };
}

function progressResponse(query: string, locale: Locale, deadline: number, fresh: boolean) {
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
        try {
          send({ type: "stage", phase: "preparing" });
          const preparation = await prepareXRayQuestion(query, locale);
          if (preparation.kind === "suggestion") send({ type: "suggestion", preparation });
          else {
            const data = await analyzeXRayQuestion(query, locale, deadline, send, { fresh });
            send({ type: "done", data });
          }
        } catch (error) { send(failure(error, locale)); }
        finally {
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

export async function POST(request: NextRequest) {
  // Leave time for shared-cache writes and the response before the UI's 175s limit.
  const deadline = Date.now() + 150000;
  let locale: Locale = "zh";
  try {
    await guardJsonPost(request);
    if (Number(request.headers.get("content-length") || 0) > 4000) {
      throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述太长，请适当缩短。");
    }
    const body = await readRequestText(request, 4000);
    if (body.length > 2000) throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述太长，请适当缩短。");
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      throw new XRayAnalysisError("INVALID_JSON", 400, "问题提交格式有误，请重新输入。");
    }
    const query = normalizeXRayQuery(input && typeof input === "object" && "query" in input ? input.query : undefined);
    locale = input && typeof input === "object" && "locale" in input && input.locale === "en" ? "en" : "zh";
    // 显式重跑标记：只有客户端点「重新分析」时才带，服务端另有 45 秒冷却兜底。
    const fresh = Boolean(input && typeof input === "object" && "fresh" in input && input.fresh === true);
    // All size, Origin, IP and input checks run before opening a stream.
    if (request.headers.get("accept")?.includes("text/event-stream")) return progressResponse(query, locale, deadline, fresh);
    const preparation = await prepareXRayQuestion(query, locale);
    if (preparation.kind === "suggestion") {
      return NextResponse.json({ preparation }, { headers });
    }
    const data = await analyzeXRayQuestion(query, locale, deadline, undefined, { fresh });
    return NextResponse.json({ data }, { headers });
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    const result = failure(error, locale);
    return NextResponse.json({ error: result.error, message: result.message }, { status: result.status, headers });
  }
}
