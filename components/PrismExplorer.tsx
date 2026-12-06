"use client";

import {
  CSSProperties,
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ExplorationPanel } from "./xray/ExplorationPanel";
import { CardDetailDrawer } from "@/components/CardDetailDrawer";
import { DimensionSelector } from "@/components/DimensionSelector";
import { PrismConclusionCard } from "@/components/PrismConclusionCard";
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
  resolveActiveDimensionIds,
  splitDimensionStages,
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

type ChapterBlockId = 1 | 2 | 3;

interface PrismExplorerProps {
  prism: PrismResult;
  heroCard?: ReactNode;
}

export function PrismExplorer(props: PrismExplorerProps) {
  return props.prism.exploration ? <ExplorationPanel question={props.prism.title} exploration={props.prism.exploration} /> : <PrismExplorerContent {...props} />;
}

function PrismExplorerContent({ prism, heroCard }: PrismExplorerProps) {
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
  const [activeBlock, setActiveBlock] = useState<ChapterBlockId>(1);
  const [slideDirection, setSlideDirection] = useState<"down" | "up">("down");
  const [manualShowAllStep1, setManualShowAllStep1] = useState(false);

  const hydratedRef = useRef(false);
  const activeBlockRef = useRef<ChapterBlockId>(1);
  const prevActiveBlockForFlipRef = useRef<ChapterBlockId>(1);
  const wheelCooldownUntilRef = useRef<number>(0);
  const boundaryHitAtRef = useRef<{ top: number; bottom: number }>({
    top: 0,
    bottom: 0,
  });
  const wasAtTopRef = useRef<boolean>(true);
  const wasAtBottomRef = useRef<boolean>(false);
  const hasAutoAdvancedStep1Ref = useRef<boolean>(false);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const cardNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const prevHeightsRef = useRef<Map<string, number>>(new Map());
  const prevStatusesRef = useRef<Map<string, CardFilterStatus>>(new Map());
  const prevOrderKeyRef = useRef<string>("");
  const animationsRef = useRef<Animation[]>([]);

  const handleCloseDetail = useCallback(() => setActiveCardId(null), []);
  const handleCloseMemo = useCallback(() => setMemoOpen(false), []);

  useEffect(() => {
    activeBlockRef.current = activeBlock;
  }, [activeBlock]);

  const isInquiry = prism.questionType === "inquiry";

  const dimsWithNames = useMemo(
    () => getDimensionsList(prism.dimensionNames),
    [prism.dimensionNames]
  );

  // 统计各维度覆盖情况，并复用共享维度收敛规则以与过场折射保持一致
  const { coveredDimensionIds, activeDimensions } = useMemo(() => {
    const blindSet = new Set(prism.blindSpots);
    const coveredIds: DimensionId[] = [];

    for (const dim of dimsWithNames) {
      const hasCard = prism.cards.some((card) =>
        card.tags.some((t) => t.dimension === dim.id)
      );
      if (hasCard && !blindSet.has(dim.id)) {
        coveredIds.push(dim.id);
      }
    }

    const activeIds = resolveActiveDimensionIds(prism);
    const activeIdSet = new Set<DimensionId>(activeIds);

    return {
      coveredDimensionIds: coveredIds,
      activeDimensions: dimsWithNames.filter((d) => activeIdSet.has(d.id)),
    };
  }, [dimsWithNames, prism]);

  const { stage1Dims, stage2Dims } = useMemo(
    () =>
      splitDimensionStages(
        activeDimensions,
        prism.topDivergence,
        coveredDimensionIds
      ),
    [activeDimensions, prism.topDivergence, coveredDimensionIds]
  );

  // 初次挂载：从 URL ?c= 参数还原预设处境勾选状态
  useEffect(() => {
    const initial = parseConditionsFromSearch(
      window.location.search,
      prism.dimensionOptions
    );
    if (Object.keys(initial).length > 0) {
      setSelectedConditions(initial);
      const s1Done =
        stage1Dims.length > 0 && stage1Dims.every((d) => Boolean(initial[d.id]));
      const s2Done = stage2Dims.every((d) => Boolean(initial[d.id]));
      if (s1Done && s2Done) {
        hasAutoAdvancedStep1Ref.current = true;
      }
    }
    hydratedRef.current = true;
  }, [prism.dimensionOptions, stage1Dims, stage2Dims]);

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
    const dimOptions = (prism.dimensionOptions[dimension] ?? []).map(
      ({ value, label }) => ({ value, label })
    );
    const validOptionValues = new Set(dimOptions.map((o) => o.value));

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
          options: dimOptions,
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
        const closestOptionValues: string[] = [];
        if (Array.isArray(data?.closestOptionValues)) {
          for (const val of data.closestOptionValues) {
            if (
              typeof val === "string" &&
              validOptionValues.has(val) &&
              !closestOptionValues.includes(val)
            ) {
              closestOptionValues.push(val);
              if (closestOptionValues.length >= 2) break;
            }
          }
        }
        setCustomSituations((prev) => ({
          ...prev,
          [dimension]: {
            rawInput: trimmed,
            summary: data.summary,
            mode: data.mode === "llm" ? "llm" : "fallback",
            closestOptionValues,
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
        options: dimOptions,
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
          closestOptionValues: local.closestOptionValues,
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
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    hasAutoAdvancedStep1Ref.current = false;
    setManualShowAllStep1(false);
    setHasInteracted(true);
    setCustomSituations({});
    setLoadingCustomDims({});
    setSelectedConditions({});
  }

  function handleRandomIdentity() {
    setHasInteracted(true);
    setCustomSituations({});
    setLoadingCustomDims({});
    // 默认仅从阶段 1（核心分歧）与阶段 2（推荐回答）的维度池内随机抽选，避免撑开整排补充问题
    const { stage1Dims, stage2Dims } = splitDimensionStages(
      activeDimensions,
      prism.topDivergence,
      coveredDimensionIds
    );
    const poolIds = new Set([...stage1Dims, ...stage2Dims].map((d) => d.id));
    const availableDims = Array.from(poolIds).filter(
      (dimId) => (prism.dimensionOptions[dimId]?.length ?? 0) > 0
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

  // Step 2 卡片分流 FLIP 物理阻尼重排 + 高度平滑折叠 + 新晋契合卡柔光微闪（仅在 Step 2 分幕可见时测量）
  useLayoutEffect(() => {
    if (activeBlock !== 2) {
      prevActiveBlockForFlipRef.current = activeBlock;
      prevTopsRef.current.clear();
      prevHeightsRef.current.clear();
      return;
    }

    const justEnteredStep2 = prevActiveBlockForFlipRef.current !== 2;
    prevActiveBlockForFlipRef.current = 2;

    const orderKey = orderedCards.map((item) => item.card.id).join("|");
    const statusChanged =
      !justEnteredStep2 &&
      prevStatusesRef.current.size > 0 &&
      orderedCards.some(
        (item) => prevStatusesRef.current.get(item.card.id) !== item.status
      );
    const orderChanged =
      !justEnteredStep2 &&
      prevOrderKeyRef.current !== "" &&
      prevOrderKeyRef.current !== orderKey;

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

    if (justEnteredStep2 && !reducedMotion) {
      for (const item of orderedCards) {
        if (item.status !== "matched") continue;
        const node = cardNodesRef.current.get(item.card.id);
        if (!node || typeof node.animate !== "function") continue;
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
            delay: 120,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          }
        );
        animationsRef.current.push(glowAnim);
      }
    } else if ((orderChanged || statusChanged) && !reducedMotion) {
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
  }, [orderedCards, activeBlock]);

  const activeItem = activeCardId
    ? orderedCards.find((item) => item.card.id === activeCardId) ?? null
    : null;

  const {
    conclusionSelectedRows,
    conclusionBlindSpotNames,
    conclusionAskZhihuUrl,
  } = useMemo(() => {
    const selectedRows = dimsWithNames.flatMap((dim) => {
      const customEntry = customSituations[dim.id];
      if (customEntry) {
        return [{ dimId: dim.id, dimName: dim.name, label: customEntry.summary }];
      }
      const selectedVal = selectedConditions[dim.id];
      if (!selectedVal) return [];
      const opt = prism.dimensionOptions[dim.id]?.find((o) => o.value === selectedVal);
      return [{ dimId: dim.id, dimName: dim.name, label: opt?.label ?? selectedVal }];
    });
    const blindSpotNames = prism.blindSpots
      .map((dimId) => getDimensionMeta(dimId, prism.dimensionNames)?.name)
      .filter(Boolean);
    const askZhihuUrl = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(
      `${prism.title} ${blindSpotNames.join(" ")}`
    )}`;
    return {
      conclusionSelectedRows: selectedRows,
      conclusionBlindSpotNames: blindSpotNames,
      conclusionAskZhihuUrl: askZhihuUrl,
    };
  }, [
    customSituations,
    dimsWithNames,
    prism.blindSpots,
    prism.dimensionNames,
    prism.dimensionOptions,
    prism.title,
    selectedConditions,
  ]);

  // 切换到指定 Step 分幕区块（重置到视口顶部并启动滚轮防连跳冷却锁）
  const scrollToBlock = useCallback((step: ChapterBlockId) => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    const current = activeBlockRef.current;
    if (step === current) return;
    setSlideDirection(step > current ? "down" : "up");
    activeBlockRef.current = step;
    setActiveBlock(step);
    wheelCooldownUntilRef.current = Date.now() + 520;
    boundaryHitAtRef.current = { top: 0, bottom: 0 };
    wasAtTopRef.current = true;
    wasAtBottomRef.current = false;
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  // 判定「核心分歧（阶段 1）+ 推荐回答（阶段 2）」是否已全部作答
  const isStage1And2Complete = useMemo(() => {
    const hasAns = (dimId: DimensionId) =>
      Boolean(selectedConditions[dimId] || customSituations[dimId]);
    const s1Done =
      stage1Dims.length > 0 && stage1Dims.every((d) => hasAns(d.id));
    const s2Done = stage2Dims.every((d) => hasAns(d.id));
    return s1Done && s2Done;
  }, [selectedConditions, customSituations, stage1Dims, stage2Dims]);

  // 回答完「核心分歧 + 推荐回答」全部维度后，停顿 350ms 自动跳入 Step 2（仅首次完成触发，切回修改不重复强跳）
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (
      activeBlock !== 1 ||
      manualShowAllStep1 ||
      hasAutoAdvancedStep1Ref.current ||
      !isStage1And2Complete
    ) {
      return;
    }

    hasAutoAdvancedStep1Ref.current = true;
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      scrollToBlock(2);
    }, 350);

    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, [isStage1And2Complete, activeBlock, manualShowAllStep1, scrollToBlock]);

  // 独立分幕舞台：接管鼠标滚轮与 PageUp/PageDown 在 Step 1 ↔ 2 ↔ 3 之间整块换幕
  useEffect(() => {
    function handleScrollBounds() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const now = Date.now();
      const atTop = scrollTop <= 6;
      const atBottom = scrollTop >= maxScroll - 6;

      if (atTop && !wasAtTopRef.current) {
        boundaryHitAtRef.current.top = now;
      }
      if (atBottom && !wasAtBottomRef.current) {
        boundaryHitAtRef.current.bottom = now;
      }
      wasAtTopRef.current = atTop;
      wasAtBottomRef.current = atBottom;
    }

    function handleWheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      if (activeCardId !== null || memoOpen) return;

      const now = Date.now();
      if (now < wheelCooldownUntilRef.current) {
        e.preventDefault();
        return;
      }

      if (Math.abs(e.deltaY) < 14 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) {
        return;
      }

      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const fitsInViewport = maxScroll <= 10;
      const isAtTop = fitsInViewport || scrollTop <= 6;
      const isAtBottom = fitsInViewport || scrollTop >= maxScroll - 6;
      const current = activeBlockRef.current;

      if (e.deltaY > 0) {
        if (!isAtBottom) {
          if (scrollTop + e.deltaY >= maxScroll - 6 && !wasAtBottomRef.current) {
            wasAtBottomRef.current = true;
            boundaryHitAtRef.current.bottom = now;
          }
          return;
        }
        if (!fitsInViewport && now - boundaryHitAtRef.current.bottom < 180) {
          e.preventDefault();
          return;
        }
        if (current < 3) {
          e.preventDefault();
          scrollToBlock((current + 1) as ChapterBlockId);
        }
      } else if (e.deltaY < 0) {
        if (!isAtTop) {
          if (scrollTop + e.deltaY <= 6 && !wasAtTopRef.current) {
            wasAtTopRef.current = true;
            boundaryHitAtRef.current.top = now;
          }
          return;
        }
        if (!fitsInViewport && now - boundaryHitAtRef.current.top < 180) {
          e.preventDefault();
          return;
        }
        if (current > 1) {
          e.preventDefault();
          scrollToBlock((current - 1) as ChapterBlockId);
        }
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (activeCardId !== null || memoOpen) return;
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      const current = activeBlockRef.current;
      if (e.key === "PageDown" && current < 3) {
        e.preventDefault();
        scrollToBlock((current + 1) as ChapterBlockId);
      } else if (e.key === "PageUp" && current > 1) {
        e.preventDefault();
        scrollToBlock((current - 1) as ChapterBlockId);
      }
    }

    window.addEventListener("scroll", handleScrollBounds, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", handleScrollBounds);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeCardId, memoOpen, scrollToBlock]);

  const handleScrollToStep1 = useCallback(() => {
    scrollToBlock(1);
  }, [scrollToBlock]);

  const handleJumpToStep2 = useCallback(() => {
    hasAutoAdvancedStep1Ref.current = true;
    scrollToBlock(2);
  }, [scrollToBlock]);

  const handleOpenMemo = useCallback(() => {
    setMemoOpen(true);
  }, []);

  const chapterSteps: Array<{ step: ChapterBlockId; label: string }> = [
    { step: 1, label: isInquiry ? "意图" : "处境" },
    { step: 2, label: "观点" },
    { step: 3, label: "结论" },
  ];

  const stageAnimClass =
    slideDirection === "down" ? "vp-stage-enter-down" : "vp-stage-enter-up";

  return (
    <div className={`mt-6 ${selectedCount > 0 ? "pb-40 sm:pb-32" : "pb-12"}`}>
      {/* 保持 heroCard 挂载在页面顶部基准坐标：Step 1 正常显示；Step 2~3 收拢为 0 高锚点避免误触发吸顶栏覆盖顶栏 */}
      <div
        className={
          activeBlock === 1
            ? "mb-6"
            : "pointer-events-none h-0 overflow-hidden opacity-0"
        }
      >
        {heroCard}
      </div>

      {/* Step 2~3 分幕顶部紧凑问题与步进上下文条 */}
      {activeBlock > 1 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E4DC] bg-white px-4 py-2.5 shadow-2xs sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#EBF3FF] px-2 py-0.5 text-[11px] font-bold text-[#0066FF]">
              Step {activeBlock} / 3 ·{" "}
              {chapterSteps.find((s) => s.step === activeBlock)?.label}
            </span>
            <p className="truncate text-xs font-bold text-[#1A1917] sm:text-sm">
              {prism.title}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToBlock(1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2D8] bg-[#FAFAF7] px-2.5 py-1 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              <span>← {isInquiry ? "调整意图" : "调整处境"}</span>
            </button>
            <span className="hidden text-[11px] text-[#8A867E] sm:inline">
              滚轮上下可切换区块
            </span>
          </div>
        </div>
      )}

      {/* Block 1：Step 1 互动处境锚定 */}
      <section
        id="prism-block-1"
        data-block-id="1"
        data-active={activeBlock === 1 ? "true" : "false"}
        aria-label="第 1 章节：问题概览与处境锚定"
        className={`vp-chapter-block ${
          activeBlock === 1
            ? `${stageAnimClass} flex min-h-[calc(100vh-14rem)] flex-col justify-between gap-6`
            : "hidden"
        }`}
      >
        <div className="space-y-6">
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
            onManualShowAllChange={setManualShowAllStep1}
            onJumpToStep2={handleJumpToStep2}
          />
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => scrollToBlock(2)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD3] bg-white px-4 py-2 text-xs font-semibold text-[#57534E] shadow-2xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            <span>
              {isInquiry
                ? "已选好，进入 Step 2 看筛选摘要 ↓"
                : "已选好，进入 Step 2 看观点分流 ↓"}
            </span>
          </button>
          <span className="text-[11px] text-[#8A867E]">
            或向下滑动鼠标滚轮切换至下一区块
          </span>
        </div>
      </section>

      {/* Block 2：Step 2 处境回显 + 按你的处境折射出的观点卡片（每张卡自带单篇简化多维图与 AI 补充） */}
      <section
        id="prism-block-2"
        data-block-id="2"
        data-active={activeBlock === 2 ? "true" : "false"}
        aria-label={
          isInquiry
            ? "第 2 章节：按阅读意图筛选出的观点摘要"
            : "第 2 章节：按你的处境折射出的观点卡片"
        }
        className={`vp-chapter-block ${
          activeBlock === 2 ? `${stageAnimClass} space-y-4` : "hidden"
        }`}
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
              共 {prism.cards.length} 条精选回答摘要 · 每篇附 {activeDimensions.length} 维覆盖图
            </span>
          </div>

          {selectedCount === 0 ? (
            <p className="mt-2.5 rounded-xl border border-[#EFECE4] bg-[#FAFAF7] px-3.5 py-2.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
              {isInquiry
                ? "👆 先在 Step 1 点选任意 1 个关注视角，卡片立刻按「命中关注点 / 另一视角参考 / 未直接涉及」重排"
                : "👆 先在 Step 1 点选任意 1 个处境，卡片立刻按「契合 / 冲突排雷 / 未表态」重排"}
            </p>
          ) : (
            <div className="mt-2.5 space-y-2.5">
              <p
                role="status"
                className="rounded-xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 px-3.5 py-2 text-xs leading-relaxed text-[#1A1917] sm:text-sm"
              >
                已选 <strong className="text-[#0066FF]">{selectedCount}</strong> 项：
                <strong className="text-emerald-700">{matchedCount}</strong>{" "}
                {isInquiry ? "条命中关注置顶" : "条契合置顶"} ·{" "}
                <strong className="text-amber-800">{conflictedCount}</strong>{" "}
                {isInquiry ? "条侧重其他视角折叠" : "条冲突折叠排雷"} ·{" "}
                <strong className="text-[#57534E]">{neutralCount}</strong>{" "}
                {isInquiry ? "条补充或未直接涉及" : "条参考或未表态"}
              </p>

              {/* Step 1 用户所反馈的处境简洁回显 */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#EFECE4] bg-[#FAFAF7] px-3 py-2">
                <span className="mr-0.5 text-[11px] font-semibold text-[#6E6A63]">
                  {isInquiry ? "你的关注焦点：" : "你的现实处境："}
                </span>
                {conclusionSelectedRows.map((row) => {
                  const meta = getDimensionMeta(
                    row.dimId as DimensionId,
                    prism.dimensionNames
                  );
                  return (
                    <span
                      key={row.dimId}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E4DC] bg-white px-2.5 py-0.5 text-[11px] text-[#1A1917]"
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#57534E]">
                        {row.dimName}：
                      </span>
                      <span className="font-semibold">{row.label}</span>
                    </span>
                  );
                })}
                <button
                  type="button"
                  onClick={() => scrollToBlock(1)}
                  className="ml-auto inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#0066FF] hover:bg-[#EBF3FF]"
                >
                  修改 ↑
                </button>
              </div>
            </div>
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
                questionTitle={prism.title}
                status={item.status}
                matchedDetails={item.matchedDetails}
                conflictDetails={item.conflictDetails}
                boundaryDetails={item.boundaryDetails}
                activeDimensions={activeDimensions}
                selectedRows={conclusionSelectedRows}
                dimensionNames={prism.dimensionNames}
                questionType={prism.questionType}
                onOpenDetail={setActiveCardId}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => scrollToBlock(1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD3] bg-white px-4 py-2 text-xs font-semibold text-[#57534E] shadow-2xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            <span>↑ 回到 Step 1 {isInquiry ? "调整意图" : "调整处境"}</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToBlock(3)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/35 bg-[#EBF3FF]/70 px-4 py-2 text-xs font-semibold text-[#0066FF] shadow-2xs transition-colors hover:bg-[#0066FF] hover:text-white"
          >
            <span>
              {isInquiry
                ? "进入 Step 3 查看阅读参考结论 ↓"
                : "进入 Step 3 查看收官决策结论 ↓"}
            </span>
          </button>
        </div>
      </section>

      {/* Block 3：Step 3 收官决策参考结论（含全局集体盲区与按需 AI 小结） */}
      <section
        id="prism-block-3"
        data-block-id="3"
        data-active={activeBlock === 3 ? "true" : "false"}
        aria-label="第 3 章节：收官决策参考结论"
        className={`vp-chapter-block ${
          activeBlock === 3 ? `${stageAnimClass} space-y-4` : "hidden"
        }`}
      >
        <PrismConclusionCard
          prism={prism}
          selectedRows={conclusionSelectedRows}
          matchedItems={matchedItems}
          conflictedItems={conflictedItems}
          neutralCount={neutralItems.length}
          blindSpotNames={conclusionBlindSpotNames}
          askZhihuUrl={conclusionAskZhihuUrl}
          onScrollToStep1={handleScrollToStep1}
          onOpenMemo={handleOpenMemo}
        />

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => scrollToBlock(2)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD3] bg-white px-4 py-2 text-xs font-semibold text-[#57534E] shadow-2xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            <span>↑ 回到 Step 2 查看观点卡片</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToBlock(1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/35 bg-[#EBF3FF]/70 px-4 py-2 text-xs font-semibold text-[#0066FF] shadow-2xs transition-colors hover:bg-[#0066FF] hover:text-white"
          >
            <span>
              {isInquiry ? "回到 Step 1 调整意图 ↑" : "回到 Step 1 调整处境 ↑"}
            </span>
          </button>
        </div>
      </section>

      {/* 右侧固定 1–3 章节步进指示胶囊条 */}
      <nav
        aria-label="章节步进导航"
        className="vp-chapter-nav fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-1.5 rounded-2xl border border-[#E6E4DC] bg-white/90 p-1.5 shadow-sm backdrop-blur-md md:flex 2xl:right-6"
      >
        {chapterSteps.map(({ step, label }) => {
          const isActive = activeBlock === step;
          return (
            <button
              key={step}
              type="button"
              onClick={() => scrollToBlock(step)}
              aria-current={isActive ? "step" : undefined}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                isActive
                  ? "bg-[#0066FF] text-white shadow-2xs"
                  : "bg-[#FAFAF7] text-[#57534E] hover:bg-[#EBF3FF] hover:text-[#0066FF]"
              }`}
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                  isActive ? "bg-white text-[#0066FF]" : "bg-[#E6E4DC] text-[#57534E]"
                }`}
              >
                {step}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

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
