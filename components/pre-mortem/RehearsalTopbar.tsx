"use client";

import React from "react";

export interface RehearsalTopbarProps {
  decision?: string | null;
  isEn: boolean;
  onBack?: () => void;
  onOpenTour?: () => void;
  tourLabel?: string;
  hasSupplement?: boolean;
  supplementSummary?: string;
  supplementOpen?: boolean;
  onToggleSupplement?: () => void;
  supplementTourId?: string;
  supplementPanel?: React.ReactNode;
  rightSlot?: React.ReactNode;
  topbarRef?: React.RefObject<HTMLElement | null>;
}

/**
 * 决策推演全流程统一顶栏：
 * 「← 返回决策推演」 + 「我们在聊：<当前问题>」 + 右侧状态区（可选「+ 补充信息」弹窗、「怎么用」按钮、余问计数 / 局面余地筹码）。
 */
export function RehearsalTopbar({
  decision,
  isEn,
  onBack,
  onOpenTour,
  tourLabel,
  hasSupplement = false,
  supplementSummary,
  supplementOpen = false,
  onToggleSupplement,
  supplementTourId,
  supplementPanel,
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
      {(onToggleSupplement || onOpenTour || rightSlot) && (
        <div className="ck-topbar-right">
          {onToggleSupplement && (
            <button
              type="button"
              data-no-skip
              data-supplement-toggle="true"
              aria-expanded={supplementOpen}
              {...(supplementTourId ? { "data-journey-tour": supplementTourId } : {})}
              onClick={(event) => {
                event.stopPropagation();
                onToggleSupplement();
              }}
              title={
                isEn
                  ? "Add personal info or public article links for this decision"
                  : "补充个人信息或公开网页/公众号链接，供当前推演 AI 参考"
              }
              className={`ck-home-link ${hasSupplement ? "ck-supplement-btn is-filled" : "xr-btn-ghost"}`}
            >
              <span aria-hidden="true">{hasSupplement ? "✓" : "+"}</span>
              <span>
                {hasSupplement
                  ? isEn
                    ? "Supplement"
                    : "已附补充"
                  : isEn
                    ? "Add context"
                    : "补充信息"}
                {supplementSummary ? ` (${supplementSummary})` : ""}
              </span>
            </button>
          )}
          {onOpenTour && (
            <button
              type="button"
              data-no-skip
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

      {supplementOpen && supplementPanel && (
        <div
          className="ck-topbar-dropdown"
          data-no-skip
          onClick={(event) => event.stopPropagation()}
        >
          <div className="ck-topbar-dropdown-inner">
            <div className="ck-topbar-dropdown-head">
              <span className="ck-topbar-dropdown-title">
                {isEn
                  ? "Personal info & links for this decision"
                  : "为当前问题补充个人信息或相关链接（可选）"}
              </span>
              <button
                type="button"
                aria-label={isEn ? "Close supplement panel" : "收起补充面板"}
                onClick={() => onToggleSupplement?.()}
                className="ck-topbar-dropdown-close"
              >
                {isEn ? "Close ×" : "收起 ×"}
              </button>
            </div>
            {supplementPanel}
          </div>
        </div>
      )}
    </header>
  );
}
