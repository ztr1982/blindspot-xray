import { NextResponse } from "next/server";
import { readSession, publicConfiguration, privateHeaders, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const session = await readSession();
    return NextResponse.json({ user: session?.user ?? null, ...publicConfiguration() }, { headers: privateHeaders });
  } catch (error) { return userErrorResponse(error); }
}
