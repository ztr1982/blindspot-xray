"use client";

/**
 * 决策推演 · 第二部分大视图（§11 / §18）
 *
 * 一站一屏（逻辑分屏：窄屏 / 英文 / 放大字号允许纵向滚动，不裁掉证据或选项）。
 * 阶段推进只有一套权威计时器；打字用单一可清理调度器，拆字视觉层 aria-hidden，
 * 语义层一次提供完整段落。减少动效时全部瞬切，不依赖 animationend。
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./journey.css";
import type { CheckupContinuePayload } from "./checkup-schema";
import {
  JOURNEY_CONSTANTS,
  type JourneyBundle,
  type JourneyCompletion,
  type JourneyEvent,
  type JourneyIdentity,
  type JourneyStation,
  type JourneyState,
  type ResolvedSource,
  type StationVisit,
} from "./journey-schema";
import {
  buildJourneyCompletion,
  initialJourneyState,
  journeyReducer,
  journeyRevealSteps,
  openingFor,
  readingHoldMs,
  staggerFor,
  stationAt,
} from "./journey-engine";
import { JOURNEY_SHELL } from "./journey-content";
import { sourceCitationLabel } from "./pre-mortem-evidence";

export interface DecisionJourneyProps {
  bundle: JourneyBundle;
  firstPart: CheckupContinuePayload;
  isEn: boolean;
  onComplete: (completion: JourneyCompletion) => void;
  onReset: () => void;
  onBackToCheckup?: (drafts: Readonly<Record<string, string>>) => void;
  initialChoiceDrafts?: Readonly<Record<string, string>>;
  searchHref: string;
  /** 由第一部分跨入：刻度尺先长出来，子级 intro 只用剩余 560ms。 */
  introBudgetMs?: number;
}

const TYPE_INTERVAL_MS = 83; // §6.1 12 字/秒

/** §11.3 关键句逐字散：每字一个节点，错峰按 §6.3 公式；语义层一次提供完整段落。 */
function ScatterText({ text, stagger }: { text: string; stagger: number }) {
  return (
    <>
      <span aria-hidden="true">
        {Array.from(text).map((ch, i) => (
          <span
            className="jr-scatter-char"
            key={i}
            style={{ animationDelay: `${i * stagger}ms` }}
          >
            {ch}
          </span>
        ))}
      </span>
      <span className="jr-sr-only">{text}</span>
    </>
  );
}

export function DecisionJourney({
  bundle,
  firstPart,
  isEn,
  onComplete,
  onReset,
  onBackToCheckup,
  initialChoiceDrafts,
  searchHref,
  introBudgetMs = JOURNEY_CONSTANTS.INTRO_TOTAL_MS - JOURNEY_CONSTANTS.PARENT_EXIT_MS,
}: DecisionJourneyProps) {
  const locale = bundle.contentLocale;
  const uiLocale: "zh" | "en" = isEn ? "en" : "zh";
  const shell = JOURNEY_SHELL[locale];
  const ui = JOURNEY_SHELL[uiLocale];
  const [reduced, setReduced] = useState(false);
  const [state, setStateRaw] = useState<JourneyState>(() => ({ ...initialJourneyState(bundle, false), choiceDrafts: { ...initialChoiceDrafts } }));
  const stateRef = useRef<JourneyState>(state);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeFrameRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const notifiedRef = useRef(false);
  const hintShownRef = useRef(false);

  const go = useCallback((next: JourneyState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);

  const dispatch = useCallback((event: JourneyEvent) => {
    const nextState = journeyReducer(stateRef.current, event, bundle);
    if (nextState !== stateRef.current) go(nextState);
  }, [bundle, go]);

  const identity = useCallback((): JourneyIdentity => {
    const s = stateRef.current;
    const station = stationAt(bundle, s.stationIndex);
    return {
      sessionId: s.sessionId,
      journeyId: s.journeyId,
      stationId: station ? station.id : "",
      phaseToken: s.phaseToken,
    };
  }, [bundle]);

  const elapsed = useCallback(() => dispatch({ type: "PHASE_ELAPSED", ...identity() }), [dispatch, identity]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  // 减少动效切换时重建状态：直接呈现本站全部文本与选项。
  useEffect(() => {
    if (stateRef.current.reducedMotion === reduced) return;
    go({ ...initialJourneyState(bundle, reduced), choiceDrafts: { ...initialChoiceDrafts } });
    notifiedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, bundle, go, initialChoiceDrafts]);

  const station = stationAt(bundle, state.stationIndex);
  const total = bundle.stations.length;
  const steps = useMemo(() => (station ? journeyRevealSteps(station) : []), [station]);
  const currentStepText = steps[state.revealStep] || "";
  const previousVisit: StationVisit | null = state.visits.length ? state.visits[state.visits.length - 1] : null;
  const opening = station ? openingFor(station, previousVisit, locale) : null;
  const branchText = useMemo(() => {
    if (state.phase !== "branch_hold" && state.phase !== "branch_reveal") return "";
    const branch = state.pendingChoice?.branch;
    return branch ? branch.text : "";
  }, [state.phase, state.pendingChoice]);

  const clearTimers = useCallback(() => {
    if (phaseTimerRef.current !== null) { clearTimeout(phaseTimerRef.current); phaseTimerRef.current = null; }
    if (typeFrameRef.current !== null) { cancelAnimationFrame(typeFrameRef.current); typeFrameRef.current = null; }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const goBack = useCallback(() => {
    const current = stateRef.current;
    if (current.phase === "closing") return;
    clearTimers();
    notifiedRef.current = false;
    const currentStation = stationAt(bundle, current.stationIndex);
    const canUndo = current.pendingChoice || current.visits.some(v => v.stationId === currentStation?.id);
    if (current.stationIndex === 0 && !canUndo) {
      if (onBackToCheckup) onBackToCheckup(current.choiceDrafts ?? {});
      else onReset();
    } else {
      dispatch({ type: "BACK", ...identity() });
    }
  }, [bundle, clearTimers, dispatch, identity, onBackToCheckup, onReset]);


  /* ── 唯一权威阶段计时器；不叠加第二套 animationend 预算 ── */
  useEffect(() => {
    clearTimers();
    const s = stateRef.current;
    const instant = reduced;
    let delay: number | null = null;
    switch (s.phase) {
      case "intro": delay = instant ? 0 : introBudgetMs; break;
      case "choice_exit": delay = instant ? 0 : JOURNEY_CONSTANTS.EXIT_BUDGET_MS; break;
      case "receipt": delay = JOURNEY_CONSTANTS.RECEIPT_MS; break; // 阅读节拍，减少动效也不砍
      case "branch_gap": delay = instant ? 0 : JOURNEY_CONSTANTS.BRANCH_GAP_MS; break;
      case "branch_reveal": delay = instant ? 0 : JOURNEY_CONSTANTS.BRANCH_REVEAL_MS; break;
      case "branch_hold": delay = readingHoldMs(branchText, locale); break;
      case "station_exit": delay = instant ? 0 : JOURNEY_CONSTANTS.EXIT_BUDGET_MS; break;
      case "station_enter": delay = instant ? 0 : JOURNEY_CONSTANTS.STATION_ENTER_MS; break;
      default: delay = null;
    }
    if (delay !== null) {
      phaseTimerRef.current = setTimeout(() => {
        phaseTimerRef.current = null;
        if (stateRef.current.phaseToken !== s.phaseToken) return;
        elapsed();
      }, delay);
    }

    // reveal：单一可清理调度器逐字，段完成自动推进一次 PHASE_ELAPSED。
    if (s.phase === "reveal") {
      const text = steps[s.revealStep] || "";
      if (instant || text.length === 0) {
        phaseTimerRef.current = setTimeout(() => {
          phaseTimerRef.current = null;
          if (stateRef.current.phaseToken !== s.phaseToken) return;
          elapsed();
        }, 0);
      } else {
        const totalChars = Array.from(text).length;
        let startedAt: number | null = null;
        let visible = 0;
        const frame = (now: number) => {
          const current = stateRef.current;
          if (current.phase !== "reveal" || current.phaseToken !== s.phaseToken) return;
          if (startedAt === null) startedAt = now;
          const target = Math.min(totalChars, Math.floor((now - startedAt) / TYPE_INTERVAL_MS));
          while (visible < target) {
            dispatch({ type: "TEXT_TICK", ...identity() });
            visible += 1;
          }
          if (visible >= totalChars) { typeFrameRef.current = null; elapsed(); return; }
          typeFrameRef.current = requestAnimationFrame(frame);
        };
        typeFrameRef.current = requestAnimationFrame(frame);
      }
    }
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.phaseToken, state.revealStep, state.stationIndex, reduced, branchText]);

  // 换站后把本站滚动重置到标题；标题聚焦，焦点不落在已移除的选项。
  useEffect(() => {
    if (state.phase !== "reveal" && state.phase !== "await_choice" && state.phase !== "await_read") return;
    if (stageRef.current && typeof stageRef.current.scrollTo === "function") stageRef.current.scrollTo(0, 0);
    titleRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.stationIndex]);

  // handoff 确认后的完成快照只通知父级一次。
  useEffect(() => {
    if (state.phase !== "closing" || notifiedRef.current) return;
    const completion = buildJourneyCompletion(bundle, state.visits, firstPart, state.handoffConfirmed);
    if (!completion) return;
    notifiedRef.current = true;
    onComplete(completion);
  }, [state.phase, state.visits, state.handoffConfirmed, bundle, firstPart, onComplete]);

  const skipCurrentSegment = useCallback((event?: React.SyntheticEvent) => {
    if (event) {
      const target = event.target as HTMLElement | null;
      if (target && target.closest("button, a, input, [data-no-skip]")) return;
      if (typeof window !== "undefined" && window.getSelection && String(window.getSelection()).length > 0) return;
      event.stopPropagation();
    }
    if (stateRef.current.phase !== "reveal") return;
    if (!hintShownRef.current) hintShownRef.current = true;
    dispatch({ type: "SKIP_TEXT", ...identity() });
  }, [dispatch, identity]);

  const onStageKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (reduced || stateRef.current.phase !== "reveal") return;
    if (event.key !== " " && event.key !== "Enter") return;
    const target = event.target as HTMLElement | null;
    if (target && target !== event.currentTarget && target.closest("button, a, input, [data-no-skip]")) return;
    event.preventDefault();
    skipCurrentSegment();
  }, [reduced, skipCurrentSegment]);

  const citation = useCallback((source: ResolvedSource) => (
    <span className="jr-cite" data-no-skip>
      —— {sourceCitationLabel(source, uiLocale === "en")}
      {" "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="jr-cite-link" data-no-skip>
        {uiLocale === "en" ? "[link]" : "[链接]"}
      </a>
    </span>
  ), [uiLocale]);

  const scatterDelay = useMemo(() => staggerFor(currentStepText).stagger, [currentStepText]);

  const scattering = state.phase === "choice_exit" || state.phase === "station_exit";
  // 回执与分支阶段：正文段/那颗雷/选项区必须整块让位，否则回执会浮在一屏完整内容上。
  const contentHidden =
    state.phase === "receipt" ||
    state.phase === "branch_gap" ||
    state.phase === "branch_reveal" ||
    state.phase === "branch_hold" ||
    // 已经做过回执的站，离场时内容早已清空，不能再闪回来散一次
    (state.phase === "station_exit" && state.pendingChoice !== null);

  const renderSegment = (index: number, label: string, text: string, className: string) => {
    if (contentHidden) return null;
    const isCurrent = state.phase === "reveal" && state.revealStep === index;
    // 当前段必须渲染（否则逐字与光标永远不可见）；已完成的段保留完整文本。
    const shown = reduced || state.phase !== "reveal" || state.revealStep >= index;
    if (!shown) return null;
    const visible = isCurrent && !reduced ? Array.from(text).slice(0, state.visibleChars).join("") : text;
    const scatterHere = scattering && !reduced && index >= 2; // 那颗雷 + 第③段引文
    return (
      <div className={`jr-segment ${className}`} key={`seg-${index}`}>
        {label ? <p className="jr-segment-label">{label}</p> : null}
        <p className="jr-segment-text" aria-hidden={scatterHere ? undefined : "true"}>
          {scatterHere
            ? <ScatterText text={text} stagger={staggerFor(text).stagger} />
            : visible}
        </p>
        {!scatterHere && <p className="jr-sr-only">{text}</p>}
        {isCurrent && !reduced && <span className="jr-caret" aria-hidden="true" />}
      </div>
    );
  };

  const riskScatter = useMemo(
    () => (station ? staggerFor(station.risk.label) : { stagger: 0, n: 0, actualMs: 0 }),
    [station],
  );

  return (
    <div
      className="jr-root"
      data-reduced={reduced ? "true" : "false"}
      data-phase={state.phase}
      data-phase-token={state.phaseToken}
      data-reveal-step={state.revealStep}
      data-visible-chars={state.visibleChars}
      data-station-index={state.stationIndex}
      data-station-count={total}
      data-session={bundle.sessionId}
      data-journey={bundle.id}
      data-partial={bundle.quality === "partial" ? "true" : "false"}
    >
      {/* 与访谈页同款顶栏：左侧返回决策推演入口 */}
      <header className="ck-topbar">
        <div className="ck-topbar-main">
          <a href="/pre-mortem" className="xr-btn-ghost ck-home-link">
            {locale === "en" ? "← Decision Rehearsal" : "← 返回决策推演"}
          </a>
        </div>
      </header>
      {/* 竖刻度尺：桌面竖线，手机横条；M 来自数据，不是常量 3。
          放在 .jr-stage 内部，避免左侧悬浮导航遮挡。 */}

      {state.phase !== "closing" && <nav className="jr-back-row" aria-label={isEn ? "Journey navigation" : "推演导航"}>
        <button type="button" className="jr-back-btn" onClick={goBack}>{isEn ? "← Previous" : "← 上一步"}</button>
      </nav>}
      <div
        className="jr-stage"
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label={ui.stepSemantic(state.stationIndex + 1, total)}
        onClick={(event) => { if (state.phase === "reveal") skipCurrentSegment(event); }}
        onKeyDown={onStageKeyDown}
      >
        <div
          className="jr-ruler"
          role="group"
          aria-label={ui.stepSemantic(state.stationIndex + 1, total)}
        >
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className="jr-ruler-dot"
              data-state={i < state.stationIndex ? "past" : i === state.stationIndex ? "current" : "future"}
              aria-current={i === state.stationIndex ? "step" : undefined}
              aria-hidden="true"
            />
          ))}
        </div>

        {state.phase === "intro" && <div className="jr-intro" aria-hidden="true" />}

        {station && state.phase !== "intro" && state.phase !== "closing" && (
          <article
            className="jr-station"
            key={station.id}
            data-scatter={scattering && !reduced ? "true" : "false"}
          >
            <h2 className="jr-time" ref={titleRef} tabIndex={-1}>{station.timeLabel}</h2>
            {opening && <p className="jr-opening">{opening}</p>}
            <p className="jr-sr-only">{ui.stepSemantic(state.stationIndex + 1, total)}</p>

            {/* 三段的语义文本始终完整；视觉层逐字，读屏一次拿到全段。 */}
            <div className="jr-three" aria-live="polite" aria-atomic="false">
              {renderSegment(0, shell.segmentOptimism, station.optimism, "jr-seg-optimism")}
              {renderSegment(
                1,
                shell.segmentSituation,
                station.situation,
                "jr-seg-situation",
              )}
              {!contentHidden && (reduced || state.phase !== "reveal" || state.revealStep > 1) && (
                <div className="jr-risk" data-scatter={scattering && !reduced ? "true" : "false"}>
                  <span className="jr-risk-dot" aria-hidden="true" />
                  <span className="jr-risk-label" aria-hidden={scattering && !reduced ? undefined : "true"}>
                    {scattering && !reduced
                      ? <ScatterText text={station.risk.label} stagger={riskScatter.stagger} />
                      : station.risk.label}
                  </span>
                  {!(scattering && !reduced) && <span className="jr-sr-only">{station.risk.label}</span>}
                </div>
              )}
              {!contentHidden && station.evidence.map((e, i) => (
                <div className="jr-evidence" key={`ev-${i}`}>
                  {renderSegment(2 + i, i === 0 ? shell.segmentEvidence : "", `「${e.quote}」`, "jr-seg-evidence")}
                  {state.revealStep > 2 + i || state.phase !== "reveal" ? citation(e) : null}
                </div>
              ))}
            </div>

            {/* 行为选项：竖排列表行，全部选项完整前不可选择。 */}
            {station.mode === "choice" && (() => {
              const firstOptionStep = 2 + station.evidence.length;
              // 选项区在最后一条证言之后出现；逐项门禁在每一项里。
              const listVisible = !contentHidden && (reduced || state.phase !== "reveal" || state.revealStep >= firstOptionStep);
              if (!listVisible) return null;
              return (
              <div className="jr-choices">
                <p className="jr-question">{shell.question}</p>
                <ul className="jr-option-list">
                  {station.options.map((option, i) => {
                    const stepIndex = firstOptionStep + i;
                    const isTyping = state.phase === "reveal" && state.revealStep === stepIndex && !reduced;
                    const revealed = reduced || state.phase !== "reveal" || state.revealStep >= stepIndex;
                    if (!revealed) return null;
                    const optionLabel = isTyping
                      ? Array.from(option.label).slice(0, state.visibleChars).join("")
                      : option.label;
                    const chosen = (state.pendingChoice?.optionId ?? state.choiceDrafts?.[station.id]) === option.id;
                    return (
                      <li key={option.id} style={{ animationDelay: `${scatterDelay * i}ms` }}>
                        <button
                          type="button"
                          className="jr-option"
                          data-chosen={chosen ? "true" : "false"}
                          disabled={state.phase !== "await_choice"}
                          aria-pressed={chosen}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (stateRef.current.phase !== "await_choice") return;
                            dispatch({ type: "CHOOSE", optionId: option.id, ...identity() });
                          }}
                        >
                          <span className="jr-option-dash" aria-hidden="true" />
                          <span>{optionLabel}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
              );
            })()}

            {station.mode === "reading" && (
              <div className="jr-reading">
                <p className="jr-reading-note">
                  {station.reason === "no-behavior" ? shell.readingNoBehavior : shell.readingSingleBehavior}
                </p>
                {station.observedBehavior && (
                  <p className="jr-reading-behavior">{station.observedBehavior.label}{citation(station.observedBehavior.source)}</p>
                )}
                <button
                  type="button"
                  className="jr-btn jr-btn-primary"
                  data-no-skip
                  onClick={(event) => {
                    event.stopPropagation();
                    dispatch({ type: "ACK_READ", ...identity() });
                  }}
                >
                  {state.stationIndex === total - 1 ? shell.finishReading : shell.keepReading}
                </button>
              </div>
            )}

            {/* 回执：唯一居中的东西；小标签与选项分行、不截断。
                D 站回执散掉后 branch_gap 是 500ms 空白，不显示回执也不显示补充段。 */}
            {state.phase === "receipt" && state.pendingChoice && (
              <div className="jr-receipt">
                <p className="jr-receipt-label">{shell.receiptLabel}</p>
                <p className="jr-receipt-value">{state.pendingChoice.optionLabel}</p>
                {citation(state.pendingChoice.provenance)}
              </div>
            )}

            {(state.phase === "branch_reveal" || state.phase === "branch_hold") && branchText && (
              <p className="jr-branch">{branchText}</p>
            )}

            {state.phase === "handoff" && (
              <div className="jr-handoff" data-no-skip>
                <button
                  type="button"
                  className="jr-btn jr-btn-primary"
                  onClick={(event) => {
                    event.stopPropagation();
                    dispatch({ type: "CONFIRM_HANDOFF", ...identity() });
                  }}
                >
                  {shell.handoff}
                </button>
                {bundle.quality === "partial" && <p className="jr-degraded">{shell.degradedPartial}</p>}
              </div>
            )}
          </article>
        )}

        {state.phase === "reveal" && !hintShownRef.current && !reduced && (
          <p className="jr-skip-hint" aria-hidden="true">{shell.skipHint}</p>
        )}
      </div>

      <footer className="jr-foot" data-no-skip>
        <button type="button" className="jr-btn jr-btn-text" onClick={(e) => { e.stopPropagation(); onReset(); }}>
          {ui.backToStart}
        </button>
        <a href={searchHref} className="jr-btn jr-btn-text" onClick={(e) => e.stopPropagation()}>
          {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
        </a>
      </footer>
    </div>
  );
}
