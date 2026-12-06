"use client";

import "./pre-mortem.css";
import "./checkup.css";
import "./journey.css";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { preparePersonalInput } from "../personal-context-client";
import { personalScopeKey } from "@/lib/personal-context-schema";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "../xray/AppSidebarShell";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import { buildCardMeta } from "./pre-mortem-evidence";
import { SCENARIO_ORDER, getScenarioContent } from "./pre-mortem-scenarios";
import { RoadCheckupStart } from "./RoadCheckupStart";
import roadStyles from "./RoadCheckupStart.module.css";
import { DecisionCheckup } from "./DecisionCheckup";
import { DecisionJourney } from "./DecisionJourney";
import { JourneySummary } from "./JourneySummary";
import { usePreMortemLive } from "./pre-mortem-live";
import { useJourneyPrefetch } from "./useJourneyPrefetch";
import { PrismWaitGlyph, WaitWaveDots } from "./WaitIndicator";
import { RehearsalTopbar } from "./RehearsalTopbar";
import { CHECKUP_COPY, getDefinitionFor } from "./checkup-content";
import { buildTailoredFallbackPack } from "./checkup-tailor";
import { JOURNEY_SOURCE_CATALOG } from "./journey-content";
import {
  deriveDecisionBranchChoices,
  materializePack,
  repairModelContent,
  type CheckupBranchChoice,
  type CheckupContinuePayload,
  type CheckupFamily,
  type CheckupPack,
} from "./checkup-schema";
import {
  classifyDecisionForCheckup,
  resolveSubmitTarget,
  safeSandboxHref,
  safeSearchHref,
  safeZhihuQuestionHref,
  type CheckupClassification,
} from "./checkup-classify";
import type {
  CheckupQ2Snapshot,
  ClosingModel,
  CompletedRunRecord,
  InsufficientReason,
  JourneyBundle,
  JourneyCompletion,
  JourneyEntryRule,
  JourneyStation,
  SourceCatalog,
  SourceCatalogEntry,
} from "./journey-schema";
import {
  buildClosingModel,
  makeCompletedRunRecord,
  materializeFlagshipJourney,
} from "./journey-engine";
import type { CustomMoveRequest, CustomMoveResult, LiveStepRequest } from "./DecisionJourney";
import { JOURNEY_CONSTANTS } from "./journey-schema";
import {
  XRAY_ARCHIVES_UPDATED_EVENT,
  findArchiveByTarget,
  findPreMortemArchiveById,
  upsertPreMortemArchive,
  type PreMortemHistorySnapshot,
} from "../xray/xray-archive-store";
import {
  buildRehearsalContextFromCompletion,
  buildXRayContextFromArchive,
  buildXRayLinkedHref,
  formatXRayContextForPrompt,
  readXRayContext,
  saveRehearsalContext,
  type XRayToRehearsalContext,
} from "./rehearsal-bridge";
import {
  LOCAL_MEMORY_PREFS_KEY,
  LOCAL_MEMORY_SUPPRESSED_KEY,
  LOCAL_MEMORY_UPDATED_EVENT,
  LOCAL_TOPIC_MEMORIES_KEY,
  listCombinedImportableMemories,
  loadTopicMemoryForRehearsal,
  syncArchiveToTopicMemory,
  syncCheckupAnswersToTopicMemory,
} from "../xray/local-memory-store";

/**
 * 决策推演 · 大视图编排（第一部分 + 第二部分，§18.1）
 *
 * 判别联合携带必需数据：journey 状态一定有锁定包，不依赖可能为 null 的 state。
 * 旧时间线 / 结果页 / 评分组件与旧 API mode=plan / ask 全部原样保留，本流程不触碰。
 */

type View =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "flow" }
  | { kind: "journey_wait"; firstPart: CheckupContinuePayload; fromClosing?: boolean; baseBundle?: JourneyBundle | null }
  | { kind: "checkup_exit"; bundle: JourneyBundle; firstPart: CheckupContinuePayload }
  | { kind: "journey"; bundle: JourneyBundle; firstPart: CheckupContinuePayload }
  /** bundle 仅 completed 分支带；用于「换一条路，再走一遍」（不重新做三问）。 */
  | { kind: "closing"; model: ClosingModel; firstPart: CheckupContinuePayload; bundle: JourneyBundle | null };

interface Round {
  sessionId: string;
  decision: string;
  locale: "zh" | "en";
  classification: CheckupClassification;
}

interface SandboxEntry {
  src: string | null;
  decision: string;
}

function newSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

const STEP_BODY_BYTE_LIMIT = 42_000;

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 3;
}

function compactCatalogForStep(
  catalog: SourceCatalog | undefined,
  basePayload: Record<string, unknown>,
  maxTotalBytes = STEP_BODY_BYTE_LIMIT,
): SourceCatalog {
  if (!catalog) return {};
  const entries = Object.entries(catalog);
  if (entries.length === 0) return {};
  const compacted: Record<string, SourceCatalogEntry> = {};
  for (const [id, rec] of entries) {
    if (!rec) continue;
    const candidate: SourceCatalogEntry = {
      sourceId: rec.sourceId,
      url: rec.url,
      authorName: rec.authorName,
      voteupCount: rec.voteupCount,
      summary: typeof rec.summary === "string" ? rec.summary.slice(0, 650) : "",
      comments: [],
    };
    const nextCatalog = { ...compacted, [id]: candidate };
    if (utf8ByteLength(JSON.stringify({ ...basePayload, sourceCatalog: nextCatalog })) > maxTotalBytes) {
      break;
    }
    compacted[id] = candidate;
  }
  return compacted;
}

function isValidRestorableSnapshot(snap: unknown): snap is PreMortemHistorySnapshot {
  if (!snap || typeof snap !== "object") return false;
  const s = snap as Partial<PreMortemHistorySnapshot>;
  const c = s.completion as Partial<JourneyCompletion> | undefined;
  return Boolean(
    typeof s.decision === "string" &&
      c &&
      typeof c === "object" &&
      typeof c.sessionId === "string" &&
      Array.isArray(c.visits) &&
      c.firstPart &&
      typeof c.firstPart === "object" &&
      Array.isArray(c.firstPart.selections) &&
      c.coverage &&
      typeof c.coverage === "object" &&
      Array.isArray(c.coverage.all) &&
      Array.isArray(c.coverage.open) &&
      Array.isArray(s.completedRuns),
  );
}

function collectReachableStationIds(bundle: JourneyBundle, entryStationId: string): Set<string> {
  const byId = new Map<string, JourneyStation>();
  const indexById = new Map<string, number>();
  bundle.stations.forEach((s, idx) => {
    byId.set(s.id, s);
    indexById.set(s.id, idx);
  });
  const isDag = bundle.topology === "dag";
  const seen = new Set<string>();
  const queue = [entryStationId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id) || !byId.has(id)) continue;
    seen.add(id);
    const st = byId.get(id)!;
    const linearNext = () => {
      if (isDag) return undefined;
      const idx = indexById.get(id);
      return idx !== undefined && idx + 1 < bundle.stations.length
        ? bundle.stations[idx + 1].id
        : undefined;
    };
    if (st.mode === "choice") {
      for (const opt of st.options) {
        if (opt.conditionalNext) {
          for (const edge of opt.conditionalNext) {
            if (edge.nextStationId) queue.push(edge.nextStationId);
          }
        }
        if (opt.nextStationId) {
          queue.push(opt.nextStationId);
        } else if (opt.nextStationId === undefined && !isDag) {
          const nextId = linearNext();
          if (nextId) queue.push(nextId);
        }
      }
    } else {
      if (st.nextStationId) {
        queue.push(st.nextStationId);
      } else if (st.nextStationId === undefined && !isDag) {
        const nextId = linearNext();
        if (nextId) queue.push(nextId);
      }
    }
  }
  return seen;
}

/** 统计当前已就绪包沿指定分支最多可达的节点数量（确保 >= 2 个风险拐点再锁定/免重拉）。 */
function reachableCountFromEntry(bundle: JourneyBundle | null, branchId: string | undefined): number {
  if (!bundle || bundle.stations.length === 0) return 0;
  const entryId =
    (branchId &&
      bundle.entryRules?.find(
        (r) => !r.branches || (r.branches as readonly string[]).includes(branchId),
      )?.entryStationId) ||
    (!branchId ? (bundle.entryStationId || bundle.stations[0]?.id) : undefined);
  if (!entryId) return 0;
  return collectReachableStationIds(bundle, entryId).size;
}

function mergeBundlesForTimeline(
  baseBundle: JourneyBundle,
  incomingBundle: JourneyBundle,
  targetBranchId?: string,
): JourneyBundle {
  if (
    baseBundle.origin !== "live" ||
    incomingBundle.origin !== "live" ||
    baseBundle.sessionId !== incomingBundle.sessionId
  ) {
    return incomingBundle;
  }

  const coveredBaseBranches = new Set<string>();
  for (const rule of baseBundle.entryRules ?? []) {
    for (const br of rule.branches ?? []) {
      if (br !== targetBranchId && reachableCountFromEntry(baseBundle, br) >= 2) {
        coveredBaseBranches.add(br);
      }
    }
  }

  const incomingRules = incomingBundle.entryRules ?? [];
  const acceptedIncomingRules: JourneyEntryRule[] = [];
  const skippedIncomingRules: JourneyEntryRule[] = [];
  for (const rule of incomingRules) {
    const branches = rule.branches ?? [];
    const allCoveredInBase =
      branches.length > 0 && branches.every((br) => coveredBaseBranches.has(br));
    if (allCoveredInBase) {
      skippedIncomingRules.push(rule);
    } else {
      acceptedIncomingRules.push(rule);
    }
  }

  const acceptedIncomingStationIds = new Set<string>();
  for (const rule of acceptedIncomingRules) {
    for (const id of collectReachableStationIds(incomingBundle, rule.entryStationId)) {
      acceptedIncomingStationIds.add(id);
    }
  }
  if (acceptedIncomingRules.length === 0 && incomingBundle.entryStationId) {
    for (const id of collectReachableStationIds(incomingBundle, incomingBundle.entryStationId)) {
      acceptedIncomingStationIds.add(id);
    }
  }

  const skippedIncomingStationIds = new Set<string>();
  for (const rule of skippedIncomingRules) {
    for (const id of collectReachableStationIds(incomingBundle, rule.entryStationId)) {
      if (!acceptedIncomingStationIds.has(id)) {
        skippedIncomingStationIds.add(id);
      }
    }
  }
  for (const st of incomingBundle.stations) {
    if (acceptedIncomingStationIds.has(st.id)) continue;
    for (const br of coveredBaseBranches) {
      if (st.id.startsWith(`live-alt-${br}-`)) {
        skippedIncomingStationIds.add(st.id);
      }
    }
  }

  const replacedBaseIds = new Set<string>();
  if (targetBranchId) {
    const keptBaseIds = new Set<string>();
    for (const rule of baseBundle.entryRules ?? []) {
      const branches = rule.branches as readonly string[] | undefined;
      if (!branches?.includes(targetBranchId)) {
        for (const id of collectReachableStationIds(baseBundle, rule.entryStationId)) {
          keptBaseIds.add(id);
        }
      }
    }
    for (const rule of baseBundle.entryRules ?? []) {
      const branches = rule.branches as readonly string[] | undefined;
      if (branches?.includes(targetBranchId)) {
        for (const id of collectReachableStationIds(baseBundle, rule.entryStationId)) {
          if (!keptBaseIds.has(id)) replacedBaseIds.add(id);
        }
      }
    }
  }

  const stationMap = new Map<string, JourneyStation>();
  for (const st of baseBundle.stations) {
    if (!replacedBaseIds.has(st.id)) {
      stationMap.set(st.id, st);
    }
  }
  for (const st of incomingBundle.stations) {
    if (!skippedIncomingStationIds.has(st.id)) {
      stationMap.set(st.id, st);
    }
  }

  const ruleMap = new Map<string, JourneyEntryRule>();
  for (const rule of baseBundle.entryRules ?? []) {
    if (targetBranchId && rule.branches?.length && rule.branches.every((b) => b === targetBranchId)) {
      continue;
    }
    ruleMap.set(rule.id, rule);
  }
  for (const rule of acceptedIncomingRules) {
    ruleMap.set(rule.id, rule);
  }
  const mergedRules = Array.from(ruleMap.values());

  return {
    ...incomingBundle,
    topology: "dag",
    expectedDepth: Math.max(baseBundle.expectedDepth ?? 1, incomingBundle.expectedDepth ?? 1),
    entryStationId: incomingBundle.entryStationId || baseBundle.entryStationId,
    ...(mergedRules.length > 0 ? { entryRules: mergedRules } : {}),
    endings:
      incomingBundle.endings && incomingBundle.endings.length > 0
        ? incomingBundle.endings
        : baseBundle.endings,
    stations: Array.from(stationMap.values()),
    sourceCatalog: {
      ...(baseBundle.sourceCatalog || {}),
      ...(incomingBundle.sourceCatalog || {}),
    },
    degradations:
      incomingBundle.degradations.length > 0
        ? incomingBundle.degradations
        : baseBundle.degradations,
  };
}

/** src 必须经过白名单校验；q / claim 是用户原话，绝不改写成预置标题。 */
function readSandboxEntry(): SandboxEntry | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("from") !== "sandbox") return null;
  const rawSrc = params.get("src");
  const src = safeSandboxHref(rawSrc) ? rawSrc : null;
  const decision = (params.get("q") || params.get("claim") || "").trim().slice(0, 80);
  if (!decision) return null;
  return { src, decision };
}

export interface PreMortemLabProps {
  onActiveArchiveIdChange?: (id: string | undefined) => void;
  onActiveTopicChange?: (topic: { title?: string; id?: string }) => void;
}

export function PreMortemWorkspace() {
  const [activeArchiveId, setActiveArchiveId] = useState<string | undefined>(undefined);
  const [activeTopic, setActiveTopic] = useState<{ title?: string; id?: string }>({});
  return (
    <AppSidebarShell
      activeNav="pre-mortem"
      activeArchiveId={activeArchiveId}
      activeTopicTitle={activeTopic.title}
      activeTopicId={activeTopic.id}
    >
      <Suspense fallback={null}>
        <PreMortemLab
          onActiveArchiveIdChange={setActiveArchiveId}
          onActiveTopicChange={setActiveTopic}
        />
      </Suspense>
    </AppSidebarShell>
  );
}

export function PreMortemLab({ onActiveArchiveIdChange, onActiveTopicChange }: PreMortemLabProps = {}) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const shell = CHECKUP_COPY[isEn ? "en" : "zh"];
  const searchParams = useSearchParams();
  const historyParam = searchParams.get("history");
  const prevHistoryParamRef = useRef<string | null>(historyParam);
  const suppressNextEmptyHistoryResetRef = useRef(false);
  const activeArchiveIdRef = useRef<string | undefined>(undefined);
  const onArchiveChangeRef = useRef(onActiveArchiveIdChange);
  onArchiveChangeRef.current = onActiveArchiveIdChange;
  const onTopicChangeRef = useRef(onActiveTopicChange);
  onTopicChangeRef.current = onActiveTopicChange;
  const updateActiveArchiveId = useCallback((nextId: string | undefined) => {
    activeArchiveIdRef.current = nextId;
    onArchiveChangeRef.current?.(nextId);
  }, []);

  const clearHistoryParamFromUrl = useCallback(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("history")) return;
    url.searchParams.delete("history");
    suppressNextEmptyHistoryResetRef.current = true;
    const nextSearch = url.searchParams.toString();
    const nextUrl = url.pathname + (nextSearch ? `?${nextSearch}` : "") + url.hash;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, []);

  const [view, setViewRaw] = useState<View>({ kind: "idle" });
  const viewRef = useRef<View>(view);
  const [round, setRoundState] = useState<Round | null>(null);
  const roundRef = useRef<Round | null>(null);
  const setRound = useCallback((next: Round | null) => {
    roundRef.current = next;
    setRoundState(next);
  }, []);
  const [pack, setPackState] = useState<CheckupPack | null>(null);
  const packRef = useRef<CheckupPack | null>(null);
  const setPack = useCallback((next: CheckupPack | null) => {
    packRef.current = next;
    setPackState(next);
  }, []);
  const [inputValue, setInputValue] = useState("");
  const [showEntryHint, setShowEntryHint] = useState(false);
  const liveHint = showEntryHint
    ? (isEn ? "Carried over from the sandbox. Press start to rehearse this decision." : "已从沙盘带入这个决定，点「开始」就能聊三句。")
    : null;
  const [entrySrc, setEntrySrc] = useState<string | null>(null);
  const [entryArrival, setEntryArrival] = useState(false);
  const activeSessionRef = useRef<string | null>(null);
  const bootRef = useRef(false);
  const submittingRef = useRef(false);
  const submitRef = useRef<((rawDecision: string, pickedId: PreMortemScenarioId | null, xctxOverride?: XRayToRehearsalContext | null) => void) | null>(null);
  const continueRef = useRef(false);
  const [resumePayload, setResumePayload] = useState<CheckupContinuePayload | null>(null);
  const [journeyChoiceDrafts, setJourneyChoiceDrafts] = useState<Readonly<Record<string, string>>>({});
  const [completedRuns, setCompletedRuns] = useState<CompletedRunRecord[]>([]);
  const completedRunsRef = useRef<CompletedRunRecord[]>([]);
  const [seenStationIds, setSeenStationIds] = useState<string[]>([]);
  const [replayTarget, setReplayTarget] = useState<{ targetStationId: string; runRecord: CompletedRunRecord; nonce: number } | null>(null);
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const [importedMemories, setImportedMemories] = useState<XRayToRehearsalContext[]>([]);
  const [activeXRayCtx, setActiveXRayCtx] = useState<XRayToRehearsalContext | null>(null);
  const activeXRayCtxRef = useRef<XRayToRehearsalContext | null>(null);
  const activePersonalSnapshotRef = useRef<string | null>(null);
  const resumableJourneyRef = useRef<{ bundle: JourneyBundle; firstPart: CheckupContinuePayload } | null>(null);
  const q2SnapshotRef = useRef<CheckupQ2Snapshot | null>(null);
  const warmedSessionRef = useRef<string | null>(null);
  const [loadingElapsedSec, setLoadingElapsedSec] = useState(0);

  useEffect(() => {
    if (view.kind !== "loading") {
      setLoadingElapsedSec(0);
      return;
    }
    setLoadingElapsedSec(0);
    const id = window.setInterval(() => setLoadingElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [view.kind]);

  const warmLiveJourneySources = useCallback((sessionId: string, decisionText: string) => {
    if (!sessionId || !decisionText.trim() || warmedSessionRef.current === sessionId) return;
    warmedSessionRef.current = sessionId;
    void fetch("/api/xray/pre-mortem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "journey_warm", decision: decisionText }),
    }).catch(() => undefined);
  }, []);

  const goView = useCallback((next: View) => {
    viewRef.current = next;
    setViewRaw(next);
  }, []);

  const { runQuestions, cancel } = usePreMortemLive();
  const prefetch = useJourneyPrefetch();

  useEffect(() => () => { cancel(); prefetch.cancel(); }, [cancel, prefetch.cancel]);

  const restoreFromHistoryId = useCallback(
    (historyId: string) => {
      const archive = findPreMortemArchiveById(historyId);
      const snap = archive?.preMortemSnapshot;
      if (!isValidRestorableSnapshot(snap)) {
        cancel();
        prefetch.reset();
        activeSessionRef.current = null;
        submittingRef.current = false;
        continueRef.current = false;
        setResumePayload(null);
        setJourneyChoiceDrafts({});
        completedRunsRef.current = [];
        setCompletedRuns([]);
        setSeenStationIds([]);
        setReplayTarget(null);
        resumableJourneyRef.current = null;
        q2SnapshotRef.current = null;
        warmedSessionRef.current = null;
        activeXRayCtxRef.current = null;
        activePersonalSnapshotRef.current = null;
        setActiveXRayCtx(null);
        setEntrySrc(null);
        setPack(null);
        setRound(null);
        setEntryArrival(false);
        updateActiveArchiveId(undefined);
        clearHistoryParamFromUrl();
        setHistoryNotice(
          isEn
            ? "That saved rehearsal snapshot has expired or is incomplete. You can start a fresh rehearsal below."
            : "该历史推演详情已过期或已精简清理，你可以在下方重新开启一轮推演。",
        );
        goView({ kind: "idle" });
        return false;
      }
      cancel();
      prefetch.reset();
      activeSessionRef.current = snap.completion.sessionId;
      submittingRef.current = false;
      continueRef.current = false;
      setHistoryNotice(null);
      setReplayTarget(null);
      setJourneyChoiceDrafts({});
      activeXRayCtxRef.current = null;
      setActiveXRayCtx(null);
      activePersonalSnapshotRef.current = snap.completion.firstPart.xrayMemory?.contextSnapshotId ?? null;
      setEntrySrc(null);
      setEntryArrival(false);
      setPack(snap.pack ?? null);
      setInputValue(snap.decision);
      onTopicChangeRef.current?.({ title: snap.decision, id: snap.flagshipId ?? undefined });
      const cls = classifyDecisionForCheckup(snap.decision);
      const resolvedFlagshipId = snap.flagshipId ?? snap.pack?.flagshipId ?? null;
      setRound({
        sessionId: snap.completion.sessionId,
        locale: snap.locale === "en" ? "en" : "zh",
        classification: resolvedFlagshipId
          ? { ...cls, hit: "flagship", flagshipId: resolvedFlagshipId }
          : cls.hit === "flagship"
            ? { ...cls, hit: "family", flagshipId: null }
            : cls,
        decision: snap.decision,
      });
      const runs = snap.completedRuns.length > 0
        ? [...snap.completedRuns]
        : [makeCompletedRunRecord(snap.completion)];
      completedRunsRef.current = runs;
      setCompletedRuns(runs);
      setSeenStationIds([...(snap.completion.runPathStationIds || [])]);
      resumableJourneyRef.current = snap.bundle
        ? { bundle: snap.bundle, firstPart: snap.completion.firstPart }
        : null;
      updateActiveArchiveId(archive?.id || `pm:${snap.completion.sessionId}`);
      goView({
        kind: "closing",
        bundle: snap.bundle,
        model: buildClosingModel({ kind: "completed", completion: snap.completion }),
        firstPart: snap.completion.firstPart,
      });
      return true;
    },
    [cancel, prefetch, goView, isEn, updateActiveArchiveId, clearHistoryParamFromUrl, setPack, setRound],
  );

  /* ── 同步可导入的「建议筛选 / 本地记忆」列表 + 建议筛选/历史直达恢复 ── */
  useEffect(() => {
    const syncList = (ev?: Event) => {
      setImportedMemories(listCombinedImportableMemories(locale));
      const curRound = roundRef.current;
      if (!curRound || viewRef.current.kind !== "flow") return;
      if (ev && ev.type === "storage") {
        const key = (ev as StorageEvent).key;
        if (
          key !== null &&
          key !== LOCAL_TOPIC_MEMORIES_KEY &&
          key !== LOCAL_MEMORY_SUPPRESSED_KEY &&
          key !== LOCAL_MEMORY_PREFS_KEY
        ) {
          return;
        }
      }
      if (ev && ev.type === XRAY_ARCHIVES_UPDATED_EVENT && activeXRayCtxRef.current) {
        return;
      }
      const refreshed = loadTopicMemoryForRehearsal({
        decision: curRound.decision,
        pickedId: curRound.classification.flagshipId ?? null,
        locale,
      });
      activeXRayCtxRef.current = refreshed;
      setActiveXRayCtx(refreshed);
    };
    syncList();
    window.addEventListener(XRAY_ARCHIVES_UPDATED_EVENT, syncList);
    window.addEventListener(LOCAL_MEMORY_UPDATED_EVENT, syncList);
    window.addEventListener("storage", syncList);
    return () => {
      window.removeEventListener(XRAY_ARCHIVES_UPDATED_EVENT, syncList);
      window.removeEventListener(LOCAL_MEMORY_UPDATED_EVENT, syncList);
      window.removeEventListener("storage", syncList);
    };
  }, [locale]);

  useEffect(() => {
    if (bootRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const historyId = params.get("history");
    if (historyId) {
      bootRef.current = true;
      prevHistoryParamRef.current = historyId;
      restoreFromHistoryId(historyId);
      return;
    }
    const fromParam = params.get("from");
    if (fromParam === "xray") {
      const xctxId = params.get("xctx") || "";
      const directCtx = xctxId ? readXRayContext(xctxId) : null;
      const fallbackArchive = !directCtx
        ? findArchiveByTarget({
            id: params.get("src") || undefined,
            query: params.get("q") || undefined,
            dataId: params.get("src") || undefined,
          })
        : null;
      const resolvedCtx =
        directCtx ??
        (fallbackArchive ? buildXRayContextFromArchive(fallbackArchive, locale === "en" ? "en" : "zh") : null);
      if (resolvedCtx) {
        const timer = window.setTimeout(() => {
          if (bootRef.current) return;
          bootRef.current = true;
          setEntrySrc(safeSandboxHref(resolvedCtx.sandboxId) ? resolvedCtx.sandboxId : null);
          setInputValue(resolvedCtx.decision);
          submitRef.current?.(resolvedCtx.decision, null, resolvedCtx);
        }, 0);
        return () => window.clearTimeout(timer);
      }
      setHistoryNotice(
        isEn
          ? "The imported filter context has expired or could not be found. You can enter a decision below to start fresh."
          : "从「建议筛选」带入的条件上下文已过期或暂未找到，你可以直接在下方输入问题开始推演。",
      );
    }
    bootRef.current = true;
    const parsed = readSandboxEntry();
    if (!parsed) return;
    setEntrySrc(parsed.src);
    setInputValue(parsed.decision);
    setShowEntryHint(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const examples = useMemo(
    () =>
      SCENARIO_ORDER.map((id) => {
        const meta = buildCardMeta(id, getScenarioContent(id), locale);
        return { id, title: meta.title };
      }),
    [locale],
  );

  const buildLocalPack = useCallback(
    (current: Round, family: CheckupFamily, source: "flagship" | "template" | "fallback"): CheckupPack => {
      const { def } = getDefinitionFor({
        flagshipId: current.classification.flagshipId,
        templateId: current.classification.templateId,
        family,
      });
      const raw = materializePack(def, current.locale, {
        source,
        decision: current.decision,
        flagshipId: current.classification.flagshipId,
        templateId: current.classification.templateId,
        sessionId: current.sessionId,
      });
      const tailored = source === "fallback" ? buildTailoredFallbackPack(raw, current.decision, def) : raw;
      const derived = deriveDecisionBranchChoices(current.decision, current.locale);
      return derived.length >= 3 ? { ...tailored, branchChoices: derived } : tailored;
    },
    [],
  );

  /** 统一清理：取消两类请求、清计时器、换掉 sessionId，迟到响应立即失效。 */
  const resetRound = useCallback(
    (clearInput: boolean) => {
      cancel();
      prefetch.reset();
      activeSessionRef.current = null;
      submittingRef.current = false;
      continueRef.current = false;
      setResumePayload(null);
      setJourneyChoiceDrafts({});
      completedRunsRef.current = [];
      setCompletedRuns([]);
      setSeenStationIds([]);
      setReplayTarget(null);
      setHistoryNotice(null);
      resumableJourneyRef.current = null;
      q2SnapshotRef.current = null;
      warmedSessionRef.current = null;
      activeXRayCtxRef.current = null;
      activePersonalSnapshotRef.current = null;
      setActiveXRayCtx(null);
      setEntrySrc(null);
      updateActiveArchiveId(undefined);
      onTopicChangeRef.current?.({});
      clearHistoryParamFromUrl();
      setImportedMemories(listCombinedImportableMemories(locale));
      setPack(null);
      setRound(null);
      setEntryArrival(false);
      goView({ kind: "idle" });
      if (clearInput) {
        setInputValue("");
        setShowEntryHint(false);
      }
    },
    [cancel, prefetch, goView, locale, updateActiveArchiveId, clearHistoryParamFromUrl, setPack, setRound],
  );

  /* ── 同页侧边栏切换历史推演记录 / 重置退出历史 / 浏览器前进后退 ── */
  useEffect(() => {
    if (!bootRef.current) return;
    const prev = prevHistoryParamRef.current;
    prevHistoryParamRef.current = historyParam;
    if (historyParam === prev) return;
    if (historyParam) {
      if (historyParam !== activeArchiveIdRef.current || viewRef.current.kind !== "closing") {
        restoreFromHistoryId(historyParam);
      }
      return;
    }
    if (prev) {
      if (suppressNextEmptyHistoryResetRef.current) {
        suppressNextEmptyHistoryResetRef.current = false;
        return;
      }
      resetRound(true);
    }
  }, [historyParam, restoreFromHistoryId, resetRound]);

  useEffect(() => {
    const onOpenHistory = (evt: Event) => {
      const custom = evt as CustomEvent<{ id?: string }>;
      if (custom.detail?.id) {
        restoreFromHistoryId(custom.detail.id);
      }
    };
    const onResetPremortem = () => {
      resetRound(true);
    };
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const historyId = params.get("history");
      if (historyId) {
        prevHistoryParamRef.current = historyId;
        if (historyId !== activeArchiveIdRef.current || viewRef.current.kind !== "closing") {
          restoreFromHistoryId(historyId);
        }
      } else if (prevHistoryParamRef.current || activeArchiveIdRef.current) {
        prevHistoryParamRef.current = null;
        resetRound(true);
      }
    };
    window.addEventListener("vp-open-history", onOpenHistory);
    window.addEventListener("vp-reset-premortem", onResetPremortem);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("vp-open-history", onOpenHistory);
      window.removeEventListener("vp-reset-premortem", onResetPremortem);
      window.removeEventListener("popstate", onPopState);
    };
  }, [restoreFromHistoryId, resetRound]);

  /** Q2 首次作答：模板/自由问句立即前移启动第二部分双路推演（与 Q3/Q4 作答并行，预热 15s+）。 */
  const handleQ2Answered = useCallback((snapshot: CheckupQ2Snapshot) => {
    const current = roundRef.current;
    if (!current || activeSessionRef.current !== snapshot.sessionId || viewRef.current.kind !== "flow") return;
    const isActualFlagship =
      current.classification.hit === "flagship" && packRef.current?.source === "flagship";
    if (isActualFlagship) {
      q2SnapshotRef.current = snapshot;
      return;
    }
    warmLiveJourneySources(snapshot.sessionId, snapshot.decision);
    const branches = packRef.current?.branchChoices;
    const chosen = branches?.[0];
    const others = branches ? branches.slice(1) : [];
    const earlySnapshot: CheckupQ2Snapshot = {
      ...snapshot,
      ...(chosen?.id ? { chosenBranch: chosen.id } : { chosenBranch: "a" }),
      ...(chosen?.label ? { chosenBranchLabel: chosen.label } : {}),
      ...(others[0]?.id ? { otherBranchId: others[0].id } : {}),
      ...(others[0]?.label ? { otherBranchLabel: others[0].label } : {}),
      ...(others.length > 0 ? { otherBranchLabels: others.map((o) => o.label) } : {}),
      ...(activePersonalSnapshotRef.current ? { contextSnapshotId: activePersonalSnapshotRef.current } : {}),
      ...(activeXRayCtxRef.current ? { xrayContext: formatXRayContextForPrompt(activeXRayCtxRef.current) } : {}),
    };
    q2SnapshotRef.current = earlySnapshot;
    prefetch.start(earlySnapshot);
  }, [warmLiveJourneySources, prefetch]);

  const buildBranchSnapshot = useCallback((firstPart: CheckupContinuePayload): CheckupQ2Snapshot => {
    const base = q2SnapshotRef.current;
    const otherBranches = firstPart.branchChoices?.filter((b) => b.id !== firstPart.chosenBranch) || [];
    const primaryOther = otherBranches[0];
    const makeAns = (idx: number) => {
      const sel = firstPart.selections[idx];
      return {
        prompt: sel?.prompt || "",
        optionId: `opt-${idx}-${firstPart.answers[idx] ?? 0}`,
        option: sel?.option || "",
        index: firstPart.answers[idx] ?? 0,
        polarity: sel?.polarity ?? null,
      };
    };
    const checkupAnswers = base?.checkupAnswers || firstPart.selections.map((_, idx) => makeAns(idx));
    return {
      sessionId: firstPart.sessionId,
      decision: firstPart.decision,
      family: firstPart.family,
      contentLocale: firstPart.locale,
      q1: base?.q1 || makeAns(0),
      q2: base?.q2 || makeAns(1),
      checkupAnswers,
      ...(firstPart.chosenBranch ? { chosenBranch: firstPart.chosenBranch } : {}),
      ...(firstPart.chosenBranchLabel ? { chosenBranchLabel: firstPart.chosenBranchLabel } : {}),
      ...(primaryOther?.id ? { otherBranchId: primaryOther.id } : {}),
      ...(primaryOther?.label ? { otherBranchLabel: primaryOther.label } : {}),
      ...(otherBranches.length > 0 ? { otherBranchLabels: otherBranches.map((o) => o.label) } : {}),
      ...(activePersonalSnapshotRef.current ? { contextSnapshotId: activePersonalSnapshotRef.current } : {}),
      ...(activeXRayCtxRef.current ? { xrayContext: formatXRayContextForPrompt(activeXRayCtxRef.current) } : {}),
    };
  }, []);

  const handleAnswersRevised = useCallback(() => {
    prefetch.reset();
    q2SnapshotRef.current = null;
    setJourneyChoiceDrafts({});
    setCompletedRuns([]);
    setSeenStationIds([]);
    setReplayTarget(null);
    resumableJourneyRef.current = null;
    continueRef.current = false;
  }, [prefetch]);

  const handleBackToCheckup = useCallback((drafts: Readonly<Record<string, string>>) => {
    const current = viewRef.current;
    if (current.kind !== "journey") return;
    resumableJourneyRef.current = { bundle: current.bundle, firstPart: current.firstPart };
    setResumePayload(current.firstPart);
    setJourneyChoiceDrafts({ ...drafts });
    continueRef.current = false;
    goView({ kind: "flow" });
  }, [goView]);

  /** checkup_exit 保留第一部分 DOM，140ms 离场结束后才挂载第二部分。 */
  useEffect(() => {
    if (view.kind !== "checkup_exit") return;
    const timer = setTimeout(() => {
      goView({ kind: "journey", bundle: view.bundle, firstPart: view.firstPart });
    }, JOURNEY_CONSTANTS.PARENT_EXIT_MS);
    return () => clearTimeout(timer);
  }, [view, goView]);

  /** 续等：只有 lockedBundle 或明确的失败才离开 journey_wait。 */
  useEffect(() => {
    if (viewRef.current.kind !== "journey_wait") return;
    const waitView = viewRef.current;
    const firstPart = waitView.firstPart;
    const resolveWaitBundle = (incoming: JourneyBundle) =>
      waitView.fromClosing && waitView.baseBundle
        ? mergeBundlesForTimeline(waitView.baseBundle, incoming, firstPart.chosenBranch)
        : incoming;

    if (prefetch.lockedBundle) {
      goView({
        kind: waitView.fromClosing ? "journey" : "checkup_exit",
        bundle: resolveWaitBundle(prefetch.lockedBundle),
        firstPart,
      });
      return;
    }
    if (prefetch.status === "ready") {
      const recovered = prefetch.readyBundle ?? prefetch.fallbackBundle;
      if (recovered) {
        goView({
          kind: waitView.fromClosing ? "journey" : "checkup_exit",
          bundle: resolveWaitBundle(recovered),
          firstPart,
        });
      } else {
        goView({
          kind: "closing",
          bundle: null,
          model: buildClosingModel({
            kind: "insufficient",
            reason: prefetch.terminalReason || "invalid-content",
          }),
          firstPart,
        });
      }
      return;
    }
    if (prefetch.status === "insufficient" || prefetch.status === "error") {
      const reason: InsufficientReason = prefetch.terminalReason || "invalid-content";
      goView({
        kind: "closing",
        bundle: null,
        model: buildClosingModel({ kind: "insufficient", reason }),
        firstPart,
      });
    }
  }, [
    view,
    prefetch.lockedBundle,
    prefetch.readyBundle,
    prefetch.fallbackBundle,
    prefetch.status,
    prefetch.terminalReason,
    goView,
  ]);

  /** onContinue 单次生效：按玩家亲手选定的路线入口（A/B），进本地旗舰双轨或实时定向流式推演。 */
  const handleContinue = useCallback((firstPart: CheckupContinuePayload) => {
    if (continueRef.current) return;
    const current = roundRef.current;
    if (!current || viewRef.current.kind !== "flow" || current.sessionId !== firstPart.sessionId) return;
    continueRef.current = true;
    syncCheckupAnswersToTopicMemory({
      decision: firstPart.decision,
      flagshipId: current.classification.flagshipId,
      selections: firstPart.selections,
      chosenBranchLabel: firstPart.chosenBranchLabel,
      isEn: current.locale === "en",
    });
    const saved = resumableJourneyRef.current;
    if (
      saved &&
      saved.firstPart.answers[0] === firstPart.answers[0] &&
      saved.firstPart.answers[1] === firstPart.answers[1] &&
      saved.firstPart.chosenBranch === firstPart.chosenBranch
    ) {
      goView({ kind: "checkup_exit", bundle: saved.bundle, firstPart });
      return;
    }

    if (
      current.classification.hit === "flagship" &&
      current.classification.flagshipId &&
      firstPart.source === "flagship" &&
      (!firstPart.chosenBranch || firstPart.chosenBranch === "a" || firstPart.chosenBranch === "b")
    ) {
      const parsed = materializeFlagshipJourney(
        current.classification.flagshipId,
        current.locale,
        { sessionId: current.sessionId },
        JOURNEY_SOURCE_CATALOG,
      );
      if (parsed.value) {
        goView({ kind: "checkup_exit", bundle: parsed.value, firstPart });
      } else {
        goView({
          kind: "closing",
          bundle: null,
          model: buildClosingModel({ kind: "insufficient", reason: "invalid-content" }),
          firstPart,
        });
      }
      return;
    }

    const branchSnapshot = buildBranchSnapshot(firstPart);
    const q2Snap = q2SnapshotRef.current;
    const sameQ2 = Boolean(
      q2Snap &&
      q2Snap.sessionId === firstPart.sessionId &&
      q2Snap.q1.optionId === branchSnapshot.q1.optionId &&
      q2Snap.q2.optionId === branchSnapshot.q2.optionId,
    );
    const readyCovers = reachableCountFromEntry(prefetch.readyBundle, firstPart.chosenBranch) >= 2;
    const canReusePending =
      prefetch.status === "pending" &&
      sameQ2 &&
      (!firstPart.chosenBranch ||
        firstPart.chosenBranch === (q2Snap?.chosenBranch || "a") ||
        reachableCountFromEntry(prefetch.fallbackBundle, firstPart.chosenBranch) >= 2);
    if (!readyCovers && !canReusePending) {
      prefetch.start(branchSnapshot);
    }
    const decision = prefetch.requestContinue(firstPart);
    if (decision.kind === "locked") {
      goView({ kind: "checkup_exit", bundle: decision.bundle, firstPart });
    } else if (decision.kind === "insufficient") {
      goView({
        kind: "closing",
        bundle: null,
        model: buildClosingModel({ kind: "insufficient", reason: decision.reason }),
        firstPart,
      });
    } else {
      goView({ kind: "journey_wait", firstPart });
    }
  }, [round, prefetch, buildBranchSnapshot, goView]);

  const handleJourneyComplete = useCallback((completion: JourneyCompletion, activeBundle?: JourneyBundle) => {
    const current = viewRef.current;
    const bundle = activeBundle || (current.kind === "journey" ? current.bundle : null);
    const runRecord = makeCompletedRunRecord(completion);
    const sig = (r: CompletedRunRecord) =>
      `${r.runPathStationIds.join(">")}|${r.visits.map((v) => (v.kind === "choice" ? v.selection.optionId : "r")).join(",")}`;
    const prevRuns = completedRunsRef.current;
    const nextRuns = prevRuns.some((item) => sig(item) === sig(runRecord))
      ? prevRuns
      : [...prevRuns, runRecord];
    completedRunsRef.current = nextRuns;
    setReplayTarget(null);
    setSeenStationIds((prev) => Array.from(new Set([...prev, ...(completion.runPathStationIds || [])])));
    setCompletedRuns(nextRuns);
    const archiveId = upsertPreMortemArchive({
      completion,
      bundle,
      completedRuns: nextRuns,
      pack,
      flagshipId: roundRef.current?.classification.flagshipId ?? (pack?.source === "flagship" ? pack.flagshipId : null) ?? null,
      locale,
    });
    const savedArch = findPreMortemArchiveById(archiveId);
    if (savedArch) syncArchiveToTopicMemory(savedArch);
    updateActiveArchiveId(archiveId);
    goView({
      kind: "closing",
      bundle,
      model: buildClosingModel({ kind: "completed", completion }),
      firstPart: completion.firstPart,
    });
  }, [goView, pack, round, locale, updateActiveArchiveId]);

  /** 同题再走一遍：沿用已锁定的 bundle 与三问快照，保留图鉴记录与已看站记忆以提速。 */
  const handleRehearse = useCallback(() => {
    const current = viewRef.current;
    if (current.kind !== "closing" || !current.bundle) return;
    setJourneyChoiceDrafts({});
    setReplayTarget(null);
    goView({ kind: "journey", bundle: current.bundle, firstPart: current.firstPart });
  }, [goView]);

  /** 从分叉图谱点击历史节点直接回到那一刻改选 */
  const handleJumpToNode = useCallback((targetStationId: string, runRecord: CompletedRunRecord) => {
    const current = viewRef.current;
    if (current.kind !== "closing" || !current.bundle) return;
    setJourneyChoiceDrafts({});
    setReplayTarget({ targetStationId, runRecord, nonce: Date.now() });
    const matchedLabel = runRecord.chosenBranch
      ? current.firstPart.branchChoices?.find((b) => b.id === runRecord.chosenBranch)?.label
      : undefined;
    const resolvedBranch = runRecord.chosenBranch ?? current.firstPart.chosenBranch;
    const resolvedBranchLabel = runRecord.chosenBranch
      ? (runRecord.branchLabel ||
          matchedLabel ||
          (runRecord.chosenBranch === current.firstPart.chosenBranch
            ? current.firstPart.chosenBranchLabel
            : undefined))
      : current.firstPart.chosenBranchLabel;
    const nextFirstPart: CheckupContinuePayload =
      resolvedBranch !== current.firstPart.chosenBranch ||
      resolvedBranchLabel !== current.firstPart.chosenBranchLabel
        ? {
            ...current.firstPart,
            ...(resolvedBranch ? { chosenBranch: resolvedBranch } : {}),
            ...(resolvedBranchLabel ? { chosenBranchLabel: resolvedBranchLabel } : {}),
          }
        : current.firstPart;
    goView({ kind: "journey", bundle: current.bundle, firstPart: nextFirstPart });
  }, [goView]);

  /** 在终局页一键切换体验「另一条主路线」（比如刚走完考研线，直接换走直接工作线对比） */
  const handleSwitchMainBranch = useCallback((targetBranch: CheckupBranchChoice) => {
    const current = viewRef.current;
    if (current.kind !== "closing") return;
    const nextFirstPart: CheckupContinuePayload = {
      ...current.firstPart,
      chosenBranch: targetBranch.id,
      chosenBranchLabel: targetBranch.label,
    };
    setJourneyChoiceDrafts({});
    setReplayTarget(null);
    continueRef.current = true;
    const activeRound = round;
    if (
      activeRound?.classification.hit === "flagship" &&
      activeRound.classification.flagshipId &&
      current.bundle?.origin === "flagship" &&
      (targetBranch.id === "a" || targetBranch.id === "b")
    ) {
      const parsed = materializeFlagshipJourney(
        activeRound.classification.flagshipId,
        activeRound.locale,
        { sessionId: activeRound.sessionId },
        JOURNEY_SOURCE_CATALOG,
      );
      if (parsed.value) {
        goView({ kind: "journey", bundle: parsed.value, firstPart: nextFirstPart });
        return;
      }
    }
    if (
      current.bundle &&
      current.bundle.entryRules?.some((r) => r.branches?.includes(targetBranch.id)) &&
      reachableCountFromEntry(current.bundle, targetBranch.id) >= 2
    ) {
      goView({ kind: "journey", bundle: current.bundle, firstPart: nextFirstPart });
      return;
    }
    prefetch.start(buildBranchSnapshot(nextFirstPart));
    prefetch.requestContinue(nextFirstPart);
    goView({
      kind: "journey_wait",
      firstPart: nextFirstPart,
      fromClosing: true,
      baseBundle: current.bundle ?? null,
    });
  }, [round, prefetch, buildBranchSnapshot, goView]);

  const handleEvaluateCustomMove = useCallback(async (req: CustomMoveRequest): Promise<CustomMoveResult> => {
    const basePayload = {
      ...(activePersonalSnapshotRef.current ? { contextSnapshotId: activePersonalSnapshotRef.current } : {}),
      mode: "journey_custom_eval",
      sessionId: req.bundle.sessionId,
      decision: req.firstPart.decision,
      family: req.firstPart.family,
      contentLocale: req.bundle.contentLocale,
      stationId: req.station.id,
      stationTimeLabel: req.station.timeLabel,
      stationSituation: req.station.situation,
      stationRisk: req.station.risk.label,
      customText: req.customText,
      currentChips: req.currentChips,
      availableNextStations: req.bundle.stations
        .filter((s) => (s.layer ?? 1) === (req.station.layer ?? 1) + 1)
        .map((s) => ({ id: s.id, timeLabel: s.timeLabel, situation: s.situation })),
    };
    const bodyPayload =
      req.bundle.origin === "flagship"
        ? basePayload
        : {
            ...basePayload,
            sourceCatalog: compactCatalogForStep(req.bundle.sourceCatalog, basePayload),
          };
    const resp = await fetch("/api/xray/pre-mortem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyPayload),
    });
    if (!resp.ok) throw new Error("CUSTOM_EVAL_FAILED");
    return (await resp.json()) as CustomMoveResult;
  }, []);

  const handleResolveLiveStep = useCallback(async (req: LiveStepRequest): Promise<JourneyStation | null> => {
    try {
      const basePayload = {
        ...(activePersonalSnapshotRef.current ? { contextSnapshotId: activePersonalSnapshotRef.current } : {}),
        mode: "journey_step",
        sessionId: req.bundle.sessionId,
        decision: req.firstPart.decision,
        family: req.firstPart.family,
        contentLocale: req.bundle.contentLocale,
        stepIndex: req.visits.length + 1,
        priorVisits: req.visits.map((v) => ({
          stationId: v.stationId,
          timeLabel: v.kind === "choice" ? v.selection.timeLabel : v.timeLabel,
          choiceLabel: v.kind === "choice" ? v.selection.optionLabel : "",
        })),
        lastChoiceLabel: req.lastChoiceLabel,
        lastCustomText: req.lastCustomText,
        currentChips: req.currentChips,
        flags: req.flags,
      };
      const bodyPayload =
        req.bundle.origin === "flagship"
          ? basePayload
          : {
              ...basePayload,
              sourceCatalog: compactCatalogForStep(req.bundle.sourceCatalog, basePayload),
            };
      const resp = await fetch("/api/xray/pre-mortem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { station?: JourneyStation | null };
      return data.station ?? null;
    } catch {
      return null;
    }
  }, []);

  const handleRetry = useCallback(() => {
    const current = viewRef.current;
    if (current.kind !== "closing") return;
    prefetch.retry();
    goView({
      kind: "journey_wait",
      firstPart: current.firstPart,
      fromClosing: true,
      baseBundle: current.bundle ?? null,
    });
  }, [prefetch, goView]);

  const resetPrefetch = prefetch.reset;

  /**
   * SUBMIT：sessionId 在任何请求之前生成。
   * 旗舰 / 专用模板命中 → 零模型，立即锁定本地题包。
   * 仅识别 family → 唯一一次开场模型调用；超时、断网、结构损坏一律本地兜底。
   */
  const submit = useCallback(
    async (rawDecision: string, pickedId: PreMortemScenarioId | null, xctxOverride?: XRayToRehearsalContext | null) => {
      if (submittingRef.current || viewRef.current.kind !== "idle") return;
      activePersonalSnapshotRef.current = null;
      const pickedMeta = pickedId
        ? buildCardMeta(pickedId, getScenarioContent(pickedId), locale)
        : null;
      const resolvedTarget = resolveSubmitTarget({
        rawDecision,
        pickedId,
        pickedTitle: pickedMeta?.title ?? null,
      });
      const decision = resolvedTarget.decision;
      if (!pickedId && decision.length < 2) return;
      if (pickedId && !decision) return;
      const contentLocale: "zh" | "en" = locale === "en" ? "en" : "zh";
      let importedCtx: XRayToRehearsalContext | null = xctxOverride
        ? { ...xctxOverride, contextSnapshotId: undefined, verifiedOptionIds: [] }
        : loadTopicMemoryForRehearsal({ decision, pickedId, locale: contentLocale });
      onTopicChangeRef.current?.({ title: decision, id: pickedId ?? undefined });
      submittingRef.current = true;
      updateActiveArchiveId(undefined);
      resetPrefetch();
      setResumePayload(null);
      setJourneyChoiceDrafts({});
      completedRunsRef.current = [];
      setCompletedRuns([]);
      setSeenStationIds([]);
      setReplayTarget(null);
      setHistoryNotice(null);
      resumableJourneyRef.current = null;
      q2SnapshotRef.current = null;
      activeXRayCtxRef.current = importedCtx;
      setActiveXRayCtx(importedCtx);
      setEntryArrival(true);

      const sessionId = newSessionId();
      activeSessionRef.current = sessionId;

      let classification: CheckupClassification;
      let text = decision;
      let forceFlagshipInstant = false;
      if (pickedId) {
        // 点选预置卡片始终同步输入框与清理旧沙盘来源，防止返回后残余文案与顶栏「我们在聊」错位。
        setInputValue(text);
        setEntrySrc(null);
        classification = {
          flagshipId: pickedId, templateId: null, family: "resource",
          hit: "flagship", confidence: "high", via: "keyword",
        };
        forceFlagshipInstant = true;
      } else {
        classification = classifyDecisionForCheckup(decision);
        if (importedCtx && (importedCtx.sandboxId === "kaoyan_2026" || importedCtx.sandboxId === "city_tier_2026" || importedCtx.sandboxId === "resign_2026" || importedCtx.sandboxId === "house_buy_2026")) {
          classification = {
            flagshipId: importedCtx.sandboxId,
            templateId: null,
            family: "resource",
            hit: "flagship",
            confidence: "high",
            via: "keyword",
          };
          forceFlagshipInstant = true;
        } else {
          const charCount = Array.from(text).length;
          const matchedExampleTitle = examples.some((ex) => ex.title === text);
          // 仅点示例卡、完全匹配示例原题或短口令式旗舰触发 0ms 旗舰；其余所有 template / 长语境变体 / 自由提问全部走逐题定制生成！
          forceFlagshipInstant =
            classification.hit === "flagship" && (matchedExampleTitle || charCount <= 15);
        }
      }
      if (importedCtx) {
        setEntrySrc(safeSandboxHref(importedCtx.sandboxId) ? importedCtx.sandboxId : null);
      }

      if (importedCtx) {
        goView({ kind: "loading" });
        try {
          const prepared = await preparePersonalInput({
            scopeId: importedCtx.scopeId || personalScopeKey(importedCtx.sandboxId, importedCtx.decision),
            decision: text, sandboxId: importedCtx.sandboxId, items: [...importedCtx.items],
            statements: [...(importedCtx.statements ?? [])], clearSlots: [...(importedCtx.clearSlots ?? [])],
            originalQuestion: importedCtx.originalQuestion || importedCtx.decision,
          }, sessionId, forceFlagshipInstant ? classification.flagshipId : null, contentLocale);
          if (activeSessionRef.current !== sessionId) return;
          activePersonalSnapshotRef.current = prepared.snapshotId;
          importedCtx = { ...importedCtx, contextSnapshotId: prepared.snapshotId, contextRevision: prepared.revision, verifiedOptionIds: prepared.prefillOptionIds };
        } catch {
          if (activeSessionRef.current !== sessionId) return;
          setHistoryNotice(contentLocale === "en"
            ? "Situation sync is unavailable. Please confirm your circumstances in the questions."
            : "情境同步暂不可用，请在开场问题中重新确认自己的情况。");
        }
        activeXRayCtxRef.current = importedCtx;
        setActiveXRayCtx(importedCtx);
      }

      const current: Round = { sessionId, decision: text, locale: contentLocale, classification };
      setRound(current);
      setShowEntryHint(false);
      continueRef.current = false;
      const family: CheckupFamily = classification.family;

      if (forceFlagshipInstant) {
        const localPack = buildLocalPack(current, family, "flagship");
        setPack(localPack);
        submittingRef.current = false;
        goView({ kind: "flow" });
        return;
      }

      goView({ kind: "loading" });
      warmLiveJourneySources(sessionId, text);
      void runQuestions({
        decision: text,
        locale: contentLocale,
        family,
        sessionId,
        ...(activePersonalSnapshotRef.current ? { contextSnapshotId: activePersonalSnapshotRef.current } : {}),
        ...(importedCtx ? { xrayContext: formatXRayContextForPrompt(importedCtx) } : {}),
      })
        .then((result) => {
          if (activeSessionRef.current !== sessionId || viewRef.current.kind !== "loading") return;
          const fallbackSource =
            classification.hit === "flagship"
              ? "flagship"
              : classification.hit === "template"
                ? "template"
                : "fallback";
          const localBase = buildLocalPack(current, family, fallbackSource);
          if (!result.ok) {
            setPack({ ...localBase, repaired: true });
          } else {
            const repaired = repairModelContent(
              {
                questions: result.data.questions,
                voices: result.data.voices ?? undefined,
                closers: result.data.closers,
                branches: result.data.branchChoices,
              },
              localBase,
            );
            const liveGenerated = result.data.origin === "model";
            const clearedFlagship = classification.hit !== "family";
            if (clearedFlagship) {
              setRound({
                ...current,
                classification: { ...classification, hit: "family", flagshipId: null },
              });
            }
            setPack({
              ...localBase,
              flagshipId: clearedFlagship ? null : localBase.flagshipId,
              questions: repaired.questions,
              voices: repaired.voices,
              closers: repaired.closers,
              branchChoices: repaired.branchChoices,
              source: liveGenerated ? "model" : "fallback",
              repaired: result.data.repaired || repaired.replaced,
            });
          }
          submittingRef.current = false;
          goView({ kind: "flow" });
        })
        .catch(() => {
          if (activeSessionRef.current !== sessionId || viewRef.current.kind !== "loading") return;
          const fallbackSource =
            classification.hit === "flagship"
              ? "flagship"
              : classification.hit === "template"
                ? "template"
                : "fallback";
          const localBase = buildLocalPack(current, family, fallbackSource);
          setPack({ ...localBase, repaired: true });
          submittingRef.current = false;
          goView({ kind: "flow" });
        });
    },
    [locale, examples, resetPrefetch, runQuestions, goView, buildLocalPack, warmLiveJourneySources, updateActiveArchiveId, setPack, setRound],
  );
  submitRef.current = submit;

  const sandboxHref =
    safeSandboxHref(entrySrc) ??
    safeSandboxHref(pack?.flagshipId ?? round?.classification.flagshipId ?? null);
  const searchHref = safeSearchHref(pack?.decision ?? inputValue);
  const activeRehearsalCtx = useMemo(() => {
    if (view.kind !== "closing" || view.model.kind !== "completed") return null;
    return buildRehearsalContextFromCompletion(
      view.model.completion,
      round?.classification.flagshipId ?? pack?.flagshipId ?? null,
      round?.classification.family,
    );
  }, [view, round, pack]);

  useEffect(() => {
    if (activeRehearsalCtx) {
      saveRehearsalContext(activeRehearsalCtx);
    }
  }, [activeRehearsalCtx]);

  const linkedSearchHref = useMemo(() => {
    const target = sandboxHref || searchHref;
    if (!activeRehearsalCtx) return target;
    return buildXRayLinkedHref(target, activeRehearsalCtx.ctxId);
  }, [sandboxHref, searchHref, activeRehearsalCtx]);
  const zhihuHref = useMemo(() => {
    const bundle = prefetch.lockedBundle ?? prefetch.readyBundle ?? prefetch.fallbackBundle;
    const sourceUrls = bundle
      ? bundle.stations.flatMap((st) => [
          ...st.evidence.map((e) => e.url),
          ...(st.mode === "choice"
            ? [
                ...st.options.map((o) => o.source.url),
                ...(st.branches ?? []).flatMap((b) => b.support.map((s) => s.url)),
              ]
            : st.observedBehavior
              ? [st.observedBehavior.source.url]
              : []),
        ])
      : undefined;
    return safeZhihuQuestionHref({
      flagshipId: pack?.flagshipId,
      decision: pack?.decision ?? inputValue,
      sourceUrls,
    });
  }, [pack?.flagshipId, pack?.decision, inputValue, prefetch.lockedBundle, prefetch.readyBundle, prefetch.fallbackBundle]);
  const alignedLiveReadyBundle = useMemo(() => {
    if (view.kind !== "journey" || !prefetch.readyBundle) return undefined;
    const hasOtherBranchRules = Boolean(
      view.bundle.entryRules?.some(
        (r) => !view.firstPart.chosenBranch || !r.branches?.includes(view.firstPart.chosenBranch),
      ),
    );
    if (!hasOtherBranchRules) return prefetch.readyBundle;
    return mergeBundlesForTimeline(view.bundle, prefetch.readyBundle, view.firstPart.chosenBranch);
  }, [view, prefetch.readyBundle]);

  const showCheckup = pack && (
    view.kind === "flow" ||
    (view.kind === "journey_wait" && !view.fromClosing) ||
    view.kind === "checkup_exit"
  );

  return (
    <div className="pm-shell flex min-h-0 flex-1 flex-col" data-checkup-view={view.kind}>
      {historyNotice && view.kind === "idle" && (
        <div
          role="status"
          className="mx-auto mt-4 flex w-full max-w-[760px] items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-800"
        >
          <span>{historyNotice}</span>
          <button
            type="button"
            onClick={() => setHistoryNotice(null)}
            className="shrink-0 font-bold opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}
      {view.kind === "idle" && (
        <RoadCheckupStart
          isEn={isEn}
          shell={shell}
          decision={inputValue}
          onDecisionChange={setInputValue}
          onFreeSubmit={() => submit(inputValue, null)}
          onPick={(id) => submit("", id)}
          examples={examples}
          hint={liveHint}
          onDismissHint={() => setShowEntryHint(false)}
          importedMemories={importedMemories}
          onPickImportedMemory={(ctx) => {
            setInputValue(ctx.decision);
            submit(ctx.decision, null, ctx);
          }}
        />
      )}

      {view.kind === "loading" && (
        <div className="ck-loading-screen">
          <RehearsalTopbar
            decision={round?.decision || inputValue}
            isEn={isEn}
            onBack={() => resetRound(false)}
          />
          <main className={`ck-loading ${entryArrival ? roadStyles.arrival : ""}`} role="status" aria-live="polite">
            <div className="ck-loading-prism" aria-hidden="true">
              <span className="ck-loading-ring" />
              <span className="ck-loading-ring ck-loading-ring-delay" />
              <span className="ck-loading-diamond" />
            </div>
            <p className="ck-loading-text">
              {round?.decision
                ? isEn
                  ? loadingElapsedSec >= 14
                    ? `Shaping tailored checkup questions & paths around "${round.decision}" (${loadingElapsedSec}s, live AI usually takes 10–25s)`
                    : loadingElapsedSec >= 5
                      ? `Searching Zhihu perspectives and mapping constraints for "${round.decision}" (${loadingElapsedSec}s)`
                      : `Analyzing key crossroad dimensions for "${round.decision}"`
                  : loadingElapsedSec >= 14
                    ? `正在定制「${round.decision}」的首轮追问与分支路径（已用 ${loadingElapsedSec}s，实时 AI 通常需 10–25 秒）`
                    : loadingElapsedSec >= 5
                      ? `正在检索知乎真实经验摘要并匹配多方视角（${loadingElapsedSec}s）`
                      : `正在顺着「${round.decision}」，拆解只针对这一问的关键几问与隐患`
                : shell.waiting.replace(/[…\.]+$/u, "")}
              <span className="ck-loading-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </p>
            <button type="button" className="ck-btn ck-btn-ghost ck-loading-cancel" onClick={() => resetRound(false)}>
              {shell.cancel}
            </button>
          </main>
        </div>
      )}

      {showCheckup && pack && (
        <div className={`jr-checkup-wrap ${entryArrival ? roadStyles.arrival : ""}`} data-road-arrival={entryArrival ? "true" : undefined} data-exiting={view.kind === "checkup_exit" ? "true" : "false"}>
          <DecisionCheckup
            key={pack.sessionId}
            pack={pack}
            isEn={isEn}
            shell={shell}
            sandboxHref={sandboxHref}
            searchHref={searchHref}
            zhihuHref={zhihuHref}
            onReset={() => resetRound(true)}
            onContinue={handleContinue}
            onQ2Answered={handleQ2Answered}
            onBackToStart={() => resetRound(false)}
            onAnswersRevised={handleAnswersRevised}
            resumePayload={resumePayload}
            importedXRayMemory={activeXRayCtx}
            exiting={view.kind === "checkup_exit"}
          />
          {view.kind === "journey_wait" && (
            <div className="jr-wait" role="status" aria-live="polite" data-no-skip>
              <div className="jr-wait-lead">
                <PrismWaitGlyph size="sm" />
                <p className="jr-wait-text">
                  {isEn
                    ? `Tracing verified stories for "${view.firstPart.chosenBranchLabel || "your chosen path"}"`
                    : `正在顺着你选的「${view.firstPart.chosenBranchLabel || "这条路"}」，从真实经验里铺开后面的场景`}
                  <WaitWaveDots />
                </p>
              </div>
              <button
                type="button"
                className="ck-btn ck-btn-ghost"
                onClick={() => { prefetch.cancel(); resetRound(false); }}
              >
                {shell.cancel}
              </button>
            </div>
          )}
        </div>
      )}

      {view.kind === "journey_wait" && view.fromClosing && (
        <>
          <RehearsalTopbar
            decision={view.firstPart.decision}
            isEn={isEn}
            onBack={() => { prefetch.cancel(); resetRound(false); }}
          />
          <div className="jr-wait jr-wait-standalone" role="status" aria-live="polite" data-no-skip>
            <PrismWaitGlyph size="md" />
            <p className="jr-wait-text">
              {isEn
                ? `Tracing verified stories for "${view.firstPart.chosenBranchLabel || "your chosen path"}"`
                : `正在顺着你选的「${view.firstPart.chosenBranchLabel || "这条路"}」，从真实经验里铺开后面的场景`}
              <WaitWaveDots />
            </p>
            <button
              type="button"
              className="ck-btn ck-btn-ghost"
              onClick={() => { prefetch.cancel(); resetRound(false); }}
            >
              {shell.cancel}
            </button>
          </div>
        </>
      )}

      {view.kind === "journey" && (
        <DecisionJourney
          key={`${view.bundle.id}:${replayTarget?.nonce ?? "main"}`}
          bundle={view.bundle}
          liveReadyBundle={alignedLiveReadyBundle}
          firstPart={view.firstPart}
          isEn={isEn}
          onComplete={handleJourneyComplete}
          onBackToCheckup={handleBackToCheckup}
          initialChoiceDrafts={journeyChoiceDrafts}
          initialSeenStationIds={seenStationIds}
          initialReplayTarget={replayTarget}
          onSeenStationsChange={(ids) => setSeenStationIds([...ids])}
          onEvaluateCustomMove={handleEvaluateCustomMove}
          onResolveLiveStep={handleResolveLiveStep}
          onReset={() => resetRound(true)}
          onReturnHome={() => resetRound(false)}
          searchHref={searchHref}
        />
      )}

      {view.kind === "closing" && (
        <JourneySummary
          model={view.model}
          decision={view.firstPart.decision}
          bundle={view.bundle}
          completedRuns={completedRuns}
          isEn={isEn}
          onReset={() => resetRound(true)}
          onReturnHome={() => resetRound(false)}
          onRetry={view.model.kind === "insufficient" ? handleRetry : undefined}
          onRehearse={view.bundle ? handleRehearse : undefined}
          onJumpToNode={view.bundle ? handleJumpToNode : undefined}
          onSwitchMainBranch={view.firstPart.branchChoices ? handleSwitchMainBranch : undefined}
          searchHref={linkedSearchHref}
          onBeforeNavigateToFilter={() => {
            if (activeRehearsalCtx) saveRehearsalContext(activeRehearsalCtx);
          }}
        />
      )}
    </div>
  );
}
