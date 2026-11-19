"use client";

import {
  CSSProperties,
  MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getDimensionMeta,
  PrismResult,
  resolveActiveDimensionIds,
} from "@/components/prism-constants";
import { PrismRefractionOverlay } from "@/components/PrismRefractionOverlay";

const MIN_CHARGE_MS = 320;
const HOLD_AFTER_REVEAL_MS = 550;

interface PresetCardsProps {
  cases: PrismResult[];
}

export function PresetCards({ cases }: PresetCardsProps) {
  const router = useRouter();
  const [pendingItem, setPendingItem] = useState<PrismResult | null>(null);
  const [dimensionsReady, setDimensionsReady] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const chargeTimerRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const pendingItemRef = useRef<PrismResult | null>(null);
  const navigatedRef = useRef<boolean>(false);

  const clearTimers = useCallback(() => {
    if (chargeTimerRef.current !== null) {
      window.clearTimeout(chargeTimerRef.current);
      chargeTimerRef.current = null;
    }
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const navigateNow = useCallback(
    (questionId: string) => {
      clearTimers();
      navigatedRef.current = true;
      router.push(`/prism/${encodeURIComponent(questionId)}`);
    },
    [clearTimers, router]
  );

  function handleCardClick(e: MouseEvent<HTMLAnchorElement>, item: PrismResult) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    clearTimers();
    navigatedRef.current = false;
    pendingItemRef.current = item;
    setPendingItem(item);
    setDimensionsReady(false);
    setStepIndex(0);

    chargeTimerRef.current = window.setTimeout(() => {
      setStepIndex(1);
      setDimensionsReady(true);
    }, MIN_CHARGE_MS);
  }

  const handleRevealComplete = useCallback(() => {
    const current = pendingItemRef.current;
    if (!current || navigatedRef.current) return;
    navigatedRef.current = true;
    const targetId = current.questionId;
    setStepIndex(2);
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
    }
    navTimerRef.current = window.setTimeout(() => {
      router.push(`/prism/${encodeURIComponent(targetId)}`);
    }, HOLD_AFTER_REVEAL_MS);
  }, [router]);

  const activeDimensions = useMemo(
    () => (pendingItem ? resolveActiveDimensionIds(pendingItem) : undefined),
    [pendingItem]
  );

  return (
    <>
      <div className="grid gap-5 md:grid-cols-3">
        {cases.map((item, idx) => {
          const accentColors = item.topDivergence
            .map((id) => getDimensionMeta(id, item.dimensionNames)?.hex)
            .filter(Boolean);
          const topBarBg =
            accentColors.length >= 2
              ? `linear-gradient(90deg, ${accentColors.join(", ")})`
              : accentColors.length === 1
                ? `linear-gradient(90deg, ${accentColors[0]}, #0066FF)`
                : "linear-gradient(90deg, #0066FF, #10B981)";

          return (
            <Link
              key={item.questionId}
              href={`/prism/${item.questionId}`}
              onClick={(e) => handleCardClick(e, item)}
              style={{ "--card-idx": idx } as CSSProperties}
              className="vp-preset-card-in group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DFDDD3] bg-white p-5 pt-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#0066FF]/60 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
            >
              {/* 顶部核心分歧光谱装饰条 */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5 opacity-90 transition-opacity group-hover:opacity-100"
                style={{ backgroundImage: topBarBg }}
              />

              <div>
                {/* 顶部元信息条 */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-[#EBF3FF] px-2 py-0.5 font-bold text-[#0066FF]">
                      真题 0{idx + 1}
                    </span>
                    <span className="rounded-md bg-[#F4F3EE] px-2 py-0.5 font-medium text-[#57534E]">
                      {item.cards.length} 条回答摘要
                    </span>
                  </div>
                  <span className="text-[#6E6A63]">离线样本</span>
                </div>

                {/* 问题标题 */}
                <h4 className="mt-3.5 text-lg font-bold leading-snug text-[#1A1917] transition-colors group-hover:text-[#0066FF]">
                  {item.title}
                </h4>

                {/* 核心分歧维度 */}
                <div className="mt-4">
                  <p className="text-xs font-medium text-[#6E6A63]">核心分歧维度：</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.topDivergence.map((dimId) => {
                      const meta = getDimensionMeta(dimId, item.dimensionNames);
                      return (
                        <span
                          key={dimId}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                            aria-hidden="true"
                          />
                          {meta.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 盲区预告与跳转提示 */}
              <div className="mt-5 border-t border-[#F0EEE8] pt-3.5">
                <div className="flex items-start gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-xs text-amber-900">
                  <span aria-hidden="true">⚠</span>
                  <span>
                    集体盲区：
                    {item.blindSpots
                      .map((dimId) => getDimensionMeta(dimId, item.dimensionNames).name)
                      .join("、")}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F4F8FF] px-3 py-2 text-xs font-semibold text-[#0066FF] transition-colors group-hover:bg-[#0066FF] group-hover:text-white">
                  <span>进入观点地图（{item.cards.length} 组精选摘要）</span>
                  <span
                    className="transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  >
                    →
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <PrismRefractionOverlay
        open={Boolean(pendingItem)}
        questionLabel={pendingItem?.title ?? ""}
        stepIndex={stepIndex}
        dimensionNames={pendingItem?.dimensionNames}
        relevantDimensions={activeDimensions}
        dimensionsReady={dimensionsReady}
        answerCount={pendingItem?.cards.length ?? null}
        onRevealComplete={handleRevealComplete}
        skipLabel="跳过直接进入 →"
        onSkip={() => {
          if (pendingItem) navigateNow(pendingItem.questionId);
        }}
      />
    </>
  );
}
