"use client";

import React from "react";

/**
 * 观点棱镜统一等待视觉组件（用于第二部分路由等待、实时续演与提交推演按钮）：
 * - PrismWaitGlyph：同心扩展涟漪环 + 缓慢自旋棱镜菱形（md 用于居中等待卡，sm 用于贴底等待条）。
 * - WaitWaveDots：三点柔和错峰起伏，替代静态省略号。
 * - InlineWaitSpinner：按钮内部紧凑圆弧微旋指示器。
 */
export function PrismWaitGlyph({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span className="jr-wait-prism" data-size={size} aria-hidden="true">
      <span className="jr-wait-ring" />
      <span className="jr-wait-ring jr-wait-ring-delay" />
      <span className="jr-wait-diamond" />
    </span>
  );
}

export function WaitWaveDots() {
  return (
    <span className="jr-wait-dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function InlineWaitSpinner() {
  return (
    <svg
      className="jr-inline-spinner"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.8" />
      <path
        d="M8 2a6 6 0 0 1 6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
