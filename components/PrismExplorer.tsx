"use client";

import {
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
  dimensionOptions: Record<DimensionId, DimensionOption[]>
): ClassifiedCard {
  const matchedDetails: MatchedDetail[] = [];
  const conflictDetails: ConflictDetail[] = [];

  for (const tag of card.tags) {
    const selectedValue = selectedConditions[tag.dimension];
    if (!selectedValue) continue;

    const meta = DIMENSION_META[tag.dimension];
    const options = dimensionOptions[tag.dimension];

    if (selectedValue === tag.value) {
      matchedDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        label: `${meta.name}·${tag.label}`,
      });
    } else {
      conflictDetails.push({
        dimensionName: meta.name,
        hex: meta.hex,
        userLabel: getOptionLabel(options, selectedValue, selectedValue),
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

interface PrismExplorerProps {
  prism: PrismResult;
}

export function PrismExplorer({ prism }: PrismExplorerProps) {
  const [selectedConditions, setSelectedConditions] = useState<
    Partial<Record<DimensionId, string>>
  >({});
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [memoOpen, setMemoOpen] = useState(false);

  const hydratedRef = useRef(false);
  const cardNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const prevOrderKeyRef = useRef<string>("");
  const animationsRef = useRef<Map<string, Animation>>(new Map());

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

  const selectedDimensions = useMemo(
    () => Object.keys(selectedConditions) as DimensionId[],
    [selectedConditions]
  );
  const selectedCount = selectedDimensions.length;

  function handleToggleOption(dimension: DimensionId, value: string) {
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

  function handleReset() {
    setSelectedConditions({});
  }

  function handleRandomIdentity() {
    const availableDims = (Object.keys(prism.dimensionOptions) as DimensionId[]).filter(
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
      classifyCard(card, idx, selectedConditions, prism.dimensionOptions)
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
  }, [prism.cards, prism.dimensionOptions, selectedConditions, selectedCount]);

  // Step 2 卡片分流 FLIP 轻动效（纯原生 Web Animations API，无依赖）
  useLayoutEffect(() => {
    const orderKey = orderedCards.map((item) => item.card.id).join("|");
    const orderChanged =
      prevOrderKeyRef.current !== "" && prevOrderKeyRef.current !== orderKey;

    if (orderChanged) {
      animationsRef.current.forEach((anim) => anim.cancel());
      animationsRef.current.clear();
    }

    const nextTops = new Map<string, number>();
    const scrollY = typeof window !== "undefined" ? window.scrollY : 0;

    for (const item of orderedCards) {
      const node = cardNodesRef.current.get(item.card.id);
      if (!node) continue;
      nextTops.set(item.card.id, node.getBoundingClientRect().top + scrollY);
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (orderChanged && !reducedMotion) {
      for (const item of orderedCards) {
        const node = cardNodesRef.current.get(item.card.id);
        const oldTop = prevTopsRef.current.get(item.card.id);
        const newTop = nextTops.get(item.card.id);
        if (!node || oldTop === undefined || newTop === undefined) continue;

        const deltaY = oldTop - newTop;
        if (Math.abs(deltaY) < 2) continue;

        if (typeof node.animate === "function") {
          const anim = node.animate(
            [
              { transform: `translateY(${deltaY}px)` },
              { transform: "translateY(0)" },
            ],
            {
              duration: 320,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
          );
          animationsRef.current.set(item.card.id, anim);
          anim.onfinish = () => {
            animationsRef.current.delete(item.card.id);
          };
        }
      }
    }

    prevTopsRef.current = nextTops;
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
        onToggleOption={handleToggleOption}
        onRandomIdentity={handleRandomIdentity}
        onReset={handleReset}
      />

      {/* Step 2：按你的处境折射出的观点卡片 */}
      <section aria-label="Step 2：按你的处境折射出的观点卡片" className="space-y-4">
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
          {orderedCards.map((item) => (
            <div
              key={item.card.id}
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

      {/* Step 3：最后一步全局复盘（8 维条件覆盖雷达图 + 集体盲区） */}
      <ConditionRadarChart
        cards={prism.cards}
        blindSpots={prism.blindSpots}
        selectedDimensions={selectedDimensions}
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
