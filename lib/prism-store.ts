import { isHostedRuntime } from "./cloud-runtime";
// Shared server-side storage for sessions and analysis results.
type Entry = { value: string; expiresAt: number };
const globals = globalThis as typeof globalThis & { prismStore?: Map<string, Entry> };
const local = globals.prismStore ??= new Map<string, Entry>();

function sharedStoreConfiguration(): { url: string; token: string } | null {
  const explicitUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const explicitToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  // Explicit configuration wins as a pair; do not mix credentials from different databases.
  if (explicitUrl || explicitToken) {
    return explicitUrl && explicitToken ? { url: explicitUrl, token: explicitToken } : null;
  }
  // Vercel's native Upstash integration injects these server-only REST variables.
  const managedUrl = process.env.KV_REST_API_URL?.trim();
  const managedToken = process.env.KV_REST_API_TOKEN?.trim();
  return managedUrl && managedToken ? { url: managedUrl, token: managedToken } : null;
}

export function hasSharedStore() {
  return sharedStoreConfiguration() !== null;
}

export async function storeCommand(command: (string | number)[]): Promise<unknown> {
  const config = sharedStoreConfiguration();
  if (!config) throw new Error("共享存储尚未配置");
  const { url, token } = config;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("共享存储暂时不可用");
  const data = await response.json();
  if (data.error) throw new Error("共享存储请求失败");
  return data.result;
}

export async function readStored<T>(key: string): Promise<T | null> {
  if (hasSharedStore()) {
    const result = await storeCommand(["GET", "vp:" + key]);
    return typeof result === "string" ? JSON.parse(result) as T : null;
  }
  if (isHostedRuntime()) return null;
  const item = local.get(key);
  if (!item || item.expiresAt <= Date.now()) {
    local.delete(key);
    return null;
  }
  return JSON.parse(item.value) as T;
}

export async function writeStored(key: string, value: unknown, seconds: number) {
  const serialized = JSON.stringify(value);
  if (hasSharedStore()) {
    await storeCommand(["SET", "vp:" + key, serialized, "EX", Math.max(1, Math.floor(seconds))]);
    return;
  }
  if (isHostedRuntime()) throw new Error("线上服务需要共享存储");
  local.forEach((entry, id) => { if (entry.expiresAt <= Date.now()) local.delete(id); });
  local.set(key, { value: serialized, expiresAt: Date.now() + seconds * 1000 });
}

export async function deleteStored(key: string) {
  if (hasSharedStore()) await storeCommand(["DEL", "vp:" + key]);
  else local.delete(key);
}

// Consume a nonce once, including when callbacks hit different server instances.
export async function takeStored<T>(key: string): Promise<T | null> {
  if (hasSharedStore()) {
    const value = await storeCommand(["GETDEL", "vp:" + key]);
    return typeof value === "string" ? JSON.parse(value) as T : null;
  }
  if (isHostedRuntime()) throw new Error("线上服务需要共享存储");
  const entry = local.get(key);
  local.delete(key);
  return entry && entry.expiresAt > Date.now() ? JSON.parse(entry.value) as T : null;
}


/** Atomic increment + expiry: the same counter is shared by all instances and API versions. */
export async function reserveWindow(key: string, limit: number, seconds: number): Promise<boolean> {
  if (hasSharedStore()) {
    const count = await storeCommand(["EVAL",
      "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n",
      1, "vp:" + key, seconds]);
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1) throw new Error("Invalid shared counter");
    return count <= limit;
  }
  if (isHostedRuntime()) throw new Error("线上服务需要共享存储");
  local.forEach((entry, id) => { if (entry.expiresAt <= Date.now()) local.delete(id); });
  if (!local.has(key) && local.size >= 5000) throw new Error("本机请求过多");
  const entry = local.get(key);
  const count = (entry ? Number(entry.value) : 0) + 1;
  local.set(key, { value: JSON.stringify(count), expiresAt: entry?.expiresAt ?? Date.now() + seconds * 1000 });
  return count <= limit;
}

export function dailyAnalysisLimit() {
  const value = Number(process.env.DAILY_LIVE_LIMIT);
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 1000) : 15;
}
export function reserveDailyAnalysis() {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  return reserveWindow("budget:" + day, dailyAnalysisLimit(), 172800);
}
export function reserveDailyModelCall() {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const configured = Number(process.env.DAILY_MODEL_CALL_LIMIT);
  const limit = Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, 5000) : dailyAnalysisLimit() * 4;
  return reserveWindow("model-budget:" + day, limit, 172800);
}

export function reserveDailySourceRead() {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const configured = Number(process.env.DAILY_SOURCE_READ_LIMIT);
  const limit = Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, 10000) : dailyAnalysisLimit() * 10;
  return reserveWindow("source-budget:" + day, limit, 172800);
}

/** Lease ownership prevents an old worker from releasing a newer worker's lock. */
export async function acquireStoredLock(key: string, owner: string, seconds: number): Promise<boolean> {
  if (hasSharedStore()) return await storeCommand(["SET", "vp:" + key, owner, "NX", "EX", seconds]) === "OK";
  if (isHostedRuntime()) throw new Error("线上服务需要共享存储");
  const entry = local.get(key);
  if (entry && entry.expiresAt > Date.now()) return false;
  local.set(key, { value: owner, expiresAt: Date.now() + seconds * 1000 });
  return true;
}
export async function releaseStoredLock(key: string, owner: string) {
  if (hasSharedStore()) {
    await storeCommand(["EVAL", "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end", 1, "vp:" + key, owner]);
  } else if (local.get(key)?.value === owner) local.delete(key);
}
