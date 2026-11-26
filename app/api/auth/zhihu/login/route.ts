import { NextRequest } from "next/server";
import { guardSameOriginPost, policyErrorResponse } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { startAuthorization, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try { await guardSameOriginPost(request); return await startAuthorization(request); }
  catch (error) { return error instanceof ServerPolicyError ? policyErrorResponse(error) : userErrorResponse(error); }
}
