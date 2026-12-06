import type { AIExploration } from "../lib/ai-exploration-types";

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
  isMiddle?: boolean;
}

export interface CustomCardJudgment {
  cardId: string;
  relation: "matched" | "neutral" | "conflicted";
  reason: string;
}

export interface CustomSituationEntry {
  rawInput: string;
  summary: string;
  mode: "llm" | "fallback";
  closestOptionValues: string[];
  cardJudgments: Record<string, CustomCardJudgment>;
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

export type QuestionType = "decision" | "inquiry";

export interface PrismResult {
  exploration?: AIExploration;
  questionId: string;
  title: string;
  questionType?: QuestionType;
  sourceUrl?: string;
  sourceKind?: "article";
  sourceMode: "fixture" | "live" | "degraded_cache";
  updatedAt: string;
  answerCount: number;
  topDivergence: DimensionId[];
  blindSpots: DimensionId[];
  relevantDimensions?: DimensionId[];
  dimensionNames?: Partial<Record<DimensionId, string>>;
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

/**
 * 解析带按题定制名称的维度元信息（未定制时回退到 8 维默认名称）
 */
export function getDimensionMeta(
  dimension: DimensionId,
  dimensionNames?: Partial<Record<DimensionId, string>>
): DimensionMeta {
  const base = DIMENSION_META[dimension];
  const customName = dimensionNames?.[dimension]?.trim();
  if (!customName || customName === base.name) return base;
  return { ...base, name: customName };
}

/**
 * 按固定 8 维光谱顺序生成当前题目对应的维度元数据数组
 */
export function getDimensionsList(
  dimensionNames?: Partial<Record<DimensionId, string>>
): DimensionMeta[] {
  if (!dimensionNames) return DIMENSIONS_8;
  return DIMENSIONS_8.map((item) => getDimensionMeta(item.id, dimensionNames));
}

export interface DimensionStages {
  stage1Dims: DimensionMeta[];
  stage2Dims: DimensionMeta[];
  stage3Dims: DimensionMeta[];
}

/**
 * 统一划分 Step 1 三个阶段（核心分歧 / 推荐回答 / 补充问题），确保维度展示与随机身份抽选一致
 */
export function splitDimensionStages(
  activeDimensions: DimensionMeta[],
  topDivergence: DimensionId[],
  coveredDimensionIds: DimensionId[] = []
): DimensionStages {
  const dims = activeDimensions.length > 0 ? activeDimensions : DIMENSIONS_8;
  const activeSet = new Set(dims.map((d) => d.id));
  const coveredSet = new Set(coveredDimensionIds);
  const primarySet = new Set(topDivergence.filter((id) => activeSet.has(id)));

  const rawStage1 = dims.filter((d) => primarySet.has(d.id));
  const stage1Dims = rawStage1.length > 0 ? rawStage1 : [dims[0]];
  const stage1Set = new Set(stage1Dims.map((d) => d.id));

  const restDims = dims
    .filter((d) => !stage1Set.has(d.id))
    .sort((a, b) => {
      const aCov = coveredSet.has(a.id) ? 1 : 0;
      const bCov = coveredSet.has(b.id) ? 1 : 0;
      return bCov - aCov;
    });

  const stage2TargetCount = restDims.length >= 4 ? 3 : restDims.length;
  const stage2Dims = restDims.slice(0, stage2TargetCount);
  const stage3Dims = restDims.slice(stage2TargetCount);

  return { stage1Dims, stage2Dims, stage3Dims };
}

/**
 * 统一解析某道题实际生效的考虑维度列表（4~8 维，保持 8 维光谱顺序），
 * 确保三棱镜过场折射的维度数量与观点地图页 Step 1 完全一致。
 */
export function resolveActiveDimensionIds(
  prism: Pick<PrismResult, "relevantDimensions" | "topDivergence" | "blindSpots" | "cards">
): DimensionId[] {
  if (prism.relevantDimensions && prism.relevantDimensions.length > 0) {
    const relevantSet = new Set<DimensionId>(prism.relevantDimensions);
    const filtered = DIMENSIONS_8.filter((d) => relevantSet.has(d.id)).map((d) => d.id);
    if (filtered.length > 0) return filtered;
  }

  const blindSet = new Set<DimensionId>(prism.blindSpots);
  const coveredIds: DimensionId[] = [];
  let uncoveredCount = 0;

  for (const dim of DIMENSIONS_8) {
    const hasCard = prism.cards.some((card) =>
      card.tags.some((t) => t.dimension === dim.id)
    );
    if (hasCard && !blindSet.has(dim.id)) {
      coveredIds.push(dim.id);
    } else {
      uncoveredCount++;
    }
  }

  if (uncoveredCount >= 3) {
    const keepSet = new Set<DimensionId>([...prism.topDivergence, ...coveredIds]);
    for (const dim of DIMENSIONS_8) {
      if (keepSet.size >= 6) break;
      keepSet.add(dim.id);
    }
    return DIMENSIONS_8.filter((d) => keepSet.has(d.id))
      .slice(0, 6)
      .map((d) => d.id);
  }

  return DIMENSIONS_8.map((d) => d.id);
}
