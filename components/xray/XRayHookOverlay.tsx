"use client";

import React, { useEffect, useState } from "react";
import type { SliderLevelMap, XRayHookCard } from "./xray-types";
import { XRayLogo } from "./XRayLogo";

interface XRayHookOverlayProps {
  title: string;
  hooks: XRayHookCard[];
  onSkip: () => void;
  onEnterWithConditions: (overrides: SliderLevelMap, focusNodeId: string) => void;
}

export function XRayHookOverlay({
  title,
  hooks,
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
    const overrides: SliderLevelMap = {};
    for (let i = 0; i < checkedBets.length; i++) {
      const bet = checkedBets[i];
      const existing = overrides[bet.sliderId];
      overrides[bet.sliderId] =
        existing !== undefined
          ? (Math.min(existing, bet.triggerLevel) as 0 | 1 | 2 | 3)
          : bet.triggerLevel;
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
        {/* 顶部实验室标尺条与常驻跳过按钮 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E6DF] bg-white/80 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-2.5">
            <XRayLogo size="sm" />
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#0F172A] px-2 py-0.5 text-[11px] font-bold tracking-wider text-sky-300">
                ACT 01 · X 光盲测
              </span>
              <span className="text-xs font-medium text-[#6E6A63]">{title}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/35 bg-[#EBF3FF]/70 px-3.5 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#0066FF] hover:text-white"
          >
            <span>跳过直达沙盘 →</span>
            <kbd className="hidden rounded bg-black/5 px-1.5 py-0.5 font-mono text-[10px] opacity-75 sm:inline">
              Esc
            </kbd>
          </button>
        </div>

        {/* 主体内容 */}
        <div className="p-5 sm:p-8">
          {!selectedHook ? (
            /* 阶段 A：隐藏赞数盲选 3 张诱人高赞金句 */
            <div>
              <div className="mb-6 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0066FF]">
                  BLIND PICK · 剥离赞数光环
                </p>
                <h2
                  id="xray-hook-heading"
                  className="mt-2 text-xl font-bold tracking-tight text-[#1A1917] sm:text-2xl"
                >
                  先别看赞数，直觉上你最想抄哪一条作业？
                </h2>
                <p className="mt-1.5 text-xs text-[#6E6A63] sm:text-sm">
                  点击任意一条心动金句，用 X 光照出它藏在背后的 3 个生死前提赌注
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {hooks.map((hook, idx) => (
                  <button
                    key={hook.id}
                    type="button"
                    onClick={() => handleSelectCard(hook.id)}
                    className="group relative flex flex-col justify-between rounded-2xl border border-[#E4E2D8] bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0066FF]/60 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#0066FF]/40"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="rounded-full bg-[#F2F0EA] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#57534E]">
                          样本 #{idx + 1}
                        </span>
                        <span className="text-[11px] font-medium text-[#8A867E]">
                          赞数与答主已盲遮
                        </span>
                      </div>
                      <p className="text-[15px] font-semibold leading-relaxed text-[#1A1917]">
                        {hook.baitQuote}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#EFECE4] pt-3 text-xs font-semibold text-[#0066FF]">
                      <span>照一次 X 光看前提</span>
                      <span className="transition-transform group-hover:translate-x-1">→</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* 阶段 B & C：X 光反转揭示 3 个隐形生死赌注 → 当场排雷坍塌 */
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
                  ← 换一条金句重测
                </button>
                <span className="rounded-full bg-sky-500/10 px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  {selectedHook.revealBadge}
                </span>
              </div>

              {/* 被选金句卡片：勾选付不起时当场出现裂纹/冲突折叠警告 */}
              <div
                className={`relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
                  hasFracture
                    ? "xray-fracture-card border-rose-400/80 bg-rose-50/75"
                    : "border-sky-300/70 bg-white"
                }`}
              >
                {/* 裂纹 SVG 叠加层 */}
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
                        : "bg-[#0F172A] text-sky-300"
                    }`}
                  >
                    {hasFracture
                      ? `⚠ 当场排雷 · ${checkedBets.length} 项核心前提断裂`
                      : "X 光透视已开启 · 你刚才心动的金句"}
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
                        <span className="mr-1.5 font-bold text-rose-600">✕ 断裂点：</span>
                        {bet.collapseReason}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* 3 个隐形生死赌注勾选区 */}
              <div className="mt-5">
                <h3
                  id="xray-hook-heading"
                  className="text-sm font-bold text-[#1A1917]"
                >
                  X 光撕开的 3 个隐形生死赌注——请勾选你「付不起 / 不符合」的项：
                </h3>
                <p className="mt-1 text-xs text-[#6E6A63]">
                  勾选后会自动同步到第 2 幕排雷沙盘的对应滑块，让这条建议当场落入硬冲突红区
                </p>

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
                          {checked ? "已引爆排雷" : "我付不起"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 底部进入沙盘操作栏 */}
              <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#E8E6DF] pt-5 sm:flex-row sm:items-center">
                <p className="text-xs text-[#6E6A63]">
                  {hasFracture
                    ? `已锁定 ${checkedBets.length} 项现实限制，进入沙盘后自动校准滑块`
                    : "也可直接进入沙盘，亲手拖动 4 条现实条件滑块观察全场排雷"}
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
                      ? "带着我的真实条件进入二维排雷沙盘 →"
                      : "进入二维排雷沙盘看全貌 →"}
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
