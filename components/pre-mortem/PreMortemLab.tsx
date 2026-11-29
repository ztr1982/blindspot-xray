"use client";

import "./pre-mortem.css";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import type {
  PreMortemAskResult,
  PreMortemLivePlan,
  PreMortemScenarioId,
  ResolvedMilestone,
  RiskReading,
  SelfCheckSelection,
} from "./pre-mortem-types";
import {
  buildCardMeta,
  classifyDecision,
  computeRisk,
  riskKey,
  resolveScenario,
  type ScenarioCardMeta,
} from "./pre-mortem-evidence";
import {
  GENERIC_SELF_CHECKS,
  SCENARIO_ORDER,
  getScenarioContent,
  isScenarioId,
} from "./pre-mortem-scenarios";
import { PreMortemDossierHeader } from "./PreMortemDossierHeader";
import { PreMortemGauge } from "./PreMortemGauge";
import { PreMortemSelfCheck } from "./PreMortemSelfCheck";
import { PreMortemStart, type PreMortemIntroMode } from "./PreMortemStart";
import { PreMortemTimeline } from "./PreMortemTimeline";
import { PreMortemTopBar } from "./PreMortemTopBar";
import { PreMortemVerdict } from "./PreMortemVerdict";
import { usePreMortemLive } from "./pre-mortem-live";
import {
  formatDossierDate,
  makeDossierCode,
  saveDossier,
} from "./pre-mortem-store";

type Stage = "start" | "selfcheck" | "theater" | "verdict";

/**
 * 入场动画三态（与主页同一套 data-intro 契约）：
 * - full  本次会话**首次**进入该功能 → 完整分幕（标题 → 手绘弧 → 副标题 → 输入条 → 逐张卡片）
 * - quick 非首次、但从站内其它页（如主页）切进来 → 320ms 整体淡入，不再是硬切
 * - none  从本功能内部页返回入口屏 → 零动画（不再重复播放）
 * 判定用「模块内记忆 + sessionStorage」双保险，并尊重 prefers-reduced-motion。
 */
const PREMORTEM_INTRO_KEY = "xray_premortem_intro_played_v1";
let hasPlayedPreMortemIntroInMemory = false;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface SandboxEntry {
  from: "sandbox";
  scenarioId: PreMortemScenarioId | null;
  decision: string;
  nodeId: string | null;
  claim: string | null;
}

function readSandboxEntry(): SandboxEntry | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const from = params.get("from");
  if (from !== "sandbox") return null;
  const src = params.get("src");
  const q = params.get("q");
  const claim = params.get("claim");
  const nodeId = params.get("n");
  const scenarioId = isScenarioId(src) ? src : null;
  const decision = (q || claim || "").trim().slice(0, 80);
  if (!scenarioId && !decision) return null;
  return { from: "sandbox", scenarioId, decision, nodeId, claim };
}

export function PreMortemLab() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [stage, setStage] = useState<Stage>("start");
  const [scenarioId, setScenarioId] = useState<PreMortemScenarioId | null>(null);
  const [decision, setDecision] = useState("");
  const [inputValue, setInputValue] = useState("");
  const [selection, setSelection] = useState<SelfCheckSelection>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [defused, setDefused] = useState<ReadonlySet<string>>(new Set<string>());
  const [openIndices, setOpenIndices] = useState<ReadonlySet<number>>(new Set<number>([1]));
  const [code, setCode] = useState("");
  const [generatedAt, setGeneratedAt] = useState("");
  const [livePlan, setLivePlan] = useState<PreMortemLivePlan | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveHint, setLiveHint] = useState<string | null>(null);
  const [entry, setEntry] = useState<SandboxEntry | null>(null);
  const [classifying, setClassifying] = useState(false);
  const bootRef = useRef(false);

  /* ── 入场编排：首播完整分幕；跨页进入淡入；内部返回零动画 ── */
  const [intro, setIntro] = useState<PreMortemIntroMode>(() =>
    hasPlayedPreMortemIntroInMemory ? "quick" : "full",
  );
  const introResolvedRef = useRef(false);

  useIsomorphicLayoutEffect(() => {
    if (introResolvedRef.current) return;
    introResolvedRef.current = true;

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setIntro("none");
      return;
    }

    let played = hasPlayedPreMortemIntroInMemory;
    if (!played) {
      try {
        played = window.sessionStorage.getItem(PREMORTEM_INTRO_KEY) === "1";
      } catch {
        // 隐私模式下读不到就当作没播过，只在内存里记
      }
    }
    if (played) {
      // 非首次，但是从别的路由切进来：给一次轻量淡入，不做硬切
      hasPlayedPreMortemIntroInMemory = true;
      setIntro("quick");
      return;
    }

    hasPlayedPreMortemIntroInMemory = true;
    try {
      window.sessionStorage.setItem(PREMORTEM_INTRO_KEY, "1");
    } catch {
      // 写不进去也不影响本次播放
    }
    setIntro("full");
  }, []);

  // 一旦离开入口屏，本次挂载内就不再具备任何入场资格（从内部页返回时零动画）
  useEffect(() => {
    if (stage !== "start" && intro !== "none") setIntro("none");
  }, [stage, intro]);

  const { runPlan, ask, cancel } = usePreMortemLive();

  /* ── 卡片元信息（本地数据，零网络） ── */
  const cards = useMemo<ScenarioCardMeta[]>(
    () =>
      SCENARIO_ORDER.map((id) => buildCardMeta(id, getScenarioContent(id), locale)),
    [locale],
  );
  const citationCount = useMemo(
    () => cards.reduce((sum, c) => sum + c.summaryCount, 0),
    [cards],
  );

  /* ── 沙盘带入 ── */
  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    const parsed = readSandboxEntry();
    if (!parsed) return;
    setEntry(parsed);
    if (parsed.scenarioId) {
      const meta = buildCardMeta(parsed.scenarioId, getScenarioContent(parsed.scenarioId), locale);
      setScenarioId(parsed.scenarioId);
      setDecision(meta.title);
      setInputValue(meta.title);
      setSelection(defaultsOf(getScenarioContent(parsed.scenarioId).selfChecks));
      setStage("selfcheck");
      setLiveHint(
        isEn
          ? "Carried over from the sandbox: we pre-filled your decision. Adjust the three answers and run."
          : "已从沙盘带入：决定与条件已回填，确认三句自问后即可开验。",
      );
    } else if (parsed.decision) {
      setInputValue(parsed.decision);
      setLiveHint(
        isEn
          ? "Carried over from the sandbox. Press run to pre-mortem this decision."
          : "已从沙盘带入这个问题，点「开始验尸」即可对它发起验证。",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const content = scenarioId ? getScenarioContent(scenarioId) : null;
  const questions = content ? content.selfChecks : GENERIC_SELF_CHECKS;

  /* ── 里程碑解析 ── */
  const resolved = useMemo(() => {
    if (content) return resolveScenario(content, locale);
    if (livePlan) {
      return {
        milestones: livePlan.milestones,
        droppedEvidenceCount: livePlan.droppedEvidenceCount,
        costFallbacks: livePlan.milestones.filter((m) => m.costEvidence.kind === "none").length,
      };
    }
    return { milestones: [] as ResolvedMilestone[], droppedEvidenceCount: 0, costFallbacks: 0 };
  }, [content, livePlan, locale]);

  const milestones = resolved.milestones;

  const selectionForRisk = useMemo(() => {
    const merged: SelfCheckSelection = {};
    for (const q of questions) {
      merged[q.dimension] = selection[q.dimension] || q.defaultOptionId;
    }
    return merged;
  }, [questions, selection]);

  const reading: RiskReading = useMemo(
    () => computeRisk(milestones, questions, selectionForRisk, defused),
    [milestones, questions, selectionForRisk, defused],
  );

  const timeLabels = milestones.map((m) => m.timeLabel);
  const fatalLabels = reading.fatalRiskIds.map((key) => {
    const index = Number(key.split(":")[0].replace("m", ""));
    const riskId = key.split(":")[1];
    for (const m of milestones) {
      if (m.index !== index) continue;
      for (const r of m.risks) if (r.id === riskId) return r.label;
    }
    return "";
  });

  /* ── 预取：进入自问即发起（preset 不联网） ── */
  const prefetchLive = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      setLiveLoading(true);
      setLiveError(null);
      void runPlan({ decision: text.trim().slice(0, 160), locale, selfCheckIds: [] })
        .then((plan) => {
          setLivePlan(plan);
        })
        .catch((e: unknown) => {
          setLiveError(e instanceof Error ? e.message : "LIVE_FAILED");
        })
        .finally(() => setLiveLoading(false));
    },
    [locale, runPlan],
  );

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  /* ── 交互 ── */
  function startScenario(id: PreMortemScenarioId) {
    const meta = buildCardMeta(id, getScenarioContent(id), locale);
    setScenarioId(id);
    setDecision(meta.title);
    setInputValue(meta.title);
    setSelection(defaultsOf(getScenarioContent(id).selfChecks));
    setNotes({});
    setDefused(new Set<string>());
    setOpenIndices(new Set<number>([1]));
    setLivePlan(null);
    setLiveError(null);
    setStage("selfcheck");
  }

  function submitFreeform() {
    const text = inputValue.trim();
    if (text.length < 2) return;
    setClassifying(true);
    const result = classifyDecision(text);
    setClassifying(false);
    if (result.presetId && result.confidence === "high") {
      const meta = buildCardMeta(result.presetId, getScenarioContent(result.presetId), locale);
      setScenarioId(result.presetId);
      setDecision(meta.title);
      setSelection(defaultsOf(getScenarioContent(result.presetId).selfChecks));
      setNotes({});
      setDefused(new Set<string>());
      setOpenIndices(new Set<number>([1]));
      setLivePlan(null);
      setLiveHint(
        isEn
          ? `Classified into the closest verified script: "${meta.title}". Still want a dedicated run? Clear it and pick "run live" below.`
          : `已归入最接近的已验剧本「${meta.title}」。仍要看完全针对你这个决定的推演，可在下方点「走实时」。`,
      );
      setStage("selfcheck");
      return;
    }
    // 低置信度：走实时，进入自问屏的同时后台预取
    setScenarioId(null);
    setDecision(text);
    setSelection({});
    setNotes({});
    setDefused(new Set<string>());
    setOpenIndices(new Set<number>([1]));
    setLivePlan(null);
    setLiveHint(null);
    setStage("selfcheck");
    prefetchLive(text);
  }

  function beginTheater() {
    if (stage === "selfcheck" && !content && !livePlan && !liveLoading && !liveError) {
      prefetchLive(decision);
    }
    setStage("theater");
    setOpenIndices(new Set<number>([1]));
    if (!code) {
      const now = new Date();
      setCode(makeDossierCode(now));
      setGeneratedAt(formatDossierDate(now));
    }
  }

  function toggleRisk(key: string) {
    setDefused((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleStation(index: number) {
    setOpenIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function expandAll() {
    setOpenIndices(new Set(milestones.map((m) => m.index)));
  }

  function restart() {
    cancel();
    setStage("start");
    setScenarioId(null);
    setLivePlan(null);
    setLiveError(null);
    setLiveHint(null);
    setDefused(new Set<string>());
    setSelection({});
    setNotes({});
    setCode("");
    setEntry(null);
  }

  function skipToDefaults() {
    setSelection(defaultsOf(questions));
    beginTheater();
  }

  async function handleAsk(payload: {
    gapLabel: string;
    question: string;
    round: number;
  }): Promise<PreMortemAskResult> {
    const evidence = milestones
      .map((m) => m.evidence)
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .slice(0, 3)
      .map((e) => ({ quote: e.quote, authorName: e.authorName }));
    return ask({
      decision: decision.slice(0, 160),
      locale,
      gapLabel: payload.gapLabel,
      question: payload.question,
      round: payload.round,
      presetId: scenarioId,
      evidence,
    });
  }

  function persistDossier() {
    if (!code) return;
    saveDossier({
      code,
      decision: decision.slice(0, 80),
      presetId: scenarioId,
      createdAt: generatedAt,
      defusedCount: reading.defusedCount,
      riskScore: reading.score,
    });
  }

  useEffect(() => {
    if (stage === "verdict") persistDossier();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  /* ── 渲染 ── */
  // 入口屏单独渲染：整屏 hero 布局（照抄主页），不套档案头与窄容器
  if (stage === "start") {
    return (
      <div className="pm-shell flex min-h-0 flex-1 flex-col">
        <PreMortemStart
          cards={cards}
          isEn={isEn}
          intro={intro}
          decision={inputValue}
          onDecisionChange={setInputValue}
          onPick={startScenario}
          onFreeSubmit={submitFreeform}
          classifying={classifying}
          liveHint={liveHint}
          onDismissHint={() => setLiveHint(null)}
        />
      </div>
    );
  }

  return (
    <div className="pm-shell flex min-h-0 flex-1 flex-col">
      <PreMortemTopBar decision={decision} isEn={isEn} onBack={() => setStage("start")} />
      <div className="mx-auto w-full max-w-[1160px] space-y-3.5 px-4 py-4 sm:px-6">
        <PreMortemDossierHeader
          code={code || (isEn ? "PM-PENDING" : "PM-待生成")}
          decision={decision || (isEn ? "not chosen yet" : "尚未选择")}
          timeLabels={timeLabels}
          citationCount={citationCount}
          isEn={isEn}
        />

        {entry?.from === "sandbox" && (
          <div className="pm-banner">
            {isEn
              ? "You came from the sandbox — the decision and your tuned conditions were carried over."
              : "你是从沙盘过来的：决定与你调好的条件已经带过来了。"}
          </div>
        )}

        {stage === "selfcheck" && (
          <>
            {liveHint && (
              <div className="pm-banner" data-tone="warn">
                {liveHint}
              </div>
            )}
            {!content && (
              <div className="pm-banner" data-tone={liveError ? "danger" : "info"}>
                {liveError
                  ? isEn
                    ? `Live pre-mortem failed: ${liveError}. You can still run any of the four scripts above.`
                    : `实时验尸未能完成（${liveError}）。你仍然可以使用上面四份已验剧本。`
                  : liveLoading
                    ? isEn
                      ? "Live retrieval + inference is running in the background. Answer the three questions meanwhile."
                      : "实时检索与推演正在后台跑，你先答这三句。"
                    : isEn
                      ? "Live result is ready."
                      : "实时结果已就位。"}
              </div>
            )}
            <PreMortemSelfCheck
              questions={questions}
              selection={selectionForRisk}
              notes={notes}
              isEn={isEn}
              onSelect={(dimension, optionId) =>
                setSelection((prev) => ({ ...prev, [dimension]: optionId }))
              }
              onNote={(dimension, value) => setNotes((prev) => ({ ...prev, [dimension]: value }))}
              onStart={beginTheater}
              onSkipToDefaults={skipToDefaults}
              onBack={() => setStage("start")}
            />
          </>
        )}

        {stage === "theater" && (
          <>
            {liveError && (
              <div className="pm-banner" data-tone="danger">
                {isEn
                  ? `Live pre-mortem failed: ${liveError}. Showing whatever verified material we already have.`
                  : `实时验尸未能完成（${liveError}）。下面只展示已核验到的内容。`}
              </div>
            )}
            {livePlan?.degraded === "search_empty" && (
              <div className="pm-banner" data-tone="warn">
                {isEn
                  ? "No verifiable Zhihu summary was found for this decision. The chain below is our own simulation and carries no testimony."
                  : "这次没有检索到可核证的知乎摘要。下面的崩盘链是我们的模拟推演，不含任何证言。"}
              </div>
            )}

            <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_290px]">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="pm-section-title">
                    <span aria-hidden="true">⏱</span>
                    {isEn ? "Timeline · where it breaks" : "时间线 · 会崩在哪一步"}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="pm-btn pm-btn-ghost" onClick={expandAll}>
                      {isEn ? "Expand all" : "一键展开全部"}
                    </button>
                    <button
                      type="button"
                      className="pm-btn pm-btn-primary"
                      onClick={() => setStage("verdict")}
                      disabled={milestones.length === 0}
                    >
                      {isEn ? "See the verdict →" : "查看结局 →"}
                    </button>
                  </div>
                </div>

                {milestones.length === 0 ? (
                  <div className="pm-banner" data-tone={liveLoading ? "info" : "warn"}>
                    {liveLoading
                      ? isEn
                        ? "Still generating. This usually takes 10–30 seconds."
                        : "正在生成，通常需要 10–30 秒。"
                      : isEn
                        ? "Nothing to show yet. Go back and run a script."
                        : "暂时没有内容可展示，返回上一屏选一份剧本。"}
                  </div>
                ) : (
                  <PreMortemTimeline
                    milestones={milestones}
                    openIndices={openIndices}
                    defused={defused}
                    isEn={isEn}
                    droppedEvidenceCount={resolved.droppedEvidenceCount}
                    onToggleStation={toggleStation}
                    onToggleRisk={toggleRisk}
                  />
                )}
              </div>

              <div>
                <div className="pm-sticky">
                  <PreMortemGauge
                    reading={reading}
                    milestones={milestones}
                    isEn={isEn}
                    onJumpToStation={(index) => setOpenIndices(new Set<number>([index]))}
                  />
                  <p className="pm-hint" style={{ marginTop: 8 }}>
                    {isEn
                      ? "Each tick removes one risk. The number you cannot move is the real answer."
                      : "每勾掉一颗，水位降一格。那个怎么都降不下来的数，才是真答案。"}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        {stage === "verdict" && (
          <PreMortemVerdict
            code={code}
            decision={decision}
            presetId={scenarioId}
            milestones={milestones}
            reading={reading}
            defused={defused}
            isEn={isEn}
            generatedAt={generatedAt}
            onRestart={restart}
            onAsk={handleAsk}
          />
        )}

        <footer className="pm-hint" style={{ paddingBottom: 12 }}>
          {isEn
            ? "All Zhihu material is a public summary, not the full answer. No verdicts, no picking for you."
            : "所有知乎内容均为公开摘要，非完整回答。不做裁决，不替你选。"}
        </footer>
      </div>
    </div>
  );
}

function defaultsOf(questions: ReadonlyArray<{ dimension: string; defaultOptionId: string }>): SelfCheckSelection {
  const out: SelfCheckSelection = {};
  for (const q of questions) out[q.dimension] = q.defaultOptionId;
  return out;
}

export { riskKey };
