import { NextRequest, NextResponse } from "next/server";
import { guardSameOriginPost, policyErrorResponse } from "@/lib/api-guard";
import { ServerPolicyError } from "@/lib/xray-server-policy";
import { oauthRegistration, startAuthorization, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    await guardSameOriginPost(request, { expectedOrigin: oauthRegistration()?.origin });
    return await startAuthorization(request);
  }
  catch (error) {
    if (request.headers.get("sec-fetch-mode") === "navigate" && request.headers.get("accept")?.includes("text/html")) {
      return new NextResponse(null, {
        status: 303,
        headers: { Location: "/favorites?login=failed", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      });
    }
    return error instanceof ServerPolicyError ? policyErrorResponse(error) : userErrorResponse(error);
  }
}
