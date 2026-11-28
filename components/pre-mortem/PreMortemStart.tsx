"use client";

import React, { useMemo, useState } from "react";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import type { ScenarioCardMeta } from "./pre-mortem-evidence";
import { SCENARIO_ORDER } from "./pre-mortem-scenarios";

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

/** 四张卡的错落偏移，模仿首页右侧堆叠卡。 */
const SLOT_OFFSET: readonly string[] = [
  "lg:mr-14",
  "lg:ml-14 lg:-mt-2",
  "lg:ml-2 lg:mr-10 lg:-mt-2",
  "lg:ml-10 lg:mr-1 lg:-mt-2",
];

const DOT_CLASS: Record<PreMortemScenarioId, string> = {
  kaoyan_2026: "bg-[#0066FF]",
  city_tier_2026: "bg-emerald-500",
  ai_coding_2026: "bg-indigo-500",
  stay_up_late_2026: "bg-amber-500",
};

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
  const [activeCardId, setActiveCardId] = useState<PreMortemScenarioId | null>(null);
  const disabled = decision.trim().length < 2 || classifying;

  const ordered = useMemo(
    () =>
      SCENARIO_ORDER.map((id) => cards.find((card) => card.id === id)).filter(
        (card): card is ScenarioCardMeta => Boolean(card),
      ),
    [cards],
  );

  return (
    <main
      data-intro="none"
      className="xh-stage relative isolate flex flex-1 flex-col justify-center overflow-hidden px-5 pb-5 pt-7 sm:px-8 sm:pb-6 sm:pt-10 lg:px-10"
    >
      <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-9 pb-4 sm:pb-7 lg:grid-cols-12 lg:gap-12">
        {/* ── 左栏：标题 + 副标题 + 输入条 ── */}
        <section className="text-left lg:col-span-7">
          <h1 className="xh-hero-title text-[28px] font-extrabold leading-[1.22] tracking-tight sm:text-[40px] xl:text-[46px]">
            <span className="xh-line">
              <span className="xh-line-inner" style={{ "--line-d": "0ms" } as React.CSSProperties}>
                {isEn ? "Before you commit," : "动手之前，"}
              </span>
            </span>
            <span className="xh-line">
              <span
                className="xh-line-inner"
                style={{ "--line-d": "260ms" } as React.CSSProperties}
              >
                {isEn ? (
                  <>
                    see where it{" "}
                    <span className="xh-highlight-word">
                      breaks first
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 180 18"
                        preserveAspectRatio="none"
                        className="xh-brush-arc"
                      >
                        <path pathLength={1} d="M4 13.5 C 46 5.5, 132 4.5, 176 12" />
                      </svg>
                    </span>
                    .
                  </>
                ) : (
                  <>
                    先看看它会
                    <span className="xh-highlight-word">
                      崩在哪一步
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 180 18"
                        preserveAspectRatio="none"
                        className="xh-brush-arc"
                      >
                        <path pathLength={1} d="M4 13.5 C 46 5.5, 132 4.5, 176 12" />
                      </svg>
                    </span>
                    ？
                  </>
                )}
              </span>
            </span>
          </h1>

          <p className="xh-reveal mt-4 max-w-lg text-sm leading-relaxed text-[#5E5A53] sm:text-base dark:text-[#94a3b8]">
            {isEn
              ? "Four verified scripts — or just describe your own decision. Three milestones, each with the real cost someone already paid."
              : "四道已验剧本，或直接说你的决定。三段推演，逐条亮出别人已经付掉的代价。"}
          </p>

          {/* 输入条：沿用首页搜索条的形态 */}
          <div className="xh-reveal mt-6 w-full max-w-xl text-left sm:mt-7">
            <div className="flex items-center gap-2 rounded-2xl border border-[#DFDDD3] bg-white p-1.5 shadow-sm transition-all focus-within:border-[#0066FF] focus-within:ring-4 focus-within:ring-[#0066FF]/10 dark:border-[#334155] dark:bg-[#131c31]">
              <input
                type="text"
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
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] placeholder:text-[#8A867E] focus:outline-none sm:text-[15px] dark:text-[#f1f5f9] dark:placeholder:text-[#64748b]"
              />
              <button
                type="button"
                onClick={onFreeSubmit}
                disabled={disabled}
                className="shrink-0 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0052CC] disabled:cursor-default disabled:opacity-55 sm:px-5 sm:text-sm"
              >
                {classifying
                  ? isEn
                    ? "Checking…"
                    : "正在归类…"
                  : isEn
                    ? "Run it →"
                    : "帮我验一验 →"}
              </button>
            </div>

            {liveHint ? (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-[#DFDDD3] bg-white/70 px-3 py-2 text-[11.5px] leading-relaxed text-[#5E5A53] dark:border-[#334155] dark:bg-[#131c31]/70 dark:text-[#94a3b8]">
                <span>{liveHint}</span>
                <button
                  type="button"
                  onClick={onDismissHint}
                  aria-label={isEn ? "Dismiss" : "关闭提示"}
                  className="shrink-0 text-[#8A867E] transition-colors hover:text-[#0066FF]"
                >
                  ×
                </button>
              </div>
            ) : (
              <p className="mt-3 text-[11.5px] leading-relaxed text-[#8A867E] dark:text-[#64748b]">
                {isEn
                  ? "Input is classified locally first: a close match opens a verified script instantly."
                  : "输入先在本地归类：贴近某份剧本就直接秒开，差得远才走实时检索。"}
              </p>
            )}
          </div>
        </section>

        {/* ── 右栏：四份剧本，错落堆叠 ── */}
        <aside className="lg:col-span-5">
          <div
            role="region"
            aria-label={isEn ? "Verified pre-mortem scripts" : "已验证的验尸剧本"}
            data-has-active={activeCardId ? "true" : "false"}
            onMouseLeave={() => setActiveCardId(null)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setActiveCardId(null);
              }
            }}
            className="xh-stack-group relative mx-auto flex w-full max-w-[468px] flex-col gap-3 lg:ml-auto lg:mr-0 lg:gap-0"
          >
            {ordered.map((card, idx) => {
              const isExpanded = activeCardId === card.id;
              const isDimmed = activeCardId !== null && !isExpanded;
              return (
                <div
                  key={card.id}
                  data-slot={idx % 3}
                  data-active={isExpanded ? "true" : "false"}
                  data-dimmed={isDimmed ? "true" : "false"}
                  className={`xh-stack-slot relative ${SLOT_OFFSET[idx] ?? ""}`}
                  style={{ zIndex: 30 - idx * 10 }}
                >
                  <button
                    type="button"
                    data-expanded={isExpanded ? "true" : "false"}
                    aria-expanded={isExpanded}
                    onMouseEnter={() => setActiveCardId(card.id)}
                    onFocus={() => setActiveCardId(card.id)}
                    onClick={() => onPick(card.id)}
                    className="xh-stack-card group block w-full rounded-2xl px-5 py-4 text-left focus:outline-none"
                  >
                    {/* 顶部元信息 */}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="xh-stack-meta flex min-w-0 items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASS[card.id]}`}
                        />
                        <span className="truncate font-medium">
                          {isEn ? "Zhihu Summary" : "知乎摘要"}
                          {card.topAuthor ? ` · ${card.topAuthor}` : ""}
                          {typeof card.topVotes === "number"
                            ? isEn
                              ? ` · ${card.topVotes} upvotes`
                              : ` · ${card.topVotes} 赞同`
                            : ""}
                        </span>
                      </div>
                      <span className="xh-stack-count shrink-0 font-mono text-[10.5px] tabular-nums">
                        {isEn
                          ? `${card.timeLabels.length} stages · ${card.riskCount} risks`
                          : `${card.timeLabels.length} 站 · ${card.riskCount} 颗雷`}
                      </span>
                    </div>

                    {/* 剧本标题 */}
                    <h2 className="xh-stack-title mt-2.5 text-[16px] font-extrabold leading-snug tracking-tight sm:text-[17px]">
                      {card.title}
                    </h2>

                    {/* 收起的提示行 */}
                    <div
                      data-hidden={isExpanded ? "true" : "false"}
                      className="xh-stack-rest-cue mt-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate">
                        {isEn ? "Time scale · " : "时间刻度 · "}
                        {card.timeLabels[0]}
                      </span>
                      <span className="xh-stack-peek shrink-0 font-medium">
                        {isEn ? "Hover for stages ▾" : "悬停看阶段 ▾"}
                      </span>
                    </div>

                    {/* 展开的细节 */}
                    <div data-expanded={isExpanded ? "true" : "false"} className="xh-stack-expand">
                      <div className="xh-stack-expand-inner">
                        <div className="pt-3">
                          <div className="xh-stack-quote text-[12.5px] leading-[1.6]">
                            {card.timeLabels.map((label, i) => (
                              <div key={label + i} className="flex items-start gap-1.5">
                                <span className="xh-stack-count shrink-0 font-mono text-[10px] tabular-nums">
                                  {String(i + 1).padStart(2, "0")}
                                </span>
                                <span>{label}</span>
                              </div>
                            ))}
                          </div>

                          <div className="xh-stack-premise-slab mt-2.5 rounded-xl px-3 py-2">
                            <div className="xh-stack-premise-eyebrow text-[10.5px] font-semibold">
                              {isEn ? "Verbatim-checked evidence" : "逐字校验过的证人席"}
                            </div>
                            <div className="xh-stack-premise-text mt-0.5 text-[12px] font-semibold">
                              {isEn
                                ? `${card.summaryCount} summaries · ${card.riskCount} risks · cost side`
                                : `${card.summaryCount} 条摘要 · ${card.riskCount} 颗雷 · 含代价侧`}
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="xh-demo-cta inline-flex items-center gap-1 text-xs font-semibold">
                              {isEn ? "Run pre-mortem →" : "开验 →"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      <footer className="relative z-10 mt-5 px-2 text-center text-[11px] text-[#8A867E] dark:text-[#64748b]">
        {isEn
          ? "Everything above is a summary of public Zhihu answers, checkable line by line."
          : "以上内容均基于知乎公开回答摘要，可逐条核对"}
      </footer>
    </main>
  );
}
