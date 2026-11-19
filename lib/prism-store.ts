// Shared server-side storage for sessions and analysis results.
type Entry = { value: string; expiresAt: number };
const globals = globalThis as typeof globalThis & { prismStore?: Map<string, Entry> };
const local = globals.prismStore ??= new Map<string, Entry>();

export function hasSharedStore() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

export async function storeCommand(command: (string | number)[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("共享存储尚未配置");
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
  if (process.env.VERCEL) return null;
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
  if (process.env.VERCEL) throw new Error("线上服务需要共享存储");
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
  const entry = local.get(key);
  local.delete(key);
  return entry && entry.expiresAt > Date.now() ? JSON.parse(entry.value) as T : null;
}

export async function reserveDailyAnalysis() {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const limit = Math.max(1, Number(process.env.DAILY_LIVE_LIMIT) || 15);
  const key = "budget:" + day;
  if (hasSharedStore()) {
    const count = await storeCommand([
      "EVAL", "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],172800) end; return n",
      1, "vp:" + key,
    ]);
    return typeof count === "number" && count <= limit;
  }
  if (process.env.VERCEL) throw new Error("线上服务需要共享存储");
  const entry = local.get(key);
  const count = (entry && entry.expiresAt > Date.now() ? Number(entry.value) : 0) + 1;
  local.set(key, { value: JSON.stringify(count), expiresAt: Date.now() + 172800000 });
  return count <= limit;
}
