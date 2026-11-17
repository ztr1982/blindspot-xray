import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const zhihuOrigin = "https://www.zhihu.com";

export interface ZhihuAnswer {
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

async function fetchItems(capability: string, args: string[]): Promise<unknown[]> {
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
  const keyword = nonEmptyText(query) ?? canonicalUrl;
  const answerItems = await fetchItems("question answers", [
    "question", "answers", "--question-url", canonicalUrl, "--limit", "20",
  ]);
  const answers = mergeZhihuAnswers(canonicalUrl, answerItems, []);
  if (answers.length === 0) return { title: null, answers, searchStatus: "skipped" };

  let searchItems: unknown[];
  try {
    searchItems = await fetchItems("Zhihu search", [
      "search", "zhihu", "--query", keyword, "--count", "10",
    ]);
  } catch {
    return { title: null, answers, searchStatus: "unavailable" };
  }

  const matchingTitle = searchItems.find((item) =>
    isRecord(item) && parseZhihuPath(item.Url)?.questionId === questionId && nonEmptyText(item.Title),
  );
  const title = isRecord(matchingTitle) ? nonEmptyText(matchingTitle.Title) : null;
  return {
    title: title?.replace(/\s*[-–—｜|]\s*知乎\s*$/, "").trim() || null,
    answers: mergeZhihuAnswers(canonicalUrl, answerItems, searchItems),
    searchStatus: "ok",
  };
}
