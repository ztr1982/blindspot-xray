"use client";

import React, { useId } from "react";
import styles from "./SidebarPatternLayer.module.css";

interface SidebarPatternLayerProps {
  compact?: boolean;
}

const LIGHT_CONTOUR_ROWS = 15;
const LIGHT_CONTOUR_BASE_Y = 24;
/** 间距不均匀：靠得近＝坡陡，拉得开＝坡缓，读起来才像地形图而不是平行波纹。 */
const LIGHT_CONTOUR_GAPS = [
  52, 74, 44, 86, 56, 70, 42, 90, 58, 66, 46, 82, 50, 72,
];
const LIGHT_CONTOUR_BASES: ReadonlyArray<number> = LIGHT_CONTOUR_GAPS.reduce<number[]>(
  (acc, gap) => [...acc, acc[acc.length - 1] + gap],
  [LIGHT_CONTOUR_BASE_Y],
);
const LIGHT_CONTOUR_HEIGHT =
  LIGHT_CONTOUR_BASES[LIGHT_CONTOUR_BASES.length - 1] + 40;
const LIGHT_CONTOUR_ACCENT_ROW = 6;
const LIGHT_CONTOUR_MARKER_X = 148;
const LIGHT_CONTOUR_OPACITY = [
  0.1, 0.13, 0.095, 0.145, 0.105, 0.2, 0.11, 0.095, 0.135, 0.1, 0.125, 0.09,
  0.115, 0.098, 0.085,
];

function fmt(n: number): string {
  return n.toFixed(2);
}

/** 等高线的纵向起伏：每条线用自己的频率与振幅，确定性、无随机，避免出现「平行波纹」。 */
function contourY(x: number, row: number): number {
  const base = LIGHT_CONTOUR_BASES[row];
  const f1 = 0.0155 + (row % 4) * 0.0018;
  const f2 = 0.036 + (row % 3) * 0.0026;
  const a1 = 7 + ((row * 7) % 9);
  const a2 = 3.4 + ((row * 5) % 5);
  return (
    base +
    Math.sin(x * f1 + row * 1.31) * a1 +
    Math.sin(x * f2 + row * 2.07) * a2
  );
}

function sampleContour(row: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let x = -26; x <= 226; x += 10) {
    pts.push([x, contourY(x, row)]);
  }
  return pts;
}

/** Catmull-Rom 转三次贝塞尔，让折线读起来像手绘等高线。 */
function buildSmoothPath(points: ReadonlyArray<readonly [number, number]>): string {
  if (points.length < 2) return "";
  let d = `M ${fmt(points[0][0])} ${fmt(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d;
}

/** 模块级预计算：11 条等高线的路径串，渲染时零计算。 */
const LIGHT_CONTOUR_PATHS: ReadonlyArray<string> = Array.from(
  { length: LIGHT_CONTOUR_ROWS },
  (_, row) => buildSmoothPath(sampleContour(row)),
);

const LIGHT_MARKER_Y = contourY(LIGHT_CONTOUR_MARKER_X, LIGHT_CONTOUR_ACCENT_ROW);

const DARK_TICK_ANGLES = [194, 206, 218, 230, 242, 254, 266];

export function SidebarPatternLayer({
  compact = false,
}: SidebarPatternLayerProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const darkDotsId = `sp-ddots-${safeId}`;
  const darkGlowBotId = `sp-dgbot-${safeId}`;
  const darkRayGradId = `sp-dray-${safeId}`;

  return (
    <div aria-hidden="true" className={styles.root}>
      {/* 1. 暖白日间模式：等高线地形纸（线条极轻，只给纸感与方向感） */}
      <div className={styles.lightLayer}>
        {/* 顶部极轻微纸面光晕 */}
        <div
          className="absolute inset-x-0 top-0 h-52"
          style={{
            background:
              "radial-gradient(circle at 20% 8%, rgba(0, 102, 255, 0.04), rgba(206, 178, 134, 0.06) 44%, transparent 74%)",
          }}
        />

        {/* 中下部留白区等高线（收起至 60px 窄轨时平滑隐去） */}
        <div
          data-compact={compact ? "true" : "false"}
          className={styles.featureOrnament}
        >
          <svg
            viewBox={`0 0 200 ${fmt(LIGHT_CONTOUR_HEIGHT)}`}
            preserveAspectRatio="xMidYMid slice"
            className={`h-full w-full ${styles.lightContourMask}`}
            xmlns="http://www.w3.org/2000/svg"
          >
            <g fill="none" strokeLinecap="round">
              {LIGHT_CONTOUR_PATHS.map((d, row) => (
                <path
                  key={row}
                  d={d}
                  stroke={row === LIGHT_CONTOUR_ACCENT_ROW ? "#0066FF" : "#8D7A62"}
                  strokeWidth={row === LIGHT_CONTOUR_ACCENT_ROW ? 1 : 0.85}
                  strokeOpacity={LIGHT_CONTOUR_OPACITY[row]}
                />
              ))}
            </g>

            {/* 等高线上的一处定位标记：细环 + 实心点 */}
            <g fill="none">
              <circle
                cx={LIGHT_CONTOUR_MARKER_X}
                cy={fmt(LIGHT_MARKER_Y)}
                r="3.4"
                stroke="#0066FF"
                strokeWidth="0.9"
                strokeOpacity="0.26"
              />
            </g>
            <circle
              cx={LIGHT_CONTOUR_MARKER_X}
              cy={fmt(LIGHT_MARKER_Y)}
              r="1.25"
              fill="#0066FF"
              fillOpacity="0.3"
            />
          </svg>
        </div>
      </div>

      {/* 2. 暗夜模式：深空 X-Ray 精密光学刻度 + 同心扫描弧线 + 幽蓝微光 */}
      <div className={styles.darkLayer}>
        {/* 顶部极轻微幽蓝氛围光晕 */}
        <div
          className="absolute inset-x-0 top-0 h-56"
          style={{
            background:
              "radial-gradient(circle at 22% 8%, rgba(0, 102, 255, 0.14), rgba(56, 189, 248, 0.04) 46%, transparent 74%)",
          }}
        />

        {/* 全栏极淡光学坐标微点阵（收起窄轨仍保持科技纵深） */}
        <svg
          className={`absolute inset-0 h-full w-full ${styles.darkOpticalMask}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id={darkDotsId}
              width="18"
              height="18"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="9"
                cy="9"
                r="0.82"
                fill="#60A5FA"
                fillOpacity="0.135"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${darkDotsId})`} />
        </svg>

        {/* 中下部留白区 X-Ray 同心光学扫描弧线与刻度水印（收起窄轨时平滑隐去） */}
        <div
          data-compact={compact ? "true" : "false"}
          className={styles.featureOrnament}
        >
          <svg
            viewBox="0 0 220 340"
            className="absolute inset-x-0 bottom-[128px] h-[340px] w-full"
            preserveAspectRatio="xMidYMax slice"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <radialGradient id={darkGlowBotId} cx="84%" cy="74%" r="65%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.14" />
                <stop offset="48%" stopColor="#0066FF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#0066FF" stopOpacity="0" />
              </radialGradient>
              <linearGradient
                id={darkRayGradId}
                x1="186"
                y1="252"
                x2="34"
                y2="98"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.2" />
                <stop offset="65%" stopColor="#60A5FA" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
              </linearGradient>
            </defs>

            <rect width="220" height="340" fill={`url(#${darkGlowBotId})`} />

            {/* 偏心同心光学扫描环 */}
            <g fill="none">
              <circle
                cx="186"
                cy="252"
                r="52"
                stroke="#38BDF8"
                strokeWidth="0.85"
                strokeOpacity="0.15"
              />
              <circle
                cx="186"
                cy="252"
                r="92"
                stroke="#60A5FA"
                strokeWidth="0.9"
                strokeDasharray="3 5"
                strokeOpacity="0.14"
              />
              <circle
                cx="186"
                cy="252"
                r="134"
                stroke="#60A5FA"
                strokeWidth="0.75"
                strokeOpacity="0.1"
              />
              <circle
                cx="186"
                cy="252"
                r="178"
                stroke="#93C5FD"
                strokeWidth="0.75"
                strokeDasharray="1.5 6"
                strokeOpacity="0.11"
              />

              {/* 棱镜折射射线 */}
              <line
                x1="186"
                y1="252"
                x2="36"
                y2="112"
                stroke={`url(#${darkRayGradId})`}
                strokeWidth="0.85"
              />
              <line
                x1="186"
                y1="252"
                x2="18"
                y2="196"
                stroke={`url(#${darkRayGradId})`}
                strokeWidth="0.7"
              />
              <line
                x1="186"
                y1="252"
                x2="94"
                y2="68"
                stroke={`url(#${darkRayGradId})`}
                strokeWidth="0.7"
              />

              {/* 精密角度刻度短线 */}
              {DARK_TICK_ANGLES.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x1 = 186 + Math.cos(rad) * 89;
                const y1 = 252 + Math.sin(rad) * 89;
                const x2 = 186 + Math.cos(rad) * 96;
                const y2 = 252 + Math.sin(rad) * 96;
                return (
                  <line
                    key={deg}
                    x1={fmt(x1)}
                    y1={fmt(y1)}
                    x2={fmt(x2)}
                    y2={fmt(y2)}
                    stroke="#7DD3FC"
                    strokeWidth="0.8"
                    strokeOpacity="0.18"
                  />
                );
              })}

              {/* 光学十字准星与定位圈 */}
              <g stroke="#7DD3FC" strokeWidth="0.85" strokeOpacity="0.22">
                <line x1="62" y1="138" x2="72" y2="138" />
                <line x1="67" y1="133" x2="67" y2="143" />
                <circle cx="122" cy="196" r="3" />
                <line x1="28" y1="264" x2="36" y2="264" />
                <line x1="32" y1="260" x2="32" y2="268" />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
