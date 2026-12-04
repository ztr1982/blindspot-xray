/**
 * 决策推演 · 输入分类契约（§9.10）
 *
 * 三条硬规则：
 * 1. 主站路由命中只影响 family，不产生 templateKey / flagshipId。
 *    `ai_coding_2026`、`stay_up_late_2026` 这类主站题一律落到 general，绝不强转成本模块剧本。
 * 2. flagshipId 必须 ∈ SCENARIO_ORDER；templateId 必须 ∈ SUPPORTED_TEMPLATE_IDS。
 * 3. 用户输入永不因分类被改写——本模块只返回分类结果，不返回「替换后的决定」。
 *
 * 「命中」三态：旗舰命中 / 专用模板命中（均零模型）；仅识别 family（走唯一一次开场模型调用）。
 */

import { matchPresetSandboxRoute } from "../xray/xray-flagship-mock";
import { hasSandbox, isScenarioId } from "./pre-mortem-scenarios";
import { isSupportedTemplateId } from "./checkup-content";
import type { CheckupFamily } from "./checkup-schema";

export type CheckupHit = "flagship" | "template" | "family";

export interface CheckupClassification {
  flagshipId: string | null;
  templateId: string | null;
  family: CheckupFamily;
  hit: CheckupHit;
  confidence: "high" | "low";
  via: "route" | "keyword" | "template" | "main-site-only" | "none";
}

const FLAGSHIP_KEYWORDS: ReadonlyArray<{
  id: string;
  strong: readonly string[];
  weak: readonly string[];
  strongPatterns?: readonly RegExp[];
}> = [
  // 「备考」「脱产」只作辅助词：它在「准备考公」或「脱产考一次公 / 脱产转行」里不能独自压过目标赛道；
  // 只有出现「考研」「读研」「二战」等强词时才按考研旗舰接管。
  { id: "kaoyan_2026", strong: ["考研", "读研", "二战", "三战"], weak: ["脱产", "上岸", "初试", "复试", "研究生", "调剂", "落榜", "备考"] },
  { id: "city_tier_2026", strong: ["回老家", "留一线", "北漂", "沪漂", "返乡", "回二线"], weak: ["老家", "一线", "北上广", "小城市", "大城市", "换城市"] },
  { id: "resign_2026", strong: ["裸辞", "辞职", "离职", "不干了"], weak: ["跳槽", "换工作", "骑驴找马", "空窗期", "递辞呈", "边上班边找"] },
  { id: "house_buy_2026", strong: ["买房", "首付", "房贷", "上车"], weak: ["租房", "房租", "月供", "六个钱包", "置换", "继续租"] },
];

const TEMPLATE_KEYWORDS: ReadonlyArray<{
  id: string;
  strong: readonly string[];
  weak: readonly string[];
  strongPatterns?: readonly RegExp[];
}> = [
  {
    id: "civil_service_exam",
    strong: ["考公", "公务员", "编制", "国考", "省考", "进体制", "体制内", "考编", "考一次公", "考个公"],
    weak: ["事业单位", "上岸"],
    strongPatterns: [/考(?:[一二三两几123]?(?:次|回|年)|个)?公/, /考.{0,2}编制/],
  },
  { id: "career_change", strong: ["转行", "换行", "换赛道", "转岗"], weak: ["新方向", "重新学", "从头学"] },
  { id: "speak_up", strong: ["坦白", "要不要说", "开口", "表白", "说清楚"], weak: ["分手", "跟家里说", "摊牌"] },
  { id: "start_something", strong: ["要不要开始", "该不该启动", "要不要报名"], weak: ["起步", "做不做", "开个头"] },
];

/** 主站 AI 工具 / 熬夜题：只认 family，绝不进本模块剧本。 */
const MAIN_SITE_ONLY: readonly string[] = [
  "ai 编程", "ai编程", "编程工具", "copilot", "cursor", "大模型工具", "选哪套工具",
  "熬夜", "通宵", "睡眠", "补救方法", "作息", "几点睡",
];

const RESOURCE_HINTS: readonly string[] = [
  "钱", "成本", "开销", "存款", "收入", "工资", "预算", "首付", "月供", "房贷", "房租", "租", "搬",
  "裸辞", "辞职", "离职", "买房", "考研", "考公", "转行", "报班", "创业", "备考", "换城市", "回老家",
  "一年", "半年", "几个月", "缓冲", "托底", "支出",
];

interface KeywordEntry {
  id: string;
  strong: readonly string[];
  weak: readonly string[];
  strongPatterns?: readonly RegExp[];
}

function score(text: string, entry: KeywordEntry): number {
  let value = 0;
  let strongHit = false;
  for (const w of entry.strong) {
    if (text.indexOf(w) !== -1) {
      value += 2;
      strongHit = true;
    }
  }
  if (!strongHit && entry.strongPatterns) {
    for (const pat of entry.strongPatterns) {
      if (pat.test(text)) {
        value += 2;
        break;
      }
    }
  }
  for (const w of entry.weak) if (text.indexOf(w) !== -1) value += 1;
  return value;
}

function firstStrongIndex(text: string, entry: KeywordEntry): number {
  let first = Number.POSITIVE_INFINITY;
  for (const w of entry.strong) {
    const at = text.indexOf(w);
    if (at !== -1 && at < first) first = at;
  }
  if (entry.strongPatterns) {
    for (const pat of entry.strongPatterns) {
      const m = pat.exec(text);
      if (m && m.index < first) first = m.index;
    }
  }
  return first;
}

function bestMatch<T extends KeywordEntry>(text: string, table: ReadonlyArray<T>): { id: string; score: number; runnerUp: number; firstIndex: number } | null {
  let best: { id: string; score: number; firstIndex: number } | null = null;
  let runnerUp = 0;
  for (const entry of table) {
    const value = score(text, entry);
    if (value > (best?.score ?? 0)) {
      if (best) runnerUp = Math.max(runnerUp, best.score);
      best = { id: entry.id, score: value, firstIndex: firstStrongIndex(text, entry) };
    } else if (value > runnerUp) {
      runnerUp = value;
    }
  }
  return best ? { ...best, runnerUp } : null;
}

export function classifyDecisionForCheckup(raw: string): CheckupClassification {
  const decision = (raw || "").trim();
  if (decision.length < 2) {
    return { flagshipId: null, templateId: null, family: "general", hit: "family", confidence: "low", via: "none" };
  }
  const lower = decision.toLowerCase();

  const family: CheckupFamily = RESOURCE_HINTS.some((w) => lower.indexOf(w) !== -1) ? "resource" : "general";

  const mainSiteOnly = MAIN_SITE_ONLY.some((w) => lower.indexOf(w) !== -1);
  if (mainSiteOnly) {
    return { flagshipId: null, templateId: null, family: "general", hit: "family", confidence: "low", via: "main-site-only" };
  }

  // 主站路由匹配：先按 URL 判定，命中本模块旗舰才算 flagship；否则仅影响 family。
  const route = matchPresetSandboxRoute(decision);
  if (route && route.startsWith("/xray/")) {
    const routeId = route.slice("/xray/".length);
    if (isScenarioId(routeId)) {
      return { flagshipId: routeId, templateId: null, family: "resource", hit: "flagship", confidence: "high", via: "route" };
    }
    // ai_coding_2026 / stay_up_late_2026：不产生剧本 ID。
    return { flagshipId: null, templateId: null, family: "general", hit: "family", confidence: "low", via: "route" };
  }

  const flagship = bestMatch(lower, FLAGSHIP_KEYWORDS);
  const template = bestMatch(lower, TEMPLATE_KEYWORDS);
  const flagshipOk = !!flagship && isScenarioId(flagship.id) && flagship.score >= 2 && flagship.score > flagship.runnerUp;
  const templateOk = !!template && isSupportedTemplateId(template.id) && template.score >= 2 && template.score > template.runnerUp;

  // 两者都命中时按「哪个决定类型先被说出口」裁定，避免「考公…备考」被误判成考研旗舰。
  const preferTemplate = templateOk && (!flagshipOk || template.firstIndex < flagship.firstIndex);

  if (templateOk && preferTemplate) {
    return {
      flagshipId: null,
      templateId: template.id,
      family: template.id === "speak_up" || template.id === "start_something" ? "general" : "resource",
      hit: "template",
      confidence: "high",
      via: "template",
    };
  }
  if (flagshipOk) {
    return {
      flagshipId: flagship.id,
      templateId: null,
      family: "resource",
      hit: "flagship",
      confidence: "high",
      via: "keyword",
    };
  }

  return { flagshipId: null, templateId: null, family, hit: "family", confidence: "low", via: "none" };
}

/** 沙盘返回链接的 src 必须在本模块支持范围内，且该剧本确实有沙盘。 */
export function safeSandboxHref(src: unknown): string | null {
  if (typeof src !== "string" || !/^[a-z0-9_]+$/.test(src)) return null;
  if (!isScenarioId(src) || !hasSandbox(src)) return null;
  return "/xray/" + src;
}

export function safeSearchHref(decision: string): string {
  return "/xray/search?q=" + encodeURIComponent((decision || "").trim().slice(0, 120));
}

/** 四个旗舰剧本在知乎站内对应的真实问题主页（均取自已核验的数据集节点）。 */
const FLAGSHIP_ZHIHU_QUESTIONS: Readonly<Record<string, string>> = {
  kaoyan_2026: "https://www.zhihu.com/question/2098518930415473125",
  city_tier_2026: "https://www.zhihu.com/question/2011895059709179407",
  resign_2026: "https://www.zhihu.com/question/2077552745217791135",
  house_buy_2026: "https://www.zhihu.com/question/1977726435545346620",
};

function extractZhihuQuestionUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const match = /^https:\/\/(?:www\.)?zhihu\.com\/question\/(\d+)/i.exec(raw.trim());
  return match ? `https://www.zhihu.com/question/${match[1]}` : null;
}

export interface SubmitTargetResolution {
  decision: string;
  usedPickedTitle: boolean;
}

/** 点选预置卡片进入时必须采用卡片自身标题，绝不混用输入框遗留的上一问文本。 */
export function resolveSubmitTarget(params: {
  rawDecision: string;
  pickedId: string | null;
  pickedTitle?: string | null;
}): SubmitTargetResolution {
  if (params.pickedId) {
    const picked = (params.pickedTitle || "").trim().slice(0, 80);
    if (picked) {
      return { decision: picked, usedPickedTitle: true };
    }
  }
  return {
    decision: (params.rawDecision || "").trim().slice(0, 80),
    usedPickedTitle: false,
  };
}

/** 生成引导至知乎站内相关问题或搜索页的安全外链（严禁非知乎域名）。 */
export function safeZhihuQuestionHref(opts: {
  flagshipId?: string | null;
  decision: string;
  sourceUrls?: ReadonlyArray<string | null | undefined>;
}): string {
  if (opts.flagshipId && FLAGSHIP_ZHIHU_QUESTIONS[opts.flagshipId]) {
    return FLAGSHIP_ZHIHU_QUESTIONS[opts.flagshipId];
  }
  if (opts.sourceUrls) {
    for (const url of opts.sourceUrls) {
      const q = extractZhihuQuestionUrl(url);
      if (q) return q;
    }
  }
  const q = (opts.decision || "").trim().slice(0, 120);
  return "https://www.zhihu.com/search?type=content&q=" + encodeURIComponent(q);
}
