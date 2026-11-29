"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type {
  PreMortemAskResult,
  PreMortemScenarioId,
  ResolvedMilestone,
  RiskReading,
} from "./pre-mortem-types";
import { riskLabelOf } from "./pre-mortem-evidence";
import { hasSandbox } from "./pre-mortem-scenarios";
import { PreMortemDossier } from "./PreMortemDossier";

export interface PreMortemVerdictProps {
  code: string;
  decision: string;
  presetId: PreMortemScenarioId | null;
  milestones: ResolvedMilestone[];
  reading: RiskReading;
  defused: ReadonlySet<string>;
  isEn: boolean;
  generatedAt: string;
  onRestart: () => void;
  onAsk: (payload: {
    gapLabel: string;
    question: string;
    round: number;
  }) => Promise<PreMortemAskResult>;
}

const DISCLAIMER_ZH = "基于知乎公开摘要的 AI 模拟推演，非答主本人。";
const DISCLAIMER_EN =
  "AI simulation grounded on public Zhihu summaries — not the original author.";

export function PreMortemVerdict({
  code,
  decision,
  presetId,
  milestones,
  reading,
  defused,
  isEn,
  generatedAt,
  onRestart,
  onAsk,
}: PreMortemVerdictProps) {
  const [gapKey, setGapKey] = useState<string>("");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<PreMortemAskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(1);
  const [draftOpen, setDraftOpen] = useState(false);

  const fatalLabels = useMemo(
    () => reading.fatalRiskIds.map((key) => riskLabelOf(key, milestones)).filter(Boolean),
    [reading.fatalRiskIds, milestones],
  );

  const undefused = useMemo(() => {
    const items: Array<{ key: string; label: string; severity: 2 | 3 }> = [];
    for (const m of milestones) {
      for (const r of m.risks) {
        const key = "m" + m.index + ":" + r.id;
        if (!defused.has(key)) items.push({ key, label: r.label, severity: r.severity });
      }
    }
    items.sort((a, b) => b.severity - a.severity);
    return items;
  }, [milestones, defused]);

  const targetGap = gapKey || (undefused[0] ? undefused[0].key : "");

  const zhihuDraft = useMemo(() => {
    const gap = undefused.find((g) => g.key === targetGap);
    const gapLabel = gap ? gap.label : isEn ? "the key risk" : "关键风险";
    if (isEn) {
      return [
        `I'm considering: ${decision}`,
        `My biggest unresolved risk is: ${gapLabel}`,
        "For people who actually did this: at which point did the cost show up, and what would you have arranged in advance?",
        "(Please answer with your own conditions: savings, timeline, family support.)",
      ].join("\n");
    }
    return [
      `我打算：${decision}`,
      `我最没把握的一点是：${gapLabel}`,
      "想请真正做过这件事的人说说：代价是在哪一步开始显现的？如果重来一次，你会提前准备好什么？",
      "（我的具体情况：存款能撑多久、时间线、家里能不能搭把手 —— 我可以在评论区补充。）",
    ].join("\n");
  }, [decision, undefused, targetGap, isEn]);

  async function runAsk(nextRound: number, askText: string) {
    if (asking) return;
    setAsking(true);
    setError(null);
    try {
      const gap = undefused.find((g) => g.key === targetGap);
      const payload = await onAsk({
        gapLabel: gap ? gap.label : isEn ? "key risk" : "关键风险",
        question: askText,
        round: nextRound,
      });
      setResult(payload);
      setRound(nextRound);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : isEn
            ? "Could not reach the model just now."
            : "暂时无法连上模型。",
      );
    } finally {
      setAsking(false);
    }
  }

  const canOpenSandbox = presetId !== null && hasSandbox(presetId);
  const searchHref = canOpenSandbox
    ? "/xray/" + presetId
    : "/xray/search?q=" + encodeURIComponent(decision.slice(0, 120));

  return (
    <div className="space-y-3">
      <section className="pm-verdict pm-rise">
        <h2 className="pm-section-title">
          <span aria-hidden="true">📋</span>
          {isEn ? "Post-mortem done · this is a health report" : "验尸结束 · 这不是判决书，是体检报告"}
        </h2>
        <div className="pm-verdict-line" style={{ marginTop: 8 }}>
          <div>
            <span aria-hidden="true">✅ </span>
            {isEn ? "Prepared in advance: " : "已提前防备："}
            <b>{reading.defusedCount}</b> {isEn ? "risks" : "个风险"}
          </div>
          <div style={{ marginTop: 2 }}>
            <span aria-hidden="true">⚠️ </span>
            {isEn ? "Still unresolved: " : "仍未化解："}
            <b>{reading.fatalRiskIds.length}</b> {isEn ? "fatal items" : "个真死穴"}
          </div>
        </div>
        {fatalLabels.length > 0 ? (
          <p className="pm-hint" style={{ marginTop: 4 }}>
            {isEn ? "Among them: " : "其中："}
            {fatalLabels.join(isEn ? " · " : "、")}
            {isEn ? " — still no preparation." : " —— 仍无任何防备。"}
          </p>
        ) : (
          <p className="pm-hint" style={{ marginTop: 4 }}>
            {isEn
              ? "Every fatal item has some preparation behind it."
              : "所有死穴级风险目前都有防备动作。"}
          </p>
        )}
      </section>

      <PreMortemDossier
        code={code}
        decision={decision}
        milestones={milestones}
        reading={reading}
        isEn={isEn}
        generatedAt={generatedAt}
        defused={defused}
        fatalLabels={fatalLabels}
      />

      <div className="pm-exits">
        <div className="pm-exit">
          <span className="pm-exit-tag">{isEn ? "EXIT A" : "出口 A"}</span>
          <div style={{ fontWeight: 800, fontSize: 13 }}>
            {isEn ? "Find an alternative route" : "回去看看有没有替代路线"}
          </div>
          <p className="pm-hint">
            {isEn
              ? "Cross-check other people's proposals in the two-axis sandbox under your own conditions."
              : "在二维沙盘里，用你自己的条件横向对照别人的走法。"}
          </p>
          <Link href={searchHref} className="pm-btn pm-btn-primary">
            {canOpenSandbox
              ? isEn
                ? "Open this sandbox →"
                : "打开这道题的沙盘 →"
              : isEn
                ? "Search this question live →"
                : "实时检索这个问题 →"}
          </Link>
        </div>

        <div className="pm-exit">
          <span className="pm-exit-tag">{isEn ? "EXIT B" : "出口 B"}</span>
          <div style={{ fontWeight: 800, fontSize: 13 }}>
            {isEn ? "Dig into the fatal item" : "针对剩下那个死穴继续挖"}
          </div>
          <p className="pm-hint">
            {isEn
              ? "Ask real people on Zhihu, or run a short AI simulation from the same public summaries."
              : "去知乎问真实过来人，或者先用同一批公开摘要做一轮 AI 模拟。"}
          </p>

          {undefused.length > 1 && (
            <select
              className="pm-note-input"
              value={targetGap}
              onChange={(e) => {
                setGapKey(e.target.value);
                setResult(null);
                setRound(1);
              }}
              aria-label={isEn ? "Which risk to dig into" : "选择要深挖的风险"}
            >
              {undefused.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.severity === 3 ? (isEn ? "[fatal] " : "[死穴级] ") : ""}
                  {g.label}
                </option>
              ))}
            </select>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="pm-btn"
              onClick={() => setDraftOpen((v) => !v)}
            >
              {draftOpen
                ? isEn
                  ? "Hide Zhihu draft"
                  : "收起提问草稿"
                : isEn
                  ? "Draft a Zhihu question"
                  : "生成知乎提问草稿"}
            </button>
            <button
              type="button"
              className="pm-btn pm-btn-primary"
              onClick={() => void runAsk(1, "")}
              disabled={asking}
            >
              {asking
                ? isEn
                  ? "Thinking…"
                  : "推演中…"
                : isEn
                  ? "Ask the AI stand-in"
                  : "问 AI 过来人"}
            </button>
          </div>

          {draftOpen && (
            <textarea
              readOnly
              value={zhihuDraft}
              rows={6}
              className="pm-note-input"
              style={{ fontSize: 11.5, lineHeight: 1.6, resize: "vertical" }}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={isEn ? "Zhihu question draft" : "知乎提问草稿"}
            />
          )}

          {(result || error) && (
            <div className="pm-banner" data-tone={error ? "danger" : "info"}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>
                {error
                  ? isEn
                    ? "Simulation unavailable"
                    : "模拟推演暂不可用"
                  : isEn
                    ? `AI stand-in · round ${round}/2`
                    : `AI 过来人视角 · 第 ${round}/2 轮`}
              </div>
              <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
                {error || result?.answer}
              </div>
              {result?.followUp && round < 2 && (
                <div style={{ marginTop: 8 }}>
                  <p style={{ marginBottom: 5 }}>{result.followUp}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="pm-btn"
                      disabled={asking}
                      onClick={() => void runAsk(round + 1, result.followUp || "")}
                    >
                      {isEn ? "Continue asking →" : "继续追问 →"}
                    </button>
                    <button
                      type="button"
                      className="pm-btn pm-btn-ghost"
                      onClick={() => {
                        setResult(null);
                        setRound(1);
                      }}
                    >
                      {isEn ? "Stop here" : "到此为止"}
                    </button>
                  </div>
                </div>
              )}
              <div className="pm-hint" style={{ marginTop: 6 }}>
                {isEn ? DISCLAIMER_EN : DISCLAIMER_ZH}
              </div>
            </div>
          )}

          {!result && !error && (
            <p className="pm-hint">{isEn ? DISCLAIMER_EN : DISCLAIMER_ZH}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="pm-hint">
          {isEn
            ? "Nothing here tells you what to do — only where it may break."
            : "这里不告诉你该不该做，只告诉你可能会在哪一步崩。"}
        </p>
        <button type="button" className="pm-btn pm-btn-ghost" onClick={onRestart}>
          {isEn ? "Run another pre-mortem ↻" : "再验一个决定 ↻"}
        </button>
      </div>
    </div>
  );
}
