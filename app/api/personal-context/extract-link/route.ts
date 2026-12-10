import { NextRequest, NextResponse } from "next/server";
import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { extractPublicLinkDigest, PublicLinkExtractError } from "@/lib/public-link-extract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const HEADERS = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  try {
    await guardJsonPost(request, { rateBucket: "ip" });
    const raw = await readRequestText(request, 4096);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new PublicLinkExtractError("INVALID_JSON", 400, "请求格式有误，请重试。");
    }
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as { url?: unknown }).url !== "string") {
      throw new PublicLinkExtractError("INVALID_URL", 400, "请提供有效的公开网页链接。");
    }
    const urlStr = (body as { url: string }).url;
    const digest = await extractPublicLinkDigest(urlStr);
    return NextResponse.json({ digest }, { headers: HEADERS });
  } catch (error) {
    if (error instanceof PublicLinkExtractError) {
      return NextResponse.json(
        { error: error.code, message: error.message },
        { status: error.status, headers: HEADERS },
      );
    }
    return policyErrorResponse(error);
  }
}
