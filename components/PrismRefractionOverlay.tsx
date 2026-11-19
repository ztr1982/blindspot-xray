"use client";

import { CSSProperties, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  DIMENSIONS_8,
  type DimensionId,
  getDimensionMeta,
} from "@/components/prism-constants";

interface PrismRefractionOverlayProps {
  open: boolean;
  questionLabel: string;
  stepIndex: number;
  skipLabel: string;
  onSkip: () => void;
  dimensionNames?: Partial<Record<DimensionId, string>>;
  relevantDimensions?: DimensionId[];
  dimensionsReady?: boolean;
}

const PROGRESS_STEPS = [
  "读取同题公开回答摘要",
  "为本题提炼专属维度并贴标签",
  "统计真实集体盲区与分歧点",
] as const;

/* ===== 光学暗室几何（viewBox 360 × 190） ===== */
const APEX = { x: 150, y: 30 };
const BASE_L = { x: 100, y: 150 };
const BASE_R = { x: 200, y: 150 };
const BACK = { x: 7, y: -5 }; // 背面三角偏移量，制造玻璃厚度
const SOURCE = { x: 8, y: 104 };
const ENTRY = { x: 124.2, y: 92 }; // 白光落在棱镜左壁的入射点
const EXIT_TOP = 84;
const EXIT_BOTTOM = 112;
const RAY_END_X = 256;
const TAG_X = 260;
const TAG_W = 84;

function rightWallX(y: number) {
  return APEX.x + ((y - APEX.y) * (BASE_R.x - APEX.x)) / (BASE_R.y - APEX.y);
}

const EXIT_TOP_X = rightWallX(EXIT_TOP);
const EXIT_BOTTOM_X = rightWallX(EXIT_BOTTOM);

const RAYS = DIMENSIONS_8.map((dim, idx) => {
  const y1 = EXIT_TOP + ((EXIT_BOTTOM - EXIT_TOP) * idx) / (DIMENSIONS_8.length - 1);
  return {
    dim,
    idx,
    x1: rightWallX(y1),
    y1,
    x2: RAY_END_X,
    y2: 22 + idx * 20,
  };
});

// 固定坐标星点（不用随机数，保证 SSR / 每次渲染一致）
const STARS: [number, number, number, boolean][] = [
  [18, 20, 0.8, true],
  [46, 46, 0.6, false],
  [72, 16, 0.9, false],
  [96, 64, 0.5, true],
  [30, 140, 0.7, false],
  [58, 162, 0.6, true],
  [84, 124, 0.5, false],
  [118, 14, 0.7, false],
  [204, 20, 0.6, true],
  [228, 56, 0.5, false],
  [214, 166, 0.7, false],
  [246, 128, 0.5, false],
  [176, 172, 0.6, false],
  [14, 84, 0.5, false],
  [134, 170, 0.5, false],
  [238, 94, 0.4, false],
  [106, 38, 0.4, false],
  [40, 112, 0.4, false],
];

const RULER_TICKS = Array.from({ length: 42 }, (_, i) => 16 + i * 8);

const SPECTRUM_GRADIENT = `linear-gradient(90deg, ${DIMENSIONS_8.map((d) => d.hex).join(", ")})`;

function pts(...points: { x: number; y: number }[]) {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

const backApex = { x: APEX.x + BACK.x, y: APEX.y + BACK.y };
const backBaseL = { x: BASE_L.x + BACK.x, y: BASE_L.y + BACK.y };
const backBaseR = { x: BASE_R.x + BACK.x, y: BASE_R.y + BACK.y };

export function PrismRefractionOverlay({
  open,
  questionLabel,
  stepIndex,
  skipLabel,
  onSkip,
  dimensionNames,
  relevantDimensions,
  dimensionsReady = true,
}: PrismRefractionOverlayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  if (!open || !mounted) return null;

  const clampedStep = Math.max(0, Math.min(PROGRESS_STEPS.length - 1, stepIndex));
  const progressPercent = ((clampedStep + 1) / PROGRESS_STEPS.length) * 100;
  const relevantSet =
    dimensionsReady && relevantDimensions && relevantDimensions.length > 0
      ? new Set<DimensionId>(relevantDimensions)
      : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="三棱镜观点折射过场"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAFAF7]/90 p-4 backdrop-blur-md"
    >
      <div className="vp-card-in w-full max-w-lg rounded-3xl border border-[#E6E4DC] bg-white p-6 shadow-xl sm:p-8">
        {/* 顶部标题 */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-3 py-1 text-xs font-medium text-[#0066FF]">
            {dimensionsReady
              ? "观点棱镜 · 正在按本题专属维度折射观点"
              : "观点棱镜 · 正在为这道题提炼专属处境维度"}
          </span>
          <p className="mt-2.5 truncate text-sm font-bold text-[#1A1917] sm:text-base">
            {questionLabel}
          </p>
        </div>

        {/* 光学暗室舞台：深色底衬托白光与 8 维光谱 */}
        <div
          className="vp-stage mt-5 overflow-hidden rounded-2xl px-2 py-3"
          data-step={clampedStep}
        >
          <svg
            viewBox="0 0 360 190"
            className="mx-auto h-auto w-full max-w-[400px]"
            role="img"
            aria-label="一束问题进入三棱镜折射出 8 维光谱条件"
          >
            <defs>
              <filter id="vp-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.6" />
              </filter>
              <filter id="vp-soft" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="1.3" />
              </filter>
              <filter id="vp-bloom" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="6" />
              </filter>

              <linearGradient id="vp-glass-front" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#C7DDFF" stopOpacity="0.34" />
                <stop offset="45%" stopColor="#6E9BE6" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#1E3A78" stopOpacity="0.32" />
              </linearGradient>
              <linearGradient id="vp-glass-side" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1E408C" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#0B1736" stopOpacity="0.75" />
              </linearGradient>
              <linearGradient
                id="vp-specular"
                gradientUnits="userSpaceOnUse"
                x1={APEX.x}
                y1={APEX.y}
                x2={BASE_L.x}
                y2={BASE_L.y}
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <linearGradient
                id="vp-fan-spectrum"
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1={EXIT_TOP}
                x2="0"
                y2={EXIT_BOTTOM}
              >
                {DIMENSIONS_8.map((dim, idx) => (
                  <stop
                    key={dim.id}
                    offset={`${(idx / (DIMENSIONS_8.length - 1)) * 100}%`}
                    stopColor={dim.hex}
                  />
                ))}
              </linearGradient>
              <linearGradient
                id="vp-fan-white"
                gradientUnits="userSpaceOnUse"
                x1={ENTRY.x}
                y1="0"
                x2={EXIT_BOTTOM_X}
                y2="0"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <linearGradient
                id="vp-ray-in-grad"
                gradientUnits="userSpaceOnUse"
                x1={SOURCE.x}
                y1="0"
                x2={ENTRY.x}
                y2="0"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
              </linearGradient>
              <radialGradient id="vp-flare-grad">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="35%" stopColor="#DBEAFE" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="vp-core-grad">
                <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="vp-scan-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#93C5FD" stopOpacity="0" />
                <stop offset="50%" stopColor="#E0EDFF" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* ① 星点 */}
            {STARS.map(([x, y, r, twinkle], i) => (
              <circle
                key={`star-${i}`}
                cx={x}
                cy={y}
                r={r}
                fill="#E2E8F0"
                fillOpacity={0.45}
                className={twinkle ? "vp-star-twinkle" : undefined}
                style={twinkle ? ({ "--d": `${i * 320}ms` } as CSSProperties) : undefined}
              />
            ))}

            {/* ② 光学刻度尺 */}
            <g stroke="#CBD5E1" strokeOpacity="0.16" strokeWidth="0.6">
              <line x1="16" y1="184" x2="344" y2="184" />
              {RULER_TICKS.map((x, i) => (
                <line key={`tick-${x}`} x1={x} y1="184" x2={x} y2={i % 5 === 0 ? 178.5 : 181.5} />
              ))}
            </g>

            {/* ③ 入射白光：模糊光晕 + 亮芯 + 光子 */}
            <line
              x1={SOURCE.x}
              y1={SOURCE.y}
              x2={ENTRY.x}
              y2={ENTRY.y}
              pathLength={1}
              stroke="#FFFFFF"
              strokeOpacity="0.32"
              strokeWidth="9"
              strokeLinecap="round"
              filter="url(#vp-glow)"
              className="vp-ray-in"
            />
            <line
              x1={SOURCE.x}
              y1={SOURCE.y}
              x2={ENTRY.x}
              y2={ENTRY.y}
              pathLength={1}
              stroke="url(#vp-ray-in-grad)"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="vp-ray-in"
            />
            <line
              x1={SOURCE.x}
              y1={SOURCE.y}
              x2={ENTRY.x}
              y2={ENTRY.y}
              pathLength={1}
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              className="vp-photon-in"
            />

            {/* ④ 立体晶体三棱镜：背面虚影 → 侧面 → 正面 */}
            <polygon
              points={pts(backApex, backBaseR, backBaseL)}
              fill="#3B82F6"
              fillOpacity="0.05"
              stroke="#BFDBFE"
              strokeOpacity="0.22"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              strokeLinejoin="round"
            />
            <polygon
              points={pts(APEX, backApex, backBaseR, BASE_R)}
              fill="url(#vp-glass-side)"
              stroke="#BFDBFE"
              strokeOpacity="0.35"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
            <ellipse
              cx={(EXIT_TOP_X + EXIT_BOTTOM_X) / 2 - 18}
              cy={(EXIT_TOP + EXIT_BOTTOM) / 2 + 4}
              rx="40"
              ry="34"
              fill="url(#vp-core-grad)"
              filter="url(#vp-bloom)"
              className="vp-core-glow"
            />
            <polygon
              points={pts(APEX, BASE_R, BASE_L)}
              fill="url(#vp-glass-front)"
              stroke="#DBEAFE"
              strokeOpacity="0.75"
              strokeWidth="1.2"
              strokeLinejoin="round"
              className="vp-prism-face"
            />

            {/* ⑤ 棱镜内部连续彩虹色散光扇 */}
            <g opacity="0.62" filter="url(#vp-soft)">
              <polygon
                points={pts(
                  ENTRY,
                  { x: EXIT_TOP_X, y: EXIT_TOP },
                  { x: EXIT_BOTTOM_X, y: EXIT_BOTTOM }
                )}
                fill="url(#vp-fan-spectrum)"
                className="vp-fan"
              />
            </g>
            <polygon
              points={pts(
                ENTRY,
                { x: EXIT_TOP_X, y: EXIT_TOP },
                { x: EXIT_BOTTOM_X, y: EXIT_BOTTOM }
              )}
              fill="url(#vp-fan-white)"
              opacity="0.8"
              className="vp-fan"
            />

            {/* 切面高光与顶点微芒 */}
            <line
              x1={APEX.x - 0.6}
              y1={APEX.y + 3}
              x2={BASE_L.x + 3}
              y2={BASE_L.y - 4}
              stroke="url(#vp-specular)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1={APEX.x}
              y1={APEX.y}
              x2={backApex.x}
              y2={backApex.y}
              stroke="#E0EDFF"
              strokeOpacity="0.7"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <line
              x1={BASE_L.x + 4}
              y1={BASE_L.y - 0.8}
              x2={BASE_R.x - 4}
              y2={BASE_R.y - 0.8}
              stroke="#FFFFFF"
              strokeOpacity="0.18"
              strokeWidth="0.8"
            />
            <path
              d={`M${APEX.x} ${APEX.y - 8} L${APEX.x + 1.2} ${APEX.y - 1.2} L${APEX.x + 8} ${APEX.y} L${APEX.x + 1.2} ${APEX.y + 1.2} L${APEX.x} ${APEX.y + 8} L${APEX.x - 1.2} ${APEX.y + 1.2} L${APEX.x - 8} ${APEX.y} L${APEX.x - 1.2} ${APEX.y - 1.2} Z`}
              fill="#FFFFFF"
              className="vp-glint"
            />

            {/* ⑥ 入射点光学耀斑 */}
            <g className="vp-flare-wrap">
              <circle
                cx={ENTRY.x}
                cy={ENTRY.y}
                r="11"
                fill="url(#vp-flare-grad)"
                className="vp-flare"
              />
              <ellipse
                cx={ENTRY.x}
                cy={ENTRY.y}
                rx="18"
                ry="1.1"
                fill="#FFFFFF"
                fillOpacity="0.85"
                className="vp-flare"
              />
            </g>

            {/* ⑦ 8 维光谱：底层宽光晕 */}
            <g filter="url(#vp-glow)" opacity="0.8">
              {RAYS.map((ray) => {
                const isRelevant = !relevantSet || relevantSet.has(ray.dim.id);
                return (
                  <line
                    key={`halo-${ray.dim.id}`}
                    x1={ray.x1.toFixed(1)}
                    y1={ray.y1.toFixed(1)}
                    x2={ray.x2}
                    y2={ray.y2}
                    pathLength={1}
                    stroke={ray.dim.hex}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeOpacity={isRelevant ? 1 : 0.24}
                    className="vp-ray-out transition-opacity duration-300"
                    style={{ "--i": ray.idx } as CSSProperties}
                  />
                );
              })}
            </g>
            {/* 顶层亮芯 */}
            {RAYS.map((ray) => {
              const isRelevant = !relevantSet || relevantSet.has(ray.dim.id);
              return (
                <g
                  key={`core-${ray.dim.id}`}
                  opacity={isRelevant ? 1 : 0.24}
                  className="transition-opacity duration-300"
                >
                  <line
                    x1={ray.x1.toFixed(1)}
                    y1={ray.y1.toFixed(1)}
                    x2={ray.x2}
                    y2={ray.y2}
                    pathLength={1}
                    stroke={ray.dim.hex}
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="vp-ray-out"
                    style={{ "--i": ray.idx } as CSSProperties}
                  />
                  <line
                    x1={ray.x1.toFixed(1)}
                    y1={ray.y1.toFixed(1)}
                    x2={ray.x2}
                    y2={ray.y2}
                    pathLength={1}
                    stroke="#FFFFFF"
                    strokeOpacity="0.55"
                    strokeWidth="0.6"
                    strokeLinecap="round"
                    className="vp-ray-out"
                    style={{ "--i": ray.idx } as CSSProperties}
                  />
                </g>
              );
            })}
            {/* 沿光束流向右侧的光子脉冲 */}
            <g className="vp-photons">
              {RAYS.map((ray) => {
                const isRelevant = !relevantSet || relevantSet.has(ray.dim.id);
                if (!isRelevant) return null;
                return (
                  <line
                    key={`photon-${ray.dim.id}`}
                    x1={ray.x1.toFixed(1)}
                    y1={ray.y1.toFixed(1)}
                    x2={ray.x2}
                    y2={ray.y2}
                    pathLength={1}
                    stroke="#FFFFFF"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="vp-photon"
                    style={{ "--i": ray.idx } as CSSProperties}
                  />
                );
              })}
            </g>

            {/* ⑧ 右侧维度深色玻璃微胶囊：阶段 A 骨架微光探索 → 阶段 B 点亮本题专属维度名 */}
            {RAYS.map((ray) => {
              const isRelevant = !relevantSet || relevantSet.has(ray.dim.id);
              const dimLabel = getDimensionMeta(ray.dim.id, dimensionNames).name;
              const skeletonWidth = 36 + ((ray.idx * 11) % 20);

              return (
                <g
                  key={`tag-${ray.dim.id}-${dimensionsReady ? "ready" : "pending"}`}
                  opacity={isRelevant ? 1 : 0.24}
                  className={`transition-opacity duration-300 ${
                    dimensionsReady ? "vp-tag-flip-in" : ""
                  }`}
                  style={{ "--c": ray.dim.hex, "--i": ray.idx } as CSSProperties}
                >
                  <rect
                    x={TAG_X}
                    y={ray.y2 - 7.5}
                    width={TAG_W}
                    height="15"
                    rx="7.5"
                    className="vp-tag-tint"
                  />
                  <rect
                    x={TAG_X}
                    y={ray.y2 - 7.5}
                    width={TAG_W}
                    height="15"
                    rx="7.5"
                    strokeWidth="0.9"
                    className="vp-tag-rect"
                  />
                  <circle cx={TAG_X + 7.5} cy={ray.y2} r="2.6" className="vp-tag-dot" />
                  {dimensionsReady ? (
                    <text
                      x={TAG_X + 14}
                      y={ray.y2 + 3.1}
                      fontSize="8.8"
                      fontWeight="600"
                      className="vp-tag-text"
                    >
                      {dimLabel}
                    </text>
                  ) : (
                    <rect
                      x={TAG_X + 14}
                      y={ray.y2 - 2.6}
                      width={skeletonWidth}
                      height="5.2"
                      rx="2.6"
                      className="vp-tag-skeleton"
                      style={{ "--i": ray.idx } as CSSProperties}
                    />
                  )}
                </g>
              );
            })}

            {/* Step 2 统计洞察：蓝白扫描光扫过 8 维 */}
            <rect
              x={TAG_X - 6}
              y="10"
              width="22"
              height="164"
              fill="url(#vp-scan-grad)"
              className="vp-scan"
            />
          </svg>
        </div>

        {/* 光谱进度条（与暗室光效同步推进） */}
        <div
          className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[#EFECE4]"
          aria-hidden="true"
        >
          <div
            className="vp-bar-fill h-full rounded-full"
            style={{ width: `${progressPercent}%`, backgroundImage: SPECTRUM_GRADIENT }}
          />
        </div>

        {/* 3 行动态进度说明 */}
        <ol className="mt-3 space-y-2.5" aria-live="polite">
          {PROGRESS_STEPS.map((label, idx) => {
            const isDone = idx < clampedStep;
            const isActive = idx === clampedStep;

            return (
              <li
                key={label}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs transition-colors duration-300 sm:text-sm ${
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
                      ? "vp-step-pulse bg-[#0066FF] text-white"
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

        {/* 左下 Esc 提示 + 右下跳过按钮（绝不卡死用户） */}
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
    </div>,
    document.body
  );
}
