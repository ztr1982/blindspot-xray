import { NextRequest, NextResponse } from "next/server";
import { getPresetList } from "@/components/prism-data";
import { getOrAnalyzePrism, LivePrismError, readPrismAnalysis } from "@/lib/prism-live";
import { getZhihuQuestionId } from "@/lib/zhihu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const questionId = params.get("questionId");

  if (params.get("mock") === "1") {
    const preset = getPresetList().find((item) => item.questionId === (questionId ?? "example_kaoyan"));
    if (!preset) return NextResponse.json({ error: "MOCK_CASE_NOT_FOUND" }, { status: 404 });
    return NextResponse.json(preset, { headers: { ...noStore, "X-Prism-Data": "mock" } });
  }

  const prism = questionId && readPrismAnalysis(questionId);
  if (prism) return NextResponse.json(prism, { headers: { ...noStore, "X-Prism-Data": prism.sourceMode } });
  return NextResponse.json({ error: "ANALYSIS_NOT_FOUND" }, { status: 404, headers: noStore });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ error: "EXPECTED_JSON" }, { status: 415, headers: noStore });
  }

  let questionId: string | null = null;
  try {
    const text = await request.text();
    if (text.length <= 1000) {
      const { questionUrl } = JSON.parse(text) ?? {};
      if (typeof questionUrl === "string") questionId = getZhihuQuestionId(questionUrl);
    }
  } catch {
    // Invalid JSON shares the same user-facing link error.
  }
  if (!questionId) {
    return NextResponse.json(
      { error: "INVALID_ZHIHU_LINK", message: "请粘贴一个知乎问题或回答链接。" },
      { status: 400, headers: noStore },
    );
  }

  try {
    const prism = await getOrAnalyzePrism(questionId);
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
