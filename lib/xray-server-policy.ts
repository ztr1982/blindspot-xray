import { createHash, randomBytes } from "node:crypto";
import { acquireStoredLock, readStored, releaseStoredLock, reserveDailyAnalysis, reserveDailyModelCall, reserveDailySourceRead, writeStored } from "./prism-store";

export class ServerPolicyError extends Error {
  constructor(readonly code: string, readonly status: number, message: string) { super(message); }
}
export async function consumeAnalysisBudget() {
  try {
    if (!await reserveDailyAnalysis()) throw new ServerPolicyError("DAILY_LIMIT", 429, "今天的实时分析次数已用完，请先查看已保存的结果。 / Daily analysis limit reached.");
  } catch (error) { throw policyError(error); }
}
export async function consumeModelBudget() {
  try {
    if (!await reserveDailyModelCall()) throw new ServerPolicyError("MODEL_DAILY_LIMIT", 429, "今天的模型调用次数已用完，请稍后再试。 / Daily model limit reached.");
  } catch (error) { throw policyError(error); }
}
export async function consumeSourceReadBudget() {
  try {
    if (!await reserveDailySourceRead()) throw new ServerPolicyError("SOURCE_DAILY_LIMIT", 429, "今天的资料读取次数已达上限，请先查看已保存的结果。 / Daily source-read limit reached.");
  } catch (error) { throw policyError(error); }
}
export function policyError(error: unknown): ServerPolicyError {
  return error instanceof ServerPolicyError ? error :
    new ServerPolicyError("SHARED_STORE_UNAVAILABLE", 503, "共享存储暂不可用，请维护者检查配置。 / Shared storage is unavailable.");
}

/** Include version/locale/content and a session scope for private namespaces; never credentials. */
export async function sharedCached<T>(namespace: string, identity: unknown, generate: () => Promise<T>,
  options: { force?: boolean; budget?: boolean; seconds?: number; shouldCache?: (data: T) => boolean; waitForMs?: number } = {}): Promise<T> {
  const key = "xray:" + namespace + ":" + createHash("sha256").update(JSON.stringify(identity)).digest("hex");
  const owner = randomBytes(24).toString("hex");
  const isCacheable = (value: T) => (options.shouldCache ? options.shouldCache(value) : true);
  let acquired = false;
  try {
    if (!options.force) {
      const saved = await readStored<T>(key);
      if (saved !== null && isCacheable(saved)) return saved;
    }
    const waitUntil = Date.now() + (options.waitForMs ?? 0);
    do {
      acquired = await acquireStoredLock("lock:" + key, owner, 240);
      if (acquired || Date.now() >= waitUntil) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (!options.force) {
        const saved = await readStored<T>(key);
        if (saved !== null && isCacheable(saved)) return saved;
      }
    } while (Date.now() < waitUntil);
    if (!acquired) throw new ServerPolicyError("BUSY", 429, "同一问题正在整理，请稍后重试。 / This question is already being processed.");
    if (!options.force) {
      const saved = await readStored<T>(key);
      if (saved !== null && isCacheable(saved)) return saved;
    }
    if (options.budget !== false) await consumeAnalysisBudget();
  } catch (error) {
    if (acquired) await releaseStoredLock("lock:" + key, owner).catch(() => {});
    throw policyError(error);
  }
  try {
    const data = await generate();
    if (isCacheable(data)) {
      try { await writeStored(key, data, options.seconds ?? 1800); } catch (error) { throw policyError(error); }
    }
    return data;
  } finally {
    // Lease expires even if the connection drops; never override the original analysis error.
    await releaseStoredLock("lock:" + key, owner).catch(() => {});
  }
}
