import {
  searchZhihuSummaries,
  ZhihuRateLimitError,
  type ZhihuAnswer,
  type ZhihuSearchSortBy,
} from "./zhihu";

export const MIN_XRAY_SOURCES = 6;
const MAX_CANDIDATES = 24;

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

function sourceScore(source: ZhihuAnswer): number {
  const votes = typeof source.voteupCount === "number" && source.voteupCount >= 0 ? source.voteupCount : 0;
  const authority = typeof source.authorityLevel === "number" && source.authorityLevel >= 1 && source.authorityLevel <= 4
    ? source.authorityLevel : 0;
  const promotional = /不再伤身|完全无害|包治|神药|神效|分钟.{0,8}(?:抵|等于).{0,8}小时/.test(source.title || "");
  // These are observable selection signals, not a truth score or a medical credential.
  return Math.log10(votes + 1) * 6 + authority * 2 +
    (source.authorBadgeText ? 1 : 0) + Math.min(source.summary.length / 400, 2) - (promotional ? 10 : 0);
}

export function rankXRaySources(input: readonly ZhihuAnswer[]): ZhihuAnswer[] {
  const bySource = new Map<string, ZhihuAnswer>();
  for (const candidate of input) {
    const key = xraySourceKey(candidate);
    if (!key || candidate.summary.trim().length < 20) continue;
    const existing = bySource.get(key);
    if (!existing) { bySource.set(key, candidate); continue; }
    const preferred = sourceScore(candidate) > sourceScore(existing) ? candidate : existing;
    const longer = existing.summary.length > candidate.summary.length ? existing : candidate;
    bySource.set(key, {
      ...preferred,
      summary: longer.summary,
      selectedComments: Array.from(new Set([...existing.selectedComments, ...candidate.selectedComments])).slice(0, 3),
    });
  }
  const sorted = Array.from(bySource.values()).sort((left, right) => sourceScore(right) - sourceScore(left));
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

export function buildXRaySearchQueries(query: string): string[] {
  const original = query.trim().slice(0, 200);
  const core = original
    .replace(/应不应该|该不该|要不要|需不需要|有没有必要|有什么|有哪些|如何|怎么|怎样|是否|应该|值得|还是|方法|办法|措施|方案/g, " ")
    .replace(/[，。！？,.!?；;：:、]/g, " ")
    .replace(/[吗呢]+$/g, "").replace(/\s+/g, " ").trim();
  const expanded = /补救|补养/.test(core)
    ? core.replace(/补救|补养/g, "恢复") + " 方法 经验"
    : core + " 实际经验 适用条件";
  return Array.from(new Set([original, core, expanded].map((value) => value.trim().slice(0, 200))))
    .filter((value) => value.length >= 2).slice(0, 3);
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

export async function collectXRaySources(
  query: string,
  seed: readonly ZhihuAnswer[] = [],
  options: { expand?: boolean } = {},
): Promise<ZhihuAnswer[]> {
  let collected = rankXRaySources(seed);
  let lastError: unknown;
  let rateLimited = false;
  const queries = buildXRaySearchQueries(query);
  // Search once when six independent sources suffice; expand only when coverage needs it.
  for (const keyword of queries) {
    try {
      const batch = await cachedSummarySearch(keyword);
      collected = rankXRaySources([...collected, ...batch]);
      if (collected.length >= (options.expand ? 20 : MIN_XRAY_SOURCES)) break;
    } catch (error) {
      lastError = error;
      // A quota/frequency response must not trigger more variants or an automatic retry.
      if (error instanceof ZhihuRateLimitError) {
        rateLimited = true;
        break;
      }
    }
  }
  if (
    !rateLimited &&
    options.expand &&
    Boolean(process.env.ZHIHU_ACCESS_SECRET?.trim()) &&
    collected.length < 16
  ) {
    const topQuery = queries[1] || queries[0];
    if (topQuery) {
      try {
        const hotBatch = await cachedSummarySearch(topQuery, "VoteUpCount:desc");
        collected = rankXRaySources([...collected, ...hotBatch]);
      } catch (error) {
        lastError = error;
      }
    }
  }
  if (!collected.length && lastError) throw lastError;
  return collected;
}
