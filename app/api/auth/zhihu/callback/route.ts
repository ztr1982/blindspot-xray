import { NextRequest, NextResponse } from "next/server";
import { finishAuthorization, oauthConfiguration, stateCookie, cookieOptions } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  try { return await finishAuthorization(request); } catch {
    const destination = new URL("/favorites?login=failed", oauthConfiguration()?.origin ?? request.nextUrl.origin);
    const response = NextResponse.redirect(destination, 303);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(stateCookie, "", cookieOptions(0));
    return response;
  }
}
