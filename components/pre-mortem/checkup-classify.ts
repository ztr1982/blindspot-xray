/**
 * 决策推演 · 输入分类契约（§9.10）
 *
 * 三条硬规则：
 * 1. 主站路由命中只影响 family，不产生 templateKey / flagshipId。
 *    `ai_coding_2026`、`stay_up_late_2026` 这类主站题一律落到 general，绝不强转成本模块剧本。
 * 2. flagshipId 必须 ∈ SCENARIO_ORDER；templateId 必须 ∈ SUPPORTED_TEMPLATE_IDS。
 * 3. 用户输入永不因分类被改写——本模块只返回分类结果，不返回「替换后的决定」。
 *
 * 分类仅提供主题与来源范围；自由输入始终实时生成，只有显式示例入口运行本地旗舰。
 */

import { matchPresetSandboxRoute } from "../xray/xray-flagship-mock";
import { hasSandbox, isScenarioId } from "./pre-mortem-scenarios";
import { isSupportedTemplateId } from "./checkup-content";
import type { CheckupFamily } from "./checkup-schema";
import { resolveCheckupTopic } from "./checkup-topics";

export type CheckupHit = "flagship" | "template" | "family";

export interface CheckupClassification {
  flagshipId: string | null;
  templateId: string | null;
  family: CheckupFamily;
  hit: CheckupHit;
  confidence: "high" | "low";
  via: "route" | "keyword" | "template" | "main-site-only" | "none";
}

/** Topic recognition provides hints and trusted-source scope, never permission to run an example. */
export function classifyDecisionForCheckup(raw: string): CheckupClassification {
  const decision = (raw || "").trim();
  const topic = resolveCheckupTopic(decision);
  const base: CheckupClassification = {
    flagshipId: null, templateId: null, family: topic.family,
    hit: "family", confidence: "low", via: "none",
  };
  if (/^(?:https?:\/\/[^\s/]+)?\/xray\/[a-z0-9_]+(?:[?#][^\s]*)?$/.test(decision)) {
    const route = matchPresetSandboxRoute(decision);
    const id = route?.slice("/xray/".length);
    return id && isScenarioId(id)
      ? { ...base, flagshipId: id, family: "resource", hit: "flagship", confidence: "high", via: "route" }
      : { ...base, family: "general", via: "route" };
  }
  if (/ai\s*编程|编程工具|copilot|cursor|大模型工具|熬夜|通宵|睡眠|补救方法|作息|几点睡/i.test(topic.action)) {
    return { ...base, family: "general", via: "main-site-only" };
  }
  if (topic.status !== "clear" || !topic.domainId) return base;
  if (isScenarioId(topic.domainId)) {
    return { ...base, flagshipId: topic.domainId, hit: "flagship", confidence: "high", via: "keyword" };
  }
  const templateId = topic.domainId === "startup_business" ? "start_something" : topic.domainId;
  if (isSupportedTemplateId(templateId)) {
    return { ...base, templateId, hit: "template", confidence: "high", via: "template" };
  }
  return base;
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
