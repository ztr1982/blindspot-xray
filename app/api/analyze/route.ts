import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import { getPresetList } from "@/components/prism-data";
import { getOrAnalyzePrism, LivePrismError, readPrismAnalysis } from "@/lib/prism-live";
import { getZhihuQuestionId } from "@/lib/zhihu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const questionId = params.get("questionId");

  if (params.get("mock") === "1") {
    const preset = getPresetList().find((item) => item.questionId === (questionId ?? "example_kaoyan"));
    if (!preset) return NextResponse.json({ error: "MOCK_CASE_NOT_FOUND" }, { status: 404 });
    return NextResponse.json(preset, { headers: { ...noStore, "X-Prism-Data": "mock" } });
  }

  const prism = questionId && await readPrismAnalysis(questionId);
  if (prism) return NextResponse.json(prism, { headers: { ...noStore, "X-Prism-Data": prism.sourceMode } });
  return NextResponse.json({ error: "ANALYSIS_NOT_FOUND" }, { status: 404, headers: noStore });
}

export async function POST(request: NextRequest) {
  try { await guardJsonPost(request); }
  catch (error) { return policyErrorResponse(error); }
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ error: "EXPECTED_JSON" }, { status: 415, headers: noStore });
  }

  let questionId: string | null = null;
  let knownTitle: string | null = null;
  try {
    const text = await readRequestText(request);
    if (text.length <= 2000) {
      const { questionUrl, title } = JSON.parse(text) ?? {};
      if (typeof questionUrl === "string") questionId = getZhihuQuestionId(questionUrl);
      if (typeof title === "string" && title.trim()) {
        knownTitle = title.trim().slice(0, 120);
      }
    }
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    // Invalid JSON shares the same user-facing link error.
  }
  if (!questionId) {
    return NextResponse.json(
      { error: "INVALID_ZHIHU_LINK", message: "请粘贴一个知乎问题或回答链接。" },
      { status: 400, headers: noStore },
    );
  }

  const wantsStream = Boolean(
    request.headers.get("accept")?.includes("text/event-stream") ||
    request.nextUrl.searchParams.get("stream") === "1",
  );

  if (!wantsStream) {
    try {
      const prism = await getOrAnalyzePrism(questionId, { knownTitle });
      return NextResponse.json(prism, { headers: { ...noStore, "X-Prism-Data": prism.sourceMode } });
    } catch (error) {
      if (error instanceof LivePrismError) {
        return NextResponse.json({ error: error.code, message: error.message }, {
          status: error.status, headers: noStore,
        });
      }
      return NextResponse.json({ error: "ANALYSIS_UNAVAILABLE", message: "分析暂时不可用，请稍后再试。" }, {
        status: 503, headers: noStore,
      });
    }
  }

  const encoder = new TextEncoder();
  const targetQuestionId = questionId;
  const targetTitle = knownTitle;

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      function sendEvent(event: string, data: unknown) {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      }
      function closeStream() {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // ignore already-closed controller
        }
      }

      controller.enqueue(encoder.encode(": " + " ".repeat(2048) + "\n\n"));
      sendEvent("stage", { step: 0 });
      try {
        const prism = await getOrAnalyzePrism(targetQuestionId, {
          knownTitle: targetTitle,
          onProgress(progress) {
            if (progress.type === "schema") {
              sendEvent("schema", {
                step: progress.step,
                title: progress.title,
                questionType: progress.questionType,
                relevantDimensions: progress.relevantDimensions,
                dimensionNames: progress.dimensionNames,
              });
            } else {
              sendEvent("stage", {
                step: progress.step,
                ...(typeof progress.answerCount === "number"
                  ? { answerCount: progress.answerCount }
                  : {}),
              });
            }
          },
        });
        sendEvent("done", { prism });
      } catch (error) {
        if (error instanceof LivePrismError) {
          sendEvent("error", {
            error: error.code,
            message: error.message,
            status: error.status,
          });
        } else {
          sendEvent("error", {
            error: "ANALYSIS_UNAVAILABLE",
            message: "分析暂时不可用，请稍后再试。",
            status: 503,
          });
        }
      } finally {
        closeStream();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Content-Encoding": "none",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
