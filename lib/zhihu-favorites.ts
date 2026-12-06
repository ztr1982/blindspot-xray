import { createHash } from "node:crypto";
import { analyzeLiveQuestion } from "@/lib/analyzer";
import { getOrAnalyzePrism } from "@/lib/prism-live";
import { getZhihuQuestionId, requestZhihuData, type ZhihuAnswer } from "@/lib/zhihu";
import { readStored, reserveDailyAnalysis, writeStored } from "@/lib/prism-store";
import { ZhihuUserError, type ZhihuSession } from "@/lib/zhihu-oauth";
import type { PrismResult } from "@/components/prism-constants";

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

export async function listFolders(session: ZhihuSession, refresh = false) {
  const key = "folders:" + session.id;
  if (!refresh) {
    const cached = await readStored<FavoriteFolder[]>(key);
    if (cached) return cached;
  }
  const data = await requestZhihuData("user/favlists", { Limit: "50" }, session.accessToken);
  const folders = (Array.isArray(data.Items) ? data.Items : []).flatMap((row: unknown) => {
    const item = record(row);
    const id = String(item.UrlToken ?? "");
    if (item.IsPublic !== true || !/^[1-9]\d{0,19}$/.test(id)) return [];
    return [{ id, title: text(item.Title) || "未命名收藏夹", description: text(item.Description) }];
  });
  await writeStored(key, folders, Math.min(300, Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000))));
  return folders;
}

export async function listItems(session: ZhihuSession, folderId: string, offset: string, refresh = false) {
  const folders = await listFolders(session);
  if (!folders.some(({ id }) => id === folderId)) throw new ZhihuUserError("FOLDER_NOT_FOUND", 404, "未找到你授权的公开收藏夹。");
  if (!/^\d{1,19}$/.test(offset) || BigInt(offset) > BigInt("9223372036854775807")) {
    throw new ZhihuUserError("INVALID_OFFSET", 400, "收藏夹页码无效。");
  }
  const key = "favorites:" + session.id + ":" + folderId + ":" + offset;
  if (!refresh) {
    const saved = await readStored<{ items: FavoriteItem[]; nextOffset: string | null }>(key);
    if (saved) return saved;
  }
  const data = await requestZhihuData("user/favlist_contents", { FavlistUrlToken: folderId, Offset: offset, Limit: "20" }, session.accessToken);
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
  const nextOffset = next && /^\d{1,19}$/.test(next) && next !== offset ? next : null;
  const result = { items, nextOffset };
  await writeStored(key, result, Math.min(300, Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000))));
  return result;
}

export async function analyzeFavorite(session: ZhihuSession, folderId: string, offset: string, itemId: string) {
  const { items } = await listItems(session, folderId, offset);
  const item = items.find(({ id }) => id === itemId);
  if (!item) throw new ZhihuUserError("ITEM_NOT_FOUND", 404, "收藏内容已变化，请刷新后重试。");
  const questionId = getZhihuQuestionId(item.url);
  if (questionId) return getOrAnalyzePrism(questionId, { knownTitle: item.title });

  if (item.type !== "article" || item.summary.trim().length < 30) {
    throw new ZhihuUserError("SUMMARY_INSUFFICIENT", 422, "这篇内容的公开摘要太短，暂时无法可靠折射。可以打开知乎原文阅读。");
  }
  const analysisId = "article_" + item.id;
  const key = "private-analysis:" + session.id + ":" + analysisId;
  const cached = await readStored<PrismResult>(key);
  if (cached) return cached;
  if (!await reserveDailyAnalysis()) throw new ZhihuUserError("DAILY_ANALYSIS_LIMIT", 429, "今天的分析次数已用完，请稍后再试或先体验离线案例。");
  const answer: ZhihuAnswer = { id: item.id, url: item.url, summary: item.summary, authorName: item.author, voteupCount: item.votes, selectedComments: [] };
  const analyzed = await analyzeLiveQuestion({
    questionId: analysisId, knownTitle: item.title,
    updatedAt: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date()),
    answers: [answer],
  });
  const result: PrismResult = { ...analyzed, sourceMode: "live", sourceUrl: item.url, sourceKind: "article", topDivergence: [] };
  await writeStored(key, result, Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000)));
  return result;
}

export function readFavoriteAnalysis(session: ZhihuSession, analysisId: string) {
  if (!/^article_[a-f0-9]{24}$/.test(analysisId)) return null;
  return readStored<PrismResult>("private-analysis:" + session.id + ":" + analysisId);
}
