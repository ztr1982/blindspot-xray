import { generateExploration } from "./ai-exploration";
import {
  analyzeLiveQuestion,
  type LiveAnalyzeProgressEvent,
  scorePrismSummary,
} from "@/lib/analyzer";
import { findPrismFixture } from "@/lib/prism-fixtures";
import { readStored, reserveDailyAnalysis, writeStored } from "@/lib/prism-store";
import { getZhihuAnswers, ZhihuRateLimitError } from "@/lib/zhihu";
import {
  type DimensionId,
  type PrismResult,
  resolveActiveDimensionIds,
} from "@/components/prism-constants";

const freshForMs = 30 * 60 * 1000;
const retainForMs = 24 * 60 * 60 * 1000;
const shanghaiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

export interface GetOrAnalyzeOptions {
  knownTitle?: string | null;
  onProgress?: (event: LiveAnalyzeProgressEvent) => void;
}

const processState = globalThis as typeof globalThis & {
  prismLiveState?: {
    results: Map<string, { prism: PrismResult; savedAt: number }>;
    pending: Map<string, Promise<PrismResult>>;
  };
};
// Next.js loads the API and page in separate bundles in the same Node process.
const state = processState.prismLiveState ??= {
  results: new Map(),
  pending: new Map(),
};

export class LivePrismError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function readPrismAnalysis(questionId: string): Promise<PrismResult | null> {
  const fixture = findPrismFixture(questionId);
  if (fixture) return fixture.result;
  const cached = state.results.get(questionId) ?? await readStored<{ prism: PrismResult; savedAt: number }>("analysis:" + questionId);
  if (!cached) return null;

  // 清除旧版无按题定制维度的遗留缓存，确保实时分析产出完整定制结果
  if (!cached.prism.dimensionNames) {
    state.results.delete(questionId);
    return null;
  }

  const age = Date.now() - cached.savedAt;
  if (age >= retainForMs) {
    state.results.delete(questionId);
    return null;
  }
  return age < freshForMs ? cached.prism : { ...cached.prism, sourceMode: "degraded_cache" };
}

function emitResolvedEvents(
  prism: PrismResult,
  onProgress?: (event: LiveAnalyzeProgressEvent) => void,
) {
  if (!onProgress) return;
  const activeDims: DimensionId[] =
    prism.relevantDimensions && prism.relevantDimensions.length > 0
      ? prism.relevantDimensions
      : resolveActiveDimensionIds(prism);
  onProgress({
    type: "schema",
    step: 1,
    title: prism.title,
    questionType: prism.questionType ?? "decision",
    relevantDimensions: activeDims,
    dimensionNames: prism.dimensionNames ?? {},
  });
  onProgress({ type: "stage", step: 2, answerCount: prism.cards.length });
}

async function analyzeNewQuestion(
  questionId: string,
  previous: PrismResult | null,
  options: GetOrAnalyzeOptions = {},
): Promise<PrismResult> {
  try {
    options.onProgress?.({ type: "stage", step: 0 });
    const cleanKnownTitle = options.knownTitle?.trim().slice(0, 120) || null;
    const questionUrl = "https://www.zhihu.com/question/" + questionId;
    const input = await getZhihuAnswers(questionUrl, cleanKnownTitle ?? undefined);
    if (input.answers.length === 0) {
      const title = cleanKnownTitle || input.title || "知乎问题 " + questionId;
      return { questionId, title, sourceUrl: questionUrl, sourceMode: "live", updatedAt: shanghaiDate.format(new Date()),
        answerCount: 0, topDivergence: [], blindSpots: [], relevantDimensions: [], dimensionNames: {},
        dimensionOptions: { time: [], budget: [], education: [], location: [], family: [], risk: [], resource: [], info: [] },
        cards: [], error: null, exploration: await generateExploration({ question: title, locale: "zh" }) };
    }

    const selected = input.answers
      .map((answer) => ({
        answer,
        score: scorePrismSummary(answer.summary),
        richness: Math.min(answer.summary.length, 320),
      }))
      .sort((left, right) => right.score - left.score || right.richness - left.richness)
      .slice(0, 6)
      .map(({ answer }) => answer);

    options.onProgress?.({
      type: "stage",
      step: 1,
      answerCount: selected.length,
    });

    const prism = await analyzeLiveQuestion({
      questionId,
      updatedAt: shanghaiDate.format(new Date()),
      knownTitle: cleanKnownTitle ?? input.title,
      answers: selected,
      onProgress: options.onProgress,
    });

    const live: PrismResult = { ...prism, sourceMode: "live" };
    const now = Date.now();
    state.results.forEach((item, id) => {
      if (now - item.savedAt >= retainForMs) state.results.delete(id);
    });
    await writeStored("analysis:" + questionId, { prism: live, savedAt: now }, retainForMs / 1000);
    state.results.set(questionId, { prism: live, savedAt: now });
    return live;
  } catch (error) {
    if (previous) return previous;
    const errCode = error instanceof LivePrismError
      ? error.code
      : error instanceof ZhihuRateLimitError
        ? "ZHIHU_RATE_LIMIT"
        : "ANALYSIS_UNAVAILABLE";
    const reason = error instanceof Error ? error.message.slice(0, 140) : "unknown";
    console.warn("[prism-live] analyze failed:", { questionId, code: errCode, reason });
    if (error instanceof LivePrismError) throw error;
    if (error instanceof ZhihuRateLimitError) {
      throw new LivePrismError("ZHIHU_RATE_LIMIT", 429, "知乎接口暂时限流，请稍后再试，或先打开首页的离线案例。");
    }
    throw new LivePrismError("ANALYSIS_UNAVAILABLE", 503, "这道题暂时分析失败，可以稍后重试或先体验离线案例。");
  }
}

export async function getOrAnalyzePrism(
  questionId: string,
  options: GetOrAnalyzeOptions = {},
): Promise<PrismResult> {
  const previous = await readPrismAnalysis(questionId);
  if (previous && previous.sourceMode !== "degraded_cache") {
    emitResolvedEvents(previous, options.onProgress);
    return previous;
  }
  const pending = state.pending.get(questionId);
  if (pending) {
    options.onProgress?.({ type: "stage", step: 0 });
    const resolved = await pending;
    emitResolvedEvents(resolved, options.onProgress);
    return resolved;
  }
  if (!process.env.LLM_API_KEY?.trim() || !process.env.LLM_BASE_URL?.trim() ||
      !process.env.LLM_MODEL?.trim()) {
    if (previous) {
      emitResolvedEvents(previous, options.onProgress);
      return previous;
    }
    throw new LivePrismError("MODEL_NOT_CONFIGURED", 503, "当前服务未配置实时模型，可以先体验首页的离线案例。");
  }

  const task = (async () => {
    if (!await reserveDailyAnalysis()) {
      if (previous) {
        emitResolvedEvents(previous, options.onProgress);
        return previous;
      }
      throw new LivePrismError("DAILY_ANALYSIS_LIMIT", 429, "今天的新题分析次数已用完，可以继续打开已分析的题或体验离线案例。");
    }
    return analyzeNewQuestion(questionId, previous, options);
  })();
  state.pending.set(questionId, task);
  try {
    return await task;
  } finally {
    state.pending.delete(questionId);
  }
}
