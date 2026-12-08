"use client";

/**
 * 终局舞台（第三部分 · 三层递进结构）：
 *   第一层：全线风险与应对总结报告头图 + 一键切换另一大方向 + 复制报告 + 终点余地参考
 *   第二层：<TimelineFlowchart /> 时间线分支切换、回溯重选应对策略与平行对比
 *   第三层：逐站「风险 × 应对策略 × 盲区说明 × 知乎实证摘要」结构化拆解单
 */

import React, { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "./journey.css";
import type {
  ClosingModel,
  CompletedRunRecord,
  JourneyBundle,
  JourneyCompletion,
  ResolvedSource,
} from "./journey-schema";
import { displaySelectionLabel } from "./journey-schema";
import { JOURNEY_SHELL } from "./journey-content";
import type { CheckupBranchChoice } from "./checkup-schema";
import { sourceCitationLabel } from "./pre-mortem-evidence";
import {
  coverageSentence,
  deriveInitialJourneyContext,
  resolveStationCopy,
} from "./journey-engine";
import { TimelineFlowchart } from "./TimelineFlowchart";
import { PersonalReportModal, type ReportStepItem } from "./PersonalReportModal";
import { RehearsalTopbar } from "./RehearsalTopbar";
import { SpotlightTour } from "../xray/SpotlightTour";
import {
  PRE_MORTEM_SUMMARY_STEPS,
  TOUR_STORAGE_KEYS,
  hasSeenTour,
} from "../xray/tour-configs";

export interface JourneySummaryProps {
  model: ClosingModel;
  decision?: string;
  bundle?: JourneyBundle | null;
  completedRuns?: readonly CompletedRunRecord[];
  isEn: boolean;
  onReset: () => void;
  onReturnHome?: () => void;
  /** 同题再走一遍：传了才渲染主出口。 */
  onRehearse?: () => void;
  /** 点击图谱节点回到历史分叉重选 */
  onJumpToNode?: (targetStationId: string, runRecord: CompletedRunRecord) => void;
  /** 一键换走另一大方向（A 路 ↔ B 路）继续推演并对比 */
  onSwitchMainBranch?: (targetBranch: CheckupBranchChoice) => void;
  onRetry?: () => void;
  searchHref: string;
  onBeforeNavigateToFilter?: () => void;
}

const COPY = {
  zh: {
    sectionTitle: "逐站风险、应对策略与盲区拆解",
    riskHeading: "走这条路可能撞上的风险",
    strategyHeading: "你选择的应对策略",
    customTag: "自定义策略",
    blindspotHeading: "仍需留意的盲区",
    payoffHeading: "可换取的回报 / 缓冲",
    generateReport: "生成属于我自己的完整风险应对报告",
    goFilter: "带着我的个人处境去建议筛选 →",
    coveredNote: "该应对策略直接针对本节点核心隐患；实际推进时仍需结合个人条件核对执行前提。",
    readingNoteInline: "这一节点暂无预设策略选项，主要供参照过来人真实经历。",
    rowDefused: "正面应对",
    rowOpen: "仍留盲区",
    rowReading: "只读参考",
    rowUncored: "未标定",
    noChoice: "（此站仅参照他人经历，未选择预设策略）",
    paperTitle: "全线风险与应对总结报告",
    paperSubtitle: (n: number) => `共推演 ${n} 个时间节点`,
    sourcesTitle: "参考出处目录（知乎真实回答 / 评论摘要）",
    copy: "复制 Markdown 完整报告",
    copied: "已复制到剪贴板",
    copyManual: "已选中文本，请按 Ctrl+C",
    rehearse: "调整本线策略再走一遍",
    readingNote: (k: number) => `另有 ${k} 站仅呈现真实经历与观点，未设具体操作选项，不计入策略统计。`,
    uncoredNote: (k: number) => `有 ${k} 站为自定义或动态节点，暂无预设对账规则，不计入覆盖计数。`,
    disclaimer: "以上引文均逐字摘自知乎真实回答或评论摘要并附直达链接；本报告仅用于梳理可能遭遇的风险及常见应对方式，不做「谁对谁错」裁决，也不替你做决定。",
  },
  en: {
    sectionTitle: "Stage-by-Stage Risks, Coping Moves & Blind Spots",
    riskHeading: "Main risk likely hit here",
    strategyHeading: "Your selected coping strategy",
    customTag: "Custom move",
    blindspotHeading: "Blind spot to watch",
    payoffHeading: "Payoff / Buffer",
    generateReport: "Generate My Personal Risk & Coping Report",
    goFilter: "Bring my profile to Condition Filter →",
    coveredNote: "This coping move addresses this checkpoint's core pitfall; verify fit against your own constraints before acting.",
    readingNoteInline: "This stop carried lived accounts without structured moves.",
    rowDefused: "Covered",
    rowOpen: "Open gap",
    rowReading: "Read only",
    rowUncored: "Custom / Unscored",
    noChoice: "(Read lived accounts only at this stop)",
    paperTitle: "Route Risk & Coping Summary Report",
    paperSubtitle: (n: number) => `${n} timeline stages reviewed`,
    sourcesTitle: "Verified Zhihu summary sources",
    copy: "Copy Risk & Coping Report",
    copied: "Copied to clipboard",
    copyManual: "Selected — press Ctrl+C",
    rehearse: "Re-walk timeline & adjust moves",
    readingNote: (k: number) => `${k} stop(s) only carried stories without strategy moves — excluded from counts.`,
    uncoredNote: (k: number) => `${k} stop(s) were custom or live-generated without preset coverage rules.`,
    disclaimer: "Every quote links directly to its real Zhihu summary; this report maps potential risks and common coping strategies only — never verdicts or instructions.",
  },
} as const;

function SourceLine({ source, isEn }: { source: ResolvedSource; isEn: boolean }) {
  return (
    <span className="jr-summary-source">
      {sourceCitationLabel(source, isEn)}
      {" "}
      {source.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="jr-cite-link">
          {isEn ? "[link]" : "[链接]"}
        </a>
      ) : null}
    </span>
  );
}

type SummaryCopy = (typeof COPY)["zh"] | (typeof COPY)["en"];

function dedupe(sources: readonly ResolvedSource[]): ResolvedSource[] {
  const seen = new Set<string>();
  const out: ResolvedSource[] = [];
  for (const s of sources) {
    const key = `${s.sourceId}|${s.kind === "comment-summary" ? s.commentIndex : "summary"}|${s.url || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

type StepReportItem = ReportStepItem;

function buildStepReports(
  completion: JourneyCompletion,
  bundle: JourneyBundle | null | undefined,
  isEn: boolean,
): StepReportItem[] {
  const stationById = new Map((bundle?.stations || []).map((st) => [st.id, st]));
  const initialFlags = bundle ? deriveInitialJourneyContext(bundle, completion.firstPart).flags : [];
  const covById = new Map(completion.coverage.all.map((r) => [r.stationId, r]));

  return completion.visits.map((visit, idx) => {
    const station = stationById.get(visit.stationId);
    const copy = station ? resolveStationCopy(station, initialFlags) : null;
    const covRow = covById.get(visit.stationId);
    const timeLabel = visit.kind === "choice" ? visit.selection.timeLabel : visit.timeLabel;
    const riskHeadline = copy?.riskLabel || station?.risk.label || covRow?.riskLabel || timeLabel;
    const riskDetail = copy?.situation || station?.situation || null;

    if (visit.kind === "choice") {
      const chosenOption =
        station && station.mode === "choice"
          ? station.options.find((o) => o.id === visit.selection.optionId)
          : undefined;
      const payoffObj = covRow?.payoff ?? chosenOption?.payoff ?? null;
      return {
        stationId: visit.stationId,
        stepNumber: idx + 1,
        timeLabel,
        riskHeadline,
        riskDetail,
        kind: "choice",
        strategyLabel: displaySelectionLabel(visit.selection),
        isCustom: Boolean(visit.selection.isCustom),
        quote: visit.selection.provenance.quote,
        provenance: visit.selection.provenance,
        defuses: covRow?.defuses ?? null,
        reasonText: covRow?.reason ? (isEn ? covRow.reason.en : covRow.reason.zh) : null,
        payoffText: payoffObj ? (isEn ? payoffObj.en : payoffObj.zh) : null,
      };
    }

    const firstEvidence = visit.evidence[0] ?? visit.observedBehavior?.source ?? null;
    const refPayoff = visit.observedBehavior?.payoff ?? null;
    return {
      stationId: visit.stationId,
      stepNumber: idx + 1,
      timeLabel,
      riskHeadline,
      riskDetail,
      kind: "reading",
      strategyLabel: visit.observedBehavior?.label || "",
      isCustom: false,
      quote: firstEvidence ? firstEvidence.quote : null,
      provenance: firstEvidence,
      defuses: null,
      reasonText: null,
      payoffText: refPayoff ? (isEn ? refPayoff.en : refPayoff.zh) : null,
    };
  });
}

function buildPaperText(
  c: SummaryCopy,
  completion: JourneyCompletion,
  stepReports: readonly StepReportItem[],
  verdict: string,
  sources: readonly ResolvedSource[],
  isEn: boolean,
): string {
  const lines: string[] = [];
  const sep = isEn ? ": " : "：";
  const routeName = completion.firstPart.chosenBranchLabel || completion.firstPart.decision;
  lines.push(`${c.paperTitle}（${routeName} · ${c.paperSubtitle(completion.actualStationCount)}）`);
  lines.push(verdict);
  if (completion.firstPart.xrayMemory?.conditionSummary) {
    lines.push(
      `${isEn ? "Imported Suggestion Filter profile: " : "导入建议筛选处境："}${completion.firstPart.xrayMemory.conditionSummary}`,
    );
  }
  if (completion.firstPart.selections.length > 0) {
    lines.push(
      `${isEn ? "Personal profile: " : "个人前置处境："}${completion.firstPart.selections
        .map((s) => `${s.prompt} -> ${s.option}`)
        .join(" | ")}`,
    );
  }
  lines.push("");
  for (const item of stepReports) {
    lines.push(`[${isEn ? `Stage ${item.stepNumber}` : `第 ${item.stepNumber} 步`}] ${item.timeLabel}`);
    lines.push(`- ${c.riskHeading}${sep}${item.riskHeadline}${item.riskDetail ? ` —— ${item.riskDetail}` : ""}`);
    if (item.kind === "choice") {
      lines.push(`- ${c.strategyHeading}${sep}${item.strategyLabel}${item.isCustom ? `（${c.customTag}）` : ""}`);
      if (item.payoffText) {
        lines.push(`- ${c.payoffHeading}${sep}${item.payoffText}`);
      }
      if (item.quote && item.provenance) {
        lines.push(`  「${item.quote}」 —— ${sourceCitationLabel(item.provenance, isEn)}`);
      }
      if (item.defuses === false && item.reasonText) {
        lines.push(`- ${c.blindspotHeading}${sep}${item.reasonText}`);
      } else if (item.defuses === true && item.reasonText) {
        lines.push(`- ${c.rowDefused}${sep}${item.reasonText}`);
      }
    } else {
      lines.push(`- ${c.noChoice}`);
    }
    lines.push("");
  }
  lines.push(`${c.sourcesTitle}${sep}`);
  for (const s of sources) lines.push(`- ${sourceCitationLabel(s, isEn)}${s.url ? ` ${s.url}` : ""}`);
  lines.push("");
  lines.push(c.disclaimer);
  return lines.join("\n");
}

export function JourneySummary({
  model,
  decision,
  bundle,
  completedRuns = [],
  isEn,
  onReset,
  onReturnHome,
  onRehearse,
  onJumpToNode,
  onSwitchMainBranch,
  onRetry,
  searchHref,
  onBeforeNavigateToFilter,
}: JourneySummaryProps) {
  const uiLocale: "zh" | "en" = isEn ? "en" : "zh";
  const shell = JOURNEY_SHELL[uiLocale];
  const c = COPY[uiLocale];

  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [summaryTourOpen, setSummaryTourOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(true);
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const completed = model.kind === "completed" ? model.completion : null;

  // 终局仅完整态自动播放一次 3 步聚光；打开个人报告弹窗或离开完整态时让位
  React.useEffect(() => {
    if (!completed || reportModalOpen) {
      setSummaryTourOpen(false);
      return;
    }
    if (hasSeenTour(TOUR_STORAGE_KEYS.summary)) return;
    const timer = window.setTimeout(() => {
      if (!hasSeenTour(TOUR_STORAGE_KEYS.summary)) {
        setSummaryTourOpen(true);
      }
    }, 550);
    return () => window.clearTimeout(timer);
  }, [completed, reportModalOpen]);

  const otherBranches = useMemo<readonly CheckupBranchChoice[]>(() => {
    const choices = completed?.firstPart.branchChoices;
    if (!choices || choices.length < 2) return [];
    const activeId = completed?.firstPart.chosenBranch || choices[0]?.id;
    return choices.filter((c) => c.id !== activeId);
  }, [completed]);
  const alternateBranch = otherBranches[0] ?? null;

  const sources = useMemo(() => {
    if (!completed) return [];
    const list: ResolvedSource[] = [];
    for (const visit of completed.visits) {
      if (visit.kind === "choice") list.push(visit.selection.provenance);
      else {
        for (const e of visit.evidence) list.push(e);
        if (visit.observedBehavior) list.push(visit.observedBehavior.source);
      }
    }
    return dedupe(list);
  }, [completed]);

  const verdict = useMemo(() => {
    if (!completed) return "";
    return coverageSentence(completed.coverage, uiLocale);
  }, [completed, uiLocale]);

  const stepReports = useMemo(() => {
    if (!completed) return [];
    return buildStepReports(completed, bundle, isEn);
  }, [completed, bundle, isEn]);

  const flash = useCallback((next: "copied" | "manual") => {
    setCopyState(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState("idle"), 2000);
  }, []);

  const handleCopy = useCallback(async () => {
    if (!completed) return;
    const text = buildPaperText(c, completed, stepReports, verdict, sources, isEn);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        flash("copied");
        return;
      }
    } catch {
      /* fall back */
    }
    const node = paperRef.current;
    if (node && typeof window !== "undefined" && window.getSelection) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    flash("manual");
  }, [completed, c, stepReports, verdict, sources, isEn, flash]);

  const topic = decision || (model.kind === "completed" ? model.completion.firstPart.decision : "");
  const handleBackHome = onReturnHome ?? onReset;

  if (model.kind === "questions-only") {
    return (
      <>
        <RehearsalTopbar decision={topic} isEn={isEn} onBack={handleBackHome} />
        <div className="jr-summary" data-summary-kind="questions-only">
          <h1 className="jr-summary-title">{shell.closingTitle}</h1>
          <p className="jr-summary-note">{shell.questionsOnly}</p>
          <div className="jr-summary-exits">
            <button type="button" className="jr-btn jr-btn-primary" onClick={handleBackHome}>
              {isEn ? "Back & try another decision" : "返回重换一题"}
            </button>
            <Link href={searchHref} className="jr-btn jr-btn-ghost">
              {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (model.kind === "insufficient") {
    const reasons: Record<string, { zh: string; en: string }> = {
      "search-empty": { zh: "这次没有检索到可用的知乎摘要。", en: "No usable Zhihu summaries were found." },
      quota: { zh: "检索额度暂时不可用。", en: "The retrieval quota is unavailable right now." },
      network: { zh: "这次没能连上检索服务。", en: "The retrieval service could not be reached." },
      "invalid-content": { zh: "没有拿到能通过逐字核验的站。", en: "No station passed verbatim verification." },
      deadline: { zh: "这一次没能在等待时间内准备好。", en: "The stops were not ready within the wait." },
    };
    const detail = reasons[model.reason] || reasons.deadline;
    return (
      <>
        <RehearsalTopbar decision={topic} isEn={isEn} onBack={handleBackHome} />
        <div className="jr-summary" data-summary-kind="insufficient">
          <h1 className="jr-summary-title">{shell.closingTitle}</h1>
          <p className="jr-summary-note">{shell.insufficient}</p>
          <p className="jr-summary-detail">{isEn ? detail.en : detail.zh}</p>
          <div className="jr-summary-exits">
            {onRetry && <button type="button" className="jr-btn jr-btn-primary" onClick={onRetry}>{shell.retry}</button>}
            <button
              type="button"
              className={onRetry ? "jr-btn jr-btn-ghost" : "jr-btn jr-btn-primary"}
              onClick={handleBackHome}
            >
              {isEn ? "Back & try another decision" : "返回重换一题"}
            </button>
            <Link href={searchHref} className="jr-btn jr-btn-ghost">
              {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
            </Link>
          </div>
        </div>
      </>
    );
  }

  const completion = model.completion;
  const cov = completion.coverage;
  const rowMark = (item: StepReportItem) => {
    if (item.kind === "reading") return c.rowReading;
    return item.defuses === true ? c.rowDefused : item.defuses === false ? c.rowOpen : c.rowUncored;
  };
  const routeBadge = completion.firstPart.chosenBranchLabel || completion.firstPart.decision;
  const coverageRatioPct = cov.counted > 0 ? Math.round((cov.defused / cov.counted) * 100) : 0;

  return (
    <>
      <RehearsalTopbar
        decision={topic}
        isEn={isEn}
        onBack={handleBackHome}
        onOpenTour={() => setSummaryTourOpen(true)}
      />
      <div
        className="jr-summary jr-summary-v2 jr-summary-game"
      data-summary-kind="completed"
      data-stations={completion.actualStationCount}
      data-counted={cov.counted}
      data-open={cov.open.length}
    >
      {/* ① 第一层：双核总览驾驶舱（左：风险与处境匹配度表盘 / 右：报告导出与建议筛选深挖） */}
      <section className="jr-report-hero jr-cockpit" aria-label={shell.closingTitle}>
        <div className="jr-cockpit-left">
          <div className="jr-report-top">
            <span className="jr-report-route-pill">{routeBadge}</span>
          </div>
          <h1 className="jr-report-title">{shell.closingTitle}</h1>

          {(completion.firstPart.selections.length > 0 || (completion.firstPart.xrayMemory?.items.length ?? 0) > 0) && (
            <div className="jr-checkup-badges">
              {completion.firstPart.xrayMemory?.items.slice(0, 3).map((item, idx) => (
                <span key={`xr-${idx}`} className="jr-checkup-pill">
                  <span className="jr-checkup-pill-k">{isEn ? "Filter" : "筛选"}</span>
                  <strong>{item.label}{isEn ? ": " : "："}{item.valueLabel}</strong>
                </span>
              ))}
              {completion.firstPart.selections.map((sel, idx) => (
                <span key={`chk-${idx}`} className="jr-checkup-pill">
                  <span className="jr-checkup-pill-k">Q{idx + 1}</span>
                  <strong>{sel.option}</strong>
                </span>
              ))}
            </div>
          )}

          {/* 动态红绿对账进度条 + 强对比计数徽章 */}
          <div className="jr-cov-box">
            <div className="jr-cov-summary-badges">
              {cov.counted === 0 ? (
                <span className="jr-badge-neutral">
                  {isEn ? "No preset blind-spot counts in this run" : "本轮暂无预设盲区计数"}
                </span>
              ) : (
                <>
                  <span className="jr-badge-safe">
                    {isEn ? `Addressed ${cov.defused}` : `正面应对 ${cov.defused} 项`}
                  </span>
                  <span className={cov.open.length > 0 ? "jr-badge-danger" : "jr-badge-safe"}>
                    {cov.open.length > 0
                      ? (isEn ? `Open blind spots ${cov.open.length}` : `仍留盲区 ${cov.open.length} 项`)
                      : (isEn ? "All checkpoint risks addressed" : "本线节点盲区已全部正面应对")}
                  </span>
                </>
              )}
            </div>
            {cov.counted > 0 && (
              <div className="jr-cov-track" aria-hidden="true">
                <div
                  className="jr-cov-fill"
                  style={{ width: `${coverageRatioPct}%` }}
                />
              </div>
            )}
          </div>
        </div>

        <div className="jr-cockpit-right" data-summary-tour="cockpit">
          <p className="jr-cockpit-eyebrow">
            {isEn ? "YOUR PERSONAL REPORT & NEXT STEP" : "报告归档与跨页核验"}
          </p>
          <button
            type="button"
            className="jr-btn jr-btn-report-cta"
            onClick={() => setReportModalOpen(true)}
          >
            {c.generateReport}
          </button>

          <Link
            href={searchHref}
            className="jr-btn jr-btn-filter-bridge"
            onClick={() => onBeforeNavigateToFilter?.()}
          >
            {c.goFilter}
          </Link>

          {otherBranches.length > 0 && onSwitchMainBranch && otherBranches.map((branch) => {
            const walked = completedRuns.some((r) => r.chosenBranch === branch.id);
            return (
              <button
                key={branch.id}
                type="button"
                className="jr-btn jr-btn-ghost jr-summary-switch-branch"
                data-switch-branch={branch.id}
                onClick={() => onSwitchMainBranch(branch)}
              >
                {isEn
                  ? `${walked ? "Revisit" : "Switch timeline"}: ${branch.label}`
                  : `${walked ? "重走对比" : (otherBranches.length > 1 ? "换看路线" : "换走另一大方向")}：${branch.label}`}
              </button>
            );
          })}
        </div>
      </section>

      {/* ② 第二层：可交互时间线切换与回溯对照（默认折叠） */}
      <TimelineFlowchart
        bundle={bundle ?? null}
        completion={completion}
        completedRuns={completedRuns}
        isEn={isEn}
        onJumpToNode={onJumpToNode}
        alternateBranch={alternateBranch}
        otherBranches={otherBranches}
        onSwitchMainBranch={onSwitchMainBranch}
      />

      {/* ③ 第三层：按时间顺序「左红危 × 右绿策回报」厚卡拆解单（可折叠） + 可折叠参考出处目录 */}
      <div className="jr-paper jr-report-sheet" ref={paperRef} data-summary-tour="breakdown">
        <div className="jr-report-sheet-head" data-collapsed={!stepsOpen ? "true" : "false"}>
          <h2 className="jr-report-section-title">{c.sectionTitle}</h2>
          <div className="jr-report-sheet-controls">
            <span className="jr-report-section-sub">{c.paperSubtitle(completion.actualStationCount)}</span>
            <button
              type="button"
              className="jr-collapse-btn"
              aria-expanded={stepsOpen}
              onClick={() => setStepsOpen((v) => !v)}
            >
              <span>{stepsOpen ? (isEn ? "Collapse" : "收起") : (isEn ? "Expand" : "展开")}</span>
              <svg
                className="jr-collapse-chevron"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="4 6 8 10 12 6" />
              </svg>
            </button>
          </div>
        </div>

        {stepsOpen && (
          <ol className="jr-report-list jr-collapse-body">
            {stepReports.map((item) => (
              <li
                className="jr-report-step jr-dual-card"
                key={`rep-${item.stationId}-${item.stepNumber}`}
                data-status={item.kind === "reading" ? "reading" : String(item.defuses)}
                style={{ ["--jr-stagger" as string]: `${Math.min(item.stepNumber - 1, 8) * 70}ms` }}
              >
                <div className="jr-report-step-head">
                  <span className="jr-report-step-time">
                    <span className="jr-report-step-idx">0{item.stepNumber}</span>
                    {item.timeLabel}
                  </span>
                  <span className="jr-report-status-badge" data-status={item.kind === "reading" ? "reading" : String(item.defuses)}>
                    {rowMark(item)}
                  </span>
                </div>

                <div className="jr-dual-grid">
                  {/* 左列：红危（突出该站必撞隐患 + 加粗红字标题） */}
                  <div className="jr-report-risk-box jr-zone-risk">
                    <p className="jr-report-box-label">{c.riskHeading}</p>
                    <p className="jr-report-risk-title">{item.riskHeadline}</p>
                    {item.riskDetail && <p className="jr-report-risk-detail">{item.riskDetail}</p>}
                  </div>

                  {/* 右列：绿策与定性回报（应对策略 + 绿字定性回报 + 知乎实证引文） */}
                  {item.kind === "choice" ? (
                    <div className="jr-report-strategy-box jr-zone-strategy">
                      <div className="jr-report-strategy-head">
                        <p className="jr-report-box-label">{c.strategyHeading}</p>
                        {item.isCustom && <span className="jr-report-custom-pill">{c.customTag}</span>}
                      </div>
                      <p className="jr-report-strategy-title">{item.strategyLabel}</p>
                      {item.payoffText && (
                        <div className="jr-payoff-pill">
                          <span className="jr-payoff-tag">{c.payoffHeading}</span>
                          <span className="jr-payoff-text">{item.payoffText}</span>
                        </div>
                      )}
                      {item.quote && item.provenance && (
                        <blockquote className="jr-report-quote">
                          <p className="jr-report-quote-text">「{item.quote}」</p>
                          <footer className="jr-report-quote-src">
                            <SourceLine source={item.provenance} isEn={isEn} />
                          </footer>
                        </blockquote>
                      )}
                    </div>
                  ) : (
                    <div className="jr-report-strategy-box jr-report-strategy-reading jr-zone-strategy">
                      <p className="jr-report-box-label">{c.readingNoteInline}</p>
                      {item.strategyLabel && <p className="jr-report-strategy-title">{item.strategyLabel}</p>}
                      {item.payoffText && (
                        <div className="jr-payoff-pill">
                          <span className="jr-payoff-tag">{c.payoffHeading}</span>
                          <span className="jr-payoff-text">{item.payoffText}</span>
                        </div>
                      )}
                      {item.quote && item.provenance && (
                        <blockquote className="jr-report-quote">
                          <p className="jr-report-quote-text">「{item.quote}」</p>
                          <footer className="jr-report-quote-src">
                            <SourceLine source={item.provenance} isEn={isEn} />
                          </footer>
                        </blockquote>
                      )}
                    </div>
                  )}
                </div>

                {item.kind === "choice" && item.defuses === false && item.reasonText && (
                  <div className="jr-report-blindspot">
                    <span className="jr-report-blindspot-tag">{c.blindspotHeading}</span>
                    <span>{item.reasonText}</span>
                  </div>
                )}
                {item.kind === "choice" && item.defuses === true && item.reasonText && (
                  <p className="jr-report-covered-note">
                    {item.reasonText}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}

        <div className="jr-paper-foot" data-no-steps={!stepsOpen ? "true" : "false"}>
          <div className="jr-foot-toggle-head">
            <p className="jr-paper-title">
              {c.sourcesTitle}
              {sources.length > 0 ? ` (${sources.length})` : ""}
            </p>
            <button
              type="button"
              className="jr-collapse-btn"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((v) => !v)}
            >
              <span>{sourcesOpen ? (isEn ? "Collapse" : "收起") : (isEn ? "Expand" : "展开")}</span>
              <svg
                className="jr-collapse-chevron"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="4 6 8 10 12 6" />
              </svg>
            </button>
          </div>
          {sourcesOpen && (
            <div className="jr-collapse-body">
              {sources.length > 0 && (
                <ul className="jr-paper-sources jr-foot-sources-list">
                  {sources.map((s, i) => (
                    <li key={`s-${i}`}><SourceLine source={s} isEn={isEn} /></li>
                  ))}
                </ul>
              )}
              {(cov.readingCount > 0 || cov.unevaluated.length > 0) && (
                <p className="jr-paper-note">
                  {cov.readingCount > 0 ? c.readingNote(cov.readingCount) : ""}
                  {cov.readingCount > 0 && cov.unevaluated.length > 0 ? " " : ""}
                  {cov.unevaluated.length > 0 ? c.uncoredNote(cov.unevaluated.length) : ""}
                </p>
              )}
              <p className="jr-disclaimer">{c.disclaimer}</p>
            </div>
          )}
        </div>
      </div>

      <div className="jr-summary-exits jr-summary-actions">
        <button
          type="button"
          className="jr-btn jr-btn-primary"
          onClick={() => setReportModalOpen(true)}
        >
          {c.generateReport}
        </button>
        {onRehearse && (
          <button
            type="button"
            className="jr-btn jr-btn-ghost"
            onClick={onRehearse}
          >
            {c.rehearse}
          </button>
        )}
        <Link
          href={searchHref}
          className="jr-btn jr-btn-text"
          onClick={() => onBeforeNavigateToFilter?.()}
        >
          {c.goFilter}
        </Link>
      </div>

      <PersonalReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        isEn={isEn}
        completion={completion}
        stepReports={stepReports}
        sources={sources}
        copyState={copyState}
        onCopyMarkdown={() => { void handleCopy(); }}
        searchHref={searchHref}
        onBeforeNavigateToFilter={onBeforeNavigateToFilter}
      />

      <SpotlightTour
        open={Boolean(completed) && summaryTourOpen && !reportModalOpen}
        steps={PRE_MORTEM_SUMMARY_STEPS}
        storageKey={TOUR_STORAGE_KEYS.summary}
        ariaLabelZh="决策推演终局引导"
        ariaLabelEn="Decision rehearsal summary guide"
        finishLabelZh="开始核对"
        finishLabelEn="Start reviewing"
        onClose={() => setSummaryTourOpen(false)}
      />
    </div>
    </>
  );
}
