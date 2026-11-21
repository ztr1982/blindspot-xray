"use client";

import React, { useEffect, useState } from "react";
import type {
  ConditionSelectionMap,
  SliderLevel,
  XRayHookCard,
  XRaySlider,
} from "./xray-types";
import { getSliderKind } from "./xray-engine";

interface XRayHookOverlayProps {
  title: string;
  hooks: XRayHookCard[];
  sliders?: XRaySlider[];
  onSkip: () => void;
  onEnterWithConditions: (overrides: ConditionSelectionMap, focusNodeId: string) => void;
}

export function XRayHookOverlay({
  title,
  hooks,
  sliders,
  onSkip,
  onEnterWithConditions,
}: XRayHookOverlayProps) {
  const [selectedHookId, setSelectedHookId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [checkedBetIds, setCheckedBetIds] = useState<string[]>([]);

  const selectedHook = hooks.find((h) => h.id === selectedHookId) ?? null;
  const checkedBets = selectedHook
    ? selectedHook.hiddenBets.filter((bet) => checkedBetIds.includes(bet.id))
    : [];
  const hasFracture = checkedBets.length > 0;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onSkip();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSkip]);

  function handleSelectCard(hookId: string) {
    setSelectedHookId(hookId);
    setCheckedBetIds([]);
    setScanning(true);
    window.setTimeout(() => setScanning(false), 520);
  }

  function toggleBet(betId: string) {
    setCheckedBetIds((prev) =>
      prev.includes(betId) ? prev.filter((id) => id !== betId) : [...prev, betId],
    );
  }

  function handleCommitToSandbox() {
    if (!selectedHook) {
      onSkip();
      return;
    }
    const overrides: ConditionSelectionMap = {};
    for (let i = 0; i < checkedBets.length; i++) {
      const bet = checkedBets[i];
      const slider = sliders?.find((s) => s.id === bet.sliderId);
      const isChoice = slider ? getSliderKind(slider) === "choice" : false;
      const existing = overrides[bet.sliderId];

      if (isChoice) {
        const arr = Array.isArray(existing) ? existing : [];
        if (arr.indexOf(bet.triggerLevel) === -1) {
          overrides[bet.sliderId] = [...arr, bet.triggerLevel];
        }
      } else {
        overrides[bet.sliderId] =
          typeof existing === "number"
            ? (Math.min(existing, bet.triggerLevel) as SliderLevel)
            : bet.triggerLevel;
      }
    }
    onEnterWithConditions(overrides, selectedHook.nodeId);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xray-hook-heading"
      className="xray-overlay-backdrop fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141311]/72 px-4 py-6 backdrop-blur-md sm:items-center sm:py-10"
    >
      <div className="xray-hook-panel relative w-full max-w-4xl overflow-hidden rounded-3xl border border-[#E4E2D8] bg-[#FAFAF7] shadow-2xl">
        {/* 顶部：只留题目名 + 右上角跳过按钮 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E6DF] bg-white/80 px-5 py-3.5 sm:px-7">
          <span className="text-sm font-bold text-[#1A1917]">{title}</span>

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/35 bg-[#EBF3FF]/70 px-3.5 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#0066FF] hover:text-white"
          >
            <span>跳过，直接看全部 →</span>
            <kbd className="hidden rounded bg-black/5 px-1.5 py-0.5 font-mono text-[10px] opacity-75 sm:inline">
              Esc
            </kbd>
          </button>
        </div>

        {/* 主体内容 */}
        <div className="p-5 sm:p-8">
          {!selectedHook ? (
            /* 阶段 A：盲选 3 条建议 */
            <div>
              <div className="mb-6 text-center">
                <h2
                  id="xray-hook-heading"
                  className="text-xl font-bold tracking-tight text-[#1A1917] sm:text-2xl"
                >
                  不看赞数，直觉上你最想听哪条建议？
                </h2>
                <p className="mt-1.5 text-xs text-[#6E6A63] sm:text-sm">
                  点一条你觉得有道理的，看看它背后藏着哪些没明说的条件
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {hooks.map((hook) => (
                  <button
                    key={hook.id}
                    type="button"
                    onClick={() => handleSelectCard(hook.id)}
                    className="group relative flex flex-col justify-between rounded-2xl border border-[#E4E2D8] bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0066FF]/60 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#0066FF]/40"
                  >
                    <p className="text-[15px] font-semibold leading-relaxed text-[#1A1917]">
                      {hook.baitQuote}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-[#EFECE4] pt-3 text-xs font-semibold text-[#0066FF]">
                      <span>看看隐藏条件</span>
                      <span className="transition-transform group-hover:translate-x-1">→</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* 阶段 B & C：揭开 3 个隐藏条件 → 勾出做不到的，直接给结果 */
            <div className={scanning ? "xray-scan-flash" : ""}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHookId(null);
                    setCheckedBetIds([]);
                  }}
                  className="text-xs font-medium text-[#6E6A63] underline-offset-4 hover:text-[#1A1917] hover:underline"
                >
                  ← 换一条建议看看
                </button>
                <span className="rounded-full bg-sky-500/10 px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  {selectedHook.revealBadge}
                </span>
              </div>

              {/* 被选建议卡片 */}
              <div
                className={`relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
                  hasFracture
                    ? "xray-fracture-card border-rose-400/80 bg-rose-50/75"
                    : "border-sky-300/70 bg-white"
                }`}
              >
                {hasFracture && (
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-2 h-16 w-28 text-rose-500/30"
                    viewBox="0 0 120 64"
                    fill="none"
                  >
                    <path
                      d="M12 6 L44 26 L36 38 L78 52 L110 18"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M44 26 L68 12 M36 38 L22 58"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      hasFracture
                        ? "bg-rose-600 text-white"
                        : "bg-[#F2F0EA] text-[#57534E]"
                    }`}
                  >
                    {hasFracture ? "这条高赞不太适合你" : "你刚才选的建议"}
                  </span>
                </div>

                <p
                  className={`mt-2.5 text-base font-bold leading-relaxed transition-all ${
                    hasFracture
                      ? "text-rose-900/75 line-through decoration-rose-500/70 decoration-2"
                      : "text-[#1A1917]"
                  }`}
                >
                  {selectedHook.baitQuote}
                </p>

                {hasFracture && (
                  <div className="mt-3 space-y-1.5 rounded-xl border border-rose-200 bg-white/85 px-3.5 py-2.5 text-xs text-rose-800">
                    {checkedBets.map((bet) => (
                      <p key={bet.id} className="leading-relaxed">
                        <span className="mr-1.5 font-bold text-rose-600">✕ 原因：</span>
                        {bet.collapseReason}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* 3 个隐藏条件勾选区 */}
              <div className="mt-5">
                <h3
                  id="xray-hook-heading"
                  className="text-sm font-bold text-[#1A1917]"
                >
                  等等！这条高赞藏着 3 个隐藏条件，勾出你做不到的：
                </h3>

                <div className="mt-3 space-y-2.5">
                  {selectedHook.hiddenBets.map((bet) => {
                    const checked = checkedBetIds.includes(bet.id);
                    return (
                      <label
                        key={bet.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-all ${
                          checked
                            ? "border-rose-400 bg-rose-50/70 text-rose-950 shadow-sm"
                            : "border-[#E4E2D8] bg-white text-[#1A1917] hover:border-[#0066FF]/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBet(bet.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-rose-600"
                        />
                        <span className="flex-1 leading-snug">{bet.label}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            checked
                              ? "bg-rose-600 text-white"
                              : "bg-[#F2F0EA] text-[#6E6A63]"
                          }`}
                        >
                          {checked ? "做不到" : "我做不到"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 底部进入按钮 */}
              <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#E8E6DF] pt-5 sm:flex-row sm:items-center">
                <p className="text-xs text-[#6E6A63]">
                  {hasFracture
                    ? `已记下你勾选的 ${checkedBets.length} 项情况，进去后自动帮你筛一遍全部回答`
                    : "如果都能做到，也可以直接进去看全部回答对比"}
                </p>

                <button
                  type="button"
                  onClick={handleCommitToSandbox}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all ${
                    hasFracture
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-[#0066FF] hover:bg-[#0052CC]"
                  }`}
                >
                  <span>
                    {hasFracture
                      ? "按我的情况筛选全部回答 →"
                      : "直接看全部回答对比 →"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
