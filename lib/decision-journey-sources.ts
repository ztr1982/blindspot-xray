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

import { createHash, randomBytes } from "node:crypto";
import type {
  InsufficientReason,
  SourceCatalog,
  SourceCatalogEntry,
} from "@/components/pre-mortem/journey-schema";
import { JOURNEY_CONSTANTS } from "@/components/pre-mortem/journey-schema";
import { acquireStoredLock, deleteStored, readStored, releaseStoredLock, writeStored } from "./prism-store";
import { consumeAnalysisBudget, consumeSourceReadBudget, ServerPolicyError } from "./xray-server-policy";
import { rememberJourneyCatalog } from "./decision-journey-catalog";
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
  signal?: AbortSignal;
  timeoutMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const ZHIHU_EMOTICON_RE =
  /\[(?:捂脸|大哭|捂嘴|赞同|笑哭|流泪|尴尬|吐血|思考|doge|滑稽|偷笑|惊喜|惊呆|撇嘴|白眼|发怒|衰|敲打|再见|擦汗|抠鼻|鼓掌|坏笑|左哼哼|右哼哼|哈欠|鄙视|委屈|快哭了|阴险|亲亲|可怜|菜刀|微笑|害羞|得意|傲慢|饥饿|困|惊恐|憨笑|悠闲|奋斗|咒骂|疑问|嘘|晕|折磨|凋谢|示爱|爱心|心碎|玫瑰|礼物|抱拳|勾引|拳头|差劲|爱你)\]/g;

function text(value: unknown): string {
  return typeof value === "string"
    ? cleanZhihuSummaryHtml(value, 10000).replace(ZHIHU_EMOTICON_RE, "").replace(/\s+/g, " ").trim()
    : "";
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
  return cleanZhihuSummaryHtml(raw, 600).replace(ZHIHU_EMOTICON_RE, "").replace(/\s+/g, " ").trim();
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
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<{ results: Array<{ url: string; items: readonly unknown[] }>; failures: number; rateLimited: boolean }> {
  const results: Array<{ url: string; items: readonly unknown[] }> = [];
  let failures = 0;
  let rateLimited = false;
  // 并发上限 2，单次网络调用不自动重试。
  for (let i = 0; i < urls.length; i += JOURNEY_CONSTANTS.ANSWER_FETCH_CONCURRENCY) {
    if (signal?.aborted || rateLimited) break;
    const batch = urls.slice(i, i + JOURNEY_CONSTANTS.ANSWER_FETCH_CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map(async (url) => {
        await consumeSourceReadBudget();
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
        if (item.reason instanceof ServerPolicyError) throw item.reason;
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
    .replace(/请问|我想问一下|想问|纠结|到底|究竟|是不是|能否|可不可以|怎么选|怎么办|好不好|值不值得|值不值|还是说|还是/g, " ")
    .replace(/[？?！!。，、,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return compact.length >= 6 ? compact.slice(0, 32) : clean.slice(0, 32);
}

function buildBroadFallbackQuery(decision: string): string | null {
  const core = decision
    .replace(/我|今年|现在|目前|已经|家里|父母|觉得|纠结|到底|究竟|请问|是不是|能不能|可不可以|要不要|该不该|值不值得|值不值|怎么选|怎么办|还是说|还是|以及|或者/g, " ")
    .replace(/[？?！!。，、,（）()""'']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = core.split(/\s+/).filter((w) => w.length >= 2).slice(0, 4);
  const candidate = tokens.join(" ");
  if (candidate.length < 4 || candidate === buildLiveSearchQuery(decision)) return null;
  return candidate.slice(0, 26);
}

/** 一次 search（极少结果时至多补搜一次宽松词）+ 1–3 次 answers，失败按显式降级保留已有素材。 */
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

  const ingestSearchItems = (items: readonly unknown[]) => {
    for (const item of items) {
      if (!isRecord(item)) continue;
      const answerId = answerIdOf(item.Url);
      if (!answerId) continue;
      const questionId = questionIdOf(item.Url);
      const summary = text(item.ContentText);
      const url = canonicalUrl(item.Url, answerId, questionId);
      if (!summary || !url) continue;
      const sourceId = "answer:" + answerId;
      const votes = item.VoteUpCount;
      const existing = catalog[sourceId];
      if (!existing) {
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
    }
  };

  let searchItems: readonly unknown[] = [];
  try {
    requestCount += 1;
    const searchQuery = buildLiveSearchQuery(decision);
    await consumeSourceReadBudget();
    const page = await getZhihuSearchPage(searchQuery, { count: 10, signal: options.signal, timeoutMs });
    searchItems = page.items.slice(0, 10);
    ingestSearchItems(searchItems);
  } catch (error) {
    if (error instanceof ServerPolicyError) throw error;
    if (isRateLimited(error)) stoppedBy = "quota";
    else stoppedBy = "network";
    degradations.push({ code: stoppedBy, stationId: null });
  }

  // 若首轮精准提问命中的有效回答过少（<4条）且未遇限流，用核心关键词补搜一次再合池去重。
  if (!stoppedBy && Object.keys(catalog).length < 4 && !options.signal?.aborted) {
    const broad = buildBroadFallbackQuery(decision);
    if (broad) {
      try {
        requestCount += 1;
        await consumeSourceReadBudget();
        const page2 = await getZhihuSearchPage(broad, { count: 10, signal: options.signal, timeoutMs: Math.min(timeoutMs, 8000) });
        ingestSearchItems(page2.items.slice(0, 10));
      } catch (error) {
        if (error instanceof ServerPolicyError) throw error;
        /* 补充检索失败不阻断已有候选 */
      }
    }
  }

  const questions = [...qidCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, JOURNEY_CONSTANTS.MAX_QUESTIONS)
    .map(([qid]) => "https://www.zhihu.com/question/" + qid);

  if (!stoppedBy && questions.length > 0 && !options.signal?.aborted) {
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

  if (options.signal?.aborted && !degradations.some((d) => d.code === "aborted")) {
    degradations.push({ code: "aborted", stationId: null });
  }

  if (candidates.length === 0 && !stoppedBy) {
    stoppedBy = "search-empty";
    degradations.push({ code: "search-empty", stationId: null });
  }

  return { catalog, candidates, questions, requestCount, stoppedBy, degradations };
}

const JOURNEY_SOURCE_CACHE_SECONDS = 600;
const inFlightJourneySources = new Map<string, Promise<JourneySourceCollection>>();
const NON_CACHEABLE_DEGRADATIONS = new Set([
  "aborted",
  "partial-source-failure",
  "network",
  "quota",
  "search-empty",
]);

export function isCacheableJourneyCollection(
  collection: JourneySourceCollection | null | undefined,
): boolean {
  if (
    !collection ||
    collection.stoppedBy !== null ||
    !Array.isArray(collection.candidates) ||
    collection.candidates.length === 0
  ) {
    return false;
  }
  if (
    Array.isArray(collection.degradations) &&
    collection.degradations.some((d) => d && NON_CACHEABLE_DEGRADATIONS.has(d.code))
  ) {
    return false;
  }
  return true;
}

function journeySourceCacheKey(decision: string): string {
  return (
    "xray:journey-sources-v1:" +
    createHash("sha256")
      .update(JSON.stringify({ decision: decision.slice(0, 120) }))
      .digest("hex")
  );
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    const err = new Error("Aborted");
    err.name = "AbortError";
    return Promise.reject(err);
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      reject(err);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener("abort", onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

export interface ResolveJourneySourcesOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  forceRefresh?: boolean;
  warm?: boolean;
  fetcher?: (decision: string, options: CollectOptions) => Promise<JourneySourceCollection>;
}

/**
 * 带进程内并发去重与防负缓存保护的实时检索入口：
 * - journey_warm 与 journey 共用同一 in-flight Promise，彻底避免分布式锁 429 BUSY 冲突；
 * - 绝不把 network / quota / empty 失败结果写入缓存；
 * - forceRefresh（用户点击“再试一次”）清除旧缓存后强制重新拉取。
 */
export async function resolveJourneySources(
  decision: string,
  options: ResolveJourneySourcesOptions = {},
): Promise<JourneySourceCollection> {
  const key = journeySourceCacheKey(decision);
  const existing = inFlightJourneySources.get(key);
  if (existing) {
    const collection = await raceWithAbort(existing, options.signal);
    const wasAborted = collection.degradations.some((d) => d.code === "aborted");
    if (!options.warm && !options.signal?.aborted && (collection.stoppedBy === "network" || wasAborted)) {
      return resolveJourneySources(decision, options);
    }
    return collection;
  }
  const timeoutMs = Math.max(4000, options.timeoutMs ?? 12000);
  const fetcher = options.fetcher ?? collectJourneySources;
  const runSignal = options.warm ? AbortSignal.timeout(timeoutMs) : options.signal;
  const owner = randomBytes(24).toString("hex");
  const task = (async () => {
    let acquired = false;
    try {
      if (!options.forceRefresh) {
        const saved = await readStored<JourneySourceCollection>(key);
        if (saved && isCacheableJourneyCollection(saved)) {
          await rememberJourneyCatalog(decision, saved.catalog);
          return saved;
        }
      }
      const waitUntil = Date.now() + Math.max(15000, timeoutMs);
      do {
        if (runSignal?.aborted) throw new Error("Aborted");
        acquired = await acquireStoredLock("lock:" + key, owner, 90);
        if (acquired) break;
        if (Date.now() >= waitUntil) throw new ServerPolicyError("BUSY", 429, "同一题的资料正在整理，请稍后重试。 / Sources are being collected; please retry later.");
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (!options.forceRefresh) {
          const saved = await readStored<JourneySourceCollection>(key);
          if (saved && isCacheableJourneyCollection(saved)) {
            await rememberJourneyCatalog(decision, saved.catalog);
            return saved;
          }
        }
      } while (true);
      if (!options.forceRefresh) {
        const saved = await readStored<JourneySourceCollection>(key);
        if (saved && isCacheableJourneyCollection(saved)) {
          await rememberJourneyCatalog(decision, saved.catalog);
          return saved;
        }
      }
      await consumeAnalysisBudget();
      if (options.forceRefresh) await deleteStored(key);
      const collection = await fetcher(decision, { signal: runSignal, timeoutMs });
      if (!runSignal?.aborted) {
        await rememberJourneyCatalog(decision, collection.catalog);
        if (isCacheableJourneyCollection(collection)) await writeStored(key, collection, JOURNEY_SOURCE_CACHE_SECONDS);
      }
      return collection;
    } finally {
      if (acquired) await releaseStoredLock("lock:" + key, owner).catch(() => {});
    }
  })().finally(() => {
    if (inFlightJourneySources.get(key) === task) inFlightJourneySources.delete(key);
  });
  inFlightJourneySources.set(key, task);
  return raceWithAbort(task, options.signal);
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
): Array<{ sourceId: string; text: string; comments?: readonly { commentIndex: number; text: string }[] }> {
  const keywords = Array.from(new Set(
    decision
      .replace(/请问|我想|我|已经|今年|现在|目前|到底|究竟|是不是|能否|可不可以|要不要|该不该|值不值得|值不值|怎么选|怎么办|还是说|还是|或者|抑或|以及/g, " ")
      .replace(/[，。？！、,?!()（）vs\s]/gi, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2),
  )).slice(0, 12);
  const behaviorHint = /先|再|投|面|简历|存|算|留|回|买|租|换|降|休息|准备|社保|offer|试|等|签|贷|攒|借|搬|选|报|考|找|接|扛|撑|查|看|熬|停|缓|谈|刷/;
  const livedHint = /后悔|亲身|过来人|踩坑|踩过|三年|半年|工资|月供|成本|退路|空窗|落榜|上岸|降薪|劝退|加班|压力|实际|后来/;
  const noiseHint = /扫码|私信|加微|公众号|免费领取|训练营|点击下方|点我头像|vx|wx/i;

  const scored = candidates.map((c) => {
    let score = 0;
    for (const word of keywords) if (c.summary.includes(word)) score += 3;
    if (behaviorHint.test(c.summary)) score += 1.5;
    if (livedHint.test(c.summary)) score += 2;
    if (c.comments.length > 0) score += 0.5;
    if (c.summary.length >= 120 && /[。！？]$/.test(c.summary)) score += 1;
    if (c.summary.length < 40 || noiseHint.test(c.summary)) score -= 4;
    if (/^(?:我理解(?:这个|你的)?(?:问题|焦虑)|感同身受|谢邀)/.test(c.summary)) score -= 1.5;
    return { candidate: c, score };
  }).sort((a, b) => b.score - a.score);

  const out: Array<{ sourceId: string; text: string; comments?: readonly { commentIndex: number; text: string }[] }> = [];
  const added = new Set<string>();
  const authorCounts = new Map<string, number>();
  let total = 0;
  const tryPush = (candidate: SourceCandidate, enforceAuthorCap: boolean) => {
    if (added.has(candidate.sourceId) || out.length >= JOURNEY_CONSTANTS.MAX_MODEL_SOURCES) return;
    const authorKey = (candidate.authorName || candidate.url.split("/answer/")[0] || "").trim();
    if (enforceAuthorCap && authorKey && (authorCounts.get(authorKey) ?? 0) >= 2) return;
    const slice = trimAtSentenceBoundary(candidate.summary, JOURNEY_CONSTANTS.MAX_MODEL_SOURCE_CHARS_EACH);
    const topComments = candidate.comments
      .slice(0, 2)
      .map((cm, idx) => ({ commentIndex: idx, text: cm.slice(0, 180) }))
      .filter((c) => !noiseHint.test(c.text));
    const commentsChars = topComments.reduce((acc, cm) => acc + cm.text.length, 0);
    if (total + slice.length + commentsChars > JOURNEY_CONSTANTS.MAX_MODEL_SOURCE_CHARS) return;
    added.add(candidate.sourceId);
    if (authorKey) authorCounts.set(authorKey, (authorCounts.get(authorKey) ?? 0) + 1);
    out.push({
      sourceId: candidate.sourceId,
      text: slice,
      ...(topComments.length > 0 ? { comments: topComments } : {}),
    });
    total += slice.length + commentsChars;
  };
  for (const { candidate } of scored) tryPush(candidate, true);
  for (const { candidate } of scored) tryPush(candidate, false);
  return out;
}
