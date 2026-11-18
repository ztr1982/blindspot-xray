"use client";

import { useEffect } from "react";
import { DIMENSIONS_8 } from "@/components/prism-constants";

interface PrismRefractionOverlayProps {
  open: boolean;
  questionLabel: string;
  stepIndex: number;
  skipLabel: string;
  onSkip: () => void;
}

const PROGRESS_STEPS = [
  "读取同题公开回答摘要",
  "在固定 8 维情境本体上贴标签",
  "统计真实集体盲区与分歧点",
] as const;

export function PrismRefractionOverlay({
  open,
  questionLabel,
  stepIndex,
  skipLabel,
  onSkip,
}: PrismRefractionOverlayProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onSkip();
    }
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onSkip]);

  if (!open) return null;

  const clampedStep = Math.max(0, Math.min(PROGRESS_STEPS.length - 1, stepIndex));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="三棱镜观点折射过场"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAFAF7]/90 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[#E6E4DC] bg-white p-6 shadow-xl sm:p-8">
        {/* 顶部标题 */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-3 py-1 text-xs font-medium text-[#0066FF]">
            观点棱镜 · 正在按 8 维处境折射观点
          </span>
          <p className="mt-2.5 truncate text-sm font-bold text-[#1A1917] sm:text-base">
            {questionLabel}
          </p>
        </div>

        {/* 极简 SVG 三棱镜折射动画：白光入 → 8 维光谱色出 */}
        <div className="mt-5 rounded-2xl border border-[#EFECE4] bg-[#FAFAF7] px-3 py-4">
          <svg
            viewBox="0 0 360 176"
            className="mx-auto h-auto w-full max-w-[340px]"
            role="img"
            aria-label="一束问题进入三棱镜折射出 8 维光谱条件"
          >
            {/* 左侧入射白光束（底光 + 流动光线） */}
            <line
              x1="12"
              y1="88"
              x2="112"
              y2="88"
              stroke="#E2DFD5"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1="12"
              y1="88"
              x2="112"
              y2="88"
              stroke="#1A1917"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="prism-beam-flow"
            />

            {/* 三棱镜内部分光微线 */}
            <polygon
              points="112,88 164,68 178,108"
              fill="rgba(0, 102, 255, 0.08)"
            />

            {/* 居中三棱镜主体 */}
            <polygon
              points="146,24 194,142 98,142"
              fill="#EBF3FF"
              stroke="#0066FF"
              strokeWidth="2.2"
              strokeLinejoin="round"
              className="prism-core-glow"
            />

            {/* 右侧散开的 8 维光谱色光束 */}
            {DIMENSIONS_8.map((dim, idx) => {
              const startY = 74 + idx * 4;
              const startX = 166 + idx * 2.2;
              const endY = 18 + idx * 20;
              const endX = 292;
              const isHighlighted = clampedStep >= 1;

              return (
                <g key={dim.id}>
                  <line
                    x1={startX.toFixed(1)}
                    y1={startY.toFixed(1)}
                    x2={endX}
                    y2={endY}
                    stroke={dim.hex}
                    strokeWidth={isHighlighted ? "2.4" : "1.8"}
                    strokeLinecap="round"
                    strokeOpacity={isHighlighted ? "0.95" : "0.55"}
                    className="prism-beam-flow"
                  />
                  <circle cx={endX + 4} cy={endY} r="3.4" fill={dim.hex} />
                  <text
                    x={endX + 12}
                    y={endY + 3.5}
                    fontSize="10"
                    fontWeight="600"
                    fill="#44403C"
                  >
                    {dim.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* 3 行动态进度说明 */}
        <ol className="mt-5 space-y-2.5" aria-live="polite">
          {PROGRESS_STEPS.map((label, idx) => {
            const isDone = idx < clampedStep;
            const isActive = idx === clampedStep;

            return (
              <li
                key={label}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs transition-colors sm:text-sm ${
                  isActive
                    ? "border-[#0066FF]/35 bg-[#EBF3FF]/70 font-semibold text-[#1A1917]"
                    : isDone
                      ? "border-emerald-200 bg-emerald-50/70 font-medium text-emerald-900"
                      : "border-[#EFECE4] bg-[#FAFAF7] text-[#8A867E]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isActive
                      ? "bg-[#0066FF] text-white"
                      : isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-[#E6E4DC] text-[#6E6A63]"
                  }`}
                >
                  {isDone ? "✓" : idx + 1}
                </span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>

        {/* 右下角跳过按钮（绝不卡死用户） */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#F0EEE8] pt-4">
          <span className="text-[11px] text-[#8A867E]">
            按 Esc 或点右侧按钮可随时跳过
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E4E2D8] bg-white px-4 py-2 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            {skipLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
