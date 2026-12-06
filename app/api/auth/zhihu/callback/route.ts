import { NextRequest, NextResponse } from "next/server";
import { finishAuthorization, oauthRegistration, stateCookie, cookieOptions } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  try { return await finishAuthorization(request); } catch {
    const registration = oauthRegistration();
    const response = new NextResponse(null, {
      status: 303,
      headers: { Location: "/favorites?login=failed", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
    response.cookies.set(stateCookie, "", cookieOptions(0, registration?.secure));
    return response;
  }
}
