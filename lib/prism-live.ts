import { analyzePrismFixture, scorePrismSummary } from "@/lib/analyzer";
import { findPrismFixture } from "@/lib/prism-fixtures";
import { getZhihuAnswers, ZhihuRateLimitError } from "@/lib/zhihu";
import type { PrismResult } from "@/components/prism-constants";

const freshForMs = 30 * 60 * 1000;
const retainForMs = 24 * 60 * 60 * 1000;
const dailyLimit = 5;
const shanghaiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

const dimensionOptions: PrismResult["dimensionOptions"] = {
  time: [
    { value: "flexible_time", label: "我能投入较多时间" },
    { value: "moderate_time", label: "我只能业余挤出部分时间", isMiddle: true },
    { value: "limited_time", label: "我能投入的时间有限" },
  ],
  budget: [
    { value: "flexible_budget", label: "我能承担较高成本" },
    { value: "moderate_budget", label: "预算卡得紧，但还能凑一凑", isMiddle: true },
    { value: "tight_budget", label: "我目前的预算比较紧" },
  ],
  education: [
    { value: "has_background", label: "我已有相关学历或专业基础" },
    { value: "adjacent_background", label: "背景沾点边，靠作品补短板", isMiddle: true },
    { value: "lacks_background", label: "我缺少相关学历或专业基础" },
  ],
  location: [
    { value: "can_relocate", label: "我可以换城市" },
    { value: "must_stay", label: "我目前必须留在现居城市" },
  ],
  family: [
    { value: "care_obligations", label: "我需要兼顾家人的照护" },
    { value: "care_flexible", label: "我目前可以灵活安排家庭时间" },
  ],
  risk: [
    { value: "needs_stability", label: "我目前更需要稳定" },
    { value: "can_take_risk", label: "我能承担一段试错期" },
  ],
  resource: [
    { value: "has_support", label: "我已有执行这项选择所需的支持" },
    { value: "no_support", label: "我暂时没有执行这项选择所需的支持" },
  ],
  info: [
    { value: "verified_information", label: "我已经核实了关键情况" },
    { value: "unclear_information", label: "我还不清楚关键情况" },
  ],
};

const processState = globalThis as typeof globalThis & {
  prismLiveState?: {
    date: string;
    started: number;
    results: Map<string, { prism: PrismResult; savedAt: number }>;
    pending: Map<string, Promise<PrismResult>>;
  };
};
// Next.js loads the API and page in separate bundles in the same Node process.
const state = processState.prismLiveState ??= {
  date: "",
  started: 0,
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

export function readPrismAnalysis(questionId: string): PrismResult | null {
  const fixture = findPrismFixture(questionId);
  if (fixture) return fixture.result;
  const cached = state.results.get(questionId);
  if (!cached) return null;

  const age = Date.now() - cached.savedAt;
  if (age >= retainForMs) {
    state.results.delete(questionId);
    return null;
  }
  return age < freshForMs ? cached.prism : { ...cached.prism, sourceMode: "degraded_cache" };
}

async function analyzeNewQuestion(questionId: string, previous: PrismResult | null): Promise<PrismResult> {
  try {
    const questionUrl = "https://www.zhihu.com/question/" + questionId;
    const input = await getZhihuAnswers(questionUrl);
    if (input.answers.length < 3) {
      throw new LivePrismError("INSUFFICIENT_ANSWERS", 422, "这道题目前可用的回答摘要太少，至少需要三条。");
    }

    const selected = input.answers
      .map((answer) => ({ answer, score: scorePrismSummary(answer.summary) }))
      .sort((left, right) => right.score - left.score)
      .slice(0, 5)
      .map(({ answer }) => answer);

    const prism = await analyzePrismFixture({
      questionId,
      title: input.title ?? ("知乎问题 #" + questionId),
      updatedAt: shanghaiDate.format(new Date()),
      dimensionOptions,
    }, selected);

    const live: PrismResult = { ...prism, sourceMode: "live" };
    const now = Date.now();
    state.results.forEach((item, id) => {
      if (now - item.savedAt >= retainForMs) state.results.delete(id);
    });
    state.results.set(questionId, { prism: live, savedAt: now });
    return live;
  } catch (error) {
    if (previous) return previous;
    if (error instanceof LivePrismError) throw error;
    if (error instanceof ZhihuRateLimitError) {
      throw new LivePrismError("ZHIHU_RATE_LIMIT", 429, "知乎接口暂时限流，请稍后再试，或先打开首页的离线案例。");
    }
    throw new LivePrismError("ANALYSIS_UNAVAILABLE", 503, "这道题暂时分析失败，可以稍后重试或先体验离线案例。");
  }
}

export async function getOrAnalyzePrism(questionId: string): Promise<PrismResult> {
  const previous = readPrismAnalysis(questionId);
  if (previous && previous.sourceMode !== "degraded_cache") return previous;
  const pending = state.pending.get(questionId);
  if (pending) return pending;
  if (!process.env.LLM_API_KEY?.trim() || !process.env.LLM_BASE_URL?.trim() ||
      !process.env.LLM_MODEL?.trim()) {
    if (previous) return previous;
    throw new LivePrismError("MODEL_NOT_CONFIGURED", 503, "当前服务未配置实时模型，可以先体验首页的离线案例。");
  }

  const today = shanghaiDate.format(new Date());
  if (today !== state.date) {
    state.date = today;
    state.started = 0;
  }
  if (state.started >= dailyLimit) {
    if (previous) return previous;
    throw new LivePrismError("DAILY_ANALYSIS_LIMIT", 429, "今天的新题分析次数已用完，可以继续打开已分析的题或体验离线案例。");
  }

  state.started++;
  const task = analyzeNewQuestion(questionId, previous);
  state.pending.set(questionId, task);
  try {
    return await task;
  } finally {
    state.pending.delete(questionId);
  }
}
