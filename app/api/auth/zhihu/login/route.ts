import { NextRequest } from "next/server";
import { startAuthorization, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try { return await startAuthorization(request); } catch (error) { return userErrorResponse(error); }
}
