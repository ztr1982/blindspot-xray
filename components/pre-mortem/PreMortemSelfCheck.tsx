"use client";

import React from "react";
import type {
  SelfCheckQuestion,
  SelfCheckSelection,
} from "./pre-mortem-types";

export interface PreMortemSelfCheckProps {
  questions: SelfCheckQuestion[];
  selection: SelfCheckSelection;
  notes: Record<string, string>;
  isEn: boolean;
  onSelect: (dimension: string, optionId: string) => void;
  onNote: (dimension: string, value: string) => void;
  onStart: () => void;
  onSkipToDefaults: () => void;
  onBack: () => void;
}

/**
 * 起飞前 · 自己问自己。
 * 零摩擦设计：每题自带默认态，右上常驻「直接按默认开验」。
 */
export function PreMortemSelfCheck({
  questions,
  selection,
  notes,
  isEn,
  onSelect,
  onNote,
  onStart,
  onSkipToDefaults,
  onBack,
}: PreMortemSelfCheckProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="pm-section-title">
            <span aria-hidden="true">🧭</span>
            {isEn ? "Before takeoff · ask yourself" : "起飞前 · 自己问自己"}
          </h2>
          <p className="pm-hint" style={{ marginTop: 3 }}>
            {isEn
              ? "Three blunt questions. Your answers only adjust how loudly the risks below will shout."
              : "三句直白的话。你的回答只会调整后面那些雷的音量。"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="pm-btn pm-btn-ghost" onClick={onBack}>
            {isEn ? "← Back" : "← 返回"}
          </button>
          <button type="button" className="pm-btn pm-btn-primary" onClick={onSkipToDefaults}>
            {isEn ? "Start with defaults →" : "直接按默认开验 →"}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {questions.map((q, qi) => {
          const active = selection[q.dimension] || q.defaultOptionId;
          return (
            <div key={q.dimension} className="pm-question pm-rise" style={{ animationDelay: `${qi * 40}ms` }}>
              <div className="pm-question-prompt">{isEn ? q.prompt.en || q.prompt.zh : q.prompt.zh}</div>
              <div className="pm-pills" role="group" aria-label={isEn ? q.prompt.en : q.prompt.zh}>
                {q.options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="pm-pill"
                    data-active={active === option.id ? "true" : "false"}
                    aria-pressed={active === option.id}
                    onClick={() => onSelect(q.dimension, option.id)}
                  >
                    {isEn ? option.label.en || option.label.zh : option.label.zh}
                  </button>
                ))}
              </div>
              <input
                className="pm-note-input"
                value={notes[q.dimension] || ""}
                onChange={(e) => onNote(q.dimension, e.target.value.slice(0, 60))}
                placeholder={
                  isEn ? "One more line (optional)" : "还有一句想补充的？（可留空）"
                }
                aria-label={isEn ? "Optional note" : "可选的补充说明"}
                maxLength={60}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="pm-hint">
          {isEn
            ? "Realtime analysis runs in the background while you answer."
            : "你答题的这段时间，后面的检索与推演正在后台跑。"}
        </p>
        <button type="button" className="pm-btn pm-btn-primary" onClick={onStart}>
          {isEn ? "Run the pre-mortem →" : "开始验尸 →"}
        </button>
      </div>
    </div>
  );
}
