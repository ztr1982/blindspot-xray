"use client";

/**
 * 首页开场的「构成主义岔路」（黑 / 蓝 / 灰，硬边几何）。
 *
 * 与上一版的区别（按反馈修正）：
 *  1. 不是等宽描边，而是**填充多边形**：从入口到岔口**逐渐收窄**，岔口处张开成一个 V 形口；
 *  2. 蓝色窄带**与黑色同时**从左下出现，贴在主带的下缘；
 *  3. 整个形体用一个**斜向遮罩**一次性揭示（自左下向右上），所以分岔是"被长出来"的过程，而不是几根线分别生长。
 *
 * 仍然：零图片、纯 SVG、减少动效时直接呈现终态。
 */

import React from "react";

export interface ConstructForkProps {
  /** 减少动效或已看过：直接呈现终态，不播放。 */
  instant?: boolean;
}

/* ── 几何（viewBox 1600×900）────────────────────────────────────────
 * 主轴：入口 A(-160,1040) → 岔口 P(780,500)
 * 主轴半宽：入口 86 → 岔口 62（逐渐收窄）
 * 上支路：P → (1760,120)，半宽 56 → 30
 * 下支路：P → (1760,760)，半宽 46 → 26
 * 蓝带：贴主带下缘，宽度 14 → 9
 * 分支与主轴在 P 处交叠，内缘自然张开成 V 形岔口。
 */
const TRUNK =
  "M -203 965 L 749 446 L 811 554 L -117 1115 Z";
const UPPER = "M 749 446 L 780 500 L 1778 142 L 1762 98 Z";
const LOWER = "M 780 500 L 811 554 L 1744 764 L 1756 726 Z";
const BLUE = "M -128 1076 L 806 524 L 811 554 L -117 1115 Z";

export function ConstructFork({ instant = false }: ConstructForkProps) {
  return (
    <svg
      className="ck-fork"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-instant={instant ? "true" : "false"}
    >
      <defs>
        <mask id="ck-fork-reveal" maskUnits="userSpaceOnUse" x="-2200" y="-1800" width="6000" height="4600">
          {/* 旋转到与斜带同向，揭示边因此垂直于带子 → 看起来是"从右下角往上长" */}
          <g transform="rotate(-30 800 450)">
            <rect
              className="ck-fork-reveal"
              x="-4000"
              y="-2000"
              width="4000"
              height="4000"
              fill="#fff"
            />
          </g>
        </mask>
      </defs>

      {/* 黑色形体 + 蓝色窄带放在同一组、共用同一个遮罩 → 一起出现 */}
      <g mask="url(#ck-fork-reveal)">
        <path className="ck-fork-shape" d={TRUNK} fill="var(--ck-ink)" />
        <path className="ck-fork-shape" d={UPPER} fill="var(--ck-ink)" />
        <path className="ck-fork-shape" d={LOWER} fill="var(--ck-ink)" />
        <path className="ck-fork-blue" d={BLUE} fill="var(--ck-accent)" />
      </g>
    </svg>
  );
}
