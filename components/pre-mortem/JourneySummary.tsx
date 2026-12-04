"use client";

/**
 * 终局舞台（第三部分 · 三层递进结构）：
 *   第一层：本条时间线「落点结局局面卡」+ 图鉴解锁进度 + 终点三枚定性筹码定格
 *   第二层：<TimelineFlowchart /> 可交互分叉时间线图谱（点击任意节点直跳重选 + 平行对照）
 *   第三层：既有风险覆盖对账单 + 知乎真实出处账本 + 一键复制与打印适配
 */

import React, { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "./journey.css";
import type {
  ChipKey,
  ChipLevel,
  ClosingModel,
  CompletedRunRecord,
  JourneyBundle,
  JourneyCompletion,
  ResolvedSource,
  StationVisit,
} from "./journey-schema";
import { JOURNEY_SHELL } from "./journey-content";
import { sourceCitationLabel } from "./pre-mortem-evidence";
import { coverageSentence } from "./journey-engine";
import { TimelineFlowchart } from "./TimelineFlowchart";

export interface JourneySummaryProps {
  model: ClosingModel;
  bundle?: JourneyBundle | null;
  completedRuns?: readonly CompletedRunRecord[];
  isEn: boolean;
  onReset: () => void;
  /** 同题再走一遍：传了才渲染主出口。 */
  onRehearse?: () => void;
  /** 点击图谱节点回到历史分叉重选 */
  onJumpToNode?: (targetStationId: string, runRecord: CompletedRunRecord) => void;
  onRetry?: () => void;
  searchHref: string;
}

const COPY = {
  zh: {
    ledgerTitle: "风险覆盖对账与出处账本",
    rowDefused: "算过了",
    rowOpen: "没算过",
    rowReading: "只读站",
    rowUncored: "未评估",
    pointLabel: "还敞着的那一处：",
    openReasonPrefix: "没碰到：",
    risksStill: "哪怕提前算过，这些关卡往后多半还是会迎面碰上",
    allDefusedNote: "算在先不保准这一趟就轻松，只说明真迎面撞上时你心里有数。",
    noneSentence: "这一趟还没有能算进账里的选择。",
    oneSentence: "走到头回头看，这一处之前还没算过。",
    manySentence: (n: number, m: number) => `走过这 ${n} 关，还剩 ${m} 关之前没真正算过。`,
    allSentence: (n: number) => `这 ${n} 道关口，你都提前盘算过了。`,
    readingNote: (k: number) => `有 ${k} 站只看到经历与看法，没有现成做法可算，不计入。`,
    uncoredNote: (k: number) => `有 ${k} 站的内容还没标定，不计入。`,
    noChoice: "（这一站只听别人讲）",
    paperTitle: "一趟推演单",
    paperSubtitle: (n: number) => `亲历过的 ${n} 个路口`,
    sourcesTitle: "参考出处",
    copy: "复制这段留底",
    copied: "已复制到剪贴板",
    copyManual: "已选中，按 Ctrl+C",
    rehearse: "换个走法，再过一遍",
    disclaimer: "以上引文均来自真实回答/评论摘要并附出处；推演结局仅为高概率局面切片，不替你拍板，也不预言命运。",
  },
  en: {
    ledgerTitle: "Risk Coverage & Source Ledger",
    rowDefused: "Counted in",
    rowOpen: "Left open",
    rowReading: "Read only",
    rowUncored: "Not graded",
    pointLabel: "Still unguarded:",
    openReasonPrefix: "Missed spot: ",
    risksStill: "Even when planned ahead, these moments still arrive in real life",
    allDefusedNote: "Counting them upfront never promises an easy ride — it only means you will not be caught off guard.",
    noneSentence: "Nothing countable showed up in this walkthrough.",
    oneSentence: "Looking back, this one spot was never counted in.",
    manySentence: (n: number, m: number) => `Across ${n} stops, ${m} still remained uncounted in.`,
    allSentence: (n: number) => `All ${n} crossroads, you already counted in.`,
    readingNote: (k: number) => `${k} stop(s) only carried stories without a clear move — not counted.`,
    uncoredNote: (k: number) => `${k} stop(s) were not graded yet — not counted.`,
    noChoice: "(just listened at this stop)",
    paperTitle: "Walkthrough sheet",
    paperSubtitle: (n: number) => `${n} stops walked`,
    sourcesTitle: "Verified sources",
    copy: "Copy sheet",
    copied: "Copied",
    copyManual: "Selected — press Ctrl+C",
    rehearse: "Try another turn, walk again",
    disclaimer: "Every quote links to its real summary source; scenario outcomes show plausible patterns only, not fate or verdicts.",
  },
} as const;

function chipSummaryText(key: ChipKey, level: ChipLevel, family: "resource" | "general", isEn: boolean): { k: string; v: string } {
  if (isEn) {
    const k = key === "runway" ? (family === "general" ? "Bond Margin" : "Runway")
      : key === "window" ? (family === "general" ? "Exit Room" : "Pivot Room")
      : "Stamina";
    const v = level === "wide" ? (key === "stamina" ? "Steady" : "Open")
      : level === "tight" ? (key === "stamina" ? "Strained" : "Tight")
      : (key === "stamina" ? "Drained" : "Depleted");
    return { k, v };
  }
  const k = key === "runway" ? (family === "general" ? "关系余地" : "现金余地")
    : key === "window" ? (family === "general" ? "转身余地" : "回旋窗口")
    : "心力余量";
  const v = level === "wide" ? (key === "stamina" ? "平稳" : "尚宽")
    : level === "tight" ? (key === "stamina" ? "紧绷" : "吃紧")
    : (key === "stamina" ? "耗竭" : "见底");
  return { k, v };
}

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
    const key = `${s.sourceId}|${s.kind === "comment-summary" ? s.commentIndex : -1}|${s.quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

function buildPaperText(
  c: SummaryCopy,
  completion: JourneyCompletion,
  verdict: string,
  sources: readonly ResolvedSource[],
  isEn: boolean,
): string {
  const cov = completion.coverage;
  const lines: string[] = [];
  lines.push(`${c.paperTitle} · ${c.paperSubtitle(completion.actualStationCount)}`);
  if (completion.outcomeSlice) {
    lines.push(`${completion.outcomeSlice.tag}｜${completion.outcomeSlice.title}`);
    lines.push(completion.outcomeSlice.summary);
  }
  lines.push("");
  lines.push(verdict);
  if (cov.open.length > 0) {
    for (const row of cov.open) lines.push(`${row.timeLabel} · ${row.riskLabel}`);
  }
  if (cov.open.length === 0 && cov.counted > 0) {
    for (const r of cov.risks) lines.push(`${r.timeLabel} · ${r.riskLabel}（${c.risksStill}）`);
  }
  lines.push("");
  for (const row of cov.all) {
    lines.push(`${row.timeLabel}  ${row.optionLabel}`);
  }
  for (const visit of completion.visits) {
    if (visit.kind === "reading") lines.push(`${visit.timeLabel}  ${c.rowReading}`);
  }
  lines.push("");
  lines.push(`${c.sourcesTitle}：`);
  for (const s of sources) lines.push(`- ${sourceCitationLabel(s, isEn)}`);
  lines.push("");
  lines.push(c.disclaimer);
  return lines.join("\n");
}

export function JourneySummary({
  model,
  bundle,
  completedRuns = [],
  isEn,
  onReset,
  onRehearse,
  onJumpToNode,
  onRetry,
  searchHref,
}: JourneySummaryProps) {
  const uiLocale: "zh" | "en" = isEn ? "en" : "zh";
  const shell = JOURNEY_SHELL[uiLocale];
  const c = COPY[uiLocale];

  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const paperRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const completed = model.kind === "completed" ? model.completion : null;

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

  const flash = useCallback((next: "copied" | "manual") => {
    setCopyState(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState("idle"), 2000);
  }, []);

  const handleCopy = useCallback(async () => {
    if (!completed) return;
    const text = buildPaperText(c, completed, verdict, sources, isEn);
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
  }, [completed, c, verdict, sources, isEn, flash]);

  if (model.kind === "questions-only") {
    return (
      <div className="jr-summary" data-summary-kind="questions-only">
        <h1 className="jr-summary-title">{shell.closingTitle}</h1>
        <p className="jr-summary-note">{shell.questionsOnly}</p>
        <div className="jr-summary-exits">
          <button type="button" className="jr-btn jr-btn-ghost" onClick={onReset}>{shell.backToStart}</button>
          <Link href={searchHref} className="jr-btn jr-btn-primary">
            {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
          </Link>
        </div>
      </div>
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
      <div className="jr-summary" data-summary-kind="insufficient">
        <h1 className="jr-summary-title">{shell.closingTitle}</h1>
        <p className="jr-summary-note">{shell.insufficient}</p>
        <p className="jr-summary-detail">{isEn ? detail.en : detail.zh}</p>
        <div className="jr-summary-exits">
          {onRetry && <button type="button" className="jr-btn jr-btn-primary" onClick={onRetry}>{shell.retry}</button>}
          <button type="button" className="jr-btn jr-btn-ghost" onClick={onReset}>{shell.backToStart}</button>
        </div>
      </div>
    );
  }

  const completion = model.completion;
  const cov = completion.coverage;
  const outcome = completion.outcomeSlice;
  const finalChips = completion.finalChips;
  const totalEndings = bundle?.endings?.length || 0;
  const unlockedCount = useMemo(() => {
    const ids = new Set<string>();
    for (const r of completedRuns) if (r.endingId) ids.add(r.endingId);
    if (outcome?.id) ids.add(outcome.id);
    return ids.size;
  }, [completedRuns, outcome]);

  const readingVisits = completion.visits.filter((v): v is Extract<StationVisit, { kind: "reading" }> => v.kind === "reading");
  const rowMark = (defuses: boolean | null) =>
    defuses === true ? c.rowDefused : defuses === false ? c.rowOpen : c.rowUncored;
  const copyLabel = copyState === "copied" ? c.copied : copyState === "manual" ? c.copyManual : c.copy;

  return (
    <div
      className="jr-summary jr-summary-v2 jr-summary-game"
      data-summary-kind="completed"
      data-stations={completion.actualStationCount}
      data-counted={cov.counted}
      data-open={cov.open.length}
    >
      {/* ① 第一层：落点结局局面卡 */}
      {outcome && (
        <section className="jr-outcome-card" aria-label={isEn ? "Timeline outcome slice" : "本条时间线落点局面"}>
          <div className="jr-outcome-top">
            <span className="jr-outcome-tag">{outcome.tag}</span>
            {totalEndings > 0 && (
              <span className="jr-outcome-gallery-count">
                {isEn
                  ? `Simulated ${unlockedCount} / ${totalEndings} possible paths`
                  : `已推演 ${unlockedCount} / ${totalEndings} 种可能走向`}
              </span>
            )}
          </div>
          <h1 className="jr-outcome-title">{outcome.title}</h1>
          <p className="jr-outcome-summary">{outcome.summary}</p>
          {outcome.foreshadowNote && (
            <p className="jr-outcome-foreshadow">
              <span className="jr-outcome-foreshadow-label">{isEn ? "Causality echo: " : "因果伏笔："}</span>
              {outcome.foreshadowNote}
            </p>
          )}
          {finalChips && (
            <div className="jr-outcome-chips">
              {(["runway", "window", "stamina"] as const).map((k) => {
                const pair = chipSummaryText(k, finalChips[k], completion.firstPart.family, isEn);
                return (
                  <span key={k} className="jr-hud-chip" data-level={finalChips[k]}>
                    <span className="jr-hud-k">{pair.k}</span>
                    <span className="jr-hud-v">{pair.v}</span>
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ② 第二层：《底特律 / 隐形守护者》式可交互分叉时间线图谱 + 平行对照 */}
      <TimelineFlowchart
        bundle={bundle ?? null}
        completion={completion}
        completedRuns={completedRuns}
        isEn={isEn}
        onJumpToNode={onJumpToNode}
      />

      {/* ③ 第三层：既有「风险覆盖对账单与知乎出处底账」完整保留 */}
      <div className="jr-paper" ref={paperRef}>
        <h2 className="jr-verdict">{verdict}</h2>

        {cov.open.length > 0 && (
          <div className="jr-verdict-point">
            {cov.open.map((row) => (
              <p className="jr-verdict-point-row" key={`p-${row.stationId}`}>
                <span className="jr-verdict-point-name">{row.timeLabel} · {row.riskLabel}</span>
                {row.reason && (
                  <span className="jr-verdict-point-reason">
                    {c.openReasonPrefix}{isEn ? row.reason.en : row.reason.zh}
                  </span>
                )}
              </p>
            ))}
          </div>
        )}

        {cov.counted > 0 && cov.open.length === 0 && (
          <div className="jr-verdict-point">
            <p className="jr-verdict-point-note">{c.allDefusedNote}</p>
            <ul className="jr-risk-list">
              {cov.risks.map((r) => (
                <li className="jr-risk-item" key={`r-${r.stationId}`}>
                  {r.timeLabel} · {r.riskLabel}
                </li>
              ))}
            </ul>
            <p className="jr-verdict-point-note">{c.risksStill}</p>
          </div>
        )}

        <p className="jr-ledger-title">{c.ledgerTitle}</p>
        <ul className="jr-ledger">
          {cov.all.map((row) => (
            <li className="jr-ledger-row" key={`l-${row.stationId}`} data-defuses={String(row.defuses)}>
              <span className="jr-ledger-mark">{rowMark(row.defuses)}</span>
              <span className="jr-ledger-time">{row.timeLabel}</span>
              <span className="jr-ledger-choice">{row.optionLabel}</span>
              <span className="jr-ledger-why">
                {row.reason ? (isEn ? row.reason.en : row.reason.zh) : ""}
              </span>
            </li>
          ))}
          {readingVisits.map((visit) => (
            <li className="jr-ledger-row" key={`lr-${visit.stationId}`} data-defuses="reading">
              <span className="jr-ledger-mark">{c.rowReading}</span>
              <span className="jr-ledger-time">{visit.timeLabel}</span>
              <span className="jr-ledger-choice">{c.noChoice}</span>
              <span className="jr-ledger-why" />
            </li>
          ))}
        </ul>

        <div className="jr-paper-foot">
          <p className="jr-paper-title">{c.paperTitle} · {c.paperSubtitle(completion.actualStationCount)}</p>
          {sources.length > 0 && (
            <>
              <p className="jr-paper-sub">{c.sourcesTitle}</p>
              <ul className="jr-paper-sources">
                {sources.map((s, i) => (
                  <li key={`s-${i}`}><SourceLine source={s} isEn={isEn} /></li>
                ))}
              </ul>
            </>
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
      </div>

      <div className="jr-summary-exits jr-summary-actions">
        {onRehearse && (
          <button type="button" className="jr-btn jr-btn-primary" onClick={onRehearse}>
            {c.rehearse}
          </button>
        )}
        <button type="button" className="jr-btn jr-btn-ghost jr-summary-copy" onClick={() => { void handleCopy(); }}>
          {copyLabel}
        </button>
        <Link href={searchHref} className="jr-btn jr-btn-text">
          {uiLocale === "en" ? "See what others say →" : "看看别人怎么说 →"}
        </Link>
        <button type="button" className="jr-btn jr-btn-text" onClick={onReset}>
          {shell.backToStart}
        </button>
      </div>
    </div>
  );
}
