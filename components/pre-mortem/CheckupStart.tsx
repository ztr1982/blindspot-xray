"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import type { CheckupShellCopy } from "./checkup-schema";
import "./checkup.css";
import { ConstructFork } from "./ConstructFork";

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

type StartIntroMode = "full" | "quick" | "none";

let hasPlayedCheckupStartIntro = false;
const CHECKUP_START_INTRO_KEY = "ck_start_intro_seen_v1";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function splitHeadline(
  title: string,
  isEn: boolean,
): { leading: string; accent: string | null } {
  const sep = isEn ? ", " : "，";
  const idx = title.indexOf(sep);
  if (idx === -1) return { leading: title, accent: null };
  return {
    leading: title.slice(0, idx + sep.length),
    accent: title.slice(idx + sep.length),
  };
}

function splitCtaLabel(label: string): { text: string; arrow: string | null } {
  const match = label.match(/^(.*?)(\s*→)$/);
  if (!match) return { text: label, arrow: null };
  return { text: match[1], arrow: match[2] };
}

function ScenarioGlyph({ id }: { id: PreMortemScenarioId }) {
  switch (id) {
    case "kaoyan_2026":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 7.5 10 4l7.5 3.5L10 11 2.5 7.5Z" />
          <path d="M5.5 9.2v4.1c0 1.3 2 2.4 4.5 2.4s4.5-1.1 4.5-2.4V9.2" />
          <path d="M17.5 7.8v4.7" />
        </svg>
      );
    case "city_tier_2026":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 16.5V8.5h4.5v8" />
          <path d="M8 16.5V4.5h5v12" />
          <path d="M13 16.5v-6h3.5v6" />
          <path d="M2 16.5h16" />
          <path d="M10.5 7.5v.01M10.5 10.5v.01M5.75 11.5v.01" />
        </svg>
      );
    case "resign_2026":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="6.5" width="14" height="9.5" rx="2.2" />
          <path d="M7.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7" />
          <path d="M3.2 10.6h13.6" />
        </svg>
      );
    case "house_buy_2026":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.2 9.5 10 3.8l6.8 5.7" />
          <path d="M5 8.2v7.8c0 .4.3.7.7.7h8.6c.4 0 .7-.3.7-.7V8.2" />
          <path d="M8.5 16.7v-4.2c0-.4.3-.7.7-.7h1.6c.4 0 .7.3.7.7v4.2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 15V8.5a3.5 3.5 0 0 1 3.5-3.5h6" />
          <path d="M12.5 2.8 15 5l-2.5 2.2" />
          <circle cx="5" cy="15.5" r="1.5" />
        </svg>
      );
  }
}

/**
 * 第一幕：居中对话室 × 2×2 轻质感场景卡（遵循 Stitch 暖纸编辑风视觉稿）。
 * 屏幕上只有三点对话节奏标、大标题与单行副标题、悬浮搜索舱（轮换示例内置占位）、四个极简场景卡。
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
  const [isFocused, setIsFocused] = useState(false);
  const [intro, setIntro] = useState<StartIntroMode>(() =>
    hasPlayedCheckupStartIntro ? "quick" : "full",
  );
  const introResolvedRef = useRef<StartIntroMode | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const typed = decision.trim();
  const showGhost = typed.length === 0;
  const ordered = useMemo(() => examples.slice(0, 4), [examples]);
  const active = ordered.length > 0 ? ordered[promptIndex % ordered.length] : null;
  const { leading: titleLeading, accent: titleAccent } = splitHeadline(
    shell.entryTitle,
    isEn,
  );
  const cta = splitCtaLabel(shell.entryStart);

  useIsomorphicLayoutEffect(() => {
    const mql = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mql?.matches) {
      introResolvedRef.current = "none";
      setIntro("none");
    } else if (introResolvedRef.current === null) {
      let playedBefore = hasPlayedCheckupStartIntro;
      if (!playedBefore) {
        try {
          playedBefore =
            window.sessionStorage.getItem(CHECKUP_START_INTRO_KEY) === "1";
        } catch {
          // Ignore storage errors in restricted environments
        }
      }

      if (playedBefore) {
        hasPlayedCheckupStartIntro = true;
        introResolvedRef.current = "quick";
        setIntro("quick");
      } else {
        hasPlayedCheckupStartIntro = true;
        introResolvedRef.current = "full";
        try {
          window.sessionStorage.setItem(CHECKUP_START_INTRO_KEY, "1");
        } catch {
          // Ignore storage write errors
        }
      }
    }

    if (!mql) return;
    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIntro("none");
    };
    mql.addEventListener("change", handleMotionChange);
    return () => mql.removeEventListener("change", handleMotionChange);
  }, []);

  useEffect(() => {
    if (!showGhost || ordered.length < 2) return;
    const id = window.setInterval(
      () => setPromptIndex((prev) => prev + 1),
      3200,
    );
    return () => window.clearInterval(id);
  }, [showGhost, ordered.length]);

  function handleStart() {
    if (typed.length >= 2) {
      onFreeSubmit();
      return;
    }
    if (active) onPick(active.id);
  }

  const placeholderText = active
    ? isEn
      ? `e.g. ${active.title}`
      : `例如：${active.title}`
    : shell.entryPlaceholder;

  return (
    <main
      className="ck-start"
      data-intro={intro}
      data-focused={isFocused ? "true" : "false"}
    >
      {/* 居中柔和聚光光晕，随搜索框聚焦聚拢 */}
      <div className="ck-start-ambient" aria-hidden="true">
        {/* 构成主义岔路：从左下伸入、在画面中部清楚分叉 */}
        <ConstructFork instant={intro !== "full"} />
        {/* 内容纱幕：带子只在四周露出，正文处退到背后 */}
        <div className="ck-fork-scrim" />
        <div className="ck-start-glow" />
        <div className="ck-start-grid-bg" />
      </div>

      <div className="ck-start-inner">
        {/* 顶部三点对话节奏标 */}
        <div className="ck-rhythm" aria-hidden="true">
          <span className="ck-rhythm-pill">
            <span className="ck-rhythm-dot" style={{ "--dot-i": 0 } as React.CSSProperties} />
            <span className="ck-rhythm-link" />
            <span className="ck-rhythm-dot" style={{ "--dot-i": 1 } as React.CSSProperties} />
            <span className="ck-rhythm-link" />
            <span className="ck-rhythm-dot" style={{ "--dot-i": 2 } as React.CSSProperties} />
          </span>
        </div>

        {/* 大标题与克制副标题 */}
        <h1 className="ck-start-title">
          <span className="ck-title-lead">{titleLeading}</span>
          {titleAccent && <span className="ck-title-accent">{titleAccent}</span>}
        </h1>
        <p className="ck-start-sub">{shell.entrySub}</p>

        {/* 悬浮搜索舱：内置轮换示例占位 */}
        <div className="ck-start-search-wrap">
          <div className="ck-start-search">
            <div className="ck-search-beam" aria-hidden="true" />
            <span className="ck-search-icon" aria-hidden="true">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4.5 14.2 3.2 17l3.2-.9A6.8 6.8 0 1 0 3.3 10c0 1.5.4 3 1.2 4.2Z" />
                <path d="M7.8 9.9h.01M10 9.9h.01M12.2 9.9h.01" strokeWidth="2.1" />
              </svg>
            </span>
            <div className="ck-start-input-wrap">
              <input
                ref={inputRef}
                type="text"
                value={decision}
                onChange={(e) => onDecisionChange(e.target.value.slice(0, 80))}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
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
              {showGhost && (
                <div aria-hidden="true" className="ck-start-ghost-wrap">
                  <span key={active?.id ?? "fallback"} className="ck-start-ghost">
                    {placeholderText}
                  </span>
                </div>
              )}
            </div>
            <button type="button" className="ck-start-btn" onClick={handleStart}>
              <span>{cta.text}</span>
              {cta.arrow && (
                <span className="ck-btn-arrow" aria-hidden="true">
                  {cta.arrow}
                </span>
              )}
            </button>
          </div>
        </div>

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

        {/* 四个极简场景卡：2×2 对称网格 */}
        <div className="ck-start-picks">
          <div className="ck-start-picks-head">
            <span className="ck-start-picks-rule" aria-hidden="true" />
            <span className="ck-start-picks-label">{shell.entryExamples}</span>
            <span className="ck-start-picks-rule" aria-hidden="true" />
          </div>

          <div
            className="ck-start-grid"
            role="group"
            aria-label={shell.entryExamples}
          >
            {ordered.map((item, idx) => {
              const diagIndex = (idx % 2) + Math.floor(idx / 2);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="ck-start-card"
                  style={{ "--card-i": diagIndex } as React.CSSProperties}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick(item.id);
                  }}
                >
                  <span className="ck-card-icon" aria-hidden="true">
                    <ScenarioGlyph id={item.id} />
                  </span>
                  <span className="ck-card-title">{item.title}</span>
                  <span className="ck-card-arrow" aria-hidden="true">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M6 3.5 10.5 8 6 12.5" />
                    </svg>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="ck-start-foot">{shell.entryFoot}</p>
      </div>
    </main>
  );
}
