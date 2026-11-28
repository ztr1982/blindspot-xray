"use client";

import React, { useId } from "react";
import styles from "./SidebarPatternLayer.module.css";

interface SidebarPatternLayerProps {
  compact?: boolean;
}

const ASANOHA_R = 25.4034;
const ASANOHA_HALF_W = 22;
const ASANOHA_HALF_R = ASANOHA_R / 2;
const ASANOHA_TILE_H = ASANOHA_R * 3;
const ASANOHA_CENTERS: ReadonlyArray<{ cx: number; cy: number }> = [
  { cx: 22, cy: 0 },
  { cx: 22, cy: ASANOHA_TILE_H },
  { cx: 0, cy: ASANOHA_R * 1.5 },
  { cx: 44, cy: ASANOHA_R * 1.5 },
];

function fmt(n: number): string {
  return n.toFixed(2);
}

function buildAsanohaCellPaths(cx: number, cy: number): {
  outerPath: string;
  innerPath: string;
} {
  const pts: Array<[number, number]> = [
    [cx, cy - ASANOHA_R],
    [cx + ASANOHA_HALF_W, cy - ASANOHA_HALF_R],
    [cx + ASANOHA_HALF_W, cy + ASANOHA_HALF_R],
    [cx, cy + ASANOHA_R],
    [cx - ASANOHA_HALF_W, cy + ASANOHA_HALF_R],
    [cx - ASANOHA_HALF_W, cy - ASANOHA_HALF_R],
  ];

  const hexOutline =
    `M ${fmt(pts[0][0])} ${fmt(pts[0][1])} ` +
    pts
      .slice(1)
      .map((p) => `L ${fmt(p[0])} ${fmt(p[1])}`)
      .join(" ") +
    " Z";

  const spokes = [
    `M ${fmt(pts[0][0])} ${fmt(pts[0][1])} L ${fmt(pts[3][0])} ${fmt(pts[3][1])}`,
    `M ${fmt(pts[1][0])} ${fmt(pts[1][1])} L ${fmt(pts[4][0])} ${fmt(pts[4][1])}`,
    `M ${fmt(pts[2][0])} ${fmt(pts[2][1])} L ${fmt(pts[5][0])} ${fmt(pts[5][1])}`,
  ].join(" ");

  const innerSegments: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 6];
    const mx = (cx + a[0] + b[0]) / 3;
    const my = (cy + a[1] + b[1]) / 3;
    innerSegments.push(
      `M ${fmt(cx)} ${fmt(cy)} L ${fmt(mx)} ${fmt(my)}`,
      `M ${fmt(a[0])} ${fmt(a[1])} L ${fmt(mx)} ${fmt(my)}`,
      `M ${fmt(b[0])} ${fmt(b[1])} L ${fmt(mx)} ${fmt(my)}`,
    );
  }

  return {
    outerPath: `${hexOutline} ${spokes}`,
    innerPath: innerSegments.join(" "),
  };
}

const DARK_TICK_ANGLES = [194, 206, 218, 230, 242, 254, 266];

export function SidebarPatternLayer({
  compact = false,
}: SidebarPatternLayerProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const washiId = `sp-washi-${safeId}`;
  const asanohaId = `sp-asanoha-${safeId}`;
  const darkDotsId = `sp-ddots-${safeId}`;
  const darkGlowBotId = `sp-dgbot-${safeId}`;
  const darkRayGradId = `sp-dray-${safeId}`;

  return (
    <div aria-hidden="true" className={styles.root}>
      {/* 1. 暖白日间模式：日系麻叶（Asanoha）暖纸棱镜晶格 */}
      <div className={styles.lightLayer}>
        {/* 顶部极轻微纸面光晕 */}
        <div
          className="absolute inset-x-0 top-0 h-52"
          style={{
            background:
              "radial-gradient(circle at 20% 8%, rgba(0, 102, 255, 0.05), rgba(206, 178, 134, 0.06) 44%, transparent 74%)",
          }}
        />

        {/* 全栏极淡斜织和纸底纹（收起窄轨也保持温润质感） */}
        <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id={washiId}
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="14"
                stroke="#8D7A62"
                strokeWidth="0.6"
                strokeOpacity="0.065"
              />
              <line
                x1="7"
                y1="0"
                x2="7"
                y2="14"
                stroke="#8D7A62"
                strokeWidth="0.4"
                strokeOpacity="0.032"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${washiId})`} />
        </svg>

        {/* 中下部留白区主花纹（收起至 60px 窄轨时平滑隐去） */}
        <div
          data-compact={compact ? "true" : "false"}
          className={styles.featureOrnament}
        >
          <svg
            className={`h-full w-full ${styles.lightAsanohaMask}`}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id={asanohaId}
                width="44"
                height={fmt(ASANOHA_TILE_H)}
                patternUnits="userSpaceOnUse"
              >
                {ASANOHA_CENTERS.map((center, idx) => {
                  const { outerPath, innerPath } = buildAsanohaCellPaths(
                    center.cx,
                    center.cy,
                  );
                  return (
                    <g key={idx}>
                      <path
                        d={outerPath}
                        fill="none"
                        stroke="#8D7A62"
                        strokeWidth="0.72"
                        strokeOpacity="0.125"
                      />
                      <path
                        d={innerPath}
                        fill="none"
                        stroke="#8D7A62"
                        strokeWidth="0.52"
                        strokeOpacity="0.088"
                      />
                      <circle
                        cx={center.cx}
                        cy={center.cy}
                        r="1.05"
                        fill="#0066FF"
                        fillOpacity="0.14"
                      />
                    </g>
                  );
                })}
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${asanohaId})`} />
          </svg>

          {/* 中下部书页手账棱镜角标 */}
          <svg
            viewBox="0 0 220 260"
            className="absolute inset-x-0 bottom-[132px] h-[260px] w-full"
            preserveAspectRatio="xMidYMax slice"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g fill="none" strokeLinecap="round">
              <path
                d="M 16 146 V 134 H 28"
                stroke="#8D7A62"
                strokeWidth="0.9"
                strokeOpacity="0.22"
              />
              <path
                d="M 204 234 V 246 H 192"
                stroke="#8D7A62"
                strokeWidth="0.9"
                strokeOpacity="0.22"
              />
              <polygon
                points="178,192 192,206 178,220 164,206"
                stroke="#0066FF"
                strokeWidth="0.9"
                strokeOpacity="0.14"
              />
              <polygon
                points="178,199 185,206 178,213 171,206"
                stroke="#0066FF"
                strokeWidth="0.75"
                strokeOpacity="0.1"
              />
            </g>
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
