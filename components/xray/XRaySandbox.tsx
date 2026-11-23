"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "./AppSidebarShell";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import {
  buildConditionSummary,
  findArchiveByTarget,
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
  getLocalizedFlagshipData,
} from "./xray-flagship-mock";
import type {
  ConditionSelectionMap,
  SliderLevel,
  TippingPoint,
  XRaySandboxData,
} from "./xray-types";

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
  const hasWrittenInitialRef = useRef(false);
  const slidersRef = useRef(activeData.sliders);
  slidersRef.current = activeData.sliders;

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

  const evaluation = useMemo(
    () =>
      evaluateForceField(
        activeData.sliders,
        activeData.nodes,
        selections,
        activeData.stances,
        locale,
      ),
    [activeData.sliders, activeData.nodes, selections, activeData.stances, locale],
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

    const topStance = evaluation.stanceSummary.find((s) => s.fitCount > 0);
    const topStanceLabel = topStance
      ? isEn
        ? `${topStance.label} (${topStance.fitCount})`
        : `${topStance.label} ${topStance.fitCount} 篇`
      : undefined;

    const commitArchive = () => {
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
      {/* 紧凑毛玻璃吸顶栏（移动端避开 AppSidebarShell 顶部 52px 栏） */}
      <header className="xray-sticky-header sticky top-[52px] z-20 border-b border-[#E8E6DF] bg-[#FAFAF7]/92 backdrop-blur-md lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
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
                      ? `Live search · ${activeData.nodes.length} independent Zhihu sources · Condition breakdown`
                      : `实时检索 · ${activeData.nodes.length} 个独立知乎来源 · 摘要条件对照`
                    : activeData.sampleLabel}{" "}
                  · {isEn ? "Updated" : "更新于"} {activeData.updatedAt}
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
              </div>
            </div>
          </div>

          <a
            href={activeData.questionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            {isEn ? "Zhihu Source ↗" : "查看知乎来源 ↗"}
          </a>
        </div>
      </header>

      {/* 主画布：0 阻断直达沙盘，自由顺滑滚动 */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 pb-16 pt-5 sm:px-6 sm:pt-6">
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
          ? "Conditions are extracted strictly from public Zhihu summaries. Missing details don't mean an answer omitted them; fit indicates condition alignment, not factual truth or advice."
          : "基于知乎公开摘要提取适用条件；缺少片段不代表原回答未讨论，图中契合度不代表事实正确，也不替你做决定。"}
      </footer>

      {/* 右侧节点详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        stances={activeData.stances}
        onClose={() => setSelectedNodeId(null)}
      />
    </AppSidebarShell>
  );
}
