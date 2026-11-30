"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import type { CheckupShellCopy } from "./checkup-schema";
import "./checkup.css";

export interface CheckupStartProps {
  isEn: boolean;
  shell: CheckupShellCopy;
  decision: string;
  onDecisionChange: (value: string) => void;
  /** 自由输入提交：分类在父层完成，本组件不改写一个字。 */
  onFreeSubmit: () => void;
  onPick: (id: PreMortemScenarioId) => void;
  examples: Array<{ id: PreMortemScenarioId; title: string }>;
  hint: string | null;
  onDismissHint: () => void;
}

/**
 * 第一幕：屏幕上只有输入框、一行轮换的例子、四个极简旗舰入口。
 * 没有卡片墙、档案头、证人席统计、编号，也不在第一屏提前铺合规声明。
 * 点例子或提交都只在本页切到第二幕，不做路由跳转。
 */
export function CheckupStart({
  isEn,
  shell,
  decision,
  onDecisionChange,
  onFreeSubmit,
  onPick,
  examples,
  hint,
  onDismissHint,
}: CheckupStartProps) {
  const [promptIndex, setPromptIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const typed = decision.trim();
  const showGhost = typed.length === 0;
  const ordered = useMemo(() => examples.slice(0, 4), [examples]);
  const active = ordered.length > 0 ? ordered[promptIndex % ordered.length] : null;

  useEffect(() => {
    if (!showGhost || ordered.length < 2) return;
    const id = window.setInterval(() => setPromptIndex((prev) => prev + 1), 3200);
    return () => window.clearInterval(id);
  }, [showGhost, ordered.length]);

  function handleStart() {
    if (typed.length >= 2) {
      onFreeSubmit();
      return;
    }
    if (active) onPick(active.id);
  }

  return (
    <main className="ck-start" data-intro="none">
      <div className="ck-start-inner">
        <h1 className="ck-start-title">{shell.entryTitle}</h1>
        <p className="ck-start-sub">{shell.entrySub}</p>

        <div className="ck-start-search">
          <div className="ck-start-input-wrap">
            <input
              ref={inputRef}
              type="text"
              value={decision}
              onChange={(e) => onDecisionChange(e.target.value.slice(0, 80))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleStart();
                }
              }}
              aria-label={isEn ? "Describe your decision" : "描述你打算做的决定"}
              maxLength={80}
              className="ck-start-input"
            />
            {showGhost && active && (
              <div aria-hidden="true" className="ck-start-ghost-wrap">
                <span key={active.id} className="ck-start-ghost">{shell.entryPlaceholder}</span>
              </div>
            )}
          </div>
          <button type="button" className="ck-start-btn" onClick={handleStart}>
            {shell.entryStart}
          </button>
        </div>

        {showGhost && active && (
          <p className="ck-start-example" aria-hidden="true">
            {active.title}
          </p>
        )}

        {hint && (
          <div className="ck-start-hint">
            <span>{hint}</span>
            <button
              type="button"
              onClick={onDismissHint}
              aria-label={isEn ? "Dismiss" : "关闭提示"}
              className="ck-start-hint-close"
            >
              ×
            </button>
          </div>
        )}

        <div className="ck-start-picks">
          <span className="ck-start-picks-label">{shell.entryExamples}</span>
          <div className="ck-start-chips" role="group" aria-label={shell.entryExamples}>
            {ordered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ck-start-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(item.id);
                }}
              >
                {item.title}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
