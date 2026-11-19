import { NextRequest, NextResponse } from "next/server";
import { listFolders, listItems } from "@/lib/zhihu-favorites";
import { requireSession, privateHeaders, userErrorResponse } from "@/lib/zhihu-oauth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const folder = request.nextUrl.searchParams.get("folder");
    const result = folder
      ? await listItems(session, folder, request.nextUrl.searchParams.get("offset") ?? "0")
      : { folders: await listFolders(session) };
    return NextResponse.json(result, { headers: privateHeaders });
  } catch (error) { return userErrorResponse(error); }
}
