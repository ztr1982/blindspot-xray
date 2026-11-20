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

function formatBlindSpotHint(item: PrismResult): string {
  const names = item.blindSpots.map(
    (dimId) => getDimensionMeta(dimId, item.dimensionNames).name
  );
  if (names.length === 0) {
    return "8 维前提均有覆盖";
  }
  const preview = names.slice(0, 2).join("、");
  if (names.length > 2) {
    return `未提及：${preview}等 ${names.length} 维`;
  }
  return `未提及：${preview}`;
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
      <div className="grid grid-cols-1 gap-4 md:min-h-[236px] md:grid-cols-3 md:items-start">
        {cases.map((item, idx) => {
          const divergenceMetas = item.topDivergence.map((id) =>
            getDimensionMeta(id, item.dimensionNames)
          );
          const accentColors = divergenceMetas
            .map((meta) => meta?.hex)
            .filter(Boolean);
          const topBarBg =
            accentColors.length >= 2
              ? `linear-gradient(90deg, ${accentColors.join(", ")})`
              : accentColors.length === 1
                ? `linear-gradient(90deg, ${accentColors[0]}, #0066FF)`
                : "linear-gradient(90deg, #0066FF, #10B981)";
          const blindSpotHint = formatBlindSpotHint(item);

          return (
            <Link
              key={item.questionId}
              href={`/prism/${item.questionId}`}
              onClick={(e) => handleCardClick(e, item)}
              style={{ "--card-idx": idx } as CSSProperties}
              className="vp-preset-card-in group relative flex flex-col overflow-hidden rounded-2xl border border-[#E6E4DC] bg-white px-5 py-4 shadow-xs transition-[border-color,box-shadow,background-color] duration-200 hover:border-[#0066FF]/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
            >
              {/* 悬停/聚焦时浮现的 2px 光谱发丝微光条 */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
                style={{ backgroundImage: topBarBg }}
              />

              {/* 层次 1：问题大标题 */}
              <h4 className="text-base font-bold leading-snug text-[#1A1917] transition-colors group-hover:text-[#0066FF] sm:text-[17px] md:min-h-[2.75rem]">
                {item.title}
              </h4>

              {/* 层次 2：默认极简暗号行（左侧 6px 彩色光谱圆点 + 右侧摘要计数） */}
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {divergenceMetas.slice(0, 3).map((meta) => (
                    <span
                      key={meta.id}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: meta.hex }}
                    />
                  ))}
                </div>
                <span className="text-xs text-[#8A867E] transition-colors group-hover:text-[#57534E]">
                  {item.cards.length} 条摘要 →
                </span>
              </div>

              {/* 展开层：仅在桌面 hover 或键盘 focus-within 时平滑展开（0fr → 1fr） */}
              <div className="vp-preset-expand">
                <div className="min-h-0 overflow-hidden">
                  <div className="mt-3.5 border-t border-[#F0EEE8] pt-3">
                    {/* ① 核心分歧维度彩色文字胶囊 */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {divergenceMetas.map((meta) => (
                        <span
                          key={meta.id}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                            aria-hidden="true"
                          />
                          {meta.name}
                        </span>
                      ))}
                    </div>

                    {/* ② 单行精简集体盲区提示 */}
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-amber-50/75 px-2.5 py-1.5 text-xs text-amber-900">
                      <span aria-hidden="true" className="shrink-0">
                        ⚠
                      </span>
                      <span className="truncate">{blindSpotHint}</span>
                    </div>

                    {/* ③ 行动提示 */}
                    <div className="mt-2.5 flex items-center justify-between text-xs font-semibold text-[#0066FF]">
                      <span>进入观点地图折射</span>
                      <span
                        aria-hidden="true"
                        className="transition-transform duration-200 group-hover:translate-x-0.5"
                      >
                        →
                      </span>
                    </div>
                  </div>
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
