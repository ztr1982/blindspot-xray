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
  DIMENSION_META,
  DIMENSIONS_8,
  DimensionId,
  DimensionOption,
  PrismCard,
  PrismResult,
} from "@/components/prism-constants";
import { PrismMemoModal } from "@/components/PrismMemoModal";
import {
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
}

function getOptionLabel(
  options: DimensionOption[] | undefined,
  value: string,
  fallback: string
): string {
  const found = options?.find((item) => item.value === value);
  return found ? found.label : fallback;
}

function classifyCard(
  card: PrismCard,
  originalIndex: number,
  selectedConditions: Partial<Record<DimensionId, string>>,
  dimensionOptions: Record<DimensionId, DimensionOption[]>,
  customLabels: Partial<Record<DimensionId, string>> = {}
): ClassifiedCard {
  const matchedDetails: MatchedDetail[] = [];
  const conflictDetails: ConflictDetail[] = [];

  for (const tag of card.tags) {
    const selectedValue = selectedConditions[tag.dimension];
    if (!selectedValue) continue;

    const meta = DIMENSION_META[tag.dimension];
    const options = dimensionOptions[tag.dimension];
    const customText = customLabels[tag.dimension];

    if (selectedValue === tag.value) {
      matchedDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        label: customText
          ? `${meta.name}·「${customText}」（契合：${tag.label}）`
          : `${meta.name}·${tag.label}`,
      });
    } else {
      conflictDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        userLabel:
          customText ?? getOptionLabel(options, selectedValue, selectedValue),
        cardLabel: getOptionLabel(options, tag.value, tag.label),
        reason: tag.reason,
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
  };
}

/**
 * 纯前端 0 延迟将用户自由输入的处境文本智能匹配到该维度最贴近的预设 option.value
 */
function matchCustomInputToOption(
  dimId: DimensionId,
  rawText: string,
  options: DimensionOption[] | undefined,
  cards: PrismCard[]
): string | null {
  if (!options || options.length === 0) return null;
  if (options.length === 1) return options[0].value;

  const clean = rawText.trim().toLowerCase();
  let bestValue = options[0].value;
  let bestScore = -1;

  for (const opt of options) {
    let score = 0;
    const corpusParts: string[] = [opt.label];
    for (const card of cards) {
      for (const tag of card.tags) {
        if (tag.dimension === dimId && tag.value === opt.value) {
          corpusParts.push(tag.label, tag.reason);
        }
      }
    }
    const corpus = corpusParts.join(" ").toLowerCase();

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (/[\s，。！？、,.!?]/.test(ch)) continue;
      if (corpus.includes(ch)) score += 1;
      if (i < clean.length - 1) {
        const bigram = clean.slice(i, i + 2);
        if (opt.label.toLowerCase().includes(bigram)) score += 4;
        else if (corpus.includes(bigram)) score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestValue = opt.value;
    }
  }

  return bestValue;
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
 * 生成物理阻尼（阻尼比 ζ ≈ 0.82）的 FLIP 位移 + 微缩放/透明度关键帧，
 * 消除「先瞬间变色再生硬平移」的割裂感。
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
    const opacity = Math.min(1, startOpacity + (1 - startOpacity) * Math.min(1, t * 1.6));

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
  const [customLabels, setCustomLabels] = useState<
    Partial<Record<DimensionId, string>>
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

  // 初次挂载：从 URL ?c= 参数还原处境勾选状态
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

  // 状态变更：轻量同步已选处境到当前 URL 查询参数 ?c=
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

  // 统计各维度覆盖情况；当未覆盖盲区 ≥ 3 项时自动从 8 维收敛为 6 维
  const { coveredDimensionIds, activeDimensions } = useMemo(() => {
    const blindSet = new Set(prism.blindSpots);
    const coveredIds: DimensionId[] = [];
    const uncoveredIds: DimensionId[] = [];

    for (const dim of DIMENSIONS_8) {
      const hasCard = prism.cards.some((card) =>
        card.tags.some((t) => t.dimension === dim.id)
      );
      if (hasCard && !blindSet.has(dim.id)) {
        coveredIds.push(dim.id);
      } else {
        uncoveredIds.push(dim.id);
      }
    }

    if (uncoveredIds.length >= 3) {
      const keepSet = new Set<DimensionId>([
        ...prism.topDivergence,
        ...coveredIds,
      ]);
      for (const dim of DIMENSIONS_8) {
        if (keepSet.size >= 6) break;
        keepSet.add(dim.id);
      }
      return {
        coveredDimensionIds: coveredIds,
        activeDimensions: DIMENSIONS_8.filter((d) => keepSet.has(d.id)).slice(
          0,
          6
        ),
      };
    }

    return {
      coveredDimensionIds: coveredIds,
      activeDimensions: DIMENSIONS_8,
    };
  }, [prism.blindSpots, prism.cards, prism.topDivergence]);

  const selectedDimensions = useMemo(
    () => Object.keys(selectedConditions) as DimensionId[],
    [selectedConditions]
  );
  const selectedCount = selectedDimensions.length;

  function handleToggleOption(dimension: DimensionId, value: string) {
    setHasInteracted(true);
    setCustomLabels((prev) => {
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

  function handleSubmitCustomInput(dimension: DimensionId, rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const matchedVal = matchCustomInputToOption(
      dimension,
      trimmed,
      prism.dimensionOptions[dimension],
      prism.cards
    );
    if (!matchedVal) return;

    setHasInteracted(true);
    setCustomLabels((prev) => ({
      ...prev,
      [dimension]: trimmed,
    }));
    setSelectedConditions((prev) => ({
      ...prev,
      [dimension]: matchedVal,
    }));
  }

  function handleReset() {
    setHasInteracted(true);
    setCustomLabels({});
    setSelectedConditions({});
  }

  function handleRandomIdentity() {
    setHasInteracted(true);
    setCustomLabels({});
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
        customLabels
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
    prism.dimensionOptions,
    selectedConditions,
    selectedCount,
    customLabels,
  ]);

  // Step 2 卡片分流 FLIP 物理阻尼重排 + 高度平滑折叠 + 新晋契合卡柔光微闪（纯原生 Web Animations API）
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

    // 若上一段动画仍在播放，先记录当前视觉位置再取消动画，保证快速连续点选不跳帧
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

        // 1) 物理减速阻尼 FLIP 重排 + 微缩放/透明度过渡（380ms）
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

        // 2) 冲突卡折叠 / 展开时的平滑高度阻尼过渡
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

        // 3) 新晋变为「契合置顶」的卡片：外框闪过一次柔和青绿光晕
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
      {/* Step 1：先锚定你的现实处境 */}
      <DimensionSelector
        topDivergence={prism.topDivergence}
        dimensionOptions={prism.dimensionOptions}
        selectedConditions={selectedConditions}
        customLabels={customLabels}
        activeDimensions={activeDimensions}
        coveredDimensionIds={coveredDimensionIds}
        onToggleOption={handleToggleOption}
        onSubmitCustomInput={handleSubmitCustomInput}
        onRandomIdentity={handleRandomIdentity}
        onReset={handleReset}
      />

      {/* Step 2：按你的处境折射出的观点卡片 */}
      <section
        aria-label="Step 2：按你的处境折射出的观点卡片"
        className="vp-enter-step-2 space-y-4"
      >
        <div className="rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-xs sm:px-6 sm:py-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
                Step 2
              </span>
              <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
                按你的处境折射出的观点卡片
              </h2>
            </div>
            <span className="text-xs text-[#6E6A63]">
              共 {prism.cards.length} 条精选回答摘要 · 不做是非裁决
            </span>
          </div>

          {selectedCount === 0 ? (
            <p className="mt-2.5 rounded-xl border border-[#EFECE4] bg-[#FAFAF7] px-3.5 py-2.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
              👆 点选上方任意 1 个处境，卡片立刻按「契合 / 冲突排雷 / 未表态」重排
            </p>
          ) : (
            <p
              role="status"
              className="mt-2.5 rounded-xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#1A1917] sm:text-sm"
            >
              已选 <strong className="text-[#0066FF]">{selectedCount}</strong> 项：
              <strong className="text-emerald-700">{matchedCount}</strong> 条契合置顶 ·{" "}
              <strong className="text-amber-800">{conflictedCount}</strong> 条冲突折叠排雷 ·{" "}
              <strong className="text-[#57534E]">{neutralCount}</strong> 条未在已选维度表态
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
                onOpenDetail={setActiveCardId}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Step 3：最后一步全局复盘（8/6 维玫瑰扇区罗盘 + 光谱能量条 + 集体盲区） */}
      <ConditionRadarChart
        cards={prism.cards}
        blindSpots={prism.blindSpots}
        selectedDimensions={selectedDimensions}
        selectedConditions={selectedConditions}
        activeDimensions={activeDimensions}
        questionTitle={prism.title}
      />

      {/* 底部悬浮备忘录入口条（至少选 1 项处境时出现） */}
      {selectedCount > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 px-4">
          <div className="pointer-events-auto mx-auto flex max-w-4xl flex-col items-start justify-between gap-2.5 rounded-2xl border border-[#1A1917]/15 bg-[#1A1917] px-4 py-3 text-white shadow-xl sm:flex-row sm:items-center sm:px-5">
            <p className="text-xs leading-relaxed sm:text-sm">
              已锚定 <strong className="text-[#7CC4FF]">{selectedCount}</strong> 项处境 ·{" "}
              <strong className="text-emerald-300">{matchedCount}</strong> 条契合参考 ·{" "}
              <strong className="text-amber-300">{conflictedCount}</strong> 条冲突排雷
            </p>
            <button
              type="button"
              onClick={() => setMemoOpen(true)}
              className="inline-flex w-full shrink-0 items-center justify-center gap-1 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E7AFF] sm:w-auto"
            >
              生成我的处境备忘录 →
            </button>
          </div>
        </div>
      )}

      {/* 卡片详情抽屉：状态随当前已选处境实时同步 */}
      {activeItem && (
        <CardDetailDrawer
          card={activeItem.card}
          status={activeItem.status}
          matchedDetails={activeItem.matchedDetails}
          conflictDetails={activeItem.conflictDetails}
          onClose={handleCloseDetail}
        />
      )}

      {/* 我的处境备忘录全屏整理视图 */}
      {memoOpen && (
        <PrismMemoModal
          prism={prism}
          selectedConditions={selectedConditions}
          matchedItems={matchedItems}
          neutralItems={neutralItems}
          conflictedItems={conflictedItems}
          onClose={handleCloseMemo}
        />
      )}
    </div>
  );
}
