import { isHostedRuntime } from "./cloud-runtime";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { ExternalSourceCategory } from "../components/xray/xray-types";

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
  editTime?: number | null;
  id: string;
  url: string;
  summary: string;
  authorName: string | null;
  voteupCount: number | null;
  selectedComments: string[];
}

export function parseZhihuTimestamp(value: unknown): number | null {
  let num: number;
  if (typeof value === "number") {
    num = value;
  } else if (typeof value === "string" && /^\d{10,13}$/.test(value.trim())) {
    num = Number(value.trim());
  } else {
    return null;
  }
  if (!Number.isFinite(num)) return null;
  const sec = num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
  if (!Number.isInteger(sec) || sec < 1262304000 || sec > 4102444800) {
    return null;
  }
  return sec;
}

function formatTimestampMonth(epochSec: number | null): string | null {
  if (epochSec === null) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(epochSec * 1000));
  let year = "";
  let month = "";
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].type === "year") year = parts[i].value;
    if (parts[i].type === "month") month = parts[i].value;
  }
  return year && month ? `${year}-${month}` : null;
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

export type ZhihuSearchSortBy =
  | "VoteUpCount:desc"
  | "EditTime:desc"
  | "CommentCount:desc";

const VALID_ZHIHU_SEARCH_SORT_BY: ReadonlyArray<ZhihuSearchSortBy> = [
  "VoteUpCount:desc",
  "EditTime:desc",
  "CommentCount:desc",
];

/**
 * HTML 结构保真清洗：先保留换行与表格分列结构，再剥离标签与解码实体，最后规整空白并按长度截断。
 */
export function cleanZhihuSummaryHtml(raw: string, maxLen = 4500): string {
  if (typeof raw !== "string" || !raw.trim()) return "";

  const structured = raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|tr|li|h[1-6]|blockquote|section|article)>/gi, "\n")
    .replace(/<\/(?:td|th)>/gi, " | ")
    .replace(/<[^>]*>/g, "")
    .replace(/(?:&nbsp;|&#160;)/gi, " ")
    .replace(/(?:&quot;|&#34;)/gi, '"')
    .replace(/(?:&#39;|&apos;)/gi, "'")
    .replace(/(?:&ldquo;|&rdquo;)/gi, '"')
    .replace(/(?:&lsquo;|&rsquo;)/gi, "'")
    .replace(/&hellip;/gi, "…")
    .replace(/&mdash;/gi, "——")
    .replace(/&ndash;/gi, "–")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");

  const lines = structured.split(/\r?\n/).map((line) =>
    line
      .replace(/[ \t\u00a0]{2,}/g, " ")
      .replace(/^\s*(?:\|\s*)+/, "")
      .replace(/(?:\s*\|)+\s*$/, "")
      .trim(),
  );

  return lines
    .join("\n")
    .replace(/\[(?:捂脸|大哭|捂嘴|赞同|笑哭|流泪|尴尬|吐血|思考|doge|滑稽|偷笑|惊喜|惊呆|撇嘴|白眼|发怒|衰|敲打|再见|擦汗|抠鼻|鼓掌|坏笑|左哼哼|右哼哼|哈欠|鄙视|委屈|快哭了|阴险|亲亲|可怜|菜刀|微笑|害羞|得意|傲慢|饥饿|困|惊恐|憨笑|悠闲|奋斗|咒骂|疑问|嘘|晕|折磨|凋谢|示爱|爱心|心碎|玫瑰|礼物|抱拳|勾引|拳头|差劲|爱你)\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLen);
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
    const summary = typeof item.Summary === "string" ? cleanZhihuSummaryHtml(item.Summary, 10000) : "";
    if (path?.questionId !== questionId || !path.answerId || !summary || answersById.has(path.answerId)) {
      continue;
    }

    const id = path.answerId;
    const metadata = searchByAnswerId.get(id);
    const votes = metadata?.VoteUpCount;
    const editTime = parseZhihuTimestamp(item.EditTime ?? metadata?.EditTime);
    answersById.set(id, {
      id,
      url: zhihuOrigin + "/question/" + questionId + "/answer/" + id,
      summary,
      authorName: nonEmptyText(metadata?.AuthorName),
      voteupCount: typeof votes === "number" && Number.isSafeInteger(votes) && votes >= 0
        ? votes
        : null,
      ...(editTime !== null ? { editTime } : {}),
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
      } else if (args[0] === "search" && args[1] === "global") {
        const filterExpr = value("--filter", "");
        const globalParams: Record<string, string> = {
          Query: value("--query", ""),
          Count: value("--count", "10"),
          SearchDB: value("--search-db", "all"),
        };
        if (filterExpr) {
          globalParams.Filter = filterExpr;
        }
        data = await requestZhihuData("content/global_search", globalParams);
      } else if (args[0] === "search") {
        const sortBy = value("--sort-by", "");
        const searchParams: Record<string, string> = {
          Query: value("--query", ""),
          Count: value("--count", "10"),
        };
        if (sortBy) {
          searchParams.SortBy = sortBy;
        }
        data = await requestZhihuData("content/zhihu_search", searchParams);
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
  if (isHostedRuntime()) throw new Error("线上服务需要配置 ZHIHU_ACCESS_SECRET");
  const cliArgs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--sort-by") {
      i++;
      continue;
    }
    cliArgs.push(args[i]);
  }
  let response: unknown;
  try {
    const { stdout } = await execFileAsync(resolveZhihuCli(), ["--timeout", "15s", ...cliArgs], {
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

/**
 * 第二部分专用：只取「本题首屏」回答摘要（§17.1）。
 * 与旧 getZhihuAnswers() 的区别：固定 limit（默认 50，不自动翻页）、不做反查搜索 / 热榜、
 * 保留官方 Paging 供诊断、支持 signal / timeoutMs 并把取消传到 CLI 子进程或 HTTP 请求。
 * maxAttempts 固定为 1（参数保留以明确契约），不自动重试，避免突破请求预算。
 */
export interface ZhihuAnswerPage {
  questionUrl: string;
  limit: number;
  items: readonly unknown[];
  paging: Record<string, unknown> | null;
}

export interface ZhihuAnswerPageOptions {
  limit?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxAttempts?: 1;
}

export async function getZhihuAnswerPage(
  questionUrl: string,
  options: ZhihuAnswerPageOptions = {},
): Promise<ZhihuAnswerPage> {
  const path = parseZhihuPath(questionUrl);
  if (!path || path.answerId !== null) throw new Error("Expected a Zhihu question URL.");
  const canonicalUrl = zhihuOrigin + "/question/" + path.questionId;
  const limit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 50)));
  const timeoutMs = Math.max(2000, Math.min(30000, options.timeoutMs ?? 12000));
  const signal = options.signal;
  const combined = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  let data: Record<string, unknown>;
  if (process.env.ZHIHU_ACCESS_SECRET?.trim()) {
    const url = new URL("https://developer.zhihu.com/api/v1/content/question_answers");
    url.search = new URLSearchParams({ QuestionUrl: canonicalUrl, Limit: String(limit) }).toString();
    const secret = process.env.ZHIHU_ACCESS_SECRET.trim();
    const response = await fetch(url, {
      headers: {
        Authorization: "Bearer " + secret,
        "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
        "Content-Type": "application/json",
      },
      cache: "no-store", redirect: "error", signal: combined,
    });
    const raw = await response.text();
    const parsed = parseZhihuJson(raw);
    if (response.status === 429 || parsed.Code === 30001 || parsed.Code === 30002) {
      throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
    }
    if (!response.ok || parsed.Code !== 0 || !isRecord(parsed.Data)) {
      throw new Error("Invalid Zhihu response for question answers.");
    }
    data = parsed.Data;
  } else {
    if (isHostedRuntime()) throw new Error("线上服务需要配置 ZHIHU_ACCESS_SECRET");
    const { stdout } = await execFileAsync(
      resolveZhihuCli(),
      ["--timeout", `${Math.ceil(timeoutMs / 1000)}s`, "question", "answers",
        "--question-url", canonicalUrl, "--limit", String(limit)],
      {
        encoding: "utf8",
        timeout: timeoutMs + 2000,
        maxBuffer: 8 * 1024 * 1024,
        windowsHide: true,
        signal,
      },
    );
    const parsed = parseZhihuJson(stdout);
    if (parsed.Code === 30001 || parsed.Code === 30002) {
      throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
    }
    if (parsed.Code !== 0 || !isRecord(parsed.Data)) {
      throw new Error("Invalid Zhihu response for question answers.");
    }
    data = parsed.Data;
  }

  return {
    questionUrl: canonicalUrl,
    limit,
    items: Array.isArray(data.Items) ? data.Items : [],
    paging: isRecord(data.Paging) ? data.Paging : null,
  };
}

/** 第二部分专用：一次 zhihu_search（≤10），带 signal 与超时，旧调用不受影响。 */
export interface ZhihuSearchPage {
  query: string;
  count: number;
  items: readonly unknown[];
}

export async function getZhihuSearchPage(
  query: string,
  options: { count?: number; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<ZhihuSearchPage> {
  const trimmed = query.trim().slice(0, 200);
  if (!trimmed) return { query: trimmed, count: 0, items: [] };
  const count = Math.max(1, Math.min(10, Math.floor(options.count ?? 10)));
  const timeoutMs = Math.max(2000, Math.min(30000, options.timeoutMs ?? 12000));
  const signal = options.signal;
  const combined = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  let data: Record<string, unknown>;
  if (process.env.ZHIHU_ACCESS_SECRET?.trim()) {
    const url = new URL("https://developer.zhihu.com/api/v1/content/zhihu_search");
    url.search = new URLSearchParams({ Query: trimmed, Count: String(count) }).toString();
    const secret = process.env.ZHIHU_ACCESS_SECRET.trim();
    const maxAttempts = 2;
    let resolved: Record<string, unknown> | null = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (combined.aborted) throw new Error("Zhihu search aborted.");
      let response: Response;
      try {
        response = await fetch(url, {
          headers: {
            Authorization: "Bearer " + secret,
            "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
            "Content-Type": "application/json",
          },
          cache: "no-store", redirect: "error", signal: combined,
        });
      } catch (error) {
        if (attempt + 1 < maxAttempts && !combined.aborted) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        throw error;
      }
      const rawText = await response.text();
      const parsed = parseZhihuJson(rawText);
      if (response.status === 429 || parsed.Code === 30001 || parsed.Code === 30002) {
        throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
      }
      if (response.status === 401 || parsed.Code === 20001) {
        throw new Error("Zhihu authorization expired for zhihu search.");
      }
      if (response.status >= 500 && attempt + 1 < maxAttempts && !combined.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        continue;
      }
      if (!response.ok || parsed.Code !== 0 || !isRecord(parsed.Data)) {
        throw new Error("Invalid Zhihu response for zhihu search.");
      }
      resolved = parsed.Data;
      break;
    }
    if (!resolved) throw new Error("Invalid Zhihu response for zhihu search.");
    data = resolved;
  } else {
    if (isHostedRuntime()) throw new Error("线上服务需要配置 ZHIHU_ACCESS_SECRET");
    const { stdout } = await execFileAsync(
      resolveZhihuCli(),
      ["--timeout", `${Math.ceil(timeoutMs / 1000)}s`, "search", "zhihu", "--query", trimmed, "--count", String(count)],
      {
        encoding: "utf8", timeout: timeoutMs + 2000,
        maxBuffer: 8 * 1024 * 1024, windowsHide: true, signal,
      },
    );
    const parsed = parseZhihuJson(stdout);
    if (parsed.Code === 30001 || parsed.Code === 30002) {
      throw new ZhihuRateLimitError("Zhihu request was rate-limited.");
    }
    if (parsed.Code !== 0 || !isRecord(parsed.Data)) {
      throw new Error("Invalid Zhihu response for zhihu search.");
    }
    data = parsed.Data;
  }
  return { query: trimmed, count, items: Array.isArray(data.Items) ? data.Items : [] };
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

function cleanZhihuTitle(raw: string): string {
  return raw.replace(/\s*[-–—｜|]\s*知乎\s*$/, "").trim();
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
export async function searchZhihuSummaries(
  query: string,
  options?: { sortBy?: ZhihuSearchSortBy },
): Promise<ZhihuAnswer[]> {
  const args = ["search", "zhihu", "--query", query.trim().slice(0, 200), "--count", "10"];
  if (options?.sortBy && VALID_ZHIHU_SEARCH_SORT_BY.includes(options.sortBy)) {
    args.push("--sort-by", options.sortBy);
  }
  const items = await fetchItems("Zhihu search", args);
  const answers = new Map<string, ZhihuAnswer>();
  for (const item of items.slice(0, 10)) {
    if (!isRecord(item)) continue;
    const rawUrl = nonEmptyText(item.Url);
    const rawContent = nonEmptyText(item.ContentText);
    const summary = rawContent ? cleanZhihuSummaryHtml(rawContent, 4500) : "";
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
      const editTime = parseZhihuTimestamp(item.EditTime);
      answers.set(id, {
        title: nonEmptyText(item.Title) ? cleanZhihuTitle(item.Title as string) : null,
        sourceKind: answer ? "answer" : "article",
        authorityLevel: Number.isInteger(authority) && authority >= 1 && authority <= 4 ? authority : null,
        authorBadgeText: nonEmptyText(item.AuthorBadgeText),
        ...(editTime !== null ? { editTime } : {}),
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

export interface GlobalSearchEvidence {
  id: string;
  title: string;
  summary: string;
  url: string;
  host: string;
  sourceCategory: ExternalSourceCategory;
  authorityLevel: 3 | 4 | 5;
  editTime: number | null;
  publishedLabel: string | null;
}

const GLOBAL_SEARCH_BLOCKLIST: ReadonlyArray<string> = [
  "zhihu.com",
  "smzdm.com",
  "xdf.cn",
  "koolearn.com",
  "hupu.com",
  "dongqiudi.com",
  "douban.com",
  "xiaohongshu.com",
  "baijiahao.baidu.com",
  "jingyan.baidu.com",
  "zhidao.baidu.com",
  "xueqiu.com",
  "sohu.com",
  "163.com",
  "sina.com.cn",
  "weibo.com",
  "toutiao.com",
  "bilibili.com",
  "douyin.com",
  "csdn.net",
  "jianshu.com",
  "360doc.com",
  "zol.com.cn",
  "pconline.com.cn",
  "mp.weixin.qq.com",
  "qq.com",
];

const OFFICIAL_EXACT_HOSTS: ReadonlyArray<string> = [
  "who.int",
  "cdc.gov",
  "nih.gov",
  "un.org",
  "worldbank.org",
  "oecd.org",
  "chsi.com.cn",
  "neea.edu.cn",
  "chinacdc.cn",
  "cma.org.cn",
  "kepuchina.cn",
  "nhc.gov.cn",
  "stats.gov.cn",
  "mohrss.gov.cn",
  "moe.gov.cn",
];

const OFFICIAL_SUFFIXES: ReadonlyArray<string> = [".gov.cn", ".gov", ".org.cn"];

const ACADEMIC_EXACT_HOSTS: ReadonlyArray<string> = [
  "arxiv.org",
  "pubmed.ncbi.nlm.nih.gov",
  "ncbi.nlm.nih.gov",
  "pmc.ncbi.nlm.nih.gov",
  "nature.com",
  "science.org",
  "thelancet.com",
  "bmj.com",
  "nejm.org",
  "jamanetwork.com",
  "cell.com",
  "ieee.org",
  "acm.org",
  "springer.com",
  "sciencedirect.com",
  "wiley.com",
  "academic.oup.com",
  "cambridge.org",
  "cnki.net",
  "wanfangdata.com.cn",
  "cas.cn",
  "mayoclinic.org",
  "cochranelibrary.com",
  "pumch.cn",
  "pkuh6.cn",
  "dxy.cn",
  "sciencenet.cn",
  "wikipedia.org",
];

const ACADEMIC_SUFFIXES: ReadonlyArray<string> = [".edu.cn", ".edu", ".ac.cn", ".ac.uk"];

const DOCS_EXACT_HOSTS: ReadonlyArray<string> = [
  "developer.mozilla.org",
  "w3.org",
  "ietf.org",
  "iso.org",
  "docs.python.org",
  "react.dev",
  "nextjs.org",
  "typescriptlang.org",
  "nodejs.org",
  "kubernetes.io",
  "docs.docker.com",
  "docs.github.com",
  "docs.anthropic.com",
  "platform.openai.com",
  "ai.google.dev",
  "cloud.google.com",
  "learn.microsoft.com",
  "developer.apple.com",
  "developer.android.com",
  "docs.cursor.com",
  "code.visualstudio.com",
  "rust-lang.org",
  "go.dev",
  "github.com",
  "huggingface.co",
  "openai.com",
  "anthropic.com",
  "trae.ai",
  "trae.com.cn",
  "marscode.cn",
  "codegeex.cn",
  "lovable.dev",
  "dify.ai",
  "coze.cn",
  "deepseek.com",
  "cursor.com",
  "aliyun.com",
  "cloud.tencent.com",
  "vercel.com",
];

const MEDIA_EXACT_HOSTS: ReadonlyArray<string> = [
  "xinhuanet.com",
  "news.cn",
  "people.com.cn",
  "cctv.com",
  "chinadaily.com.cn",
  "gmw.cn",
  "cyol.com",
  "china.com.cn",
  "thepaper.cn",
  "caixin.com",
  "nfnews.com",
  "reuters.com",
  "apnews.com",
  "bbc.com",
  "stdaily.com",
  "yicai.com",
  "jiemian.com",
  "bjnews.com.cn",
  "cnr.cn",
  "chinanews.com.cn",
];

function matchesHostDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

function matchesHostList(host: string, domains: ReadonlyArray<string>): boolean {
  for (let i = 0; i < domains.length; i++) {
    if (matchesHostDomain(host, domains[i])) return true;
  }
  return false;
}

function matchesHostSuffix(host: string, suffixes: ReadonlyArray<string>): boolean {
  for (let i = 0; i < suffixes.length; i++) {
    const suffix = suffixes[i];
    if (host.endsWith(suffix) && host.length > suffix.length) return true;
  }
  return false;
}

/**
 * 站外硬权威域名分类器：先过黑名单硬拦，再按官方/学术/文档/主流媒体四类白名单严格判定，其余返回 null。
 */
export function classifyAuthoritativeHost(hostname: string): ExternalSourceCategory | null {
  const host = hostname.trim().toLowerCase().replace(/^\.+|\.+$/g, "");
  if (!host) return null;

  if (matchesHostList(host, GLOBAL_SEARCH_BLOCKLIST)) {
    return null;
  }

  // 学术域名精确/子域匹配优先于 nih.gov，官方精确/子域优先于 .edu.cn（如 neea.edu.cn）
  if (matchesHostList(host, ACADEMIC_EXACT_HOSTS)) return "academic";
  if (matchesHostList(host, OFFICIAL_EXACT_HOSTS)) return "official";
  if (matchesHostList(host, DOCS_EXACT_HOSTS)) return "docs";
  if (matchesHostList(host, MEDIA_EXACT_HOSTS)) return "media";
  if (matchesHostSuffix(host, OFFICIAL_SUFFIXES)) return "official";
  if (matchesHostSuffix(host, ACADEMIC_SUFFIXES)) return "academic";
  if (/^(?:docs|developer|developers)\.[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) {
    return "docs";
  }

  return null;
}

function normalizeGlobalEvidenceUrl(rawUrl: string): { canonical: string; href: string; host: string } | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port) {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (!host || !classifyAuthoritativeHost(host)) {
      return null;
    }
    const cleanForKey = new URL(url.href);
    cleanForKey.hash = "";
    const keys = Array.from(cleanForKey.searchParams.keys());
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (/^(?:utm_|spm$|from$|source$)/i.test(k)) {
        cleanForKey.searchParams.delete(k);
      }
    }
    return {
      canonical: cleanForKey.href,
      href: url.href,
      host,
    };
  } catch {
    return null;
  }
}

export function filterGlobalAuthoritativeItems(
  items: readonly unknown[],
  limit = 10,
): GlobalSearchEvidence[] {
  const deduped = new Map<string, GlobalSearchEvidence>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!isRecord(item)) continue;

    const rawUrl = nonEmptyText(item.Url);
    if (!rawUrl) continue;
    const parsedUrl = normalizeGlobalEvidenceUrl(rawUrl);
    if (!parsedUrl) continue;

    const sourceCategory = classifyAuthoritativeHost(parsedUrl.host);
    if (!sourceCategory) continue;

    const authority = Number(item.AuthorityLevel);
    if (!Number.isInteger(authority) || authority < 3 || authority > 5) {
      continue;
    }

    const title = nonEmptyText(item.Title)?.replace(/<[^>]+>/g, "").trim() ?? "";
    if (!title) continue;

    const summary = (nonEmptyText(item.ContentText) ?? "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1200);
    if (summary.length < 24) continue;

    const editTime = parseZhihuTimestamp(item.EditTime);
    const publishedLabel = formatTimestampMonth(editTime);
    const id = "ext_" + createHash("sha256").update(parsedUrl.canonical).digest("hex").slice(0, 12);

    const existing = deduped.get(parsedUrl.canonical);
    if (
      !existing ||
      authority > existing.authorityLevel ||
      (authority === existing.authorityLevel && (editTime ?? 0) > (existing.editTime ?? 0))
    ) {
      deduped.set(parsedUrl.canonical, {
        id,
        title: title.slice(0, 160),
        summary,
        url: parsedUrl.href,
        host: parsedUrl.host,
        sourceCategory,
        authorityLevel: authority as 3 | 4 | 5,
        editTime,
        publishedLabel,
      });
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => b.authorityLevel - a.authorityLevel || (b.editTime ?? 0) - (a.editTime ?? 0))
    .slice(0, Math.max(1, Math.min(12, limit)));
}

/**
 * 调用官方 global_search 检索站外公开摘要，并在代码层强制执行域名、协议与权威等级 L3+ 过滤。
 */
export async function searchGlobalAuthoritative(
  query: string,
  count = 16,
): Promise<GlobalSearchEvidence[]> {
  const cleaned = query.trim().slice(0, 180);
  if (!cleaned) return [];
  const safeCount = String(Math.max(1, Math.min(20, Math.round(count))));
  const items = await fetchItems("Global search", [
    "search",
    "global",
    "--query",
    cleaned,
    "--count",
    safeCount,
    "--search-db",
    "all",
  ]);
  return filterGlobalAuthoritativeItems(items, 12);
}
