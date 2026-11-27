"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import { NodeFactBenchSection } from "./FactBenchPanel";
import {
  evaluateAnswerFreshness,
  isMeaningfulZhihuComment,
  isZhihuColumn,
  resolveCommentNuance,
  resolvePromoCue,
} from "./xray-source-signals";
export { isMeaningfulZhihuComment } from "./xray-source-signals";
import type {
  EvaluatedNode,
  EvaluatedRequirement,
  FactBenchResult,
  StanceTone,
  XRayStanceOption,
} from "./xray-types";

interface NodeDetailDrawerProps {
  evaluatedNode: EvaluatedNode | null;
  stances?: XRayStanceOption[];
  factBenchStatus?: "idle" | "loading" | "ready" | "error";
  factBenchResult?: FactBenchResult | null;
  factBenchError?: string | null;
  onRetryFactBench?: () => void;
  /** 议题是否强时效（由沙盘传入，缺省按普通题处理） */
  isFastMoving?: boolean;
  /** 时效判断的参照时间（秒），缺省取当前时间 */
  referenceNowSec?: number;
  onClose: () => void;
}

export interface HighlightedConflictRef {
  sliderId: string;
  label: string;
  currentLabel: string;
  requirementText: string;
}

export interface HighlightedSummarySegment {
  text: string;
  kind: "plain" | "fit" | "conflict";
  start: number;
  end: number;
  conflictReqs?: HighlightedConflictRef[];
}

export interface HighlightedSummaryResult {
  segments: HighlightedSummarySegment[];
  hasHighlights: boolean;
  hasFit: boolean;
  hasConflict: boolean;
  firstHighlight: { start: number; end: number } | null;
  coreRanges: Array<{ start: number; end: number }>;
  conflictRanges: Array<{ start: number; end: number }>;
}

const SUMMARY_SIMPLIFY_THRESHOLD = 120;
const SENTENCE_BOUNDARIES = "。！？!?；;\n";
const CLOSING_QUOTES = "”」』\"’'";
const CONFLICT_TRAILING_PUNCT = "。！？!?；;，,、”」』";

function sameIndexList(a: number[] | null, b: number[] | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function normalizeCompactText(text: string): string {
  return text
    .replace(/[\s\u3000-\u303F\uFF01-\uFF65!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•“”‘’]/g, "")
    .toLowerCase();
}

function isEvidenceRedundantWithHeadline(
  evidence: string,
  headline: string,
): boolean {
  const a = normalizeCompactText(evidence);
  const b = normalizeCompactText(headline);
  if (!a || !b) return false;
  return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
}

/**
 * 将给定片段区间向前后扩展至最近的句界标点，避免展示半截残句。
 */
export function expandRangeToSentence(
  summary: string,
  start: number,
  end: number,
): { start: number; end: number } {
  const len = summary.length;
  let s = Math.max(0, Math.min(len, start));
  let e = Math.max(s, Math.min(len, end));

  const minBack = Math.max(0, s - 120);
  while (s > minBack) {
    const prevChar = summary[s - 1];
    if (SENTENCE_BOUNDARIES.indexOf(prevChar) !== -1) {
      break;
    }
    s--;
  }
  while (s < e && (summary[s] === " " || summary[s] === "\t" || summary[s] === "\n")) {
    s++;
  }

  const maxForward = Math.min(len, e + 140);
  while (e < maxForward) {
    const ch = summary[e];
    if (ch === "\n") {
      break;
    }
    e++;
    if (SENTENCE_BOUNDARIES.indexOf(ch) !== -1) {
      while (e < len && CLOSING_QUOTES.indexOf(summary[e]) !== -1) {
        e++;
      }
      break;
    }
  }
  while (e > s && (summary[e - 1] === " " || summary[e - 1] === "\t" || summary[e - 1] === "\n")) {
    e--;
  }

  return { start: s, end: e };
}

function mergeTextRanges(
  ranges: ReadonlyArray<{ start: number; end: number }>,
): Array<{ start: number; end: number }> {
  if (ranges.length <= 1) return ranges.map((r) => ({ ...r }));
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Array<{ start: number; end: number }> = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end + 2) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * 纯前端安全分段高亮：
 * - 绿标（fit）专用于高亮原回答核心观点句（优先 keyPoints，旧缓存兜底扩句后的 shortClaim / passed evidence）；
 * - 红标（conflict）专用于高亮冲突前提句（failedRequirements 的 evidence，优先级高于绿标）；
 * 输出纯文本与高亮段数组（绝不使用原始 HTML 注入）。
 */
export function buildHighlightedSummarySegments(
  summary: string,
  requirements: readonly EvaluatedRequirement[],
  options?: { keyPoints?: readonly string[]; shortClaim?: string },
): HighlightedSummaryResult {
  if (!summary) {
    return {
      segments: [],
      hasHighlights: false,
      hasFit: false,
      hasConflict: false,
      firstHighlight: null,
      coreRanges: [],
      conflictRanges: [],
    };
  }

  const len = summary.length;
  const marks = new Uint8Array(len); // 0 = plain, 1 = fit(core point), 2 = conflict
  const charConflictReqs: Array<number[] | null> = new Array(len).fill(null);
  const rawCoreRanges: Array<{ start: number; end: number }> = [];
  const rawConflictRanges: Array<{ start: number; end: number }> = [];

  // 1) 优先用逐字核验过的 keyPoints 标绿（最多 3 条）
  const keyPoints = options?.keyPoints;
  if (keyPoints && keyPoints.length > 0) {
    for (let i = 0; i < keyPoints.length && rawCoreRanges.length < 3; i++) {
      const needle = keyPoints[i] ? keyPoints[i].trim() : "";
      if (!needle) continue;
      const idx = summary.indexOf(needle);
      if (idx !== -1) {
        rawCoreRanges.push({ start: idx, end: Math.min(len, idx + needle.length) });
      }
    }
  }

  // 2) 旧缓存无 keyPoints 时，用 shortClaim 扩充至完整句兜底标绿
  if (rawCoreRanges.length === 0 && options?.shortClaim) {
    const claim = options.shortClaim.trim();
    if (claim.length >= 4) {
      const idx = summary.indexOf(claim);
      if (idx !== -1) {
        rawCoreRanges.push(
          expandRangeToSentence(summary, idx, Math.min(len, idx + claim.length)),
        );
      }
    }
  }

  // 3) 仍未命中时，兜底用 passed req.evidence 扩句标绿（最多 2 条）
  if (rawCoreRanges.length === 0) {
    for (let i = 0; i < requirements.length && rawCoreRanges.length < 2; i++) {
      const req = requirements[i];
      if (!req.passed) continue;
      const needle = req.evidence ? req.evidence.trim() : "";
      if (!needle) continue;
      const idx = summary.indexOf(needle);
      if (idx !== -1) {
        rawCoreRanges.push(
          expandRangeToSentence(summary, idx, Math.min(len, idx + needle.length)),
        );
      }
    }
  }

  const coreRanges = mergeTextRanges(rawCoreRanges);
  for (let i = 0; i < coreRanges.length; i++) {
    const r = coreRanges[i];
    for (let k = r.start; k < r.end; k++) {
      if (marks[k] === 0) marks[k] = 1;
    }
  }

  // 4) 红标冲突前提（failedRequirements.evidence，优先级高于绿标），并记录字符级前提溯源
  for (let i = 0; i < requirements.length; i++) {
    const req = requirements[i];
    if (req.passed) continue;
    const needle = req.evidence ? req.evidence.trim() : "";
    if (!needle) continue;

    let searchFrom = 0;
    while (searchFrom < len) {
      const idx = summary.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = Math.min(len, idx + needle.length);
      if (searchFrom === 0) {
        rawConflictRanges.push({ start: idx, end });
      }
      for (let k = idx; k < end; k++) {
        marks[k] = 2;
        const existing = charConflictReqs[k];
        if (!existing) {
          charConflictReqs[k] = [i];
        } else if (existing.indexOf(i) === -1) {
          existing.push(i);
        }
      }
      searchFrom = end;
    }
  }

  // 5) 将红标末尾孤立的绿标收尾标点（如句号）顺并入红标，避免出现“红句 + 绿句号”毛刺
  for (let k = 1; k < len; k++) {
    if (
      marks[k] === 1 &&
      marks[k - 1] === 2 &&
      CONFLICT_TRAILING_PUNCT.indexOf(summary[k]) !== -1
    ) {
      const nextIsGreenBody =
        k + 1 < len &&
        marks[k + 1] === 1 &&
        CONFLICT_TRAILING_PUNCT.indexOf(summary[k + 1]) === -1;
      if (!nextIsGreenBody) {
        marks[k] = 2;
        charConflictReqs[k] = charConflictReqs[k - 1];
      }
    }
  }

  const conflictRanges = mergeTextRanges(rawConflictRanges);
  const segments: HighlightedSummarySegment[] = [];
  let hasFit = false;
  let hasConflict = false;
  let firstHighlight: { start: number; end: number } | null = null;
  let runStart = 0;

  while (runStart < len) {
    const code = marks[runStart];
    const reqIndices = code === 2 ? charConflictReqs[runStart] : null;
    let runEnd = runStart + 1;
    while (
      runEnd < len &&
      marks[runEnd] === code &&
      (code !== 2 || sameIndexList(charConflictReqs[runEnd], reqIndices))
    ) {
      runEnd++;
    }
    const kind: HighlightedSummarySegment["kind"] =
      code === 2 ? "conflict" : code === 1 ? "fit" : "plain";
    if (kind === "fit") hasFit = true;
    if (kind === "conflict") hasConflict = true;
    if (kind !== "plain" && firstHighlight === null) {
      firstHighlight = { start: runStart, end: runEnd };
    }

    let conflictReqs: HighlightedConflictRef[] | undefined;
    if (kind === "conflict" && reqIndices && reqIndices.length > 0) {
      conflictReqs = reqIndices.map((idx) => {
        const req = requirements[idx];
        return {
          sliderId: req.sliderId,
          label: req.sliderShortLabel || req.sliderLabel,
          currentLabel: req.currentLabel,
          requirementText: req.requirementText,
        };
      });
    }

    segments.push({
      text: summary.slice(runStart, runEnd),
      kind,
      start: runStart,
      end: runEnd,
      ...(conflictReqs ? { conflictReqs } : {}),
    });
    runStart = runEnd;
  }

  return {
    segments,
    hasHighlights: hasFit || hasConflict,
    hasFit,
    hasConflict,
    firstHighlight,
    coreRanges,
    conflictRanges,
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
      ...(seg.conflictReqs ? { conflictReqs: seg.conflictReqs } : {}),
    });
  }
  return result;
}

export interface HighlightedSummaryLine {
  lineText: string;
  segments: HighlightedSummarySegment[];
}

export type SummaryLineKind =
  | "heading"
  | "table_header"
  | "comparison_row"
  | "paragraph";

/**
 * 按换行符切分保留绿红高亮与 conflictReqs 溯源的摘要段数组，确保逐字拼回与原摘要完全一致。
 */
export function splitSegmentsByLines(
  segments: readonly HighlightedSummarySegment[],
): HighlightedSummaryLine[] {
  if (segments.length === 0) return [];
  const lines: HighlightedSummaryLine[] = [];
  let currentSegments: HighlightedSummarySegment[] = [];
  let currentText = "";

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const parts = seg.text.split("\n");
    let localOffset = 0;
    for (let p = 0; p < parts.length; p++) {
      if (p > 0) {
        lines.push({ lineText: currentText, segments: currentSegments });
        currentSegments = [];
        currentText = "";
        localOffset += 1;
      }
      const part = parts[p];
      if (part.length > 0) {
        const partStart = seg.start + localOffset;
        currentSegments.push({
          text: part,
          kind: seg.kind,
          start: partStart,
          end: partStart + part.length,
          ...(seg.conflictReqs ? { conflictReqs: seg.conflictReqs } : {}),
        });
        currentText += part;
        localOffset += part.length;
      }
    }
  }

  lines.push({ lineText: currentText, segments: currentSegments });
  return lines;
}

/**
 * 只读行类型识别：把被接口压平的小节标题、表头、多星级对比行识别为结构化视觉块（绝不改写原摘要字词）。
 */
export function classifySummaryLine(
  lineText: string,
  prevWasTableOrRow: boolean,
): SummaryLineKind {
  const trimmed = lineText.trim();
  if (!trimmed) return "paragraph";

  if (
    /^(?:[一二三四五六七八九十]+[、.．]|\d+(?:\.\d+)+[\s、.]|✅\s*\d+|case\s*\d+[：:])/i.test(
      trimmed,
    ) &&
    trimmed.length <= 42
  ) {
    return "heading";
  }

  if (trimmed.indexOf(" | ") !== -1) {
    const pipedCols = trimmed
      .split(" | ")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (pipedCols.length >= 2) {
      if (
        !prevWasTableOrRow &&
        !/[。！？!?⭐★]/.test(trimmed) &&
        pipedCols.every((c) => c.length <= 16)
      ) {
        return "table_header";
      }
      return "comparison_row";
    }
  }

  const cols = trimmed.split(/\s+/).filter((c) => c.length > 0);
  if (trimmed.length <= 40 && cols.length >= 3 && !/[。！？!?⭐★]/.test(trimmed)) {
    return "table_header";
  }

  if (/[⭐★]/.test(trimmed) || (prevWasTableOrRow && trimmed.length >= 10)) {
    return "comparison_row";
  }

  return "paragraph";
}

function renderTextWithNoWrapStars(text: string): React.ReactNode {
  if (text.indexOf("⭐") === -1) return text;
  const parts = text.split(/(⭐+)/g);
  return parts.map((part, idx) =>
    part.indexOf("⭐") === 0 ? (
      <span key={idx} className="inline-block whitespace-nowrap">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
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

function buildConflictTipLines(
  conflictReqs: readonly HighlightedConflictRef[] | undefined,
  isEn: boolean,
): string[] {
  if (conflictReqs && conflictReqs.length > 0) {
    return conflictReqs.map((item) =>
      isEn
        ? `Doesn't match "${item.label}" (Yours: ${item.currentLabel})`
        : `此前提不符合「${item.label}」（你的：${item.currentLabel}）`,
    );
  }
  return [
    isEn ? "Mismatches your current conditions" : "此前提与你当前条件不符",
  ];
}

function renderSummarySegments(
  segments: readonly HighlightedSummarySegment[],
  isEn: boolean,
  onShowConflictTip: (el: HTMLElement, seg: HighlightedSummarySegment) => void,
  onHideConflictTip: () => void,
) {
  return segments.map((seg) => {
    if (seg.kind === "fit") {
      return (
        <mark
          key={`${seg.start}-${seg.end}-fit`}
          className="xray-mark-fit rounded-sm bg-emerald-200/55 px-0.5 text-[#14261D] underline decoration-emerald-500/75 decoration-2 underline-offset-2"
        >
          {renderTextWithNoWrapStars(seg.text)}
        </mark>
      );
    }
    if (seg.kind === "conflict") {
      const tipLines = buildConflictTipLines(seg.conflictReqs, isEn);
      return (
        <mark
          key={`${seg.start}-${seg.end}-conflict`}
          tabIndex={0}
          aria-label={tipLines.join(isEn ? "; " : "；")}
          onMouseEnter={(e) => onShowConflictTip(e.currentTarget, seg)}
          onMouseLeave={onHideConflictTip}
          onFocus={(e) => onShowConflictTip(e.currentTarget, seg)}
          onBlur={onHideConflictTip}
          onClick={(e) => {
            e.stopPropagation();
            onShowConflictTip(e.currentTarget, seg);
          }}
          className="xray-mark-conflict cursor-help rounded-sm bg-rose-200/60 px-0.5 text-[#2E1319] underline decoration-rose-500/75 decoration-2 underline-offset-2 focus:outline-none focus:ring-2 focus:ring-rose-400/70"
        >
          {renderTextWithNoWrapStars(seg.text)}
        </mark>
      );
    }
    return (
      <React.Fragment key={`${seg.start}-${seg.end}`}>
        {renderTextWithNoWrapStars(seg.text)}
      </React.Fragment>
    );
  });
}

export function NodeDetailDrawer({
  evaluatedNode,
  stances,
  factBenchStatus = "idle",
  factBenchResult = null,
  factBenchError = null,
  onRetryFactBench,
  isFastMoving = false,
  referenceNowSec,
  onClose,
}: NodeDetailDrawerProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [expanded, setExpanded] = useState(false);
  const [activeConflictTip, setActiveConflictTip] = useState<{
    lines: string[];
    x: number;
    y: number;
    placement: "top" | "bottom";
  } | null>(null);
  const commentsSectionRef = useRef<HTMLElement | null>(null);

  const activeNodeId = evaluatedNode?.node.id ?? null;

  useEffect(() => {
    setExpanded(false);
    setActiveConflictTip(null);
  }, [activeNodeId]);

  useEffect(() => {
    if (!evaluatedNode) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [evaluatedNode, onClose]);

  function handleShowConflictTip(
    el: HTMLElement,
    seg: HighlightedSummarySegment,
  ) {
    const rect = el.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
    const safeMargin = Math.min(156, Math.max(24, vw * 0.42));
    const rawX = rect.left + rect.width / 2;
    const x =
      vw <= safeMargin * 2
        ? vw / 2
        : Math.max(safeMargin, Math.min(vw - safeMargin, rawX));
    const placement: "top" | "bottom" = rect.top > 76 ? "top" : "bottom";
    const y = placement === "top" ? rect.top - 8 : rect.bottom + 8;

    setActiveConflictTip({
      lines: buildConflictTipLines(seg.conflictReqs, isEn),
      x,
      y,
      placement,
    });
  }

  function handleHideConflictTip() {
    setActiveConflictTip(null);
  }

  const summaryHighlight = useMemo(() => {
    if (!evaluatedNode) {
      return {
        segments: [] as HighlightedSummarySegment[],
        hasHighlights: false,
        hasFit: false,
        hasConflict: false,
        firstHighlight: null,
        coreRanges: [] as Array<{ start: number; end: number }>,
        conflictRanges: [] as Array<{ start: number; end: number }>,
      };
    }
    return buildHighlightedSummarySegments(
      evaluatedNode.node.summary,
      evaluatedNode.requirements,
      {
        keyPoints: evaluatedNode.node.keyPoints,
        shortClaim: evaluatedNode.node.shortClaim,
      },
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

  // 构建精简默认摘录（1-3 条核心观点句 + 尚未覆盖的冲突前提完整句，最多 4 条）
  const rawExcerpts: Array<{ start: number; end: number }> = summaryHighlight.coreRanges.map(
    (r) => ({ ...r }),
  );
  for (let i = 0; i < summaryHighlight.conflictRanges.length && rawExcerpts.length < 4; i++) {
    const cr = summaryHighlight.conflictRanges[i];
    const coveredByCore = rawExcerpts.some(
      (core) => cr.start >= core.start && cr.end <= core.end,
    );
    if (!coveredByCore) {
      const expandedConflict = expandRangeToSentence(node.summary, cr.start, cr.end);
      const overlaps = rawExcerpts.some(
        (ex) => expandedConflict.start < ex.end && expandedConflict.end > ex.start,
      );
      if (!overlaps) {
        rawExcerpts.push(expandedConflict);
      }
    }
  }
  const excerptRanges = mergeTextRanges(rawExcerpts).slice(0, 4);
  const excerptTotalChars = excerptRanges.reduce(
    (sum, r) => sum + (r.end - r.start),
    0,
  );
  const hasSimplifiedExcerpts =
    node.summary.length > SUMMARY_SIMPLIFY_THRESHOLD &&
    excerptRanges.length > 0 &&
    excerptTotalChars < node.summary.length * 0.9;
  const showSimplified = hasSimplifiedExcerpts && !expanded;

  const nodeEntry = factBenchResult?.nodeBenchById?.[node.id];
  const isContextShift = nodeEntry
    ? nodeEntry.verdictType === "context_shift"
    : Boolean(node.circuitBreaker && node.circuitBreaker.kind !== "corroborated");
  const isCorroborated = nodeEntry
    ? nodeEntry.verdictType === "corroborated"
    : Boolean(node.circuitBreaker && node.circuitBreaker.kind === "corroborated");
  const hasAuthoritativeEvidence = Boolean(
    isCorroborated ||
      isContextShift ||
      (factBenchStatus === "ready" &&
        factBenchResult?.status === "sources_only" &&
        (factBenchResult.externalSources?.length ?? 0) > 0),
  );
  const allRequirementsUnset =
    orderedRequirements.length > 0 &&
    orderedRequirements.every(
      (req) => req.currentLabel === "不清楚" || req.currentLabel === "Not sure",
    );

  const isColumn = isZhihuColumn(node);
  const freshness = evaluateAnswerFreshness(
    node.editTime,
    isFastMoving,
    referenceNowSec ?? Math.floor(Date.now() / 1000),
  );
  const promoCue = resolvePromoCue(node);
  const commentNuance = resolveCommentNuance(node);
  const meaningfulComments = commentNuance.comments;
  const nuanceComments = meaningfulComments.filter((c) => c.isNuance);
  const firstNuanceSnippet = nuanceComments[0]?.snippet ?? "";

  const factBenchNodeElement = (
    <NodeFactBenchSection
      nodeId={node.id}
      node={node}
      status={factBenchStatus}
      result={factBenchResult}
      errorMessage={factBenchError}
      onRetry={() => onRetryFactBench?.()}
    />
  );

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
        onClick={(e) => {
          e.stopPropagation();
          setActiveConflictTip(null);
        }}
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
              {(isContextShift || isCorroborated) && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isCorroborated
                      ? "xray-fact-badge-corroborated bg-[#EBF3FF] text-[#0066FF]"
                      : "bg-amber-500/15 text-amber-800"
                  }`}
                >
                  {isCorroborated
                    ? isEn
                      ? "✓ External match"
                      : "✓ 站外有佐证"
                    : isEn
                      ? "⚠ External update"
                      : "⚠ 站外提示变化"}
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
                  : isColumn
                    ? isEn
                      ? "Zhihu Column"
                      : "知乎专栏"
                    : isEn
                      ? "Zhihu Answer"
                      : "知乎回答"}
              </span>
              {isColumn && (
                <span className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#6E6A63]">
                  {isEn ? "Column" : "专栏"}
                </span>
              )}
              {node.authorBadgeText && (
                <span className="inline-flex items-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#6E6A63]">
                  {node.authorBadgeText}
                </span>
              )}
              {node.voteupCount !== null && (
                <span>· {formatVotes(node.voteupCount, isEn)}</span>
              )}
              {freshness.yearMonth && !(isFastMoving && freshness.isOlder) && (
                <span
                  className={
                    isFastMoving
                      ? "inline-flex items-center rounded-full border border-[#0066FF]/25 bg-[#EBF3FF]/80 px-2 py-0.5 text-[10px] font-semibold text-[#0066FF]"
                      : undefined
                  }
                >
                  {isFastMoving
                    ? isEn
                      ? `Written ${freshness.yearMonth}`
                      : `写于 ${freshness.yearMonth}`
                    : isEn
                      ? `· ${freshness.yearMonth}`
                      : `· 写于 ${freshness.yearMonth}`}
                </span>
              )}
              {freshness.isOlder && freshness.yearMonth && (
                <span
                  className="inline-flex items-center rounded-full border border-amber-400/70 bg-amber-50/90 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                  title={
                    isEn
                      ? "Written a while ago; check for newer changes before relying on it."
                      : "该回答写作时间较早，参考前建议先核对近况。"
                  }
                >
                  {isFastMoving
                    ? isEn
                      ? `⏱ ${freshness.yearMonth} · Fast-moving topic`
                      : `⏱ 写于 ${freshness.yearMonth} · 强时效议题请注意变化`
                    : isEn
                      ? `⏱ Older answer (${freshness.yearMonth}), verify latest`
                      : `⏱ 较早回答（${freshness.yearMonth}），注意核对近况`}
                </span>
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

        {/* 抽屉可滚主体：有高价值站外实证时自动置顶，其余态位于「条件对照卡」与「[知乎摘要]」之间 */}
        <div
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          onScroll={() => {
            if (activeConflictTip) setActiveConflictTip(null);
          }}
        >
          {hasAuthoritativeEvidence && factBenchNodeElement}

          {/* 核心：适用条件对照（紧凑单卡，未选定条件时转为中性提示） */}
          <section className="rounded-2xl border border-[#E8E6DF] bg-white p-3">
            <h4 className="mb-2 text-xs font-bold tracking-wide text-[#57534E]">
              {allRequirementsUnset
                ? isEn
                  ? "Conditions this answer assumes"
                  : "这条建议的适用前提"
                : isEn
                  ? isFit
                    ? "Why it fits your situation"
                    : "Why it mismatches your situation"
                  : isFit
                    ? "为什么适合你"
                    : "为什么不适合你"}
            </h4>
            <div className="space-y-1.5">
              {orderedRequirements.map((req) => {
                const reqIsUnset =
                  req.currentLabel === "不清楚" || req.currentLabel === "Not sure";
                const hideRedundantEvidence =
                  !req.evidence ||
                  isEvidenceRedundantWithHeadline(req.evidence, headline);

                if (req.passed) {
                  return (
                    <div
                      key={req.sliderId}
                      className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-baseline gap-1.5 leading-snug">
                        <span
                          aria-hidden="true"
                          className={`shrink-0 font-bold ${
                            reqIsUnset ? "text-[#8A867E]" : "text-emerald-700"
                          }`}
                        >
                          {reqIsUnset ? "○" : "✓"}
                        </span>
                        <span className="min-w-0 text-[#57534E]">
                          <strong className="font-bold text-[#1A1917]">
                            {req.sliderShortLabel || req.sliderLabel}
                          </strong>
                          <span className="mx-1 text-[#CFCBC0]">·</span>
                          {reqIsUnset ? (
                            <span>{req.requirementText}</span>
                          ) : (
                            <span>
                              {isEn
                                ? `Yours: "${req.currentLabel}" · ${req.requirementText}`
                                : `你的「${req.currentLabel}」· ${req.requirementText}`}
                            </span>
                          )}
                        </span>
                      </div>
                      {reqIsUnset && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#6E6A63]">
                          {isEn ? "Unset" : "待选"}
                        </span>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={req.sliderId}
                    className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-baseline gap-1.5 leading-snug">
                        <span aria-hidden="true" className="shrink-0 font-bold text-rose-700">
                          ✕
                        </span>
                        <span className="min-w-0 text-[#4A3B3D]">
                          <strong className="font-bold text-[#1A1917]">
                            {req.sliderShortLabel || req.sliderLabel}
                          </strong>
                          <span className="mx-1 text-rose-300">·</span>
                          <span>
                            {isEn
                              ? `Yours: "${req.currentLabel}" · Needs ${req.requirementText}`
                              : `你选了「${req.currentLabel}」· 需 ${req.requirementText}`}
                          </span>
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        {isEn ? "Mismatch" : "不满足"}
                      </span>
                    </div>

                    {!hideRedundantEvidence && (
                      <p
                        title={req.evidence}
                        className="mt-1 line-clamp-1 pl-4 text-[11px] leading-relaxed text-[#6E6A63]"
                      >
                        {isEn ? `"${req.evidence}"` : `“${req.evidence}”`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {promoCue.hasPromoCue && promoCue.matchedCue && (
            <div className="xray-promo-banner rounded-xl border border-amber-300/80 border-l-4 border-l-amber-500 bg-amber-50/85 px-3 py-2 text-xs leading-relaxed text-amber-950">
              {isEn
                ? `📢 Promotional phrasing detected: Summary mentions "${promoCue.matchedCue}"; verify context and potential bias independently.`
                : `📢 含推广转化表述：摘要中出现「${promoCue.matchedCue}」，建议自行核对信息边界与利益相关性。`}
            </div>
          )}

          {commentNuance.hasNuance && nuanceComments.length > 0 && (
            <button
              type="button"
              onClick={() =>
                commentsSectionRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
              }
              className="xray-nuance-pill flex w-full items-center justify-between gap-2 rounded-xl border border-indigo-200/90 bg-indigo-50/75 px-3 py-2 text-left text-xs font-semibold text-indigo-800 transition-colors hover:border-indigo-400"
            >
              <span className="min-w-0 flex-1 truncate">
                {isEn
                  ? `💬 ${nuanceComments.length} comment nuance: "${firstNuanceSnippet.slice(0, 48)}${firstNuanceSnippet.length > 48 ? "…" : ""}"`
                  : `💬 评论区有不同视角补充（${nuanceComments.length} 条）：“${firstNuanceSnippet.slice(0, 34)}${firstNuanceSnippet.length > 34 ? "…" : ""}”`}
              </span>
              <span className="shrink-0 font-bold">
                {isEn ? "View ↓" : "查看 ↓"}
              </span>
            </button>
          )}

          {/* 3. [知乎摘要] 核心观点绿标 + 冲突前提红标 + 清爽左竖线精简摘录 */}
          <section className="rounded-2xl border border-[#E4E2D8] bg-white p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-[#0066FF]/10 px-2 py-0.5 text-[11px] font-bold text-[#0066FF]">
                {isColumn
                  ? isEn
                    ? "[Zhihu Column Summary]"
                    : "[知乎专栏摘要]"
                  : isEn
                    ? "[Zhihu Summary]"
                    : "[知乎摘要]"}
              </span>
              {summaryHighlight.hasConflict ? (
                <span className="text-[11px] text-[#6E6A63]">
                  {isEn
                    ? "Green = core point · Red = mismatch"
                    : "绿标 = 核心观点 · 红标 = 冲突前提"}
                </span>
              ) : summaryHighlight.hasFit ? (
                <span className="text-[11px] text-[#6E6A63]">
                  {isEn ? "Green = core point" : "绿标 = 核心观点"}
                </span>
              ) : (
                <span className="text-[11px] text-[#8A867E]">
                  {isEn ? "Public Zhihu excerpt" : "公开摘要片段"}
                </span>
              )}
            </div>

            {showSimplified ? (
              <div className="space-y-2.5">
                {excerptRanges.map((range) => {
                  const sliced = sliceHighlightedSegments(
                    summaryHighlight.segments,
                    range.start,
                    range.end,
                  );
                  const hasConflictInSlice = sliced.some((s) => s.kind === "conflict");
                  return (
                    <p
                      key={`${range.start}-${range.end}`}
                      className={`border-l-2 py-0.5 pl-3 text-[13px] leading-relaxed text-[#44403C] ${
                        hasConflictInSlice
                          ? "border-rose-400/60"
                          : "border-emerald-400/50"
                      }`}
                    >
                      {renderSummarySegments(
                        sliced,
                        isEn,
                        handleShowConflictTip,
                        handleHideConflictTip,
                      )}
                    </p>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {(() => {
                  const summaryLines = splitSegmentsByLines(
                    summaryHighlight.segments,
                  );
                  let prevWasTableOrRow = false;
                  return summaryLines.map((line, lineIdx) => {
                    if (!line.lineText.trim()) {
                      prevWasTableOrRow = false;
                      return null;
                    }
                    const lineKind = classifySummaryLine(
                      line.lineText,
                      prevWasTableOrRow,
                    );
                    prevWasTableOrRow =
                      lineKind === "table_header" ||
                      lineKind === "comparison_row";

                    const renderedLine = renderSummarySegments(
                      line.segments,
                      isEn,
                      handleShowConflictTip,
                      handleHideConflictTip,
                    );

                    if (lineKind === "heading") {
                      return (
                        <h5
                          key={lineIdx}
                          className="mt-3 text-[13px] font-bold text-[#1A1917] first:mt-0"
                        >
                          {renderedLine}
                        </h5>
                      );
                    }
                    if (lineKind === "table_header") {
                      return (
                        <div
                          key={lineIdx}
                          className="xray-summary-table-head mt-2 rounded-lg bg-[#F4F3EE]/85 px-2.5 py-1 text-[11px] font-semibold text-[#6E6A63]"
                        >
                          {renderedLine}
                        </div>
                      );
                    }
                    if (lineKind === "comparison_row") {
                      return (
                        <div
                          key={lineIdx}
                          className="xray-summary-row rounded-xl border border-[#EFECE4] bg-[#FAFAF7]/65 px-3 py-2 text-[13px] leading-relaxed text-[#44403C]"
                        >
                          {renderedLine}
                        </div>
                      );
                    }
                    return (
                      <p
                        key={lineIdx}
                        className="text-[13.5px] leading-relaxed text-[#44403C]"
                      >
                        {renderedLine}
                      </p>
                    );
                  });
                })()}
              </div>
            )}

            {isColumn && (
              <div className="mt-2.5 border-t border-[#EFECE4] pt-2 text-[11px] leading-relaxed text-[#6E6A63]">
                <p>
                  {isEn
                    ? "Note: Zhihu column article, published standalone rather than alongside competing answers."
                    : "注：该来源为知乎专栏文章，独立成文，缺乏同题多答横向对照。"}
                </p>
              </div>
            )}

            {hasSimplifiedExcerpts && (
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
                      ? `Expand full summary (${node.summary.length} chars) ∨`
                      : `展开完整摘要（共 ${node.summary.length} 字） ∨`}
                </button>
              </div>
            )}
          </section>

          {!hasAuthoritativeEvidence && factBenchNodeElement}

          {/* 4. 评论区大家怎么看（已过滤水评与纯问询求推荐，仅留观点内容，异议视角置顶突出） */}
          {meaningfulComments.length > 0 && (
            <section ref={commentsSectionRef}>
              <h4 className="mb-2 text-xs font-bold text-[#6E6A63]">
                {commentNuance.hasNuance
                  ? isEn
                    ? "Selected Zhihu comments · Added nuance"
                    : "评论区大家怎么看 · 含不同视角补充"
                  : isEn
                    ? "Selected Zhihu comments"
                    : "评论区大家怎么看"}
              </h4>
              <div className="space-y-2">
                {meaningfulComments.map((c, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed text-[#44403C] ${
                      c.isNuance
                        ? "xray-nuance-card border-indigo-200/90 border-l-4 border-l-indigo-500 bg-indigo-50/55"
                        : "border-[#E8E6DF] bg-white"
                    }`}
                  >
                    {c.isNuance && (
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="xray-nuance-pill inline-flex items-center rounded-full border border-indigo-300/80 bg-indigo-50/90 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          {isEn ? "💬 Added nuance" : "💬 补充视角"}
                        </span>
                      </div>
                    )}
                    {c.snippet}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 底部固定操作栏 */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E8E6DF] bg-white px-5 py-3.5">
          <span className="text-[11px] text-[#8A867E]">
            {isEn ? "Condition mapping only · Your call" : "仅对照条件 · 由你决定"}
          </span>
          <a
            href={node.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
          >
            <span>
              {isColumn
                ? isEn
                  ? "Read column on Zhihu ↗"
                  : "去知乎看原专栏 ↗"
                : isEn
                  ? "Read on Zhihu ↗"
                  : "去知乎看原回答 ↗"}
            </span>
          </a>
        </div>
      </aside>

      {activeConflictTip && (
        <div
          role="tooltip"
          style={{
            left: activeConflictTip.x,
            top: activeConflictTip.y,
            transform:
              activeConflictTip.placement === "top"
                ? "translate(-50%, -100%)"
                : "translate(-50%, 0)",
          }}
          className="pointer-events-none fixed z-[60] max-w-[min(290px,calc(100vw-24px))]"
        >
          <div className="xray-conflict-tooltip rounded-xl border border-rose-500/35 bg-[#1A1917]/95 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white shadow-lg backdrop-blur-sm">
            <div className="space-y-0.5">
              {activeConflictTip.lines.map((line, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <span
                    aria-hidden="true"
                    className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400"
                  />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
