import { createHash } from "node:crypto";
import { consumeSourceReadBudget, sharedCached } from "./xray-server-policy";
import { requestZhihuData } from "@/lib/zhihu";
import { ZhihuUserError, type ZhihuSession } from "@/lib/zhihu-oauth";

export interface FavoriteFolder { id: string; title: string; description: string }
export interface FavoriteItem { id: string; type: string; url: string; title: string; summary: string; author: string | null; votes: number | null }

function text(value: unknown) { return typeof value === "string" ? value : ""; }
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function safeContentUrl(input: unknown): string | null {
  try {
    const url = new URL(text(input));
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if ((url.hostname === "www.zhihu.com" || url.hostname === "zhihu.com") &&
        /^\/question\/[1-9]\d*(?:\/answer\/[1-9]\d*)?\/?$/.test(url.pathname)) return url.origin + url.pathname;
    if (url.hostname === "zhuanlan.zhihu.com" && /^\/p\/[1-9]\d*\/?$/.test(url.pathname)) return url.origin + url.pathname;
    return null;
  } catch { return null; }
}

const pendingReads = new Map<string, Promise<unknown>>();
function cachedFavoriteRead<T>(session: ZhihuSession, namespace: string, identity: unknown, generate: () => Promise<T>, refresh = false): Promise<T> {
  const scope = { sessionId: session.id, identity };
  const key = namespace + JSON.stringify(scope);
  const existing = pendingReads.get(key);
  if (existing && !refresh) return existing as Promise<T>;
  const task = sharedCached(namespace, scope, generate, {
    force: refresh,
    budget: false,
    seconds: Math.min(300, Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000))),
    waitForMs: 32000,
  }).finally(() => { if (pendingReads.get(key) === task) pendingReads.delete(key); });
  pendingReads.set(key, task);
  return task;
}

export async function listFolders(session: ZhihuSession, refresh = false) {
  return cachedFavoriteRead(session, "favorites-folders-v1", {}, async () => {
    await consumeSourceReadBudget();
    const data = await requestZhihuData("user/favlists", { Limit: "50" }, session.accessToken);
    return (Array.isArray(data.Items) ? data.Items : []).flatMap((row: unknown) => {
      const item = record(row);
      const id = String(item.UrlToken ?? "");
      if (item.IsPublic !== true || !/^[1-9]\d{0,19}$/.test(id)) return [];
      return [{ id, title: text(item.Title) || "未命名收藏夹", description: text(item.Description) }];
    });
  }, refresh);
}

function normalizeOffset(offset: string): string {
  if (!/^\d{1,19}$/.test(offset) || BigInt(offset) > BigInt("9223372036854775807")) {
    throw new ZhihuUserError("INVALID_OFFSET", 400, "收藏夹页码无效。");
  }
  return BigInt(offset).toString();
}

export async function listItems(session: ZhihuSession, folderId: string, offset: string, refresh = false) {
  const canonicalOffset = normalizeOffset(offset);
  const folders = await listFolders(session);
  if (!folders.some(({ id }) => id === folderId)) throw new ZhihuUserError("FOLDER_NOT_FOUND", 404, "未找到你授权的公开收藏夹。");
  return cachedFavoriteRead(session, "favorites-items-v1", { folderId, offset: canonicalOffset }, async () => {
    await consumeSourceReadBudget();
    const data = await requestZhihuData("user/favlist_contents", { FavlistUrlToken: folderId, Offset: canonicalOffset, Limit: "20" }, session.accessToken);
    const items = (Array.isArray(data.Items) ? data.Items : []).flatMap((row: unknown) => {
      const item = record(row);
      const url = safeContentUrl(item.Url);
      if (!url) return [];
      const author = record(item.Author);
      return [{
        id: createHash("sha256").update(url).digest("hex").slice(0, 24),
        type: text(item.ContentType), url, title: text(item.Title) || "知乎收藏内容",
        summary: text(item.Summary), author: text(author.Name) || null,
        votes: typeof item.LikeCount === "number" && Number.isSafeInteger(item.LikeCount) ? item.LikeCount : null,
      }];
    });
    const paging = record(data.Paging);
    const next = paging.IsEnd === false ? String(paging.NextOffset ?? "") : null;
    let nextOffset: string | null = null;
    if (next) {
      try { const normalized = normalizeOffset(next); if (normalized !== canonicalOffset) nextOffset = normalized; }
      catch { /* Invalid upstream pagination cannot become another request. */ }
    }
    return { items, nextOffset };
  }, refresh);
}
