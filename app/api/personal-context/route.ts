import { NextRequest, NextResponse } from "next/server";
import { guardJsonPost, readRequestText, policyErrorResponse } from "@/lib/api-guard";
import { PersonalInputError, parsePersonalInput, personalRecord } from "@/lib/personal-context-schema";
import { personalOwner, attachPersonalOwner, capturePersonal, readPersonalScope, bindPersonalRun, clearPersonalScope } from "@/lib/personal-context-store";
import { mapPersonalAnswers } from "@/lib/checkup-fact-mapping";
import { getDefinitionFor } from "@/components/pre-mortem/checkup-content";
import { materializePack } from "@/components/pre-mortem/checkup-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function POST(request: NextRequest) {
  try {
    await guardJsonPost(request, { rateBucket: "personal" });
    let body: unknown;
    try { body = JSON.parse(await readRequestText(request, 32768)); }
    catch (error) { if (error instanceof SyntaxError) throw new PersonalInputError(); throw error; }
    if (!personalRecord(body) || typeof body.scopeId !== "string" || !body.scopeId.trim() || body.scopeId.length > 300) throw new PersonalInputError();
    const owner = personalOwner(request, true)!;
    const reply = (data: unknown) => attachPersonalOwner(NextResponse.json(data, { headers: HEADERS }), owner);
    if (body.mode === "read") {
      const record = await readPersonalScope(owner, body.scopeId);
      return reply({ revision: record?.revision ?? 0 });
    }
    if (body.mode === "clear") {
      await clearPersonalScope(owner, body.scopeId);
      return reply({ ok: true });
    }
    if (body.mode !== "capture" && body.mode !== "snapshot") throw new PersonalInputError();
    if (!Number.isSafeInteger(body.baseRevision) || (body.baseRevision as number) < 0) throw new PersonalInputError();
    if (body.sessionId !== undefined && (typeof body.sessionId !== "string" || !body.sessionId.trim() || body.sessionId.length > 100)) throw new PersonalInputError();
    const input = parsePersonalInput(body);
    const { record, snapshot } = await capturePersonal(owner, input, body.baseRevision as number, body.mode === "snapshot");
    if (!snapshot) return reply({ revision: record.revision });
    if (typeof body.sessionId === "string" && body.sessionId) await bindPersonalRun(owner, body.sessionId, snapshot);
    const allowed = ["kaoyan_2026", "city_tier_2026", "resign_2026", "house_buy_2026"] as const;
    const flagshipId = allowed.find(id => id === body.flagshipId) ?? null;
    let prefillOptionIds: Array<string | null> = [];
    if (flagshipId) {
      const locale = body.locale === "en" ? "en" : "zh";
      const { def } = getDefinitionFor({ flagshipId, templateId: null, family: "resource" });
      const pack = materializePack(def, locale, { source: "flagship", decision: input.decision, flagshipId, templateId: null, sessionId: "mapping-only" });
      prefillOptionIds = mapPersonalAnswers(snapshot, pack);
    }
    return reply({ snapshotId: snapshot.snapshotId, revision: snapshot.revision, prefillOptionIds });
  } catch (error) {
    if (error instanceof PersonalInputError) return NextResponse.json({ error: error.code, message: error.message }, { status: 400, headers: HEADERS });
    return policyErrorResponse(error);
  }
}
