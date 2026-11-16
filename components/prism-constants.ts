import rawMockData from "@/docs/mockPrism.json";

export type DimensionId =
  | "time"
  | "budget"
  | "education"
  | "location"
  | "family"
  | "risk"
  | "resource"
  | "info";

export interface DimensionOption {
  value: string;
  label: string;
}

export interface PrismTag {
  dimension: DimensionId;
  value: string;
  label: string;
  reason: string;
}

export interface PrismCard {
  id: string;
  claim: string;
  summary: string;
  url: string;
  authorName: string | null;
  voteupCount: number | null;
  tags: PrismTag[];
  followUpQuestion: string;
}

export interface PrismResult {
  questionId: string;
  title: string;
  sourceMode: "fixture" | "live" | "degraded_cache";
  updatedAt: string;
  answerCount: number;
  topDivergence: DimensionId[];
  blindSpots: DimensionId[];
  dimensionOptions: Record<DimensionId, DimensionOption[]>;
  cards: PrismCard[];
  error: string | null;
}

export interface DimensionMeta {
  id: DimensionId;
  name: string;
  colorName: string;
  hex: string;
  pillClass: string;
}

export const DIMENSIONS_8: DimensionMeta[] = [
  {
    id: "time",
    name: "时间投入",
    colorName: "红",
    hex: "#E5484D",
    pillClass: "bg-rose-50 border-rose-200 text-rose-800",
  },
  {
    id: "budget",
    name: "经济压力",
    colorName: "橙",
    hex: "#F76B15",
    pillClass: "bg-orange-50 border-orange-200 text-orange-800",
  },
  {
    id: "education",
    name: "学历背景",
    colorName: "黄",
    hex: "#D99B00",
    pillClass: "bg-amber-50 border-amber-200 text-amber-900",
  },
  {
    id: "location",
    name: "地域落户",
    colorName: "黄绿",
    hex: "#7CB305",
    pillClass: "bg-lime-50 border-lime-200 text-lime-900",
  },
  {
    id: "family",
    name: "家庭责任",
    colorName: "绿",
    hex: "#2F9E44",
    pillClass: "bg-emerald-50 border-emerald-200 text-emerald-800",
  },
  {
    id: "risk",
    name: "风险承受",
    colorName: "青",
    hex: "#0891B2",
    pillClass: "bg-cyan-50 border-cyan-200 text-cyan-900",
  },
  {
    id: "resource",
    name: "已有资源",
    colorName: "蓝",
    hex: "#1D6FE8",
    pillClass: "bg-blue-50 border-blue-200 text-blue-800",
  },
  {
    id: "info",
    name: "信息获取",
    colorName: "紫",
    hex: "#7C3AED",
    pillClass: "bg-violet-50 border-violet-200 text-violet-800",
  },
];

export const DIMENSION_META: Record<DimensionId, DimensionMeta> = DIMENSIONS_8.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<DimensionId, DimensionMeta>
);

export const MOCK_PRISMS = rawMockData as unknown as Record<string, PrismResult>;

export const PRESET_LIST: PrismResult[] = [
  MOCK_PRISMS.example_kaoyan,
  MOCK_PRISMS.example_career_switch,
  MOCK_PRISMS.example_city_choice,
].filter(Boolean);

export function getMockPrismById(id: string): PrismResult | null {
  return MOCK_PRISMS[id] ?? null;
}

const PRESET_KEYWORDS: Array<{ id: string; keywords: string[] }> = [
  { id: "example_kaoyan", keywords: ["考研", "工作", "读研", "二战", "100001"] },
  { id: "example_career_switch", keywords: ["文科", "天坑", "转行", "转码", "专业", "100002"] },
  { id: "example_city_choice", keywords: ["老家", "体制", "一线", "考公", "大城市", "100003"] },
];

export function matchPresetByQuery(query: string): PrismResult | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;
  for (const rule of PRESET_KEYWORDS) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return MOCK_PRISMS[rule.id] ?? null;
    }
  }
  return null;
}
