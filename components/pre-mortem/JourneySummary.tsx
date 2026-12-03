"use client";

/**
 * 结论页（第三部分，方案书 v1）：
 *   ① 一句加粗结论 → ② 点名那条没算过的 → ③ 三行对账 → ④ 纸感区块（可复制/可打印）
 *   → ⑤ 出处与合规 → ⑥ 出口（再走一遍 / 看别人怎么说 / 回到开头）
 *
 * 全部依据来自 completion.coverage，**不在这里重算、也不回查 bundle**。
 * questions-only 与 insufficient 两个分支保持原样（它们不是结论，是缺口说明）。
 */

import React, { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "./journey.css";
import type { ClosingModel, JourneyCompletion, JourneyCoverage, ResolvedSource, StationVisit } from "./journey-schema";
import { JOURNEY_SHELL } from "./journey-content";
import { sourceCitationLabel } from "./pre-mortem-evidence";
import { coverageSentence } from "./journey-engine";

export interface JourneySummaryProps {
  model: ClosingModel;
  isEn: boolean;
  onReset: () => void;
  /** 同题再走一遍：传了才渲染主出口。 */
  onRehearse?: () => void;
  onRetry?: () => void;
  searchHref: string;
}

/* ── 文案（本页专用；不进 JOURNEY_SHELL，避免污染第二部分的壳文案）── */

const COPY = {
  zh: {
    ledgerTitle: "一路走过的账本",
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
    disclaimer: "以上引文均来自真实回答/评论摘要并附出处；不替你拍板，也不预言结局。",
  },
  en: {
    ledgerTitle: "Ledger across the stops",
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
    disclaimer: "Every quote links to its real summary source; no picking for you, no prediction.",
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
    const key = `${s.sourceId}|${s.kind === "comment-summary" ? s.commentIndex : -1}|${s.quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

/** 把一次推演压成纯文本：用于「复制这段」与打印。 */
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

export function JourneySummary({ model, isEn, onReset, onRehearse, onRetry, searchHref }: JourneySummaryProps) {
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
    // 句子由引擎的纯函数产出，便于 verify 直接断言三态互斥。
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
      /* 落到下面的手动选中 */
    }
    // 降级：选中纸面文本，让用户自己按 Ctrl+C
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
  const readingVisits = completion.visits.filter((v): v is Extract<StationVisit, { kind: "reading" }> => v.kind === "reading");

  const rowMark = (defuses: boolean | null) =>
    defuses === true ? c.rowDefused : defuses === false ? c.rowOpen : c.rowUncored;

  const copyLabel = copyState === "copied" ? c.copied : copyState === "manual" ? c.copyManual : c.copy;

  return (
    <div
      className="jr-summary jr-summary-v2"
      data-summary-kind="completed"
      data-stations={completion.actualStationCount}
      data-counted={cov.counted}
      data-open={cov.open.length}
    >
      <div className="jr-paper" ref={paperRef}>
        {/* ① 结论：整页唯一的大字，晚 300ms 浮出 */}
        <h1 className="jr-verdict">{verdict}</h1>

        {/* ② 点名：抽象数字必须立刻落到具体那一条 */}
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

        {/* 全算过：把雷并列摆出来，明说"算过不等于赢" */}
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

        {/* ③ 对账：可扫，不强制阅读 */}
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

        {/* ④ 纸面落款：出处 + 合规，与小字说明 */}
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

      {/* ⑤ 出口：再走一遍放主位（证明这不是打分） */}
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
