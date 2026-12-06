import { createHash, createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { acquireStoredLock, readStored, releaseStoredLock, writeStored, deleteStored } from "./prism-store";
import { ServerPolicyError, policyError } from "./xray-server-policy";
import type { PersonalContextInput, PersonalContextRecord, PersonalContextSnapshot } from "./personal-context-schema";
import { reducePersonalContext, PERSONAL_CONTEXT_TTL_SECONDS } from "./personal-context-reducer";

const COOKIE = "vp_personal_context";
export interface PersonalOwner { id: string; token: string; fresh: boolean; secure: boolean }
export function personalOwner(request: NextRequest, create = false): PersonalOwner | null {
  const saved = request.cookies.get(COOKIE)?.value;
  const valid = !!saved && /^[a-f0-9]{64}$/.test(saved);
  if (!valid && !create) return null;
  const token = valid ? saved : randomBytes(32).toString("hex");
  return { id: createHash("sha256").update(token).digest("hex"), token, fresh: !valid,
    secure: request.nextUrl.protocol === "https:" || !["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname) };
}
export function attachPersonalOwner(response: NextResponse, owner: PersonalOwner) {
  if (owner.fresh) response.cookies.set(COOKIE, owner.token, { httpOnly: true, secure: owner.secure, sameSite: "lax", path: "/", maxAge: PERSONAL_CONTEXT_TTL_SECONDS });
  return response;
}
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const storageKey = (owner: PersonalOwner, kind: string, id: string) => `personal:v1:${owner.id}:${kind}:${hash(id)}`;
function encryptionKey(owner: PersonalOwner) {
  // The random HttpOnly credential is never stored in Redis. Derive a separate data key.
  return Buffer.from(hkdfSync("sha256", Buffer.from(owner.token, "hex"), "vp-personal-v1", "data-encryption", 32));
}
export async function readPrivatePersonal<T>(owner: PersonalOwner, kind: string, id: string): Promise<T | null> {
  try {
    const key = storageKey(owner, kind, id);
    const data = await readStored<{ iv: string; tag: string; data: string }>(key);
    if (!data) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(owner), Buffer.from(data.iv, "base64url"));
    decipher.setAAD(Buffer.from(key)); decipher.setAuthTag(Buffer.from(data.tag, "base64url"));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data.data, "base64url")), decipher.final()]).toString("utf8")) as T;
  } catch { throw new ServerPolicyError("PERSONAL_CONTEXT_UNAVAILABLE", 503, "个人情境暂不可读取，请稍后重试。 / Personal context is unavailable."); }
}
export async function writePrivatePersonal(owner: PersonalOwner, kind: string, id: string, value: unknown, seconds = PERSONAL_CONTEXT_TTL_SECONDS) {
  try {
    const key = storageKey(owner, kind, id); const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey(owner), iv); cipher.setAAD(Buffer.from(key));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
    await writeStored(key, { iv: iv.toString("base64url"), tag: cipher.getAuthTag().toString("base64url"), data: encrypted.toString("base64url") }, seconds);
  } catch (error) { throw policyError(error); }
}
export async function readPersonalScope(owner: PersonalOwner, scopeId: string) {
  const record = await readPrivatePersonal<PersonalContextRecord>(owner, "scope", scopeId);
  return record && record.expiresAt > Date.now() ? record : null;
}
export async function capturePersonal(owner: PersonalOwner, input: PersonalContextInput, baseRevision: number, freeze = false) {
  const lock = storageKey(owner, "lock", input.scopeId); const lease = randomBytes(24).toString("hex");
  let acquired = false;
  try {
    acquired = await acquireStoredLock(lock, lease, 60);
    if (!acquired) throw new ServerPolicyError("PERSONAL_CONTEXT_CONFLICT", 409, "个人情境正在更新，请重新提交。 / Context is being updated.");
    const previous = await readPersonalScope(owner, input.scopeId);
    if ((previous?.revision ?? 0) !== baseRevision) throw new ServerPolicyError("PERSONAL_CONTEXT_CONFLICT", 409, "个人情境版本已更新，请重新读取后提交。 / Context revision changed.");
    const cleared = await readPrivatePersonal<{ at: number }>(owner, "cleared", input.scopeId);
    const record = reducePersonalContext(previous, input, Math.max(Date.now(), (cleared?.at ?? 0) + 1));
    await writePrivatePersonal(owner, "scope", input.scopeId, record);
    if (!freeze) return { record, snapshot: null };
    const snapshot: PersonalContextSnapshot = { ...record, snapshotId: randomBytes(24).toString("hex") };
    await writePrivatePersonal(owner, "snapshot", snapshot.snapshotId, snapshot);
    return { record, snapshot };
  } catch (error) { throw policyError(error); }
  finally { if (acquired) await releaseStoredLock(lock, lease).catch(() => {}); }
}
export async function readPersonalSnapshot(owner: PersonalOwner, snapshotId: string, decision?: string) {
  if (!/^[a-f0-9]{48}$/.test(snapshotId)) throw missingSnapshot();
  const snapshot = await readPrivatePersonal<PersonalContextSnapshot>(owner, "snapshot", snapshotId);
  if (!snapshot || snapshot.expiresAt <= Date.now() || (decision && snapshot.decision.trim() !== decision.trim())) throw missingSnapshot();
  const cleared = await readPrivatePersonal<{ at: number }>(owner, "cleared", snapshot.scopeId);
  if (cleared && cleared.at >= snapshot.createdAt) throw missingSnapshot();
  return snapshot;
}
export async function bindPersonalRun(owner: PersonalOwner, sessionId: string, snapshot: PersonalContextSnapshot) {
  if (!sessionId || sessionId.length > 100) throw missingSnapshot();
  const lock = storageKey(owner, "run-lock", sessionId); const lease = randomBytes(24).toString("hex");
  const acquired = await acquireStoredLock(lock, lease, 60);
  if (!acquired) throw contextConflict();
  try {
    const existing = await readPrivatePersonal<{ snapshotId: string }>(owner, "run", sessionId);
    if (existing && existing.snapshotId !== snapshot.snapshotId) throw contextConflict();
    await writePrivatePersonal(owner, "run", sessionId, { snapshotId: snapshot.snapshotId }, Math.max(1, Math.floor((snapshot.expiresAt - Date.now()) / 1000)));
  } finally { await releaseStoredLock(lock, lease).catch(() => {}); }
}
export async function clearPersonalScope(owner: PersonalOwner, scopeId: string) {
  const lock = storageKey(owner, "lock", scopeId); const lease = randomBytes(24).toString("hex");
  const acquired = await acquireStoredLock(lock, lease, 60);
  if (!acquired) throw contextConflict();
  try {
    // Serialize clearing with captures; old immutable snapshots become inaccessible.
    await writePrivatePersonal(owner, "cleared", scopeId, { at: Date.now() });
    await deleteStored(storageKey(owner, "scope", scopeId));
  } finally { await releaseStoredLock(lock, lease).catch(() => {}); }
}
function contextConflict() { return new ServerPolicyError("PERSONAL_CONTEXT_CONFLICT", 409, "情境版本已锁定，请新开一轮。 / Start a new run for a different context."); }
export function missingSnapshot() { return new ServerPolicyError("PERSONAL_CONTEXT_NOT_FOUND", 404, "个人情境已过期或不可访问，请重新带入。 / Personal context expired or is unavailable."); }

/** Private estimate cache: same owner only, encrypted at rest, one upstream lease per key. */
export async function cachedPersonalEstimate<T>(owner: PersonalOwner, input: unknown, load: () => Promise<T>): Promise<T> {
  const id = JSON.stringify(input);
  const cached = await readPrivatePersonal<T>(owner, "estimate", id);
  if (cached !== null) return cached;
  const lock = storageKey(owner, "estimate-lock", id); const lease = randomBytes(24).toString("hex");
  const acquired = await acquireStoredLock(lock, lease, 60);
  if (!acquired) throw new ServerPolicyError("BUSY", 409, "正在整理这次补充，请稍后重试。 / This estimate is already being prepared.");
  try {
    const hit = await readPrivatePersonal<T>(owner, "estimate", id);
    if (hit !== null) return hit;
    const result = await load();
    await writePrivatePersonal(owner, "estimate", id, result, 1800);
    return result;
  } finally { await releaseStoredLock(lock, lease).catch(() => {}); }
}
