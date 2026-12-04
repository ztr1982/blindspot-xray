/**
 * 第二部分实时素材管线（§17.1）
 *
 * 1) search zhihu ≤10 → 取最相关的 ≤3 个「问题」；
 * 2) 每题 question answers 首屏 ≤50，并发 ≤2，无自动翻页、无隐性反查 / 热榜；
 * 3) 按 answer:<id> 归并，优先保留 answers 接口摘要正文；
 * 4) 作者 / 赞数只按同一回答的 search 命中合并，不按问题或标题混挂；
 * 5) 候选 ≤150、模型输入 ≤20 条 / 24000 字符 / 每条 ≤1800。
 * 原始素材表只在本次服务端请求内使用，不通过跨请求内存缓存传递。
 */

import type {
  InsufficientReason,
  SourceCatalog,
  SourceCatalogEntry,
} from "@/components/pre-mortem/journey-schema";
import { JOURNEY_CONSTANTS } from "@/components/pre-mortem/journey-schema";
import {
  cleanZhihuSummaryHtml,
  getZhihuAnswerPage,
  getZhihuSearchPage,
  ZhihuRateLimitError,
} from "./zhihu";

export interface SourceCandidate {
  sourceId: string;
  url: string;
  summary: string;
  authorName: string | null;
  voteupCount: number | null;
  comments: readonly string[];
  questionId: string | null;
}

export interface JourneySourceCollection {
  catalog: SourceCatalog;
  candidates: readonly SourceCandidate[];
  questions: readonly string[];
  requestCount: number;
  stoppedBy: InsufficientReason | null;
  degradations: readonly { code: string; stationId: null }[];
}

export interface CollectOptions {
  signal: AbortSignal;
  timeoutMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? cleanZhihuSummaryHtml(value, 10000).replace(/\s+/g, " ").trim() : "";
}

function answerIdOf(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;
  const match = /\/answer\/(\d+)/.exec(rawUrl);
  return match ? match[1] : null;
}

function questionIdOf(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;
  const match = /\/question\/(\d+)/.exec(rawUrl);
  return match ? match[1] : null;
}

function canonicalUrl(rawUrl: unknown, answerId: string, questionId: string | null): string | null {
  if (typeof rawUrl !== "string") return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.hostname !== "www.zhihu.com") return null;
    return questionId
      ? `https://www.zhihu.com/question/${questionId}/answer/${answerId}`
      : `https://www.zhihu.com/answer/${answerId}`;
  } catch {
    return null;
  }
}

function cleanCommentText(raw: string): string {
  return cleanZhihuSummaryHtml(raw, 600).replace(/\s+/g, " ").trim();
}

function isSubstantiveComment(content: string): boolean {
  const withoutTags = content.replace(/\[[^\]]{1,8}\]/g, "").replace(/[。！？、，,.!\s~～]+/g, "").trim();
  return withoutTags.length >= 12;
}

function commentsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (out.length >= 3) break;
    const raw = isRecord(item) && typeof item.Content === "string" ? item.Content : "";
    const content = cleanCommentText(raw);
    if (content && isSubstantiveComment(content)) out.push(content.slice(0, 500));
  }
  return out;
}

function isRateLimited(error: unknown): boolean {
  if (error instanceof ZhihuRateLimitError) return true;
  const code = isRecord(error) && typeof error.code === "string" ? error.code : "";
  return code === "ZHIHU_RATE_LIMIT" || code === "30001" || code === "30002";
}

async function fetchQuestionAnswers(
  urls: readonly string[],
  signal: AbortSignal,
  timeoutMs: number,
): Promise<{ results: Array<{ url: string; items: readonly unknown[] }>; failures: number; rateLimited: boolean }> {
  const results: Array<{ url: string; items: readonly unknown[] }> = [];
  let failures = 0;
  let rateLimited = false;
  // 并发上限 2，单次网络调用不自动重试。
  for (let i = 0; i < urls.length; i += JOURNEY_CONSTANTS.ANSWER_FETCH_CONCURRENCY) {
    if (signal.aborted || rateLimited) break;
    const batch = urls.slice(i, i + JOURNEY_CONSTANTS.ANSWER_FETCH_CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map(async (url) => {
        const page = await getZhihuAnswerPage(url, {
          limit: JOURNEY_CONSTANTS.ANSWERS_PER_QUESTION,
          signal,
          timeoutMs,
          maxAttempts: 1,
        });
        return { url, items: page.items };
      }),
    );
    for (const item of settled) {
      if (item.status === "fulfilled") results.push(item.value);
      else {
        failures += 1;
        if (isRateLimited(item.reason)) rateLimited = true;
      }
    }
  }
  return { results, failures, rateLimited };
}

function buildLiveSearchQuery(decision: string): string {
  const clean = decision.trim().replace(/\s+/g, " ");
  if (clean.length <= 26) return clean;
  const compact = clean
    .replace(/请问|我想问一下|想问|纠结|到底|究竟|是不是|能否|可不可以|怎么选|怎么办|好不好|还是说|还是/g, " ")
    .replace(/[？?！!。，、,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return compact.length >= 6 ? compact.slice(0, 32) : clean.slice(0, 32);
}

/** 一次 search + 1–3 次 answers（2–4 次知乎请求），失败按显式降级保留已有素材。 */
export async function collectJourneySources(
  decision: string,
  options: CollectOptions,
): Promise<JourneySourceCollection> {
  const degradations: { code: string; stationId: null }[] = [];
  const timeoutMs = options.timeoutMs ?? 12000;
  let stoppedBy: InsufficientReason | null = null;
  let requestCount = 0;

  const catalog: Record<string, SourceCatalogEntry> = {};
  const qidCounts = new Map<string, number>();

  let searchItems: readonly unknown[] = [];
  try {
    requestCount += 1;
    const searchQuery = buildLiveSearchQuery(decision);
    const page = await getZhihuSearchPage(searchQuery, { count: 10, signal: options.signal, timeoutMs });
    searchItems = page.items.slice(0, 10);
  } catch (error) {
    if (isRateLimited(error)) stoppedBy = "quota";
    else stoppedBy = "network";
    degradations.push({ code: stoppedBy, stationId: null });
  }

  // 初次 search 的每条回答本身也是合格素材（不抓文章页、不爬取）。
  for (const item of searchItems) {
    if (!isRecord(item)) continue;
    const answerId = answerIdOf(item.Url);
    if (!answerId) continue;
    const questionId = questionIdOf(item.Url);
    const summary = text(item.ContentText);
    const url = canonicalUrl(item.Url, answerId, questionId);
    if (!summary || !url) continue;
    const sourceId = "answer:" + answerId;
    const votes = item.VoteUpCount;
    catalog[sourceId] = {
      sourceId,
      url,
      authorName: typeof item.AuthorName === "string" && item.AuthorName.trim() ? item.AuthorName.trim() : null,
      voteupCount: typeof votes === "number" && Number.isSafeInteger(votes) && votes >= 0 ? votes : null,
      summary,
      comments: commentsOf(item.CommentInfoList),
    };
    if (questionId) qidCounts.set(questionId, (qidCounts.get(questionId) || 0) + 1);
  }

  const questions = [...qidCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, JOURNEY_CONSTANTS.MAX_QUESTIONS)
    .map(([qid]) => "https://www.zhihu.com/question/" + qid);

  if (!stoppedBy && questions.length > 0 && !options.signal.aborted) {
    const fetched = await fetchQuestionAnswers(questions, options.signal, timeoutMs);
    requestCount += questions.length;
    if (fetched.failures > 0) degradations.push({ code: "partial-source-failure", stationId: null });
    if (fetched.rateLimited) {
      stoppedBy = "quota";
      degradations.push({ code: "quota", stationId: null });
    }
    for (const page of fetched.results) {
      const pageQid = questionIdOf(page.url);
      for (const raw of page.items) {
        if (!isRecord(raw)) continue;
        const answerId = answerIdOf(raw.Url);
        if (!answerId) continue;
        const summary = text(raw.Summary);
        if (!summary) continue;
        const sourceId = "answer:" + answerId;
        const url = canonicalUrl(raw.Url, answerId, pageQid);
        if (!url) continue;
        const existing = catalog[sourceId];
        if (existing) {
          // 优先保留 answers 接口的摘要正文；只补元信息，绝不按问题 / 标题混挂作者赞数。
          catalog[sourceId] = {
            ...existing,
            url,
            summary: summary.length > existing.summary.length ? summary : existing.summary,
          };
        } else {
          catalog[sourceId] = {
            sourceId, url, summary,
            authorName: null, voteupCount: null, comments: [],
          };
        }
      }
    }
  }

  const candidates: SourceCandidate[] = Object.values(catalog)
    .slice(0, JOURNEY_CONSTANTS.MAX_SOURCE_CANDIDATES)
    .map((entry) => ({
      sourceId: entry.sourceId,
      url: entry.url,
      summary: entry.summary,
      authorName: entry.authorName,
      voteupCount: entry.voteupCount,
      comments: entry.comments,
      questionId: questionIdOf(entry.url),
    }));

  if (candidates.length === 0 && !stoppedBy) {
    stoppedBy = "search-empty";
    degradations.push({ code: "search-empty", stationId: null });
  }

  return { catalog, candidates, questions, requestCount, stoppedBy, degradations };
}

function trimAtSentenceBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const rawSlice = text.slice(0, maxChars);
  if (rawSlice.length < 300) return rawSlice;
  for (let i = rawSlice.length - 1; i >= Math.floor(rawSlice.length * 0.65); i--) {
    if ("。！？…!?".includes(rawSlice[i])) return rawSlice.slice(0, i + 1);
  }
  return rawSlice;
}

/**
 * 模型输入筛选：按相关性（决定关键词命中 + 做法/情境覆盖 + 句意完整性），不按赞数决定做法优劣。
 * 最多 20 条、总 24000 字符、每条最多 1800（按完整句边界裁剪）；服务端仍保留完整摘要供逐字校验。
 */
export function buildModelSources(
  candidates: readonly SourceCandidate[],
  decision: string,
): Array<{ sourceId: string; text: string }> {
  const keywords = Array.from(new Set(
    decision
      .replace(/还是说|还是|或者|抑或|到底|究竟|是否|以及/g, " ")
      .replace(/[，。？！、vs\s]/gi, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2),
  )).slice(0, 10);
  const behaviorHint = /先|再|投|面|简历|存|算|留|回|买|租|换|降|休息|准备|社保|offer|试|等|签|贷|攒|借|搬|选|报|考|找|接|扛|撑|查|看|熬|停|缓|谈|刷/;
  const noiseHint = /扫码|私信|加微|公众号|免费领取|训练营|点击下方/;

  const scored = candidates.map((c) => {
    let score = 0;
    for (const word of keywords) if (c.summary.includes(word)) score += 2;
    if (behaviorHint.test(c.summary)) score += 1;
    if (c.summary.length >= 100 && /[。！？]$/.test(c.summary)) score += 1;
    if (c.summary.length < 40 || noiseHint.test(c.summary)) score -= 2;
    return { candidate: c, score };
  }).sort((a, b) => b.score - a.score);

  const out: Array<{ sourceId: string; text: string }> = [];
  let total = 0;
  for (const { candidate } of scored) {
    if (out.length >= JOURNEY_CONSTANTS.MAX_MODEL_SOURCES) break;
    const slice = trimAtSentenceBoundary(candidate.summary, JOURNEY_CONSTANTS.MAX_MODEL_SOURCE_CHARS_EACH);
    if (total + slice.length > JOURNEY_CONSTANTS.MAX_MODEL_SOURCE_CHARS) break;
    out.push({ sourceId: candidate.sourceId, text: slice });
    total += slice.length;
  }
  return out;
}
