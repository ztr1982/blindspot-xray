import { NextRequest, NextResponse } from "next/server";
import { listFolders, listItems } from "@/lib/zhihu-favorites";
import { requireSession, privateHeaders, userErrorResponse } from "@/lib/zhihu-oauth";
import { enforceIpRateLimit, enforceSessionReadLimit, policyErrorResponse } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    await enforceIpRateLimit(request, "read");
    const session = await requireSession();
    await enforceSessionReadLimit(session.id);
    const folder = request.nextUrl.searchParams.get("folder");
    const result = folder
      ? await listItems(session, folder, request.nextUrl.searchParams.get("offset") ?? "0")
      : { folders: await listFolders(session) };
    return NextResponse.json(result, { headers: privateHeaders });
  } catch (error) {
    return error instanceof ServerPolicyError ? policyErrorResponse(error) : userErrorResponse(error);
  }
}
