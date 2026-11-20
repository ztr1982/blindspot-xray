"use client";

import { useState } from "react";
import {
  CardMiniRadar,
  SupplementResultState,
} from "@/components/CardMiniRadar";
import {
  DIMENSIONS_8,
  DimensionId,
  DimensionMeta,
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
  questionTitle?: string;
  status?: CardFilterStatus;
  matchedDetails?: MatchedDetail[];
  conflictDetails?: ConflictDetail[];
  boundaryDetails?: BoundaryDetail[];
  activeDimensions?: DimensionMeta[];
  selectedRows?: Array<{ dimId: string; dimName: string; label: string }>;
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
  questionTitle = "",
  status = "default",
  matchedDetails = [],
  conflictDetails = [],
  boundaryDetails = [],
  activeDimensions = DIMENSIONS_8,
  selectedRows = [],
  dimensionNames,
  questionType = "decision",
  onOpenDetail,
}: ViewpointCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [supplement, setSupplement] = useState<SupplementResultState | null>(null);
  const [loadingSupplement, setLoadingSupplement] = useState(false);
  const [showSupplement, setShowSupplement] = useState(true);

  const metaText = formatAuthorMeta(card);
  const isInquiry = questionType === "inquiry";

  const isMatched = status === "matched";
  const isNeutral = status === "neutral";
  const isConflicted = status === "conflicted";
  const hasBoundaryOnly = isNeutral && boundaryDetails.length > 0;

  async function handleRequestSupplement(
    targetDims: Array<{
      dimId: DimensionId;
      dimName: string;
      userCondition: string | null;
    }>
  ) {
    if (loadingSupplement || targetDims.length === 0) return;
    setLoadingSupplement(true);
    setShowSupplement(true);
    const targetSignature = targetDims
      .map((d) => `${d.dimId}:${d.userCondition ?? ""}`)
      .join("|");

    try {
      const response = await fetch("/api/supplement-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionTitle: questionTitle || card.claim,
          questionType,
          cardClaim: card.claim,
          cardSummary: card.summary,
          cardTags: card.tags.map((t) => ({
            dimName: getDimensionMeta(t.dimension, dimensionNames).name,
            label: t.label,
            reason: t.reason,
          })),
          targetDimensions: targetDims,
          allUserConditions: selectedRows.map((r) => ({
            dimName: r.dimName,
            label: r.label,
          })),
        }),
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data?.items) && data.items.length > 0) {
        setSupplement({
          mode: data.mode === "llm" ? "llm" : "fallback",
          items: data.items,
          caution:
            typeof data.caution === "string" && data.caution.trim()
              ? data.caution.trim()
              : "以上为基于公开回答摘要与你的处境延伸推演，不代表原答主观点，不做是非裁决。",
          signature: targetSignature,
        });
        return;
      }
      throw new Error("Invalid supplement response");
    } catch {
      const fallbackItems = targetDims.map((d) => ({
        dimId: d.dimId,
        dimName: d.dimName,
        analysis: d.userCondition
          ? `该回答摘要未直接讨论「${d.dimName}」。结合你的处境「${d.userCondition}」，在参考“${card.claim.slice(0, 32)}”前，建议重点评估这一现实约束对可执行性的影响。`
          : `该回答摘要未覆盖「${d.dimName}」维度，参考该建议前建议结合自身在这方面的真实条件进一步核实。`,
      }));
      setSupplement({
        mode: "fallback",
        items: fallbackItems,
        caution:
          "以上为本地基于公开摘要与你的处境生成的延伸提示，不代表原答主观点，不做是非裁决。",
        signature: targetSignature,
      });
    } finally {
      setLoadingSupplement(false);
    }
  }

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
          {/* 桌面端左右双栏：左侧主张/标签/摘要，右侧本篇简化 N 维图与 AI 补充入口 */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_228px] lg:items-start lg:gap-5">
            <div className="min-w-0">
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

              {/* 光谱前提标签 */}
              {card.tags.length > 0 && (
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
              )}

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
                          <strong className="font-medium text-[#1A1917]">
                            {meta.name}：
                          </strong>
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
            </div>

            {/* 右栏：本篇简化 N 维前提覆盖迷你图 + 未提及维度 AI 补充触发器 */}
            <CardMiniRadar
              card={card}
              questionType={questionType}
              activeDimensions={activeDimensions}
              matchedDetails={matchedDetails}
              conflictDetails={conflictDetails}
              boundaryDetails={boundaryDetails}
              selectedRows={selectedRows}
              supplement={supplement}
              loadingSupplement={loadingSupplement}
              onRequestSupplement={handleRequestSupplement}
            />
          </div>

          {/* 卡内宽幅 AI 延伸补充分析结果区（按需展开） */}
          {supplement && (
            <div className="vp-conflict-reveal mt-3.5 rounded-xl border border-[#0066FF]/25 bg-[#F8FBFF] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-md bg-[#0066FF] px-2 py-0.5 text-[10px] font-bold text-white">
                    ✨ AI 延伸补充（非原答主观点）
                  </span>
                  <span className="rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-medium text-[#0066FF]">
                    {supplement.mode === "llm" ? "AI 结合摘要推演" : "本地推演"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSupplement((prev) => !prev)}
                  className="text-[11px] font-medium text-[#57534E] hover:text-[#0066FF]"
                >
                  {showSupplement ? "收起补充 ↑" : "展开补充 ↓"}
                </button>
              </div>

              {showSupplement && (
                <>
                  <ul className="mt-2.5 space-y-2">
                    {supplement.items.map((item) => {
                      const matchedUserRow = selectedRows.find(
                        (r) => r.dimId === item.dimId
                      );
                      return (
                        <li
                          key={item.dimId}
                          className="rounded-lg border border-[#E6E4DC] bg-white px-3 py-2 text-xs leading-relaxed text-[#44403C]"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="font-semibold text-[#1A1917]">
                              {item.dimName}
                            </strong>
                            {matchedUserRow && (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                                你的处境：{matchedUserRow.label}
                              </span>
                            )}
                          </div>
                          <p className="mt-1">{item.analysis}</p>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-[11px] text-[#6E6A63]">
                    {supplement.caution}
                  </p>
                </>
              )}
            </div>
          )}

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
