import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const outputDirectory = fileURLToPath(new URL("../_research/zhihu-verification/", import.meta.url));

function zhihuPath(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      !["zhihu.com", "www.zhihu.com"].includes(url.hostname) ||
      url.username || url.password || url.port
    ) return null;
    return url.pathname.match(/^\/question\/(\d+)(?:\/answer\/(\d+))?\/?$/);
  } catch {
    return null;
  }
}

function checkedResponse(raw) {
  const response = JSON.parse(raw);
  if (response.Code !== 0 || !Array.isArray(response.Data?.Items)) {
    const code = typeof response.Code === "number" ? response.Code : "unknown";
    throw new Error("Unexpected Zhihu API response (Code " + code + ")");
  }
  return response.Data;
}

function readOrRequest(filename, args) {
  if (existsSync(filename)) return checkedResponse(readFileSync(filename, "utf8"));

  // Launch the binary directly so query text is never interpreted by the shell.
  const windowsHome = process.env.ZHIHU_CLI_HOME ||
    (process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "ZhihuCLI"));
  const windowsBinary = windowsHome && join(windowsHome, "current", "zhihu-cli.exe");
  const cli = process.platform === "win32"
    ? (windowsBinary && existsSync(windowsBinary) ? windowsBinary : "zhihu-cli.exe")
    : "zhihu-cli";
  const result = spawnSync(cli, ["--timeout", "15s", ...args], {
    encoding: "utf8",
    timeout: 20000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) throw new Error("Could not run zhihu-cli (" + result.error.code + ")");
  if (result.status !== 0) {
    throw new Error("zhihu-cli exited " + result.status + "; check authentication, quota, or network.");
  }

  const data = checkedResponse(result.stdout);
  writeFileSync(filename, result.stdout, { encoding: "utf8", flag: "wx" });
  return data;
}

function questionCandidates(items) {
  const candidates = new Map();
  for (const item of items) {
    const path = zhihuPath(item.Url);
    if (!path) continue;
    const questionId = path[1];
    if (!candidates.has(questionId)) {
      candidates.set(questionId, {
        url: "https://www.zhihu.com/question/" + questionId,
        title: item.Title,
        searchHits: 0,
      });
    }
    candidates.get(questionId).searchHits++;
  }
  return [...candidates.values()].sort((left, right) => right.searchHits - left.searchHits);
}

function compareQuestion(searchData, answerData, questionId) {
  const searchByAnswerId = new Map();
  for (const item of searchData.Items) {
    const path = zhihuPath(item.Url);
    if (path?.[1] === questionId && path[2] && !searchByAnswerId.has(path[2])) {
      searchByAnswerId.set(path[2], item);
    }
  }

  const answersById = new Map();
  for (const item of answerData.Items) {
    const path = zhihuPath(item.Url);
    const summary = typeof item.Summary === "string" ? item.Summary.trim() : "";
    if (path?.[1] !== questionId || !path[2] || !summary || answersById.has(path[2])) continue;
    const metadata = searchByAnswerId.get(path[2]);
    const hasAuthor = typeof metadata?.AuthorName === "string" && Boolean(metadata.AuthorName.trim());
    const hasVoteCount = Number.isInteger(metadata?.VoteUpCount) && metadata.VoteUpCount >= 0;
    answersById.set(path[2], {
      url: "https://www.zhihu.com/question/" + questionId + "/answer/" + path[2],
      summaryCharacters: Array.from(summary).length,
      matchedSearchResult: Boolean(metadata),
      hasAuthor,
      hasVoteCount,
      hasSelectedComments: Array.isArray(metadata?.CommentInfoList) && metadata.CommentInfoList.length > 0,
    });
  }

  const answers = [...answersById.values()];
  return {
    searchResults: searchData.Items.length,
    sameQuestionSearchAnswers: searchByAnswerId.size,
    returnedAnswerItems: answerData.Items.length,
    usableSummaries: answers.length,
    matchedAnswerUrls: answers.filter((answer) => answer.matchedSearchResult).length,
    withAuthorAndVotes: answers.filter((answer) => answer.hasAuthor && answer.hasVoteCount).length,
    withSelectedComments: answers.filter((answer) => answer.hasSelectedComments).length,
    isEnd: answerData.Paging?.IsEnd ?? null,
    answers,
  };
}

function main() {
  const [caseId, query, questionUrl, ...extra] = process.argv.slice(2);
  const path = questionUrl === undefined ? null : zhihuPath(questionUrl);
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(caseId ?? "") || !query?.trim() || extra.length ||
      (questionUrl !== undefined && (!path || path[2]))) {
    throw new Error('Usage: node scripts/verify-zhihu.mjs <case-id> "<search query>" ["<Zhihu question URL>"]');
  }
  const keyword = query.trim();
  const queryId = createHash("sha256").update(keyword).digest("hex").slice(0, 12);
  mkdirSync(outputDirectory, { recursive: true });
  const searchFile = join(outputDirectory, caseId + ".search-" + queryId + ".json");
  const searchData = readOrRequest(searchFile, ["search", "zhihu", "--query", keyword, "--count", "10"]);
  if (!path) {
    console.log(JSON.stringify({ query: keyword, searchFile, candidates: questionCandidates(searchData.Items) }, null, 2));
    return;
  }

  const questionId = path[1];
  const canonicalUrl = "https://www.zhihu.com/question/" + questionId;
  const answersFile = join(outputDirectory, caseId + ".answers-" + questionId + ".json");
  const answerData = readOrRequest(answersFile, [
    "question", "answers", "--question-url", canonicalUrl, "--limit", "20",
  ]);
  const result = { query: keyword, questionUrl: canonicalUrl, ...compareQuestion(searchData, answerData, questionId) };
  const reportFile = join(outputDirectory, caseId + ".match-" + questionId + "-" + queryId + ".json");
  const report = JSON.stringify(result, null, 2);
  writeFileSync(reportFile, report + "\n", "utf8");
  console.log(report);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
