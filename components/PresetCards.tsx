"use client";

import { MouseEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DIMENSION_META, PrismResult } from "@/components/prism-constants";
import { PrismRefractionOverlay } from "@/components/PrismRefractionOverlay";

interface PresetCardsProps {
  cases: PrismResult[];
  realCaseId: string;
}

export function PresetCards({ cases, realCaseId }: PresetCardsProps) {
  const router = useRouter();
  const [pendingItem, setPendingItem] = useState<PrismResult | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const timersRef = useRef<number[]>([]);

  function clearTimers() {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    return () => clearTimers();
  }, []);

  function navigateNow(questionId: string) {
    clearTimers();
    router.push(`/prism/${encodeURIComponent(questionId)}`);
  }

  function handleCardClick(e: MouseEvent<HTMLAnchorElement>, item: PrismResult) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    clearTimers();
    setPendingItem(item);
    setStepIndex(0);

    timersRef.current = [
      window.setTimeout(() => setStepIndex(1), 850),
      window.setTimeout(() => setStepIndex(2), 1750),
      window.setTimeout(() => navigateNow(item.questionId), 2600),
    ];
  }

  return (
    <>
      <div className="grid gap-5 md:grid-cols-3">
        {cases.map((item) => (
          <Link
            key={item.questionId}
            href={`/prism/${item.questionId}`}
            onClick={(e) => handleCardClick(e, item)}
            className="group flex flex-col justify-between rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0066FF]/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
          >
            <div>
              {/* 顶部元信息条 */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-md bg-[#F4F3EE] px-2 py-0.5 font-medium text-[#57534E]">
                  {item.cards.length} 条回答摘要
                </span>
                <span className="text-[#6E6A63]">
                  {item.questionId === realCaseId ? "知乎真题 · 离线样本" : "模拟案例"}
                </span>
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
                    const meta = DIMENSION_META[dimId];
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
                    .map((dimId) => DIMENSION_META[dimId].name)
                    .join("、")}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs font-medium text-[#0066FF]">
                <span>进入观点地图（{item.cards.length} 组精选摘要）</span>
                <span
                  className="transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                >
                  →
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <PrismRefractionOverlay
        open={Boolean(pendingItem)}
        questionLabel={pendingItem?.title ?? ""}
        stepIndex={stepIndex}
        skipLabel="跳过直接进入 →"
        onSkip={() => {
          if (pendingItem) navigateNow(pendingItem.questionId);
        }}
      />
    </>
  );
}
