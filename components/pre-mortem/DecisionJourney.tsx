"use client";

/**
 * 决策推演 · 第二部分大视图（钻石分叉网 + 筹码状态 + 自定义打算 + 智能二周目提速）
 *
 * 首轮完整保留 10 拍电影感慢节奏显影与散沙退场防闪烁机制；
 * 当用户从分叉图谱回溯或二周目重访同一站时自动缩短等待直达抉择，并支持切回慢速重看。
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AI_DEADLINES } from "@/lib/llm-deadlines";
import "./journey.css";
import { InlineWaitSpinner, PrismWaitGlyph, WaitWaveDots } from "./WaitIndicator";
import { RehearsalTopbar } from "./RehearsalTopbar";
import type { CheckupContinuePayload } from "./checkup-schema";
import type { PersonalLinkDigest } from "../xray/local-memory-store";
import { PersonalSupplementPanel } from "../xray/PersonalSupplementDrawer";
import { SpotlightTour } from "../xray/SpotlightTour";
import type { PreMortemJourneyProgress } from "../xray/xray-archive-store";
import {
  PRE_MORTEM_JOURNEY_STEPS,
  TOUR_STORAGE_KEYS,
  hasSeenTour,
} from "../xray/tour-configs";
import {
  displaySelectionLabel,
  JOURNEY_CONSTANTS,
  type ChipDelta,
  type ChipKey,
  type ChipLevel,
  type CompletedRunRecord,
  type JourneyBundle,
  type JourneyCompletion,
  type JourneyEvent,
  type JourneyIdentity,
  type JourneyState,
  type JourneyStation,
  type ResolvedSource,
  type StationVisit,
  type TrajectoryChips,
} from "./journey-schema";
import {
  applyChipDelta,
  buildCoverage,
  buildJourneyCompletion,
  evaluateOptionLock,
  initialJourneyState,
  journeyReducer,
  journeyRevealSteps,
  resolveNextStationId,
  resolveStationCopy,
  staggerFor,
  stationAt,
} from "./journey-engine";
import { JOURNEY_SHELL } from "./journey-content";
import { sourceCitationLabel } from "./pre-mortem-evidence";
import { startReceiptWindScatter } from "./checkup-particles";

export interface CustomMoveRequest {
  bundle: JourneyBundle;
  station: JourneyStation;
  customText: string;
  currentChips: TrajectoryChips;
  flags: readonly string[];
  firstPart: CheckupContinuePayload;
}

export interface CustomMoveResult {
  customLabel: string;
  source: ResolvedSource;
  branchText: string;
  branchSupport: readonly ResolvedSource[];
  chipDelta: ChipDelta;
  nextStationId: string | null;
  customDefuses?: boolean;
  customReason?: { zh: string; en: string };
  customPayoff?: { zh: string; en: string };
}

export interface LiveStepRequest {
  bundle: JourneyBundle;
  firstPart: CheckupContinuePayload;
  visits: readonly StationVisit[];
  lastChoiceLabel: string;
  lastCustomText?: string;
  currentChips: TrajectoryChips;
  flags: readonly string[];
}

export interface DecisionJourneyProps {
  bundle: JourneyBundle;
  liveReadyBundle?: JourneyBundle | null;
  firstPart: CheckupContinuePayload;
  isEn: boolean;
  onComplete: (completion: JourneyCompletion, activeBundle: JourneyBundle) => void;
  onReset: () => void;
  onReturnHome?: () => void;
  onBackToCheckup?: (drafts: Readonly<Record<string, string>>) => void;
  initialChoiceDrafts?: Readonly<Record<string, string>>;
  initialSeenStationIds?: readonly string[];
  initialReplayTarget?: { targetStationId: string; runRecord: CompletedRunRecord } | null;
  initialProgress?: PreMortemJourneyProgress | null;
  onSeenStationsChange?: (ids: readonly string[]) => void;
  onProgressChange?: (progress: PreMortemJourneyProgress, activeBundle: JourneyBundle) => void;
  onEvaluateCustomMove?: (req: CustomMoveRequest) => Promise<CustomMoveResult>;
  onResolveLiveStep?: (req: LiveStepRequest) => Promise<JourneyStation | null>;
  supplementNote?: string;
  supplementLinks?: PersonalLinkDigest[];
  onChangeSupplementNote?: (nextNote: string) => void;
  onChangeSupplementLinks?: (nextLinks: PersonalLinkDigest[]) => void;
  onBlurSupplementNote?: () => void;
  onSaveSupplement?: () => void;
  supplementSaveStatus?: "idle" | "saved";
  supplementTopbarOpen?: boolean;
  onToggleSupplementTopbar?: () => void;
  onCloseSupplementTopbar?: () => void;
  onOpenSupplementModal?: () => void;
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
const CHOICE_COMMIT_MS = 1220;

type ChoreoBeat =
  | { kind: "time_type" }
  | { kind: "time_fade" }
  | { kind: "time_move" }
  | { kind: "situation" }
  | { kind: "risk" }
  | { kind: "evidence_heading" }
  | { kind: "evidence_quote"; index: number }
  | { kind: "evidence_cite"; index: number }
  | { kind: "question" }
  | { kind: "options" }
  | { kind: "reading_body" };

function chipDisplayMeta(
  family: "resource" | "general",
  isEn: boolean,
  customLabels?: Readonly<Record<ChipKey, string>>,
): Readonly<Record<ChipKey, { label: string; levels: Record<ChipLevel, string> }>> {
  if (isEn) {
    const isGen = family === "general";
    return {
      runway: {
        label: customLabels?.runway || (isGen ? "Bond Margin" : "Runway"),
        levels: { wide: "Ample", tight: "Tight", depleted: "Depleted" },
      },
      window: {
        label: customLabels?.window || (isGen ? "Exit Room" : "Pivot Room"),
        levels: { wide: "Open", tight: "Narrow", depleted: "Pinned" },
      },
      stamina: {
        label: customLabels?.stamina || "Stamina",
        levels: { wide: "Steady", tight: "Strained", depleted: "Drained" },
      },
    };
  }
  const isGen = family === "general";
  return {
    runway: {
      label: customLabels?.runway || (isGen ? "关系余地" : "现金余地"),
      levels: { wide: "尚宽", tight: "吃紧", depleted: "见底" },
    },
    window: {
      label: customLabels?.window || (isGen ? "转身余地" : "回旋窗口"),
      levels: { wide: "尚宽", tight: "收窄", depleted: "锁紧" },
    },
    stamina: {
      label: customLabels?.stamina || "心力余量",
      levels: { wide: "平稳", tight: "紧绷", depleted: "耗竭" },
    },
  };
}

function buildChoreoBeats(station: JourneyStation): ChoreoBeat[] {
  const beats: ChoreoBeat[] = [
    { kind: "time_type" },
    { kind: "time_fade" },
    { kind: "time_move" },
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
  liveReadyBundle,
  firstPart,
  isEn,
  onComplete,
  onReset,
  onReturnHome,
  onBackToCheckup,
  initialChoiceDrafts,
  initialSeenStationIds,
  initialReplayTarget,
  initialProgress,
  onSeenStationsChange,
  onProgressChange,
  onEvaluateCustomMove,
  onResolveLiveStep,
  supplementNote = "",
  supplementLinks = [],
  onChangeSupplementNote,
  onChangeSupplementLinks,
  onBlurSupplementNote,
  onSaveSupplement,
  supplementSaveStatus = "idle",
  supplementTopbarOpen = false,
  onToggleSupplementTopbar,
  onCloseSupplementTopbar,
  onOpenSupplementModal,
  searchHref,
  introBudgetMs = JOURNEY_CONSTANTS.INTRO_TOTAL_MS - JOURNEY_CONSTANTS.PARENT_EXIT_MS,
}: DecisionJourneyProps) {
  const [activeBundle, setActiveBundle] = useState<JourneyBundle>(bundle);
  const activeBundleRef = useRef<JourneyBundle>(bundle);
  const locale = activeBundle.contentLocale;
  const uiLocale: "zh" | "en" = isEn ? "en" : "zh";
  const shell = JOURNEY_SHELL[locale];
  const ui = JOURNEY_SHELL[uiLocale];
  const [reduced, setReduced] = useState(false);

  const [state, setStateRaw] = useState<JourneyState>(() => {
    const base = initialJourneyState(bundle, false, firstPart, initialSeenStationIds);
    if (initialReplayTarget) {
      const snap = initialReplayTarget.runRecord.nodeSnapshots[initialReplayTarget.targetStationId];
      if (snap) {
        return journeyReducer(
          base,
          {
            type: "JUMP_TO_NODE",
            targetStationId: initialReplayTarget.targetStationId,
            visitsBefore: snap.visitsBefore,
            chipsBefore: snap.chipsBefore,
            flagsBefore: snap.flagsBefore,
            choiceDrafts: snap.choiceDrafts,
            seenStationIds: initialSeenStationIds,
          },
          bundle,
        );
      }
    }
    if (initialProgress && bundle.stations.some((s) => s.id === initialProgress.currentStationId)) {
      return journeyReducer(
        base,
        {
          type: "JUMP_TO_NODE",
          targetStationId: initialProgress.currentStationId,
          visitsBefore: initialProgress.visits,
          chipsBefore: initialProgress.chips,
          flagsBefore: initialProgress.flags,
          choiceDrafts: initialProgress.choiceDrafts,
          seenStationIds: initialProgress.seenStationIds,
        },
        bundle,
      );
    }
    return {
      ...base,
      choiceDrafts: initialChoiceDrafts ? { ...initialChoiceDrafts } : {},
    };
  });

  const [beatIndex, setBeatIndex] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [revealedOptions, setRevealedOptions] = useState(0);
  const [restoredFromBack, setRestoredFromBack] = useState(Boolean(initialReplayTarget || initialProgress));
  const [forceSlowIds, setForceSlowIds] = useState<ReadonlySet<string>>(() => new Set());
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState("");
  const [customSubmitting, setCustomSubmitting] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [liveStepping, setLiveStepping] = useState(false);
  const [receiptDissolving, setReceiptDissolving] = useState(false);
  const [journeyTourOpen, setJourneyTourOpen] = useState(false);

  // 时间线第 1 站显影结束进入抉择态后，首次自动触发 4 步聚光引导；切走或提交时被动让位
  useEffect(() => {
    if (
      state.phase === "closing" ||
      state.phase === "handoff" ||
      state.phase === "choice_exit" ||
      state.phase === "receipt" ||
      customSubmitting ||
      liveStepping
    ) {
      setJourneyTourOpen(false);
      return;
    }
    if (
      state.visits.length !== 0 ||
      state.phase !== "await_choice" ||
      hasSeenTour(TOUR_STORAGE_KEYS.journey)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!hasSeenTour(TOUR_STORAGE_KEYS.journey)) {
        setJourneyTourOpen(true);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.visits.length, customSubmitting, liveStepping]);

  const stateRef = useRef<JourneyState>(state);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staggerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeFrameRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const optionItemRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const customCommitRef = useRef<HTMLDivElement | null>(null);
  const receiptHeroRef = useRef<HTMLDivElement | null>(null);
  const receiptCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const receiptLabelRef = useRef<HTMLParagraphElement | null>(null);
  const receiptValueRef = useRef<HTMLParagraphElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const titleTrackRef = useRef<HTMLSpanElement | null>(null);
  const notifiedRef = useRef(false);
  const hintShownRef = useRef(false);
  const pendingLiveStepRef = useRef<{ promise: Promise<JourneyStation | null>; token: number } | null>(null);
  const lastSeenSyncedRef = useRef<number>(-1);
  const lastProgressSigRef = useRef<string>("");

  useEffect(() => {
    if (!onProgressChange || state.phase === "closing" || notifiedRef.current) return;
    const curStationId = activeBundle.stations[state.stationIndex]?.id ?? "";
    const sig = `${curStationId}|${state.visits.length}|${state.seenStationIds.length}|${activeBundle.stations.length}|${Object.entries(state.choiceDrafts).map(([k, v]) => `${k}:${v}`).join(",")}`;
    if (lastProgressSigRef.current === sig) return;
    lastProgressSigRef.current = sig;
    onProgressChange(
      {
        visits: [...state.visits],
        chips: { ...state.chips },
        flags: [...state.flags],
        currentStationId: curStationId,
        seenStationIds: [...state.seenStationIds],
        choiceDrafts: { ...state.choiceDrafts },
      },
      activeBundle,
    );
  }, [
    onProgressChange,
    state.phase,
    state.stationIndex,
    state.visits,
    state.chips,
    state.flags,
    state.seenStationIds,
    state.choiceDrafts,
    activeBundle,
  ]);

  const go = useCallback((nextState: JourneyState, viaBack = false) => {
    const prev = stateRef.current;
    stateRef.current = nextState;
    setStateRaw(nextState);
    if (nextState.phase !== "receipt") {
      setReceiptDissolving(false);
    }
    if (nextState.phase === "intro" || nextState.phase === "station_enter" || nextState.phase === "reveal") {
      setRestoredFromBack(false);
    } else if (viaBack) {
      setRestoredFromBack(true);
    }
    if (nextState.phase === "intro" || (nextState.phase === "reveal" && (prev.phase !== "reveal" || prev.stationIndex !== nextState.stationIndex))) {
      setBeatIndex(0);
      setTypedChars(0);
      setRevealedOptions(0);
      setCustomOpen(false);
      setCustomText("");
      setCustomError(null);
    }
  }, []);

  useEffect(() => {
    if (!liveReadyBundle) return;
    const cur = activeBundleRef.current;
    if (cur.origin !== "live" || liveReadyBundle.sessionId !== cur.sessionId) return;
    const st = stateRef.current;
    if (st.phase === "closing" || st.phase === "handoff") return;
    if (
      st.pendingChoice !== null &&
      (st.visits.length + 1 >= cur.stations.length || Boolean(st.pendingChoice.isCustom))
    ) {
      return;
    }
    const visitedIds = new Set(st.visits.map((v) => v.stationId));
    const hasRemainingStation = cur.stations.some((s) => !visitedIds.has(s.id));
    if (st.visits.length >= cur.stations.length && (!hasRemainingStation || st.pendingNextStationId === null)) return;
    const curIds = new Set(cur.stations.map((s) => s.id));
    const hasNewFromReady = liveReadyBundle.stations.some((s) => !curIds.has(s.id));
    if (liveReadyBundle.stations.length <= cur.stations.length && !hasNewFromReady) return;
    const readyIds = new Set(liveReadyBundle.stations.map((s) => s.id));
    const priorExtras = cur.stations.filter((s) => !readyIds.has(s.id));
    const mergedStations = [...liveReadyBundle.stations, ...priorExtras];
    const mergedEntryRules = (() => {
      const baseRules = liveReadyBundle.entryRules ?? [];
      const curRules = cur.entryRules ?? [];
      if (curRules.length === 0) return liveReadyBundle.entryRules;
      if (baseRules.length === 0) return cur.entryRules;
      const coveredBranches = new Set<string>();
      for (const r of baseRules) {
        for (const b of r.branches ?? []) coveredBranches.add(b);
      }
      const extraRules = curRules.filter((r) => {
        if (!r.branches || r.branches.length === 0) return false;
        return r.branches.some((b) => !coveredBranches.has(b));
      });
      return extraRules.length > 0 ? [...baseRules, ...extraRules] : baseRules;
    })();
    const merged: JourneyBundle = {
      ...liveReadyBundle,
      stations: mergedStations,
      ...(mergedEntryRules ? { entryRules: mergedEntryRules } : {}),
      ...(mergedStations.length > liveReadyBundle.stations.length && (cur.topology === "dag" || liveReadyBundle.topology === "dag")
        ? { topology: "dag" as const }
        : {}),
      ...(cur.sourceCatalog || liveReadyBundle.sourceCatalog
        ? { sourceCatalog: { ...(cur.sourceCatalog ?? {}), ...(liveReadyBundle.sourceCatalog ?? {}) } }
        : {}),
    };
    const currentStationId = cur.stations[stateRef.current.stationIndex]?.id;
    activeBundleRef.current = merged;
    setActiveBundle(merged);
    if (currentStationId) {
      const nextIdx = merged.stations.findIndex((s) => s.id === currentStationId);
      if (nextIdx >= 0 && nextIdx !== stateRef.current.stationIndex) {
        const patched = { ...stateRef.current, stationIndex: nextIdx };
        stateRef.current = patched;
        setStateRaw(patched);
      }
    }
  }, [liveReadyBundle]);

  useEffect(() => {
    if (state.seenStationIds.length !== lastSeenSyncedRef.current) {
      lastSeenSyncedRef.current = state.seenStationIds.length;
      onSeenStationsChange?.(state.seenStationIds);
    }
  }, [state.seenStationIds, onSeenStationsChange]);

  const dispatch = useCallback((event: JourneyEvent, overrideBundle?: JourneyBundle) => {
    const targetBundle = overrideBundle || activeBundleRef.current;
    const nextState = journeyReducer(stateRef.current, event, targetBundle);
    if (nextState !== stateRef.current) go(nextState, event.type === "BACK" || event.type === "JUMP_TO_NODE");
  }, [go]);

  const identity = useCallback((): JourneyIdentity => {
    const s = stateRef.current;
    const station = stationAt(activeBundleRef.current, s.stationIndex);
    return {
      sessionId: s.sessionId,
      journeyId: s.journeyId,
      stationId: station ? station.id : "",
      phaseToken: s.phaseToken,
    };
  }, []);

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

  useEffect(() => {
    const cur = stateRef.current;
    if (cur.reducedMotion === reduced) return;
    const curStation = stationAt(activeBundleRef.current, cur.stationIndex);
    const shouldAdvanceToAwait = reduced && (cur.phase === "intro" || cur.phase === "reveal");
    const nextPhase = shouldAdvanceToAwait
      ? (curStation ? (curStation.mode === "reading" ? "await_read" : "await_choice") : "handoff")
      : cur.phase;
    const patched: JourneyState = {
      ...cur,
      reducedMotion: reduced,
      phase: nextPhase,
      phaseToken: shouldAdvanceToAwait ? cur.phaseToken + 1 : cur.phaseToken,
      visibleChars: 0,
      revealStep: shouldAdvanceToAwait && curStation ? journeyRevealSteps(curStation).length : cur.revealStep,
    };
    stateRef.current = patched;
    setStateRaw(patched);
  }, [reduced]);

  const station = stationAt(activeBundle, state.stationIndex);
  const isDag = activeBundle.topology === "dag";
  const total = isDag ? (activeBundle.expectedDepth || 4) : activeBundle.stations.length;
  const currentStepDepth = isDag
    ? Math.min(total, state.visits.length + (state.phase === "handoff" || state.phase === "closing" ? 0 : 1))
    : state.stationIndex + 1;

  const isRevisitedStation = Boolean(
    station && state.seenStationIds.includes(station.id) && !forceSlowIds.has(station.id),
  );

  const beats = useMemo(() => (station ? buildChoreoBeats(station) : []), [station]);
  const effectiveCopy = useMemo(
    () => (station ? resolveStationCopy(station, state.flags) : null),
    [station, state.flags],
  );

  const chipMeta = useMemo(
    () => chipDisplayMeta(firstPart.family, isEn, activeBundle.chipLabels),
    [firstPart.family, isEn, activeBundle.chipLabels],
  );

  // 当前全局紧张度（驱动舞台顶光渐变温度）
  const tensionLevel = useMemo<"calm" | "strained" | "critical">(() => {
    const levels = [state.chips.runway, state.chips.window, state.chips.stamina];
    if (levels.includes("depleted")) return "critical";
    if (levels.includes("tight")) return "strained";
    return "calm";
  }, [state.chips]);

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
    if (current.phase === "closing" || customSubmitting || liveStepping) return;
    clearTimers();
    pendingLiveStepRef.current = null;
    notifiedRef.current = false;
    const curStation = stationAt(activeBundleRef.current, current.stationIndex);
    const canUndo = current.pendingChoice || current.visits.some((v) => v.stationId === curStation?.id);
    if (current.visits.length === 0 && !canUndo) {
      if (onBackToCheckup) onBackToCheckup(current.choiceDrafts ?? {});
      else onReset();
    } else {
      dispatch({ type: "BACK", ...identity() });
    }
  }, [clearTimers, customSubmitting, liveStepping, dispatch, identity, onBackToCheckup, onReset]);

  /* 入场居中坐标预测量 */
  useIsomorphicLayoutEffect(() => {
    if (reduced || isRevisitedStation || state.phase !== "reveal" || beatIndex > 1) return;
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
  }, [state.phase, state.stationIndex, beatIndex, reduced, isRevisitedStation]);

  /* ── 唯一权威阶段计时器与 10 拍分层显影调度器 ── */
  useEffect(() => {
    clearTimers();
    const s = stateRef.current;
    const instant = reduced;

    // 实时动态按步续演衔接：若 station_exit 时前一步触发的异步动态生成仍在进行，先温柔接管等待。
    if (s.phase === "station_exit" && pendingLiveStepRef.current) {
      const pending = pendingLiveStepRef.current;
      let cancelled = false;
      const timerPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), AI_DEADLINES.liveStepClient));
      setLiveStepping(true);
      void Promise.race([pending.promise, timerPromise]).then((dynStation) => {
        if (cancelled) return;
        setLiveStepping(false);
        pendingLiveStepRef.current = null;
        if (dynStation) {
          const prevBundle = activeBundleRef.current;
          const depth = prevBundle.expectedDepth || 4;
          let patchedDyn = dynStation;
          if (patchedDyn.mode === "choice") {
            const dynLayer = patchedDyn.layer ?? (stateRef.current.visits.length + 1);
            if (dynLayer >= depth) {
              patchedDyn = {
                ...patchedDyn,
                options: patchedDyn.options.map((opt) => ({ ...opt, nextStationId: null })) as unknown as typeof patchedDyn.options,
              };
            } else if (prevBundle.topology === "dag") {
              const prevNextId = stateRef.current.pendingNextStationId;
              const prevNextStation = prevNextId ? prevBundle.stations.find((x) => x.id === prevNextId) : undefined;
              const step3Fallback = (prevNextStation?.mode === "choice" ? prevNextStation.options[0]?.nextStationId : undefined)
                ?? prevBundle.stations.find((x) => (x.layer ?? 1) === depth)?.id
                ?? null;
              patchedDyn = {
                ...patchedDyn,
                options: patchedDyn.options.map((opt) =>
                  opt.nextStationId !== undefined ? opt : { ...opt, nextStationId: step3Fallback },
                ) as unknown as typeof patchedDyn.options,
              };
            }
          }
          const exists = prevBundle.stations.some((st) => st.id === patchedDyn.id);
          const nextBundle: JourneyBundle = exists
            ? prevBundle
            : { ...prevBundle, stations: [...prevBundle.stations, patchedDyn] };
          activeBundleRef.current = nextBundle;
          setActiveBundle(nextBundle);
          // 把 pendingNextStationId 精确指向刚生成的动态站
          const patched = { ...stateRef.current, pendingNextStationId: patchedDyn.id };
          stateRef.current = patched;
          setStateRaw(patched);
          dispatch({ type: "PHASE_ELAPSED", ...identity(), phaseToken: patched.phaseToken }, nextBundle);
          return;
        }
        const patchedNull = { ...stateRef.current, pendingNextStationId: null };
        stateRef.current = patchedNull;
        setStateRaw(patchedNull);
        dispatch({ type: "PHASE_ELAPSED", ...identity(), phaseToken: patchedNull.phaseToken });
      });
      return () => {
        cancelled = true;
      };
    }

    let delay: number | null = null;
    switch (s.phase) {
      case "intro": delay = instant ? 0 : (isRevisitedStation ? 160 : introBudgetMs); break;
      case "choice_exit": delay = instant ? 0 : CHOICE_COMMIT_MS; break;
      case "receipt": delay = instant ? 420 : null; break;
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
      // 智能节奏记忆：已看过的旧站自动缩短至 260ms 整段快速停靠抉择，首轮保持全速慢演绎
      if (instant || isRevisitedStation || !currentBeat) {
        phaseTimerRef.current = setTimeout(() => {
          phaseTimerRef.current = null;
          if (stateRef.current.phaseToken !== s.phaseToken) return;
          finishRevealInReducer();
        }, instant ? 0 : 260);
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
  }, [state.phase, state.phaseToken, state.stationIndex, beatIndex, reduced, isRevisitedStation]);

  useEffect(() => {
    if (state.phase !== "reveal" && state.phase !== "await_choice" && state.phase !== "await_read" && state.phase !== "receipt") return;
    if (stageRef.current && typeof stageRef.current.scrollTo === "function") stageRef.current.scrollTo(0, 0);
    if (state.phase === "receipt" && typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    if (state.phase !== "receipt") titleRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.stationIndex, state.phase]);

  useEffect(() => {
    if (state.phase !== "closing" || notifiedRef.current) return;
    let usedBundle = activeBundleRef.current;
    let completion = buildJourneyCompletion(usedBundle, state.visits, firstPart, state.handoffConfirmed);
    if (!completion && usedBundle !== bundle) {
      const fallbackCompletion = buildJourneyCompletion(bundle, state.visits, firstPart, state.handoffConfirmed);
      if (fallbackCompletion) {
        completion = fallbackCompletion;
        usedBundle = bundle;
      }
    }
    if (!completion) return;
    notifiedRef.current = true;
    onComplete(completion, usedBundle);
  }, [state.phase, state.visits, state.handoffConfirmed, firstPart, onComplete, bundle]);

  const maybeScheduleLiveNextStep = useCallback((lastChoiceLabel: string, delta: ChipDelta | undefined, customRawText?: string, chosenOptionId?: string): boolean => {
    const curBundle = activeBundleRef.current;
    const curState = stateRef.current;
    const curStation = stationAt(curBundle, curState.stationIndex);
    if (!curStation) return false;
    const applied = applyChipDelta(curState.chips, curState.flags, delta);
    const chosenOpt = curStation.mode === "choice"
      ? curStation.options.find((o) => o.id === chosenOptionId)
      : undefined;
    const isTrajectoryPivot =
      !customRawText &&
      curBundle.origin === "live" &&
      Boolean(
        chosenOpt &&
          /(?:边.*边|在线|兼职|保留|不辞|外包|接单|混用|折中|先试|先留|在职)/.test(chosenOpt.label),
      );
    const targetNextId = !customRawText
      ? resolveNextStationId(curStation, chosenOptionId ?? null, applied.chips, applied.flags, curBundle)
      : null;
    const hasPlannedNext = Boolean(targetNextId && curBundle.stations.some((s) => s.id === targetNextId));
    const preferLive = Boolean(customRawText) || (curBundle.origin === "live" && (!hasPlannedNext || isTrajectoryPivot));
    if (!preferLive || !onResolveLiveStep) return false;
    if (curState.visits.length + 1 >= (curBundle.expectedDepth || 4)) return false;
    const placeholderVisit: StationVisit = {
      kind: "choice",
      stationId: curStation.id,
      selection: {
        stationId: curStation.id,
        timeLabel: curStation.timeLabel,
        optionId: "step",
        optionLabel: lastChoiceLabel,
        provenance: curStation.evidence[0] || (curStation.mode === "choice" ? curStation.options[0].source : {
          kind: "answer-summary", sourceId: "x", quote: lastChoiceLabel, url: "https://www.zhihu.com", authorName: null, voteupCount: null,
        }),
        branch: null,
      },
      chipsAfter: applied.chips,
      flagsAfter: applied.flags,
    };
    const nextToken = curState.phaseToken + 1;
    pendingLiveStepRef.current = {
      token: nextToken,
      promise: onResolveLiveStep({
        bundle: curBundle,
        firstPart,
        visits: [...curState.visits, placeholderVisit],
        lastChoiceLabel,
        lastCustomText: customRawText,
        currentChips: applied.chips,
        flags: applied.flags,
      }),
    };
    return true;
  }, [firstPart, onResolveLiveStep]);

  const handleChooseOption = useCallback((optionId: string) => {
    if (stateRef.current.phase !== "await_choice" || !station || station.mode !== "choice") return;
    const chosen = station.options.find((o) => o.id === optionId);
    if (!chosen) return;
    const lock = evaluateOptionLock(chosen, stateRef.current.chips, stateRef.current.flags, locale);
    if (lock.locked) return;
    const awaitLiveStep = maybeScheduleLiveNextStep(chosen.label, chosen.chipDelta, undefined, chosen.id);
    dispatch({ type: "CHOOSE", optionId: chosen.id, awaitLiveStep, ...identity() });
  }, [station, locale, maybeScheduleLiveNextStep, dispatch, identity]);

  const handleSubmitCustom = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (stateRef.current.phase !== "await_choice" || !station || station.mode !== "choice") return;
    const clean = customText.trim().slice(0, 50);
    if (clean.length < 2 || customSubmitting) {
      setCustomError(uiLocale === "en" ? "Enter at least a short sentence." : "请写下至少几个字的做法或打算。");
      return;
    }
    setCustomError(null);
    setCustomSubmitting(true);
    try {
      if (!onEvaluateCustomMove) throw new Error("CUSTOM_EVALUATION_UNAVAILABLE");
      const result = await onEvaluateCustomMove({
            bundle: activeBundleRef.current,
            station,
            customText: clean,
            currentChips: stateRef.current.chips,
            flags: stateRef.current.flags,
            firstPart,
          });
      if (stateRef.current.phase !== "await_choice") return;
      const awaitLiveStep = maybeScheduleLiveNextStep(result.customLabel, result.chipDelta, clean);
      dispatch({
        type: "CHOOSE_CUSTOM",
        optionId: `custom-${station.id}`,
        customText: clean,
        customLabel: result.customLabel,
        source: result.source,
        branchText: result.branchText,
        branchSupport: result.branchSupport,
        chipDelta: result.chipDelta,
        nextStationId: result.nextStationId,
        customDefuses: result.customDefuses,
        customReason: result.customReason,
        customPayoff: result.customPayoff,
        awaitLiveStep,
        ...identity(),
      });
    } catch {
      if (stateRef.current.phase === "await_choice") {
        setCustomError(uiLocale === "en"
          ? "This move could not be checked yet. Your text is saved; retry or choose an existing move."
          : "这条打算暂未核对成功，内容已保留；可以重试，或选择现有做法。");
      }
    } finally {
      setCustomSubmitting(false);
    }
  }, [station, customText, customSubmitting, uiLocale, onEvaluateCustomMove, firstPart, locale, maybeScheduleLiveNextStep, dispatch, identity]);

  const skipCurrentSegment = useCallback((event?: React.SyntheticEvent) => {
    if (event) {
      const target = event.target as HTMLElement | null;
      if (target && target.closest("button, a, input, form, [data-no-skip]")) return;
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
    if (target && target !== event.currentTarget && target.closest("button, a, input, form, [data-no-skip]")) return;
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

  const isChoiceCommit = state.phase === "choice_exit" && !reduced;
  const isReceiptQuiet = state.phase === "receipt" && !reduced;
  const scattering =
    state.phase === "station_exit" && station?.mode === "reading";

  // 统一连续 FLIP 过渡：图 1 被选中的文案在首帧严格贴合原位置与原字号，再慢速滑移放大直达图 2 居中态，彻底消除闪现跳变
  useIsomorphicLayoutEffect(() => {
    const heroEl = receiptHeroRef.current;
    const valueEl = receiptValueRef.current;
    const labelEl = receiptLabelRef.current;
    if (state.phase !== "choice_exit" || reduced || !state.pendingChoice || !heroEl || !valueEl || !labelEl) {
      return undefined;
    }

    const targetEl = state.pendingChoice.isCustom
      ? customCommitRef.current
      : optionItemRefs.current[state.pendingChoice.optionId];
    const fromTitleEl =
      (targetEl?.querySelector(".jr-option-title") as HTMLElement | null) ?? targetEl;

    heroEl.removeAttribute("data-morph");
    valueEl.style.transition = "none";
    valueEl.style.transform = "translate3d(0px, 0px, 0px) scale(1)";
    valueEl.style.opacity = "1";
    labelEl.style.transition = "none";

    if (fromTitleEl && typeof window !== "undefined") {
      const fromRect = fromTitleEl.getBoundingClientRect();
      const toRect = valueEl.getBoundingClientRect();
      if (fromRect.width > 0 && toRect.width > 0 && fromRect.height > 0 && toRect.height > 0) {
        const fromFont = parseFloat(window.getComputedStyle(fromTitleEl).fontSize) || 15.5;
        const toFont = parseFloat(window.getComputedStyle(valueEl).fontSize) || 38;
        const scaleByFont = fromFont / toFont;
        const scaleByBox = Math.min(fromRect.width / toRect.width, fromRect.height / toRect.height);
        const sameLineCount = Math.abs(fromRect.height / fromFont - toRect.height / toFont) < 0.45;
        const initScale = Math.max(0.3, Math.min(0.88, sameLineCount ? scaleByFont : scaleByBox));
        const dx = Math.round((fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2));
        const dy = Math.round((fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2));

        valueEl.style.transform = `translate3d(${dx}px, ${dy}px, 0px) scale(${initScale})`;
        labelEl.style.opacity = "0";
        labelEl.style.transform = "translate3d(0px, 12px, 0px)";
      } else {
        valueEl.style.transform = "translate3d(0px, 16px, 0px) scale(0.84)";
        valueEl.style.opacity = "0.2";
        labelEl.style.opacity = "0";
        labelEl.style.transform = "translate3d(0px, 12px, 0px)";
      }
    }

    let cancelled = false;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      if (cancelled) return;
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        heroEl.setAttribute("data-morph", "active");
        valueEl.style.transition =
          "transform 1100ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease";
        valueEl.style.transform = "translate3d(0px, 0px, 0px) scale(1)";
        valueEl.style.opacity = "1";
        labelEl.style.transition =
          "opacity 620ms 440ms cubic-bezier(0.22, 1, 0.36, 1), transform 620ms 440ms cubic-bezier(0.22, 1, 0.36, 1)";
        labelEl.style.opacity = "1";
        labelEl.style.transform = "translate3d(0px, 0px, 0px)";
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [state.phase, state.phaseToken, state.pendingChoice, reduced]);

  useEffect(() => {
    if (state.phase !== "receipt" || reduced) {
      setReceiptDissolving(false);
      return undefined;
    }
    if (receiptHeroRef.current) {
      receiptHeroRef.current.removeAttribute("data-morph");
    }
    if (receiptValueRef.current) {
      receiptValueRef.current.style.transition = "none";
      receiptValueRef.current.style.transform = "translate3d(0px, 0px, 0px) scale(1)";
      receiptValueRef.current.style.opacity = "1";
    }
    if (receiptLabelRef.current) {
      receiptLabelRef.current.style.transition = "none";
      receiptLabelRef.current.style.transform = "translate3d(0px, 0px, 0px)";
      receiptLabelRef.current.style.opacity = "1";
    }
    let cancelled = false;
    setReceiptDissolving(false);
    const tokenSnapshot = state.phaseToken;
    const stopRef = { current: () => {} };
    const raf = requestAnimationFrame(() => {
      if (cancelled || stateRef.current.phase !== "receipt" || stateRef.current.phaseToken !== tokenSnapshot) return;
      const canvas = receiptCanvasRef.current;
      if (!canvas) {
        elapsed();
        return;
      }
      const isDark = typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark";
      stopRef.current = startReceiptWindScatter({
        canvas,
        labelEl: receiptLabelRef.current,
        valueEl: receiptValueRef.current,
        isDark,
        holdMs: 880,
        onDissolveStart: () => {
          if (!cancelled) setReceiptDissolving(true);
        },
        onFinished: () => {
          if (!cancelled && stateRef.current.phase === "receipt" && stateRef.current.phaseToken === tokenSnapshot) {
            elapsed();
          }
        },
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stopRef.current();
    };
  }, [state.phase, state.phaseToken, reduced, elapsed]);

  const stationBodyHidden =
    (state.phase === "receipt" && reduced) ||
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
    if (!isRevealing || isRevisitedStation) return "landed";
    if (activeBeat?.kind === "time_type") return "type";
    if (activeBeat?.kind === "time_fade") return "fade";
    if (activeBeat?.kind === "time_move") return "move";
    return "landed";
  })();

  const displayedTimeLabel =
    station && timeStage === "type"
      ? Array.from(station.timeLabel).slice(0, typedChars).join("")
      : (station?.timeLabel ?? "");

  const riskScatter = useMemo(
    () => staggerFor(effectiveCopy?.riskLabel || station?.risk.label || ""),
    [effectiveCopy, station],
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
    if (stationBodyHidden || (isRevealing && !isRevisitedStation && (idx === -1 || beatIndex < idx))) return null;
    const isTypingHere = isRevealing && !isRevisitedStation && beatIndex === idx;
    const visibleText = isTypingHere
      ? Array.from(quoteText).slice(0, typedChars).join("")
      : quoteText;
    const scatterHere = scattering && !reduced;
    return (
      <div
        className="jr-segment jr-seg-evidence"
        data-typing={isTypingHere ? "true" : "false"}
        key={`seg-ev-${evIndex}`}
      >
        <span className="jr-evidence-quotemark" aria-hidden="true">“</span>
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

  const handoffRows = useMemo(() => {
    if (state.phase !== "handoff") return [];
    const cov = buildCoverage(activeBundle, state.visits, state.flags);
    return state.visits.map((visit, idx) => {
      const st = activeBundle.stations.find((s) => s.id === visit.stationId) ?? activeBundle.stations[idx];
      const riskLabel = st ? resolveStationCopy(st, state.flags).riskLabel : "";
      if (visit.kind === "reading") {
        return {
          key: `${visit.stationId}-${idx}`,
          timeLabel: visit.timeLabel,
          riskLabel,
          choiceLabel: isEn ? "Read lived experience" : "参照过来人经历",
          tone: "neutral" as const,
        };
      }
      const covItem = cov.all.find((c) => c.stationId === visit.stationId);
      const tone: "defused" | "open" | "neutral" =
        covItem?.defuses === true ? "defused" : covItem?.defuses === false ? "open" : "neutral";
      return {
        key: `${visit.stationId}-${idx}`,
        timeLabel: visit.selection.timeLabel,
        riskLabel: covItem?.riskLabel || riskLabel,
        choiceLabel: displaySelectionLabel(visit.selection),
        tone,
      };
    });
  }, [state.phase, state.visits, state.flags, activeBundle, isEn]);

  const hasSupplementContent = supplementNote.trim().length > 0 || supplementLinks.length > 0;
  const supplementSummary = [
    supplementNote.trim() ? (isEn ? "note" : `${supplementNote.trim().length}字`) : "",
    supplementLinks.length > 0 ? (isEn ? `${supplementLinks.length}L` : `${supplementLinks.length}链`) : "",
  ].filter(Boolean).join("·");

  return (
    <div
      className="jr-root"
      data-reduced={reduced ? "true" : "false"}
      data-phase={state.phase}
      data-phase-token={state.phaseToken}
      data-beat={activeBeat?.kind ?? state.phase}
      data-time-stage={reduced || isRevisitedStation ? "landed" : timeStage}
      data-tension={tensionLevel}
      data-step-depth={currentStepDepth}
      data-reveal-step={state.revealStep}
      data-visible-chars={state.visibleChars}
      data-station-index={state.stationIndex}
      data-station-count={total}
      data-session={activeBundle.sessionId}
      data-journey={activeBundle.id}
      data-partial={activeBundle.quality === "partial" ? "true" : "false"}
    >
      <RehearsalTopbar
        decision={firstPart.decision}
        isEn={isEn}
        onBack={onReturnHome ?? onReset}
        hasSupplement={hasSupplementContent}
        supplementSummary={supplementSummary || undefined}
        supplementOpen={supplementTopbarOpen}
        supplementTourId={state.phase !== "closing" && state.phase !== "handoff" ? "supplement" : undefined}
        onToggleSupplement={
          state.phase !== "closing" && state.phase !== "handoff" && onChangeSupplementNote
            ? () => {
                setJourneyTourOpen(false);
                onToggleSupplementTopbar?.();
              }
            : undefined
        }
        supplementPanel={
          onChangeSupplementNote && onChangeSupplementLinks ? (
            <PersonalSupplementPanel
              noteText={supplementNote}
              links={supplementLinks}
              onChangeNote={onChangeSupplementNote}
              onChangeLinks={onChangeSupplementLinks}
              onBlurNote={onBlurSupplementNote}
              onSaveManual={onSaveSupplement}
              saveFeedback={supplementSaveStatus}
              isEn={isEn}
              variant="pre-mortem"
              onOpenGlobalModal={() => {
                onCloseSupplementTopbar?.();
                onOpenSupplementModal?.();
              }}
            />
          ) : undefined
        }
        onOpenTour={
          state.phase !== "closing" && state.phase !== "handoff" && !liveStepping
            ? () => {
                onCloseSupplementTopbar?.();
                setJourneyTourOpen(true);
              }
            : undefined
        }
      />

      {state.phase !== "closing" && (
        <nav className="jr-back-row jr-nav-strip" aria-label={isEn ? "Journey navigation" : "推演导航"}>
          <button type="button" className="jr-back-btn" disabled={customSubmitting || liveStepping} onClick={goBack}>
            {isEn ? "← Previous" : "← 上一步"}
          </button>
          {station?.branchTag && state.phase !== "handoff" && (
            <span className="jr-branch-tag">{station.branchTag}</span>
          )}
          {station && isRevisitedStation && state.phase !== "handoff" && (
            <button
              type="button"
              className="jr-replay-pacing-btn"
              data-no-skip
              onClick={() => {
                setForceSlowIds((prev) => new Set(prev).add(station.id));
                setBeatIndex(0);
                setTypedChars(0);
                setRevealedOptions(0);
                go({
                  ...stateRef.current,
                  phase: "reveal",
                  revealStep: 0,
                  phaseToken: stateRef.current.phaseToken + 1,
                });
              }}
            >
              {isEn ? "Replay story pacing" : "慢速重看本站"}
            </button>
          )}
        </nav>
      )}

      {state.phase !== "closing" && state.phase !== "handoff" && (firstPart.selections.length > 0 || (firstPart.xrayMemory?.items.length ?? 0) > 0) && (
        <div className="jr-premise-strip" aria-label={uiLocale === "en" ? "Checkup context carried forward" : "带入的前序问题与筛选记忆"}>
          <span className="jr-premise-label">
            {firstPart.xrayMemory?.items.length
              ? (uiLocale === "en" ? "Imported filter & Q&A:" : "导入筛选与基础情况：")
              : (uiLocale === "en" ? "Context from Q&A:" : "前序问题环境：")}
          </span>
          {firstPart.xrayMemory?.items.slice(0, 3).map((item, idx) => (
            <span key={`xray-${idx}-${item.label}`} className="jr-premise-chip">
              {item.label}{uiLocale === "en" ? ": " : "："}{item.valueLabel}
            </span>
          ))}
          {firstPart.selections.map((sel, idx) => (
            <span key={`${idx}-${sel.option}`} className="jr-premise-chip">
              {sel.option}
            </span>
          ))}
        </div>
      )}

      <div
        className="jr-stage"
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label={ui.stepSemantic(currentStepDepth, total)}
        onClick={(event) => {
          if (state.phase === "reveal") skipCurrentSegment(event);
          else if (state.phase === "choice_exit" || state.phase === "receipt") elapsed();
        }}
        onKeyDown={onStageKeyDown}
      >
        {state.phase === "intro" && <div className="jr-intro" aria-hidden="true" />}

        {liveStepping && (
          <div className="jr-stepping-note" role="status" aria-live="polite">
            <PrismWaitGlyph size="md" />
            <p className="jr-stepping-text">
              {isEn
                ? "Extending the next crossroads from real Zhihu stories"
                : "正在顺着你刚才这一步推演后面的现实现场"}
              <WaitWaveDots />
            </p>
          </div>
        )}

        {station && !liveStepping && state.phase !== "intro" && state.phase !== "station_enter" && state.phase !== "closing" && (
          <article
            className="jr-station"
            key={station.id}
            data-scatter={scattering && !reduced ? "true" : "false"}
            data-choice-commit={isChoiceCommit ? "true" : "false"}
            data-receipt-quiet={isReceiptQuiet ? "true" : "false"}
            data-restored={(restoredFromBack || isRevisitedStation) && !reduced ? "true" : "false"}
          >
            {!stationBodyHidden && (
              <>
                <h2
                  className="jr-time"
                  ref={titleRef}
                  tabIndex={-1}
                  data-time-stage={reduced || isRevisitedStation ? "landed" : timeStage}
                >
                  <span className="jr-time-track" ref={titleTrackRef}>
                    <span className="jr-time-measure" aria-hidden="true">{station.timeLabel}</span>
                    <span className="jr-time-visible" aria-hidden="true">
                      {displayedTimeLabel}
                      {timeStage === "type" && !reduced && !isRevisitedStation && <span className="jr-caret" aria-hidden="true" />}
                    </span>
                  </span>
                  <span className="jr-sr-only">{station.timeLabel}</span>
                </h2>
                <p className="jr-sr-only">{ui.stepSemantic(currentStepDepth, total)}</p>

                <div className="jr-three" aria-live="polite" aria-atomic="false">
                  {beatShown("situation") && (
                    <section data-journey-tour="risk" className="jr-risk-hero" aria-label={shell.segmentSituation}>
                      {renderFadeSegment(true, shell.segmentSituation, effectiveCopy?.situation || station.situation, "jr-seg-situation", "seg-situation")}
                      {beatShown("risk") && (
                        <div className="jr-risk" data-scatter={scattering && !reduced ? "true" : "false"}>
                          <span className="jr-risk-dot" aria-hidden="true" />
                          <span className="jr-risk-tag" aria-hidden="true">
                            {"riskBadge" in shell ? shell.riskBadge : (isEn ? "Core Pitfall" : "核心隐患")}
                          </span>
                          <span className="jr-risk-label" aria-hidden={scattering && !reduced ? undefined : "true"}>
                            {scattering && !reduced
                              ? <ScatterText text={effectiveCopy?.riskLabel || station.risk.label} stagger={riskScatter.stagger} />
                              : (effectiveCopy?.riskLabel || station.risk.label)}
                          </span>
                          {!(scattering && !reduced) && <span className="jr-sr-only">{effectiveCopy?.riskLabel || station.risk.label}</span>}
                        </div>
                      )}
                    </section>
                  )}
                  {station.evidence.length > 0 && beatShown("evidence_heading") && (
                    <div data-journey-tour="evidence">
                      <p className={`jr-segment-label jr-evidence-heading${!reduced ? " jr-beat-fade" : ""}`}>
                        {shell.segmentEvidence}
                      </p>
                      {station.evidence.map((e, i) => {
                        const qShown = beatShown("evidence_quote", i);
                        const cShown = beatShown("evidence_cite", i);
                        if (!qShown && !cShown) return null;
                        return (
                          <div
                            className="jr-evidence jr-evidence-card"
                            data-cited={cShown ? "true" : "false"}
                            key={`ev-${i}`}
                          >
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
                  )}
                </div>

                {station.mode === "choice" && beatShown("question") && (
                  <div
                    data-journey-tour={station.allowCustomInput !== false ? "choices" : undefined}
                    className="jr-choices"
                  >
                    <p className={`jr-question${!reduced ? " jr-beat-fade" : ""}`}>{shell.question}</p>
                    {beatShown("options") && (
                      <>
                        <ul className="jr-option-list">
                          {station.options.map((option, i) => {
                            const shown = reduced || isRevisitedStation || !isRevealing || i < revealedOptions;
                            if (!shown) return null;
                            const chosen = (state.pendingChoice?.optionId ?? state.choiceDrafts?.[station.id]) === option.id;
                            const isChosenCommit = isChoiceCommit && state.pendingChoice?.optionId === option.id && !state.pendingChoice.isCustom;
                            const lock = evaluateOptionLock(option, state.chips, state.flags, locale);
                            return (
                              <li
                                key={option.id}
                                ref={(el) => {
                                  optionItemRefs.current[option.id] = el;
                                }}
                                data-chosen-item={isChosenCommit ? "true" : "false"}
                                style={
                                  !reduced && !isRevisitedStation && isRevealing
                                    ? { animationDelay: `${i * 55}ms` }
                                    : undefined
                                }
                              >
                                <button
                                  type="button"
                                  className="jr-option"
                                  data-chosen={chosen ? "true" : "false"}
                                  data-locked={lock.locked ? "true" : "false"}
                                  data-warned={lock.warned ? "true" : "false"}
                                  disabled={state.phase !== "await_choice" || lock.locked || customSubmitting}
                                  aria-disabled={lock.locked ? "true" : undefined}
                                  aria-pressed={chosen}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleChooseOption(option.id);
                                  }}
                                >
                                  <span className="jr-option-index" aria-hidden="true">0{i + 1}</span>
                                  <span className="jr-option-body">
                                    <span className="jr-option-title-row">
                                      <span className="jr-option-title">{option.label}</span>
                                      {lock.warned && (
                                        <span className="jr-option-warn-badge">
                                          {isEn ? "⚠ Strain warning" : "⚠ 余地吃紧提醒"}
                                        </span>
                                      )}
                                    </span>
                                    {lock.locked && lock.reason && (
                                      <span className="jr-option-lock-why">{lock.reason}</span>
                                    )}
                                    {lock.warned && lock.reason && (
                                      <span className="jr-option-warn-why">{lock.reason}</span>
                                    )}
                                  </span>
                                  <span className="jr-option-arrow" aria-hidden="true">
                                    {lock.locked ? "⊘" : "→"}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>

                        {(state.phase === "await_choice" || (isChoiceCommit && state.pendingChoice?.isCustom)) && station.allowCustomInput !== false && (
                          <div
                            className="jr-custom-wrap"
                            ref={customCommitRef}
                            data-chosen-custom={isChoiceCommit && state.pendingChoice?.isCustom ? "true" : "false"}
                            data-no-skip
                          >
                            {isChoiceCommit && state.pendingChoice?.isCustom ? (
                              <div className="jr-option jr-custom-commit-card" data-chosen="true">
                                <span className="jr-option-body">
                                  <span className="jr-option-title-row">
                                    <span className="jr-option-title">{displaySelectionLabel(state.pendingChoice)}</span>
                                  </span>
                                </span>
                              </div>
                            ) : !customOpen ? (
                              <button
                                type="button"
                                className="jr-custom-toggle"
                                disabled={customSubmitting}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setCustomOpen(true);
                                }}
                              >
                                {isEn ? "+ Write my own coping plan" : "＋ 如果上面都不像我，写下你的应对打算"}
                              </button>
                            ) : (
                              <form className="jr-custom-form" onSubmit={handleSubmitCustom} onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="text"
                                  className="jr-custom-input"
                                  maxLength={50}
                                  value={customText}
                                  disabled={customSubmitting}
                                  onChange={(e) => setCustomText(e.target.value)}
                                  placeholder={
                                    isEn
                                      ? "What coping strategy would you use? (under 50 chars)"
                                      : activeBundle.origin === "flagship" && activeBundle.id === "kaoyan_2026"
                                        ? "比如：三月立刻转投春招、或先工作攒钱后再看二战…"
                                        : "写下你打算采取的具体应对做法（50字内）…"
                                  }
                                  aria-label={isEn ? "Custom coping strategy" : "自定义应对策略"}
                                />
                                <div className="jr-custom-actions">
                                  <button type="submit" className="jr-btn jr-btn-primary jr-custom-submit" disabled={customSubmitting}>
                                    {customSubmitting
                                      ? (
                                          <>
                                            <InlineWaitSpinner />
                                            <span>{isEn ? "Checking reality" : "正对照经验推演"}</span>
                                            <WaitWaveDots />
                                          </>
                                        )
                                      : (isEn ? "Walk this move →" : "顺着这样推演 →")}
                                  </button>
                                  <button
                                    type="button"
                                    className="jr-btn jr-btn-text"
                                    disabled={customSubmitting}
                                    onClick={() => { setCustomOpen(false); setCustomError(null); }}
                                  >
                                    {isEn ? "Cancel" : "收起"}
                                  </button>
                                </div>
                                {customError && <p className="jr-custom-err">{customError}</p>}
                              </form>
                            )}
                          </div>
                        )}
                      </>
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
                      {state.visits.length + 1 >= total ? shell.finishReading : shell.keepReading}
                    </button>
                  </div>
                )}
              </>
            )}

            {state.phase === "handoff" && (
              <div className="jr-handoff jr-handoff-solo" data-no-skip>
                <div className="jr-handoff-card">
                  <div className="jr-handoff-head">
                    <span className="jr-handoff-emblem" aria-hidden="true">
                      <span className="jr-handoff-halo" />
                      <span className="jr-handoff-gem" />
                    </span>
                    {firstPart.chosenBranchLabel && (
                      <span className="jr-handoff-route">{firstPart.chosenBranchLabel}</span>
                    )}
                    <p className="jr-handoff-lead">{shell.handoffLead}</p>
                  </div>

                  {handoffRows.length > 0 && (
                    <ol className="jr-handoff-track" aria-label={isEn ? "Completed timeline recap" : "已推演轨迹回顾"}>
                      {handoffRows.map((row, idx) => (
                        <li
                          key={row.key}
                          className="jr-handoff-row"
                          style={{ "--row-delay": `${idx * 80}ms` } as React.CSSProperties}
                        >
                          <span className="jr-handoff-dot" data-tone={row.tone} aria-hidden="true" />
                          <div className="jr-handoff-row-body">
                            <p className="jr-handoff-row-top">
                              <span className="jr-handoff-row-time">{row.timeLabel}</span>
                              {row.riskLabel && (
                                <span className="jr-handoff-row-risk">· {row.riskLabel}</span>
                              )}
                            </p>
                            <p className="jr-handoff-row-choice">
                              <span className="jr-handoff-arrow" aria-hidden="true">→</span>
                              <span>{row.choiceLabel}</span>
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  <div className="jr-handoff-margins" aria-label={isEn ? "Final margins" : "收束余地状态"}>
                    {(["runway", "window", "stamina"] as const).map((key) => {
                      const lvl = state.chips[key];
                      const meta = chipMeta[key];
                      return (
                        <span key={key} className="jr-handoff-chip" data-level={lvl}>
                          <span className="jr-handoff-chip-k">{meta.label}</span>
                          <span className="jr-handoff-chip-v">{meta.levels[lvl]}</span>
                        </span>
                      );
                    })}
                  </div>

                  <div className="jr-handoff-cta-wrap">
                    <button
                      type="button"
                      className="jr-btn jr-btn-primary jr-handoff-cta"
                      onClick={(event) => {
                        event.stopPropagation();
                        dispatch({ type: "CONFIRM_HANDOFF", ...identity() });
                      }}
                    >
                      {shell.handoff}
                    </button>
                    {activeBundle.quality === "partial" && <p className="jr-degraded">{shell.degradedPartial}</p>}
                  </div>
                </div>
              </div>
            )}
          </article>
        )}

        {station && !liveStepping && ((!reduced && state.phase === "choice_exit") || state.phase === "receipt") && state.pendingChoice && (
          <>
            <div
              key={`receipt-hero-${station.id}-${state.stationIndex}`}
              ref={receiptHeroRef}
              className="jr-receipt-minimal"
              data-phase={state.phase}
              data-dissolving={receiptDissolving ? "true" : "false"}
              data-reduced={reduced ? "true" : "false"}
            >
              <p className="jr-receipt-minimal-label" ref={receiptLabelRef}>{shell.receiptLabel}</p>
              <p className="jr-receipt-minimal-value" ref={receiptValueRef}>{displaySelectionLabel(state.pendingChoice)}</p>
            </div>
            {!reduced && state.phase === "receipt" && (
              <canvas className="jr-receipt-canvas" ref={receiptCanvasRef} aria-hidden="true" />
            )}
          </>
        )}

        {state.phase === "reveal" && !isRevisitedStation && beatIndex >= 3 && !hintShownRef.current && !reduced && (
          <p className="jr-skip-hint" aria-hidden="true">{shell.skipHint}</p>
        )}
      </div>

      <footer className="jr-foot" data-no-skip>
        <a href={searchHref} className="jr-btn jr-btn-text" onClick={(e) => e.stopPropagation()}>
          {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
        </a>
      </footer>

      <SpotlightTour
        open={
          journeyTourOpen &&
          state.phase !== "closing" &&
          state.phase !== "handoff" &&
          !customSubmitting &&
          !liveStepping
        }
        steps={PRE_MORTEM_JOURNEY_STEPS}
        storageKey={TOUR_STORAGE_KEYS.journey}
        ariaLabelZh="决策推演时间线引导"
        ariaLabelEn="Timeline rehearsal guide"
        finishLabelZh="开始推演"
        finishLabelEn="Start rehearsal"
        onClose={() => setJourneyTourOpen(false)}
      />
    </div>
  );
}
