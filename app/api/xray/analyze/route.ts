import { NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/components/xray/xray-types";
import { analyzeXRayQuestion, XRayAnalysisError } from "@/lib/xray-live";
import { prepareXRayQuestion } from "@/lib/xray-question-intent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return NextResponse.json({ error: "EXPECTED_JSON", message: "请通过问题输入框提交。" }, { status: 415, headers });
  }
  const origin = request.headers.get("origin");
  let validOrigin = !origin;
  try {
    if (origin) {
      const parsed = new URL(origin);
      validOrigin = parsed.host.toLowerCase() === request.headers.get("host")?.toLowerCase() &&
        parsed.protocol === request.nextUrl.protocol && !parsed.username && !parsed.password;
    }
  } catch { validOrigin = false; }
  if (!validOrigin) {
    return NextResponse.json({ error: "INVALID_ORIGIN", message: "请从作品页面重新提交问题。" }, { status: 403, headers });
  }
  let locale: Locale = "zh";
  try {
    if (Number(request.headers.get("content-length") || 0) > 4000) {
      throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述太长，请适当缩短。");
    }
    const body = await request.text();
    if (body.length > 2000) throw new XRayAnalysisError("REQUEST_TOO_LARGE", 413, "问题描述太长，请适当缩短。");
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      throw new XRayAnalysisError("INVALID_JSON", 400, "问题提交格式有误，请重新输入。");
    }
    const query = input && typeof input === "object" && "query" in input ? input.query : undefined;
    locale = input && typeof input === "object" && "locale" in input && input.locale === "en" ? "en" : "zh";
    const preparation = await prepareXRayQuestion(query, locale);
    if (preparation.kind === "suggestion") {
      return NextResponse.json({ preparation }, { headers });
    }
    const data = await analyzeXRayQuestion(query, locale);
    return NextResponse.json({ data }, { headers });
  } catch (error) {
    if (error instanceof XRayAnalysisError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: error.status, headers });
    }
    return NextResponse.json(
      {
        error: "ANALYSIS_UNAVAILABLE",
        message: locale === "en"
          ? "Unable to analyze this question right now. Please try again later."
          : "暂时无法整理这个问题，请稍后重试。",
      },
      { status: 503, headers },
    );
  }
}
