import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/components/xray/xray-types";
import { FactBenchError, runFactBench } from "@/lib/xray-fact-bench";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return NextResponse.json(
      { error: "EXPECTED_JSON", message: "请使用 JSON 格式提交站外实证对账请求。" },
      { status: 415, headers },
    );
  }

  const origin = request.headers.get("origin");
  let validOrigin = !origin;
  try {
    if (origin) {
      const parsed = new URL(origin);
      validOrigin =
        parsed.host.toLowerCase() === request.headers.get("host")?.toLowerCase() &&
        parsed.protocol === request.nextUrl.protocol &&
        !parsed.username &&
        !parsed.password;
    }
  } catch {
    validOrigin = false;
  }
  if (!validOrigin) {
    return NextResponse.json(
      { error: "INVALID_ORIGIN", message: "请从作品页面发起站外实证对账。" },
      { status: 403, headers },
    );
  }

  let locale: Locale = "zh";
  try {
    if (Number(request.headers.get("content-length") || 0) > 48000) {
      throw new FactBenchError("REQUEST_TOO_LARGE", 413, "请求体积过大，请精简后重试。");
    }
    const body = await request.text();
    if (body.length > 24000) {
      throw new FactBenchError("REQUEST_TOO_LARGE", 413, "请求内容过长，请精简后重试。");
    }

    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      throw new FactBenchError("INVALID_JSON", 400, "请求格式有误，请重试。");
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new FactBenchError("INVALID_JSON", 400, "请求参数需为 JSON 对象。");
    }

    const record = input as Record<string, unknown>;
    locale = record.locale === "en" ? "en" : "zh";

    const data = await runFactBench({
      question: record.question,
      locale,
      nodes: record.nodes,
      forceRefresh: record.forceRefresh,
    });

    return NextResponse.json({ data }, { headers });
  } catch (error) {
    if (error instanceof FactBenchError) {
      return NextResponse.json(
        { error: error.code, message: error.message },
        { status: error.status, headers },
      );
    }
    return NextResponse.json(
      {
        error: "FACT_BENCH_UNAVAILABLE",
        message:
          locale === "en"
            ? "Unable to run cross-source fact check right now. Please try again later."
            : "暂时无法完成站外实证对账，请稍后重试。",
      },
      { status: 503, headers },
    );
  }
}
