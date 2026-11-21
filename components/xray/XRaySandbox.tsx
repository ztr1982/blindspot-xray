"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BlindSpotPRPanel } from "./BlindSpotPRPanel";
import { ForceFieldBoard } from "./ForceFieldBoard";
import { NodeDetailDrawer } from "./NodeDetailDrawer";
import { buildDefaultLevels, evaluateForceField } from "./xray-engine";
import type { SliderLevel, SliderLevelMap, XRaySandboxData } from "./xray-types";
import { XRayHookOverlay } from "./XRayHookOverlay";
import { XRayLogo } from "./XRayLogo";

interface XRaySandboxProps {
  data: XRaySandboxData;
}

export function XRaySandbox({ data }: XRaySandboxProps) {
  const [showHook, setShowHook] = useState(true);
  const [levels, setLevels] = useState<SliderLevelMap>(() =>
    buildDefaultLevels(data.sliders),
  );
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const evaluation = useMemo(
    () => evaluateForceField(data.sliders, data.nodes, levels),
    [data.sliders, data.nodes, levels],
  );

  const selectedEvaluatedNode = useMemo(
    () =>
      selectedNodeId
        ? evaluation.evaluatedNodes.find((item) => item.node.id === selectedNodeId) ?? null
        : null,
    [evaluation.evaluatedNodes, selectedNodeId],
  );

  function handleChangeLevel(sliderId: string, level: SliderLevel) {
    setLevels((prev) => ({ ...prev, [sliderId]: level }));
  }

  function handleResetLevels() {
    setLevels(buildDefaultLevels(data.sliders));
    setFocusNodeId(null);
  }

  function handleEnterWithConditions(overrides: SliderLevelMap, nodeId: string) {
    setLevels((prev) => ({ ...prev, ...overrides }));
    setFocusNodeId(nodeId);
    setShowHook(false);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 顶部清爽单行导航栏 */}
      <header className="sticky top-0 z-30 border-b border-[#E8E6DF] bg-[#FAFAF7]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center rounded-full border border-[#E4E2D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              ← 首页
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <XRayLogo size="sm" />
              <span className="text-sm font-extrabold tracking-tight text-[#1A1917]">
                破盲 X-Ray
              </span>
              <span className="text-xs text-[#8A867E]">·</span>
              <span className="truncate text-xs font-medium text-[#57534E]">
                {data.title}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHook(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[#0066FF]/30 bg-white px-3 py-1 text-xs font-semibold text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#EBF3FF]/70"
            >
              <span>重玩 X 光盲选</span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* 主画布：自由顺滑滚动串联第 2 幕与第 3 幕（绝无滚轮劫持） */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 pb-20 pt-6 sm:px-6 sm:pt-8">
        {/* 问题信息头 */}
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E8E6DF] bg-white/90 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-[#0066FF]/10 px-2.5 py-0.5 font-bold text-[#0066FF]">
                {data.sampleLabel}
              </span>
              <span className="text-[#8A867E]">更新于 {data.updatedAt}</span>
            </div>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#1A1917] sm:text-2xl">
              {data.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={data.questionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              查看知乎原问题 ↗
            </a>
          </div>
        </section>

        {/* 第 2 幕：二维排雷力场棋盘 + 0ms 分档人话滑块 */}
        <ForceFieldBoard
          sliders={data.sliders}
          levels={levels}
          evaluation={evaluation}
          focusNodeId={focusNodeId}
          selectedNodeId={selectedNodeId}
          onChangeLevel={handleChangeLevel}
          onResetLevels={handleResetLevels}
          onSelectNode={setSelectedNodeId}
        />

        {/* 第 3 幕：AI 禁言协议 & 社区盲区 PR 工单 */}
        <BlindSpotPRPanel
          questionUrl={data.questionUrl}
          blindSpots={data.blindSpots}
        />
      </main>

      {/* 底部合规溯源声明 */}
      <footer className="border-t border-[#E8E6DF] bg-[#FAFAF7] py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#8A867E] sm:flex-row sm:px-6">
          <span>破盲 X-Ray · 经验排雷沙盘 · 知乎黑客松 S3 赛道一作品</span>
          <span>遵循 AI 禁言协议 · 仅展示 [知乎摘要] 与原回答溯源链接 · 不做是非裁决</span>
        </div>
      </footer>

      {/* 第 1 幕：高赞盲抄 X 光反转钩子浮层 */}
      {showHook && (
        <XRayHookOverlay
          title={data.title}
          hooks={data.xrayHooks}
          onSkip={() => setShowHook(false)}
          onEnterWithConditions={handleEnterWithConditions}
        />
      )}

      {/* 右侧节点详情抽屉 */}
      <NodeDetailDrawer
        evaluatedNode={selectedEvaluatedNode}
        onClose={() => setSelectedNodeId(null)}
      />
    </div>
  );
}
