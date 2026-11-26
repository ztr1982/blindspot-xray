"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "./AppSidebarShell";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import {
  buildArchiveVerdict,
  buildConditionSummary,
  findArchiveByTarget,
  hasUserCustomizedSelections,
  makeLiveArchiveId,
  normalizeArchiveQuery,
  sanitizeSelectionsForSliders,
  upsertXRayArchive,
} from "./xray-archive-store";
import {
  buildDefaultSelections,
  evaluateForceField,
  getChoiceLevels,
} from "./xray-engine";
import {
  FLAGSHIP_KAOYAN_DATA,
  getFlagshipFallbackFactBench,
  getLocalizedFlagshipData,
} from "./xray-flagship-mock";
import type {
  ConditionSelectionMap,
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
  onReanalyzeLive?: () => void;
}

export function XRaySandbox({
  data,
  archiveQuery,
  restoredFromCache = false,
  onReanalyzeLive,
}: XRaySandboxProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const activeData = useMemo(
    () => (data.id === "kaoyan_2026" ? getLocalizedFlagshipData(locale) : data),
    [data, locale],
  );

  const normalizedQuery = archiveQuery ? normalizeArchiveQuery(archiveQuery) : "";
  const isLiveSearch = Boolean(normalizedQuery);
  const archiveId = isLiveSearch ? makeLiveArchiveId(normalizedQuery) : activeData.id;
  const archiveHref = isLiveSearch
    ? "/xray/search?q=" + encodeURIComponent(normalizedQuery)
    : "/xray/" + encodeURIComponent(activeData.id);

  const [selections, setSelections] = useState<ConditionSelectionMap>(() =>
    buildDefaultSelections(activeData.sliders),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [archiveReady, setArchiveReady] = useState(false);
  const [factBenchStatus, setFactBenchStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >(() => (sessionFactBenchCache.has(activeData.id) ? "ready" : "idle"));
  const [factBenchResult, setFactBenchResult] = useState<FactBenchResult | null>(
    () => sessionFactBenchCache.get(activeData.id) ?? null,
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
    const reqLocale = localeRef.current;

    if (!forceRefresh) {
      const memCached = sessionFactBenchCache.get(targetDataId);
      if (memCached && memCached.nodeBenchById) {
        setFactBenchResult(memCached);
        setFactBenchStatus("ready");
        setFactBenchError(null);
        return;
      }
      const localCached = readLocalFactBench(targetDataId);
      if (localCached) {
        sessionFactBenchCache.set(targetDataId, localCached);
        setFactBenchResult(localCached);
        setFactBenchStatus("ready");
        setFactBenchError(null);
        return;
      }
    }

    const reqSeq = ++factBenchReqSeqRef.current;
    setFactBenchStatus("loading");
    setFactBenchError(null);

    const applyFlagshipFallbackIfApplicable = (fallbackReason?: string): boolean => {
      if (targetDataId !== "kaoyan_2026") return false;
      const fallback = getFlagshipFallbackFactBench(reqLocale);
      sessionFactBenchCache.set(targetDataId, fallback);
      setFactBenchResult(fallback);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return Boolean(fallbackReason || true);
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
        if (applyFlagshipFallbackIfApplicable("http_error")) return;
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
        targetDataId === "kaoyan_2026" &&
        json.data.status !== "ready"
      ) {
        if (applyFlagshipFallbackIfApplicable("non_ready")) return;
      }

      sessionFactBenchCache.set(targetDataId, json.data);
      writeLocalFactBench(targetDataId, json.data);
      setFactBenchResult(json.data);
      setFactBenchStatus("ready");
    } catch {
      if (factBenchReqSeqRef.current !== reqSeq) return;
      if (applyFlagshipFallbackIfApplicable("network_error")) return;
      setFactBenchStatus("error");
      setFactBenchError(
        localeRef.current === "en"
          ? "Network error while running cross-source fact check."
          : "网络波动，无法完成站外实证对账。",
      );
    }
  }

  // 进沙盘页全静默后台核对：优先 0ms 读双层缓存，切中英文绝不重跑
  useEffect(() => {
    factBenchReqSeqRef.current += 1;
    const memCached = sessionFactBenchCache.get(activeData.id);
    if (memCached && memCached.nodeBenchById) {
      setFactBenchResult(memCached);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return;
    }
    const localCached = readLocalFactBench(activeData.id);
    if (localCached) {
      sessionFactBenchCache.set(activeData.id, localCached);
      setFactBenchResult(localCached);
      setFactBenchStatus("ready");
      setFactBenchError(null);
      return;
    }
    void runFactBenchRequest(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeData.id]);

  // 若旗舰题使用内置离线兜底，切中英文时 0 请求本地同步对应语言文案
  const effectiveFactBenchResult = useMemo(() => {
    if (
      activeData.id === "kaoyan_2026" &&
      factBenchResult &&
      factBenchResult.checkedAt === "2026-11-25T15:26:00.000Z"
    ) {
      return getFlagshipFallbackFactBench(locale);
    }
    return factBenchResult;
  }, [activeData.id, factBenchResult, locale]);

  // 挂载或切换题目时：从 localStorage 秒还原已存条件快照（避免 SSR hydration 冲突与覆盖）
  useEffect(() => {
    hasWrittenInitialRef.current = false;
    const existing = findArchiveByTarget({
      id: archiveId,
      query: normalizedQuery || undefined,
      dataId: activeData.id,
    });
    if (existing) {
      setSelections(sanitizeSelectionsForSliders(slidersRef.current, existing.selections));
    } else {
      setSelections(buildDefaultSelections(slidersRef.current));
    }
    setArchiveReady(true);
  }, [archiveId, normalizedQuery, activeData.id]);

  const enrichedNodes = useMemo(() => {
    const alerts = effectiveFactBenchResult?.nodeAlerts;
    if (!alerts) return activeData.nodes;
    return activeData.nodes.map((node) => {
      if (node.circuitBreaker) return node;
      const alert = alerts[node.id];
      return alert ? { ...node, circuitBreaker: alert } : node;
    });
  }, [activeData.nodes, effectiveFactBenchResult]);

  const evaluation = useMemo(
    () =>
      evaluateForceField(
        activeData.sliders,
        enrichedNodes,
        selections,
        activeData.stances,
        locale,
      ),
    [activeData.sliders, enrichedNodes, selections, activeData.stances, locale],
  );

  // 首次入档（0ms 立即保存）+ 调条件后 220ms 防抖同步本地档案
  useEffect(() => {
    if (!archiveReady) return;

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
        : `${topStance.label} ${topStance.fitCount} 篇`
      : undefined;

    const commitArchive = () => {
      const hasCustomConditions = hasUserCustomizedSelections(
        activeData.sliders,
        selections,
      );
      const archiveVerdict = hasCustomConditions
        ? buildArchiveVerdict(evaluation, activeData.questionMode)
        : null;

      upsertXRayArchive({
        id: archiveId,
        dataId: activeData.id,
        title: activeData.title,
        ...(isLiveSearch ? { query: normalizedQuery } : {}),
        href: archiveHref,
        isLiveSearch,
        selections,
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
        ...(isLiveSearch ? { cachedData: data } : {}),
        updatedAt: Date.now(),
      });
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
    archiveId,
    archiveHref,
    isLiveSearch,
    normalizedQuery,
    activeData,
    data,
    locale,
    isEn,
    selections,
    evaluation,
  ]);

  const selectedEvaluatedNode = useMemo(
    () =>
      selectedNodeId
        ? evaluation.evaluatedNodes.find((item) => item.node.id === selectedNodeId) ?? null
        : null,
    [evaluation.evaluatedNodes, selectedNodeId],
  );

  function handleChangeLevel(sliderId: string, level: SliderLevel) {
    setSelections((prev) => ({ ...prev, [sliderId]: level }));
  }

  function handleToggleChoice(sliderId: string, level: SliderLevel) {
    const slider = activeData.sliders.find((s) => s.id === sliderId);
    if (!slider) return;
    setSelections((prev) => {
      const current = getChoiceLevels(slider, prev);
      const exists = current.indexOf(level) !== -1;
      const next = exists
        ? current.filter((item) => item !== level)
        : [...current, level].sort((a, b) => a - b);
      return { ...prev, [sliderId]: next };
    });
  }

  function handleApplyTippingPoint(tippingPoint: TippingPoint) {
    if (tippingPoint.kind === "choice") {
      handleToggleChoice(tippingPoint.sliderId, tippingPoint.toLevel);
      return;
    }
    handleChangeLevel(tippingPoint.sliderId, tippingPoint.toLevel);
  }

  function handleResetLevels() {
    setSelections(buildDefaultSelections(activeData.sliders));
  }

  return (
    <AppSidebarShell
      defaultCollapsed={true}
      activeNav="home"
      activeArchiveId={archiveId}
    >
      {/* 紧凑毛玻璃吸顶栏（仅 md+ 吸顶；手机端随页滚走避免双层吸顶压迫） */}
      <header className="xray-sticky-header border-b border-[#E8E6DF] bg-[#FAFAF7]/92 backdrop-blur-md md:sticky md:top-[52px] md:z-20 lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="hidden shrink-0 items-center gap-1 rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF] sm:inline-flex"
            >
              <span>{isEn ? "← Home" : "← 返回首页"}</span>
            </Link>

            <div className="min-w-0 flex-1">
              <h1 className="line-clamp-2 text-sm font-extrabold leading-snug tracking-tight text-[#1A1917] sm:line-clamp-1 sm:text-base">
                {activeData.title}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#8A867E]">
                <span className="truncate">
                  {isLiveSearch
                    ? isEn
                      ? `Live · ${activeData.nodes.length} Zhihu summaries`
                      : `实时检索 · ${activeData.nodes.length} 篇知乎摘要`
                    : isEn
                      ? `${activeData.nodes.length} Zhihu summaries · ${activeData.updatedAt}`
                      : `${activeData.nodes.length} 篇知乎摘要 · ${activeData.updatedAt}`}
                </span>
                {restoredFromCache && onReanalyzeLive && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-[#0066FF]/25 bg-[#EBF3FF]/80 px-2 py-0.5 text-[10px] font-semibold text-[#0066FF]">
                      {isEn ? "⚡ Restored from local history" : "⚡ 已恢复上次排查"}
                    </span>
                    <button
                      type="button"
                      onClick={onReanalyzeLive}
                      className="rounded-full border border-[#E4E2D8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                    >
                      {isEn ? "Re-analyze ↻" : "重新实时分析 ↻"}
                    </button>
                  </span>
                )}
                {!isLiveSearch && data.id === "kaoyan_2026" && (
                  <Link
                    href={`/xray/search?q=${encodeURIComponent(FLAGSHIP_KAOYAN_DATA.title)}&fresh=1`}
                    className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                  >
                    {isEn ? "Re-analyze live ↻" : "重新实时分析 ↻"}
                  </Link>
                )}
                <a
                  href={activeData.questionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex shrink-0 items-center rounded-full border border-[#E4E2D8] bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF] sm:hidden"
                >
                  {isEn ? "Zhihu Source ↗" : "查看知乎来源 ↗"}
                </a>
              </div>
            </div>
          </div>

          <a
            href={activeData.questionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 items-center rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF] sm:inline-flex"
          >
            {isEn ? "Zhihu Source ↗" : "查看知乎来源 ↗"}
          </a>
        </div>
      </header>

      {/* 主画布：桌面左控右图 0 滚动分屏，自由顺滑滚动 */}
      <main className="mx-auto w-full max-w-[1380px] flex-1 space-y-6 px-3.5 pb-14 pt-3 sm:space-y-10 sm:px-6 sm:pb-16 sm:pt-6">
        {/* 二维四象限对比画布 + 4 格混排条件控制面板 */}
        <ForceFieldBoard
          sliders={activeData.sliders}
          questionMode={activeData.questionMode}
          stances={activeData.stances}
          selections={selections}
          evaluation={evaluation}
          selectedNodeId={selectedNodeId}
          onChangeLevel={handleChangeLevel}
          onToggleChoice={handleToggleChoice}
          onApplyTippingPoint={handleApplyTippingPoint}
          onResetLevels={handleResetLevels}
          onSelectNode={setSelectedNodeId}
        />

        {/* 还需进一步核对的条件 */}
        <BlindSpotPRPanel
          questionUrl={activeData.questionUrl}
          blindSpots={activeData.blindSpots}
          sampleCount={activeData.nodes.length}
        />
      </main>

      {/* 最底部一行极安静的小灰字边界声明 */}
      <footer className="px-4 py-6 text-center text-xs text-[#8A867E] sm:px-6">
        {isEn
          ? "Based on public Zhihu summaries only—no AI verdicts, the decision is yours."
          : "仅基于知乎公开摘要做条件对照，不做裁决，由你决定。"}
      </footer>

      {/* 右侧节点详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        stances={activeData.stances}
        factBenchStatus={factBenchStatus}
        factBenchResult={effectiveFactBenchResult}
        factBenchError={factBenchError}
        onRetryFactBench={() => {
          void runFactBenchRequest(true);
        }}
        onClose={() => setSelectedNodeId(null)}
      />
    </AppSidebarShell>
  );
}
