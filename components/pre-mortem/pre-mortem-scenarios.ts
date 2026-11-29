import { CITY_TIER_CONTENT } from "./scenarios-city-tier";
import { HOUSE_CONTENT } from "./scenarios-house";
import { KAOYAN_CONTENT } from "./scenarios-kaoyan";
import { RESIGN_CONTENT } from "./scenarios-resign";
import { HOUSE_DATASET, RESIGN_DATASET } from "./pre-mortem-datasets";
import type { PreMortemScenarioContent, PreMortemScenarioId, SelfCheckQuestion } from "./pre-mortem-types";

export type ScenarioAccent = "blue" | "teal" | "violet" | "amber";

/** 主站仍有对应沙盘的剧本；其余剧本的出口 A 会回落到实时检索 */
export const PRESET_BACKED: ReadonlyArray<PreMortemScenarioId> = [
  "kaoyan_2026",
  "city_tier_2026",
];

export function hasSandbox(id: PreMortemScenarioId): boolean {
  return PRESET_BACKED.indexOf(id) !== -1;
}

export const SCENARIO_ORDER: readonly PreMortemScenarioId[] = [
  "kaoyan_2026",
  "city_tier_2026",
  "resign_2026",
  "house_buy_2026",
];

export const SCENARIOS: Record<PreMortemScenarioId, PreMortemScenarioContent> = {
  kaoyan_2026: KAOYAN_CONTENT,
  city_tier_2026: CITY_TIER_CONTENT,
  resign_2026: { ...RESIGN_CONTENT, dataset: RESIGN_DATASET },
  house_buy_2026: { ...HOUSE_CONTENT, dataset: HOUSE_DATASET },
};

export const SCENARIO_ACCENT: Record<PreMortemScenarioId, ScenarioAccent> = {
  kaoyan_2026: "blue",
  city_tier_2026: "teal",
  resign_2026: "violet",
  house_buy_2026: "amber",
};

export function isScenarioId(value: unknown): value is PreMortemScenarioId {
  return typeof value === "string" && SCENARIO_ORDER.indexOf(value as PreMortemScenarioId) !== -1;
}

export function getScenarioContent(id: PreMortemScenarioId): PreMortemScenarioContent {
  return SCENARIOS[id];
}

export function accentClassOf(id: PreMortemScenarioId): string {
  return "pm-accent-" + SCENARIO_ACCENT[id];
}

/**
 * 实时模式的通用自问题库（确定性，零模型）。
 * 与四套剧本共用同一维度语义，保证风险系数在任何路径上都能算出来。
 */
export const GENERIC_SELF_CHECKS: SelfCheckQuestion[] = [
  {
    dimension: "fund",
    prompt: {
      zh: "如果这件事比预想的久一倍，你的钱能撑到哪一步？",
      en: "If this takes twice as long, how far does your money stretch?",
    },
    options: [
      {
        id: "fund-low",
        label: { zh: "只够撑到关键时点", en: "Just up to the critical point" },
        selfFactor: 1.15,
      },
      {
        id: "fund-mid",
        label: { zh: "能撑一年左右", en: "About a year" },
        selfFactor: 1,
      },
      {
        id: "fund-high",
        label: { zh: "家里能托底", en: "Family can back me up" },
        selfFactor: 0.85,
      },
    ],
    defaultOptionId: "fund-mid",
  },
  {
    dimension: "discipline",
    prompt: {
      zh: "过去三年里，你连续坚持超过一百天的事情有几件？",
      en: "In the last three years, how many things did you stick with for 100+ days?",
    },
    options: [
      {
        id: "discipline-low",
        label: { zh: "一件都没有", en: "None" },
        selfFactor: 1.15,
      },
      {
        id: "discipline-mid",
        label: { zh: "有过一两个月", en: "One or two months" },
        selfFactor: 1,
      },
      {
        id: "discipline-high",
        label: { zh: "有过半年以上", en: "Half a year or more" },
        selfFactor: 0.85,
      },
    ],
    defaultOptionId: "discipline-mid",
  },
  {
    dimension: "stake",
    prompt: {
      zh: "这件事上，你最输不起的是什么？",
      en: "What can you least afford to lose here?",
    },
    options: [
      {
        id: "stake-window",
        label: { zh: "错过那个窗口期", en: "Missing the window" },
        selfFactor: 1.15,
      },
      {
        id: "stake-family",
        label: { zh: "家里人的期待", en: "Family expectations" },
        selfFactor: 1,
      },
      {
        id: "stake-time",
        label: { zh: "再来一次的时间", en: "The time to redo it" },
        selfFactor: 0.85,
      },
    ],
    defaultOptionId: "stake-family",
  },
];
