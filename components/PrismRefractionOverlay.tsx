"use client";

import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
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
  answerCount?: number | null;
  onRevealComplete?: () => void;
}

const PROGRESS_STEPS = [
  "读取同题公开回答摘要",
  "为本题提炼专属维度并贴标签",
  "统计真实集体盲区与分歧点",
] as const;

/* ===== 逐条折射节奏（已对齐）：220ms/条 + 收尾定格 ===== */
const INITIAL_REVEAL_DELAY_MS = 80;
const REVEAL_STEP_MS = 220;
const LAST_REVEAL_SETTLE_MS = 260;

/* ===== 光学暗室几何（viewBox 360 × 190） ===== */
const APEX = { x: 150, y: 30 };
const BASE_L = { x: 100, y: 150 };
const BASE_R = { x: 200, y: 150 };
const BACK = { x: 7, y: -5 }; // 背面三角偏移量，制造玻璃厚度
const SOURCE = { x: 8, y: 104 };
const ENTRY = { x: 124.2, y: 92 }; // 白光落在棱镜左壁的入射点
const EXIT_TOP = 84;
const EXIT_BOTTOM = 112;
const RAY_END_X = 250;
const TAG_X = 254;
const TAG_W = 92;

function rightWallX(y: number) {
  return APEX.x + ((y - APEX.y) * (BASE_R.x - APEX.x)) / (BASE_R.y - APEX.y);
}

const EXIT_TOP_X = rightWallX(EXIT_TOP);
const EXIT_BOTTOM_X = rightWallX(EXIT_BOTTOM);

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
  dimensionsReady = false,
  answerCount = null,
  onRevealComplete,
}: PrismRefractionOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);

  const onRevealCompleteRef = useRef(onRevealComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onRevealCompleteRef.current = onRevealComplete;
  }, [onRevealComplete]);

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

  const relevantKey =
    relevantDimensions && relevantDimensions.length > 0
      ? relevantDimensions.join(",")
      : "";

  const activeRays = useMemo(() => {
    const activeDims = relevantKey
      ? (() => {
          const wanted = new Set<string>(relevantKey.split(","));
          const matched = DIMENSIONS_8.filter((d) => wanted.has(d.id));
          return matched.length > 0 ? matched : DIMENSIONS_8;
        })()
      : DIMENSIONS_8;

    const count = activeDims.length;
    const gap = count > 1 ? Math.min(26, 140 / (count - 1)) : 0;
    const centerY = 92;
    const startY = centerY - ((count - 1) * gap) / 2;

    return activeDims.map((dim, idx) => {
      const y1 =
        count <= 1
          ? (EXIT_TOP + EXIT_BOTTOM) / 2
          : EXIT_TOP + ((EXIT_BOTTOM - EXIT_TOP) * idx) / (count - 1);
      return {
        dim,
        idx,
        x1: rightWallX(y1),
        y1,
        x2: RAY_END_X,
        y2: startY + idx * gap,
      };
    });
  }, [relevantKey]);

  // 逐条点亮状态机：仅依赖 open / dimensionsReady / 本题维度集合，不受 stepIndex/skipLabel 影响
  useEffect(() => {
    if (!open || !dimensionsReady) {
      completedRef.current = false;
      setRevealedCount(0);
      return;
    }

    completedRef.current = false;
    setRevealedCount(0);

    const total = activeRays.length;
    const timers: number[] = [];
    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (reducedMotion) {
      setRevealedCount(total);
      timers.push(
        window.setTimeout(() => {
          if (!completedRef.current) {
            completedRef.current = true;
            onRevealCompleteRef.current?.();
          }
        }, 120)
      );
    } else {
      for (let i = 0; i < total; i++) {
        timers.push(
          window.setTimeout(() => {
            setRevealedCount(i + 1);
          }, INITIAL_REVEAL_DELAY_MS + i * REVEAL_STEP_MS)
        );
      }

      const finishAt =
        INITIAL_REVEAL_DELAY_MS +
        Math.max(0, total - 1) * REVEAL_STEP_MS +
        LAST_REVEAL_SETTLE_MS;

      timers.push(
        window.setTimeout(() => {
          if (!completedRef.current) {
            completedRef.current = true;
            onRevealCompleteRef.current?.();
          }
        }, finishAt)
      );
    }

    return () => {
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
    };
  }, [open, dimensionsReady, relevantKey, activeRays.length]);

  if (!open || !mounted) return null;

  const clampedStep = Math.max(0, Math.min(PROGRESS_STEPS.length - 1, stepIndex));
  const progressPercent = ((clampedStep + 1) / PROGRESS_STEPS.length) * 100;
  const totalDims = activeRays.length;
  const visibleRays = dimensionsReady ? activeRays.slice(0, revealedCount) : [];

  const badgeText = !dimensionsReady
    ? clampedStep === 0
      ? "观点棱镜 · 正在读取公开回答摘要"
      : "观点棱镜 · 正在为这道题拆解考虑方面"
    : revealedCount < totalDims
      ? `已为本题提炼出 ${totalDims} 个考虑方面 · 正在逐条折射 (${revealedCount}/${totalDims})`
      : `已为本题折射出 ${totalDims} 个考虑方面`;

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
            {badgeText}
          </span>
          <p className="mt-2.5 truncate text-sm font-bold text-[#1A1917] sm:text-base">
            {questionLabel}
          </p>
        </div>

        {/* 光学暗室舞台：阶段 A 白光蓄能等待 → 阶段 B 彩色光线逐条折射 */}
        <div
          className="vp-stage mt-5 overflow-hidden rounded-2xl px-2 py-3"
          data-step={clampedStep}
          data-ready={dimensionsReady ? "true" : "false"}
        >
          <svg
            viewBox="0 0 360 190"
            className="mx-auto h-auto w-full max-w-[400px]"
            role="img"
            aria-label="一束问题进入三棱镜蓄能并按本题维度逐条折射"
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
                {activeRays.length <= 1 ? (
                  <>
                    <stop offset="0%" stopColor={activeRays[0]?.dim.hex ?? "#1D6FE8"} />
                    <stop offset="100%" stopColor={activeRays[0]?.dim.hex ?? "#1D6FE8"} />
                  </>
                ) : (
                  activeRays.map((ray, idx) => (
                    <stop
                      key={ray.dim.id}
                      offset={`${(idx / (activeRays.length - 1)) * 100}%`}
                      stopColor={ray.dim.hex}
                    />
                  ))
                )}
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
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.18" />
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
                <stop offset="50%" stopColor="#E0EDFF" stopOpacity="0.34" />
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

            {/* ⑤ 棱镜内部光束：阶段 A 白光蓄能脉动 → 阶段 B 彩虹色散展开 */}
            {dimensionsReady ? (
              <>
                <g opacity="0.62" filter="url(#vp-soft)">
                  <polygon
                    points={pts(
                      ENTRY,
                      { x: EXIT_TOP_X, y: EXIT_TOP },
                      { x: EXIT_BOTTOM_X, y: EXIT_BOTTOM }
                    )}
                    fill="url(#vp-fan-spectrum)"
                    className="vp-fan-live"
                  />
                </g>
                <polygon
                  points={pts(
                    ENTRY,
                    { x: EXIT_TOP_X, y: EXIT_TOP },
                    { x: EXIT_BOTTOM_X, y: EXIT_BOTTOM }
                  )}
                  fill="url(#vp-fan-white)"
                  opacity="0.75"
                  className="vp-fan-live"
                />
              </>
            ) : (
              <polygon
                points={pts(
                  ENTRY,
                  { x: EXIT_TOP_X, y: EXIT_TOP },
                  { x: EXIT_BOTTOM_X, y: EXIT_BOTTOM }
                )}
                fill="url(#vp-fan-white)"
                className="vp-charge-core"
              />
            )}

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

            {/* ⑦ & ⑧ 右侧舞台：阶段 A 留白蓄能引导；阶段 B 彩色光束与胶囊逐条一一射出点亮 */}
            {!dimensionsReady ? (
              <g aria-hidden="true">
                {[0, 1, 2].map((dotIdx) => (
                  <circle
                    key={`charge-dot-${dotIdx}`}
                    cx={274 + dotIdx * 11}
                    cy={76}
                    r="2.2"
                    fill="#93C5FD"
                    className="vp-charge-dot"
                    style={{ "--i": dotIdx } as CSSProperties}
                  />
                ))}
                <text
                  x="285"
                  y="96"
                  textAnchor="middle"
                  fontSize="9.2"
                  fontWeight="600"
                  fill="#E2E8F0"
                >
                  {clampedStep === 0
                    ? "读取公开回答摘要"
                    : typeof answerCount === "number" && answerCount > 0
                      ? `已读 ${answerCount} 条公开摘要`
                      : "已读取公开摘要"}
                </text>
                <text
                  x="285"
                  y="111"
                  textAnchor="middle"
                  fontSize="8"
                  fill="#94A3B8"
                >
                  {clampedStep === 0 ? "正在汇总本题讨论…" : "正在提炼本题考虑方面…"}
                </text>
              </g>
            ) : (
              <>
                <g filter="url(#vp-glow)" opacity="0.82">
                  {visibleRays.map((ray) => (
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
                      className="vp-ray-shoot"
                    />
                  ))}
                </g>

                {visibleRays.map((ray) => (
                  <g key={`core-${ray.dim.id}`}>
                    <line
                      x1={ray.x1.toFixed(1)}
                      y1={ray.y1.toFixed(1)}
                      x2={ray.x2}
                      y2={ray.y2}
                      pathLength={1}
                      stroke={ray.dim.hex}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      className="vp-ray-shoot"
                    />
                    <line
                      x1={ray.x1.toFixed(1)}
                      y1={ray.y1.toFixed(1)}
                      x2={ray.x2}
                      y2={ray.y2}
                      pathLength={1}
                      stroke="#FFFFFF"
                      strokeOpacity="0.6"
                      strokeWidth="0.65"
                      strokeLinecap="round"
                      className="vp-ray-shoot"
                    />
                  </g>
                ))}

                <g className="vp-photons">
                  {visibleRays.map((ray) => (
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
                      className="vp-photon-live"
                    />
                  ))}
                </g>

                {visibleRays.map((ray) => {
                  const dimLabel = getDimensionMeta(ray.dim.id, dimensionNames).name;
                  return (
                    <g
                      key={`tag-${ray.dim.id}`}
                      className="vp-tag-reveal"
                      style={{ "--c": ray.dim.hex } as CSSProperties}
                    >
                      <rect
                        x={TAG_X}
                        y={ray.y2 - 7.5}
                        width={TAG_W}
                        height="15"
                        rx="7.5"
                        fill={ray.dim.hex}
                        fillOpacity="0.16"
                      />
                      <rect
                        x={TAG_X}
                        y={ray.y2 - 7.5}
                        width={TAG_W}
                        height="15"
                        rx="7.5"
                        fill="rgba(15, 23, 42, 0.72)"
                        stroke={ray.dim.hex}
                        strokeOpacity="0.82"
                        strokeWidth="0.9"
                      />
                      <circle cx={TAG_X + 8} cy={ray.y2} r="2.6" fill={ray.dim.hex} />
                      <text
                        x={TAG_X + 15}
                        y={ray.y2 + 3.1}
                        fontSize={dimLabel.length > 6 ? "8.1" : "8.8"}
                        fontWeight="600"
                        fill="#F8FAFC"
                      >
                        {dimLabel}
                      </text>
                    </g>
                  );
                })}
              </>
            )}

            {/* Step 3 统计洞察：全部方面展示后，蓝白扫描光扫过所有胶囊 */}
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
