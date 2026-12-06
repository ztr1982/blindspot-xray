import { MAX_XRAY_CANDIDATE_SOURCES } from "../components/xray/xray-types";
import {
  analyzeTopicTimeliness,
  evaluateAnswerFreshness,
  hasUnnegatedPromoText,
  type TopicTimeliness,
} from "../components/xray/xray-source-signals";
import {
  searchZhihuSummaries,
  ZhihuRateLimitError,
  type ZhihuAnswer,
  type ZhihuSearchSortBy,
} from "./zhihu";

export const MIN_XRAY_SOURCES = 1;
const MAX_CANDIDATES = MAX_XRAY_CANDIDATE_SOURCES;

/** One answer/article remains one source, regardless of tracking URL or search query. */
export function xraySourceKey(source: Pick<ZhihuAnswer, "url">): string | null {
  try {
    const url = new URL(source.url);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.hostname === "zhihu.com" || url.hostname === "www.zhihu.com") {
      const answer = url.pathname.match(/^\/(?:question\/\d+\/)?answer\/(\d+)\/?$/);
      if (answer) return "answer:" + answer[1];
    }
    if (url.hostname === "zhuanlan.zhihu.com") {
      const article = url.pathname.match(/^\/p\/(\d+)\/?$/);
      if (article) return "article:" + article[1];
    }
  } catch { /* A malformed URL is not a citable independent source. */ }
  return null;
}

function extractQueryTokens(query?: string): string[] {
  if (!query) return [];
  const cleaned = query
    .replace(/应不应该|该不该|要不要|需不需要|有没有必要|有什么|有哪些|如何|怎么|怎样|是否|应该|值得|还是|请问|大家|觉得|认为|呢|吗/g, " ")
    .replace(/[，。！？,.!?；;：:、“”"'（）()\[\]【】]/g, " ")
    .trim();
  if (!cleaned) return [];
  const tokens: string[] = [];
  const seen = new Set<string>();
  const parts = cleaned.split(/\s+/);
  for (const part of parts) {
    if (!part) continue;
    if (/^[a-z0-9_-]{2,}$/i.test(part)) {
      const lower = part.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        tokens.push(lower);
      }
      continue;
    }
    const cjk = part.replace(/[^\u4e00-\u9fff]/g, "");
    if (cjk.length >= 2 && cjk.length <= 4) {
      if (!seen.has(cjk)) {
        seen.add(cjk);
        tokens.push(cjk);
      }
    } else if (cjk.length > 4) {
      for (let i = 0; i <= cjk.length - 2; i += 2) {
        const sub = cjk.slice(i, Math.min(cjk.length, i + 3));
        if (sub.length >= 2 && !seen.has(sub)) {
          seen.add(sub);
          tokens.push(sub);
        }
      }
    }
    if (tokens.length >= 10) break;
  }
  return tokens.slice(0, 10);
}

function topicRelevanceAdjustment(source: ZhihuAnswer, queryTokens: readonly string[]): number {
  if (queryTokens.length === 0) return 0;
  const haystack = ((source.title || "") + " " + source.summary).toLowerCase();
  let hits = 0;
  for (const token of queryTokens) {
    if (haystack.includes(token)) hits++;
  }
  if (hits === 0 && queryTokens.length >= 2) return -8;
  if (hits >= 2) return Math.min(4.5, hits * 1.5);
  return hits > 0 ? 1 : 0;
}

function isPromotionalCandidate(source: ZhihuAnswer): boolean {
  if (/不再伤身|完全无害|包治|神药|神效|分钟.{0,8}(?:抵|等于).{0,8}小时/.test(source.title || "")) {
    return true;
  }
  return (
    hasUnnegatedPromoText(source.title || "").hasPromo ||
    hasUnnegatedPromoText(source.summary || "").hasPromo
  );
}

function sourceFreshnessScore(source: ZhihuAnswer, timeliness?: TopicTimeliness): number {
  if (!timeliness || typeof source.editTime !== "number") return 0;
  const f = evaluateAnswerFreshness(
    source.editTime,
    timeliness.isFastMoving,
    timeliness.referenceNowSec,
  );
  if (!f.yearMonth) return 0;
  if (f.isOlder) return -4.5;
  const recentThreshold = timeliness.isFastMoving ? 3 : 12;
  return f.ageMonths <= recentThreshold ? 2.5 : 0.8;
}

function sourceScore(
  source: ZhihuAnswer,
  queryTokens: readonly string[] = [],
  timeliness?: TopicTimeliness,
): number {
  const votes = typeof source.voteupCount === "number" && source.voteupCount >= 0 ? source.voteupCount : 0;
  const authority = typeof source.authorityLevel === "number" && source.authorityLevel >= 1 && source.authorityLevel <= 4
    ? source.authorityLevel : 0;
  const promotional = isPromotionalCandidate(source);
  // These are observable selection signals, not a truth score or a medical credential.
  return Math.log10(votes + 1) * 6 + authority * 2 +
    (source.authorBadgeText ? 1 : 0) + Math.min(source.summary.length / 400, 2) +
    topicRelevanceAdjustment(source, queryTokens) +
    sourceFreshnessScore(source, timeliness) -
    (promotional ? 14 : 0);
}

export function rankXRaySources(input: readonly ZhihuAnswer[], query?: string): ZhihuAnswer[] {
  const queryTokens = extractQueryTokens(query);
  const timeliness = analyzeTopicTimeliness(query || "", input);
  const bySource = new Map<string, ZhihuAnswer>();
  for (const candidate of input) {
    const key = xraySourceKey(candidate);
    if (!key || candidate.summary.trim().length < 20) continue;
    const existing = bySource.get(key);
    if (!existing) { bySource.set(key, candidate); continue; }
    const preferred =
      sourceScore(candidate, queryTokens, timeliness) > sourceScore(existing, queryTokens, timeliness)
        ? candidate
        : existing;
    const longer = existing.summary.length > candidate.summary.length ? existing : candidate;
    bySource.set(key, {
      ...preferred,
      summary: longer.summary,
      selectedComments: Array.from(new Set([...existing.selectedComments, ...candidate.selectedComments])).slice(0, 3),
    });
  }
  const sorted = Array.from(bySource.values()).sort(
    (left, right) =>
      sourceScore(right, queryTokens, timeliness) - sourceScore(left, queryTokens, timeliness),
  );
  const signatures = new Set<string>();
  const seenAuthors = new Set<string>();
  const first: ZhihuAnswer[] = [];
  const repeatedAuthors: ZhihuAnswer[] = [];
  for (const candidate of sorted) {
    const signature = candidate.summary.replace(/\s+/g, "");
    if (signatures.has(signature)) continue;
    signatures.add(signature);
    const namedAuthor = candidate.authorName && !/^(知乎用户|匿名|知乎回答)/.test(candidate.authorName)
      ? candidate.authorName : null;
    if (namedAuthor && seenAuthors.has(namedAuthor)) repeatedAuthors.push(candidate);
    else {
      first.push(candidate);
      if (namedAuthor) seenAuthors.add(namedAuthor);
    }
  }
  return [...first, ...repeatedAuthors].slice(0, MAX_CANDIDATES);
}

/**
 * 为大模型抽卡挑选候选来源窗口：优先保留非推广、时效较新的回答进入前席，
 * 以确保默认开启「屏蔽广告」「屏蔽较早回答」后仍能保留充足高质量观点。
 */
export function prioritizeCleanFreshSources(
  input: readonly ZhihuAnswer[],
  query = "",
  limit = 22,
): ZhihuAnswer[] {
  const timeliness = analyzeTopicTimeliness(query, input);
  const cleanFresh: ZhihuAnswer[] = [];
  const cleanOlder: ZhihuAnswer[] = [];
  const promoOther: ZhihuAnswer[] = [];

  for (const source of input) {
    const promo = isPromotionalCandidate(source);
    const older = evaluateAnswerFreshness(
      source.editTime,
      timeliness.isFastMoving,
      timeliness.referenceNowSec,
    ).isOlder;
    if (!promo && !older) cleanFresh.push(source);
    else if (!promo) cleanOlder.push(source);
    else promoOther.push(source);
  }

  return [...cleanFresh, ...cleanOlder, ...promoOther].slice(0, limit);
}

export function buildXRaySearchQueries(query: string): string[] {
  const original = query.trim().slice(0, 200);
  const core = original
    .replace(/应不应该|该不该|要不要|需不需要|有没有必要|有什么|有哪些|如何|怎么|怎样|是否|应该|值得|还是|方法|办法|措施|方案/g, " ")
    .replace(/[，。！？,.!?；;：:、]/g, " ")
    .replace(/[吗呢]+$/g, "").replace(/\s+/g, " ").trim();
  const expanded = /补救|补养/.test(core)
    ? core.replace(/补救|补养/g, "恢复") + " 方法 经验"
    : core + " 实际经验 适用条件";
  const tradeoffs = core + " 利弊 过来人 建议";
  return Array.from(new Set([original, core, expanded, tradeoffs].map((value) => value.trim().slice(0, 200))))
    .filter((value) => value.length >= 2).slice(0, 4);
}

const POLE_CONNECTORS = /或者|还是|\svs\s|或/i;
const POLE_TRAILING_PUNCTUATION = /[？?。．.!！,，;；:：、…~～"'“”‘’（）()【】\[\]」』》〉]+$/;

/**
 * Deterministically split a two-option question into one search query per side.
 * Pure string handling: no model and no network call.
 */
export function buildPoleQueries(query: string): string[] {
  const raw = query.trim();
  if (!raw) return [];
  const cleaned = raw.replace(POLE_TRAILING_PUNCTUATION, "").trim();
  if (!cleaned) return [];
  const connector = POLE_CONNECTORS.exec(cleaned);
  if (!connector) return [];
  const left = cleaned.slice(0, connector.index).trim();
  const right = cleaned.slice(connector.index + connector[0].length).trim();
  if (left.length < 2 || left.length > 24) return [];
  if (right.length < 2 || right.length > 24) return [];
  if (left === right) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const side of [left, right]) {
    const candidate = (side + " 亲身经历 理由").slice(0, 200);
    if (candidate === raw || candidate === cleaned || seen.has(candidate)) continue;
    seen.add(candidate);
    result.push(candidate);
  }
  return result.slice(0, 2);
}

type SourceSnapshot = { answers: ZhihuAnswer[]; expires: number };
const sourceGlobals = globalThis as typeof globalThis & {
  xraySearchSnapshots?: Map<string, SourceSnapshot>;
  xraySearchPending?: Map<string, Promise<ZhihuAnswer[]>>;
};
const snapshots = sourceGlobals.xraySearchSnapshots ??= new Map<string, SourceSnapshot>();
const pendingSearches = sourceGlobals.xraySearchPending ??= new Map<string, Promise<ZhihuAnswer[]>>();

async function cachedSummarySearch(
  query: string,
  sortBy?: ZhihuSearchSortBy,
): Promise<ZhihuAnswer[]> {
  const cacheKey = sortBy ? `${sortBy}:${query}` : query;
  const cached = snapshots.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.answers;
  if (cached) snapshots.delete(cacheKey);
  const pending = pendingSearches.get(cacheKey);
  if (pending) return pending;
  const searchPromise = sortBy
    ? searchZhihuSummaries(query, { sortBy })
    : searchZhihuSummaries(query);
  const task = searchPromise.then((answers) => {
    snapshots.forEach((entry, key) => { if (entry.expires <= Date.now()) snapshots.delete(key); });
    if (snapshots.size >= 80) snapshots.delete(snapshots.keys().next().value as string);
    snapshots.set(cacheKey, { answers, expires: Date.now() + 30 * 60 * 1000 });
    return answers;
  });
  pendingSearches.set(cacheKey, task);
  try { return await task; } finally { pendingSearches.delete(cacheKey); }
}

function normalizeExtraQueries(
  extraQueries: readonly string[] | undefined,
  baseQueries: readonly string[],
): string[] {
  if (!extraQueries || extraQueries.length === 0) return [];
  const seen = new Set(baseQueries);
  const result: string[] = [];
  for (const entry of extraQueries) {
    if (typeof entry !== "string") continue;
    const value = entry.trim().slice(0, 200).trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
    if (result.length >= 3) break;
  }
  return result;
}

export async function collectXRaySources(
  query: string,
  seed: readonly ZhihuAnswer[] = [],
  options: { expand?: boolean; extraQueries?: readonly string[] } = {},
): Promise<ZhihuAnswer[]> {
  let collected = rankXRaySources(seed, query);
  let lastError: unknown;
  let rateLimited = false;
  const queries = buildXRaySearchQueries(query);
  const targetPool = options.expand ? 28 : 16;
  const activeQueries = options.expand ? queries : queries.slice(0, 3);
  for (const keyword of activeQueries) {
    try {
      const batch = await cachedSummarySearch(keyword);
      collected = rankXRaySources([...collected, ...batch], query);
      if (collected.length >= targetPool) break;
    } catch (error) {
      lastError = error;
      // A quota/frequency response must not trigger more variants or an automatic retry.
      if (error instanceof ZhihuRateLimitError) {
        rateLimited = true;
        break;
      }
    }
  }
  if (!rateLimited && collected.length < targetPool) {
    // Targeted side queries only top up a still-thin pool after the base pass.
    const extraQueries = normalizeExtraQueries(options.extraQueries, queries);
    for (const keyword of extraQueries) {
      try {
        const batch = await cachedSummarySearch(keyword);
        collected = rankXRaySources([...collected, ...batch], query);
        if (collected.length >= targetPool) break;
      } catch (error) {
        lastError = error;
        // A quota/frequency response must end the run at once, with no retry.
        if (error instanceof ZhihuRateLimitError) {
          rateLimited = true;
          break;
        }
      }
    }
  }
  if (
    !rateLimited &&
    Boolean(process.env.ZHIHU_ACCESS_SECRET?.trim())
  ) {
    const topQuery = queries[1] || queries[0];
    if (collected.length < (options.expand ? 22 : 14) && topQuery) {
      try {
        const hotBatch = await cachedSummarySearch(topQuery, "VoteUpCount:desc");
        collected = rankXRaySources([...collected, ...hotBatch], query);
      } catch (error) {
        lastError = error;
        if (error instanceof ZhihuRateLimitError) rateLimited = true;
      }
    }
    const timelinessNow = analyzeTopicTimeliness(query, collected);
    const cleanFreshCount = collected.filter(
      (s) =>
        !isPromotionalCandidate(s) &&
        !evaluateAnswerFreshness(
          s.editTime,
          timelinessNow.isFastMoving,
          timelinessNow.referenceNowSec,
        ).isOlder,
    ).length;
    // 若当前无推广且近期回答仍偏少（< 10 条），顺手补查一次最新时间线，确保开启屏蔽后内容充足
    if (!rateLimited && ((options.expand && collected.length < 20) || cleanFreshCount < 10) && topQuery) {
      try {
        const recentBatch = await cachedSummarySearch(topQuery, "EditTime:desc");
        collected = rankXRaySources([...collected, ...recentBatch], query);
      } catch (error) {
        lastError = error;
      }
    }
  }
  if (!collected.length && lastError) throw lastError;
  return collected;
}
