"use client";

import React from "react";

export interface RehearsalTopbarProps {
  decision?: string | null;
  isEn: boolean;
  onBack?: () => void;
  onOpenTour?: () => void;
  tourLabel?: string;
  rightSlot?: React.ReactNode;
  topbarRef?: React.RefObject<HTMLElement | null>;
}

/**
 * 决策推演全流程统一顶栏：
 * 「← 返回决策推演」 + 「我们在聊：<当前问题>」 + 右侧状态区（可选「怎么用」按钮 + 余问计数 / 局面余地筹码）。
 */
export function RehearsalTopbar({
  decision,
  isEn,
  onBack,
  onOpenTour,
  tourLabel,
  rightSlot,
  topbarRef,
}: RehearsalTopbarProps) {
  const cleanDecision = (decision || "").trim();
  const backLabel = isEn ? "← Decision Rehearsal" : "← 返回决策推演";
  const talkingLabel = isEn ? "Topic: " : "我们在聊：";

  return (
    <header ref={topbarRef} className="ck-topbar">
      <div className="ck-topbar-main">
        {onBack ? (
          <button
            type="button"
            className="xr-btn-ghost ck-home-link"
            onClick={(event) => {
              event.stopPropagation();
              onBack();
            }}
          >
            {backLabel}
          </button>
        ) : (
          <a href="/pre-mortem" className="xr-btn-ghost ck-home-link">
            {backLabel}
          </a>
        )}
        {cleanDecision && (
          <p className="ck-talking" title={cleanDecision}>
            <span className="ck-talking-label">{talkingLabel}</span>
            <span className="ck-talking-value">{cleanDecision}</span>
          </p>
        )}
      </div>
      {(onOpenTour || rightSlot) && (
        <div className="ck-topbar-right">
          {onOpenTour && (
            <button
              type="button"
              className="xr-btn-ghost ck-home-link"
              onClick={(event) => {
                event.stopPropagation();
                onOpenTour();
              }}
              title={isEn ? "Replay quick guide" : "重看新手指引"}
            >
              {tourLabel || (isEn ? "How it works" : "怎么用")}
            </button>
          )}
          {rightSlot}
        </div>
      )}
    </header>
  );
}
