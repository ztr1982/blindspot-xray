import { NextRequest } from "next/server";
import { logout, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try { return await logout(request); } catch (error) { return userErrorResponse(error); }
}
