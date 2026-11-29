"use client";

import React from "react";

export interface PreMortemTopBarProps {
  /** 本次验尸的核心问题（来自入口屏输入或预置剧本标题）。 */
  decision: string;
  isEn: boolean;
  /** 回到入口屏（stage = "start"）。 */
  onBack: () => void;
}

/**
 * 内页吸顶栏：样式对齐沙盘棋盘页的 `xr-sticky-header`（毛玻璃 + 细底边 + 幽灵胶囊返回 + 一行标题）。
 * 手机端不吸顶（随页滚走），避免与 AppSidebarShell 的移动端顶栏叠成双层。
 */
export function PreMortemTopBar({ decision, isEn, onBack }: PreMortemTopBarProps) {
  return (
    <header className="pm-topbar">
      <div className="pm-topbar-inner">
        <button
          type="button"
          className="pm-topbar-back"
          onClick={onBack}
          aria-label={isEn ? "Back to pre-mortem home" : "返回事前验尸主页"}
        >
          <span aria-hidden="true">←</span>
          <span className="pm-topbar-back-long" aria-hidden="true">
            {isEn ? "Back to lab home" : "返回事前验尸主页"}
          </span>
          <span className="pm-topbar-back-short" aria-hidden="true">
            {isEn ? "Back" : "返回"}
          </span>
        </button>

        <h2 className="pm-topbar-title" title={decision || undefined}>
          {decision || (isEn ? "not chosen yet" : "尚未选择")}
        </h2>
      </div>
    </header>
  );
}
