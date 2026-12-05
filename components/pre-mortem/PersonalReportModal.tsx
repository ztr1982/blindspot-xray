"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type {
  JourneyCompletion,
  ResolvedSource,
  StationVisit,
} from "./journey-schema";
import { displaySelectionLabel } from "./journey-schema";
import { sourceCitationLabel } from "./pre-mortem-evidence";
import { InlineWaitSpinner, WaitWaveDots } from "./WaitIndicator";

export interface ReportStepItem {
  stationId: string;
  stepNumber: number;
  timeLabel: string;
  riskHeadline: string;
  riskDetail: string | null;
  kind: "choice" | "reading";
  strategyLabel: string;
  isCustom: boolean;
  quote: string | null;
  provenance: ResolvedSource | null;
  defuses: boolean | null;
  reasonText: string | null;
  payoffText: string | null;
}

export interface PersonalReportModalProps {
  open: boolean;
  onClose: () => void;
  isEn: boolean;
  completion: JourneyCompletion;
  stepReports: readonly ReportStepItem[];
  sources: readonly ResolvedSource[];
  copyState: "idle" | "copied" | "manual";
  onCopyMarkdown: () => void;
  searchHref: string;
  onBeforeNavigateToFilter?: () => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ch === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    const candidate = line + ch;
    if (ctx.measureText(candidate).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = candidate;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function PersonalReportModal({
  open,
  onClose,
  isEn,
  completion,
  stepReports,
  sources,
  copyState,
  onCopyMarkdown,
  searchHref,
  onBeforeNavigateToFilter,
}: PersonalReportModalProps) {
  const [stamp, setStamp] = useState<{ dateStr: string; fileTag: string; idCode: string } | null>(null);
  const [pngError, setPngError] = useState<string | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const printCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      printCleanupRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const y = now.getFullYear();
    const m = pad(now.getMonth() + 1);
    const d = pad(now.getDate());
    const hh = pad(now.getHours());
    const mm = pad(now.getMinutes());
    const suffix = (completion.sessionId || "PRISM").slice(-4).toUpperCase().replace(/[^A-Z0-9]/g, "X");
    setStamp({
      dateStr: `${y}-${m}-${d} ${hh}:${mm}`,
      fileTag: `${y}${m}${d}-${hh}${mm}`,
      idCode: `VP-${y}${m}${d}-${suffix}`,
    });
    setPngError(null);
  }, [open, completion.sessionId]);

  useEffect(() => {
    if (!open) {
      printCleanupRef.current?.();
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const cov = completion.coverage;
  const fp = completion.firstPart;
  const routeBadge = fp.chosenBranchLabel || fp.decision;
  const resolveStrategyLabel = useCallback(
    (item: ReportStepItem): string => {
      if (item.kind !== "choice") return item.strategyLabel;
      const byIndex = completion.visits[item.stepNumber - 1];
      if (byIndex?.kind === "choice" && byIndex.stationId === item.stationId) {
        return displaySelectionLabel(byIndex.selection) || item.strategyLabel;
      }
      const byVisit = completion.visits.find(
        (v): v is Extract<StationVisit, { kind: "choice" }> =>
          v.kind === "choice" && v.stationId === item.stationId,
      );
      if (byVisit) return displaySelectionLabel(byVisit.selection) || item.strategyLabel;
      const bySel = completion.selections.find((s) => s.stationId === item.stationId);
      if (bySel) return displaySelectionLabel(bySel) || item.strategyLabel;
      return item.strategyLabel;
    },
    [completion.visits, completion.selections],
  );
  const disclaimer = isEn
    ? "Every quote links directly to its real Zhihu summary; this report maps potential risks and common coping strategies only — never verdicts or decisions for you."
    : "以上引文均逐字摘自知乎真实回答或评论摘要并附直达链接；本报告仅用于梳理可能遭遇的风险、应对方式与定性回报，不做「谁对谁错」裁决，也不替你做决定。";

  const handleDownloadHtml = useCallback(() => {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "dark";
    const fileTag = stamp?.fileTag || "report";
    const bg = isDark ? "#0d1424" : "#fafaf7";
    const card = isDark ? "#131c31" : "#ffffff";
    const ink = isDark ? "#f1f5f9" : "#1a1917";
    const ink2 = isDark ? "#cbd5e1" : "#57534e";
    const border = isDark ? "rgba(148,163,184,0.28)" : "#e4e2d8";
    const dangerBg = isDark ? "rgba(248,113,113,0.12)" : "#fef2f2";
    const dangerBorder = isDark ? "rgba(248,113,113,0.45)" : "#fecaca";
    const dangerInk = isDark ? "#fecaca" : "#991b1b";
    const safeBg = isDark ? "rgba(16,185,129,0.12)" : "#ecfdf5";
    const safeBorder = isDark ? "rgba(52,211,153,0.42)" : "#a7f3d0";
    const safeInk = isDark ? "#6ee7b7" : "#047857";
    const warnBg = isDark ? "rgba(245,158,11,0.12)" : "#fffbeb";
    const warnInk = isDark ? "#fcd34d" : "#b45309";

    const stagesHtml = stepReports
      .map((item) => {
        const statusBadge =
          item.kind === "reading"
            ? isEn
              ? "Read only"
              : "只读参考"
            : item.defuses === true
              ? isEn
                ? "Addressed"
                : "正面应对"
              : item.defuses === false
                ? isEn
                  ? "Blind spot open"
                  : "仍留盲区"
                : isEn
                  ? "Custom"
                  : "自定义";
        const badgeStyle =
          item.defuses === true
            ? `background:${safeBg};color:${safeInk};border-color:${safeBorder};`
            : item.defuses === false
              ? `background:${dangerBg};color:${dangerInk};border-color:${dangerBorder};`
              : `background:${card};color:${ink2};border-color:${border};`;
        const srcHtml =
          item.quote && item.provenance
            ? `<blockquote><p>「${escapeHtml(item.quote)}」</p><footer>${escapeHtml(sourceCitationLabel(item.provenance, isEn))} ${
                item.provenance.url
                  ? `<a href="${escapeHtml(item.provenance.url)}" target="_blank" rel="noopener noreferrer">${isEn ? "[link]" : "[链接]"}</a>`
                  : ""
              }</footer></blockquote>`
            : "";
        const payoffHtml = item.payoffText
          ? `<div class="payoff"><strong>${isEn ? "Expected payoff / buffer: " : "可换取的回报 / 缓冲："}</strong>${escapeHtml(item.payoffText)}</div>`
          : "";
        const blindspotHtml =
          item.kind === "choice" && item.defuses === false && item.reasonText
            ? `<div class="blindspot"><strong>${isEn ? "Blind spot to watch: " : "仍需留意的盲区："}</strong>${escapeHtml(item.reasonText)}</div>`
            : item.kind === "choice" && item.defuses === true && item.reasonText
              ? `<p class="covered-note">${escapeHtml(item.reasonText)}</p>`
              : "";
        const strategyDisplay = resolveStrategyLabel(item);

        return `<section class="stage">
          <div class="stage-head">
            <div class="stage-title"><span class="idx">0${item.stepNumber}</span>${escapeHtml(item.timeLabel)}</div>
            <span class="status" style="${badgeStyle}">${escapeHtml(statusBadge)}</span>
          </div>
          <div class="dual">
            <div class="risk">
              <div class="label danger">${isEn ? "Risk likely hit" : "走这条路可能撞上的风险"}</div>
              <h4>${escapeHtml(item.riskHeadline)}</h4>
              ${item.riskDetail ? `<p>${escapeHtml(item.riskDetail)}</p>` : ""}
            </div>
            <div class="strategy">
              <div class="label safe">${
                item.kind === "choice"
                  ? isEn
                    ? "Your coping strategy"
                    : "你选择的应对策略"
                  : isEn
                    ? "Lived reference"
                    : "参照应对做法"
              }</div>
              <h4>${escapeHtml(strategyDisplay || (isEn ? "(Reference reading)" : "（只读参考经历）"))}</h4>
              ${payoffHtml}
              ${srcHtml}
            </div>
          </div>
          ${blindspotHtml}
        </section>`;
      })
      .join("\n");

    const xrayHtml = fp.xrayMemory?.items?.length
      ? fp.xrayMemory.items
          .slice(0, 4)
          .map((item) => `<li><span>${isEn ? "Imported Filter" : "导入筛选"} · ${escapeHtml(item.label)}</span><strong>${escapeHtml(item.valueLabel)}</strong></li>`)
          .join("\n")
      : "";
    const checkupListHtml = [
      xrayHtml,
      ...fp.selections.map(
        (sel, i) =>
          `<li><span>Q${i + 1} · ${escapeHtml(sel.prompt)}</span><strong>${escapeHtml(sel.option)}</strong></li>`,
      ),
    ]
      .filter(Boolean)
      .join("\n");

    const sourcesHtml = sources
      .map(
        (s) =>
          `<li>${escapeHtml(sourceCitationLabel(s, isEn))} ${
            s.url ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${isEn ? "[link]" : "[链接]"}</a>` : ""
          }</li>`,
      )
      .join("\n");

    const htmlDoc = `<!DOCTYPE html>
<html lang="${isEn ? "en" : "zh-CN"}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(fp.decision)} — ${isEn ? "Personal Risk & Coping Report" : "个人风险与应对报告"}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px 18px; background: ${bg}; color: ${ink}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.7; }
  .wrap { max-width: 960px; margin: 0 auto; }
  .hero { background: ${card}; border: 1.5px solid ${border}; border-radius: 18px; padding: 26px 28px; box-shadow: 0 4px 0 ${border}; margin-bottom: 22px; }
  .meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 12px; color: ${ink2}; margin-bottom: 10px; }
  .pill { display: inline-block; padding: 3px 12px; border-radius: 999px; background: #0066ff; color: #fff; font-weight: 700; font-size: 12px; }
  h1 { margin: 8px 0 6px; font-size: 24px; }
  .verdict { margin: 0 0 14px; font-size: 15px; color: ${ink2}; }
  .checks { list-style: none; padding: 0; margin: 14px 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
  .checks li { border: 1px solid ${border}; border-radius: 10px; padding: 8px 12px; font-size: 12.5px; display: flex; flex-direction: column; gap: 3px; }
  .checks li span { color: ${ink2}; font-size: 11.5px; }
  .badges { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; font-size: 12.5px; font-weight: 700; }
  .b-safe { padding: 4px 12px; border-radius: 999px; background: ${safeBg}; color: ${safeInk}; border: 1px solid ${safeBorder}; }
  .b-danger { padding: 4px 12px; border-radius: 999px; background: ${dangerBg}; color: ${dangerInk}; border: 1px solid ${dangerBorder}; }
  .b-neutral { padding: 4px 12px; border-radius: 999px; border: 1px solid ${border}; background: ${bg}; color: ${ink2}; font-weight: 600; }
  .b-chip { padding: 4px 10px; border-radius: 999px; border: 1px solid ${border}; color: ${ink2}; font-weight: 600; }
  .stage { background: ${card}; border: 1.5px solid ${border}; border-radius: 16px; padding: 20px 22px; box-shadow: 0 4px 0 ${border}; margin-bottom: 18px; }
  .stage-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  .stage-title { font-size: 15px; font-weight: 800; display: flex; align-items: center; gap: 8px; }
  .idx { background: rgba(0,102,255,0.12); color: #0066ff; padding: 2px 8px; border-radius: 6px; font-size: 11.5px; }
  .status { font-size: 12px; font-weight: 800; padding: 3px 10px; border-radius: 999px; border: 1px solid; }
  .dual { display: grid; grid-template-columns: 1fr 1.15fr; gap: 14px; }
  @media (max-width: 720px) { .dual { grid-template-columns: 1fr; } }
  .risk { border: 1.5px solid ${dangerBorder}; border-left: 4px solid ${dangerInk}; background: ${dangerBg}; border-radius: 12px; padding: 14px 16px; }
  .strategy { border: 1.5px solid ${safeBorder}; border-left: 4px solid ${safeInk}; background: ${safeBg}; border-radius: 12px; padding: 14px 16px; }
  .label { font-size: 11.5px; font-weight: 800; margin-bottom: 4px; }
  .danger { color: ${dangerInk}; }
  .safe { color: ${safeInk}; }
  h4 { margin: 0 0 8px; font-size: 15.5px; }
  .risk p { margin: 0; font-size: 13px; color: ${ink2}; }
  .payoff { margin: 8px 0; padding: 8px 10px; border-radius: 8px; border: 1px solid ${safeBorder}; background: ${card}; font-size: 12.5px; color: ${safeInk}; }
  blockquote { margin: 10px 0 0; padding: 10px 12px; border: 1px solid ${border}; border-radius: 8px; background: ${card}; font-size: 12.5px; }
  blockquote p { margin: 0 0 6px; color: ${ink}; }
  blockquote footer { font-size: 11.5px; color: ${ink2}; }
  a { color: #0066ff; }
  .blindspot { margin-top: 12px; padding: 10px 12px; border-radius: 10px; background: ${warnBg}; color: ${warnInk}; font-size: 13px; border: 1px solid rgba(245,158,11,0.35); }
  .covered-note { margin: 10px 0 0; font-size: 12.5px; color: ${safeInk}; }
  .foot { background: ${card}; border: 1.5px solid ${border}; border-radius: 14px; padding: 18px 22px; font-size: 12.5px; color: ${ink2}; }
  .foot ul { padding-left: 18px; }
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="meta">
      <span class="pill">${escapeHtml(routeBadge)}</span>
      <span>${escapeHtml(stamp?.idCode || "VP-REPORT")} · ${escapeHtml(stamp?.dateStr || "")}</span>
    </div>
    <h1>${escapeHtml(fp.decision)}</h1>
    <ul class="checks">${checkupListHtml}</ul>
    <div class="badges">
      ${
        cov.counted === 0
          ? `<span class="b-neutral">${isEn ? "No preset blind-spot counts in this run" : "本轮暂无预设盲区计数"}</span>`
          : `<span class="b-safe">${isEn ? `Addressed ${cov.defused}` : `正面应对 ${cov.defused} 项`}</span>
      ${
        cov.open.length > 0
          ? `<span class="b-danger">${isEn ? `Open blind spots ${cov.open.length}` : `仍留盲区 ${cov.open.length} 项`}</span>`
          : `<span class="b-safe">${isEn ? "All checkpoint risks addressed" : "本线节点隐患已全覆盖"}</span>`
      }`
      }
    </div>
  </header>
  ${stagesHtml}
  <footer class="foot">
    <strong>${isEn ? "Verified Zhihu summary sources" : "参考出处目录（知乎真实回答 / 评论摘要）"}</strong>
    <ul>${sourcesHtml}</ul>
    <p>${escapeHtml(disclaimer)}</p>
  </footer>
</div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `viewpoint-prism-report-${fileTag}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [stamp, stepReports, fp, routeBadge, cov, sources, isEn, disclaimer, resolveStrategyLabel]);

  const handleDownloadPng = useCallback(async () => {
    setPngError(null);
    setDownloadingPng(true);
    try {
      const isDark =
        typeof document !== "undefined" &&
        document.documentElement.getAttribute("data-theme") === "dark";
      const W = 920;
      const PAD = 42;
      const INNER_W = W - PAD * 2;
      const COL_GAP = 18;
      const LEFT_W = Math.floor((INNER_W - COL_GAP - 28) * 0.45);
      const RIGHT_W = INNER_W - COL_GAP - 28 - LEFT_W;

      const measureCanvas = document.createElement("canvas");
      const mCtx = measureCanvas.getContext("2d");
      if (!mCtx) throw new Error("Canvas context unavailable");

      const fontSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
      const setFont = (c: CanvasRenderingContext2D, size: number, weight = "normal") => {
        c.font = `${weight} ${size}px ${fontSans}`;
      };

      setFont(mCtx, 24, "bold");
      const titleLines = wrapCanvasText(mCtx, fp.decision, INNER_W - 44);
      setFont(mCtx, 12.5, "bold");
      const profileTexts: string[] = [
        ...(fp.xrayMemory?.items?.slice(0, 4).map(
          (item) =>
            `${isEn ? "Filter" : "导入筛选"} · ${item.label}${isEn ? ": " : "："}${item.valueLabel}`,
        ) ?? []),
        ...fp.selections.map(
          (s, idx) => `Q${idx + 1}${isEn ? ": " : "："}${s.option}`,
        ),
      ];
      const profileLineGroups = profileTexts.map((t) =>
        wrapCanvasText(mCtx, t, INNER_W - 44),
      );
      const totalProfileLines = profileLineGroups.reduce(
        (acc, lines) => acc + Math.max(1, lines.length),
        0,
      );
      const headerH =
        26 +
        28 +
        titleLines.length * 34 +
        10 +
        totalProfileLines * 22 +
        6 +
        26;

      const stageLayouts = stepReports.map((item) => {
        const stBadge =
          item.kind === "reading"
            ? isEn
              ? "Read only"
              : "只读参考"
            : item.defuses === true
              ? isEn
                ? "Addressed"
                : "正面应对"
              : item.defuses === false
                ? isEn
                  ? "Blind spot open"
                  : "仍留盲区"
                : isEn
                  ? "Custom move"
                  : "自定义";
        setFont(mCtx, 12, "bold");
        const stBadgeW = Math.ceil(mCtx.measureText(stBadge).width);
        setFont(mCtx, 15, "bold");
        const stageTitleMaxW = Math.max(160, INNER_W - 36 - stBadgeW - 16);
        const stageTitleLines = wrapCanvasText(
          mCtx,
          `0${item.stepNumber}  ${item.timeLabel}`,
          stageTitleMaxW,
        );
        const stageHeadH = 18 + Math.max(1, stageTitleLines.length) * 22 + 12;

        setFont(mCtx, 15, "bold");
        const riskHeadLines = wrapCanvasText(mCtx, item.riskHeadline, LEFT_W - 28);
        setFont(mCtx, 12.5, "normal");
        const riskDetailLines = item.riskDetail ? wrapCanvasText(mCtx, item.riskDetail, LEFT_W - 28) : [];
        const leftH = 44 + riskHeadLines.length * 22 + riskDetailLines.length * 19 + 18;

        const strategyDisplay = resolveStrategyLabel(item);
        setFont(mCtx, 15, "bold");
        const stratTitleLines = wrapCanvasText(
          mCtx,
          strategyDisplay || (isEn ? "(Reference reading)" : "（只读参考）"),
          RIGHT_W - 28,
        );
        setFont(mCtx, 12, "bold");
        const payoffLines = item.payoffText
          ? wrapCanvasText(
              mCtx,
              `${isEn ? "Payoff: " : "可换取回报/缓冲："}${item.payoffText}`,
              RIGHT_W - 36,
            )
          : [];
        setFont(mCtx, 12, "normal");
        const quoteLines = item.quote ? wrapCanvasText(mCtx, `「${item.quote}」`, RIGHT_W - 36) : [];
        const rightH =
          44 +
          stratTitleLines.length * 22 +
          (payoffLines.length > 0 ? payoffLines.length * 18 + 20 : 0) +
          (quoteLines.length > 0 ? quoteLines.length * 18 + 26 : 0) +
          18;

        const bodyH = Math.max(leftH, rightH);
        setFont(mCtx, 12, "bold");
        const blindText =
          item.kind === "choice" && item.reasonText
            ? item.defuses === false
              ? `${isEn ? "Blind spot: " : "盲区提醒："}${item.reasonText}`
              : item.reasonText
            : "";
        const blindLines = blindText
          ? wrapCanvasText(mCtx, blindText, INNER_W - 56)
          : [];
        const footStripH = blindLines.length > 0 ? blindLines.length * 18 + 24 : 0;
        const totalStageH = stageHeadH + bodyH + footStripH + 18;
        return {
          item,
          stBadge,
          stBadgeW,
          stageTitleLines,
          stageHeadH,
          riskHeadLines,
          riskDetailLines,
          stratTitleLines,
          payoffLines,
          quoteLines,
          blindLines,
          bodyH,
          footStripH,
          totalStageH,
        };
      });

      setFont(mCtx, 12, "normal");
      const sourceLineGroups = sources.map((s) =>
        wrapCanvasText(mCtx, `• ${sourceCitationLabel(s, isEn)}`, INNER_W - 36),
      );
      const totalSourceLines = sourceLineGroups.reduce(
        (acc, lines) => acc + Math.max(1, lines.length),
        0,
      );
      const discLines = wrapCanvasText(mCtx, disclaimer, INNER_W - 40);
      const footerH = 26 + 24 + totalSourceLines * 20 + 6 + discLines.length * 18 + 20;
      const totalH =
        PAD +
        headerH +
        20 +
        stageLayouts.reduce((acc, s) => acc + s.totalStageH + 16, 0) +
        footerH +
        PAD;

      const dpr = 2;
      const canvas = document.createElement("canvas");
      canvas.width = W * dpr;
      canvas.height = totalH * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.scale(dpr, dpr);

      const C = isDark
        ? {
            bg: "#0b1222",
            card: "#131d33",
            border: "#293856",
            ink: "#f1f5f9",
            ink2: "#cbd5e1",
            dangerBg: "#261522",
            dangerBorder: "#7f1d1d",
            dangerAccent: "#f87171",
            dangerInk: "#fecaca",
            safeBg: "#0d2622",
            safeBorder: "#065f46",
            safeAccent: "#34d399",
            safeInk: "#6ee7b7",
            warnBg: "#251f14",
            warnInk: "#fcd34d",
          }
        : {
            bg: "#fafaf7",
            card: "#ffffff",
            border: "#dedcd2",
            ink: "#1a1917",
            ink2: "#57534e",
            dangerBg: "#fef2f2",
            dangerBorder: "#fca5a5",
            dangerAccent: "#dc2626",
            dangerInk: "#991b1b",
            safeBg: "#ecfdf5",
            safeBorder: "#6ee7b7",
            safeAccent: "#059669",
            safeInk: "#047857",
            warnBg: "#fffbeb",
            warnInk: "#b45309",
          };

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, totalH);

      let y = PAD;
      drawRoundedRect(ctx, PAD, y, INNER_W, headerH, 16);
      ctx.fillStyle = C.card;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C.border;
      ctx.stroke();

      let hy = y + 26;
      setFont(ctx, 12, "bold");
      ctx.fillStyle = "#0066ff";
      ctx.fillText(`${routeBadge}  ·  ${stamp?.idCode || "VP-REPORT"}`, PAD + 22, hy);
      hy += 28;

      setFont(ctx, 24, "bold");
      ctx.fillStyle = C.ink;
      for (const l of titleLines) {
        ctx.fillText(l, PAD + 22, hy);
        hy += 34;
      }
      hy += 10;
      setFont(ctx, 12.5, "bold");
      ctx.fillStyle = C.ink2;
      for (const group of profileLineGroups) {
        const linesToDraw = group.length > 0 ? group : [""];
        for (const l of linesToDraw) {
          ctx.fillText(l, PAD + 22, hy);
          hy += 22;
        }
      }
      hy += 6;
      setFont(ctx, 13, "bold");
      if (cov.counted === 0) {
        ctx.fillStyle = C.ink2;
        ctx.fillText(
          isEn ? "No preset blind-spot counts in this run" : "本轮暂无预设盲区计数",
          PAD + 22,
          hy,
        );
      } else {
        ctx.fillStyle = C.safeInk;
        const safeStat = isEn ? `Addressed ${cov.defused}` : `正面应对 ${cov.defused} 项`;
        ctx.fillText(safeStat, PAD + 22, hy);
        const safeStatW = Math.ceil(ctx.measureText(safeStat).width);
        const secondStatX = PAD + 22 + safeStatW + 24;
        if (cov.open.length > 0) {
          ctx.fillStyle = C.dangerInk;
          ctx.fillText(
            isEn ? `Open blind spots ${cov.open.length}` : `仍留盲区 ${cov.open.length} 项`,
            secondStatX,
            hy,
          );
        } else {
          ctx.fillStyle = C.safeInk;
          ctx.fillText(
            isEn ? "All checkpoint risks addressed" : "本线节点盲区已全部正面应对",
            secondStatX,
            hy,
          );
        }
      }

      y += headerH + 20;

      for (const st of stageLayouts) {
        drawRoundedRect(ctx, PAD, y, INNER_W, st.totalStageH, 14);
        ctx.fillStyle = C.card;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C.border;
        ctx.stroke();

        const headY = y + 28;
        setFont(ctx, 12, "bold");
        ctx.fillStyle = st.item.defuses === true ? C.safeInk : st.item.defuses === false ? C.dangerInk : C.ink2;
        ctx.fillText(st.stBadge, PAD + INNER_W - 18 - st.stBadgeW, headY);

        setFont(ctx, 15, "bold");
        ctx.fillStyle = C.ink;
        let ty = headY;
        for (const tl of st.stageTitleLines) {
          ctx.fillText(tl, PAD + 18, ty);
          ty += 22;
        }

        const colY = y + st.stageHeadH;
        const leftX = PAD + 14;
        const rightX = leftX + LEFT_W + COL_GAP;

        drawRoundedRect(ctx, leftX, colY, LEFT_W, st.bodyH, 10);
        ctx.fillStyle = C.dangerBg;
        ctx.fill();
        ctx.strokeStyle = C.dangerBorder;
        ctx.stroke();
        ctx.fillStyle = C.dangerAccent;
        ctx.fillRect(leftX, colY + 6, 4, st.bodyH - 12);

        let ly = colY + 22;
        setFont(ctx, 11.5, "bold");
        ctx.fillStyle = C.dangerAccent;
        ctx.fillText(isEn ? "Risk likely hit" : "走这条路可能撞上的风险", leftX + 14, ly);
        ly += 22;
        setFont(ctx, 15, "bold");
        ctx.fillStyle = C.dangerInk;
        for (const l of st.riskHeadLines) {
          ctx.fillText(l, leftX + 14, ly);
          ly += 22;
        }
        setFont(ctx, 12.5, "normal");
        ctx.fillStyle = C.ink2;
        for (const l of st.riskDetailLines) {
          ctx.fillText(l, leftX + 14, ly);
          ly += 19;
        }

        drawRoundedRect(ctx, rightX, colY, RIGHT_W, st.bodyH, 10);
        ctx.fillStyle = C.safeBg;
        ctx.fill();
        ctx.strokeStyle = C.safeBorder;
        ctx.stroke();
        ctx.fillStyle = C.safeAccent;
        ctx.fillRect(rightX, colY + 6, 4, st.bodyH - 12);

        let ry = colY + 22;
        setFont(ctx, 11.5, "bold");
        ctx.fillStyle = C.safeAccent;
        ctx.fillText(isEn ? "Your coping strategy" : "你选择的应对策略", rightX + 14, ry);
        ry += 22;
        setFont(ctx, 15, "bold");
        ctx.fillStyle = C.safeInk;
        for (const l of st.stratTitleLines) {
          ctx.fillText(l, rightX + 14, ry);
          ry += 22;
        }
        if (st.payoffLines.length > 0) {
          setFont(ctx, 12, "bold");
          ctx.fillStyle = C.safeInk;
          for (const l of st.payoffLines) {
            ctx.fillText(l, rightX + 14, ry);
            ry += 18;
          }
          ry += 6;
        }
        if (st.quoteLines.length > 0) {
          setFont(ctx, 12, "normal");
          ctx.fillStyle = C.ink;
          for (const l of st.quoteLines) {
            ctx.fillText(l, rightX + 14, ry);
            ry += 18;
          }
        }

        if (st.footStripH > 0) {
          const fy = colY + st.bodyH + 10;
          drawRoundedRect(ctx, leftX, fy, INNER_W - 28, st.footStripH, 8);
          ctx.fillStyle = st.item.defuses === false ? C.warnBg : st.item.defuses === true ? C.safeBg : C.bg;
          ctx.fill();
          setFont(ctx, 12, "bold");
          ctx.fillStyle = st.item.defuses === false ? C.warnInk : st.item.defuses === true ? C.safeInk : C.ink2;
          let by = fy + 18;
          for (const l of st.blindLines) {
            ctx.fillText(l, leftX + 12, by);
            by += 18;
          }
        }

        y += st.totalStageH + 16;
      }

      drawRoundedRect(ctx, PAD, y, INNER_W, footerH, 12);
      ctx.fillStyle = C.card;
      ctx.fill();
      ctx.strokeStyle = C.border;
      ctx.stroke();

      let fy = y + 26;
      setFont(ctx, 13, "bold");
      ctx.fillStyle = C.ink;
      ctx.fillText(isEn ? "Verified Zhihu summary sources" : "参考出处目录（知乎真实回答 / 评论摘要）", PAD + 18, fy);
      fy += 24;
      setFont(ctx, 12, "normal");
      ctx.fillStyle = C.ink2;
      for (const group of sourceLineGroups) {
        const linesToDraw = group.length > 0 ? group : [""];
        for (const l of linesToDraw) {
          ctx.fillText(l, PAD + 18, fy);
          fy += 20;
        }
      }
      fy += 6;
      ctx.fillStyle = C.ink2;
      for (const l of discLines) {
        ctx.fillText(l, PAD + 18, fy);
        fy += 18;
      }

      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `viewpoint-prism-report-${stamp?.fileTag || "report"}.png`;
      a.click();
    } catch {
      setPngError(
        isEn
          ? "PNG image generation was restricted in this browser. You can use HTML download or Print / Save as PDF instead."
          : "长图绘制在当前环境下受限，建议改用左侧「下载 HTML 报告」或「打印 / 存为 PDF」。",
      );
    } finally {
      setDownloadingPng(false);
    }
  }, [fp, stepReports, cov, sources, disclaimer, routeBadge, stamp, isEn, resolveStrategyLabel]);

  const handlePrint = useCallback(() => {
    if (typeof window === "undefined") return;
    printCleanupRef.current?.();

    let cleaned = false;
    let mql: MediaQueryList | null = null;
    let printTimer: number | null = null;
    let fallbackTimer: number | null = null;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.removeAttribute("data-report-printing");
      window.removeEventListener("afterprint", cleanup);
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", onMediaChange);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(onMediaChange);
        }
      }
      if (printTimer !== null) window.clearTimeout(printTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      if (printCleanupRef.current === cleanup) {
        printCleanupRef.current = null;
      }
    };

    const onMediaChange = (e: MediaQueryListEvent) => {
      if (!e.matches) cleanup();
    };

    printCleanupRef.current = cleanup;
    document.body.setAttribute("data-report-printing", "true");
    window.addEventListener("afterprint", cleanup);
    if (typeof window.matchMedia === "function") {
      mql = window.matchMedia("print");
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", onMediaChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(onMediaChange);
      }
    }
    fallbackTimer = window.setTimeout(cleanup, 60000);
    printTimer = window.setTimeout(() => {
      window.print();
    }, 60);
  }, []);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="jr-report-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "My Personal Risk & Coping Report" : "我的个人决策风险与应对完整报告"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="jr-report-modal-dialog">
        {/* 顶部四合一导出栏 */}
        <div className="jr-report-modal-toolbar">
          <div className="jr-report-modal-bar-left">
            <span className="jr-report-modal-eyebrow">
              {isEn ? "PERSONAL REPORT DOSSIER" : "个人定制风险与应对档案"}
            </span>
            {stamp && (
              <span className="jr-report-modal-stamp">
                {stamp.idCode} · {stamp.dateStr}
              </span>
            )}
          </div>
          <div className="jr-report-modal-actions">
            <button
              type="button"
              className="jr-btn jr-btn-primary jr-modal-btn"
              onClick={handleDownloadHtml}
            >
              {isEn ? "Download HTML" : "下载独立 HTML 报告"}
            </button>
            <button
              type="button"
              className="jr-btn jr-btn-ghost jr-modal-btn"
              disabled={downloadingPng}
              onClick={() => { void handleDownloadPng(); }}
            >
              {downloadingPng
                ? (
                    <span className="inline-flex items-center gap-1.5">
                      <InlineWaitSpinner />
                      <span>{isEn ? "Rendering PNG" : "生成长图中"}</span>
                      <WaitWaveDots />
                    </span>
                  )
                : (isEn ? "Download PNG" : "下载 PNG 长图")}
            </button>
            <button
              type="button"
              className="jr-btn jr-btn-ghost jr-modal-btn"
              onClick={handlePrint}
            >
              {isEn ? "Print / PDF" : "打印 / 存为 PDF"}
            </button>
            <button
              type="button"
              className="jr-btn jr-btn-ghost jr-modal-btn"
              onClick={onCopyMarkdown}
            >
              {copyState === "copied"
                ? (isEn ? "Copied" : "已复制文本")
                : copyState === "manual"
                  ? (isEn ? "Press Ctrl+C" : "按 Ctrl+C")
                  : (isEn ? "Copy Markdown" : "复制文本")}
            </button>
            <button
              type="button"
              aria-label={isEn ? "Close report modal" : "关闭报告预览"}
              className="jr-report-modal-close"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </div>

        {pngError && (
          <div className="jr-modal-warn" role="alert">
            {pngError}
          </div>
        )}

        {/* 弹窗正文：完整复刻网页双栏红绿排版 */}
        <div className="jr-report-modal-sheet">
          <header className="jr-modal-profile-card">
            <div className="jr-report-top">
              <span className="jr-report-route-pill">{routeBadge}</span>
              <span className="jr-report-metrics">
                {cov.counted === 0
                  ? (isEn
                      ? `${completion.actualStationCount} stages · No preset blind-spot counts`
                      : `梳理 ${completion.actualStationCount} 个节点 · 暂无预设盲区计数`)
                  : (isEn
                      ? `${completion.actualStationCount} stages · ${cov.defused} addressed · ${cov.open.length} open gaps`
                      : `梳理 ${completion.actualStationCount} 个节点 · 正面应对 ${cov.defused} 项 · 盲区 ${cov.open.length} 项`)}
              </span>
            </div>
            <h2 className="jr-modal-profile-title">{fp.decision}</h2>

            <div className="jr-modal-checkup-grid">
              {fp.xrayMemory?.items.slice(0, 4).map((item, i) => (
                <div key={`m-xr-${i}`} className="jr-modal-checkup-item">
                  <span className="jr-modal-checkup-q">{isEn ? "Filter" : "导入筛选"} · {item.label}</span>
                  <strong className="jr-modal-checkup-a">{item.valueLabel}</strong>
                </div>
              ))}
              {fp.selections.map((sel, i) => (
                <div key={`m-q-${i}`} className="jr-modal-checkup-item">
                  <span className="jr-modal-checkup-q">Q{i + 1} · {sel.prompt}</span>
                  <strong className="jr-modal-checkup-a">{sel.option}</strong>
                </div>
              ))}
            </div>

            <div className="jr-cov-summary-badges">
              {cov.counted === 0 ? (
                <span className="jr-badge-neutral">
                  {isEn ? "No preset blind-spot counts in this run" : "本轮暂无预设盲区计数"}
                </span>
              ) : (
                <>
                  <span className="jr-badge-safe">
                    {isEn ? `Addressed ${cov.defused}` : `已正面应对 ${cov.defused} 项`}
                  </span>
                  {cov.open.length > 0 && (
                    <span className="jr-badge-danger">
                      {isEn ? `${cov.open.length} blind spots open` : `仍留 ${cov.open.length} 项盲区`}
                    </span>
                  )}
                  {cov.open.length === 0 && (
                    <span className="jr-badge-safe">
                      {isEn ? "All checkpoint risks addressed" : "本线节点隐患已全覆盖"}
                    </span>
                  )}
                </>
              )}
            </div>
          </header>

          <ol className="jr-report-list">
            {stepReports.map((item) => (
              <li
                key={`modal-step-${item.stationId}-${item.stepNumber}`}
                className="jr-report-step jr-dual-card"
                data-status={item.kind === "reading" ? "reading" : String(item.defuses)}
              >
                <div className="jr-report-step-head">
                  <span className="jr-report-step-time">
                    <span className="jr-report-step-idx">0{item.stepNumber}</span>
                    {item.timeLabel}
                  </span>
                  <span
                    className="jr-report-status-badge"
                    data-status={item.kind === "reading" ? "reading" : String(item.defuses)}
                  >
                    {item.kind === "reading"
                      ? (isEn ? "Read only" : "只读参考")
                      : item.defuses === true
                        ? (isEn ? "Addressed" : "正面应对")
                        : item.defuses === false
                          ? (isEn ? "Open blind spot" : "仍留盲区")
                          : (isEn ? "Custom move" : "自定义")}
                  </span>
                </div>

                <div className="jr-dual-grid">
                  <div className="jr-report-risk-box jr-zone-risk">
                    <p className="jr-report-box-label">
                      {isEn ? "Main risk likely hit" : "走这条路可能撞上的风险"}
                    </p>
                    <p className="jr-report-risk-title">{item.riskHeadline}</p>
                    {item.riskDetail && <p className="jr-report-risk-detail">{item.riskDetail}</p>}
                  </div>

                  <div className="jr-report-strategy-box jr-zone-strategy">
                    <div className="jr-report-strategy-head">
                      <p className="jr-report-box-label">
                        {item.kind === "choice"
                          ? (isEn ? "Your coping strategy" : "你选择的应对策略")
                          : (isEn ? "Lived reference" : "只读参考做法")}
                      </p>
                      {item.isCustom && (
                        <span className="jr-report-custom-pill">
                          {isEn ? "Custom move" : "自定义策略"}
                        </span>
                      )}
                    </div>
                    <p className="jr-report-strategy-title">
                      {resolveStrategyLabel(item) || (isEn ? "(Read lived accounts only)" : "（此站仅参照他人经历）")}
                    </p>
                    {item.payoffText && (
                      <div className="jr-payoff-pill">
                        <span className="jr-payoff-tag">
                          {isEn ? "Payoff / Buffer" : "可换取的回报 / 缓冲"}
                        </span>
                        <span className="jr-payoff-text">{item.payoffText}</span>
                      </div>
                    )}
                    {item.quote && item.provenance && (
                      <blockquote className="jr-report-quote">
                        <p className="jr-report-quote-text">「{item.quote}」</p>
                        <footer className="jr-report-quote-src">
                          {sourceCitationLabel(item.provenance, isEn)}{" "}
                          {item.provenance.url && (
                            <a
                              href={item.provenance.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="jr-cite-link"
                            >
                              {isEn ? "[link]" : "[链接]"}
                            </a>
                          )}
                        </footer>
                      </blockquote>
                    )}
                  </div>
                </div>

                {item.kind === "choice" && item.defuses === false && item.reasonText && (
                  <div className="jr-report-blindspot">
                    <span className="jr-report-blindspot-tag">
                      {isEn ? "Blind spot to watch" : "仍需留意的盲区"}
                    </span>
                    <span>{item.reasonText}</span>
                  </div>
                )}
                {item.kind === "choice" && item.defuses === true && item.reasonText && (
                  <p className="jr-report-covered-note">{item.reasonText}</p>
                )}
              </li>
            ))}
          </ol>

          <div className="jr-paper-foot">
            <p className="jr-paper-title">
              {isEn ? "Verified Zhihu summary sources" : "参考出处目录（知乎真实回答 / 评论摘要）"}
            </p>
            <ul className="jr-paper-sources">
              {sources.map((s, i) => (
                <li key={`ms-${i}`}>
                  {sourceCitationLabel(s, isEn)}{" "}
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="jr-cite-link">
                      {isEn ? "[link]" : "[链接]"}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <p className="jr-disclaimer">{disclaimer}</p>
            <div className="jr-modal-foot-cta">
              <Link
                href={searchHref}
                className="jr-btn jr-btn-primary"
                onClick={() => {
                  onBeforeNavigateToFilter?.();
                  onClose();
                }}
              >
                {isEn
                  ? "Bring my personal profile to Condition Filter →"
                  : "带着我的个人处境去建议筛选 →"}
              </Link>
              <button type="button" className="jr-btn jr-btn-ghost" onClick={onClose}>
                {isEn ? "Back to report summary" : "返回结果总览页"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
