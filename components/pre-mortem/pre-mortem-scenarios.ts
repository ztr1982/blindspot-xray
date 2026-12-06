import { CITY_TIER_CONTENT } from "./scenarios-city-tier";
import { HOUSE_CONTENT } from "./scenarios-house";
import { KAOYAN_CONTENT } from "./scenarios-kaoyan";
import { RESIGN_CONTENT } from "./scenarios-resign";
import { HOUSE_DATASET, RESIGN_DATASET } from "./pre-mortem-datasets";
import type { PreMortemScenarioContent, PreMortemScenarioId } from "./pre-mortem-types";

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

export function isScenarioId(value: unknown): value is PreMortemScenarioId {
  return typeof value === "string" && SCENARIO_ORDER.indexOf(value as PreMortemScenarioId) !== -1;
}

export function getScenarioContent(id: PreMortemScenarioId): PreMortemScenarioContent {
  return SCENARIOS[id];
}
