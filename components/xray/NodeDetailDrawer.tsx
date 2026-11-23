"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n";
import type {
  EvaluatedNode,
  EvaluatedRequirement,
  StanceTone,
  XRayStanceOption,
} from "./xray-types";

interface NodeDetailDrawerProps {
  evaluatedNode: EvaluatedNode | null;
  stances?: XRayStanceOption[];
  onClose: () => void;
}

export interface HighlightedSummarySegment {
  text: string;
  kind: "plain" | "fit" | "conflict";
  start: number;
  end: number;
}

export interface HighlightedSummaryResult {
  segments: HighlightedSummarySegment[];
  hasHighlights: boolean;
  hasFit: boolean;
  hasConflict: boolean;
  firstHighlight: { start: number; end: number } | null;
}

const SUMMARY_COLLAPSE_THRESHOLD = 140;
const SUMMARY_EARLY_HIGHLIGHT_LIMIT = 120;

/**
 * 纯前端安全分段高亮：在公开摘要中精确匹配各条 req.evidence 区间，
 * 冲突依据（conflict）优先级高于符合依据（fit），输出纯文本与高亮段数组（绝不使用 dangerouslySetInnerHTML）。
 */
export function buildHighlightedSummarySegments(
  summary: string,
  requirements: readonly EvaluatedRequirement[],
): HighlightedSummaryResult {
  if (!summary) {
    return {
      segments: [],
      hasHighlights: false,
      hasFit: false,
      hasConflict: false,
      firstHighlight: null,
    };
  }

  const len = summary.length;
  const marks = new Uint8Array(len); // 0 = plain, 1 = fit, 2 = conflict
  let hasFit = false;
  let hasConflict = false;

  for (let i = 0; i < requirements.length; i++) {
    const req = requirements[i];
    const needle = req.evidence ? req.evidence.trim() : "";
    if (!needle) continue;

    const code = req.passed ? 1 : 2;
    let searchFrom = 0;
    while (searchFrom < len) {
      const idx = summary.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = Math.min(len, idx + needle.length);
      for (let k = idx; k < end; k++) {
        if (code === 2 || marks[k] === 0) {
          marks[k] = code;
        }
      }
      searchFrom = end;
    }
  }

  const segments: HighlightedSummarySegment[] = [];
  let firstHighlight: { start: number; end: number } | null = null;
  let runStart = 0;

  while (runStart < len) {
    const code = marks[runStart];
    let runEnd = runStart + 1;
    while (runEnd < len && marks[runEnd] === code) {
      runEnd++;
    }
    const kind: HighlightedSummarySegment["kind"] =
      code === 2 ? "conflict" : code === 1 ? "fit" : "plain";
    if (kind === "fit") hasFit = true;
    if (kind === "conflict") hasConflict = true;
    if (kind !== "plain" && firstHighlight === null) {
      firstHighlight = { start: runStart, end: runEnd };
    }
    segments.push({
      text: summary.slice(runStart, runEnd),
      kind,
      start: runStart,
      end: runEnd,
    });
    runStart = runEnd;
  }

  return {
    segments,
    hasHighlights: hasFit || hasConflict,
    hasFit,
    hasConflict,
    firstHighlight,
  };
}

function sliceHighlightedSegments(
  segments: readonly HighlightedSummarySegment[],
  sliceStart: number,
  sliceEnd: number,
): HighlightedSummarySegment[] {
  const result: HighlightedSummarySegment[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.end <= sliceStart || seg.start >= sliceEnd) continue;
    const clippedStart = Math.max(seg.start, sliceStart);
    const clippedEnd = Math.min(seg.end, sliceEnd);
    result.push({
      text: seg.text.slice(clippedStart - seg.start, clippedEnd - seg.start),
      kind: seg.kind,
      start: clippedStart,
      end: clippedEnd,
    });
  }
  return result;
}

function formatVotes(votes: number, isEn: boolean): string {
  if (isEn) {
    if (votes >= 1000) return `${(votes / 1000).toFixed(1)}k upvotes`;
    return `${votes.toLocaleString("en-US")} ${votes === 1 ? "upvote" : "upvotes"}`;
  }
  if (votes >= 10000) {
    return `${(votes / 10000).toFixed(1)} 万赞同`;
  }
  return `${votes.toLocaleString("zh-CN")} 赞同`;
}

function getStancePillClass(tone: StanceTone): string {
  if (tone === "positive" || tone === "option_a") {
    return "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]";
  }
  if (tone === "caution" || tone === "option_b") {
    return "border border-amber-400/50 bg-amber-50 text-amber-800";
  }
  if (tone === "option_c") {
    return "border border-violet-400/50 bg-violet-50 text-violet-800";
  }
  if (tone === "option_d") {
    return "border border-cyan-400/50 bg-cyan-50 text-cyan-800";
  }
  if (tone === "option_e") {
    return "border border-indigo-400/50 bg-indigo-50 text-indigo-800";
  }
  return "border border-slate-300/80 bg-slate-100 text-slate-700";
}

function renderSummarySegments(segments: readonly HighlightedSummarySegment[]) {
  return segments.map((seg) => {
    if (seg.kind === "fit") {
      return (
        <mark
          key={`${seg.start}-${seg.end}-fit`}
          className="xray-mark-fit rounded-sm bg-emerald-200/55 px-0.5 text-[#14261D] underline decoration-emerald-500/75 decoration-2 underline-offset-2"
        >
          {seg.text}
        </mark>
      );
    }
    if (seg.kind === "conflict") {
      return (
        <mark
          key={`${seg.start}-${seg.end}-conflict`}
          className="xray-mark-conflict rounded-sm bg-rose-200/60 px-0.5 text-[#2E1319] underline decoration-rose-500/75 decoration-2 underline-offset-2"
        >
          {seg.text}
        </mark>
      );
    }
    return <React.Fragment key={`${seg.start}-${seg.end}`}>{seg.text}</React.Fragment>;
  });
}

export function NodeDetailDrawer({
  evaluatedNode,
  stances,
  onClose,
}: NodeDetailDrawerProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [expanded, setExpanded] = useState(false);

  const activeNodeId = evaluatedNode?.node.id ?? null;

  useEffect(() => {
    setExpanded(false);
  }, [activeNodeId]);

  useEffect(() => {
    if (!evaluatedNode) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [evaluatedNode, onClose]);

  const summaryHighlight = useMemo(() => {
    if (!evaluatedNode) {
      return {
        segments: [] as HighlightedSummarySegment[],
        hasHighlights: false,
        hasFit: false,
        hasConflict: false,
        firstHighlight: null,
      };
    }
    return buildHighlightedSummarySegments(
      evaluatedNode.node.summary,
      evaluatedNode.requirements,
    );
  }, [evaluatedNode]);

  if (!evaluatedNode) return null;

  const { node, status, requirements, failedRequirements } = evaluatedNode;
  const isFit = status === "fit";
  const stance =
    node.stanceId && stances
      ? stances.find((item) => item.id === node.stanceId)
      : undefined;
  const headline = isEn && node.displayClaim ? node.displayClaim : node.shortClaim;

  // 冲突项优先展示在条件对照区最上方，便于第一眼锁定不符原因
  const orderedRequirements = [...requirements].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );

  const isLongSummary = node.summary.length > SUMMARY_COLLAPSE_THRESHOLD;
  const isCollapsed = isLongSummary && !expanded;
  const useContextSlice =
    isCollapsed &&
    summaryHighlight.firstHighlight !== null &&
    summaryHighlight.firstHighlight.start > SUMMARY_EARLY_HIGHLIGHT_LIMIT;

  let collapsedSliceSegments: HighlightedSummarySegment[] = [];
  let hasLeadingEllipsis = false;
  let hasTrailingEllipsis = false;
  if (useContextSlice && summaryHighlight.firstHighlight) {
    const sliceStart = Math.max(0, summaryHighlight.firstHighlight.start - 35);
    const sliceEnd = Math.min(node.summary.length, summaryHighlight.firstHighlight.end + 70);
    collapsedSliceSegments = sliceHighlightedSegments(
      summaryHighlight.segments,
      sliceStart,
      sliceEnd,
    );
    hasLeadingEllipsis = sliceStart > 0;
    hasTrailingEllipsis = sliceEnd < node.summary.length;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xray-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#141311]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="xray-drawer-in flex h-full w-full max-w-lg flex-col border-l border-[#E4E2D8] bg-[#FAFAF7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 抽屉顶栏（瘦身紧凑版） */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E6DF] bg-white/95 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {stance && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getStancePillClass(stance.tone)}`}
                >
                  {isEn ? `Stance: ${stance.label}` : `倾向：${stance.label}`}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  isFit
                    ? "bg-emerald-500/15 text-emerald-700"
                    : "bg-rose-500/15 text-rose-700"
                }`}
              >
                {isFit
                  ? isEn
                    ? "✓ Fits your situation"
                    : "✓ 符合你的情况"
                  : isEn
                    ? `${failedRequirements.length} condition ${failedRequirements.length === 1 ? "mismatch" : "mismatches"}`
                    : `有 ${failedRequirements.length} 项条件不符`}
              </span>
              {node.circuitBreaker && (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  {isEn ? "⚠ Updated external info" : "⚠ 外部最新信息提醒"}
                </span>
              )}
            </div>

            <h3
              id="xray-drawer-title"
              className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-[#1A1917]"
            >
              {headline}
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#6E6A63]">
              <span>
                {node.authorName
                  ? isEn
                    ? `Author: ${node.authorName}`
                    : `答主：${node.authorName}`
                  : isEn
                    ? "Zhihu Answer"
                    : "知乎回答"}
              </span>
              {node.authorBadgeText && (
                <span className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#6E6A63]">
                  {node.authorBadgeText}
                </span>
              )}
              {node.voteupCount !== null && (
                <span>· {formatVotes(node.voteupCount, isEn)}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close detail drawer" : "关闭详情抽屉"}
            className="shrink-0 rounded-full border border-[#E4E2D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#1A1917] hover:text-[#1A1917]"
          >
            {isEn ? "Close ✕" : "关闭 ✕"}
          </button>
        </div>

        {/* 抽屉可滚主体：外部提醒（如有）→ 第一屏「为什么适合/不适合你」→ 折叠荧光高亮 [知乎摘要] → 评论区 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* 1. 外部最新信息提醒（如存在，保持紧凑置顶） */}
          {node.circuitBreaker && (
            <section className="rounded-2xl border border-amber-400/70 bg-amber-50/85 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-900">
                  {isEn ? "⚠ Updated external info" : "⚠ 外部最新信息提醒"}
                </span>
                <span className="rounded-full bg-amber-900/10 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  {isEn
                    ? `${node.circuitBreaker.publishedYear} public update`
                    : `${node.circuitBreaker.publishedYear} 最新公开信息`}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs">
                <div className="rounded-xl border border-amber-200 bg-white/80 p-2.5">
                  <div className="text-[11px] font-semibold text-[#6E6A63]">
                    {isEn ? "Claim in this Zhihu answer" : "这条回答里的说法"}
                  </div>
                  <p className="mt-0.5 leading-relaxed text-[#1A1917]">
                    「{node.circuitBreaker.zhihuClaimSnippet}」
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5">
                  <div className="text-[11px] font-semibold text-rose-700">
                    {isEn ? "Recent public context" : "最新公开情况补充"}
                  </div>
                  <p className="mt-0.5 leading-relaxed text-rose-950">
                    {node.circuitBreaker.warningReason}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-2 text-[11px] text-amber-900/80">
                <span className="truncate font-medium">
                  {isEn ? "Source: " : "来源："}
                  {node.circuitBreaker.sourceTitle}（{node.circuitBreaker.sourceHost}）
                </span>
                <a
                  href={node.circuitBreaker.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 font-bold text-[#0066FF] underline-offset-2 hover:underline"
                >
                  {isEn ? "Verify source ↗" : "查看来源 ↗"}
                </a>
              </div>
            </section>
          )}

          {/* 2. 第一屏核心：为什么适合 / 不适合你（条件对照卡） */}
          <section>
            <h4 className="mb-2 text-xs font-bold tracking-wide text-[#57534E]">
              {isEn
                ? isFit
                  ? "Why it fits your situation"
                  : "Why it mismatches your situation"
                : isFit
                  ? "为什么适合你"
                  : "为什么不适合你"}
            </h4>
            <div className="space-y-2">
              {orderedRequirements.map((req) => (
                <div
                  key={req.sliderId}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    req.passed
                      ? "border-emerald-200 bg-emerald-50/55"
                      : "border-rose-300 bg-rose-50/70"
                  }`}
                >
                  {/* 首行：维度名 + 符合/不满足胶囊 */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1A1917]">
                      {req.sliderShortLabel || req.sliderLabel}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        req.passed
                          ? "bg-emerald-600/15 text-emerald-700"
                          : "bg-rose-600 text-white"
                      }`}
                    >
                      {req.passed
                        ? isEn
                          ? "✓ Matched"
                          : "✓ 符合"
                        : isEn
                          ? "✕ Not met"
                          : "✕ 不满足"}
                    </span>
                  </div>

                  {/* 第二行：你的 vs 要求 左右直观对照 */}
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
                    <span>
                      {isEn ? "Yours: " : "你的："}
                      <strong className="font-semibold text-[#1A1917]">
                        {req.currentLabel}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-[#CFCBC0]">
                      vs
                    </span>
                    <span>
                      {isEn ? "Requires: " : "要求："}
                      <strong
                        className={
                          req.passed
                            ? "font-semibold text-emerald-700"
                            : "font-bold text-rose-700"
                        }
                      >
                        {req.requirementText}
                      </strong>
                    </span>
                  </div>

                  {/* 第三行：轻量左竖线引用 */}
                  {req.evidence && (
                    <p
                      title={req.evidence}
                      className={`mt-1.5 line-clamp-2 border-l-2 pl-2.5 text-[11px] leading-relaxed text-[#57534E] ${
                        req.passed ? "border-emerald-400/70" : "border-rose-400/80"
                      }`}
                    >
                      {isEn ? `"${req.evidence}"` : `“${req.evidence}”`}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 3. [知乎摘要] 关键句荧光笔自动高亮 + 智能默认折叠 */}
          <section className="rounded-2xl border border-[#E4E2D8] bg-white p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-[#0066FF]/10 px-2 py-0.5 text-[11px] font-bold text-[#0066FF]">
                {isEn ? "[Zhihu Summary]" : "[知乎摘要]"}
              </span>
              {summaryHighlight.hasHighlights ? (
                <span className="text-[11px] text-[#6E6A63]">
                  {isEn
                    ? "Green = matched · Red = mismatch"
                    : "绿标 = 符合依据 · 红标 = 冲突依据"}
                </span>
              ) : (
                <span className="text-[11px] text-[#8A867E]">
                  {isEn ? "Public Zhihu excerpt" : "仅展示公开摘要片段"}
                </span>
              )}
            </div>

            {useContextSlice ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#44403C]">
                {hasLeadingEllipsis && (
                  <span className="mr-0.5 text-[#8A867E]">…</span>
                )}
                {renderSummarySegments(collapsedSliceSegments)}
                {hasTrailingEllipsis && (
                  <span className="ml-0.5 text-[#8A867E]">…</span>
                )}
              </p>
            ) : (
              <div
                className={
                  isCollapsed ? "relative max-h-[128px] overflow-hidden" : ""
                }
              >
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#44403C]">
                  {renderSummarySegments(summaryHighlight.segments)}
                </p>
                {isCollapsed && (
                  <div
                    aria-hidden="true"
                    className="xray-summary-fade pointer-events-none absolute inset-x-0 bottom-0 h-12"
                  />
                )}
              </div>
            )}

            {isLongSummary && (
              <div className="mt-2.5 flex justify-end border-t border-[#EFECE4] pt-2">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#EBF3FF]/70"
                >
                  {expanded
                    ? isEn
                      ? "Collapse ∧"
                      : "收起摘要 ∧"
                    : isEn
                      ? "Expand full summary ∨"
                      : `展开完整摘要（共 ${node.summary.length} 字） ∨`}
                </button>
              </div>
            )}
          </section>

          {/* 4. 评论区大家怎么看（轻量保留最多 3 条） */}
          {node.selectedComments.length > 0 && (
            <section>
              <h4 className="mb-2 text-xs font-bold text-[#6E6A63]">
                {isEn ? "Selected Zhihu comments" : "评论区大家怎么看"}
              </h4>
              <div className="space-y-2">
                {node.selectedComments.slice(0, 3).map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E8E6DF] bg-white px-3.5 py-2.5 text-xs"
                  >
                    <span className="mr-2 inline-block rounded bg-[#F2F0EA] px-1.5 py-0.5 text-[10px] font-bold text-[#57534E]">
                      {isEn && c.stance === "精选评论" ? "Comment" : c.stance}
                    </span>
                    <span className="leading-relaxed text-[#44403C]">{c.snippet}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 底部固定操作栏 */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E8E6DF] bg-white px-5 py-3.5">
          <span className="text-[11px] text-[#8A867E]">
            {isEn
              ? "Condition mapping only · The final call is yours"
              : "仅整理条件对照 · 具体由你决定"}
          </span>
          <a
            href={node.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
          >
            <span>{isEn ? "Read on Zhihu ↗" : "去知乎看原回答 ↗"}</span>
          </a>
        </div>
      </aside>
    </div>
  );
}
