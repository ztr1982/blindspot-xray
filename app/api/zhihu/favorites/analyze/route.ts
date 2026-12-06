import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import { analyzeFavorite } from "@/lib/zhihu-favorites";
import { requireSession, oauthRegistration, privateHeaders, userErrorResponse, ZhihuUserError } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function POST(request: NextRequest) {
  try {
    await guardJsonPost(request, false, { expectedOrigin: oauthRegistration()?.origin });
    const session = await requireSession();
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ZhihuUserError("EXPECTED_JSON", 415, "请求格式无效。");
    const body = await readRequestText(request, 4000);
    if (body.length > 1000) throw new ZhihuUserError("INVALID_ITEM", 400, "请求过长。");
    let input;
    try { input = JSON.parse(body); } catch { throw new ZhihuUserError("INVALID_ITEM", 400, "请重新选择收藏内容。"); }
    if (!input || typeof input.folder !== "string" || typeof input.item !== "string" ||
        typeof input.offset !== "string") throw new ZhihuUserError("INVALID_ITEM", 400, "请重新选择收藏内容。");
    const prism = await analyzeFavorite(session, input.folder, input.offset, input.item);
    return NextResponse.json({ questionId: prism.questionId }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    return userErrorResponse(error);
  }
}
