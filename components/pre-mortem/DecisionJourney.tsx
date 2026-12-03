"use client";

/**
 * 决策推演 · 第二部分大视图（§11 / §18）
 *
 * 一站一屏（逻辑分屏：窄屏 / 英文 / 放大字号允许纵向滚动，不裁掉证据或选项）。
 * 阶段推进只有一套权威计时器；打字用单一可清理调度器，拆字视觉层 aria-hidden，
 * 语义层一次提供完整段落。减少动效时全部瞬切，不依赖 animationend。
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const TIME_TYPE_MS = 115;
const TIME_HOLD_AFTER_TYPE_MS = 420;
const TIME_FADE_MS = 650;
const TIME_MOVE_MS = 1150;
const QUOTE_TYPE_MS = 68;
const QUOTE_MAX_MS = 4500;
const QUOTE_HOLD_MS = 420;
const OPTION_STAGGER_MS = 280;
const OPTION_SETTLE_MS = 360;

type ChoreoBeat =
  | { kind: "time_type" }
  | { kind: "time_fade" }
  | { kind: "time_move" }
  | { kind: "optimism" }
  | { kind: "situation" }
  | { kind: "risk" }
  | { kind: "evidence_heading" }
  | { kind: "evidence_quote"; index: number }
  | { kind: "evidence_cite"; index: number }
  | { kind: "question" }
  | { kind: "options" }
  | { kind: "reading_body" };

type ExitEcho =
  | { kind: "receipt"; optionLabel: string; provenance: ResolvedSource }
  | { kind: "branch"; text: string };

function buildChoreoBeats(station: JourneyStation): ChoreoBeat[] {
  const beats: ChoreoBeat[] = [
    { kind: "time_type" },
    { kind: "time_fade" },
    { kind: "time_move" },
    { kind: "optimism" },
    { kind: "situation" },
    { kind: "risk" },
  ];
  if (station.evidence.length > 0) {
    beats.push({ kind: "evidence_heading" });
    for (let i = 0; i < station.evidence.length; i += 1) {
      beats.push({ kind: "evidence_quote", index: i });
      beats.push({ kind: "evidence_cite", index: i });
    }
  }
  if (station.mode === "choice") {
    beats.push({ kind: "question" });
    beats.push({ kind: "options" });
  } else {
    beats.push({ kind: "reading_body" });
  }
  return beats;
}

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
  const [beatIndex, setBeatIndex] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [revealedOptions, setRevealedOptions] = useState(0);
  const [restoredFromBack, setRestoredFromBack] = useState(false);
  const [exitEcho, setExitEcho] = useState<ExitEcho | null>(null);
  const stateRef = useRef<JourneyState>(state);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staggerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeFrameRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const titleTrackRef = useRef<HTMLSpanElement | null>(null);
  const notifiedRef = useRef(false);
  const hintShownRef = useRef(false);

  const go = useCallback((next: JourneyState, viaBack = false) => {
    const prev = stateRef.current;
    stateRef.current = next;
    setStateRaw(next);
    if (prev.phase === "receipt" && next.phase === "station_exit" && prev.pendingChoice) {
      setExitEcho({
        kind: "receipt",
        optionLabel: prev.pendingChoice.optionLabel,
        provenance: prev.pendingChoice.provenance,
      });
    } else if ((prev.phase === "branch_hold" || prev.phase === "branch_reveal") && next.phase === "station_exit" && prev.pendingChoice?.branch) {
      setExitEcho({ kind: "branch", text: prev.pendingChoice.branch.text });
    } else if (next.phase !== "station_exit") {
      setExitEcho(null);
    }
    if (next.phase === "intro" || next.phase === "station_enter" || next.phase === "reveal") {
      setRestoredFromBack(false);
    } else if (viaBack) {
      setRestoredFromBack(true);
    }
    if (next.phase === "intro" || (next.phase === "reveal" && (prev.phase !== "reveal" || prev.stationIndex !== next.stationIndex))) {
      setBeatIndex(0);
      setTypedChars(0);
      setRevealedOptions(0);
    }
  }, []);

  const dispatch = useCallback((event: JourneyEvent) => {
    const nextState = journeyReducer(stateRef.current, event, bundle);
    if (nextState !== stateRef.current) go(nextState, event.type === "BACK");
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
  const beats = useMemo(() => (station ? buildChoreoBeats(station) : []), [station]);
  const previousVisit: StationVisit | null = state.visits.length ? state.visits[state.visits.length - 1] : null;
  const opening = station ? openingFor(station, previousVisit, locale) : null;
  const branchText = useMemo(() => {
    if (state.phase !== "branch_hold" && state.phase !== "branch_reveal") return "";
    const branch = state.pendingChoice?.branch;
    return branch ? branch.text : "";
  }, [state.phase, state.pendingChoice]);

  const clearTimers = useCallback(() => {
    if (phaseTimerRef.current !== null) { clearTimeout(phaseTimerRef.current); phaseTimerRef.current = null; }
    if (staggerTimerRef.current !== null) { clearTimeout(staggerTimerRef.current); staggerTimerRef.current = null; }
    if (typeFrameRef.current !== null) { cancelAnimationFrame(typeFrameRef.current); typeFrameRef.current = null; }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const finishRevealInReducer = useCallback(() => {
    const limit = (station ? journeyRevealSteps(station).length : 0) + 4;
    let guard = 0;
    while (stateRef.current.phase === "reveal" && guard < limit) {
      dispatch({ type: "SKIP_TEXT", ...identity() });
      guard += 1;
    }
  }, [dispatch, identity, station]);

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

  /* 入场居中坐标预测量（在首帧绘制前写入 CSS 变量，保证时间点从画面中央平稳滑向顶部）。 */
  useIsomorphicLayoutEffect(() => {
    if (reduced || state.phase !== "reveal" || beatIndex > 1) return;
    const h2 = titleRef.current;
    const track = titleTrackRef.current;
    const container = h2?.parentElement;
    if (!h2 || !track || !container) return;
    const trackW = track.offsetWidth;
    const containerW = container.clientWidth;
    const dx = Math.max(0, Math.round((containerW - trackW * 1.24) / 2));
    const dy = typeof window !== "undefined" && window.innerWidth < 768 ? 86 : 128;
    h2.style.setProperty("--jr-time-dx", `${dx}px`);
    h2.style.setProperty("--jr-time-dy", `${dy}px`);
  }, [state.phase, state.stationIndex, beatIndex, reduced]);

  /* ── 唯一权威阶段计时器与 10 拍分层显影调度器 ── */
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

    if (s.phase === "reveal" && station) {
      const currentBeat = beats[beatIndex];
      if (instant || !currentBeat) {
        phaseTimerRef.current = setTimeout(() => {
          phaseTimerRef.current = null;
          if (stateRef.current.phaseToken !== s.phaseToken) return;
          finishRevealInReducer();
        }, 0);
        return () => clearTimers();
      }

      const advanceBeat = () => {
        if (stateRef.current.phase !== "reveal" || stateRef.current.phaseToken !== s.phaseToken) return;
        const nextIdx = beatIndex + 1;
        setTypedChars(0);
        if (nextIdx >= beats.length) {
          finishRevealInReducer();
        } else {
          if (beats[nextIdx]?.kind === "options") setRevealedOptions(1);
          setBeatIndex(nextIdx);
        }
      };

      const startTypewriter = (text: string, baseMs: number, maxMs: number | null, holdMs: number) => {
        const totalChars = Array.from(text).length;
        if (totalChars === 0) {
          phaseTimerRef.current = setTimeout(() => {
            phaseTimerRef.current = null;
            advanceBeat();
          }, 0);
          return;
        }
        const perCharMs = maxMs === null
          ? baseMs
          : Math.min(baseMs, Math.max(22, Math.floor(maxMs / Math.max(1, totalChars))));
        let startedAt: number | null = null;
        let lastTyped = -1;
        const frame = (now: number) => {
          const current = stateRef.current;
          if (current.phase !== "reveal" || current.phaseToken !== s.phaseToken) return;
          if (startedAt === null) startedAt = now;
          const target = Math.min(totalChars, Math.floor((now - startedAt) / perCharMs));
          if (target !== lastTyped) {
            lastTyped = target;
            setTypedChars(target);
          }
          if (target >= totalChars) {
            typeFrameRef.current = null;
            phaseTimerRef.current = setTimeout(() => {
              phaseTimerRef.current = null;
              advanceBeat();
            }, holdMs);
            return;
          }
          typeFrameRef.current = requestAnimationFrame(frame);
        };
        typeFrameRef.current = requestAnimationFrame(frame);
      };

      switch (currentBeat.kind) {
        case "time_type":
          startTypewriter(station.timeLabel, TIME_TYPE_MS, null, TIME_HOLD_AFTER_TYPE_MS);
          break;
        case "time_fade":
          phaseTimerRef.current = setTimeout(advanceBeat, TIME_FADE_MS);
          break;
        case "time_move":
          phaseTimerRef.current = setTimeout(advanceBeat, TIME_MOVE_MS);
          break;
        case "optimism":
          phaseTimerRef.current = setTimeout(advanceBeat, 1100);
          break;
        case "situation":
          phaseTimerRef.current = setTimeout(advanceBeat, 1450);
          break;
        case "risk":
          phaseTimerRef.current = setTimeout(advanceBeat, 1350);
          break;
        case "evidence_heading":
          phaseTimerRef.current = setTimeout(advanceBeat, 680);
          break;
        case "evidence_quote": {
          const item = station.evidence[currentBeat.index];
          const quote = item ? `「${item.quote}」` : "";
          startTypewriter(quote, QUOTE_TYPE_MS, QUOTE_MAX_MS, QUOTE_HOLD_MS);
          break;
        }
        case "evidence_cite":
          phaseTimerRef.current = setTimeout(advanceBeat, 750);
          break;
        case "question":
          phaseTimerRef.current = setTimeout(advanceBeat, 880);
          break;
        case "options": {
          const totalOptions = station.mode === "choice" ? station.options.length : 0;
          if (totalOptions <= 1) {
            phaseTimerRef.current = setTimeout(() => {
              phaseTimerRef.current = null;
              if (stateRef.current.phaseToken !== s.phaseToken) return;
              finishRevealInReducer();
            }, OPTION_SETTLE_MS);
          } else {
            let shown = 1;
            const tickOption = () => {
              if (stateRef.current.phase !== "reveal" || stateRef.current.phaseToken !== s.phaseToken) return;
              shown += 1;
              setRevealedOptions(shown);
              if (shown < totalOptions) {
                staggerTimerRef.current = setTimeout(tickOption, OPTION_STAGGER_MS);
              } else {
                phaseTimerRef.current = setTimeout(() => {
                  phaseTimerRef.current = null;
                  if (stateRef.current.phaseToken !== s.phaseToken) return;
                  finishRevealInReducer();
                }, OPTION_SETTLE_MS);
              }
            };
            staggerTimerRef.current = setTimeout(tickOption, OPTION_STAGGER_MS);
          }
          break;
        }
        case "reading_body":
          phaseTimerRef.current = setTimeout(advanceBeat, 750);
          break;
      }
    }
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.phaseToken, state.stationIndex, beatIndex, reduced, branchText]);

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
    if (beatIndex < 3) {
      setTypedChars(0);
      setBeatIndex(Math.min(3, Math.max(0, beats.length - 1)));
      return;
    }
    const current = beats[beatIndex];
    if (!current || current.kind === "options" || current.kind === "reading_body" || beatIndex >= beats.length - 1) {
      setRevealedOptions(station?.mode === "choice" ? station.options.length : 0);
      finishRevealInReducer();
      return;
    }
    const nextIdx = beatIndex + 1;
    setTypedChars(0);
    if (beats[nextIdx]?.kind === "options") setRevealedOptions(1);
    setBeatIndex(nextIdx);
  }, [beatIndex, beats, finishRevealInReducer, station]);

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

  // 选择题离场时由 choice_exit 整屏化开，之后经回执/分支直到换站都不应再闪烁正文本体；
  // 只有只读站（mode === "reading"）在 station_exit 时原地化开。
  const scattering =
    state.phase === "choice_exit" ||
    (state.phase === "station_exit" && station?.mode === "reading");

  const stationBodyHidden =
    state.phase === "receipt" ||
    state.phase === "branch_gap" ||
    state.phase === "branch_reveal" ||
    state.phase === "branch_hold" ||
    state.phase === "station_enter" ||
    state.phase === "handoff" ||
    (state.phase === "station_exit" && station?.mode === "choice");

  const isRevealing = state.phase === "reveal" && !reduced;
  const activeBeat = isRevealing ? beats[beatIndex] : undefined;
  const findBeatIndex = (kind: ChoreoBeat["kind"], evIdx?: number) =>
    beats.findIndex((b) =>
      b.kind === kind && (evIdx === undefined || ("index" in b && b.index === evIdx)),
    );
  const beatShown = (kind: ChoreoBeat["kind"], evIdx?: number) => {
    if (stationBodyHidden) return false;
    if (!isRevealing) return true;
    const idx = findBeatIndex(kind, evIdx);
    return idx !== -1 && beatIndex >= idx;
  };

  const timeStage: "type" | "fade" | "move" | "landed" = (() => {
    if (!isRevealing) return "landed";
    if (activeBeat?.kind === "time_type") return "type";
    if (activeBeat?.kind === "time_fade") return "fade";
    if (activeBeat?.kind === "time_move") return "move";
    return "landed";
  })();

  const displayedTimeLabel =
    station && timeStage === "type"
      ? Array.from(station.timeLabel).slice(0, typedChars).join("")
      : (station?.timeLabel ?? "");

  const openingShown = !stationBodyHidden && (!isRevealing || beatIndex >= 3);
  const riskScatter = useMemo(
    () => (station ? staggerFor(station.risk.label) : { stagger: 0, n: 0, actualMs: 0 }),
    [station],
  );

  const renderFadeSegment = (visible: boolean, label: string, text: string, className: string, key: string) => {
    if (!visible) return null;
    const scatterHere = scattering && !reduced && className === "jr-seg-evidence";
    return (
      <div className={`jr-segment ${className}${!reduced ? " jr-beat-fade" : ""}`} key={key}>
        {label ? <p className="jr-segment-label">{label}</p> : null}
        <p className="jr-segment-text" aria-hidden={scatterHere ? undefined : "true"}>
          {scatterHere
            ? <ScatterText text={text} stagger={staggerFor(text).stagger} />
            : text}
        </p>
        {!scatterHere && <p className="jr-sr-only">{text}</p>}
      </div>
    );
  };

  const renderEvidenceQuote = (evIndex: number, quoteText: string) => {
    const idx = findBeatIndex("evidence_quote", evIndex);
    if (stationBodyHidden || (isRevealing && (idx === -1 || beatIndex < idx))) return null;
    const isTypingHere = isRevealing && beatIndex === idx;
    const visibleText = isTypingHere
      ? Array.from(quoteText).slice(0, typedChars).join("")
      : quoteText;
    const scatterHere = scattering && !reduced;
    return (
      <div className="jr-segment jr-seg-evidence" key={`seg-ev-${evIndex}`}>
        <p className="jr-segment-text" aria-hidden={scatterHere ? undefined : "true"}>
          {scatterHere
            ? <ScatterText text={quoteText} stagger={staggerFor(quoteText).stagger} />
            : visibleText}
          {isTypingHere && !reduced && <span className="jr-caret" aria-hidden="true" />}
        </p>
        {!scatterHere && <p className="jr-sr-only">{quoteText}</p>}
      </div>
    );
  };

  return (
    <div
      className="jr-root"
      data-reduced={reduced ? "true" : "false"}
      data-phase={state.phase}
      data-phase-token={state.phaseToken}
      data-beat={activeBeat?.kind ?? state.phase}
      data-time-stage={reduced ? "landed" : timeStage}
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

        {station && state.phase !== "intro" && state.phase !== "station_enter" && state.phase !== "closing" && (
          <article
            className="jr-station"
            key={station.id}
            data-scatter={scattering && !reduced ? "true" : "false"}
            data-restored={restoredFromBack && !reduced ? "true" : "false"}
          >
            {!stationBodyHidden && (
              <>
                <h2
                  className="jr-time"
                  ref={titleRef}
                  tabIndex={-1}
                  data-time-stage={reduced ? "landed" : timeStage}
                >
                  <span className="jr-time-track" ref={titleTrackRef}>
                    <span className="jr-time-measure" aria-hidden="true">{station.timeLabel}</span>
                    <span className="jr-time-visible" aria-hidden="true">
                      {displayedTimeLabel}
                      {timeStage === "type" && !reduced && <span className="jr-caret" aria-hidden="true" />}
                    </span>
                  </span>
                  <span className="jr-sr-only">{station.timeLabel}</span>
                </h2>
                {opening && openingShown && (
                  <p className={`jr-opening${!reduced ? " jr-beat-fade" : ""}`}>{opening}</p>
                )}
                <p className="jr-sr-only">{ui.stepSemantic(state.stationIndex + 1, total)}</p>

                {/* 10 拍分层显影：1想法淡显 → 2情况淡显 → 3风险加粗聚光 → 4证言头 → 5/7打字引文 + 6/8出处 → 9发问 → 10选项快显 */}
                <div className="jr-three" aria-live="polite" aria-atomic="false">
                  {renderFadeSegment(beatShown("optimism"), shell.segmentOptimism, station.optimism, "jr-seg-optimism", "seg-optimism")}
                  {renderFadeSegment(beatShown("situation"), shell.segmentSituation, station.situation, "jr-seg-situation", "seg-situation")}
                  {beatShown("risk") && (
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
                  {station.evidence.length > 0 && beatShown("evidence_heading") && (
                    <p className={`jr-segment-label jr-evidence-heading${!reduced ? " jr-beat-fade" : ""}`}>
                      {shell.segmentEvidence}
                    </p>
                  )}
                  {station.evidence.map((e, i) => {
                    const qShown = beatShown("evidence_quote", i);
                    const cShown = beatShown("evidence_cite", i);
                    if (!qShown && !cShown) return null;
                    return (
                      <div className="jr-evidence" key={`ev-${i}`}>
                        {renderEvidenceQuote(i, `「${e.quote}」`)}
                        {cShown && (
                          <div className={!reduced ? "jr-beat-fade" : undefined}>
                            {citation(e)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {station.mode === "choice" && beatShown("question") && (
                  <div className="jr-choices">
                    <p className={`jr-question${!reduced ? " jr-beat-fade" : ""}`}>{shell.question}</p>
                    {beatShown("options") && (
                      <ul className="jr-option-list">
                        {station.options.map((option, i) => {
                          const shown = reduced || !isRevealing || i < revealedOptions;
                          if (!shown) return null;
                          const chosen = (state.pendingChoice?.optionId ?? state.choiceDrafts?.[station.id]) === option.id;
                          return (
                            <li key={option.id}>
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
                                <span>{option.label}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {station.mode === "reading" && beatShown("reading_body") && (
                  <div className={`jr-reading${!reduced ? " jr-beat-fade" : ""}`}>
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
              </>
            )}

            {/* 回执：唯一居中的东西；在 station_exit 时平滑化出，避免旧正文回闪。 */}
            {((state.phase === "receipt" && state.pendingChoice) ||
              (state.phase === "station_exit" && exitEcho?.kind === "receipt")) && (() => {
              const receiptData = state.phase === "receipt" && state.pendingChoice
                ? { optionLabel: state.pendingChoice.optionLabel, provenance: state.pendingChoice.provenance }
                : exitEcho?.kind === "receipt"
                  ? exitEcho
                  : null;
              if (!receiptData) return null;
              return (
                <div className={`jr-receipt${state.phase === "station_exit" && !reduced ? " jr-dissolve-out" : ""}`}>
                  <p className="jr-receipt-label">{shell.receiptLabel}</p>
                  <p className="jr-receipt-value">{receiptData.optionLabel}</p>
                  {citation(receiptData.provenance)}
                </div>
              );
            })()}

            {((state.phase === "branch_reveal" || state.phase === "branch_hold") && branchText) && (
              <p className="jr-branch">{branchText}</p>
            )}
            {state.phase === "station_exit" && exitEcho?.kind === "branch" && (
              <p className={`jr-branch${!reduced ? " jr-dissolve-out" : ""}`}>{exitEcho.text}</p>
            )}

            {state.phase === "handoff" && (
              <div className="jr-handoff jr-handoff-solo" data-no-skip>
                <p className="jr-handoff-lead">{shell.handoffLead}</p>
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

        {state.phase === "reveal" && beatIndex >= 3 && !hintShownRef.current && !reduced && (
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
