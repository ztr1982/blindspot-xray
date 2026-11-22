"use client";

import React, { useEffect, useRef, useState } from "react";
import { getChoiceLevels, getRangeLevel, getSliderKind } from "./xray-engine";
import type {
  ConditionSelectionMap,
  ForceFieldEvaluation,
  SliderLevel,
  StanceTone,
  TippingPoint,
  XRaySlider,
  XRayStanceOption,
} from "./xray-types";

interface ForceFieldBoardProps {
  sliders: XRaySlider[];
  stances?: XRayStanceOption[];
  selections: ConditionSelectionMap;
  evaluation: ForceFieldEvaluation;
  selectedNodeId: string | null;
  onChangeLevel: (sliderId: string, level: SliderLevel) => void;
  onToggleChoice: (sliderId: string, level: SliderLevel) => void;
  onApplyTippingPoint: (tippingPoint: TippingPoint) => void;
  onResetLevels: () => void;
  onSelectNode: (nodeId: string) => void;
}

function getVoteDotSize(votes: number | null): { size: number; label: string; neutral: boolean } {
  if (votes === null) {
    return { size: 8, label: "知乎回答", neutral: true };
  }
  if (votes >= 10000) return { size: 12, label: `${(votes / 10000).toFixed(1)} 万赞同`, neutral: false };
  if (votes >= 4000) return { size: 10, label: `${votes.toLocaleString("zh-CN")} 赞同`, neutral: false };
  if (votes >= 1000) return { size: 8.5, label: `${votes.toLocaleString("zh-CN")} 赞同`, neutral: false };
  return { size: 7, label: `${votes.toLocaleString("zh-CN")} 赞同`, neutral: false };
}

function getStanceVisual(tone: StanceTone): {
  pillClass: string;
  barClass: string;
  dotClass: string;
  textClass: string;
} {
  if (tone === "positive") {
    return {
      pillClass: "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]",
      barClass: "bg-[#0066FF]",
      dotClass: "bg-[#0066FF]",
      textClass: "text-[#0066FF]",
    };
  }
  if (tone === "caution") {
    return {
      pillClass: "border border-amber-400/50 bg-amber-50 text-amber-800",
      barClass: "bg-amber-600",
      dotClass: "bg-amber-600",
      textClass: "text-amber-800",
    };
  }
  return {
    pillClass: "border border-slate-300/80 bg-slate-100 text-slate-700",
    barClass: "bg-slate-500",
    dotClass: "bg-slate-500",
    textClass: "text-slate-700",
  };
}

export function ForceFieldBoard({
  sliders,
  stances,
  selections,
  evaluation,
  selectedNodeId,
  onChangeLevel,
  onToggleChoice,
  onApplyTippingPoint,
  onResetLevels,
  onSelectNode,
}: ForceFieldBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 920, height: 560 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");

  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoardSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stanceById: Record<string, XRayStanceOption> = {};
  if (stances) {
    for (let i = 0; i < stances.length; i++) {
      stanceById[stances[i].id] = stances[i];
    }
  }

  const sliderIndexMap: Record<string, number> = {};
  const sliderConflictCounts: Record<string, number> = {};
  for (let i = 0; i < sliders.length; i++) {
    sliderIndexMap[sliders[i].id] = i;
    sliderConflictCounts[sliders[i].id] = 0;
  }
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    for (let j = 0; j < item.failedRequirements.length; j++) {
      const sid = item.failedRequirements[j].sliderId;
      sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
    }
  }

  const { tippingPoint, stanceSummary } = evaluation;
  const fitNodes = evaluation.evaluatedNodes.filter((n) => n.status === "fit");
  const conflictNodes = evaluation.evaluatedNodes.filter((n) => n.status === "conflict");
  const stanceFitTotal = stanceSummary.reduce((sum, item) => sum + item.fitCount, 0);

  return (
    <section aria-labelledby="xray-board-heading" className="space-y-4">
      {/* 顶部标题与简洁数量统计 */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-board-heading"
            className="text-lg font-bold tracking-tight text-[#1A1917] sm:text-xl"
          >
            调出你的真实情况，看看哪些高赞不适合你
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            点任意一条建议卡片，可以查看知乎公开摘要与条件对照
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50/75 px-3 py-1 font-semibold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            可以看 {evaluation.fitCount} 条
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/80 bg-rose-50/75 px-3 py-1 font-semibold text-rose-800">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            别照抄 {evaluation.conflictCount} 条
          </span>
          {evaluation.circuitBreakerCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/80 px-3 py-1 font-semibold text-amber-900">
              ⚠ 信息有更新 {evaluation.circuitBreakerCount} 条
            </span>
          )}
        </div>
      </div>

      {/* 绿区立场实时统计天平条（纯前端计数，蓝/琥珀/石板灰三色，绝不与红绿棋盘撞色） */}
      {stanceSummary.length > 0 && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-3.5 shadow-2xs"
        >
          {evaluation.fitCount > 0 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-semibold text-[#57534E]">
                    符合你当前情况的{" "}
                    <strong className="text-[#1A1917]">{evaluation.fitCount}</strong> 篇里：
                  </span>
                  {stanceSummary.map((item, idx) => {
                    const visual = getStanceVisual(item.tone);
                    return (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-1.5 font-bold"
                      >
                        {idx > 0 && (
                          <span aria-hidden="true" className="mr-1 font-normal text-[#CFCBC0]">
                            ·
                          </span>
                        )}
                        <span className={`h-2 w-2 rounded-full ${visual.dotClass}`} />
                        <span className={visual.textClass}>
                          {item.label} {item.fitCount} 篇
                        </span>
                      </span>
                    );
                  })}
                </div>
                <span className="text-[11px] text-[#8A867E]">仅按绿区篇数统计</span>
              </div>

              {stanceFitTotal > 0 && (
                <div
                  aria-hidden="true"
                  className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]"
                >
                  {stanceSummary.map((item) => {
                    if (item.fitCount <= 0) return null;
                    const visual = getStanceVisual(item.tone);
                    const widthPct = (item.fitCount / stanceFitTotal) * 100;
                    return (
                      <div
                        key={item.id}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full transition-[width] duration-300 ${visual.barClass} first:rounded-l-full last:rounded-r-full`}
                      />
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[#57534E]">
              当前条件下暂没有完全契合的回答，可尝试放宽下方某项条件看看。
            </p>
          )}
        </div>
      )}

      {/* 条件变化提示条 */}
      {tippingPoint ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/70 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-[#1A1917] sm:text-[13px]">
            💡 {tippingPoint.actionText}。
          </p>
          <button
            type="button"
            onClick={() => onApplyTippingPoint(tippingPoint)}
            className="shrink-0 rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0052CC]"
          >
            试着调过去 →
          </button>
        </div>
      ) : evaluation.conflictCount === 0 ? (
        <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/65 px-4 py-3 text-xs font-medium text-emerald-900">
          ✓ 按你目前的情况，这 {evaluation.fitCount} 条建议都符合条件；带{" "}
          <strong>⚠ 信息有更新</strong> 标记的回答建议点开看看最新变化。
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-3 text-xs text-[#57534E]">
          左侧这 {evaluation.conflictCount} 条建议同时卡了多项条件，需要调整两项以上才适合参考。
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="结果展示方式" className="inline-flex rounded-xl border border-[#E4E2D8] bg-white p-1">
          <button
            type="button"
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
            className={
              view === "chart"
                ? "rounded-lg bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
                : "rounded-lg px-4 py-2 text-xs font-semibold text-[#57534E]"
            }
          >
            沙盘图
          </button>
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
            className={
              view === "table"
                ? "rounded-lg bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
                : "rounded-lg px-4 py-2 text-xs font-semibold text-[#57534E]"
            }
          >
            条件对照表
          </button>
        </div>
        <p className="text-xs text-[#8A867E]">悬停或点击左侧红卡可看对应冲突条件连线</p>
      </div>

      {/* 四象限二维沙盘图，窄窗口在区域内横向滚动 */}
      <div
        role="region"
        aria-label="四象限条件对比沙盘图"
        className={
          view === "chart"
            ? "overflow-x-auto rounded-3xl border border-[#E4E2D8] bg-white shadow-sm"
            : "hidden"
        }
      >
        {/* 顶部一行极简直观坐标图例 */}
        <div className="flex min-w-[820px] items-center justify-between gap-4 border-b border-[#EFECE4] bg-[#FAFAF7]/90 px-5 py-2.5 text-xs font-semibold">
          <span className="text-rose-700">❌ 越靠左越不合条件</span>
          <span className="text-[11px] font-medium text-[#6E6A63]">
            ↑ 上：更费钱/耗时 · ↓ 下：更省事/稳妥
          </span>
          <span className="text-emerald-700">✅ 越靠右越适合你</span>
        </div>

        {/* 四象限棋盘主画布 */}
        <div
          ref={boardRef}
          className="xray-board-canvas relative h-[560px] w-full min-w-[820px] select-none overflow-hidden"
        >
          {/* 双色柔光背景 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-rose-500/[0.06] via-rose-500/[0.03] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-emerald-500/[0.07] via-emerald-500/[0.03] to-transparent"
          />

          {/* 四象限柔和低干扰水印标题 */}
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute left-4 top-3.5 select-none text-xs font-bold tracking-wide text-rose-700/45"
          >
            ❌ 别照抄 · 又费劲又不符
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 left-4 select-none text-xs font-bold tracking-wide text-rose-700/45"
          >
            ❌ 别照抄 · 省事但不合条件
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute right-4 top-3.5 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            ✅ 适合你 · 投入高但值得
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 right-4 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            ✅ 适合你 · 省事优先看
          </div>

          {/* SVG 中央十字分界线 + 仅悬停/选中红卡时显现的断裂虚线 */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${boardSize.width} ${boardSize.height}`}
          >
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`v-${ratio}`}
                x1={boardSize.width * ratio}
                y1={0}
                x2={boardSize.width * ratio}
                y2={boardSize.height}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`h-${ratio}`}
                x1={0}
                y1={boardSize.height * ratio}
                x2={boardSize.width}
                y2={boardSize.height * ratio}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}

            {/* 水平投入分界线 */}
            <line
              x1={0}
              y1={boardSize.height * 0.5}
              x2={boardSize.width}
              y2={boardSize.height * 0.5}
              stroke="rgba(100,116,139,0.34)"
              strokeDasharray="6 6"
              strokeWidth="1.25"
            />

            {/* 垂直红绿分界线 */}
            <line
              x1={boardSize.width * 0.5}
              y1={0}
              x2={boardSize.width * 0.5}
              y2={boardSize.height}
              stroke="rgba(100,116,139,0.48)"
              strokeDasharray="6 6"
              strokeWidth="1.5"
            />

            {/* 仅在鼠标悬停或点击选中某张红卡时显示红色断裂虚线 */}
            {evaluation.evaluatedNodes.map((item) => {
              if (item.status !== "conflict" || !item.primaryConflictSliderId) return null;
              const isActive =
                hoveredNodeId === item.node.id || selectedNodeId === item.node.id;
              if (!isActive) return null;

              const sx = (item.x / 100) * boardSize.width;
              const sy = (item.y / 100) * boardSize.height;
              const sliderIdx = sliderIndexMap[item.primaryConflictSliderId] ?? 0;
              const tx = ((sliderIdx + 0.5) / Math.max(sliders.length, 1)) * boardSize.width;
              const ty = boardSize.height - 6;

              return (
                <g key={`fracture-${item.node.id}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={tx}
                    y2={ty}
                    stroke="#E11D48"
                    strokeOpacity={0.72}
                    strokeWidth={1.8}
                    strokeDasharray="5 5"
                  />
                  <circle cx={tx} cy={ty - 1} r={4} fill="#E11D48" fillOpacity={0.9} />
                </g>
              );
            })}
          </svg>

          {/* 定宽防重叠可交互回答胶囊 */}
          {evaluation.evaluatedNodes.map((item) => {
            const isFit = item.status === "fit";
            const dot = getVoteDotSize(item.node.voteupCount);
            const isSelected = selectedNodeId === item.node.id;
            const pxX = (item.x / 100) * boardSize.width;
            const pxY = (item.y / 100) * boardSize.height;
            const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
            const stanceVisual = stance ? getStanceVisual(stance.tone) : null;

            return (
              <button
                key={item.node.id}
                type="button"
                onClick={() => onSelectNode(item.node.id)}
                onMouseEnter={() => setHoveredNodeId(item.node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{
                  transform: `translate3d(${pxX}px, ${pxY}px, 0) translate(-50%, -50%)`,
                }}
                className={`xray-node-capsule group absolute left-0 top-0 w-[202px] rounded-2xl border px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50 ${
                  isFit
                    ? "z-20 border-emerald-400/75 bg-white/95 shadow-sm hover:z-30 hover:border-emerald-500 hover:shadow-md"
                    : "z-10 border-rose-300/80 bg-[#FBF6F6]/90 opacity-85 shadow-xs hover:z-30 hover:border-rose-500 hover:opacity-100 hover:shadow-md"
                } ${isSelected ? "z-30 ring-2 ring-[#0066FF]" : ""}`}
              >
                {item.node.circuitBreaker && (
                  <span className="xray-breaker-pulse absolute -right-2 -top-2.5 inline-flex items-center gap-0.5 rounded-full border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 shadow-xs">
                    ⚠ 信息有更新
                  </span>
                )}

                {stance && stanceVisual && (
                  <div className="mb-1 flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                    >
                      {stance.label}
                    </span>
                  </div>
                )}

                <div className="flex items-start gap-2">
                  <span
                    title={dot.label}
                    className={`mt-1 inline-block shrink-0 rounded-full ${
                      dot.neutral
                        ? "border-2 border-[#8A867E] bg-transparent"
                        : isFit
                          ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]"
                          : "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.14)]"
                    }`}
                    style={{ width: dot.size, height: dot.size }}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`line-clamp-2 text-xs font-bold leading-snug ${
                        isFit ? "text-[#1A1917]" : "text-[#4A3B3D]"
                      }`}
                    >
                      {item.node.shortClaim}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {isFit ? (
                        <span className="font-medium text-emerald-700">
                          ✓ 符合 {item.passedRequirements.length} 项条件
                        </span>
                      ) : (
                        <span className="rounded bg-rose-600/12 px-1.5 py-0.5 font-bold text-rose-700">
                          不满足：{item.primaryConflictShortLabel}
                          {item.failedRequirements.length > 1
                            ? ` 等${item.failedRequirements.length}项`
                            : ""}
                        </span>
                      )}
                      <span className="truncate text-[#8A867E]">
                        {item.node.authorName ? item.node.authorName : "知乎回答"}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 条件对照表视图 */}
      {view === "table" && (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E2D8] bg-white">
          <table aria-label="方案条件对照表" className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#FAFAF7] text-xs text-[#57534E]">
              <tr>
                <th scope="col" className="px-4 py-3">摘要中的做法 / 观点</th>
                <th scope="col" className="px-4 py-3">当前条件</th>
                <th scope="col" className="px-4 py-3">适用条件对照</th>
                <th scope="col" className="px-4 py-3">摘要依据</th>
              </tr>
            </thead>
            <tbody>
              {[...fitNodes, ...conflictNodes].map((item) => {
                const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
                const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                return (
                  <tr key={item.node.id} className="border-t border-[#EFECE4] align-top">
                    <td className="max-w-xs px-4 py-4">
                      {stance && stanceVisual && (
                        <span
                          className={`mb-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${stanceVisual.pillClass}`}
                        >
                          {stance.label}
                        </span>
                      )}
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectNode(item.node.id)}
                          className="text-left font-semibold leading-6 text-[#1A1917] hover:text-[#0066FF]"
                        >
                          {item.node.shortClaim}
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-[#8A867E]">
                        {item.node.authorName ?? "知乎回答"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <span
                        className={
                          item.status === "fit"
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-rose-700"
                        }
                      >
                        {item.status === "fit" ? "条件符合" : "条件待调整"}
                      </span>
                    </td>
                    <td className="min-w-[240px] px-4 py-4">
                      <ul className="space-y-2 text-xs leading-5">
                        {item.requirements.map((req) => (
                          <li
                            key={req.sliderId}
                            className={req.passed ? "text-emerald-800" : "text-rose-700"}
                          >
                            {req.sliderLabel}：{req.requirementText}
                            {req.passed ? "（满足）" : "（暂不满足）"}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <button
                        type="button"
                        onClick={() => onSelectNode(item.node.id)}
                        className="text-xs font-semibold text-[#0066FF] underline-offset-4 hover:underline"
                      >
                        查看摘要依据
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 底部 4 格混排控制面板（程度滑块 + 多选分类胶囊） */}
      <div className="rounded-3xl border border-[#E4E2D8] bg-white p-4 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1A1917]">调出你的真实情况</h3>
            <p className="mt-0.5 text-xs text-[#6E6A63]">
              拖动滑块或勾选你的具体诉求，上面的回答会马上重新分类
            </p>
          </div>
          <button
            type="button"
            onClick={onResetLevels}
            className="xray-ctrl-option rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-3 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            恢复默认 ↺
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {sliders.map((slider) => {
            const kind = getSliderKind(slider);
            const blockedCount = sliderConflictCounts[slider.id] ?? 0;
            const isTippingSlider = tippingPoint?.sliderId === slider.id;

            if (kind === "choice") {
              const selectedChoices = getChoiceLevels(slider, selections);
              const selectedSummary =
                selectedChoices.length > 0
                  ? selectedChoices.map((idx) => slider.levels[idx]).join("、")
                  : "不限";

              return (
                <div
                  key={slider.id}
                  className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3.5 transition-colors ${
                    isTippingSlider
                      ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                      : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1A1917]">
                        {slider.label}
                      </span>
                      {blockedCount > 0 ? (
                        <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          挡掉 {blockedCount} 条
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          都满足
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-[#0066FF]">
                        {selectedSummary}
                      </span>
                      <span className="shrink-0 text-[10px] text-[#8A867E]">
                        可多选 · 不选为不限
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {slider.levels.map((choiceLabel, idx) => {
                      const level = idx as SliderLevel;
                      const active = selectedChoices.indexOf(level) !== -1;
                      return (
                        <button
                          key={choiceLabel}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onToggleChoice(slider.id, level)}
                          className={`rounded-xl border px-2 py-2 text-center text-[11px] font-semibold leading-tight transition-colors ${
                            active
                              ? "border-[#0066FF] bg-[#0066FF] text-white shadow-2xs"
                              : "xray-ctrl-option border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF]"
                          }`}
                        >
                          {choiceLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const currentLevel = getRangeLevel(slider, selections);

            return (
              <div
                key={slider.id}
                className={`xray-ctrl-card rounded-2xl border p-3.5 transition-colors ${
                  isTippingSlider
                    ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                    : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`slider-${slider.id}`}
                    className="text-xs font-bold text-[#1A1917]"
                  >
                    {slider.label}
                  </label>
                  {blockedCount > 0 ? (
                    <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      挡掉 {blockedCount} 条
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      都满足
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0066FF]">
                    {slider.levels[currentLevel]}
                  </span>
                </div>

                <input
                  id={`slider-${slider.id}`}
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={currentLevel}
                  onChange={(e) =>
                    onChangeLevel(slider.id, Number(e.target.value) as SliderLevel)
                  }
                  className="xray-range-input mt-2.5 w-full cursor-pointer accent-[#0066FF]"
                />

                <div className="mt-2 grid grid-cols-4 gap-1">
                  {slider.levels.map((tickLabel, idx) => {
                    const level = idx as SliderLevel;
                    const active = currentLevel === level;
                    return (
                      <button
                        key={tickLabel}
                        type="button"
                        onClick={() => onChangeLevel(slider.id, level)}
                        className={`rounded-lg px-1 py-1 text-center text-[10px] leading-tight transition-colors ${
                          active
                            ? "bg-[#0066FF] font-bold text-white shadow-2xs"
                            : "xray-ctrl-option bg-white/80 text-[#6E6A63] hover:bg-[#EBF3FF] hover:text-[#0066FF]"
                        }`}
                      >
                        {tickLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
