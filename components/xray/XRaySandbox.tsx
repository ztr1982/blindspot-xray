"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AppSidebarShell } from "./AppSidebarShell";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import {
  buildDefaultSelections,
  evaluateForceField,
  getChoiceLevels,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  SliderLevel,
  TippingPoint,
  XRaySandboxData,
} from "./xray-types";

interface XRaySandboxProps {
  data: XRaySandboxData;
}

export function XRaySandbox({ data }: XRaySandboxProps) {
  const [selections, setSelections] = useState<ConditionSelectionMap>(() =>
    buildDefaultSelections(data.sliders),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const evaluation = useMemo(
    () => evaluateForceField(data.sliders, data.nodes, selections, data.stances),
    [data.sliders, data.nodes, selections, data.stances],
  );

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
    const slider = data.sliders.find((s) => s.id === sliderId);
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
    setSelections(buildDefaultSelections(data.sliders));
  }

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      {/* 紧凑毛玻璃吸顶栏（移动端避开 AppSidebarShell 顶部 52px 栏） */}
      <header className="xray-sticky-header sticky top-[52px] z-20 border-b border-[#E8E6DF] bg-[#FAFAF7]/92 backdrop-blur-md lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              <span>← 返回首页</span>
            </Link>

            <div className="min-w-0 flex-1">
              <h1 className="line-clamp-2 text-sm font-extrabold leading-snug tracking-tight text-[#1A1917] sm:line-clamp-1 sm:text-base">
                {data.title}
              </h1>
              <p className="mt-0.5 truncate text-[11px] text-[#8A867E]">
                {data.sampleLabel} · 更新于 {data.updatedAt}
              </p>
            </div>
          </div>

          <a
            href={data.questionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center rounded-full border border-[#E4E2D8] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            查看知乎来源 ↗
          </a>
        </div>
      </header>

      {/* 主画布：0 阻断直达沙盘，自由顺滑滚动 */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 pb-16 pt-5 sm:px-6 sm:pt-6">
        {/* 二维四象限对比画布 + 4 格混排条件控制面板 */}
        <ForceFieldBoard
          sliders={data.sliders}
          stances={data.stances}
          selections={selections}
          evaluation={evaluation}
          selectedNodeId={selectedNodeId}
          onChangeLevel={handleChangeLevel}
          onToggleChoice={handleToggleChoice}
          onApplyTippingPoint={handleApplyTippingPoint}
          onResetLevels={handleResetLevels}
          onSelectNode={setSelectedNodeId}
        />

        {/* 高赞都没提到的事 */}
        <BlindSpotPRPanel
          questionUrl={data.questionUrl}
          blindSpots={data.blindSpots}
          sampleCount={data.nodes.length}
        />
      </main>

      {/* 最底部一行极安静的小灰字边界声明 */}
      <footer className="px-4 py-6 text-center text-xs text-[#8A867E] sm:px-6">
        基于知乎公开摘要提取适用条件；缺少片段不代表原回答未讨论，图中契合度不代表事实正确，也不替你做决定。
      </footer>

      {/* 右侧节点详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        stances={data.stances}
        onClose={() => setSelectedNodeId(null)}
      />
    </AppSidebarShell>
  );
}
