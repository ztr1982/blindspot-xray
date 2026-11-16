"use client";

import { useState } from "react";
import { DIMENSION_META, PrismCard } from "@/components/prism-constants";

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

interface ViewpointCardProps {
  card: PrismCard;
  status?: CardFilterStatus;
  matchedDetails?: MatchedDetail[];
  conflictDetails?: ConflictDetail[];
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
}: ViewpointCardProps) {
  const [expanded, setExpanded] = useState(false);
  const metaText = formatAuthorMeta(card);

  const isMatched = status === "matched";
  const isNeutral = status === "neutral";
  const isConflicted = status === "conflicted";

  const containerClass = isMatched
    ? "rounded-2xl border border-emerald-200 border-l-4 border-l-emerald-500 bg-white p-5 shadow-sm transition-all"
    : isNeutral
      ? "rounded-2xl border border-dashed border-[#D2CFC4] bg-[#FDFCF9] p-5 transition-all"
      : isConflicted
        ? `rounded-2xl border border-amber-200 bg-white p-5 transition-all ${
            expanded ? "opacity-90" : "opacity-50 hover:opacity-80"
          }`
        : "rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs transition-shadow hover:shadow-sm";

  return (
    <article className={containerClass}>
      {/* 三态分流状态警示条 */}
      {isMatched && matchedDetails.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          <span>✓ 契合你的处境：</span>
          <span>{matchedDetails.map((item) => item.label).join(" · ")}</span>
        </div>
      )}

      {isNeutral && (
        <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-[#F4F3EE] px-3 py-2 text-xs text-[#57534E]">
          <span aria-hidden="true">⚪</span>
          <span>未在已选维度表态，可作补充参考</span>
        </div>
      )}

      {isConflicted && conflictDetails.length > 0 && (
        <div className="mb-3 space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
          {conflictDetails.map((conflict, idx) => (
            <p key={idx}>
              <strong className="font-semibold">⚠ 前提冲突（{conflict.dimensionName}）：</strong>
              你选择了「{conflict.userLabel}」，但该答主基于「{conflict.cardLabel}」
              <span className="text-amber-900">（原因：{conflict.reason}）</span>
            </p>
          ))}
        </div>
      )}

      {/* 元信息栏（无作者/赞数时自动降级显示“知乎回答”） */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6A63]">
        <span className="font-medium text-[#57534E]">{metaText}</span>
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#F4F3EE] px-2 py-0.5 text-[11px] text-[#6E6A63]">
            含 {card.tags.length} 项适用前提
          </span>
          {isConflicted && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              {expanded ? "收起冲突回答 ↑" : "仍然展开看看 ↓"}
            </button>
          )}
        </div>
      </div>

      {/* 一句话主张 */}
      <h3 className="mt-3 text-base font-bold leading-snug text-[#1A1917] sm:text-lg">
        {card.claim}
      </h3>

      {/* 冲突卡默认折叠摘要正文；展开或非冲突卡显示完整内容 */}
      {(!isConflicted || expanded) && (
        <>
          {/* 8 维光谱标签 */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {card.tags.map((tag, idx) => {
              const meta = DIMENSION_META[tag.dimension];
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
                const meta = DIMENSION_META[tag.dimension];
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

          {/* 回答摘要片段（严禁“原文/全文”字样） */}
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
            <a
              href={card.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline"
            >
              去知乎看原回答 ↗
            </a>
          </div>
        </>
      )}
    </article>
  );
}
