"use client";

import { CSSProperties, useEffect, useRef, useState } from "react";
import {
  CustomSituationEntry,
  DIMENSIONS_8,
  DimensionId,
  DimensionMeta,
  getDimensionMeta,
  PrismCard,
  QuestionType,
} from "@/components/prism-constants";

interface ConditionRadarChartProps {
  cards: PrismCard[];
  blindSpots: DimensionId[];
  selectedDimensions?: DimensionId[];
  selectedConditions?: Partial<Record<DimensionId, string>>;
  customSituations?: Partial<Record<DimensionId, CustomSituationEntry>>;
  activeDimensions?: DimensionMeta[];
  dimensionNames?: Partial<Record<DimensionId, string>>;
  questionType?: QuestionType;
  questionTitle: string;
}

const CX = 170;
const CY = 152;
const INNER_R = 27;
const MAX_R = 90;
const RING_RATIOS = [0.33, 0.66, 1] as const;

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function ConditionRadarChart({
  cards,
  blindSpots,
  selectedDimensions = [],
  selectedConditions = {},
  customSituations = {},
  activeDimensions = DIMENSIONS_8,
  dimensionNames,
  questionType = "decision",
  questionTitle,
}: ConditionRadarChartProps) {
  const isInquiry = questionType === "inquiry";
  const sectionRef = useRef<HTMLElement | null>(null);
  const [entered, setEntered] = useState(false);
  const [hoveredDim, setHoveredDim] = useState<DimensionId | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dims = activeDimensions.length > 0 ? activeDimensions : DIMENSIONS_8;
  const dimCount = dims.length;
  const isReducedToSix = dimCount < DIMENSIONS_8.length;

  const blindSet = new Set(blindSpots);
  const selectedSet = new Set<DimensionId>([
    ...selectedDimensions,
    ...(Object.keys(selectedConditions) as DimensionId[]),
    ...(Object.keys(customSituations) as DimensionId[]),
  ]);

  const totalCards = Math.max(1, cards.length);

  const stats = dims.map((dim, idx) => {
    const selectedVal = selectedConditions[dim.id];
    const customEntry = customSituations[dim.id];
    let count = 0;
    let matchedCount = 0;
    let conflictCount = 0;

    for (const card of cards) {
      const dimTags = card.tags.filter((t) => t.dimension === dim.id);
      if (dimTags.length > 0) {
        count += 1;
      }

      if (customEntry) {
        const j = customEntry.cardJudgments[card.id];
        if (j?.relation === "conflicted") conflictCount += 1;
        else if (j?.relation === "matched") matchedCount += 1;
      } else if (selectedVal && dimTags.length > 0) {
        const hasConflict = dimTags.some((t) => t.value !== selectedVal);
        const hasMatch = dimTags.some((t) => t.value === selectedVal);
        if (hasConflict) {
          conflictCount += 1;
        } else if (hasMatch) {
          matchedCount += 1;
        }
      }
    }

    const isBlind = blindSet.has(dim.id) || count === 0;
    const isSelected = selectedSet.has(dim.id);

    return {
      ...dim,
      idx,
      count,
      matchedCount,
      conflictCount,
      isBlind,
      isSelected,
    };
  });

  const maxCount = Math.max(3, ...stats.map((item) => item.count));
  const coveredDimCount = stats.filter((item) => !item.isBlind).length;
  const activeStat = hoveredDim
    ? stats.find((s) => s.id === hoveredDim) ?? null
    : null;

  const blindSpotNames = blindSpots
    .map((dimId) => getDimensionMeta(dimId, dimensionNames)?.name)
    .filter(Boolean)
    .join("、");

  const askZhihuUrl = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(
    `${questionTitle} ${blindSpotNames}`
  )}`;

  const selectedBlindSpots = blindSpots.filter((id) => selectedSet.has(id));
  const sliceStep = (2 * Math.PI) / dimCount;
  const halfPetal = sliceStep * 0.4; // 每个扇区占 80% 角度，留 20% 呼吸间隙

  return (
    <section
      ref={sectionRef}
      aria-label="Step 3：全局复盘与集体盲区"
      data-entered={entered ? "true" : "false"}
      className="vp-enter-step-3 rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
    >
      {/* Step 3 标题 */}
      <div className="flex flex-col justify-between gap-2 border-b border-[#F0EEE8] pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-[#1A1917] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
              Step 3
            </span>
            <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
              {isInquiry
                ? `全局复盘：${dimCount} 维视角覆盖罗盘与内容盲区`
                : `全局复盘：${dimCount} 维前提覆盖罗盘与集体盲区`}
            </h2>
            {isReducedToSix && (
              <span className="rounded-full border border-[#0066FF]/25 bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-medium text-[#0066FF]">
                {isInquiry
                  ? `已按核心关注点聚焦为 ${dimCount} 维视图`
                  : `未覆盖维度较多 · 已自动精简为 ${dimCount} 维核心视图`}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            {isInquiry
              ? "扇区越饱满代表越多回答展开该视角；琥珀色虚线缺口即「0 篇提及」的盲区；勾选关注点后右侧拆出匹配度分布。"
              : "扇区越饱满代表越多答主提及该前提；琥珀色虚线缺口即「0 篇提及」的集体盲区；勾选处境后右侧自动拆出契合与冲突占比。"}
          </p>
        </div>

        <span className="shrink-0 self-start rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#57534E] sm:self-auto">
          已覆盖 <strong className="text-[#1A1917]">{coveredDimCount}</strong> / {dimCount} 维 ·{" "}
          <strong className="text-amber-800">{dimCount - coveredDimCount}</strong> 项盲区
        </span>
      </div>

      {/* 底部双栏收尾洞察舱：左侧玫瑰扇区罗盘 / 右侧光谱能量条与盲区警示 */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* 左栏：南丁格尔玫瑰扇区罗盘（支持 8 维 / 6 维自适应） */}
        <div className="flex flex-col items-center rounded-2xl border border-[#EFECE4] bg-[#FAFAF7] p-4 lg:col-span-5">
          <svg
            viewBox="0 0 340 308"
            className="h-auto w-full max-w-[320px]"
            role="img"
            aria-label={`${dimCount} 维条件覆盖玫瑰扇区罗盘`}
          >
            {/* 同心比例参考圆环 */}
            {RING_RATIOS.map((ratio, rIdx) => {
              const r = INNER_R + (MAX_R - INNER_R) * ratio;
              return (
                <circle
                  key={`ring-${rIdx}`}
                  cx={CX}
                  cy={CY}
                  r={r.toFixed(1)}
                  fill={rIdx === 2 ? "rgba(255, 255, 255, 0.45)" : "none"}
                  stroke="#E5E2D9"
                  strokeWidth="1"
                  strokeDasharray={rIdx < 2 ? "3 3" : undefined}
                />
              );
            })}

            {/* 扇区分隔辐射细线 */}
            {dims.map((dim, idx) => {
              const sepAngle = -Math.PI / 2 + (idx - 0.5) * sliceStep;
              const pInner = polarToCartesian(CX, CY, INNER_R, sepAngle);
              const pOuter = polarToCartesian(CX, CY, MAX_R + 3, sepAngle);
              return (
                <line
                  key={`sep-${dim.id}`}
                  x1={pInner.x.toFixed(1)}
                  y1={pInner.y.toFixed(1)}
                  x2={pOuter.x.toFixed(1)}
                  y2={pOuter.y.toFixed(1)}
                  stroke="#EAE7DF"
                  strokeWidth="0.9"
                />
              );
            })}

            {/* 玫瑰扇区（正常覆盖花瓣 vs 0 篇琥珀盲区缺口） */}
            {stats.map((item) => {
              const centerAngle = -Math.PI / 2 + item.idx * sliceStep;
              const startAngle = centerAngle - halfPetal;
              const endAngle = centerAngle + halfPetal;
              const isHovered = hoveredDim === item.id;

              const outerR = item.isBlind
                ? INNER_R + (MAX_R - INNER_R) * 0.48
                : INNER_R +
                  12 +
                  ((MAX_R - INNER_R - 12) * item.count) / maxCount;

              const sectorPath = describeAnnularSector(
                CX,
                CY,
                INNER_R + 1.5,
                outerR,
                startAngle,
                endAngle
              );

              // 已选处境的外圈翠绿标记弧
              const selectedArcPath = item.isSelected
                ? describeArc(
                    CX,
                    CY,
                    MAX_R + 6,
                    startAngle - 0.02,
                    endAngle + 0.02
                  )
                : null;

              const labelPt = polarToCartesian(
                CX,
                CY,
                MAX_R + 24,
                centerAngle
              );
              const cos = Math.cos(centerAngle);
              const anchor =
                Math.abs(cos) < 0.24 ? "middle" : cos > 0 ? "start" : "end";

              return (
                <g
                  key={`sector-${item.id}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredDim(item.id)}
                  onMouseLeave={() => setHoveredDim(null)}
                >
                  {/* 扇区花瓣主体（带视口触发错峰生长） */}
                  <g
                    className="vp-petal"
                    data-hovered={isHovered ? "true" : "false"}
                    style={{ "--i": item.idx } as CSSProperties}
                  >
                    {item.isBlind ? (
                      <path
                        d={sectorPath}
                        fill={
                          isHovered
                            ? "rgba(245, 158, 11, 0.22)"
                            : "rgba(245, 158, 11, 0.1)"
                        }
                        stroke="#D97706"
                        strokeWidth={isHovered || item.isSelected ? "1.6" : "1.2"}
                        strokeDasharray="3.5 2.5"
                      />
                    ) : (
                      <path
                        d={sectorPath}
                        fill={item.hex}
                        fillOpacity={
                          isHovered ? 0.9 : item.isSelected ? 0.82 : 0.65
                        }
                        stroke={item.hex}
                        strokeWidth={isHovered || item.isSelected ? "1.8" : "1.1"}
                      />
                    )}

                    {/* 已选处境的外圈翠绿高亮光弧 */}
                    {selectedArcPath && (
                      <path
                        d={selectedArcPath}
                        fill="none"
                        stroke="#059669"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    )}
                  </g>

                  {/* 外圈维度名称 + 直观篇数/盲区副标题 */}
                  <text
                    x={labelPt.x.toFixed(1)}
                    y={(labelPt.y - 2).toFixed(1)}
                    textAnchor={anchor}
                    fontSize={isHovered || item.isSelected ? "11" : "10.5"}
                    fontWeight={
                      isHovered || item.isSelected || item.isBlind ? "700" : "600"
                    }
                    fill={
                      item.isSelected
                        ? "#047857"
                        : item.isBlind
                          ? "#B45309"
                          : isHovered
                            ? item.hex
                            : "#1A1917"
                    }
                  >
                    {item.name}
                  </text>
                  <text
                    x={labelPt.x.toFixed(1)}
                    y={(labelPt.y + 10.5).toFixed(1)}
                    textAnchor={anchor}
                    fontSize="9.5"
                    fontWeight={item.isBlind || item.isSelected ? "700" : "500"}
                    fill={
                      item.isBlind
                        ? "#D97706"
                        : item.isSelected
                          ? "#059669"
                          : "#6E6A63"
                    }
                  >
                    {item.isBlind
                      ? "⚠ 0篇盲区"
                      : item.isSelected
                        ? `${item.count}篇 (已选)`
                        : `${item.count}/${cards.length}篇`}
                  </text>
                </g>
              );
            })}

            {/* 罗盘中心信息核（实时响应悬停维度） */}
            <circle
              cx={CX}
              cy={CY}
              r={INNER_R - 1}
              fill="#FFFFFF"
              stroke="#E6E4DC"
              strokeWidth="1.2"
            />
            {activeStat ? (
              <>
                <text
                  x={CX}
                  y={CY - 3}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={activeStat.isBlind ? "#B45309" : activeStat.hex}
                >
                  {activeStat.name}
                </text>
                <text
                  x={CX}
                  y={CY + 9.5}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#57534E"
                >
                  {activeStat.isBlind
                    ? "0篇盲区"
                    : `${activeStat.count}/${cards.length}篇提及`}
                </text>
              </>
            ) : (
              <>
                <text
                  x={CX}
                  y={CY - 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#8A867E"
                >
                  答主覆盖
                </text>
                <text
                  x={CX}
                  y={CY + 9.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#1A1917"
                >
                  {coveredDimCount}/{dimCount} 维
                </text>
              </>
            )}
          </svg>

          {/* 图例说明 */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3.5 text-[11px] text-[#6E6A63]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0066FF]/75" />
              彩色扇区：提及篇数
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <span className="h-2.5 w-3.5 rounded-xs border border-dashed border-amber-600 bg-amber-500/15" />
              虚线缺口：0篇盲区
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-800">
              <span className="h-1 w-3.5 rounded-full bg-emerald-600" />
              {isInquiry ? "外圈绿弧：已选焦点" : "外圈绿弧：已选处境"}
            </span>
          </div>
        </div>

        {/* 右栏：集体盲区警示 + 光谱能量条矩阵 */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* 集体盲区警示卡片 */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950 sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
                  <span aria-hidden="true">⚠</span>
                  <span>统计式集体盲区（0 篇提及）</span>
                </p>
                {blindSpots.length > 0 ? (
                  <p className="leading-relaxed">
                    本批 {cards.length} 条摘要没有给出「
                    <strong className="underline decoration-amber-400 underline-offset-2">
                      {blindSpotNames}
                    </strong>
                    」{isInquiry ? "维度的重点阐述" : "维度的明确前提"}
                    {isReducedToSix
                      ? `（已聚焦展示当前 ${dimCount} 维核心视角）`
                      : "（左侧罗盘虚线缺口处）"}
                    。
                  </p>
                ) : (
                  <p className="leading-relaxed">
                    当前回答摘要已覆盖当前展示的全部维度，仍建议结合多方信息做判断。
                  </p>
                )}

                {selectedBlindSpots.length > 0 && (
                  <p className="rounded-lg border border-amber-300 bg-white/80 px-2.5 py-1.5 font-medium text-amber-900">
                    特别提醒：你刚才勾选的「
                    {selectedBlindSpots
                      .map((id) => getDimensionMeta(id, dimensionNames)?.name)
                      .join("、")}
                    」恰好处于本题集体盲区中，建议直接去知乎补充提问！
                  </p>
                )}
              </div>

              <a
                href={askZhihuUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 shadow-xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                去知乎问一下 ↗
              </a>
            </div>
          </div>

          {/* 光谱能量条矩阵（支持左图悬停双向联动 + 已选处境契合/冲突分段） */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#1A1917]">
                {dimCount} 维{isInquiry ? "视角覆盖与焦点对照" : "前提覆盖与处境对照"}（共 {cards.length} 条回答摘要）
              </h3>
              <span className="text-[11px] text-[#8A867E]">
                悬停任一维度可与左侧罗盘联动高亮
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              {stats.map((dim) => {
                const isHovered = hoveredDim === dim.id;
                const coverPct = entered
                  ? Math.round((dim.count / totalCards) * 100)
                  : 0;
                const matchPct = entered
                  ? Math.round((dim.matchedCount / totalCards) * 100)
                  : 0;
                const conflictPct = entered
                  ? Math.round((dim.conflictCount / totalCards) * 100)
                  : 0;

                return (
                  <div
                    key={`bar-${dim.id}`}
                    onMouseEnter={() => setHoveredDim(dim.id)}
                    onMouseLeave={() => setHoveredDim(null)}
                    className={`rounded-xl border px-3 py-2.5 transition-all duration-200 ${
                      isHovered
                        ? "border-[#0066FF] bg-[#F5F9FF] shadow-xs"
                        : dim.isSelected
                          ? "border-emerald-300 bg-emerald-50/40"
                          : dim.isBlind
                            ? "border-amber-200/90 bg-amber-50/60"
                            : "border-[#EFECE4] bg-[#FAFAF7]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate font-semibold text-[#1A1917]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dim.hex }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{dim.name}</span>
                        {dim.isSelected && (
                          <span className="rounded bg-emerald-600 px-1.5 py-0.2 text-[10px] font-medium text-white">
                            已选
                          </span>
                        )}
                      </span>

                      {dim.isBlind ? (
                        <span className="shrink-0 font-bold text-amber-800">
                          ⚠ 0篇盲区
                        </span>
                      ) : dim.isSelected ? (
                        <span className="shrink-0 text-[11px] font-semibold">
                          <span className="text-emerald-700">
                            ✓{dim.matchedCount}契合
                          </span>
                          <span className="mx-1 text-[#C7C3B8]">·</span>
                          <span className="text-amber-800">
                            ⚠{dim.conflictCount}冲突
                          </span>
                        </span>
                      ) : (
                        <span className="shrink-0 font-semibold text-[#57534E]">
                          {dim.count}/{cards.length} 篇
                        </span>
                      )}
                    </div>

                    {/* 底部能量条：盲区虚线槽 / 已选双色分段条 / 默认光谱色进度条 */}
                    {dim.isBlind ? (
                      <div
                        className="mt-2 h-2 w-full rounded-full border border-dashed border-amber-300 bg-amber-100/50"
                        aria-hidden="true"
                      />
                    ) : dim.isSelected ? (
                      <div
                        className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#E8E5DC]"
                        aria-hidden="true"
                      >
                        <div
                          className="vp-energy-bar h-full bg-emerald-500"
                          style={
                            {
                              width: `${matchPct}%`,
                              "--i": dim.idx,
                            } as CSSProperties
                          }
                        />
                        <div
                          className="vp-energy-bar h-full bg-amber-500"
                          style={
                            {
                              width: `${conflictPct}%`,
                              "--i": dim.idx,
                            } as CSSProperties
                          }
                        />
                      </div>
                    ) : (
                      <div
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EAE7DF]"
                        aria-hidden="true"
                      >
                        <div
                          className="vp-energy-bar h-full rounded-full"
                          style={
                            {
                              width: `${coverPct}%`,
                              backgroundColor: dim.hex,
                              "--i": dim.idx,
                            } as CSSProperties
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
