"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DIMENSIONS_8,
  DimensionId,
  DimensionMeta,
  PrismCard,
  QuestionType,
} from "@/components/prism-constants";

export interface SupplementAnalysisItem {
  dimId: string;
  dimName: string;
  analysis: string;
}

export interface SupplementResultState {
  mode: "llm" | "fallback";
  items: SupplementAnalysisItem[];
  caution: string;
  signature: string;
}

export interface MiniRadarDetailRef {
  dimensionName: string;
}

interface CardMiniRadarProps {
  card: PrismCard;
  questionType?: QuestionType;
  activeDimensions: DimensionMeta[];
  matchedDetails: MiniRadarDetailRef[];
  conflictDetails: MiniRadarDetailRef[];
  boundaryDetails: MiniRadarDetailRef[];
  selectedRows: Array<{ dimId: string; dimName: string; label: string }>;
  supplement: SupplementResultState | null;
  loadingSupplement: boolean;
  onRequestSupplement: (
    targetDims: Array<{
      dimId: DimensionId;
      dimName: string;
      userCondition: string | null;
    }>
  ) => void;
}

type SliceRelation =
  | "matched"
  | "conflicted"
  | "boundary"
  | "covered"
  | "missing_selected"
  | "missing";

const CX = 110;
const CY = 98;
const INNER_R = 19;
const COVERED_R = 54;
const MISSING_R = 36;
const USER_RING_R = 61;
const LABEL_R = 77;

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

function getSliceStatusLabel(
  status: SliceRelation,
  isInquiry: boolean
): string {
  switch (status) {
    case "matched":
      return isInquiry ? "✓ 命中关注" : "✓ 契合处境";
    case "conflicted":
      return isInquiry ? "⚠ 视角差异" : "⚠ 前提冲突";
    case "boundary":
      return "💡 边界参考";
    case "covered":
      return "● 本篇已提及";
    case "missing_selected":
      return "⚠ 未提及（你已选）";
    default:
      return "○ 本篇未提及";
  }
}

export function CardMiniRadar({
  card,
  questionType = "decision",
  activeDimensions,
  matchedDetails,
  conflictDetails,
  boundaryDetails,
  selectedRows,
  supplement,
  loadingSupplement,
  onRequestSupplement,
}: CardMiniRadarProps) {
  const isInquiry = questionType === "inquiry";
  const dims = activeDimensions.length > 0 ? activeDimensions : DIMENSIONS_8;
  const [hoveredId, setHoveredId] = useState<DimensionId | null>(null);
  const [pickedMissingIds, setPickedMissingIds] = useState<DimensionId[]>([]);

  const slices = useMemo(() => {
    const matchedNames = new Set(matchedDetails.map((d) => d.dimensionName));
    const conflictNames = new Set(conflictDetails.map((d) => d.dimensionName));
    const boundaryNames = new Set(boundaryDetails.map((d) => d.dimensionName));
    const cardTagDims = new Set(card.tags.map((t) => t.dimension));
    const selectedByDimId = new Map(selectedRows.map((r) => [r.dimId, r.label]));

    const step = (Math.PI * 2) / dims.length;
    const pad = dims.length <= 6 ? 0.065 : 0.05;

    return dims.map((dim, idx) => {
      const userCondition = selectedByDimId.get(dim.id) ?? null;
      const isSelected = Boolean(userCondition);

      let relation: SliceRelation = "missing";
      if (matchedNames.has(dim.name)) {
        relation = "matched";
      } else if (conflictNames.has(dim.name)) {
        relation = "conflicted";
      } else if (boundaryNames.has(dim.name)) {
        relation = "boundary";
      } else if (cardTagDims.has(dim.id)) {
        relation = "covered";
      } else if (isSelected) {
        relation = "missing_selected";
      }

      const midAngle = -Math.PI / 2 + idx * step;
      const startAngle = midAngle - step / 2 + pad;
      const endAngle = midAngle + step / 2 - pad;
      const isCovered =
        relation === "matched" ||
        relation === "conflicted" ||
        relation === "boundary" ||
        relation === "covered";

      const sectorPath = describeAnnularSector(
        CX,
        CY,
        INNER_R,
        isCovered ? COVERED_R : MISSING_R,
        startAngle,
        endAngle
      );
      const userArcPath = describeArc(
        CX,
        CY,
        USER_RING_R,
        startAngle + 0.02,
        endAngle - 0.02
      );
      const labelPos = polarToCartesian(CX, CY, LABEL_R, midAngle);
      const cos = Math.cos(midAngle);
      const textAnchor: "start" | "middle" | "end" =
        cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle";

      return {
        dim,
        relation,
        isCovered,
        isSelected,
        userCondition,
        sectorPath,
        userArcPath,
        labelPos,
        textAnchor,
      };
    });
  }, [
    dims,
    matchedDetails,
    conflictDetails,
    boundaryDetails,
    card.tags,
    selectedRows,
  ]);

  const uncoveredSlices = useMemo(
    () => slices.filter((s) => !s.isCovered),
    [slices]
  );

  const defaultMissingKey = useMemo(() => {
    const preferred = uncoveredSlices
      .filter((s) => s.isSelected)
      .slice(0, 3)
      .map((s) => s.dim.id);
    if (preferred.length > 0) return preferred.join(",");
    return uncoveredSlices.slice(0, 1).map((s) => s.dim.id).join(",");
  }, [uncoveredSlices]);

  useEffect(() => {
    if (!defaultMissingKey) {
      setPickedMissingIds([]);
      return;
    }
    setPickedMissingIds(defaultMissingKey.split(",") as DimensionId[]);
  }, [defaultMissingKey, card.id]);

  const coveredCount = slices.length - uncoveredSlices.length;
  const hoveredSlice = hoveredId
    ? slices.find((s) => s.dim.id === hoveredId) ?? null
    : null;

  function toggleMissingDim(dimId: DimensionId) {
    setPickedMissingIds((prev) => {
      if (prev.includes(dimId)) {
        return prev.filter((id) => id !== dimId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), dimId];
      }
      return [...prev, dimId];
    });
  }

  function handleTriggerAi() {
    if (loadingSupplement || pickedMissingIds.length === 0) return;
    const pickedSet = new Set(pickedMissingIds);
    const targets = uncoveredSlices
      .filter((s) => pickedSet.has(s.dim.id))
      .map((s) => ({
        dimId: s.dim.id,
        dimName: s.dim.name,
        userCondition: s.userCondition,
      }));
    if (targets.length === 0) return;
    onRequestSupplement(targets);
  }

  const currentPickSignature = useMemo(() => {
    const pickedSet = new Set(pickedMissingIds);
    return uncoveredSlices
      .filter((s) => pickedSet.has(s.dim.id))
      .map((s) => `${s.dim.id}:${s.userCondition ?? ""}`)
      .join("|");
  }, [pickedMissingIds, uncoveredSlices]);

  const isSupplementUpToDate =
    Boolean(supplement) && supplement?.signature === currentPickSignature;

  return (
    <div className="flex flex-col rounded-xl border border-[#EFECE4] bg-[#FAFAF7] p-3">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] font-bold text-[#1A1917]">
          本篇 {dims.length} 维覆盖
        </span>
        <span className="text-[10px] text-[#6E6A63]">
          {coveredCount}/{dims.length} 已提及
        </span>
      </div>

      {/* 紧凑单篇 N 维玫瑰扇区图 */}
      <div className="mt-1 flex justify-center">
        <svg
          viewBox="0 0 220 196"
          className="h-auto w-full max-w-[216px] select-none"
          role="img"
          aria-label={`本篇回答覆盖 ${coveredCount} / ${dims.length} 个维度`}
        >
          {/* 同心背景圆环 */}
          <circle
            cx={CX}
            cy={CY}
            r={MISSING_R}
            fill="none"
            stroke="#E6E4DC"
            strokeWidth="0.75"
            strokeDasharray="2 2"
          />
          <circle
            cx={CX}
            cy={CY}
            r={COVERED_R}
            fill="none"
            stroke="#E6E4DC"
            strokeWidth="0.9"
          />

          {/* 扇区与用户已选外弧 */}
          {slices.map((s) => {
            const isHovered = hoveredId === s.dim.id;
            const isPickedForAi =
              !s.isCovered && pickedMissingIds.includes(s.dim.id);

            let fill = s.dim.hex;
            let fillOpacity = 0.68;
            let stroke = s.dim.hex;
            let strokeDasharray: string | undefined;
            let strokeWidth = isHovered ? 1.6 : 1;

            if (s.relation === "matched") {
              fill = "#10B981";
              stroke = "#10B981";
              fillOpacity = isHovered ? 0.92 : 0.8;
            } else if (s.relation === "conflicted") {
              fill = "#F59E0B";
              stroke = "#F59E0B";
              fillOpacity = isHovered ? 0.92 : 0.8;
            } else if (s.relation === "boundary") {
              fill = "#0EA5E9";
              stroke = "#0EA5E9";
              fillOpacity = isHovered ? 0.88 : 0.74;
            } else if (s.relation === "covered") {
              fill = s.dim.hex;
              stroke = s.dim.hex;
              fillOpacity = isHovered ? 0.85 : 0.65;
            } else if (s.relation === "missing_selected") {
              fill = isPickedForAi ? "#0066FF" : "#F59E0B";
              fillOpacity = isPickedForAi ? 0.18 : 0.1;
              stroke = isPickedForAi ? "#0066FF" : "#D97706";
              strokeDasharray = "3 2";
              strokeWidth = isPickedForAi || isHovered ? 1.5 : 1;
            } else {
              fill = isPickedForAi ? "#0066FF" : "#94A3B8";
              fillOpacity = isPickedForAi ? 0.14 : 0.05;
              stroke = isPickedForAi ? "#0066FF" : "#CBD5E1";
              strokeDasharray = "2 2";
              strokeWidth = isPickedForAi || isHovered ? 1.4 : 0.85;
            }

            const labelFill =
              s.relation === "matched"
                ? "#047857"
                : s.relation === "conflicted" || s.relation === "missing_selected"
                  ? "#B45309"
                  : s.isCovered
                    ? "#1A1917"
                    : "#8A867E";

            const shortName =
              s.dim.name.length > 5 ? `${s.dim.name.slice(0, 4)}…` : s.dim.name;

            return (
              <g
                key={s.dim.id}
                onMouseEnter={() => setHoveredId(s.dim.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (!s.isCovered) toggleMissingDim(s.dim.id);
                }}
                className={!s.isCovered ? "cursor-pointer" : undefined}
              >
                <title>
                  {`${s.dim.name}：${getSliceStatusLabel(s.relation, isInquiry)}${
                    !s.isCovered ? "（点击可勾选让 AI 补充分析）" : ""
                  }`}
                </title>
                <path
                  d={s.sectorPath}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  className="transition-all duration-150"
                />
                {s.isSelected && (
                  <path
                    d={s.userArcPath}
                    fill="none"
                    stroke={s.relation === "conflicted" ? "#D97706" : "#10B981"}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                )}
                <text
                  x={s.labelPos.x.toFixed(1)}
                  y={(s.labelPos.y + 3).toFixed(1)}
                  textAnchor={s.textAnchor}
                  fontSize="9.2"
                  fontWeight={s.isSelected || isPickedForAi ? "700" : "500"}
                  fill={labelFill}
                >
                  {shortName}
                </text>
              </g>
            );
          })}

          {/* 中心覆盖率圆 */}
          <circle
            cx={CX}
            cy={CY}
            r={INNER_R}
            fill="#FFFFFF"
            stroke="#E6E4DC"
            strokeWidth="1"
          />
          <text
            x={CX}
            y={CY - 1}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#1A1917"
          >
            {coveredCount}/{dims.length}
          </text>
          <text
            x={CX}
            y={CY + 9.5}
            textAnchor="middle"
            fontSize="6.8"
            fill="#6E6A63"
          >
            已覆盖
          </text>
        </svg>
      </div>

      {/* 图例 / 悬停即时提示 */}
      <p className="min-h-[16px] text-center text-[10px] leading-tight text-[#6E6A63]">
        {hoveredSlice ? (
          <>
            <strong className="text-[#1A1917]">{hoveredSlice.dim.name}</strong>：
            {getSliceStatusLabel(hoveredSlice.relation, isInquiry)}
          </>
        ) : (
          "绿=契合 · 琥珀=冲突 · 虚线=未提及 · 外弧=你已选"
        )}
      </p>

      {/* 未提及维度勾选与按需 AI 补充分析触发区 */}
      {uncoveredSlices.length > 0 ? (
        <div className="mt-2.5 border-t border-[#ECE9E0] pt-2.5">
          <p className="text-[10px] font-medium text-[#6E6A63]">
            未提及维度（点选让 AI 延伸分析）：
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {uncoveredSlices.map((s) => {
              const active = pickedMissingIds.includes(s.dim.id);
              return (
                <button
                  key={s.dim.id}
                  type="button"
                  onClick={() => toggleMissingDim(s.dim.id)}
                  aria-pressed={active}
                  title={
                    s.userCondition
                      ? `你的选择：${s.userCondition}`
                      : "点选加入 AI 补充分析"
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    active
                      ? "border-[#0066FF] bg-[#0066FF] text-white"
                      : s.isSelected
                        ? "border-amber-300 bg-amber-50/80 text-amber-900 hover:border-[#0066FF]"
                        : "border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF]"
                  }`}
                >
                  <span>{s.dim.name}</span>
                  {s.isSelected && !active && (
                    <span className="text-[9px] opacity-80">已选</span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loadingSupplement || pickedMissingIds.length === 0}
            onClick={handleTriggerAi}
            className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[#0066FF]/35 bg-[#EBF3FF]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#0066FF] transition-colors hover:bg-[#0066FF] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">✨</span>
            <span>
              {loadingSupplement
                ? "AI 正在延伸分析…"
                : isSupplementUpToDate
                  ? "重新生成补充分析"
                  : `AI 补充分析（${pickedMissingIds.length} 维）`}
            </span>
          </button>
        </div>
      ) : (
        <p className="mt-2 rounded-lg bg-emerald-50/70 px-2.5 py-1.5 text-center text-[10px] font-medium text-emerald-800">
          ✓ 本篇已覆盖全部核心维度
        </p>
      )}
    </div>
  );
}
