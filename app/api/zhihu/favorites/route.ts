import { NextRequest, NextResponse } from "next/server";
import { guardSameOriginPost, policyErrorResponse } from "@/lib/api-guard";
import { listFolders, listItems } from "@/lib/zhihu-favorites";
import { oauthRegistration, requireSession, privateHeaders, userErrorResponse } from "@/lib/zhihu-oauth";
import { enforceIpRateLimit, enforceSessionReadLimit, policyErrorResponse, guardSameOriginPost } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function collections(request: NextRequest, refresh: boolean) {
  try {
    await enforceIpRateLimit(request, "read");
    const session = await requireSession();
    if (refresh) await guardSameOriginPost(request, { expectedOrigin: oauthRegistration()?.origin });
    await enforceSessionReadLimit(session.id);
    const folder = request.nextUrl.searchParams.get("folder");
    const result = folder
      ? await listItems(session, folder, request.nextUrl.searchParams.get("offset") ?? "0", refresh)
      : { folders: await listFolders(session, refresh) };
    return NextResponse.json(result, { headers: privateHeaders });
  } catch (error) {
    return error instanceof ServerPolicyError ? policyErrorResponse(error) : userErrorResponse(error);
  }
}

export const GET = (request: NextRequest) => collections(request, false);
export const POST = (request: NextRequest) => collections(request, true);
