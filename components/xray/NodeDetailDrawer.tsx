"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n";
import { NodeFactBenchSection } from "./FactBenchPanel";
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

const COMMENT_FILLER_PHRASES = [
  "说到心坎里了",
  "一针见血",
  "醍醐灌顶",
  "受益匪浅",
  "人间清醒",
  "值得一看",
  "先马后看",
  "说到心坎",
  "太有道理了",
  "很有道理",
  "有道理",
  "太真实了",
  "太深刻了",
  "太透彻了",
  "太到位了",
  "太中肯了",
  "太客观了",
  "太实用了",
  "好有道理",
  "分析得",
  "总结得",
  "回答得",
  "说得对",
  "讲得对",
  "写得好",
  "说得好",
  "讲得好",
  "学到了",
  "学习了",
  "蹲一个",
  "真不错",
  "挺不错",
  "非常好",
  "特别好",
  "真清醒",
  "说得",
  "写得",
  "讲得",
  "答主",
  "博主",
  "作者",
  "老师",
  "大佬",
  "每次",
  "总能",
  "真的",
  "真是",
  "非常",
  "超级",
  "简直",
  "特别",
  "这么",
  "那么",
  "客观",
  "深刻",
  "透彻",
  "中肯",
  "真实",
  "在理",
  "到位",
  "通透",
  "清醒",
  "实用",
  "干货",
  "受教",
  "收藏",
  "码住",
  "马克",
  "点赞",
  "支持",
  "感谢",
  "谢谢",
  "同意",
  "赞同",
  "共鸣",
  "破防",
  "扎心",
  "插眼",
  "同问",
  "路过",
  "打卡",
  "围观",
  "哈哈",
  "呵呵",
  "确实",
  "是的",
  "没错",
  "不错",
  "分享",
  "太",
  "很",
  "挺",
  "蛮",
  "好",
  "棒",
  "赞",
  "绝",
  "对",
  "牛",
  "强",
];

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

const QUESTION_REQUEST_RE =
  /(?:有什么推荐|推荐一款|推荐一下|求推荐|求安利|能推荐|给推荐|哪款好|哪个好|买哪|选哪|怎么选|怎么办|该如何|哪里买|求链接|请问|问一下|请教一下|求助|帮看|帮选|难道是因为|可以吗|可吗|行吗|好吗|值吗|合适吗|推荐呐|推荐呢|推荐吗)/i;

/**
 * 过滤无实质观点、纯问询求推荐或打卡水评，
 * 仅保留具备独立观点、实测经验或条件补充的真实讨论评论。
 */
export function isMeaningfulZhihuComment(snippet: string): boolean {
  if (typeof snippet !== "string") return false;
  const trimmed = snippet.trim();
  if (!trimmed) return false;

  const trimmedNoEmoji = trimmed
    .replace(/\[[^\[\]]{1,8}\]/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!trimmedNoEmoji) return false;

  const cleanedText = trimmedNoEmoji
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, " ")
    .replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D]/g, " ")
    .replace(
      /[\u3000-\u303F\uFF01-\uFF0F\uFF1A-\uFF20\uFF3B-\uFF40\uFF5B-\uFF65!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•“”‘’]/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanedText) return false;

  const core = cleanedText.replace(/\s+/g, "");
  if (!core) return false;
  if (/^\d+$/.test(core)) return false;
  if (/^(.)\1+$/.test(core)) return false;

  const hasChinese = /[\u4e00-\u9fff]/.test(core);
  if (hasChinese) {
    if (core.length < 10) return false;

    // 规则 A：纯问句结尾，且最后一个句界标点之前不存在 >= 20 字的实质陈述句
    if (/[?？]\s*$/.test(trimmedNoEmoji)) {
      const noTrailingQ = trimmedNoEmoji.replace(/[?？\s]+$/, "");
      const lastBoundary = Math.max(
        noTrailingQ.lastIndexOf("。"),
        noTrailingQ.lastIndexOf("！"),
        noTrailingQ.lastIndexOf("!"),
        noTrailingQ.lastIndexOf("；"),
        noTrailingQ.lastIndexOf(";"),
      );
      const precedingCore =
        lastBoundary >= 0
          ? noTrailingQ
              .slice(0, lastBoundary)
              .replace(
                /[\s\u3000-\u303F\uFF01-\uFF65!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•“”‘’]/g,
                "",
              )
          : "";
      if (precedingCore.length < 20) return false;
    }

    // 规则 B：求推荐 / 咨询伸手党拦截
    if (QUESTION_REQUEST_RE.test(trimmedNoEmoji) && core.length < 55) {
      return false;
    }

    if (core.length <= 18) {
      let stripped = core;
      for (let i = 0; i < COMMENT_FILLER_PHRASES.length; i++) {
        const phrase = COMMENT_FILLER_PHRASES[i];
        if (stripped.indexOf(phrase) !== -1) {
          stripped = stripped.split(phrase).join("");
        }
      }
      stripped = stripped.replace(/[了啊呀吧呢嘛哦哇啦的]/g, "");
      if (stripped.length < 5) return false;
    }
    return true;
  }

  // 规则 C：英文问句兜底（问号前不存在由 . / ! / ; 隔开的 >= 4 词独立陈述句）
  if (/\?\s*$/.test(trimmedNoEmoji)) {
    const noTrailingQ = trimmedNoEmoji.replace(/\?+\s*$/, "");
    const lastBoundary = Math.max(
      noTrailingQ.lastIndexOf("."),
      noTrailingQ.lastIndexOf("!"),
      noTrailingQ.lastIndexOf(";"),
    );
    const precedingWords =
      lastBoundary >= 0
        ? noTrailingQ
            .slice(0, lastBoundary)
            .replace(/[^a-zA-Z0-9\s]/g, " ")
            .trim()
            .split(/\s+/)
            .filter((w) => w.length > 0)
        : [];
    if (precedingWords.length < 4) return false;
  }

  const words = cleanedText.split(" ").filter((w) => w.length > 0);
  if (words.length < 4 || core.length < 16) return false;
  return true;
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

  const meaningfulComments = node.selectedComments
    .filter((c) => isMeaningfulZhihuComment(c.snippet))
    .slice(0, 3);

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
                      ? "⚠ External conflict / update"
                      : "⚠ 站外有冲突/更新"}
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

        {/* 抽屉可滚主体：智能顺位（context_shift 置顶，其余态位于「为什么适合/不适合你」与「[知乎摘要]」之间） */}
        <div
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          onScroll={() => {
            if (activeConflictTip) setActiveConflictTip(null);
          }}
        >
          {isContextShift && factBenchNodeElement}

          {/* 第一屏核心：为什么适合 / 不适合你（条件对照卡） */}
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
              {orderedRequirements.map((req) => {
                const hideRedundantEvidence =
                  !req.evidence ||
                  isEvidenceRedundantWithHeadline(req.evidence, headline);
                return (
                  <div
                    key={req.sliderId}
                    className={`rounded-xl border text-xs ${
                      req.passed
                        ? "border-emerald-200 bg-emerald-50/55 px-3 py-2"
                        : "border-rose-300 bg-rose-50/70 px-3.5 py-2.5"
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
                    <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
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

                    {/* 第三行：轻量左竖线引用（若与顶部大标题重复则隐藏） */}
                    {!hideRedundantEvidence && (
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
                );
              })}
            </div>
          </section>

          {!isContextShift && factBenchNodeElement}

          {/* 3. [知乎摘要] 核心观点绿标 + 冲突前提红标 + 清爽左竖线精简摘录 */}
          <section className="rounded-2xl border border-[#E4E2D8] bg-white p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-[#0066FF]/10 px-2 py-0.5 text-[11px] font-bold text-[#0066FF]">
                {isEn ? "[Zhihu Summary]" : "[知乎摘要]"}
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

          {/* 4. 评论区大家怎么看（已过滤水评与纯问询求推荐，仅留观点内容） */}
          {meaningfulComments.length > 0 && (
            <section>
              <h4 className="mb-2 text-xs font-bold text-[#6E6A63]">
                {isEn ? "Selected Zhihu comments" : "评论区大家怎么看"}
              </h4>
              <div className="space-y-2">
                {meaningfulComments.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E8E6DF] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#44403C]"
                  >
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
            <span>{isEn ? "Read on Zhihu ↗" : "去知乎看原回答 ↗"}</span>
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
