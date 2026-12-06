import { NextRequest, NextResponse } from "next/server";
import { securityHeaders } from "./lib/security-headers";

export function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64");
  const headers = securityHeaders(nonce, process.env.NODE_ENV !== "production");
  if (request.method === "GET" && request.nextUrl.pathname !== "/login" && !request.nextUrl.pathname.startsWith("/api/")) {
    // Native sign-in forms need their own origin. External sites still receive no referrer.
    headers["Referrer-Policy"] = "same-origin";
  }
  const incoming = new Headers(request.headers);
  // Never trust a client-supplied nonce or CSP header.
  incoming.set("x-nonce", nonce);
  incoming.set("Content-Security-Policy", headers["Content-Security-Policy"]);
  const response = NextResponse.next({ request: { headers: incoming } });
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/|favicon.ico|icon.svg|kanshan/).*)"],
};
