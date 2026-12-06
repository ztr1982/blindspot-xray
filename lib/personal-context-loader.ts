import type { NextRequest } from "next/server";
import type { PersonalContextSnapshot, PersonalModelContext } from "./personal-context-schema";
import { personalOwner, readPersonalSnapshot, readPrivatePersonal, bindPersonalRun, missingSnapshot } from "./personal-context-store";

export function buildPersonalModelContext(snapshot: PersonalContextSnapshot): PersonalModelContext {
  const out: PersonalModelContext = { version: 1, snapshotId: snapshot.snapshotId, revision: snapshot.revision,
    ...(snapshot.originalQuestion ? { submittedQuestion: { text: snapshot.originalQuestion, status: "unverified_context" as const } } : {}),
    facts: [], hypotheses: [], unresolved: [], omittedCount: 0 };
  const unique = new Set<string>();
  const priority = (status: string, predicate: string) => status === "self_reported" ? (predicate === "statement" ? 0 : 1) : status === "selected" ? 2 : status === "hypothesis" ? 3 : 4;
  for (const fact of [...snapshot.facts].reverse().sort((a, b) => priority(a.status, a.predicate) - priority(b.status, b.predicate))) {
    if (fact.status === "withdrawn") continue;
    const key = fact.predicate + fact.evidence;
    if (unique.has(key)) continue; unique.add(key);
    const target = fact.status === "hypothesis" ? "hypotheses" : fact.status === "self_reported" || fact.status === "selected" ? "facts" : "unresolved";
    const entry = target === "facts" ? { field: fact.predicate, value: fact.value, statement: fact.evidence, source: fact.origin }
      : target === "hypotheses" ? { field: fact.predicate, value: fact.value, statement: fact.evidence }
      : { field: fact.predicate, statement: fact.evidence, reason: fact.status };
    const next = { ...out, [target]: [...out[target], entry] };
    if (out.facts.length + out.hypotheses.length + out.unresolved.length >= 12 || JSON.stringify(next).length > 4000) { out.omittedCount++; continue; }
    out[target].push(entry as never);
  }
  return out;
}
export async function loadPersonalContext(request: NextRequest, body: Record<string, unknown>, decision: string): Promise<PersonalModelContext | undefined> {
  const snapshotId = typeof body.contextSnapshotId === "string" ? body.contextSnapshotId : null;
  const owner = personalOwner(request);
  if (!owner) { if (snapshotId) throw missingSnapshot(); return undefined; }
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const bound = !snapshotId && sessionId ? await readPrivatePersonal<{ snapshotId: string }>(owner, "run", sessionId) : null;
  const id = snapshotId ?? bound?.snapshotId;
  if (!id) return undefined;
  const submittedDecision = typeof body.decision === "string" ? body.decision : decision;
  const snapshot = await readPersonalSnapshot(owner, id, submittedDecision);
  if (snapshotId && sessionId) await bindPersonalRun(owner, sessionId, snapshot);
  return buildPersonalModelContext(snapshot);
}
