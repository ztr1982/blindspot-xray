"use client";

import {
  CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CardDetailDrawer } from "@/components/CardDetailDrawer";
import { ConditionRadarChart } from "@/components/ConditionRadarChart";
import { DimensionSelector } from "@/components/DimensionSelector";
import {
  CustomCardJudgment,
  CustomSituationEntry,
  DIMENSIONS_8,
  DimensionId,
  DimensionOption,
  getDimensionMeta,
  getDimensionsList,
  PrismCard,
  PrismResult,
} from "@/components/prism-constants";
import { PrismMemoModal } from "@/components/PrismMemoModal";
import { buildLocalSituationFallback } from "@/components/situation-fallback";
import {
  BoundaryDetail,
  CardFilterStatus,
  ConflictDetail,
  MatchedDetail,
  ViewpointCard,
} from "@/components/ViewpointCard";

interface ClassifiedCard {
  card: PrismCard;
  originalIndex: number;
  status: CardFilterStatus;
  matchedDetails: MatchedDetail[];
  conflictDetails: ConflictDetail[];
  boundaryDetails: BoundaryDetail[];
}

function getOptionMeta(
  options: DimensionOption[] | undefined,
  value: string,
  fallbackLabel: string
): { label: string; isMiddle: boolean } {
  const found = options?.find((item) => item.value === value);
  return {
    label: found ? found.label : fallbackLabel,
    isMiddle: Boolean(found?.isMiddle),
  };
}

function classifyCard(
  card: PrismCard,
  originalIndex: number,
  selectedConditions: Partial<Record<DimensionId, string>>,
  dimensionOptions: Record<DimensionId, DimensionOption[]>,
  customSituations: Partial<Record<DimensionId, CustomSituationEntry>> = {},
  dimensionNames?: Partial<Record<DimensionId, string>>
): ClassifiedCard {
  const matchedDetails: MatchedDetail[] = [];
  const conflictDetails: ConflictDetail[] = [];
  const boundaryDetails: BoundaryDetail[] = [];

  // 1) 预设按钮选项分流（含第 3 档中间选项「边界参考」温和分流）
  for (const tag of card.tags) {
    if (customSituations[tag.dimension]) continue;
    const selectedValue = selectedConditions[tag.dimension];
    if (!selectedValue) continue;

    const meta = getDimensionMeta(tag.dimension, dimensionNames);
    const options = dimensionOptions[tag.dimension];
    const userOption = getOptionMeta(options, selectedValue, selectedValue);
    const cardOption = getOptionMeta(options, tag.value, tag.label);

    if (selectedValue === tag.value) {
      matchedDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        label: `${meta.name}·${tag.label}`,
      });
    } else if (userOption.isMiddle) {
      boundaryDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        userLabel: userOption.label,
        cardLabel: cardOption.label,
        reason: tag.reason,
      });
    } else {
      conflictDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        userLabel: userOption.label,
        cardLabel: cardOption.label,
        reason: tag.reason,
      });
    }
  }

  // 2) 独立自定义处境判别结果（由 /api/analyze-situation 或本地兜底生成）
  for (const dim of DIMENSIONS_8) {
    const customEntry = customSituations[dim.id];
    if (!customEntry) continue;
    const judgment = customEntry.cardJudgments[card.id];
    if (!judgment || judgment.relation === "neutral") continue;

    const meta = getDimensionMeta(dim.id, dimensionNames);
    if (judgment.relation === "matched") {
      matchedDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        label: `${meta.name}·${judgment.reason}`,
      });
    } else if (judgment.relation === "conflicted") {
      const cardDimTag = card.tags.find((t) => t.dimension === dim.id);
      const cardLabel = cardDimTag
        ? getOptionMeta(
            dimensionOptions[dim.id],
            cardDimTag.value,
            cardDimTag.label
          ).label
        : "摘要中的主要焦点";
      conflictDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        userLabel: customEntry.summary,
        cardLabel,
        reason: judgment.reason,
      });
    }
  }

  let status: CardFilterStatus = "neutral";
  if (conflictDetails.length > 0) {
    status = "conflicted";
  } else if (matchedDetails.length > 0) {
    status = "matched";
  }

  return {
    card,
    originalIndex,
    status,
    matchedDetails,
    conflictDetails,
    boundaryDetails,
  };
}

function parseConditionsFromSearch(
  search: string,
  dimensionOptions: Record<DimensionId, DimensionOption[]>
): Partial<Record<DimensionId, string>> {
  const rawParam = new URLSearchParams(search).get("c");
  if (!rawParam) return {};

  const parsed: Partial<Record<DimensionId, string>> = {};
  for (const entry of rawParam.split(",")) {
    const sepIdx = entry.indexOf(":");
    if (sepIdx <= 0) continue;
    const dimId = entry.slice(0, sepIdx) as DimensionId;
    const val = entry.slice(sepIdx + 1);
    const options = dimensionOptions[dimId];
    if (options?.some((opt) => opt.value === val)) {
      parsed[dimId] = val;
    }
  }
  return parsed;
}

function serializeConditions(
  selectedConditions: Partial<Record<DimensionId, string>>
): string {
  return DIMENSIONS_8.flatMap((dim) => {
    const val = selectedConditions[dim.id];
    return val ? [`${dim.id}:${val}`] : [];
  }).join(",");
}

/**
 * 生成物理阻尼（阻尼比 ζ ≈ 0.82）的 FLIP 位移 + 微缩放/透明度关键帧
 */
function buildDampedFlipFrames(
  deltaY: number,
  status: CardFilterStatus,
  statusChanged: boolean
): Keyframe[] {
  const steps = 14;
  const zeta = 0.82;
  const omega0 = 13.5;
  const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
  const startScale =
    status === "matched" && deltaY > 0
      ? 0.984
      : status === "conflicted" && statusChanged
        ? 1.008
        : 0.992;
  const startOpacity = statusChanged ? 0.88 : 0.94;

  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.exp(-zeta * omega0 * t);
    const residual =
      i === steps
        ? 0
        : envelope *
          (Math.cos(omegaD * t) +
            ((zeta * omega0) / omegaD) * Math.sin(omegaD * t));
    const progress = 1 - residual;
    const y = deltaY * residual;
    const scale = startScale + (1 - startScale) * progress;
    const opacity = Math.min(
      1,
      startOpacity + (1 - startOpacity) * Math.min(1, t * 1.6)
    );

    frames.push({
      offset: Number(t.toFixed(3)),
      transform:
        i === steps
          ? "translate3d(0, 0, 0) scale(1)"
          : `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
      opacity: i === steps ? 1 : Number(opacity.toFixed(3)),
    });
  }
  return frames;
}

interface PrismExplorerProps {
  prism: PrismResult;
}

export function PrismExplorer({ prism }: PrismExplorerProps) {
  const [selectedConditions, setSelectedConditions] = useState<
    Partial<Record<DimensionId, string>>
  >({});
  const [customSituations, setCustomSituations] = useState<
    Partial<Record<DimensionId, CustomSituationEntry>>
  >({});
  const [loadingCustomDims, setLoadingCustomDims] = useState<
    Partial<Record<DimensionId, boolean>>
  >({});
  const [hasInteracted, setHasInteracted] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [memoOpen, setMemoOpen] = useState(false);

  const hydratedRef = useRef(false);
  const cardNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const prevHeightsRef = useRef<Map<string, number>>(new Map());
  const prevStatusesRef = useRef<Map<string, CardFilterStatus>>(new Map());
  const prevOrderKeyRef = useRef<string>("");
  const animationsRef = useRef<Animation[]>([]);

  const handleCloseDetail = useCallback(() => setActiveCardId(null), []);
  const handleCloseMemo = useCallback(() => setMemoOpen(false), []);

  // 初次挂载：从 URL ?c= 参数还原预设处境勾选状态
  useEffect(() => {
    const initial = parseConditionsFromSearch(
      window.location.search,
      prism.dimensionOptions
    );
    if (Object.keys(initial).length > 0) {
      setSelectedConditions(initial);
    }
    hydratedRef.current = true;
  }, [prism.dimensionOptions]);

  // 状态变更：轻量同步已选预设处境到当前 URL 查询参数 ?c=
  useEffect(() => {
    if (!hydratedRef.current) return;
    const serialized = serializeConditions(selectedConditions);
    const url = new URL(window.location.href);
    if (serialized) {
      url.searchParams.set("c", serialized);
    } else {
      url.searchParams.delete("c");
    }
    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, "", nextRelative);
    }
  }, [selectedConditions]);

  const isInquiry = prism.questionType === "inquiry";

  const dimsWithNames = useMemo(
    () => getDimensionsList(prism.dimensionNames),
    [prism.dimensionNames]
  );

  // 统计各维度覆盖情况；优先尊重动态题型收敛后的核心维度列表，其次回退自动 6/8 维收敛
  const { coveredDimensionIds, activeDimensions } = useMemo(() => {
    const blindSet = new Set(prism.blindSpots);
    const coveredIds: DimensionId[] = [];
    const uncoveredIds: DimensionId[] = [];

    for (const dim of dimsWithNames) {
      const hasCard = prism.cards.some((card) =>
        card.tags.some((t) => t.dimension === dim.id)
      );
      if (hasCard && !blindSet.has(dim.id)) {
        coveredIds.push(dim.id);
      } else {
        uncoveredIds.push(dim.id);
      }
    }

    if (prism.relevantDimensions && prism.relevantDimensions.length > 0) {
      const relevantSet = new Set(prism.relevantDimensions);
      const filtered = dimsWithNames.filter((d) => relevantSet.has(d.id));
      if (filtered.length > 0) {
        return {
          coveredDimensionIds: coveredIds,
          activeDimensions: filtered,
        };
      }
    }

    if (uncoveredIds.length >= 3) {
      const keepSet = new Set<DimensionId>([
        ...prism.topDivergence,
        ...coveredIds,
      ]);
      for (const dim of dimsWithNames) {
        if (keepSet.size >= 6) break;
        keepSet.add(dim.id);
      }
      return {
        coveredDimensionIds: coveredIds,
        activeDimensions: dimsWithNames.filter((d) => keepSet.has(d.id)).slice(
          0,
          6
        ),
      };
    }

    return {
      coveredDimensionIds: coveredIds,
      activeDimensions: dimsWithNames,
    };
  }, [
    dimsWithNames,
    prism.blindSpots,
    prism.cards,
    prism.relevantDimensions,
    prism.topDivergence,
  ]);

  const selectedDimensions = useMemo(() => {
    const set = new Set<DimensionId>([
      ...(Object.keys(selectedConditions) as DimensionId[]),
      ...(Object.keys(customSituations) as DimensionId[]),
    ]);
    return DIMENSIONS_8.map((d) => d.id).filter((id) => set.has(id));
  }, [selectedConditions, customSituations]);
  const selectedCount = selectedDimensions.length;

  function handleToggleOption(dimension: DimensionId, value: string) {
    setHasInteracted(true);
    // 改点上方任意预设按钮时，自动清除该维度的自定义回答状态
    setCustomSituations((prev) => {
      if (!prev[dimension]) return prev;
      const next = { ...prev };
      delete next[dimension];
      return next;
    });
    setSelectedConditions((prev) => {
      const next = { ...prev };
      if (next[dimension] === value) {
        delete next[dimension];
      } else {
        next[dimension] = value;
      }
      return next;
    });
  }

  async function handleSubmitCustomInput(
    dimension: DimensionId,
    rawText: string
  ) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const meta = getDimensionMeta(dimension, prism.dimensionNames);
    setHasInteracted(true);
    // 绝不点亮上方任何预设选项按钮：填入自定义处境前先取消该维度原本选中的预设选项
    setSelectedConditions((prev) => {
      if (!prev[dimension]) return prev;
      const next = { ...prev };
      delete next[dimension];
      return next;
    });
    setLoadingCustomDims((prev) => ({ ...prev, [dimension]: true }));

    const cardInputs = prism.cards.map((c) => ({
      id: c.id,
      claim: c.claim,
      summary: c.summary,
      tags: c.tags,
    }));

    try {
      const response = await fetch("/api/analyze-situation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionTitle: prism.title,
          questionType: prism.questionType ?? "decision",
          dimensionId: dimension,
          dimensionName: meta?.name ?? dimension,
          userText: trimmed,
          cards: cardInputs,
        }),
      });
      const data = await response.json();
      if (
        response.ok &&
        typeof data?.summary === "string" &&
        Array.isArray(data?.judgments)
      ) {
        const cardJudgments: Record<string, CustomCardJudgment> = {};
        for (const item of data.judgments as CustomCardJudgment[]) {
          if (item?.cardId) {
            cardJudgments[item.cardId] = item;
          }
        }
        setCustomSituations((prev) => ({
          ...prev,
          [dimension]: {
            rawInput: trimmed,
            summary: data.summary,
            mode: data.mode === "llm" ? "llm" : "fallback",
            cardJudgments,
          },
        }));
        return;
      }
      throw new Error("Invalid analyze-situation response");
    } catch {
      // 网络断开或异常时在前端无缝降级为本地提炼与语义比对
      const local = buildLocalSituationFallback({
        dimensionId: dimension,
        dimensionName: meta?.name ?? dimension,
        userText: trimmed,
        questionType: prism.questionType ?? "decision",
        cards: cardInputs,
      });
      const cardJudgments: Record<string, CustomCardJudgment> = {};
      for (const item of local.judgments) {
        cardJudgments[item.cardId] = item;
      }
      setCustomSituations((prev) => ({
        ...prev,
        [dimension]: {
          rawInput: trimmed,
          summary: local.summary,
          mode: "fallback",
          cardJudgments,
        },
      }));
    } finally {
      setLoadingCustomDims((prev) => {
        const next = { ...prev };
        delete next[dimension];
        return next;
      });
    }
  }

  function handleClearCustomInput(dimension: DimensionId) {
    setHasInteracted(true);
    setCustomSituations((prev) => {
      if (!prev[dimension]) return prev;
      const next = { ...prev };
      delete next[dimension];
      return next;
    });
  }

  function handleReset() {
    setHasInteracted(true);
    setCustomSituations({});
    setLoadingCustomDims({});
    setSelectedConditions({});
  }

  function handleRandomIdentity() {
    setHasInteracted(true);
    setCustomSituations({});
    setLoadingCustomDims({});
    const activeIds = new Set(activeDimensions.map((d) => d.id));
    const availableDims = (Object.keys(prism.dimensionOptions) as DimensionId[]).filter(
      (dimId) =>
        activeIds.has(dimId) && (prism.dimensionOptions[dimId]?.length ?? 0) > 0
    );
    if (availableDims.length === 0) return;

    const prevKey = JSON.stringify(selectedConditions);

    for (let attempt = 0; attempt < 6; attempt++) {
      const shuffled = [...availableDims].sort(() => Math.random() - 0.5);
      const pickCount = Math.min(
        availableDims.length,
        Math.random() < 0.5 ? 2 : 3
      );
      const next: Partial<Record<DimensionId, string>> = {};
      for (let i = 0; i < pickCount; i++) {
        const dimId = shuffled[i];
        const options = prism.dimensionOptions[dimId];
        const chosen = options[Math.floor(Math.random() * options.length)];
        if (chosen) {
          next[dimId] = chosen.value;
        }
      }
      if (JSON.stringify(next) !== prevKey || attempt === 5) {
        setSelectedConditions(next);
        break;
      }
    }
  }

  const {
    orderedCards,
    matchedItems,
    neutralItems,
    conflictedItems,
    matchedCount,
    conflictedCount,
    neutralCount,
  } = useMemo(() => {
    if (selectedCount === 0) {
      const defaultItems: ClassifiedCard[] = prism.cards.map((card, idx) => ({
        card,
        originalIndex: idx,
        status: "default",
        matchedDetails: [],
        conflictDetails: [],
        boundaryDetails: [],
      }));
      return {
        orderedCards: defaultItems,
        matchedItems: [] as ClassifiedCard[],
        neutralItems: defaultItems,
        conflictedItems: [] as ClassifiedCard[],
        matchedCount: 0,
        conflictedCount: 0,
        neutralCount: 0,
      };
    }

    const classified = prism.cards.map((card, idx) =>
      classifyCard(
        card,
        idx,
        selectedConditions,
        prism.dimensionOptions,
        customSituations,
        prism.dimensionNames
      )
    );

    const matched = classified
      .filter((item) => item.status === "matched")
      .sort(
        (a, b) =>
          b.matchedDetails.length - a.matchedDetails.length ||
          a.originalIndex - b.originalIndex
      );
    const neutral = classified.filter((item) => item.status === "neutral");
    const conflicted = classified.filter((item) => item.status === "conflicted");

    return {
      orderedCards: [...matched, ...neutral, ...conflicted],
      matchedItems: matched,
      neutralItems: neutral,
      conflictedItems: conflicted,
      matchedCount: matched.length,
      conflictedCount: conflicted.length,
      neutralCount: neutral.length,
    };
  }, [
    prism.cards,
    prism.dimensionNames,
    prism.dimensionOptions,
    selectedConditions,
    selectedCount,
    customSituations,
  ]);

  // Step 2 卡片分流 FLIP 物理阻尼重排 + 高度平滑折叠 + 新晋契合卡柔光微闪
  useLayoutEffect(() => {
    const orderKey = orderedCards.map((item) => item.card.id).join("|");
    const statusChanged =
      prevStatusesRef.current.size > 0 &&
      orderedCards.some(
        (item) => prevStatusesRef.current.get(item.card.id) !== item.status
      );
    const orderChanged =
      prevOrderKeyRef.current !== "" && prevOrderKeyRef.current !== orderKey;

    const scrollY = typeof window !== "undefined" ? window.scrollY : 0;

    if ((orderChanged || statusChanged) && animationsRef.current.length > 0) {
      for (const item of orderedCards) {
        const node = cardNodesRef.current.get(item.card.id);
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        prevTopsRef.current.set(item.card.id, rect.top + scrollY);
        prevHeightsRef.current.set(item.card.id, rect.height);
      }
      for (const anim of animationsRef.current) {
        anim.cancel();
      }
      animationsRef.current = [];
    }

    const nextTops = new Map<string, number>();
    const nextHeights = new Map<string, number>();
    const nextStatuses = new Map<string, CardFilterStatus>();

    for (const item of orderedCards) {
      nextStatuses.set(item.card.id, item.status);
      const node = cardNodesRef.current.get(item.card.id);
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      nextTops.set(item.card.id, rect.top + scrollY);
      nextHeights.set(item.card.id, rect.height);
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ((orderChanged || statusChanged) && !reducedMotion) {
      for (const item of orderedCards) {
        const node = cardNodesRef.current.get(item.card.id);
        if (!node || typeof node.animate !== "function") continue;

        const oldTop = prevTopsRef.current.get(item.card.id);
        const newTop = nextTops.get(item.card.id);
        const deltaY =
          oldTop !== undefined && newTop !== undefined ? oldTop - newTop : 0;

        const oldHeight = prevHeightsRef.current.get(item.card.id);
        const newHeight = nextHeights.get(item.card.id);
        const deltaH =
          oldHeight !== undefined && newHeight !== undefined
            ? oldHeight - newHeight
            : 0;

        const prevStatus = prevStatusesRef.current.get(item.card.id);
        const itemStatusChanged =
          prevStatus !== undefined && prevStatus !== item.status;
        const moved = Math.abs(deltaY) >= 2;

        if (moved || itemStatusChanged) {
          const flipAnim = node.animate(
            buildDampedFlipFrames(deltaY, item.status, itemStatusChanged),
            {
              duration: 380,
              easing: "linear",
            }
          );
          animationsRef.current.push(flipAnim);
        }

        if (itemStatusChanged && Math.abs(deltaH) >= 8 && oldHeight && newHeight) {
          const heightAnim = node.animate(
            [
              { height: `${oldHeight.toFixed(1)}px`, overflow: "hidden" },
              { height: `${newHeight.toFixed(1)}px`, overflow: "hidden" },
            ],
            {
              duration: 360,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
          );
          animationsRef.current.push(heightAnim);
        }

        if (prevStatus !== "matched" && item.status === "matched") {
          const glowAnim = node.animate(
            [
              {
                boxShadow:
                  "0 0 0 0 rgba(16, 185, 129, 0), 0 4px 12px -4px rgba(16, 185, 129, 0)",
              },
              {
                boxShadow:
                  "0 0 0 4px rgba(16, 185, 129, 0.25), 0 12px 26px -8px rgba(16, 185, 129, 0.26)",
              },
              {
                boxShadow:
                  "0 0 0 0 rgba(16, 185, 129, 0), 0 4px 12px -4px rgba(16, 185, 129, 0)",
              },
            ],
            {
              duration: 680,
              delay: moved ? 190 : 0,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
          );
          animationsRef.current.push(glowAnim);
        }
      }
    }

    prevTopsRef.current = nextTops;
    prevHeightsRef.current = nextHeights;
    prevStatusesRef.current = nextStatuses;
    prevOrderKeyRef.current = orderKey;
  }, [orderedCards]);

  const activeItem = activeCardId
    ? orderedCards.find((item) => item.card.id === activeCardId) ?? null
    : null;

  return (
    <div className={`mt-6 space-y-6 ${selectedCount > 0 ? "pb-24" : ""}`}>
      {/* Step 1：先锚定你的现实处境 / 阅读意图 */}
      <DimensionSelector
        topDivergence={prism.topDivergence}
        dimensionOptions={prism.dimensionOptions}
        selectedConditions={selectedConditions}
        customSituations={customSituations}
        loadingCustomDims={loadingCustomDims}
        activeDimensions={activeDimensions}
        coveredDimensionIds={coveredDimensionIds}
        questionType={prism.questionType}
        onToggleOption={handleToggleOption}
        onSubmitCustomInput={handleSubmitCustomInput}
        onClearCustomInput={handleClearCustomInput}
        onRandomIdentity={handleRandomIdentity}
        onReset={handleReset}
      />

      {/* Step 2：按你的处境或阅读意图折射出的观点卡片 */}
      <section
        aria-label={isInquiry ? "Step 2：按阅读意图筛选出的观点摘要" : "Step 2：按你的处境折射出的观点卡片"}
        className="vp-enter-step-2 space-y-4"
      >
        <div className="rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-xs sm:px-6 sm:py-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
                Step 2
              </span>
              <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
                {isInquiry
                  ? "按你的阅读意图筛选出的观点摘要"
                  : "按你的处境折射出的观点卡片"}
              </h2>
            </div>
            <span className="text-xs text-[#6E6A63]">
              共 {prism.cards.length} 条精选回答摘要 · 不做是非裁决
            </span>
          </div>

          {selectedCount === 0 ? (
            <p className="mt-2.5 rounded-xl border border-[#EFECE4] bg-[#FAFAF7] px-3.5 py-2.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
              {isInquiry
                ? "👆 点选上方任意 1 个关注视角，卡片立刻按「命中关注点 / 另一视角参考 / 未直接涉及」重排"
                : "👆 点选上方任意 1 个处境，卡片立刻按「契合 / 冲突排雷 / 未表态」重排"}
            </p>
          ) : (
            <p
              role="status"
              className="mt-2.5 rounded-xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#1A1917] sm:text-sm"
            >
              已选 <strong className="text-[#0066FF]">{selectedCount}</strong> 项：
              <strong className="text-emerald-700">{matchedCount}</strong>{" "}
              {isInquiry ? "条命中关注置顶" : "条契合置顶"} ·{" "}
              <strong className="text-amber-800">{conflictedCount}</strong>{" "}
              {isInquiry ? "条侧重其他视角折叠" : "条冲突折叠排雷"} ·{" "}
              <strong className="text-[#57534E]">{neutralCount}</strong>{" "}
              {isInquiry ? "条补充或未直接涉及" : "条参考或未表态"}
            </p>
          )}
        </div>

        <div className="space-y-4">
          {orderedCards.map((item, idx) => (
            <div
              key={item.card.id}
              className={`rounded-2xl ${!hasInteracted ? "vp-card-stagger" : ""}`}
              style={
                !hasInteracted
                  ? ({ "--stagger-idx": idx } as CSSProperties)
                  : undefined
              }
              ref={(el) => {
                if (el) {
                  cardNodesRef.current.set(item.card.id, el);
                } else {
                  cardNodesRef.current.delete(item.card.id);
                }
              }}
            >
              <ViewpointCard
                card={item.card}
                status={item.status}
                matchedDetails={item.matchedDetails}
                conflictDetails={item.conflictDetails}
                boundaryDetails={item.boundaryDetails}
                dimensionNames={prism.dimensionNames}
                questionType={prism.questionType}
                onOpenDetail={setActiveCardId}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Step 3：最后一步全局复盘 */}
      <ConditionRadarChart
        cards={prism.cards}
        blindSpots={prism.blindSpots}
        selectedDimensions={selectedDimensions}
        selectedConditions={selectedConditions}
        customSituations={customSituations}
        activeDimensions={activeDimensions}
        dimensionNames={prism.dimensionNames}
        questionType={prism.questionType}
        questionTitle={prism.title}
      />

      {/* 底部悬浮备忘录入口条（至少锚定 1 项处境时出现） */}
      {selectedCount > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 px-4">
          <div className="pointer-events-auto mx-auto flex max-w-4xl flex-col items-start justify-between gap-2.5 rounded-2xl border border-[#1A1917]/15 bg-[#1A1917] px-4 py-3 text-white shadow-xl sm:flex-row sm:items-center sm:px-5">
            <p className="text-xs leading-relaxed sm:text-sm">
              {isInquiry ? "已锁定 " : "已锚定 "}
              <strong className="text-[#7CC4FF]">{selectedCount}</strong>{" "}
              {isInquiry ? "项关注点" : "项处境"} ·{" "}
              <strong className="text-emerald-300">{matchedCount}</strong>{" "}
              {isInquiry ? "条重点参考" : "条契合参考"} ·{" "}
              <strong className="text-amber-300">{conflictedCount}</strong>{" "}
              {isInquiry ? "条另一视角参考" : "条冲突排雷"}
            </p>
            <button
              type="button"
              onClick={() => setMemoOpen(true)}
              className="inline-flex w-full shrink-0 items-center justify-center gap-1 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E7AFF] sm:w-auto"
            >
              {isInquiry ? "生成我的阅读意图备忘录 →" : "生成我的处境备忘录 →"}
            </button>
          </div>
        </div>
      )}

      {/* 卡片详情抽屉 */}
      {activeItem && (
        <CardDetailDrawer
          card={activeItem.card}
          status={activeItem.status}
          matchedDetails={activeItem.matchedDetails}
          conflictDetails={activeItem.conflictDetails}
          boundaryDetails={activeItem.boundaryDetails}
          dimensionNames={prism.dimensionNames}
          questionType={prism.questionType}
          onClose={handleCloseDetail}
        />
      )}

      {/* 我的处境备忘录全屏整理视图 */}
      {memoOpen && (
        <PrismMemoModal
          prism={prism}
          selectedConditions={selectedConditions}
          customSituations={customSituations}
          matchedItems={matchedItems}
          neutralItems={neutralItems}
          conflictedItems={conflictedItems}
          onClose={handleCloseMemo}
        />
      )}
    </div>
  );
}
