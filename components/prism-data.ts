import rawMockData from "@/docs/mockPrism.json";
import type { PrismResult } from "@/components/prism-constants";

const PRISM_DATA = rawMockData as unknown as Record<string, PrismResult>;

const PRESET_IDS = [
  "example_kaoyan",
  "example_career_switch",
  "example_city_choice",
] as const;

// 后续切换为队友的 data/fixtures 或 /api/analyze 时只需改这里
export function getPresetList(): PrismResult[] {
  return PRESET_IDS.map((id) => PRISM_DATA[id]).filter(Boolean);
}
