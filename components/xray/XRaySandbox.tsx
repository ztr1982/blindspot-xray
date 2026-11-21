"use client";

import React, { useMemo, useState } from "react";
import { AppSidebarShell } from "./AppSidebarShell";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import {
  buildDefaultSelections,
  evaluateForceField,
  getChoiceLevels,
  getSliderKind,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  SliderLevel,
  TippingPoint,
  XRaySandboxData,
} from "./xray-types";
import { XRayHookOverlay } from "./XRayHookOverlay";

interface XRaySandboxProps {
  data: XRaySandboxData;
}

export function XRaySandbox({ data }: XRaySandboxProps) {
  const [showHook, setShowHook] = useState(data.xrayHooks.length > 0);
  const [selections, setSelections] = useState<ConditionSelectionMap>(() =>
    buildDefaultSelections(data.sliders),
  );
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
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
    setFocusNodeId(null);
  }

  function handleEnterWithConditions(overrides: ConditionSelectionMap, nodeId: string) {
    setSelections((prev) => {
      const next: ConditionSelectionMap = { ...prev };
      const sliderKeys = Object.keys(overrides);
      for (let i = 0; i < sliderKeys.length; i++) {
        const sid = sliderKeys[i];
        const rawVal = overrides[sid];
        const slider = data.sliders.find((s) => s.id === sid);
        if (!slider) continue;
        if (getSliderKind(slider) === "choice") {
          next[sid] = Array.isArray(rawVal) ? rawVal : [rawVal];
        } else {
          next[sid] = Array.isArray(rawVal) ? rawVal[0] ?? slider.defaultLevel : rawVal;
        }
      }
      return next;
    });
    setFocusNodeId(nodeId);
    setShowHook(false);
  }

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      {/* 主画布：自由顺滑滚动（绝无滚轮劫持），左栏默认 60px 图标轨把空间留给画布 */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {/* 问题信息头 */}
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E8E6DF] bg-white/90 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8A867E]">
              <span>{data.sampleLabel}</span>
              <span>·</span>
              <span>更新于 {data.updatedAt}</span>
            </div>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight text-[#1A1917] sm:text-2xl">
              {data.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data.xrayHooks.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHook(true)}
                className="inline-flex items-center rounded-full border border-[#0066FF]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#EBF3FF]/70"
              >
                重测盲选
              </button>
            )}
            <a
              href={data.questionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              查看知乎来源 ↗
            </a>
          </div>
        </section>

        {/* 二维对比画布 + 4 格混排条件控制面板 */}
        <ForceFieldBoard
          sliders={data.sliders}
          stances={data.stances}
          selections={selections}
          evaluation={evaluation}
          focusNodeId={focusNodeId}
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

      {/* 盲选浮层 */}
      {showHook && (
        <XRayHookOverlay
          title={data.title}
          hooks={data.xrayHooks}
          sliders={data.sliders}
          onSkip={() => setShowHook(false)}
          onEnterWithConditions={handleEnterWithConditions}
        />
      )}

      {/* 右侧节点详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        stances={data.stances}
        onClose={() => setSelectedNodeId(null)}
      />
    </AppSidebarShell>
  );
}
