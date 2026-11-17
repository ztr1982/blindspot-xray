"use client";

import { useCallback, useMemo, useState } from "react";
import { CardDetailDrawer } from "@/components/CardDetailDrawer";
import { ConditionRadarChart } from "@/components/ConditionRadarChart";
import { DimensionSelector } from "@/components/DimensionSelector";
import {
  DIMENSION_META,
  DimensionId,
  DimensionOption,
  PrismCard,
  PrismResult,
} from "@/components/prism-constants";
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

interface PrismExplorerProps {
  prism: PrismResult;
}

export function PrismExplorer({ prism }: PrismExplorerProps) {
  const [selectedConditions, setSelectedConditions] = useState<
    Partial<Record<DimensionId, string>>
  >({});
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const handleCloseDetail = useCallback(() => setActiveCardId(null), []);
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

  const { orderedCards, matchedCount, conflictedCount, neutralCount } = useMemo(() => {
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
      matchedCount: matched.length,
      conflictedCount: conflicted.length,
      neutralCount: neutral.length,
    };
  }, [prism.cards, prism.dimensionOptions, selectedConditions, selectedCount]);

  const activeItem = activeCardId
    ? orderedCards.find((item) => item.card.id === activeCardId) ?? null
    : null;

  return (
    <div className="mt-6 space-y-6">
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
<<<<<<< HEAD
              基于你已选的 <strong className="text-[#0066FF]">{selectedCount}</strong> 项处境：找到{" "}
              <strong className="text-emerald-700">{matchedCount}</strong> 条契合建议（已置顶） · 排雷{" "}
              <strong className="text-amber-800">{conflictedCount}</strong> 条前提冲突的回答（已折叠沉底） ·{" "}
              <strong className="text-[#57534E]">{neutralCount}</strong> 条未在此维度表态
=======
              已选 <strong className="text-[#0066FF]">{selectedCount}</strong> 项：
              <strong className="text-emerald-700">{matchedCount}</strong> 条契合置顶 ·{" "}
              <strong className="text-amber-800">{conflictedCount}</strong> 条冲突折叠排雷 ·{" "}
              <strong className="text-[#57534E]">{neutralCount}</strong> 条未在已选维度表态
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
            </p>
          )}
        </div>

        <div className="space-y-4">
          {orderedCards.map((item) => (
            <ViewpointCard
              key={item.card.id}
              card={item.card}
              status={item.status}
              matchedDetails={item.matchedDetails}
              conflictDetails={item.conflictDetails}
              onOpenDetail={setActiveCardId}
            />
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
    </div>
  );
}
