import { NextRequest, NextResponse } from "next/server";
import { startPreviewAuthorization } from "@/lib/zhihu-oauth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const redirect = await startPreviewAuthorization(request);
    if (redirect) return redirect;
  } catch {
    // Let the regular sign-in form handle retries when the service is temporarily unavailable.
  }
  const reauthorize = request.nextUrl.searchParams.get("reauthorize") === "1";
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: reauthorize ? "/login/manual?reauthorize=1" : "/login/manual",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
