import rawMockData from "@/docs/mockPrism.json";
import type { PrismResult } from "@/components/prism-constants";

const PRISM_DATA = rawMockData as unknown as Record<string, PrismResult>;

const PRESET_IDS = [
  "example_kaoyan",
  "example_career_switch",
  "example_city_choice",
] as const;

const PRESET_KEYWORDS: Array<{ id: string; keywords: string[] }> = [
  { id: "example_kaoyan", keywords: ["考研", "工作", "读研", "二战", "100001"] },
  {
    id: "example_career_switch",
    keywords: ["文科", "天坑", "转行", "转码", "专业", "100002"],
  },
  {
    id: "example_city_choice",
    keywords: ["老家", "体制", "一线", "考公", "大城市", "100003"],
  },
];

// 后续切换为队友的 data/fixtures 或 /api/analyze 时只需改这里
export function getPresetList(): PrismResult[] {
  return PRESET_IDS.map((id) => PRISM_DATA[id]).filter(Boolean);
}

// 后续切换为队友的 data/fixtures 或 /api/analyze 时只需改这里
export function getPrismById(id: string): PrismResult | null {
  return PRISM_DATA[id] ?? null;
}

// 后续切换为队友的 data/fixtures 或 /api/analyze 时只需改这里
export function matchPresetByQuery(query: string): PrismResult | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;
  for (const rule of PRESET_KEYWORDS) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return PRISM_DATA[rule.id] ?? null;
    }
  }
  return null;
}
