"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CheckupShellCopy } from "./checkup-schema";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import type { XRayToRehearsalContext } from "./rehearsal-bridge";
import { DecisionRoadScene } from "./DecisionRoadScene";
import { PRE_MORTEM_ENTRY_GUIDE_COPY } from "../xray/tour-configs";
import styles from "./RoadCheckupStart.module.css";

interface RoadCheckupStartProps {
  isEn: boolean;
  shell: CheckupShellCopy;
  decision: string;
  onDecisionChange: (value: string) => void;
  onFreeSubmit: () => void;
  onPick: (id: PreMortemScenarioId) => void;
  examples: Array<{ id: PreMortemScenarioId; title: string }>;
  hint: string | null;
  onDismissHint: () => void;
  importedMemories?: readonly XRayToRehearsalContext[];
  onPickImportedMemory?: (ctx: XRayToRehearsalContext) => void;
}

type RoadIntroMode = "full" | "quick" | "none";

let hasPlayedRoadIntroInMemory = false;
const ROAD_INTRO_KEY = "xray_road_entry_intro_played_v1";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function ExampleIcon({ id }: { id: PreMortemScenarioId }) {
  const paths: Record<PreMortemScenarioId, React.ReactNode> = {
    kaoyan_2026: (
      <>
        <path d="m2 8 10-5 10 5-10 5L2 8Z" />
        <path d="M6 10v6c3 3 9 3 12 0v-6M22 8v8" />
      </>
    ),
    city_tier_2026: (
      <>
        <path d="M3 21V9h6v12M9 21V3h7v18M16 21V11h5v10M1 21h22" />
        <path d="M12 7h1M12 11h1M5 13h1" />
      </>
    ),
    resign_2026: (
      <>
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12c5 3 13 3 18 0M10 14h4" />
      </>
    ),
    house_buy_2026: (
      <>
        <path d="m2 11 10-8 10 8M5 9v12h14V9M9 21v-8h6v8" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[id]}
    </svg>
  );
}

/** An independent entry surface; the questions and classification remain in the parent. */
export function RoadCheckupStart({
  isEn,
  shell,
  decision,
  onDecisionChange,
  onFreeSubmit,
  onPick,
  examples,
  hint,
  onDismissHint,
  importedMemories = [],
  onPickImportedMemory,
}: RoadCheckupStartProps) {
  const [promptIndex, setPromptIndex] = useState(0);
  const [settled, setSettled] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [departing, setDeparting] = useState(false);
  const [shortInputError, setShortInputError] = useState(false);
  const [introMode, setIntroMode] = useState<RoadIntroMode>(() =>
    hasPlayedRoadIntroInMemory ? "quick" : "full",
  );
  const introResolvedRef = useRef<RoadIntroMode | null>(null);
  const pageRef = useRef<HTMLElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const departureRef = useRef<(() => void) | null>(null);
  const departureTimerRef = useRef<number | null>(null);

  const ordered = useMemo(() => examples.slice(0, 4), [examples]);
  const promptSlides = useMemo(() => {
    const guideText = isEn
      ? PRE_MORTEM_ENTRY_GUIDE_COPY.rotatingPrompt.en
      : PRE_MORTEM_ENTRY_GUIDE_COPY.rotatingPrompt.zh;
    const exampleSlides = ordered.map((ex) => ({
      key: ex.id,
      text: isEn ? `e.g. ${ex.title}` : `例如：${ex.title}`,
      targetId: ex.id,
    }));
    return [
      { key: "guide-prompt", text: guideText, targetId: ordered[0]?.id ?? null },
      ...exampleSlides,
    ];
  }, [ordered, isEn]);
  const activeSlide = promptSlides.length
    ? promptSlides[promptIndex % promptSlides.length]
    : null;
  const active =
    (activeSlide?.targetId
      ? ordered.find((item) => item.id === activeSlide.targetId)
      : null) ??
    ordered[0] ??
    null;
  const typed = decision.trim();
  const validationHint = shortInputError
    ? isEn
      ? "Please enter at least 2 characters to describe your decision."
      : "请至少输入 2 个有效字，描述你打算做的决定。"
    : null;
  const separator = shell.entryTitle.indexOf(isEn ? "," : "，");
  const lead = separator < 0 ? shell.entryTitle : shell.entryTitle.slice(0, separator + 1);
  const nextLine = separator < 0 ? "" : shell.entryTitle.slice(separator + 1).trim();
  const rawAccentAt = isEn ? nextLine.indexOf("where") : nextLine.indexOf("会");
  const accentAt = rawAccentAt >= 0 ? rawAccentAt : nextLine.indexOf("崩");
  const secondPrefix = accentAt > 0 ? nextLine.slice(0, accentAt) : "";
  const accentText = nextLine ? nextLine.slice(Math.max(0, accentAt)) : "";

  const finishDeparture = useCallback(() => {
    const commit = departureRef.current;
    if (!commit) return;
    departureRef.current = null;
    if (departureTimerRef.current !== null) window.clearTimeout(departureTimerRef.current);
    departureTimerRef.current = null;
    commit();
  }, []);

  useEffect(
    () => () => {
      if (departureTimerRef.current !== null) window.clearTimeout(departureTimerRef.current);
      departureRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (reduced && departing) finishDeparture();
  }, [reduced, departing, finishDeparture]);

  function depart(commit: () => void) {
    if (departureRef.current || departing) return;
    setSettled(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commit();
      return;
    }
    departureRef.current = commit;
    setDeparting(true);
    pageRef.current?.focus({ preventScroll: true });
    // A clock fallback also completes the transition if CSS events are suppressed.
    departureTimerRef.current = window.setTimeout(finishDeparture, 2100);
  }

  useIsomorphicLayoutEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateReduced = () => {
      setReduced(media.matches);
      if (media.matches) setIntroMode("none");
    };

    if (media.matches) {
      setReduced(true);
      introResolvedRef.current = "none";
      setIntroMode("none");
    } else if (introResolvedRef.current === null) {
      let playedBefore = hasPlayedRoadIntroInMemory;
      if (!playedBefore) {
        try {
          playedBefore = window.sessionStorage.getItem(ROAD_INTRO_KEY) === "1";
        } catch {
          // Ignore storage read errors in restricted environments
        }
      }

      if (playedBefore) {
        hasPlayedRoadIntroInMemory = true;
        introResolvedRef.current = "quick";
        setIntroMode("quick");
      } else {
        hasPlayedRoadIntroInMemory = true;
        introResolvedRef.current = "full";
        setIntroMode("full");
        try {
          window.sessionStorage.setItem(ROAD_INTRO_KEY, "1");
        } catch {
          // Ignore storage write errors
        }
      }
    }

    media.addEventListener("change", updateReduced);
    return () => media.removeEventListener("change", updateReduced);
  }, []);

  useEffect(() => {
    const page = pageRef.current;
    const frame = tiltRef.current;
    if (!page || !frame || reduced || departing) return;
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let bounds = page.getBoundingClientRect();
    let raf: number | null = null;
    let previousTime = 0;
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0;

    // Only compositor transforms change. Pointer movement never re-renders React
    // or animates text shadows / the full-screen SVG filters.
    const tick = (now: number) => {
      const delta = previousTime ? Math.min(now - previousTime, 64) : 16;
      previousTime = now;
      const blend = 1 - Math.exp(-delta / 95);
      x += (targetX - x) * blend;
      y += (targetY - y) * blend;
      const done = Math.abs(targetX - x) + Math.abs(targetY - y) < 0.008;
      if (done) {
        x = targetX;
        y = targetY;
      }
      frame.style.setProperty("--tilt-rx", `${x.toFixed(3)}deg`);
      frame.style.setProperty("--tilt-ry", `${y.toFixed(3)}deg`);
      if (done) {
        raf = null;
        previousTime = 0;
        delete frame.dataset.tilting;
      } else raf = window.requestAnimationFrame(tick);
    };
    const queue = () => {
      if (raf !== null) return;
      frame.dataset.tilting = "true";
      raf = window.requestAnimationFrame(tick);
    };
    const reset = () => {
      targetX = 0;
      targetY = 0;
      queue();
    };
    const move = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        !pointer.matches ||
        page.querySelector("input:focus")
      ) {
        reset();
        return;
      }
      const nx = Math.max(
        -1,
        Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1),
      );
      const ny = Math.max(
        -1,
        Math.min(1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1),
      );
      targetX = -ny * 1.6;
      targetY = nx * 2.2;
      queue();
    };
    const resize = new ResizeObserver(() => {
      bounds = page.getBoundingClientRect();
      reset();
    });
    resize.observe(page);
    page.addEventListener("pointermove", move);
    page.addEventListener("pointerleave", reset);
    page.addEventListener("pointercancel", reset);
    page.addEventListener("focusin", reset);
    window.addEventListener("blur", reset);
    pointer.addEventListener("change", reset);
    return () => {
      if (raf !== null) window.cancelAnimationFrame(raf);
      resize.disconnect();
      page.removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", reset);
      page.removeEventListener("pointercancel", reset);
      page.removeEventListener("focusin", reset);
      window.removeEventListener("blur", reset);
      pointer.removeEventListener("change", reset);
      frame.style.removeProperty("--tilt-rx");
      frame.style.removeProperty("--tilt-ry");
      delete frame.dataset.tilting;
    };
  }, [reduced, departing]);

  useEffect(() => {
    if (typed || promptSlides.length < 2 || reduced || departing) return;
    const timer = window.setInterval(
      () => setPromptIndex((index) => index + 1),
      4200,
    );
    return () => window.clearInterval(timer);
  }, [typed, promptSlides.length, reduced, departing]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (composingRef.current || departureRef.current || departing) return;
    setSettled(true);
    if (typed.length >= 2) {
      setShortInputError(false);
      depart(onFreeSubmit);
    } else if (typed.length === 0 && active) {
      setShortInputError(false);
      depart(() => onPick(active.id));
    } else {
      setShortInputError(true);
      inputRef.current?.focus();
    }
  }

  const placeholder = activeSlide?.text ?? shell.entryPlaceholder;

  return (
    <main
      ref={pageRef}
      className={styles.page}
      tabIndex={-1}
      data-road-entry
      data-intro={introMode}
      data-phase={departing ? "departing" : "entry"}
      data-hint={hint || validationHint ? "true" : "false"}
      aria-busy={departing}
      data-settled={settled || reduced ? "true" : "false"}
      data-locale={isEn ? "en" : "zh"}
      onFocusCapture={() => setSettled(true)}
    >
      <div className={styles.landscape} aria-hidden="true">
        <DecisionRoadScene
          instant={introMode !== "full" || settled || reduced}
          departing={departing}
        />
      </div>
      <div className={styles.topLight} aria-hidden="true" />

      <div ref={tiltRef} className={styles.tiltFrame} data-tilt-frame>
        <div className={styles.content} inert={departing}>
          <header className={styles.heading}>
            <h1 className={styles.title}>
              <span className={`${styles.titleLead} ${styles.reveal} ${styles.step1}`}>
                {lead}
              </span>
              {nextLine && (
                <span className={styles.titleSecond}>
                  {secondPrefix && (
                    <span className={`${styles.titlePrefix} ${styles.reveal} ${styles.step2}`}>
                      {secondPrefix}
                    </span>
                  )}
                  <span className={`${styles.accent} ${styles.reveal} ${styles.step3}`}>
                    {accentText}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 180 18"
                      preserveAspectRatio="none"
                      className={styles.brushArc}
                    >
                      <path
                        pathLength={1}
                        d="M4 13.5 C 46 5.5, 132 4.5, 176 12"
                      />
                    </svg>
                  </span>
                </span>
              )}
            </h1>
          </header>

          <div className={styles.interaction}>
            <p className={`${styles.guideSubline} ${styles.reveal} ${styles.step4}`}>
              {isEn
                ? PRE_MORTEM_ENTRY_GUIDE_COPY.subline.en
                : PRE_MORTEM_ENTRY_GUIDE_COPY.subline.zh}
            </p>
            <div className={`${styles.formFloat} ${styles.reveal} ${styles.step4}`}>
              <form
                className={styles.form}
                noValidate
                onSubmit={handleSubmit}
                aria-label={isEn ? "Start with a decision" : "从一个决定开始"}
              >
                <span className={styles.searchIcon} aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  >
                    <circle cx="10.5" cy="10.5" r="6.5" />
                    <path d="m16 16 5 5" />
                  </svg>
                </span>
                <div className={styles.inputWrap}>
                  <input
                    ref={inputRef}
                    disabled={departing}
                    className={styles.input}
                    value={decision}
                    onChange={(event) => {
                      if (shortInputError) setShortInputError(false);
                      onDecisionChange(event.target.value.slice(0, 80));
                    }}
                    onCompositionStart={() => {
                      composingRef.current = true;
                    }}
                    onCompositionEnd={() => {
                      composingRef.current = false;
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        (composingRef.current ||
                          event.nativeEvent.isComposing ||
                          event.keyCode === 229)
                      ) {
                        event.preventDefault();
                      }
                    }}
                    type="text"
                    minLength={2}
                    maxLength={80}
                    autoComplete="off"
                    enterKeyHint="go"
                    aria-label={isEn ? "Describe your decision" : "描述你打算做的决定"}
                  />
                  {!decision ? (
                    <span
                      className={styles.placeholder}
                      aria-hidden="true"
                      key={activeSlide?.key ?? "fallback"}
                    >
                      {placeholder}
                    </span>
                  ) : !departing ? (
                    <button
                      type="button"
                      className={styles.clearButton}
                      onClick={() => {
                        onDecisionChange("");
                        inputRef.current?.focus();
                      }}
                      aria-label={isEn ? "Clear input" : "清空问题输入"}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
                <button className={styles.startButton} type="submit" disabled={departing}>
                  <span>{shell.entryStart.replace(/\s*→\s*$/, "")}</span>
                  <span aria-hidden="true" className={styles.startArrow}>
                    →
                  </span>
                </button>
              </form>
            </div>

            {validationHint && (
              <div className={`${styles.hint} ${styles.reveal} ${styles.step4}`} role="alert">
                <span>{validationHint}</span>
                <button
                  type="button"
                  onClick={() => setShortInputError(false)}
                  aria-label={isEn ? "Dismiss" : "关闭提示"}
                >
                  ×
                </button>
              </div>
            )}

            {hint && (
              <div className={`${styles.hint} ${styles.reveal} ${styles.step4}`} role="status">
                <span>{hint}</span>
                <button
                  type="button"
                  onClick={onDismissHint}
                  aria-label={isEn ? "Dismiss" : "关闭提示"}
                >
                  ×
                </button>
              </div>
            )}

            <section className={styles.examples} aria-label={shell.entryExamples}>
              <div className={styles.exampleGrid}>
                {ordered.map((example, index) => (
                  <button
                    className={`${styles.example} ${styles.reveal}`}
                    style={{ "--example-index": index } as React.CSSProperties}
                    key={example.id}
                    type="button"
                    data-road-card={example.id}
                    disabled={departing}
                    onClick={() => depart(() => onPick(example.id))}
                  >
                    <span className={styles.exampleIcon} aria-hidden="true">
                      <ExampleIcon id={example.id} />
                    </span>
                    <span className={styles.exampleTitle}>{example.title}</span>
                    <span className={styles.exampleArrow} aria-hidden="true">
                      →
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {importedMemories.length > 0 && onPickImportedMemory && (
              <section
                className={`mt-4 w-full ${styles.reveal}`}
                style={{ "--reveal-delay": `${2100 + ordered.length * 190}ms` } as React.CSSProperties}
                aria-label={isEn ? "Import conditions from Suggestion Filter" : "从建议筛选导入处境记忆"}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5 text-[11.5px] font-semibold">
                  <span className="inline-flex items-center rounded-full border border-slate-200/85 bg-white/90 px-3 py-1 text-slate-700 shadow-xs backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200">
                    {isEn
                      ? "✦ Saved local memories · One-click import (clicking matching examples above also auto-imports)"
                      : "✦ 已保存在本地的问题记忆 · 点选示例也会默认自动导入同题记忆"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {importedMemories.slice(0, 4).map((mem) => (
                    <button
                      key={mem.xctxId}
                      type="button"
                      disabled={departing}
                      onClick={() => depart(() => onPickImportedMemory(mem))}
                      className="group flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white/85 px-3 py-2 text-left shadow-sm backdrop-blur transition hover:border-[#0066FF]/55 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/80 dark:hover:border-[#60a5fa]/60 dark:hover:bg-slate-900/95"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                          {mem.decision}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {mem.conditionSummary || (isEn ? "Saved filter conditions" : "已保留个人筛选条件")}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#0066FF]/10 px-2.5 py-1 text-[10.5px] font-bold text-[#0066FF] transition group-hover:bg-[#0066FF] group-hover:text-white dark:bg-[#60a5fa]/15 dark:text-[#60a5fa] dark:group-hover:bg-[#2563eb] dark:group-hover:text-white">
                        {isEn ? "Import →" : "带入 →"}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
      <div
        className={styles.departureWash}
        aria-hidden="true"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && departing) finishDeparture();
        }}
      />
      {departing && (
        <span className={styles.srOnly} role="status">
          {isEn ? "Moving into your decision…" : "正在进入这个决定…"}
        </span>
      )}
    </main>
  );
}
