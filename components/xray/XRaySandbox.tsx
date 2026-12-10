"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "./AppSidebarShell";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import { XRayTour, hasSeenXRayTour } from "./XRayTour";
import {
  analyzeTopicTimeliness,
  filterAndReplenishNodes,
} from "./xray-source-signals";
import {
  formatPersonalLinksSummary,
  formatSupplementSignature,
  getImportOnExampleDefault,
  LOCAL_MEMORY_UPDATED_EVENT,
  loadTopicMemoryForSandbox,
  openLocalMemoryModal,
  readQuestionSupplementDraft,
  readSupplementPayloadForQuestion,
  readTopicMemory,
  resolveMemoryTopic,
  sanitizeTopicLinks,
  saveQuestionSupplementDraft,
  syncArchiveToTopicMemory,
  unsuppressTopicMemory,
  type PersonalLinkDigest,
} from "./local-memory-store";
import {
  buildArchiveVerdict,
  buildConditionSummary,
  findArchiveByTarget,
  hasUserCustomizedSelections,
  makeLiveArchiveId,
  normalizeArchiveQuery,
  sanitizeSelectionsForSliders,
  restoreArchiveSelections,
  upsertXRayArchive,
  XRAY_ARCHIVES_CLEARED_EVENT,
  type LocalXRayArchive,
} from "./xray-archive-store";
import {
  buildDefaultSelections,
  evaluateForceField,
  getChoiceSelection,
  getSliderKind,
  isCustomConditionLevel,
} from "./xray-engine";
import { conditionSchemaKey, factBenchDataKey, independentSourceCount, conditionCoverage } from "./xray-data-identity";
import {
  getLocalizedPresetData,
  getPresetFactBench,
  isPresetSandboxId,
} from "./xray-flagship-mock";
import {
  buildPreMortemFromXRayHref,
  buildXRayToRehearsalContext,
  mapRehearsalContextToSandboxSelections,
  readRehearsalContext,
  saveXRayContext,
  type RehearsalToXRayContext,
} from "../pre-mortem/rehearsal-bridge";
import { capturePersonalInput } from "../personal-context-client";
import type { PersonalIntent, PersonalStatement, PersonalContextInput } from "@/lib/personal-context-schema";
import type {
  ConditionSelectionMap,
  CustomConditionLevel,
  FactBenchResult,
  SliderLevel,
  TippingPoint,
  XRaySandboxData,
} from "./xray-types";

const FACT_BENCH_STORAGE_KEY = "xray_fact_bench_v3";
const FACT_BENCH_TTL_MS = 24 * 60 * 60 * 1000;
const FACT_BENCH_MAX_ENTRIES = 6;

interface StoredFactBenchEntry {
  dataId: string;
  updatedAt: number;
  result: FactBenchResult;
}

const sessionFactBenchCache = new Map<string, FactBenchResult>();

function readLocalFactBench(dataId: string): FactBenchResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FACT_BENCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const now = Date.now();
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as Partial<StoredFactBenchEntry> | null;
      if (
        item &&
        item.dataId === dataId &&
        typeof item.updatedAt === "number" &&
        now - item.updatedAt <= FACT_BENCH_TTL_MS &&
        item.result &&
        typeof item.result === "object" &&
        item.result.nodeBenchById
      ) {
        return item.result;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalFactBench(dataId: string, result: FactBenchResult): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(FACT_BENCH_STORAGE_KEY);
    const now = Date.now();
    const list: StoredFactBenchEntry[] = [];
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i] as Partial<StoredFactBenchEntry> | null;
          if (
            item &&
            typeof item.dataId === "string" &&
            item.dataId !== dataId &&
            typeof item.updatedAt === "number" &&
            now - item.updatedAt <= FACT_BENCH_TTL_MS &&
            item.result
          ) {
            list.push({
              dataId: item.dataId,
              updatedAt: item.updatedAt,
              result: item.result,
            });
          }
        }
      }
    }
    list.unshift({ dataId, updatedAt: now, result });
    const trimmed = list
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, FACT_BENCH_MAX_ENTRIES);
    window.localStorage.setItem(FACT_BENCH_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

interface XRaySandboxProps {
  data: XRaySandboxData;
  archiveQuery?: string;
  restoredFromCache?: boolean;
  analyzedSupplementSignature?: string;
  onReanalyzeLive?: () => void;
}

export function XRaySandbox({
  data,
  archiveQuery,
  restoredFromCache = false,
  analyzedSupplementSignature,
  onReanalyzeLive,
}: XRaySandboxProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const router = useRouter();

  const activeData = useMemo(
    () =>
      isPresetSandboxId(data.id)
        ? getLocalizedPresetData(data.id, locale) ?? data
        : data,
    [data, locale],
  );

  const schemaKey = useMemo(() => conditionSchemaKey(activeData.sliders), [activeData.sliders]);
  const factCacheKey = useMemo(() => factBenchDataKey(activeData), [activeData]);
  const sourceCount = independentSourceCount(activeData.nodes);
  const [restoredKey, setRestoredKey] = useState("");
  const normalizedQuery = archiveQuery ? normalizeArchiveQuery(archiveQuery) : "";
  const isLiveSearch = Boolean(normalizedQuery);
  const archiveId = isLiveSearch ? makeLiveArchiveId(normalizedQuery) : activeData.id;
  const archiveHref = isLiveSearch
    ? "/xray/search?q=" + encodeURIComponent(normalizedQuery)
    : "/xray/" + encodeURIComponent(activeData.id);

  const [selections, setSelections] = useState<ConditionSelectionMap>(() =>
    buildDefaultSelections(activeData.sliders),
  );
  const [personalOrigins, setPersonalOrigins] = useState<Record<string, PersonalIntent>>({});
  const [personalStatements, setPersonalStatements] = useState<PersonalStatement[]>([]);
  const [personalClearSlots, setPersonalClearSlots] = useState<string[]>([]);
  const personalOriginsRef = useRef(personalOrigins); personalOriginsRef.current = personalOrigins;
  const personalStatementsRef = useRef(personalStatements); personalStatementsRef.current = personalStatements;
  const personalClearSlotsRef = useRef(personalClearSlots); personalClearSlotsRef.current = personalClearSlots;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [archiveReady, setArchiveReady] = useState(false);
  const [revealedArchiveId, setRevealedArchiveId] = useState<string | null>(null);
  const [rehearsalBanner, setRehearsalBanner] = useState<{
    ctx: RehearsalToXRayContext;
    mappedSummaries: string[];
  } | null>(null);
  const [importedMemoryBanner, setImportedMemoryBanner] = useState<{
    topicKey: string;
    title: string;
    noteText: string;
    links: PersonalLinkDigest[];
    signature: string;
    mappedSummaries: string[];
  } | null>(null);
  const [rehearsalExpiredNotice, setRehearsalExpiredNotice] = useState(false);
  const [hidePromo, setHidePromo] = useState(true);
  const [hideOlder, setHideOlder] = useState(true);
  const [supplementNote, setSupplementNote] = useState("");
  const [supplementLinks, setSupplementLinks] = useState<PersonalLinkDigest[]>([]);
  const [persistedSupplementSig, setPersistedSupplementSig] = useState("");
  const [supplementSaveStatus, setSupplementSaveStatus] = useState<"idle" | "saved">("idle");
  const supplementNoteRef = useRef(supplementNote); supplementNoteRef.current = supplementNote;
  const supplementLinksRef = useRef(supplementLinks); supplementLinksRef.current = supplementLinks;
  const supplementTimerRef = useRef<number | null>(null);
  const boardRevealed = revealedArchiveId === archiveId;
  const clearedSuppressionRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("xray_source_visibility_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { hidePromo?: unknown; hideOlder?: unknown };
      if (typeof parsed.hidePromo === "boolean") setHidePromo(parsed.hidePromo);
      if (typeof parsed.hideOlder === "boolean") setHideOlder(parsed.hideOlder);
    } catch {
      // ignore localStorage read errors
    }
  }, []);

  function updateSourceVisibility(nextHidePromo: boolean, nextHideOlder: boolean) {
    setHidePromo(nextHidePromo);
    setHideOlder(nextHideOlder);
    try {
      window.localStorage.setItem(
        "xray_source_visibility_v1",
        JSON.stringify({ hidePromo: nextHidePromo, hideOlder: nextHideOlder }),
      );
    } catch {
      // ignore localStorage quota errors
    }
  }
  function markUserInteraction() {
    clearedSuppressionRef.current = false;
    const topic = resolveMemoryTopic({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    unsuppressTopicMemory(topic.topicKey);
  }
  function completeConditionSetup() {
    markUserInteraction();
    try { window.localStorage.setItem("xray_condition_setup_v1:" + archiveId, "1"); } catch { /* local-only convenience */ }
    setRevealedArchiveId(archiveId);
  }
  const [factBenchStatus, setFactBenchStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >(() =>
    isPresetSandboxId(activeData.id) || sessionFactBenchCache.has(factCacheKey)
      ? "ready"
      : "idle",
  );
  const [factBenchResult, setFactBenchResult] = useState<FactBenchResult | null>(() =>
    isPresetSandboxId(activeData.id)
      ? getPresetFactBench(activeData.id, locale)
      : sessionFactBenchCache.get(factCacheKey) ?? null,
  );
  const [factBenchError, setFactBenchError] = useState<string | null>(null);
  const factBenchReqSeqRef = useRef(0);
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const activeDataRef = useRef(activeData);
  activeDataRef.current = activeData;
  const hasWrittenInitialRef = useRef(false);
  const slidersRef = useRef(activeData.sliders);
  slidersRef.current = activeData.sliders;

  async function runFactBenchRequest(forceRefresh = false) {
    const snapshotData = activeDataRef.current;
    const targetDataId = snapshotData.id;
    const targetCacheKey = factBenchDataKey(snapshotData);
    const reqLocale = localeRef.current;

    if (isPresetSandboxId(targetDataId)) {
      const fixed = getPresetFactBench(targetDataId, reqLocale);
      if (fixed) {
        setFactBenchResult(fixed);
        setFactBenchStatus("ready");
        setFactBenchError(null);
      }
      return;
    }

    if (!forceRefresh) {
      const memCached = sessionFactBenchCache.get(targetCacheKey);
      if (memCached && memCached.nodeBenchById) {
        setFactBenchResult(memCached);
        setFactBenchStatus("ready");
        setFactBenchError(null);
        return;
      }
      const localCached = readLocalFactBench(targetCacheKey);
      if (localCached) {
        sessionFactBenchCache.set(targetCacheKey, localCached);
        setFactBenchResult(localCached);
        setFactBenchStatus("ready");
        setFactBenchError(null);
        return;
      }
    }

    const reqSeq = ++factBenchReqSeqRef.current;
    setFactBenchStatus("loading");
    setFactBenchError(null);

    const applyFlagshipFallbackIfApplicable = (): boolean => {
      const fallback = getPresetFactBench(targetDataId, reqLocale);
      if (!fallback) return false;
      sessionFactBenchCache.set(targetCacheKey, fallback);
      setFactBenchResult(fallback);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return true;
    };

    try {
      const res = await fetch("/api/xray/fact-bench", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: snapshotData.title,
          locale: reqLocale,
          forceRefresh,
          nodes: snapshotData.nodes.slice(0, 10).map((n) => ({
            id: n.id,
            shortClaim: n.shortClaim,
            ...(n.keyPoints ? { keyPoints: n.keyPoints } : {}),
            ...(n.summary ? { summarySnippet: n.summary.slice(0, 260) } : {}),
            authorName: n.authorName,
            voteupCount: n.voteupCount,
            ...(typeof n.editTime === "number" ? { editTime: n.editTime } : {}),
            url: n.url,
          })),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: FactBenchResult;
        message?: string;
      } | null;

      if (factBenchReqSeqRef.current !== reqSeq) return;

      if (!res.ok || !json?.data) {
        if (applyFlagshipFallbackIfApplicable()) return;
        setFactBenchStatus("error");
        setFactBenchError(
          json?.message ||
            (reqLocale === "en"
              ? "Cross-source check is temporarily unavailable."
              : "站外实证对账暂时不可用，请稍后再试。"),
        );
        return;
      }

      if (
        isPresetSandboxId(targetDataId) &&
        json.data.status !== "ready"
      ) {
        if (applyFlagshipFallbackIfApplicable()) return;
      }

      if (json.data.status !== "sources_only") {
        sessionFactBenchCache.set(targetCacheKey, json.data);
        writeLocalFactBench(targetCacheKey, json.data);
      }
      setFactBenchResult(json.data);
      setFactBenchStatus("ready");
    } catch {
      if (factBenchReqSeqRef.current !== reqSeq) return;
      if (applyFlagshipFallbackIfApplicable()) return;
      setFactBenchStatus("error");
      setFactBenchError(
        localeRef.current === "en"
          ? "Network error while running cross-source fact check."
          : "网络波动，无法完成站外实证对账。",
      );
    }
  }

  // 进沙盘页全静默后台核对：预置题 0ms 直出内置大陆权威实证；实时题优先读双层缓存
  useEffect(() => {
    factBenchReqSeqRef.current += 1;
    if (isPresetSandboxId(activeData.id)) {
      const fixed = getPresetFactBench(activeData.id, localeRef.current);
      if (fixed) {
        setFactBenchResult(fixed);
        setFactBenchStatus("ready");
        setFactBenchError(null);
      }
      return;
    }
    const memCached = sessionFactBenchCache.get(factCacheKey);
    if (memCached && memCached.nodeBenchById) {
      setFactBenchResult(memCached);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return;
    }
    const localCached = readLocalFactBench(factCacheKey);
    if (localCached) {
      sessionFactBenchCache.set(factCacheKey, localCached);
      setFactBenchResult(localCached);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void runFactBenchRequest(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factCacheKey]);

  // 预置题切换中英文时 0 请求瞬切对应语言实证文案；其余实时题保持后台结果不变
  const effectiveFactBenchResult = useMemo(() => {
    if (isPresetSandboxId(activeData.id)) {
      return getPresetFactBench(activeData.id, locale) ?? factBenchResult;
    }
    return factBenchResult;
  }, [activeData.id, factBenchResult, locale]);

  // 挂载或切换题目时：若来自「决策推演」携带个人处境则优先映射滑块并直接展示象限；否则从 localStorage 秒还原已存条件快照
  useEffect(() => {
    hasWrittenInitialRef.current = false;
    setPersonalOrigins({}); setPersonalStatements([]); setPersonalClearSlots([]);
    let synced: { ctx: RehearsalToXRayContext; mappedSummaries: string[] } | null = null;
    let expiredFromRehearsal = false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("from") === "rehearsal") {
        const ctxId = params.get("ctx") || "";
        const ctx = readRehearsalContext(ctxId);
        if (ctx) {
          const mapped = mapRehearsalContextToSandboxSelections(
            ctx,
            activeData.id,
            slidersRef.current,
          );
          setSelections(sanitizeSelectionsForSliders(slidersRef.current, mapped.selections));
          if (mapped.mappedSummaries.length > 0) {
            window.localStorage.setItem("xray_condition_setup_v1:" + archiveId, "1");
          }
          setRevealedArchiveId(mapped.mappedSummaries.length > 0 ? archiveId : null);
          synced = { ctx, mappedSummaries: mapped.mappedSummaries };
        } else {
          expiredFromRehearsal = true;
        }
      }
    } catch {
      synced = null;
    }

    setRehearsalExpiredNotice(expiredFromRehearsal);
    setRehearsalBanner(synced);
    setImportedMemoryBanner(null);
    const initialDraft = readQuestionSupplementDraft({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    const initialPayload = readSupplementPayloadForQuestion({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    setSupplementNote(initialDraft.noteText);
    setSupplementLinks(initialDraft.links);
    setPersistedSupplementSig(initialPayload.signature);
    setSupplementSaveStatus("idle");
    if (!synced) {
      const existing = findArchiveByTarget({
        id: archiveId,
        query: normalizedQuery || undefined,
        dataId: activeData.id,
      });
      const topicMem = loadTopicMemoryForSandbox({
        archiveId,
        dataId: activeData.id,
        query: normalizedQuery || activeData.title,
        activeData,
        existingExactArchive: existing,
        locale,
      });
      if (existing) {
        const isPresetBlockedWithoutCustom =
          (isPresetSandboxId(activeData.id) || Boolean(topicMem?.topic.isPresetExample)) &&
          !getImportOnExampleDefault() &&
          !existing.hasCustomConditions &&
          !existing.personalStatements?.length;
        const restored = isPresetBlockedWithoutCustom
          ? buildDefaultSelections(slidersRef.current)
          : restoreArchiveSelections(slidersRef.current, existing);
        setSelections(restored);
        const baseOrigins = !isPresetBlockedWithoutCustom && existing.selectionSchema === schemaKey ? (existing.personalOrigins ?? {}) : {};
        const baseStatements = !isPresetBlockedWithoutCustom && existing.selectionSchema === schemaKey && Array.isArray(existing.personalStatements)
          ? existing.personalStatements
          : [];
        const baseClear = !isPresetBlockedWithoutCustom && existing.selectionSchema === schemaKey ? (existing.personalClearSlots ?? []) : [];
        if (topicMem) {
          const manualOnly = topicMem.personalStatements.find((s) => s.id === `local-mem:${topicMem.topic.topicKey}`);
          setPersonalOrigins(baseOrigins);
          setPersonalStatements(
            manualOnly
              ? [...baseStatements.filter((s) => s.id !== manualOnly.id), manualOnly].slice(-32)
              : baseStatements,
          );
          setPersonalClearSlots(baseClear);
          const manualSaved = readTopicMemory(topicMem.topic.topicKey);
          if (manualSaved?.userEdited || existing.id !== archiveId || topicMem.links.length > 0) {
            setImportedMemoryBanner({
              topicKey: topicMem.topic.topicKey,
              title: isEn ? topicMem.topic.titleEn : topicMem.topic.titleZh,
              noteText: topicMem.noteText,
              links: topicMem.links,
              signature: topicMem.supplementSignature,
              mappedSummaries: topicMem.mappedSummaries,
            });
          }
        } else {
          setPersonalOrigins(baseOrigins);
          setPersonalStatements(baseStatements);
          setPersonalClearSlots(baseClear);
        }
        try {
          setRevealedArchiveId(window.localStorage.getItem("xray_condition_setup_v1:" + archiveId) === "1" ? archiveId : null);
        } catch { setRevealedArchiveId(null); }
      } else if (topicMem) {
        setSelections(sanitizeSelectionsForSliders(slidersRef.current, topicMem.selections));
        setPersonalOrigins(topicMem.personalOrigins);
        setPersonalStatements(topicMem.personalStatements);
        setPersonalClearSlots(topicMem.personalClearSlots);
        if (topicMem.mappedSummaries.length > 0) {
          try { window.localStorage.setItem("xray_condition_setup_v1:" + archiveId, "1"); } catch { /* ignore */ }
          setRevealedArchiveId(archiveId);
        } else {
          try {
            setRevealedArchiveId(window.localStorage.getItem("xray_condition_setup_v1:" + archiveId) === "1" ? archiveId : null);
          } catch { setRevealedArchiveId(null); }
        }
        setImportedMemoryBanner({
          topicKey: topicMem.topic.topicKey,
          title: isEn ? topicMem.topic.titleEn : topicMem.topic.titleZh,
          noteText: topicMem.noteText,
          links: topicMem.links,
          signature: topicMem.supplementSignature,
          mappedSummaries: topicMem.mappedSummaries,
        });
      } else {
        setSelections(buildDefaultSelections(slidersRef.current));
        try {
          setRevealedArchiveId(window.localStorage.getItem("xray_condition_setup_v1:" + archiveId) === "1" ? archiveId : null);
        } catch { setRevealedArchiveId(null); }
      }
    }
    setRestoredKey(archiveId + schemaKey);
    setArchiveReady(true);
  }, [archiveId, normalizedQuery, activeData, schemaKey, locale, isEn]);

  useEffect(() => {
    const topic = resolveMemoryTopic({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    const memStmtId = `local-mem:${topic.topicKey}`;
    const onMemoryUpdated = () => {
      const nextDraft = readQuestionSupplementDraft({
        id: archiveId,
        dataId: activeData.id,
        query: normalizedQuery || activeData.title,
        decision: activeData.title,
      });
      const nextPayload = readSupplementPayloadForQuestion({
        id: archiveId,
        dataId: activeData.id,
        query: normalizedQuery || activeData.title,
        decision: activeData.title,
      });
      setSupplementNote(nextDraft.noteText);
      setSupplementLinks(nextDraft.links);
      setPersistedSupplementSig(nextPayload.signature);
      const saved = readTopicMemory(topic.topicKey);
      const importBlocked = (isPresetSandboxId(activeData.id) || topic.isPresetExample) && !getImportOnExampleDefault();
      if (!saved || importBlocked) {
        setPersonalStatements((prev) => (prev.some((s) => s.id === memStmtId) ? prev.filter((s) => s.id !== memStmtId) : prev));
        setImportedMemoryBanner((prev) => (prev?.topicKey === topic.topicKey ? null : prev));
        return;
      }
      if (saved.userEdited) {
        const nextLinks = sanitizeTopicLinks(saved.links ?? []);
        setPersonalStatements((prev) => [
          ...prev.filter((s) => s.id !== memStmtId && !s.id.startsWith(`link:${topic.topicKey}:`)),
          ...(saved.noteText ? [{ id: memStmtId, sliderId: "local_memory", text: saved.noteText, intent: "actual" as const }] : []),
        ].slice(-32));
        setImportedMemoryBanner((prev) => ({
          topicKey: topic.topicKey,
          title: isEn ? topic.titleEn : topic.titleZh,
          noteText: saved.noteText,
          links: nextLinks,
          signature: formatSupplementSignature(saved.noteText, nextLinks),
          mappedSummaries: prev?.topicKey === topic.topicKey ? prev.mappedSummaries : [],
        }));
      }
    };
    const onArchivesCleared = () => {
      clearedSuppressionRef.current = true;
      personalOriginsRef.current = {};
      personalStatementsRef.current = [];
      personalClearSlotsRef.current = [];
      setPersonalOrigins({});
      setPersonalStatements([]);
      setPersonalClearSlots([]);
      setSupplementNote("");
      setSupplementLinks([]);
      setPersistedSupplementSig("");
      setSupplementSaveStatus("idle");
      setSelections(buildDefaultSelections(slidersRef.current));
      setImportedMemoryBanner(null);
      setRehearsalBanner(null);
      setRevealedArchiveId(null);
      try {
        window.localStorage.removeItem("xray_condition_setup_v1:" + archiveId);
      } catch { /* ignore */ }
    };
    window.addEventListener(LOCAL_MEMORY_UPDATED_EVENT, onMemoryUpdated);
    window.addEventListener(XRAY_ARCHIVES_CLEARED_EVENT, onArchivesCleared);
    return () => {
      window.removeEventListener(LOCAL_MEMORY_UPDATED_EVENT, onMemoryUpdated);
      window.removeEventListener(XRAY_ARCHIVES_CLEARED_EVENT, onArchivesCleared);
    };
  }, [archiveId, activeData.id, activeData.title, normalizedQuery, isEn]);

  const enrichedNodes = useMemo(() => {
    const alerts = effectiveFactBenchResult?.nodeAlerts;
    if (!alerts) return activeData.nodes;
    return activeData.nodes.map((node) => {
      if (node.circuitBreaker) return node;
      const alert = alerts[node.id];
      return alert ? { ...node, circuitBreaker: alert } : node;
    });
  }, [activeData.nodes, effectiveFactBenchResult]);

  const timeliness = useMemo(
    () => analyzeTopicTimeliness(activeData.title, activeData.nodes),
    [activeData.title, activeData.nodes],
  );

  const sourceVisibility = useMemo(
    () =>
      filterAndReplenishNodes(enrichedNodes, {
        hidePromo,
        hideOlder,
        isFastMoving: timeliness.isFastMoving,
        referenceNowSec: timeliness.referenceNowSec,
      }),
    [
      enrichedNodes,
      hidePromo,
      hideOlder,
      timeliness.isFastMoving,
      timeliness.referenceNowSec,
    ],
  );
  const visibleNodes = sourceVisibility.visibleNodes;

  useEffect(() => {
    if (!selectedNodeId) return;
    if (!visibleNodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
  }, [selectedNodeId, visibleNodes]);

  const evaluation = useMemo(
    () =>
      evaluateForceField(
        activeData.sliders,
        visibleNodes,
        selections,
        activeData.stances,
        locale,
      ),
    [activeData.sliders, visibleNodes, selections, activeData.stances, locale],
  );

  // 首次入档（0ms 立即保存）+ 调条件后 220ms 防抖同步本地档案
  useEffect(() => {
    if (!archiveReady || restoredKey !== archiveId + schemaKey) return;

    const sliderConflictCounts: Record<string, number> = {};
    for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
      const failed = evaluation.evaluatedNodes[i].failedRequirements;
      for (let j = 0; j < failed.length; j++) {
        const sid = failed[j].sliderId;
        sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
      }
    }

    let topStance = undefined as (typeof evaluation.stanceSummary)[number] | undefined;
    for (let i = 0; i < evaluation.stanceSummary.length; i++) {
      const s = evaluation.stanceSummary[i];
      if (s.fitCount <= 0) continue;
      if (
        !topStance ||
        s.fitCount > topStance.fitCount ||
        (s.fitCount === topStance.fitCount && s.totalCount > topStance.totalCount)
      ) {
        topStance = s;
      }
    }
    const topStanceLabel = topStance
      ? isEn
        ? `${topStance.label} (${topStance.fitCount})`
        : `${topStance.label} ${topStance.fitCount} 个来源`
      : undefined;

    const commitArchive = () => {
      if (clearedSuppressionRef.current) return;
      const hasCustomConditions = hasUserCustomizedSelections(
        activeData.sliders,
        selections,
      );
      if (!isLiveSearch && !hasCustomConditions && !boardRevealed && personalStatements.length === 0) {
        return;
      }
      const archiveVerdict = hasCustomConditions
        ? buildArchiveVerdict(evaluation, activeData.questionMode)
        : null;

      const archiveEntry: LocalXRayArchive = {
        id: archiveId,
        dataId: activeData.id,
        title: activeData.title,
        ...(isLiveSearch ? { query: normalizedQuery } : {}),
        href: archiveHref,
        isLiveSearch,
        selections,
        personalOrigins, personalStatements, personalClearSlots,
        selectionSchema: schemaKey,
        conditionSummary: buildConditionSummary(
          activeData.sliders,
          selections,
          sliderConflictCounts,
        ),
        fitCount: evaluation.fitCount,
        conflictCount: evaluation.conflictCount,
        ...(topStanceLabel ? { topStanceLabel } : {}),
        hasCustomConditions,
        ...(archiveVerdict
          ? {
              verdictLabel: archiveVerdict.verdictLabel,
              verdictLabelEn: archiveVerdict.verdictLabelEn,
              verdictTone: archiveVerdict.verdictTone,
            }
          : {}),
        ...(isLiveSearch
          ? {
              cachedData: data,
              ...(analyzedSupplementSignature !== undefined
                ? { cachedSupplementSignature: analyzedSupplementSignature }
                : {}),
            }
          : {}),
        updatedAt: Date.now(),
      };
      upsertXRayArchive(archiveEntry);
      syncArchiveToTopicMemory(archiveEntry);
    };

    if (!hasWrittenInitialRef.current) {
      hasWrittenInitialRef.current = true;
      commitArchive();
      return;
    }

    const timer = window.setTimeout(commitArchive, 220);
    return () => window.clearTimeout(timer);
  }, [
    archiveReady,
    restoredKey,
    schemaKey,
    archiveId,
    archiveHref,
    isLiveSearch,
    normalizedQuery,
    analyzedSupplementSignature,
    activeData,
    data,
    locale,
    isEn,
    selections,
    personalOrigins, personalStatements, personalClearSlots,
    evaluation,
  ]);

  // 新手引导：先完成情况选择，等面板归位后再播；全站只自动播一次。
  useEffect(() => {
    if (!boardRevealed || hasSeenXRayTour()) return;
    const timer = window.setTimeout(() => {
      if (!hasSeenXRayTour()) setTourOpen(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [boardRevealed]);

  // 与详情抽屉互斥：用户一旦点开卡片，引导立即让位（不写记忆）
  useEffect(() => {
    if (selectedNodeId) setTourOpen(false);
  }, [selectedNodeId]);

  const selectedEvaluatedNode = useMemo(
    () =>
      selectedNodeId
        ? evaluation.evaluatedNodes.find((item) => item.node.id === selectedNodeId) ?? null
        : null,
    [evaluation.evaluatedNodes, selectedNodeId],
  );

  function currentPersonalInput(): PersonalContextInput {
    const ctx = buildXRayToRehearsalContext({ data: activeData, evaluation, selections, isLiveSearch,
      personalOrigins: personalOriginsRef.current, statements: personalStatementsRef.current,
      clearSlots: personalClearSlotsRef.current, originalQuestion: normalizedQuery || activeData.title });
    return { scopeId: ctx.scopeId!, decision: ctx.decision, sandboxId: ctx.sandboxId, items: [...ctx.items],
      statements: [...(ctx.statements ?? [])], clearSlots: [...(ctx.clearSlots ?? [])], originalQuestion: ctx.originalQuestion };
  }
  function markPersonalOrigin(sliderId: string, intent: PersonalIntent) {
    personalOriginsRef.current = { ...personalOriginsRef.current, [sliderId]: intent };
    setPersonalOrigins(personalOriginsRef.current);
  }
  function recordPersonalStatement(sliderId: string, text: string) {
    markUserInteraction();
    const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
    personalStatementsRef.current = [...personalStatementsRef.current, { id, sliderId, text, intent: "actual" as const }].slice(-32);
    setPersonalStatements(personalStatementsRef.current);
  }
  function clearPersonalStatements(sliderId: string) {
    personalStatementsRef.current = personalStatementsRef.current.filter(item => item.sliderId !== sliderId);
    setPersonalStatements(personalStatementsRef.current);
    personalClearSlotsRef.current = [...new Set([...personalClearSlotsRef.current, sliderId])];
    setPersonalClearSlots(personalClearSlotsRef.current);
  }
  useEffect(() => {
    return () => {
      if (supplementTimerRef.current !== null) window.clearTimeout(supplementTimerRef.current);
    };
  }, []);
  function persistQuestionSupplementNow(nextNote: string, nextLinks: PersonalLinkDigest[], showFeedback = true) {
    if (supplementTimerRef.current !== null) {
      window.clearTimeout(supplementTimerRef.current);
      supplementTimerRef.current = null;
    }
    const topic = resolveMemoryTopic({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    const saved = saveQuestionSupplementDraft({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
      noteText: nextNote,
      links: nextLinks,
    });
    const nextPayload = readSupplementPayloadForQuestion({
      id: archiveId,
      dataId: activeData.id,
      query: normalizedQuery || activeData.title,
      decision: activeData.title,
    });
    setPersistedSupplementSig(nextPayload.signature);
    if (saved) {
      clearedSuppressionRef.current = false;
      const memStmtId = `local-mem:${topic.topicKey}`;
      setPersonalStatements((prev) => [
        ...prev.filter((s) => s.id !== memStmtId && !s.id.startsWith(`link:${topic.topicKey}:`)),
        ...(saved.noteText ? [{ id: memStmtId, sliderId: "local_memory", text: saved.noteText, intent: "actual" as const }] : []),
      ].slice(-32));
    }
    if (showFeedback && (nextNote.trim() || nextLinks.length > 0)) {
      setSupplementSaveStatus("saved");
      window.setTimeout(() => setSupplementSaveStatus("idle"), 1600);
    } else {
      setSupplementSaveStatus("idle");
    }
  }
  function handleSupplementNoteChange(nextNote: string) {
    supplementNoteRef.current = nextNote;
    setSupplementNote(nextNote);
    if (supplementSaveStatus !== "idle") setSupplementSaveStatus("idle");
    if (supplementTimerRef.current !== null) window.clearTimeout(supplementTimerRef.current);
    supplementTimerRef.current = window.setTimeout(() => {
      persistQuestionSupplementNow(nextNote, supplementLinksRef.current, false);
    }, 350);
  }
  function handleSupplementLinksChange(nextLinks: PersonalLinkDigest[]) {
    supplementLinksRef.current = nextLinks;
    setSupplementLinks(nextLinks);
    persistQuestionSupplementNow(supplementNoteRef.current, nextLinks, true);
  }
  const liveNeedsReanalyze = Boolean(
    isLiveSearch &&
      onReanalyzeLive &&
      analyzedSupplementSignature !== undefined &&
      persistedSupplementSig !== analyzedSupplementSignature,
  );
  const supplementLiveBanner = liveNeedsReanalyze ? (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0066FF]/30 bg-[#0066FF]/[0.06] px-2.5 py-2 text-[11px]">
      <span className="font-semibold text-[#0066FF]">
        {isEn ? "Updated — re-run AI analysis to include changes." : "补充已更新 · 点击「重新实时分析」纳入本次观点过滤"}
      </span>
      <button
        type="button"
        onClick={onReanalyzeLive}
        className="rounded-full bg-[#0066FF] px-2.5 py-1 text-[10.5px] font-bold text-white transition-colors hover:bg-[#0052CC]"
      >
        {isEn ? "Re-analyze live ↻" : "重新实时分析 ↻"}
      </button>
    </div>
  ) : null;
  useEffect(() => {
    if (!archiveReady || restoredKey !== archiveId + schemaKey || clearedSuppressionRef.current) return;
    const input = currentPersonalInput();
    if (!input.items.length && !input.statements.length && !input.clearSlots.length) return;
    const timer = setTimeout(() => { void capturePersonalInput(input).catch(() => {}); }, 1000);
    return () => clearTimeout(timer);
  }, [archiveReady, restoredKey, archiveId, schemaKey, selections, personalOrigins, personalStatements, personalClearSlots]);

  function handleChangeLevel(sliderId: string, level: SliderLevel | null, intent: PersonalIntent = "actual") {
    markUserInteraction();
    markPersonalOrigin(sliderId, level === null ? "unknown" : intent);
    setSelections((prev) => ({ ...prev, [sliderId]: level }));
  }

  function handleToggleChoice(sliderId: string, level: SliderLevel, intent: PersonalIntent = "actual") {
    markUserInteraction();
    markPersonalOrigin(sliderId, intent);
    const slider = activeData.sliders.find((s) => s.id === sliderId);
    if (!slider) return;
    setSelections((prev) => {
      const currentSel = getChoiceSelection(slider, prev);
      if (isCustomConditionLevel(currentSel)) {
        return { ...prev, [sliderId]: [level] };
      }
      const exists = currentSel.indexOf(level) !== -1;
      if (slider.exclusive) {
        return { ...prev, [sliderId]: exists ? [] : [level] };
      }
      const next = exists
        ? currentSel.filter((item) => item !== level)
        : [...currentSel, level].sort((a, b) => a - b);
      return { ...prev, [sliderId]: next };
    });
  }

  function handleApplyCustomCondition(
    sliderId: string,
    custom: CustomConditionLevel | null,
  ) {
    markUserInteraction();
    markPersonalOrigin(sliderId, custom ? "actual" : "unknown");
    const slider = activeData.sliders.find((s) => s.id === sliderId);
    if (!slider) return;
    setSelections((prev) => {
      if (custom) {
        return { ...prev, [sliderId]: custom };
      }
      return {
        ...prev,
        [sliderId]: getSliderKind(slider) === "choice" ? [] : null,
      };
    });
  }

  function handleApplyTippingPoint(tippingPoint: TippingPoint) {
    if (tippingPoint.kind === "choice") {
      handleToggleChoice(tippingPoint.sliderId, tippingPoint.toLevel, "hypothesis");
      return;
    }
    handleChangeLevel(tippingPoint.sliderId, tippingPoint.toLevel, "hypothesis");
  }

  function handleLaunchRehearsal() {
    let topStance = undefined as (typeof evaluation.stanceSummary)[number] | undefined;
    for (let i = 0; i < evaluation.stanceSummary.length; i++) {
      const s = evaluation.stanceSummary[i];
      if (s.fitCount <= 0) continue;
      if (
        !topStance ||
        s.fitCount > topStance.fitCount ||
        (s.fitCount === topStance.fitCount && s.totalCount > topStance.totalCount)
      ) {
        topStance = s;
      }
    }
    const topStanceLabel = topStance
      ? isEn
        ? `${topStance.label} (${topStance.fitCount})`
        : `${topStance.label} ${topStance.fitCount} 个来源`
      : undefined;
    const hasCustomConditions = hasUserCustomizedSelections(activeData.sliders, selections);
    const archiveVerdict = hasCustomConditions
      ? buildArchiveVerdict(evaluation, activeData.questionMode)
      : null;

    const sliderConflictCounts: Record<string, number> = {};
    for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
      const failed = evaluation.evaluatedNodes[i].failedRequirements;
      for (let j = 0; j < failed.length; j++) {
        const sid = failed[j].sliderId;
        sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
      }
    }
    const launchEntry: LocalXRayArchive = {
      id: archiveId,
      dataId: activeData.id,
      title: activeData.title,
      ...(isLiveSearch ? { query: normalizedQuery } : {}),
      href: archiveHref,
      isLiveSearch,
      selections,
      personalOrigins: personalOriginsRef.current, personalStatements: personalStatementsRef.current, personalClearSlots: personalClearSlotsRef.current,
      selectionSchema: schemaKey,
      conditionSummary: buildConditionSummary(activeData.sliders, selections, sliderConflictCounts),
      fitCount: evaluation.fitCount,
      conflictCount: evaluation.conflictCount,
      ...(topStanceLabel ? { topStanceLabel } : {}),
      hasCustomConditions,
      ...(archiveVerdict
        ? {
            verdictLabel: archiveVerdict.verdictLabel,
            verdictLabelEn: archiveVerdict.verdictLabelEn,
            verdictTone: archiveVerdict.verdictTone,
          }
        : {}),
      ...(isLiveSearch ? { cachedData: data } : {}),
      updatedAt: Date.now(),
    };
    upsertXRayArchive(launchEntry);
    syncArchiveToTopicMemory(launchEntry);

    const ctx = buildXRayToRehearsalContext({
      data: activeData,
      evaluation,
      selections,
      blindSpots: activeData.blindSpots,
      personalOrigins: personalOriginsRef.current, statements: personalStatementsRef.current, clearSlots: personalClearSlotsRef.current,
      originalQuestion: normalizedQuery || activeData.title,
      isLiveSearch,
      verdictLabel: archiveVerdict
        ? (isEn ? archiveVerdict.verdictLabelEn : archiveVerdict.verdictLabel)
        : undefined,
      topStanceLabel,
    });
    saveXRayContext(ctx);
    router.push(buildPreMortemFromXRayHref(ctx.xctxId));
  }

  return (
    <AppSidebarShell
      activeNav="home"
      activeArchiveId={archiveId}
      activeTopicTitle={activeData.title}
      activeTopicId={archiveId}
    >
      {/* 紧凑毛玻璃吸顶栏（仅 md+ 吸顶；手机端随页滚走避免双层吸顶压迫） */}
      {boardRevealed && <header className="xr-sticky-header backdrop-blur-md md:sticky md:top-[52px] md:z-20 lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="xr-btn-ghost hidden shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex"
            >
              <span>{isEn ? "← Home" : "← 返回首页"}</span>
            </Link>

            <div className="min-w-0 flex-1">
              <h1 className="xr-ink line-clamp-2 text-sm font-extrabold leading-snug tracking-tight sm:line-clamp-1 sm:text-base">
                {activeData.title}
              </h1>
              <div className="xr-ink-3 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                <span className="truncate">
                  {(() => {
                    const shownCount = visibleNodes.length;
                    const totalNodes = activeData.nodes.length;
                    const viewLabel =
                      shownCount < totalNodes
                        ? isEn
                          ? `${shownCount}/${totalNodes} views shown`
                          : `当前 ${shownCount}/${totalNodes} 条观点`
                        : isEn
                          ? `${totalNodes} views`
                          : `${totalNodes} 条观点`;
                    return isLiveSearch
                      ? isEn
                        ? `Live · ${sourceCount} Zhihu sources · ${viewLabel}`
                        : `实时检索 · ${sourceCount} 个知乎来源 · ${viewLabel}`
                      : isEn
                        ? `${sourceCount} Zhihu sources · ${viewLabel} · ${activeData.updatedAt}`
                        : `${sourceCount} 个知乎来源 · ${viewLabel} · ${activeData.updatedAt}`;
                  })()}
                </span>
                {timeliness.isFastMoving ? (
                  <span
                    title={
                      isEn
                        ? "This topic changes fast; weigh when each answer was written."
                        : "该议题变化较快，请留意各回答的写作时间。"
                    }
                    className="xr-pill-warn inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  >
                    {timeliness.spanLabel
                      ? isEn
                        ? `⏱ Fast-moving topic · Answers ${timeliness.spanLabel}`
                        : `⏱ 强时效议题 · 回答跨度 ${timeliness.spanLabel}`
                      : isEn
                        ? "⏱ Fast-moving topic · Check latest changes"
                        : "⏱ 强时效议题 · 请结合最新变化核对"}
                  </span>
                ) : (
                  timeliness.spanLabel &&
                  timeliness.spanMonths >= 18 && (
                    <span className="truncate">
                      {isEn
                        ? `· Answers span ${timeliness.spanLabel}`
                        : `· 回答跨度 ${timeliness.spanLabel}`}
                    </span>
                  )
                )}
                {restoredFromCache && onReanalyzeLive && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="xr-pill-accent inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold">
                      {isEn ? "⚡ Restored from local history" : "⚡ 已恢复上次排查"}
                    </span>
                    <button
                      type="button"
                      onClick={onReanalyzeLive}
                      className="xr-btn-ghost rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {isEn ? "Re-analyze ↻" : "重新实时分析 ↻"}
                    </button>
                  </span>
                )}
                {!isLiveSearch && isPresetSandboxId(data.id) && (
                  <Link
                    href={`/xray/search?q=${encodeURIComponent(data.title)}&fresh=1`}
                    className="xr-btn-ghost inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  >
                    {isEn ? "Re-analyze live ↻" : "重新实时分析 ↻"}
                  </Link>
                )}
                <a
                  href={activeData.questionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="xr-btn-ghost ml-auto inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold sm:hidden"
                >
                  {isEn ? "Zhihu Source ↗" : "查看知乎来源 ↗"}
                </a>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchRehearsal}
            title={
              isEn
                ? "Carry current filter conditions into a 4-stop timeline rehearsal"
                : "带着当前筛选好的个人条件直接进入 4 站后果推演"
            }
            className="xr-btn-primary inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-[11px] font-bold sm:px-3.5 sm:text-xs"
          >
            {isEn ? "Rehearse →" : "带条件去推演 →"}
          </button>

          <button
            type="button"
            onClick={() => setTourOpen(true)}
            title={isEn ? "Replay the 3-step guide" : "重看三步新手引导"}
            className="xr-btn-ghost inline-flex shrink-0 items-center rounded-full px-2.5 py-1.5 text-[11px] font-semibold sm:px-3 sm:text-xs"
          >
            {isEn ? "How it works" : "怎么用"}
          </button>

          <a
            href={activeData.questionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="xr-btn-ghost hidden shrink-0 items-center rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex"
          >
            {isEn ? "Zhihu Source ↗" : "查看知乎来源 ↗"}
          </a>
        </div>
      </header>}

      {/* 主画布：桌面左控右图 0 滚动分屏，自由顺滑滚动 */}
      <main className={`xr-condition-main mx-auto w-full max-w-[1380px] flex-1 space-y-6 px-3.5 pb-14 pt-3 sm:space-y-10 sm:px-6 sm:pb-16 sm:pt-6 ${!boardRevealed ? "is-setup" : ""}`}>
        {rehearsalExpiredNotice && (
          <div
            role="status"
            className="xr-panel flex items-center justify-between gap-3 rounded-2xl border-amber-500/35 px-4 py-2.5 text-xs shadow-sm"
          >
            <p className="xr-ink-2 leading-relaxed">
              {isEn
                ? "The rehearsal record has expired or could not be found — keeping Suggestion Filter ready so you can confirm your conditions directly."
                : "从「决策推演」带入的记录已过期或暂未找到，已保留「建议筛选」条件面板，可按你实际情况重新确认。"}
            </p>
            <button
              type="button"
              aria-label={isEn ? "Dismiss notice" : "收起提示"}
              onClick={() => setRehearsalExpiredNotice(false)}
              className="xr-ink-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold opacity-75 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}
        {boardRevealed && rehearsalBanner && (
          <div
            role="status"
            className="xr-panel flex flex-col gap-3 rounded-2xl border-[#0066FF]/40 px-4 py-3 text-xs shadow-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-[#0066FF] px-2 py-0.5 text-[10.5px] font-bold text-white">
                  {isEn ? "Rehearsal record carried over" : "已带入推演记录；筛选条件仍以你的确认信息为准"}
                </span>
                {rehearsalBanner.ctx.chosenBranchLabel && (
                  <span className="font-bold text-[#0066FF]">
                    {rehearsalBanner.ctx.chosenBranchLabel}
                  </span>
                )}
              </div>
              <p className="xr-ink-2 text-[11.5px] leading-relaxed">
                {[rehearsalBanner.ctx.q1Option, rehearsalBanner.ctx.q2Option].filter(Boolean).join(" · ")}
                {rehearsalBanner.mappedSummaries.length > 0
                  ? ` → ${rehearsalBanner.mappedSummaries.join(" / ")}`
                  : ""}
              </p>
              {rehearsalBanner.ctx.openBlindSpots.length > 0 && (
                <p className="text-[11px] font-semibold text-amber-500">
                  {isEn ? "Uncovered blind spots to verify:" : "推演仍留盲区："}
                  {rehearsalBanner.ctx.openBlindSpots.map((b) => b.riskLabel).join("；")}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelections(buildDefaultSelections(slidersRef.current));
                  setRehearsalBanner(null);
                  try {
                    window.history.replaceState({}, "", archiveHref);
                  } catch { /* ignore history error */ }
                }}
                className="xr-btn-ghost rounded-full px-3 py-1 text-[11px] font-semibold"
              >
                {isEn ? "Clear & Reset" : "清空同步并重选"}
              </button>
              <button
                type="button"
                aria-label={isEn ? "Dismiss notice" : "收起提示"}
                onClick={() => setRehearsalBanner(null)}
                className="xr-ink-2 rounded-full px-2 py-1 text-xs font-bold hover:opacity-100 opacity-75"
              >
                ×
              </button>
            </div>
          </div>
        )}
        {!boardRevealed && (
          <div className="mx-auto w-full max-w-[760px] text-center">
            <span className="xr-ink-3 text-[11px] font-semibold tracking-wide">
              {isEn
                ? `BlindSpot X-Ray · ${sourceCount} Zhihu sources ready`
                : `破盲 X-Ray · 已就绪 ${sourceCount} 篇知乎摘要`}
            </span>
            <h1 className="xr-ink mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
              {activeData.title}
            </h1>
          </div>
        )}
        {importedMemoryBanner && !rehearsalBanner && (
          <div
            role="status"
            className={`xr-panel flex flex-col gap-2.5 rounded-2xl border-[#0066FF]/35 px-4 py-3 text-xs shadow-sm sm:flex-row sm:items-center sm:justify-between ${
              !boardRevealed ? "mx-auto w-full max-w-[760px]" : ""
            }`}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-[#0066FF]/12 px-2 py-0.5 text-[10.5px] font-bold text-[#0066FF]">
                  {isEn ? "Personal supplement imported" : "已默认导入你在本机的个人信息补充"}
                </span>
                {importedMemoryBanner.mappedSummaries.length > 0 && (
                  <span className="xr-ink-2 text-[11px] font-medium">
                    {importedMemoryBanner.mappedSummaries.join(" · ")}
                  </span>
                )}
              </div>
              {importedMemoryBanner.noteText && (
                <p className="xr-ink-2 line-clamp-2 whitespace-pre-line text-[11.5px] leading-relaxed">
                  {importedMemoryBanner.noteText}
                </p>
              )}
              {importedMemoryBanner.links.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {importedMemoryBanner.links.map((link) => (
                    <span
                      key={link.url}
                      className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#0066FF]/20 bg-[#0066FF]/[0.05] px-2 py-0.5 text-[10.5px] text-[#1A1917] dark:text-slate-200"
                      title={link.snippet}
                    >
                      <span className="font-bold text-[#0066FF] dark:text-blue-300">
                        {isEn ? "External" : "参考链接"} · {link.host}
                      </span>
                      <span className="truncate max-w-[200px]">{link.title}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {liveNeedsReanalyze && (
                  <button
                    type="button"
                    onClick={onReanalyzeLive}
                    className="rounded-full bg-[#0066FF] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#0052CC]"
                  >
                    {isEn ? "Re-analyze with updates ↻" : "补充已更新 · 重新实时分析 ↻"}
                  </button>
                )}
              <button
                type="button"
                onClick={() => openLocalMemoryModal({ title: activeData.title, id: archiveId })}
                className="xr-btn-ghost rounded-full px-3 py-1 text-[11px] font-semibold"
              >
                {isEn ? "Edit supplement" : "查看或修改补充"}
              </button>
              <button
                type="button"
                aria-label={isEn ? "Dismiss notice" : "收起提示"}
                onClick={() => setImportedMemoryBanner(null)}
                className="xr-ink-2 rounded-full px-2 py-1 text-xs font-bold opacity-75 hover:opacity-100"
              >
                ×
              </button>
            </div>
          </div>
        )}
        {boardRevealed && activeData.coverageNotice && (
          <div className="xr-pill-warn rounded-2xl px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed">
            <span className="mr-1.5" aria-hidden="true">⚖</span>
            {activeData.coverageNotice}
          </div>
        )}
        {/* 二维四象限对比画布 + 4 格混排条件控制面板 */}
        <ForceFieldBoard
          setupMode={!boardRevealed}
          onCompleteSetup={completeConditionSetup}
          questionTitle={activeData.title}
          sliders={activeData.sliders}
          questionMode={activeData.questionMode}
          stances={activeData.stances}
          selections={selections}
          evaluation={evaluation}
          selectedNodeId={selectedNodeId}
          onChangeLevel={handleChangeLevel}
          onToggleChoice={handleToggleChoice}
          onApplyCustomCondition={handleApplyCustomCondition}
          onPersonalStatement={recordPersonalStatement}
          onClearPersonalStatements={clearPersonalStatements}
          onApplyTippingPoint={handleApplyTippingPoint}
          onSelectNode={setSelectedNodeId}
          onLaunchRehearsal={handleLaunchRehearsal}
          personalMemoryNote={[
            supplementNote.trim() || importedMemoryBanner?.noteText || "",
            formatPersonalLinksSummary(supplementLinks.length > 0 ? supplementLinks : importedMemoryBanner?.links ?? [], isEn),
          ].filter(Boolean).join("\n") || undefined}
          supplementNote={supplementNote}
          supplementLinks={supplementLinks}
          onChangeSupplementNote={handleSupplementNoteChange}
          onChangeSupplementLinks={handleSupplementLinksChange}
          onBlurSupplementNote={() => persistQuestionSupplementNow(supplementNoteRef.current, supplementLinksRef.current, false)}
          onSaveSupplement={() => persistQuestionSupplementNow(supplementNoteRef.current, supplementLinksRef.current, true)}
          supplementSaveStatus={supplementSaveStatus}
          onOpenSupplementModal={() => openLocalMemoryModal({ title: activeData.title, id: archiveId })}
          supplementLiveBanner={supplementLiveBanner}
          isFastMoving={timeliness.isFastMoving}
          referenceNowSec={timeliness.referenceNowSec}
          hidePromo={hidePromo}
          hideOlder={hideOlder}
          onToggleHidePromo={() => updateSourceVisibility(!hidePromo, hideOlder)}
          onToggleHideOlder={() => updateSourceVisibility(hidePromo, !hideOlder)}
          sourceFilterStats={{
            hiddenPromoCount: sourceVisibility.hiddenPromoCount,
            hiddenOlderCount: sourceVisibility.hiddenOlderCount,
            replenishedOlderCount: sourceVisibility.replenishedOlderIds.length,
            replenishedPromoCount: sourceVisibility.replenishedPromoIds.length,
          }}
        />

        {/* 还需进一步核对的条件 */}
        {boardRevealed && <BlindSpotPRPanel
          questionUrl={activeData.questionUrl}
          blindSpots={activeData.blindSpots.map(spot => {
            const sliderId = spot.id.startsWith("missing_") ? spot.id.slice(8) : "";
            return sliderId && activeData.sliders.some(s => s.id === sliderId)
              ? { ...spot, ...conditionCoverage(visibleNodes, sliderId) } : spot;
          }).filter(spot => spot.missingCount > 0)}
          sampleCount={sourceCount}
        />}
      </main>

      {/* 最底部一行极安静的小灰字边界声明 */}
      {boardRevealed && <footer className="xr-ink-3 px-4 py-6 text-center text-xs sm:px-6">
        {isEn
          ? "Based on public Zhihu summaries only—no AI verdicts, the decision is yours."
          : "仅基于知乎公开摘要做条件对照，不做裁决，由你决定。"}
      </footer>}

      {/* 右侧详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        stances={activeData.stances}
        factBenchStatus={factBenchStatus}
        factBenchResult={effectiveFactBenchResult}
        factBenchError={factBenchError}
        onRetryFactBench={() => {
          void runFactBenchRequest(true);
        }}
        isFastMoving={timeliness.isFastMoving}
        referenceNowSec={timeliness.referenceNowSec}
        onClose={() => setSelectedNodeId(null)}
      />

      {/* 首次进入的 3 步只读聚光导览（顶栏「怎么用」可随时重看） */}
      <XRayTour open={boardRevealed && tourOpen} onClose={() => setTourOpen(false)} />
    </AppSidebarShell>
  );
}
