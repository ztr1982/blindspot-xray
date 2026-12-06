import type { PersonalContextInput, PersonalPreparation } from "@/lib/personal-context-schema";

const ENDPOINT = "/api/personal-context";
const queues = new Map<string, Promise<unknown>>();
const scopeRevisions = new Map<string, number>();
const revokedScopes = new Set<string>();
let bootstrap: Promise<unknown> | null = null;
async function post(body: unknown) {
  const response = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(6000) });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.message === "string" ? data.message : "PERSONAL_CONTEXT_UNAVAILABLE");
  return data;
}
function enqueue<T>(scopeId: string, run: () => Promise<T>): Promise<T> {
  const previous = queues.get(scopeId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(run).finally(() => { if (queues.get(scopeId) === next) queues.delete(scopeId); });
  queues.set(scopeId, next); return next;
}
async function ensureCookie(scopeId: string) {
  if (!bootstrap) bootstrap = post({ mode: "read", scopeId }).catch(error => { bootstrap = null; throw error; });
  await bootstrap;
}
async function revision(scopeId: string, forceRefresh = false): Promise<number> {
  if (!forceRefresh && scopeRevisions.has(scopeId)) return scopeRevisions.get(scopeId)!;
  await ensureCookie(scopeId);
  const res = await post({ mode: "read", scopeId });
  const rev = typeof res.revision === "number" ? res.revision : 0;
  scopeRevisions.set(scopeId, rev);
  return rev;
}
export function capturePersonalInput(input: PersonalContextInput): Promise<void> {
  if (revokedScopes.has(input.scopeId)) return Promise.resolve();
  return enqueue(input.scopeId, async () => {
    if (revokedScopes.has(input.scopeId)) return;
    const baseRevision = await revision(input.scopeId);
    try {
      const res = await post({ ...input, mode: "capture", baseRevision });
      if (typeof res.revision === "number") scopeRevisions.set(input.scopeId, res.revision);
    } catch {
      const refreshed = await revision(input.scopeId, true);
      const res = await post({ ...input, mode: "capture", baseRevision: refreshed });
      if (typeof res.revision === "number") scopeRevisions.set(input.scopeId, res.revision);
    }
  });
}
export function preparePersonalInput(input: PersonalContextInput, sessionId: string, flagshipId: string | null, locale: string): Promise<PersonalPreparation> {
  revokedScopes.delete(input.scopeId);
  return enqueue(input.scopeId, async () => {
    const baseRevision = await revision(input.scopeId);
    try {
      const res = await post({ ...input, mode: "snapshot", baseRevision, sessionId, flagshipId, locale });
      if (typeof res.revision === "number") scopeRevisions.set(input.scopeId, res.revision);
      return res;
    } catch {
      const refreshed = await revision(input.scopeId, true);
      const res = await post({ ...input, mode: "snapshot", baseRevision: refreshed, sessionId, flagshipId, locale });
      if (typeof res.revision === "number") scopeRevisions.set(input.scopeId, res.revision);
      return res;
    }
  });
}
export function clearPersonalInput(scopeId: string): Promise<void> {
  revokedScopes.add(scopeId);
  const hadScope = scopeRevisions.has(scopeId);
  scopeRevisions.delete(scopeId);
  if (!hadScope && !bootstrap) return Promise.resolve();
  return enqueue(scopeId, async () => { await ensureCookie(scopeId); await post({ mode: "clear", scopeId }); scopeRevisions.set(scopeId, 0); });
}
