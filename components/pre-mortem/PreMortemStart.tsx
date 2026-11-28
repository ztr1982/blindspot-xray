"use client";

import React from "react";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import type { ScenarioCardMeta } from "./pre-mortem-evidence";
import { SCENARIO_ORDER, accentClassOf } from "./pre-mortem-scenarios";

export interface PreMortemStartProps {
  cards: ScenarioCardMeta[];
  isEn: boolean;
  decision: string;
  onDecisionChange: (value: string) => void;
  onPick: (id: PreMortemScenarioId) => void;
  onFreeSubmit: () => void;
  classifying: boolean;
  liveHint: string | null;
  onDismissHint: () => void;
}

export function PreMortemStart({
  cards,
  isEn,
  decision,
  onDecisionChange,
  onPick,
  onFreeSubmit,
  classifying,
  liveHint,
  onDismissHint,
}: PreMortemStartProps) {
  const disabled = decision.trim().length < 2 || classifying;

  return (
    <div className="space-y-4">
      {liveHint && (
        <div className="pm-banner" data-tone="warn">
          <div className="flex items-start justify-between gap-3">
            <span>{liveHint}</span>
            <button
              type="button"
              onClick={onDismissHint}
              className="pm-link"
              style={{ background: "transparent", border: 0, cursor: "pointer" }}
              aria-label={isEn ? "Dismiss" : "关闭提示"}
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div>
        <h2 className="pm-section-title">
          <span aria-hidden="true">🔬</span>
          {isEn ? "Pick a premortem script" : "选一份王牌剧本"}
        </h2>
        <p className="pm-hint" style={{ marginTop: 3 }}>
          {isEn
            ? "Four real Zhihu dilemmas, each already cross-checked against public summaries. Zero wait, zero network."
            : "四道真实知乎纠结题，证据全部来自已核验的公开摘要。点开即进，不联网。"}
        </p>
      </div>

      <div className="pm-cards">
        {SCENARIO_ORDER.map((id, i) => {
          const card = cards.find((c) => c.id === id);
          if (!card) return null;
          return (
            <button
              key={id}
              type="button"
              className={`pm-card pm-rise ${accentClassOf(id)}`}
              style={{ animationDelay: `${i * 45}ms` }}
              onClick={() => onPick(id)}
            >
              <span className="pm-card-index">
                {String(i + 1).padStart(2, "0")} · PM-{id.slice(0, 4).toUpperCase()}
              </span>
              <span className="pm-card-title">{card.title}</span>
              <span className="pm-card-time">
                {card.timeLabels.map((label, idx) => (
                  <span key={label + idx} className="pm-card-time-row">
                    <span className="pm-card-time-dot" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </span>
              <span className="pm-card-foot">
                <span>
                  {isEn
                    ? `${card.timeLabels.length} stages · ${card.riskCount} risks`
                    : `${card.timeLabels.length} 站 · ${card.riskCount} 颗雷`}
                </span>
                <span>
                  {isEn
                    ? `${card.summaryCount} summaries`
                    : `${card.summaryCount} 条摘要`}
                </span>
                {card.topAuthor && (
                  <span>
                    {card.topAuthor}
                    {typeof card.topVotes === "number" ? ` ${card.topVotes} 赞` : ""}
                  </span>
                )}
              </span>
              <span className="pm-card-cta">
                {isEn ? "Start →" : "开验 ▸"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pm-freeform">
        <span aria-hidden="true" style={{ fontSize: 14 }}>✍️</span>
        <input
          className="pm-input"
          value={decision}
          onChange={(e) => onDecisionChange(e.target.value.slice(0, 80))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !disabled) onFreeSubmit();
          }}
          placeholder={
            isEn
              ? "I'm about to… (e.g. quit and study full-time for half a year)"
              : "我打算做的一个决定……（例如：裸辞脱产备考半年）"
          }
          aria-label={isEn ? "Describe your decision" : "描述你打算做的决定"}
          maxLength={80}
        />
        <button
          type="button"
          className="pm-btn pm-btn-primary"
          onClick={onFreeSubmit}
          disabled={disabled}
        >
          {classifying
            ? isEn
              ? "Checking…"
              : "正在归类…"
            : isEn
              ? "Run pre-mortem"
              : "开始验尸"}
        </button>
      </div>
      <p className="pm-hint">
        {isEn
          ? "Input is classified locally first: a close match jumps straight into a verified script, otherwise a live pass runs."
          : "输入先在本地归类：贴近某份剧本就直接秒开，差得远才走实时检索。"}
      </p>
    </div>
  );
}
