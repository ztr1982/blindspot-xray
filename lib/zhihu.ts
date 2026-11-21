import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

export class ZhihuUserError extends Error {
  constructor(readonly code: string, readonly status: number, message: string) {
    super(message);
  }
}

// Preserve Int64 user and collection IDs before JSON.parse can round them.
export function parseZhihuJson(text: string): Record<string, unknown> {
  const safe = text.replace(/"(?:\\.|[^"\\])*"|(-?\d{16,})(?=\s*[,}\]])/g,
    (match, integer: string | undefined) => integer ? JSON.stringify(integer) : match);
  return JSON.parse(safe);
}

const execFileAsync = promisify(execFile);
const zhihuOrigin = "https://www.zhihu.com";

export interface ZhihuAnswer {
  title?: string | null;
  sourceKind?: "answer" | "article";
  authorityLevel?: number | null;
  authorBadgeText?: string | null;
  id: string;
  url: string;
  summary: string;
  authorName: string | null;
  voteupCount: number | null;
  selectedComments: string[];
}

interface ZhihuAnswerResult {
  title: string | null;
  answers: ZhihuAnswer[];
  searchStatus: "ok" | "unavailable" | "skipped";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}

function cleanZhihuTitle(raw: string): string {
  return raw.replace(/\s*[-–—｜|]\s*知乎\s*$/, "").trim();
}

function findQuestionTitle(questionId: string, items: readonly unknown[]): string | null {
  for (const item of items) {
    if (!isRecord(item)) continue;
    const path = parseZhihuPath(item.Url);
    const title = nonEmptyText(item.Title);
    if (path?.questionId === questionId && title) {
      return cleanZhihuTitle(title);
    }
  }
  return null;
}

/**
 * 从已获取的回答摘要中提取高区分度短语，供官方 search zhihu 反查问题原标题
 */
function buildSearchPhrasesFromAnswers(answerItems: readonly unknown[]): string[] {
  const summaries: string[] = [];
  for (const item of answerItems) {
    if (!isRecord(item)) continue;
    const summary = nonEmptyText(item.Summary);
    if (summary && summary.length >= 20) summaries.push(summary);
  }
  summaries.sort((a, b) => Math.min(b.length, 320) - Math.min(a.length, 320));

  const phrases: string[] = [];
  const seen = new Set<string>();

  for (const summary of summaries.slice(0, 6)) {
    const normalized = summary
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/\[(?:图片|视频|语音)\]/g, " ");
    const clauses = normalized
      .split(/[。！？\r\n；;，,：:]+/)
      .map((part) =>
        part
          .replace(/^[一二三四五六七八九十\d]+[、.)）]?\s*/, "")
          .replace(/["'“”‘’()（）[\]【】…]/g, "")
          .trim(),
      )
      .filter(
        (part) =>
          part.length >= 5 &&
          part.length <= 24 &&
          !/^(?:发布日期|发布单位|所属单位|更新时间|来源|作者|点击|阅读)/.test(part),
      );

    if (clauses.length === 0) continue;

    let query = "";
    const firstLong = clauses.find((c) => c.length >= 10);
    if (clauses.length >= 2 && clauses[0].length + clauses[1].length <= 22) {
      query = `${clauses[0]} ${clauses[1]}`;
    } else if (firstLong) {
      query = firstLong;
    } else {
      query = clauses[0];
    }

    if (query.length >= 8 && !seen.has(query)) {
      seen.add(query);
      phrases.push(query);
      if (phrases.length >= 3) break;
    }
  }

  return phrases;
}

function parseZhihuPath(value: unknown) {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      (url.hostname !== "zhihu.com" && url.hostname !== "www.zhihu.com") ||
      url.username || url.password || url.port
    ) {
      return null;
    }

    const match = url.pathname.match(/^\/question\/(\d+)(?:\/answer\/(\d+))?\/?$/);
    return match ? { questionId: match[1], answerId: match[2] ?? null } : null;
  } catch {
    return null;
  }
}

export function getZhihuQuestionId(input: string): string | null {
  const text = input.trim();
  if (!text || text.length > 500) return null;
  const url = /^(?:www\.)?zhihu\.com\//i.test(text) ? "https://" + text : text;
  const path = parseZhihuPath(url);
  return path && /^[1-9]\d{0,19}$/.test(path.questionId) ? path.questionId : null;
}

export class ZhihuRateLimitError extends Error {}

function readQuestionId(questionUrl: string): string {
  const path = parseZhihuPath(questionUrl);
  if (!path || path.answerId !== null) {
    throw new Error("Expected a Zhihu question URL.");
  }
  return path.questionId;
}

function getSelectedComments(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    const content = isRecord(item) ? nonEmptyText(item.Content) : null;
    return content ? [content] : [];
  });
}

export function mergeZhihuAnswers(
  questionUrl: string,
  answerItems: readonly unknown[],
  searchItems: readonly unknown[],
): ZhihuAnswer[] {
  const questionId = readQuestionId(questionUrl);
  const searchByAnswerId = new Map<string, Record<string, unknown>>();

  for (const item of searchItems) {
    if (!isRecord(item)) continue;

    const path = parseZhihuPath(item.Url);
    if (path?.questionId === questionId && path.answerId && !searchByAnswerId.has(path.answerId)) {
      searchByAnswerId.set(path.answerId, item);
    }
  }

  const answersById = new Map<string, ZhihuAnswer>();
  for (const item of answerItems) {
    if (!isRecord(item)) continue;

    const path = parseZhihuPath(item.Url);
    const summary = nonEmptyText(item.Summary);
    if (path?.questionId !== questionId || !path.answerId || !summary || answersById.has(path.answerId)) {
      continue;
    }

    const id = path.answerId;
    const metadata = searchByAnswerId.get(id);
    const votes = metadata?.VoteUpCount;
    answersById.set(id, {
      id,
      url: zhihuOrigin + "/question/" + questionId + "/answer/" + id,
      summary,
      authorName: nonEmptyText(metadata?.AuthorName),
      voteupCount: typeof votes === "number" && Number.isSafeInteger(votes) && votes >= 0
        ? votes
        : null,
      selectedComments: getSelectedComments(metadata?.CommentInfoList),
    });
  }

  return Array.from(answersById.values());
}

function resolveZhihuCli(): string {
  const windows = process.platform === "win32";
  const executable = windows ? "zhihu-cli.exe" : "zhihu-cli";
  const cliHome = process.env.ZHIHU_CLI_HOME ??
    (windows && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "ZhihuCLI") : undefined) ??
    (process.platform === "linux" ? join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "zhihu-cli") : undefined);
  const installed = cliHome && join(cliHome, "current", executable);
  return installed && existsSync(installed) ? installed : executable;
}

export async function requestZhihuData(path: string, params: Record<string, string>, oauthToken?: string): Promise<Record<string, unknown>> {
  const secret = process.env.ZHIHU_ACCESS_SECRET?.trim();
  if (!secret) throw new ZhihuUserError("ZHIHU_NOT_CONFIGURED", 503, "收藏夹服务尚未配置，稍后可再试。");
  const url = new URL("https://developer.zhihu.com/api/v1/" + path);
  url.search = new URLSearchParams(params).toString();

  const maxAttempts = 2;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: "Bearer " + secret,
          "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
          "Content-Type": "application/json",
          ...(oauthToken ? { "X-OAuth-Token": oauthToken } : {}),
        },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
      });
    } catch {
      if (attempt + 1 < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      throw new ZhihuUserError("ZHIHU_REQUEST_FAILED", 502, "知乎接口网络波动，请稍后再试。");
    }

    let rawText = "";
    try {
      rawText = await response.text();
    } catch {
      if (attempt + 1 < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      throw new ZhihuUserError("ZHIHU_REQUEST_FAILED", 502, "暂时无法读取知乎数据，请稍后再试。");
    }

    let data: Record<string, unknown> | null = null;
    try {
      const parsed = parseZhihuJson(rawText);
      if (isRecord(parsed)) data = parsed;
    } catch {
      data = null;
    }

    if (response.status === 401 || data?.Code === 20001) {
      throw new ZhihuUserError("ZHIHU_AUTH_EXPIRED", 401, "知乎授权已失效，请重新登录后再试。");
    }
    if (response.status === 429 || data?.Code === 30001 || data?.Code === 30002) {
      throw new ZhihuUserError("ZHIHU_RATE_LIMIT", 429, "知乎今日额度或访问频率已达上限，请稍后再试。");
    }

    if ((response.status >= 500 || !data) && attempt + 1 < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      continue;
    }

    if (!response.ok || !data || data.Code !== 0 || !isRecord(data.Data)) {
      throw new ZhihuUserError("ZHIHU_REQUEST_FAILED", 502, "暂时无法读取知乎数据，请稍后再试。");
    }
    return data.Data;
  }

  throw new ZhihuUserError("ZHIHU_REQUEST_FAILED", 502, "暂时无法读取知乎数据，请稍后再试。");
}

async function fetchItems(capability: string, args: string[]): Promise<unknown[]> {
  // Cloud deployments use HTTP. The CLI remains available for existing local setup.
  if (process.env.ZHIHU_ACCESS_SECRET?.trim()) {
    const value = (flag: string, fallback: string) => {
      const i = args.indexOf(flag);
      return i >= 0 ? args[i + 1] : fallback;
    };
    let data: Record<string, unknown>;
    try {
      if (args[0] === "question") {
        data = await requestZhihuData("content/question_answers", { QuestionUrl: value("--question-url", ""), Limit: value("--limit", "20") });
      } else if (args[0] === "search") {
        data = await requestZhihuData("content/zhihu_search", { Query: value("--query", ""), Count: value("--count", "10") });
      } else {
        data = await requestZhihuData("content/hot_list", { Limit: value("--limit", "30") });
      }
    } catch (error) {
      if (error instanceof ZhihuUserError && error.status === 429) throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
      throw error;
    }
    if (!Array.isArray(data.Items)) throw new Error("Invalid Zhihu response for " + capability);
    return data.Items;
  }
  if (process.env.VERCEL) throw new Error("线上服务需要配置 ZHIHU_ACCESS_SECRET");
  let response: unknown;
  try {
    const { stdout } = await execFileAsync(resolveZhihuCli(), ["--timeout", "15s", ...args], {
      encoding: "utf8",
      timeout: 20000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    });
    response = JSON.parse(stdout);
  } catch (error) {
    if (isRecord(error) && error.code === 4) throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
    throw new Error("Zhihu CLI could not fetch " + capability + ".");
  }

  if (isRecord(response) && response.Code === 30001) {
    throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
  }
  if (!isRecord(response) || response.Code !== 0 ||
      !isRecord(response.Data) || !Array.isArray(response.Data.Items)) {
    throw new Error("Invalid Zhihu response for " + capability + ".");
  }

  return response.Data.Items;
}

export async function getZhihuAnswers(questionUrl: string, query?: string): Promise<ZhihuAnswerResult> {
  const questionId = readQuestionId(questionUrl);
  const canonicalUrl = zhihuOrigin + "/question/" + questionId;
  const answerItems = await fetchItems("question answers", [
    "question", "answers", "--question-url", canonicalUrl, "--limit", "20",
  ]);
  const baseAnswers = mergeZhihuAnswers(canonicalUrl, answerItems, []);
  if (baseAnswers.length === 0) return { title: null, answers: baseAnswers, searchStatus: "skipped" };

  let title: string | null = null;
  const searchItems: unknown[] = [];
  let searchStatus: ZhihuAnswerResult["searchStatus"] = "ok";

  const explicitKeyword = nonEmptyText(query);
  const candidateQueries = explicitKeyword
    ? [explicitKeyword]
    : buildSearchPhrasesFromAnswers(answerItems);

  for (const phrase of candidateQueries) {
    try {
      const items = await fetchItems("Zhihu search", [
        "search", "zhihu", "--query", phrase, "--count", "10",
      ]);
      searchItems.push(...items);
      title = findQuestionTitle(questionId, items);
      if (title) break;
    } catch {
      searchStatus = "unavailable";
      break;
    }
  }

  // 若摘要短语反查未命中且搜索可用，顺带比对知乎热榜是否收录本题
  if (!title && searchStatus === "ok") {
    try {
      const hotItems = await fetchItems("Zhihu hot list", ["hot", "--limit", "30"]);
      title = findQuestionTitle(questionId, hotItems);
    } catch {
      // 热榜作为补充来源，失败时不影响主结果返回
    }
  }

  return {
    title: title || null,
    answers: searchItems.length > 0
      ? mergeZhihuAnswers(canonicalUrl, answerItems, searchItems)
      : baseAnswers,
    searchStatus,
  };
}

export interface ZhihuQuestionCandidate {
  questionId: string;
  title: string;
  questionUrl: string;
  excerpt: string;
  voteupCount: number | null;
  hitCount: number;
}

function cleanSearchExcerpt(raw: string): string {
  const cleaned = raw
    .replace(/<[^>]+>/g, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/原文/g, "原回答")
    .replace(/全文/g, "摘要")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "点击选择该问题，按你的处境折射公开回答摘要";
  return cleaned.length > 72 ? cleaned.slice(0, 70) + "…" : cleaned;
}

/**
 * 按自然语言关键词调用官方 search zhihu 搜索并按 questionId 去重聚合候选问答
 */
export async function searchZhihuQuestions(query: string): Promise<ZhihuQuestionCandidate[]> {
  const keyword = query.trim().slice(0, 120);
  if (!keyword) return [];

  const items = await fetchItems("Zhihu search", [
    "search", "zhihu", "--query", keyword, "--count", "10",
  ]);

  const grouped = new Map<string, ZhihuQuestionCandidate>();

  for (const item of items) {
    if (!isRecord(item)) continue;
    const path = parseZhihuPath(item.Url);
    const rawTitle = nonEmptyText(item.Title);
    if (!path?.questionId || !rawTitle) continue;

    const title = cleanZhihuTitle(rawTitle);
    if (!title) continue;

    const rawExcerpt = nonEmptyText(item.ContentText) ?? "";
    const excerpt = cleanSearchExcerpt(rawExcerpt);
    const votes = item.VoteUpCount;
    const voteupCount =
      typeof votes === "number" && Number.isSafeInteger(votes) && votes >= 0 ? votes : null;

    const existing = grouped.get(path.questionId);
    if (!existing) {
      grouped.set(path.questionId, {
        questionId: path.questionId,
        title,
        questionUrl: zhihuOrigin + "/question/" + path.questionId,
        excerpt,
        voteupCount,
        hitCount: 1,
      });
      continue;
    }

    existing.hitCount += 1;
    if (
      voteupCount !== null &&
      (existing.voteupCount === null || voteupCount > existing.voteupCount)
    ) {
      existing.voteupCount = voteupCount;
      if (rawExcerpt) existing.excerpt = excerpt;
    }
  }

  return Array.from(grouped.values())
    .sort(
      (left, right) =>
        right.hitCount - left.hitCount ||
        (right.voteupCount ?? -1) - (left.voteupCount ?? -1),
    )
    .slice(0, 5);
}


/** Search up to ten official public summaries; never fetch answer HTML or infer missing metadata. */
export async function searchZhihuSummaries(query: string): Promise<ZhihuAnswer[]> {
  const items = await fetchItems("Zhihu search", [
    "search", "zhihu", "--query", query.trim().slice(0, 200), "--count", "10",
  ]);
  const answers = new Map<string, ZhihuAnswer>();
  for (const item of items.slice(0, 10)) {
    if (!isRecord(item)) continue;
    const rawUrl = nonEmptyText(item.Url);
    const summary = nonEmptyText(item.ContentText)?.replace(/<[^>]*>/g, "").trim().slice(0, 1800);
    if (!rawUrl || !summary || summary.length < 20) continue;
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== "https:" || url.username || url.password || url.port) continue;
      const answer = ["zhihu.com", "www.zhihu.com"].includes(url.hostname)
        ? url.pathname.match(/^\/(?:question\/\d+\/)?answer\/(\d+)\/?$/) : null;
      const article = url.hostname === "zhuanlan.zhihu.com"
        ? url.pathname.match(/^\/p\/(\d+)\/?$/) : null;
      if (!answer && !article) continue;
      const id = answer ? "answer_" + answer[1] : "article_" + article![1];
      const votes = item.VoteUpCount;
      const authority = Number(item.AuthorityLevel);
      answers.set(id, {
        title: nonEmptyText(item.Title) ? cleanZhihuTitle(item.Title as string) : null,
        sourceKind: answer ? "answer" : "article",
        authorityLevel: Number.isInteger(authority) && authority >= 1 && authority <= 4 ? authority : null,
        authorBadgeText: nonEmptyText(item.AuthorBadgeText),
        id, summary, url: url.href,
        authorName: nonEmptyText(item.AuthorName),
        voteupCount: typeof votes === "number" && Number.isSafeInteger(votes) && votes >= 0 ? votes : null,
        selectedComments: getSelectedComments(item.CommentInfoList).slice(0, 3).map((comment) => comment.slice(0, 500)),
      });
    } catch {
      // Ignore malformed or non-Zhihu links rather than turning them into fetch targets.
    }
  }
  return Array.from(answers.values());
}
