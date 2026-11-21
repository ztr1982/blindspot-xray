"use client";

import React, { useEffect, useRef, useState } from "react";
import type {
  EvaluatedNode,
  ForceFieldEvaluation,
  SliderLevel,
  SliderLevelMap,
  XRaySlider,
} from "./xray-types";

interface ForceFieldBoardProps {
  sliders: XRaySlider[];
  levels: SliderLevelMap;
  evaluation: ForceFieldEvaluation;
  focusNodeId: string | null;
  selectedNodeId: string | null;
  onChangeLevel: (sliderId: string, level: SliderLevel) => void;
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

export function ForceFieldBoard({
  sliders,
  levels,
  evaluation,
  focusNodeId,
  selectedNodeId,
  onChangeLevel,
  onResetLevels,
  onSelectNode,
}: ForceFieldBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 920, height: 480 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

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

  const { tippingPoint } = evaluation;
  const fitNodes = evaluation.evaluatedNodes.filter((n) => n.status === "fit");
  const conflictNodes = evaluation.evaluatedNodes.filter((n) => n.status === "conflict");

  function renderMobileNodeCard(item: EvaluatedNode) {
    const isFit = item.status === "fit";
    const dot = getVoteDotSize(item.node.voteupCount);
    const isFocused = focusNodeId === item.node.id;

    return (
      <button
        key={item.node.id}
        type="button"
        onClick={() => onSelectNode(item.node.id)}
        className={`w-full rounded-2xl border p-3.5 text-left transition-all ${
          isFit
            ? "border-emerald-300/80 bg-white shadow-xs hover:border-emerald-500"
            : "border-rose-300/70 bg-rose-50/45 opacity-90 hover:opacity-100"
        } ${isFocused ? "ring-2 ring-rose-500/70" : ""}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              title={dot.label}
              className={`inline-block shrink-0 rounded-full ${
                dot.neutral
                  ? "border-2 border-[#8A867E] bg-transparent"
                  : isFit
                    ? "bg-emerald-500"
                    : "bg-rose-500"
              }`}
              style={{ width: dot.size, height: dot.size }}
            />
            <span className="text-sm font-bold text-[#1A1917]">{item.node.shortClaim}</span>
          </div>
          {item.node.circuitBreaker && (
            <span className="xray-breaker-pulse shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              ⚠ 信息有更新
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6A63]">
          <span>
            {item.node.authorName ?? "知乎回答"}
            {item.node.voteupCount !== null ? ` · ${dot.label}` : ""}
          </span>
          <span>点击看详情</span>
        </div>

        {!isFit && item.failedRequirements.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.failedRequirements.map((req) => (
              <span
                key={req.sliderId}
                className="rounded-md bg-rose-600/12 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
              >
                不满足：{req.sliderShortLabel}（需要「{req.requiredLabel}」）
              </span>
            ))}
          </div>
        )}
      </button>
    );
  }

  return (
    <section aria-labelledby="xray-board-heading" className="space-y-4">
      {/* 顶部标题与简洁数量统计 */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-board-heading"
            className="text-lg font-bold tracking-tight text-[#1A1917] sm:text-xl"
          >
            拖动下方滑块调出你的真实情况，看看哪些高赞不适合你
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            点任意一条建议卡片，可以查看知乎回答摘要与条件对照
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

      {/* 条件变化提示条 */}
      {tippingPoint ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/70 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-[#1A1917] sm:text-[13px]">
            💡 如果把<strong>「{tippingPoint.sliderLabel}」</strong>调到
            <strong className="text-[#0066FF]">「{tippingPoint.toLevelLabel}」</strong>，会多出{" "}
            <strong className="text-emerald-700">{tippingPoint.unlockedCount} 条</strong>
            适合你的建议。
          </p>
          <button
            type="button"
            onClick={() => onChangeLevel(tippingPoint.sliderId, tippingPoint.toLevel)}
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
          左侧这 {evaluation.conflictCount} 条建议同时卡了多项条件，需要放宽两项以上才适合参考。
        </div>
      )}

      {/* 桌面 / 平板端：二维对比画布（HTML 绝对定位胶囊 + SVG 底图/连线） */}
      <div className="hidden overflow-hidden rounded-3xl border border-[#E4E2D8] bg-white shadow-sm md:block">
        {/* 顶部左右分区说明栏 */}
        <div className="flex items-center justify-between border-b border-[#EFECE4] bg-[#FAFAF7]/90 px-5 py-2.5 text-xs font-semibold">
          <span className="text-rose-700">❌ 条件不符 · 别照抄</span>
          <span className="text-emerald-700">✅ 符合情况 · 可以看</span>
        </div>

        {/* 棋盘主画布 */}
        <div
          ref={boardRef}
          className="xray-board-canvas relative h-[480px] w-full select-none overflow-hidden"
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

          {/* SVG 底图网格、中轴线与不符条件虚线 */}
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
                stroke="rgba(148,163,184,0.18)"
                strokeDasharray="3 5"
                strokeWidth="1"
              />
            ))}
            {[0.25, 0.5, 0.75].map((ratio) => (
              <line
                key={`h-${ratio}`}
                x1={0}
                y1={boardSize.height * ratio}
                x2={boardSize.width}
                y2={boardSize.height * ratio}
                stroke={ratio === 0.5 ? "rgba(148,163,184,0.34)" : "rgba(148,163,184,0.16)"}
                strokeDasharray={ratio === 0.5 ? "5 5" : "3 5"}
                strokeWidth="1"
              />
            ))}

            {/* 中心分界线 */}
            <line
              x1={boardSize.width * 0.5}
              y1={0}
              x2={boardSize.width * 0.5}
              y2={boardSize.height}
              stroke="rgba(100,116,139,0.45)"
              strokeDasharray="6 6"
              strokeWidth="1.5"
            />

            {/* 条件不符卡片指向对应滑块的红色虚线 */}
            {evaluation.evaluatedNodes.map((item) => {
              if (item.status !== "conflict" || !item.primaryConflictSliderId) return null;
              const sx = (item.x / 100) * boardSize.width;
              const sy = (item.y / 100) * boardSize.height;
              const sliderIdx = sliderIndexMap[item.primaryConflictSliderId] ?? 0;
              const tx = ((sliderIdx + 0.5) / Math.max(sliders.length, 1)) * boardSize.width;
              const ty = boardSize.height - 4;
              const isHighlighted =
                hoveredNodeId === item.node.id ||
                selectedNodeId === item.node.id ||
                focusNodeId === item.node.id;

              return (
                <g key={`fracture-${item.node.id}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={tx}
                    y2={ty}
                    stroke="#E11D48"
                    strokeOpacity={isHighlighted ? 0.65 : 0.24}
                    strokeWidth={isHighlighted ? 1.8 : 1.15}
                    strokeDasharray="5 5"
                  />
                  <circle
                    cx={tx}
                    cy={ty - 2}
                    r={isHighlighted ? 4 : 2.5}
                    fill="#E11D48"
                    fillOpacity={isHighlighted ? 0.85 : 0.4}
                  />
                </g>
              );
            })}
          </svg>

          {/* 纵轴直白标尺 */}
          <div className="pointer-events-none absolute left-3 top-2.5 rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#6E6A63] backdrop-blur-xs">
            更花钱/耗时 ↑
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-3 rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#6E6A63] backdrop-blur-xs">
            更省事/稳妥 ↓
          </div>

          {/* 8 个可交互回答胶囊 */}
          {evaluation.evaluatedNodes.map((item) => {
            const isFit = item.status === "fit";
            const dot = getVoteDotSize(item.node.voteupCount);
            const isSelected = selectedNodeId === item.node.id;
            const isFocused = focusNodeId === item.node.id;
            const pxX = (item.x / 100) * boardSize.width;
            const pxY = (item.y / 100) * boardSize.height;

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
                className={`xray-node-capsule group absolute left-0 top-0 max-w-[216px] rounded-2xl border px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50 ${
                  isFit
                    ? "z-20 border-emerald-400/75 bg-white/95 shadow-sm hover:z-30 hover:border-emerald-500 hover:shadow-md"
                    : "z-10 border-rose-300/80 bg-[#FBF6F6]/90 opacity-80 shadow-xs hover:z-30 hover:border-rose-500 hover:opacity-100 hover:shadow-md"
                } ${isSelected ? "z-30 ring-2 ring-[#0066FF]" : ""} ${
                  isFocused && !isSelected ? "z-25 ring-2 ring-rose-500/70" : ""
                }`}
              >
                {item.node.circuitBreaker && (
                  <span className="xray-breaker-pulse absolute -right-2 -top-2.5 inline-flex items-center gap-0.5 rounded-full border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 shadow-xs">
                    ⚠ 信息有更新
                  </span>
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
                      className={`text-xs font-bold leading-snug ${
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
                      <span className="text-[#8A867E]">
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

      {/* 移动端自适应双区视图（< md） */}
      <div className="space-y-4 md:hidden">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
            <span>✅ 符合情况 · 可以看（{fitNodes.length} 条）</span>
            <span className="font-normal text-[#8A867E]">点卡片看详情</span>
          </div>
          {fitNodes.length > 0 ? (
            <div className="space-y-2">{fitNodes.map(renderMobileNodeCard)}</div>
          ) : (
            <p className="rounded-xl border border-dashed border-emerald-300 px-3 py-3 text-center text-xs text-[#6E6A63]">
              当前条件下暂时没有完全符合的建议，可以试试调一下下面的滑块
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-rose-800">
            <span>❌ 条件不符 · 别照抄（{conflictNodes.length} 条）</span>
          </div>
          {conflictNodes.length > 0 ? (
            <div className="space-y-2">{conflictNodes.map(renderMobileNodeCard)}</div>
          ) : (
            <p className="rounded-xl border border-dashed border-rose-200 px-3 py-3 text-center text-xs text-[#6E6A63]">
              当前没有条件不符的建议
            </p>
          )}
        </div>
      </div>

      {/* 4 条人话滑块控制面板 */}
      <div className="rounded-3xl border border-[#E4E2D8] bg-white p-4 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1A1917]">调出你的真实情况</h3>
            <p className="mt-0.5 text-xs text-[#6E6A63]">
              拖动滑块或直接点下面的选项，上面的回答会马上重新分类
            </p>
          </div>
          <button
            type="button"
            onClick={onResetLevels}
            className="rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-3 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            恢复默认 ↺
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {sliders.map((slider) => {
            const currentLevel: SliderLevel = levels[slider.id] ?? slider.defaultLevel;
            const blockedCount = sliderConflictCounts[slider.id] ?? 0;
            const isTippingSlider = tippingPoint?.sliderId === slider.id;

            return (
              <div
                key={slider.id}
                className={`rounded-2xl border p-3.5 transition-colors ${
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
                            : "bg-white/80 text-[#6E6A63] hover:bg-[#EBF3FF] hover:text-[#0066FF]"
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
