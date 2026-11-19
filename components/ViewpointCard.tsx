"use client";

import { useState } from "react";
import {
  DimensionId,
  getDimensionMeta,
  PrismCard,
  QuestionType,
} from "@/components/prism-constants";

export type CardFilterStatus = "default" | "matched" | "neutral" | "conflicted";

export interface MatchedDetail {
  dimensionName: string;
  hex: string;
  label: string;
}

export interface ConflictDetail {
  dimensionName: string;
  hex: string;
  userLabel: string;
  cardLabel: string;
  reason: string;
}

export interface BoundaryDetail {
  dimensionName: string;
  hex: string;
  userLabel: string;
  cardLabel: string;
  reason: string;
}

interface ViewpointCardProps {
  card: PrismCard;
  status?: CardFilterStatus;
  matchedDetails?: MatchedDetail[];
  conflictDetails?: ConflictDetail[];
  boundaryDetails?: BoundaryDetail[];
  dimensionNames?: Partial<Record<DimensionId, string>>;
  questionType?: QuestionType;
  onOpenDetail?: (cardId: string) => void;
}

function formatAuthorMeta(card: PrismCard): string {
  const hasAuthor = Boolean(card.authorName && card.authorName.trim());
  const hasVoteup =
    typeof card.voteupCount === "number" && Number.isFinite(card.voteupCount);

  if (hasAuthor && hasVoteup) {
    return `${card.authorName} · ${card.voteupCount!.toLocaleString("zh-CN")} 赞同`;
  }
  if (hasAuthor) {
    return `${card.authorName} · 知乎回答`;
  }
  return "知乎回答";
}

export function ViewpointCard({
  card,
  status = "default",
  matchedDetails = [],
  conflictDetails = [],
  boundaryDetails = [],
  dimensionNames,
  questionType = "decision",
  onOpenDetail,
}: ViewpointCardProps) {
  const [expanded, setExpanded] = useState(false);
  const metaText = formatAuthorMeta(card);
  const isInquiry = questionType === "inquiry";

  const isMatched = status === "matched";
  const isNeutral = status === "neutral";
  const isConflicted = status === "conflicted";
  const hasBoundaryOnly = isNeutral && boundaryDetails.length > 0;

  const containerClass = isMatched
    ? "vp-card-surface relative overflow-hidden rounded-2xl border border-emerald-200/90 bg-emerald-50/20 p-5 pl-6 shadow-sm"
    : hasBoundaryOnly
      ? "vp-card-surface relative overflow-hidden rounded-2xl border border-sky-200/80 bg-[#F9FBFE] p-5 pl-6 shadow-2xs"
      : isNeutral
        ? "vp-card-surface relative overflow-hidden rounded-2xl border border-dashed border-[#CFCBC0] bg-[#FAF9F5] p-5 pl-6"
        : isConflicted
          ? `vp-card-surface relative overflow-hidden rounded-2xl border border-amber-300 bg-white p-5 pl-6 ${
              expanded ? "opacity-100 shadow-xs" : "opacity-40 hover:opacity-65"
            }`
          : "vp-card-surface relative overflow-hidden rounded-2xl border border-[#E6E4DC] bg-white p-5 pl-6 shadow-xs hover:shadow-sm";

  return (
    <article className={containerClass}>
      {/* 契合置顶卡：青绿左条（挂载时柔和生长并微闪，不触发正文字体横跳） */}
      {isMatched && (
        <span
          aria-hidden="true"
          className="vp-match-bar pointer-events-none absolute inset-y-3 left-1.5 w-[5px] rounded-full bg-emerald-500"
        />
      )}

      {/* 三态分流状态警示条 */}
      {isMatched && matchedDetails.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
          <span>{isInquiry ? "✓ 命中你的关注焦点：" : "✓ 契合你的处境："}</span>
          <span>{matchedDetails.map((item) => item.label).join(" · ")}</span>
        </div>
      )}

      {isNeutral && boundaryDetails.length === 0 && (
        <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-[#F0EEE8] px-3 py-2 text-xs font-medium text-[#57534E]">
          <span aria-hidden="true">⚪</span>
          <span>
            {isInquiry
              ? "未直接提及已选关注点 · 仅作补充参考"
              : "未在已选维度表态 · 仅作参考"}
          </span>
        </div>
      )}

      {!isConflicted && boundaryDetails.length > 0 && (
        <div className="mb-3 space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800">
          {boundaryDetails.map((b, idx) => (
            <p key={idx}>
              <strong className="font-semibold text-sky-900">
                💡 边界参考（{b.dimensionName}）：
              </strong>
              你选了「{b.userLabel}」，该答主{isInquiry ? "侧重" : "基于"}「{b.cardLabel}」，建议对照参考
            </p>
          ))}
        </div>
      )}

      {isConflicted && conflictDetails.length > 0 && (
        <div className="mb-3 space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
          {conflictDetails.map((conflict, idx) => (
            <p key={idx}>
              <strong className="font-semibold">
                {isInquiry
                  ? `⚠ 视角差异（${conflict.dimensionName}）：`
                  : `⚠ 冲突（${conflict.dimensionName}）：`}
              </strong>
              你选了「{conflict.userLabel}」，答主{isInquiry ? "主要聚焦" : "基于"}「{conflict.cardLabel}」
              <span className="text-amber-900">（{conflict.reason}）</span>
            </p>
          ))}
        </div>
      )}

      {/* 冲突卡折叠态：仅保留主张标题、冲突条与“仍然展开看看”按钮 */}
      {isConflicted && !expanded ? (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="text-sm font-bold leading-snug text-[#1A1917] sm:text-base">
            {card.claim}
          </h3>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onOpenDetail && (
              <button
                type="button"
                onClick={() => onOpenDetail(card.id)}
                className="inline-flex items-center justify-center rounded-lg border border-[#0066FF]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#EBF3FF]"
              >
                查看详情与追问 →
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center justify-center rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              仍然展开看看 ↓
            </button>
          </div>
        </div>
      ) : (
        <div className={isConflicted && expanded ? "vp-conflict-reveal" : undefined}>
          {/* 元信息栏（无作者/赞数时自动降级显示“知乎回答”） */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6A63]">
            <span className="font-medium text-[#57534E]">{metaText}</span>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#F4F3EE] px-2 py-0.5 text-[11px] text-[#6E6A63]">
                {isInquiry
                  ? `含 ${card.tags.length} 项关注视角`
                  : `含 ${card.tags.length} 项适用前提`}
              </span>
              {isConflicted && (
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                >
                  {isInquiry ? "收起此卡 ↑" : "收起冲突回答 ↑"}
                </button>
              )}
            </div>
          </div>

          {/* 一句话主张 */}
          <h3 className="mt-3 text-base font-bold leading-snug text-[#1A1917] sm:text-lg">
            {card.claim}
          </h3>
          {/* 8 维光谱标签 */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {card.tags.map((tag, idx) => {
              const meta = getDimensionMeta(tag.dimension, dimensionNames);
              return (
                <span
                  key={`${tag.dimension}-${tag.value}-${idx}`}
                  title={tag.reason}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                    aria-hidden="true"
                  />
                  <span>
                    {meta.name}：{tag.label}
                  </span>
                </span>
              );
            })}
          </div>

          {/* 前提依据说明 */}
          {card.tags.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl bg-[#FAFAF7] px-3 py-2.5 text-xs leading-relaxed text-[#57534E]">
              {card.tags.map((tag, idx) => {
                const meta = getDimensionMeta(tag.dimension, dimensionNames);
                return (
                  <li
                    key={`${tag.dimension}-reason-${idx}`}
                    className="flex items-start gap-1.5"
                  >
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.hex }}
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-medium text-[#1A1917]">{meta.name}：</strong>
                      {tag.reason}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* 回答摘要片段（固定标注 [摘要]） */}
          <div className="mt-3.5 rounded-xl border border-[#EFECE4] bg-[#FDFCF9] p-3.5 text-xs leading-relaxed text-[#44403C] sm:text-sm">
            <span className="mr-2 inline-block rounded bg-[#EBF3FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#0066FF]">
              [摘要]
            </span>
            <span>{card.summary}</span>
          </div>

          {/* 底部追问提示与知乎溯源外链 */}
          <div className="mt-4 flex flex-col gap-2 border-t border-[#F0EEE8] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#6E6A63]">
              <span className="font-medium text-[#57534E]">可追问：</span>
              {card.followUpQuestion}
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {onOpenDetail && (
                <button
                  type="button"
                  onClick={() => onOpenDetail(card.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#0066FF]/40 bg-white px-3 py-1 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#EBF3FF]"
                >
                  查看详情与追问 →
                </button>
              )}
              <a
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline"
              >
                去知乎看原回答 ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
