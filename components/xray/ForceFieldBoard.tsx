"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import { KanshanXRaySpot, type KanshanXRayMood } from "./KanshanXRaySpot";
import {
  buildConditionVerdictSummary,
  getChoiceLevels,
  getRangeLevel,
  getSliderKind,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  EvaluatedRequirement,
  ForceFieldEvaluation,
  SliderLevel,
  StanceTone,
  TippingPoint,
  XRayQuestionMode,
  XRaySlider,
  XRayStanceOption,
} from "./xray-types";

interface ForceFieldBoardProps {
  sliders: XRaySlider[];
  questionMode?: XRayQuestionMode;
  stances?: XRayStanceOption[];
  selections: ConditionSelectionMap;
  evaluation: ForceFieldEvaluation;
  selectedNodeId: string | null;
  onChangeLevel: (sliderId: string, level: SliderLevel) => void;
  onToggleChoice: (sliderId: string, level: SliderLevel) => void;
  onApplyTippingPoint: (tippingPoint: TippingPoint) => void;
  onResetLevels: () => void;
  onSelectNode: (nodeId: string) => void;
}

function getVoteDotSize(
  votes: number | null,
  isEn: boolean,
): { size: number; label: string; neutral: boolean } {
  if (votes === null) {
    return { size: 8, label: isEn ? "Zhihu Answer" : "知乎回答", neutral: true };
  }
  const label = isEn
    ? votes >= 1000
      ? `${(votes / 1000).toFixed(1)}k upvotes`
      : `${votes.toLocaleString("en-US")} ${votes === 1 ? "upvote" : "upvotes"}`
    : votes >= 10000
      ? `${(votes / 10000).toFixed(1)} 万赞同`
      : `${votes.toLocaleString("zh-CN")} 赞同`;

  if (votes >= 10000) return { size: 12, label, neutral: false };
  if (votes >= 4000) return { size: 10, label, neutral: false };
  if (votes >= 1000) return { size: 8.5, label, neutral: false };
  return { size: 7, label, neutral: false };
}

function getStanceVisual(tone: StanceTone): {
  pillClass: string;
  barClass: string;
  dotClass: string;
  textClass: string;
} {
  if (tone === "positive" || tone === "option_a") {
    return {
      pillClass: "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]",
      barClass: "bg-[#0066FF]",
      dotClass: "bg-[#0066FF]",
      textClass: "text-[#0066FF]",
    };
  }
  if (tone === "caution" || tone === "option_b") {
    return {
      pillClass: "border border-amber-400/50 bg-amber-50 text-amber-800",
      barClass: "bg-amber-600",
      dotClass: "bg-amber-600",
      textClass: "text-amber-800",
    };
  }
  if (tone === "option_c") {
    return {
      pillClass: "border border-violet-400/50 bg-violet-50 text-violet-800",
      barClass: "bg-violet-600",
      dotClass: "bg-violet-600",
      textClass: "text-violet-800",
    };
  }
  if (tone === "option_d") {
    return {
      pillClass: "border border-cyan-400/50 bg-cyan-50 text-cyan-800",
      barClass: "bg-cyan-600",
      dotClass: "bg-cyan-600",
      textClass: "text-cyan-800",
    };
  }
  if (tone === "option_e") {
    return {
      pillClass: "border border-indigo-400/50 bg-indigo-50 text-indigo-800",
      barClass: "bg-indigo-600",
      dotClass: "bg-indigo-600",
      textClass: "text-indigo-800",
    };
  }
  return {
    pillClass: "border border-slate-300/80 bg-slate-100 text-slate-700",
    barClass: "bg-slate-500",
    dotClass: "bg-slate-500",
    textClass: "text-slate-700",
  };
}

function compactLevelLabel(label: string, isEn: boolean): string {
  const trimmed = label.trim();
  if (isEn) {
    return trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed;
  }
  return trimmed.length > 5 ? `${trimmed.slice(0, 4)}…` : trimmed;
}

function formatSliderCurrentHeader(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
  isEn: boolean,
): string {
  const kind = getSliderKind(slider);
  if (kind === "choice") {
    const picked = getChoiceLevels(slider, selections);
    if (picked.length === 0) return isEn ? "Any" : "不限";
    const labels = picked.slice(0, 2).map((lvl) => slider.levels[lvl]);
    const joined = labels.join("/");
    return picked.length > 2 ? `${joined}+` : joined;
  }
  const current = getRangeLevel(slider, selections);
  return slider.levels[current];
}

function getMatchedChoiceLabels(
  item: ForceFieldEvaluation["evaluatedNodes"][number],
  slidersById: Record<string, XRaySlider>,
): string[] {
  const matched: string[] = [];
  for (let r = 0; r < item.passedRequirements.length; r++) {
    const req = item.passedRequirements[r];
    if (req.kind === "choice" && req.currentChoices && req.currentChoices.length > 0) {
      const choiceSlider = slidersById[req.sliderId];
      for (let c = 0; c < req.currentChoices.length; c++) {
        const lvl = req.currentChoices[c];
        if (req.allowedLevels.indexOf(lvl) !== -1 && choiceSlider) {
          const lbl = choiceSlider.levels[lvl];
          if (matched.indexOf(lbl) === -1) {
            matched.push(lbl);
          }
        }
      }
    }
  }
  return matched;
}

interface MatrixCellDisplay {
  status: "any" | "pass" | "fail";
  badge: string;
  subtext?: string;
  tooltip: string;
}

function formatMatrixCell(
  slider: XRaySlider,
  req: EvaluatedRequirement | undefined,
  isEn: boolean,
): MatrixCellDisplay {
  if (!req || req.allowedLevels.length === 0 || req.allowedLevels.length >= 4) {
    return {
      status: "any",
      badge: isEn ? "— Any" : "— 不限",
      tooltip: isEn ? "No prerequisite on this dimension" : "该回答未对此项设限",
    };
  }

  const allowed = [...req.allowedLevels].sort((a, b) => a - b);
  const firstLvl = allowed[0];
  const lastLvl = allowed[allowed.length - 1];
  const isContinuous = lastLvl - firstLvl + 1 === allowed.length;
  const isRange = getSliderKind(slider) === "range";

  const firstRaw = slider.levels[firstLvl];
  const lastRaw = slider.levels[lastLvl];
  const firstShort = compactLevelLabel(firstRaw, isEn);
  const lastShort = compactLevelLabel(lastRaw, isEn);

  if (req.passed) {
    let subtext: string;
    if (!isRange || !isContinuous) {
      subtext = allowed.length > 1 ? `${firstShort}…` : firstShort;
    } else if (lastLvl === 3 && firstLvl > 0) {
      subtext = `≥ ${firstShort}`;
    } else if (firstLvl === 0 && lastLvl < 3) {
      subtext = `≤ ${lastShort}`;
    } else if (allowed.length === 1) {
      subtext = firstShort;
    } else {
      subtext = `${firstShort}~${lastShort}`;
    }

    return {
      status: "pass",
      badge: isEn ? "✓ Met" : "✓ 满足",
      subtext,
      tooltip: req.requirementText,
    };
  }

  let failBadge: string;
  if (!isRange || !isContinuous) {
    failBadge = isEn ? `✕ ${firstShort}` : `✕ 需${firstShort}`;
  } else if (lastLvl === 3 && firstLvl > 0) {
    failBadge = isEn ? `✕ ≥ ${firstShort}` : `✕ 需${firstShort}+`;
  } else if (firstLvl === 0 && lastLvl < 3) {
    failBadge = isEn ? `✕ ≤ ${lastShort}` : `✕ 限${lastShort}内`;
  } else if (allowed.length === 1) {
    failBadge = isEn ? `✕ ${firstShort}` : `✕ 需${firstShort}`;
  } else {
    failBadge = isEn ? `✕ ${firstShort}+` : `✕ 需${firstShort}+`;
  }

  return {
    status: "fail",
    badge: failBadge,
    tooltip: req.requirementText,
  };
}

export function ForceFieldBoard({
  sliders,
  questionMode,
  stances,
  selections,
  evaluation,
  selectedNodeId,
  onChangeLevel,
  onToggleChoice,
  onApplyTippingPoint,
  onResetLevels,
  onSelectNode,
}: ForceFieldBoardProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const boardRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 920, height: 560 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileConflictExpanded, setMobileConflictExpanded] = useState(true);
  const [controlPulse, setControlPulse] = useState<{
    sliderId: string;
    kind: "range" | "choice";
    tick: number;
  } | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const pulseFrameRef = useRef<number | null>(null);
  const pulseTickRef = useRef(0);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (pulseFrameRef.current !== null) {
        window.cancelAnimationFrame(pulseFrameRef.current);
      }
    };
  }, []);

  function triggerControlPulse(sliderId: string, kind: "range" | "choice") {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (pulseFrameRef.current !== null) {
      window.cancelAnimationFrame(pulseFrameRef.current);
      pulseFrameRef.current = null;
    }

    const nextTick = ++pulseTickRef.current;
    // 先置空再于下一帧写入，无需更换 DOM key 即可在连续操作时干净重播动画
    setControlPulse(null);
    pulseFrameRef.current = window.requestAnimationFrame(() => {
      setControlPulse({ sliderId, kind, tick: nextTick });
      pulseFrameRef.current = null;
      pulseTimerRef.current = window.setTimeout(() => {
        setControlPulse(null);
        pulseTimerRef.current = null;
      }, 560);
    });
  }

  function handleLevelSelect(sliderId: string, level: SliderLevel) {
    triggerControlPulse(sliderId, "range");
    onChangeLevel(sliderId, level);
  }

  function handleChoiceClick(sliderId: string, level: SliderLevel) {
    triggerControlPulse(sliderId, "choice");
    onToggleChoice(sliderId, level);
  }

  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoardSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stanceById: Record<string, XRayStanceOption> = {};
  if (stances) {
    for (let i = 0; i < stances.length; i++) {
      stanceById[stances[i].id] = stances[i];
    }
  }

  const slidersById: Record<string, XRaySlider> = {};
  const sliderConflictCounts: Record<string, number> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
    sliderConflictCounts[sliders[i].id] = 0;
  }
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    for (let j = 0; j < item.failedRequirements.length; j++) {
      const sid = item.failedRequirements[j].sliderId;
      sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
    }
  }

  const activeConflictSliderIds: Record<string, boolean> = {};
  const focusedNodeId = hoveredNodeId ?? selectedNodeId;
  if (focusedNodeId) {
    for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
      const evNode = evaluation.evaluatedNodes[i];
      if (evNode.node.id === focusedNodeId && evNode.status === "conflict") {
        for (let j = 0; j < evNode.failedRequirements.length; j++) {
          activeConflictSliderIds[evNode.failedRequirements[j].sliderId] = true;
        }
        break;
      }
    }
  }

  const { tippingPoint, stanceSummary } = evaluation;
  const fitNodes = evaluation.evaluatedNodes.filter((n) => n.status === "fit");
  const conflictNodes = evaluation.evaluatedNodes.filter((n) => n.status === "conflict");
  const stanceFitTotal = stanceSummary.reduce((sum, item) => sum + item.fitCount, 0);
  let contextShiftCount = 0;
  let corroboratedCount = 0;
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const breaker = evaluation.evaluatedNodes[i].node.circuitBreaker;
    if (!breaker) continue;
    if (breaker.kind === "corroborated") corroboratedCount++;
    else contextShiftCount++;
  }

  const verdict = useMemo(
    () =>
      buildConditionVerdictSummary(
        sliders,
        selections,
        evaluation,
        locale,
        questionMode,
      ),
    [sliders, selections, evaluation, locale, questionMode],
  );
  const kanshanMood: KanshanXRayMood =
    evaluation.fitCount === 0
      ? "empty"
      : evaluation.conflictCount === 0 && evaluation.fitCount > 0
        ? "all_fit"
        : verdict.kind === "tied"
          ? "tied"
          : verdict.kind === "leading"
            ? "leading"
            : "default";
  const anchorNode = verdict.anchorNode;
  const anchorAuthor = anchorNode
    ? anchorNode.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")
    : "";
  const anchorClaim = anchorNode
    ? isEn && anchorNode.node.displayClaim
      ? anchorNode.node.displayClaim
      : anchorNode.node.shortClaim
    : "";

  const mobileFitNodes = [...fitNodes].sort((a, b) => {
    if (anchorNode) {
      if (a.node.id === anchorNode.node.id) return -1;
      if (b.node.id === anchorNode.node.id) return 1;
    }
    return a.node.effortScore - b.node.effortScore;
  });

  useEffect(() => {
    if (!mobileSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileSheetOpen]);

  function renderConditionCards(idPrefix: string) {
    return sliders.map((slider) => {
            const kind = getSliderKind(slider);
            const blockedCount = sliderConflictCounts[slider.id] ?? 0;
            const isTippingSlider = tippingPoint?.sliderId === slider.id;
            const isConflictFocused = Boolean(activeConflictSliderIds[slider.id]);

            if (kind === "choice") {
              const selectedChoices = getChoiceLevels(slider, selections);
              let directHitCount = 0;
              let choiceBlockedCount = 0;
              let unlimitedCount = 0;
              for (let nIdx = 0; nIdx < evaluation.evaluatedNodes.length; nIdx++) {
                const evNode = evaluation.evaluatedNodes[nIdx];
                const req = evNode.requirements.find((r) => r.sliderId === slider.id);
                if (!req) {
                  unlimitedCount++;
                } else if (!req.passed) {
                  choiceBlockedCount++;
                } else {
                  directHitCount++;
                }
              }

              let choiceBadgeText = isEn ? "Any · Multi" : "不限 · 多选";
              let choiceBadgeClass =
                "border border-[#E4E2D8] bg-white text-[#6E6A63]";
              if (selectedChoices.length > 0) {
                if (directHitCount > 0 && choiceBlockedCount > 0) {
                  choiceBadgeText = isEn
                    ? `Hit ${directHitCount} · Block ${choiceBlockedCount}`
                    : `命中 ${directHitCount} · 挡掉 ${choiceBlockedCount}`;
                  choiceBadgeClass = "bg-[#0066FF]/12 text-[#0066FF]";
                } else if (directHitCount > 0) {
                  choiceBadgeText = isEn
                    ? `Hit ${directHitCount} · ${unlimitedCount} open`
                    : `命中 ${directHitCount} · ${unlimitedCount} 条未限`;
                  choiceBadgeClass = "bg-emerald-500/12 text-emerald-700";
                } else if (choiceBlockedCount > 0) {
                  choiceBadgeText = isEn
                    ? `Block ${choiceBlockedCount} · ${unlimitedCount} open`
                    : `挡掉 ${choiceBlockedCount} · ${unlimitedCount} 条未限`;
                  choiceBadgeClass = "bg-rose-500/12 text-rose-700";
                } else {
                  choiceBadgeText = isEn
                    ? `${unlimitedCount} open`
                    : `${unlimitedCount} 条未限`;
                  choiceBadgeClass = "bg-slate-200/70 text-[#57534E]";
                }
              }

              return (
                <div
                  key={slider.id}
                  className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3 transition-all duration-200 xl:p-2.5 ${
                    isConflictFocused
                      ? "xray-ctrl-card-conflict-focus border-rose-400 bg-rose-50/55 ring-2 ring-rose-500/20"
                      : isTippingSlider
                        ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                        : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1A1917]">
                      {slider.label}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${choiceBadgeClass}`}
                    >
                      {choiceBadgeText}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 xl:mt-2">
                    {slider.levels.map((choiceLabel, idx) => {
                      const level = idx as SliderLevel;
                      const active = selectedChoices.indexOf(level) !== -1;
                      return (
                        <button
                          key={choiceLabel}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleChoiceClick(slider.id, level)}
                          className={`rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${
                            active
                              ? "border-[#0066FF] bg-[#0066FF] text-white shadow-2xs"
                              : "xray-ctrl-option border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF]"
                          }`}
                        >
                          {choiceLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const currentLevel = getRangeLevel(slider, selections);

            return (
              <div
                key={slider.id}
                className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3 transition-all duration-200 xl:p-2.5 ${
                  isConflictFocused
                    ? "xray-ctrl-card-conflict-focus border-rose-400 bg-rose-50/55 ring-2 ring-rose-500/20"
                    : isTippingSlider
                      ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                      : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`${idPrefix}-slider-${slider.id}`}
                    className="text-xs font-bold text-[#1A1917]"
                  >
                    {slider.label}
                  </label>
                  {blockedCount > 0 ? (
                    <span className="shrink-0 rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      {isEn ? `Blocks ${blockedCount}` : `挡掉 ${blockedCount} 条`}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {isEn ? "All fit" : "都满足"}
                    </span>
                  )}
                </div>

                <input
                  id={`${idPrefix}-slider-${slider.id}`}
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={currentLevel}
                  onChange={(e) =>
                    handleLevelSelect(slider.id, Number(e.target.value) as SliderLevel)
                  }
                  className="xray-range-input mt-2 w-full cursor-pointer accent-[#0066FF] xl:mt-1.5"
                />

                <div className="mt-2 grid grid-cols-4 gap-1 xl:mt-1.5">
                  {slider.levels.map((tickLabel, idx) => {
                    const level = idx as SliderLevel;
                    const active = currentLevel === level;
                    return (
                      <button
                        key={tickLabel}
                        type="button"
                        onClick={() => handleLevelSelect(slider.id, level)}
                        className={`rounded-lg px-1 py-1 text-center text-[10px] leading-tight transition-colors ${
                          active
                            ? "bg-[#0066FF] font-bold text-white shadow-2xs"
                            : "xray-ctrl-option bg-white/80 text-[#6E6A63] hover:bg-[#EBF3FF] hover:text-[#0066FF]"
                        }`}
                      >
                        {tickLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          });
  }

  return (
    <section
      aria-label={isEn ? "Situation comparison board" : "条件筛选与观点对比沙盘"}
      className="flex flex-col gap-4 xl:flex-row xl:items-start xl:gap-5"
    >
      {/* 手机端吸顶条件摘要条（仅 < md 展示，紧贴 AppSidebarShell 52px 顶栏下方） */}
      <div className="sticky top-[52px] z-20 -mx-3.5 flex items-center justify-between gap-2 border-y border-[#E8E6DF] bg-[#FAFAF7]/95 px-3.5 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 md:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {sliders.map((slider) => {
            const currentText = formatSliderCurrentHeader(slider, selections, isEn);
            const hasConflict = (sliderConflictCounts[slider.id] ?? 0) > 0;
            return (
              <button
                key={slider.id}
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  hasConflict
                    ? "border-rose-300 bg-rose-50/75 text-rose-800"
                    : "border-[#E4E2D8] bg-white text-[#57534E]"
                }`}
              >
                <span>
                  {isEn
                    ? `${slider.shortLabel}: ${currentText}`
                    : `${slider.shortLabel}：${currentText}`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0066FF] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors active:bg-[#0052CC]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
            <circle cx="5.5" cy="4.5" r="1.25" fill="currentColor" stroke="none" />
            <circle cx="10.5" cy="8" r="1.25" fill="currentColor" stroke="none" />
            <circle cx="6.5" cy="11.5" r="1.25" fill="currentColor" stroke="none" />
          </svg>
          <span>{isEn ? "Tune" : "调条件"}</span>
        </button>
      </div>

      {/* 第一栏：桌面端条件控制面板（md+ 展示；手机端改由上方吸顶条 + 底部抽屉调控） */}
      <div className="hidden w-full rounded-3xl border border-[#E4E2D8] bg-white p-3.5 shadow-xs sm:p-4 md:block xl:sticky xl:top-[68px] xl:w-[292px] xl:shrink-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1A1917]">
            {isEn ? "Your situation" : "你的真实情况"}
          </h3>
          <button
            type="button"
            onClick={onResetLevels}
            className="xray-ctrl-option rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2.5 py-1 text-[11px] font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            {isEn ? "Reset ↺" : "恢复默认 ↺"}
          </button>
        </div>

        <div
          className={
            sliders.length <= 2
              ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-1"
              : sliders.length === 3
                ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1"
                : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-1"
          }
        >
          {renderConditionCards("desktop")}
        </div>
      </div>

      {/* 第二栏：右侧主展示区（结论条 + 临界提示条 + 视图切换 + 沙盘图 / 手机分组卡片流） */}
      <div className="min-w-0 flex-1 space-y-3.5">
      {/* 当前条件风向结论条（Condition Verdict Bar：动态风向句 + 固定排布天平/紧凑方案胶囊 + ★ 最贴近） */}
      <div
        aria-live="polite"
        className="rounded-2xl border border-[#E4E2D8] bg-white p-3.5 shadow-2xs sm:px-5 sm:py-3.5"
      >
        {/* 1. 左侧微缩刘看山 + 动态条件风向主句 */}
        <div
          className={`flex gap-3 ${verdict.subline ? "items-start" : "items-center"}`}
        >
          <KanshanXRaySpot
            mode="mini"
            mood={kanshanMood}
            className={verdict.subline ? "mt-0.5 shrink-0" : "shrink-0"}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-bold leading-relaxed text-[#1A1917] sm:text-[15px]">
              {verdict.headline}
            </p>
            {verdict.subline && (
              <p className="text-xs leading-relaxed text-[#57534E]">
                {verdict.subline}
              </p>
            )}
          </div>
        </div>

        {/* 2. 总体偏向固定排布：多方案走紧凑胶囊排，二元取舍走左蓝右棕平滑天平拔河 */}
        {stanceSummary.length > 0 && stanceFitTotal > 0 && (
          <div className="mt-3 border-t border-[#EFECE4] pt-3">
            {verdict.questionMode === "multi_option" ? (
              <div className="flex flex-wrap gap-2">
                {stanceSummary.map((item) => {
                  const visual = getStanceVisual(item.tone);
                  const isZero = item.fitCount === 0;
                  const widthPct = (item.fitCount / stanceFitTotal) * 100;
                  return (
                    <div
                      key={item.id}
                      data-tone={item.tone}
                      data-zero={isZero ? "true" : "false"}
                      className={`xray-option-chip flex min-w-[108px] max-w-[190px] flex-1 basis-[128px] flex-col justify-between rounded-xl px-2.5 py-2 transition-opacity duration-200 ${
                        isZero
                          ? "border border-slate-200/80 bg-slate-100/70 text-[#8A867E] opacity-45"
                          : visual.pillClass
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isZero ? "bg-slate-400" : visual.dotClass
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {isEn ? item.fitCount : `${item.fitCount} 篇`}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="xray-option-track mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/5"
                      >
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full transition-[width] duration-300 ease-out ${visual.barClass}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  {stanceSummary.map((item, idx) => {
                    const visual = getStanceVisual(item.tone);
                    const isZero = item.fitCount === 0;
                    return (
                      <span
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 font-bold transition-opacity ${
                          isZero ? "opacity-45" : ""
                        }`}
                      >
                        {idx > 0 && (
                          <span aria-hidden="true" className="mr-1 font-normal text-[#CFCBC0]">
                            ·
                          </span>
                        )}
                        <span className={`h-2 w-2 rounded-full ${visual.dotClass}`} />
                        <span className={visual.textClass}>
                          {isEn
                            ? `${item.label} (${item.fitCount})`
                            : `${item.label} ${item.fitCount} 篇`}
                        </span>
                      </span>
                    );
                  })}
                </div>

                <div
                  aria-hidden="true"
                  className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]"
                >
                  {stanceSummary.map((item) => {
                    const visual = getStanceVisual(item.tone);
                    const widthPct = (item.fitCount / stanceFitTotal) * 100;
                    return (
                      <div
                        key={item.id}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full shrink-0 transition-[width] duration-300 ease-out ${visual.barClass}`}
                      />
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* 3. ★ 最贴近参照卡（点击直接弹出右侧详情抽屉） */}
        {anchorNode && (
          <div className="mt-3 border-t border-[#EFECE4] pt-2.5">
            <button
              type="button"
              onClick={() => onSelectNode(anchorNode.node.id)}
              className="xray-ctrl-option group flex w-full flex-row items-center justify-between gap-2 rounded-xl border border-[#EAE7DF] bg-[#FAFAF7]/75 px-3 py-2 text-left text-xs transition-colors hover:border-[#0066FF]/50 hover:bg-[#EBF3FF]/45"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="shrink-0 font-bold text-[#0066FF]">
                  {isEn ? "★ Closest:" : "★ 最贴近："}
                </span>
                <span className="shrink-0 font-semibold text-[#1A1917]">
                  {anchorAuthor}
                </span>
                <span aria-hidden="true" className="text-[#B8B4AC]">
                  ·
                </span>
                <span className="line-clamp-1 min-w-0 flex-1 text-[#57534E]">
                  {isEn ? `"${anchorClaim}"` : `“${anchorClaim}”`}
                </span>
                {anchorNode.node.circuitBreaker && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      anchorNode.node.circuitBreaker.kind === "corroborated"
                        ? "bg-[#0066FF]/12 text-[#0066FF]"
                        : "bg-amber-500/15 text-amber-800"
                    }`}
                  >
                    {anchorNode.node.circuitBreaker.kind === "corroborated"
                      ? isEn
                        ? "✓ External match"
                        : "✓ 站外有佐证"
                      : isEn
                        ? "⚠ External conflict / update"
                        : "⚠ 站外有冲突/更新"}
                  </span>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#0066FF] group-hover:underline">
                {isEn ? "View →" : "查看 →"}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 条件变化提示条 */}
      {tippingPoint ? (
        <div className="flex flex-row items-center justify-between gap-2.5 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/70 px-3.5 py-2.5 sm:gap-3 sm:px-4">
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#1A1917] sm:text-[13px]">
            💡 {tippingPoint.actionText}
          </p>
          <button
            type="button"
            onClick={() => {
              triggerControlPulse(tippingPoint.sliderId, tippingPoint.kind);
              onApplyTippingPoint(tippingPoint);
            }}
            className="shrink-0 rounded-full bg-[#0066FF] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0052CC] sm:px-3.5"
          >
            <span className="sm:hidden">{isEn ? "Try →" : "调过去 →"}</span>
            <span className="hidden sm:inline">{isEn ? "Try this →" : "试着调过去 →"}</span>
          </button>
        </div>
      ) : evaluation.conflictCount === 0 ? (
        <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/65 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {isEn
            ? contextShiftCount > 0
              ? `✓ All ${evaluation.fitCount} answers match; check ⚠ cards for external updates.`
              : `✓ All ${evaluation.fitCount} answers match your current conditions.`
            : contextShiftCount > 0
              ? `✓ 当前 ${evaluation.fitCount} 条都符合；有「⚠」标记的建议点开核对`
              : `✓ 当前 ${evaluation.fitCount} 条回答都符合你的条件`}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-2.5 text-xs text-[#57534E]">
          {isEn
            ? `Left ${evaluation.conflictCount} answers need 2+ relaxed conditions.`
            : `左侧 ${evaluation.conflictCount} 条卡了多项条件，需放宽两项以上`}
        </div>
      )}

      {/* 视图切换栏 + 简洁数量统计 */}
      <div
        className={
          contextShiftCount === 0 && corroboratedCount === 0
            ? "hidden md:flex md:flex-wrap md:items-center md:justify-between md:gap-3"
            : "flex flex-wrap items-center justify-between gap-3"
        }
      >
        <div
          role="group"
          aria-label={isEn ? "Display view" : "结果展示方式"}
          className="hidden flex-wrap rounded-xl border border-[#E4E2D8] bg-white p-1 md:inline-flex"
        >
          <button
            type="button"
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
            className={
              view === "chart"
                ? "rounded-lg bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
                : "rounded-lg px-4 py-2 text-xs font-semibold text-[#57534E]"
            }
          >
            {isEn ? "Quadrant Map" : "沙盘图"}
          </button>
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
            className={
              view === "table"
                ? "rounded-lg bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
                : "rounded-lg px-4 py-2 text-xs font-semibold text-[#57534E]"
            }
          >
            {isEn ? "Condition Table" : "条件对照表"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50/75 px-3 py-1 font-semibold text-emerald-800 md:inline-flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {isEn ? `Fits ${evaluation.fitCount}` : `可以看 ${evaluation.fitCount} 条`}
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border border-rose-300/80 bg-rose-50/75 px-3 py-1 font-semibold text-rose-800 md:inline-flex">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount} 条`}
          </span>
          {contextShiftCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/80 px-3 py-1 font-semibold text-amber-900">
              {isEn
                ? `⚠ External conflict / update ${contextShiftCount}`
                : `⚠ 站外有冲突/更新 ${contextShiftCount}`}
            </span>
          )}
          {corroboratedCount > 0 && (
            <span className="xray-fact-badge-corroborated inline-flex items-center gap-1 rounded-full border border-[#0066FF]/30 bg-[#EBF3FF] px-3 py-1 font-semibold text-[#0066FF]">
              {isEn
                ? `✓ External matches ${corroboratedCount}`
                : `✓ 站外有佐证 ${corroboratedCount}`}
            </span>
          )}
        </div>
      </div>

      {/* 桌面端主视图：四象限沙盘图 / 条件对照表（仅 md+ 渲染，避免手机端横滑裁切） */}
      <div className="hidden md:block">
      {/* 四象限二维沙盘图 */}
      <div
        role="region"
        aria-label={isEn ? "Four-quadrant comparison board" : "四象限条件对比沙盘图"}
        className={
          view === "chart"
            ? "overflow-x-auto rounded-3xl border border-[#E4E2D8] bg-white shadow-sm"
            : "hidden"
        }
      >
        {/* 顶部一行极简直观坐标图例 */}
        <div className="flex min-w-[740px] items-center justify-between gap-4 border-b border-[#EFECE4] bg-[#FAFAF7]/90 px-5 py-2.5 text-xs font-semibold">
          <span className="text-rose-700">
            {isEn ? "❌ Mismatch" : "❌ 不合条件"}
          </span>
          <span className="text-[11px] font-medium text-[#6E6A63]">
            {isEn ? "↑ Higher effort · ↓ Easier" : "↑ 更费劲 · ↓ 更省事"}
          </span>
          <span className="text-emerald-700">
            {isEn ? "✅ Fits you" : "✅ 适合你"}
          </span>
        </div>

        {/* 四象限棋盘主画布 */}
        <div
          ref={boardRef}
          className="xray-board-canvas relative h-[520px] w-full min-w-[740px] select-none overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-rose-500/[0.06] via-rose-500/[0.03] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-emerald-500/[0.07] via-emerald-500/[0.03] to-transparent"
          />

          {/* 四象限柔和低干扰水印标题 */}
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute left-4 top-3.5 select-none text-xs font-bold tracking-wide text-rose-700/45"
          >
            {isEn ? "Skip · High effort" : "别照抄 · 费劲"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 left-4 select-none text-xs font-bold tracking-wide text-rose-700/45"
          >
            {isEn ? "Skip · Easy" : "别照抄 · 省事"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute right-4 top-3.5 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            {isEn ? "Fits · High effort" : "适合你 · 投入高"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 right-4 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            {isEn ? "Fits · Top picks" : "适合你 · 优先看"}
          </div>

          {/* SVG 中央十字分界线 + 仅悬停/选中红卡时显现的断裂虚线 */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${boardSize.width} ${boardSize.height}`}
          >
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`v-${ratio}`}
                x1={boardSize.width * ratio}
                y1={0}
                x2={boardSize.width * ratio}
                y2={boardSize.height}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`h-${ratio}`}
                x1={0}
                y1={boardSize.height * ratio}
                x2={boardSize.width}
                y2={boardSize.height * ratio}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}

            <line
              x1={0}
              y1={boardSize.height * 0.5}
              x2={boardSize.width}
              y2={boardSize.height * 0.5}
              stroke="rgba(100,116,139,0.34)"
              strokeDasharray="6 6"
              strokeWidth="1.25"
            />
            <line
              x1={boardSize.width * 0.5}
              y1={0}
              x2={boardSize.width * 0.5}
              y2={boardSize.height}
              stroke="rgba(100,116,139,0.48)"
              strokeDasharray="6 6"
              strokeWidth="1.5"
            />
          </svg>

          {/* 定宽防重叠可交互回答胶囊 */}
          {evaluation.evaluatedNodes.map((item) => {
            const isFit = item.status === "fit";
            const dot = getVoteDotSize(item.node.voteupCount, isEn);
            const isSelected = selectedNodeId === item.node.id;
            const pxX = (item.x / 100) * boardSize.width;
            const pxY = (item.y / 100) * boardSize.height;
            const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
            const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
            const headline =
              isEn && item.node.displayClaim ? item.node.displayClaim : item.node.shortClaim;

            const matchedChoiceLabels = getMatchedChoiceLabels(item, slidersById);

            let pulseRingClass = "";
            let pulseInnerClass = "";
            if (controlPulse) {
              const pulseReq = item.requirements.find(
                (r) => r.sliderId === controlPulse.sliderId,
              );
              if (controlPulse.kind === "range") {
                if (pulseReq) {
                  if (pulseReq.passed) {
                    pulseRingClass = "xray-choice-hit-ring";
                    pulseInnerClass = "xray-choice-hit-pulse";
                  } else {
                    pulseRingClass = "xray-choice-block-ring";
                    pulseInnerClass = "xray-choice-block-shake";
                  }
                } else {
                  pulseInnerClass = "xray-choice-idle-breath";
                }
              } else {
                const pulseSlider = slidersById[controlPulse.sliderId];
                const pulseActiveChoices = pulseSlider
                  ? getChoiceLevels(pulseSlider, selections)
                  : [];
                if (pulseReq && pulseActiveChoices.length > 0) {
                  if (pulseReq.passed) {
                    pulseRingClass = "xray-choice-hit-ring";
                    pulseInnerClass = "xray-choice-hit-pulse";
                  } else {
                    pulseRingClass = "xray-choice-block-ring";
                    pulseInnerClass = "xray-choice-block-shake";
                  }
                } else {
                  pulseInnerClass = "xray-choice-idle-breath";
                }
              }
            }

            return (
              <button
                key={item.node.id}
                type="button"
                onClick={() => onSelectNode(item.node.id)}
                onMouseEnter={() => setHoveredNodeId(item.node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{
                  transform: `translate3d(${pxX}px, ${pxY}px, 0) translate(-50%, -50%)`,
                }}
                className={`xray-node-capsule group absolute left-0 top-0 w-[192px] rounded-2xl border px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50 ${
                  isFit
                    ? "z-20 border-emerald-400/75 bg-white/95 shadow-sm hover:z-30 hover:border-emerald-500 hover:shadow-md"
                    : "z-10 border-rose-300/80 bg-[#FBF6F6]/90 opacity-85 shadow-xs hover:z-30 hover:border-rose-500 hover:opacity-100 hover:shadow-md"
                } ${isSelected ? "z-30 ring-2 ring-[#0066FF]" : ""} ${pulseRingClass}`}
              >
                <div className={`relative ${pulseInnerClass}`}>
                  {item.node.circuitBreaker && (
                    <span
                      className={`absolute -right-5 -top-[18px] inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-extrabold shadow-xs ${
                        item.node.circuitBreaker.kind === "corroborated"
                          ? "xray-fact-badge-corroborated border-[#0066FF]/35 bg-[#EBF3FF] text-[#0066FF]"
                          : "xray-breaker-pulse border-amber-400 bg-amber-50 text-amber-900"
                      }`}
                    >
                      {item.node.circuitBreaker.kind === "corroborated"
                        ? isEn
                          ? "✓ External match"
                          : "✓ 站外有佐证"
                        : isEn
                          ? "⚠ External conflict / update"
                          : "⚠ 站外有冲突/更新"}
                    </span>
                  )}

                  {stance && stanceVisual && (
                    <div className="mb-1 flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                      >
                        {stance.label}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <span
                      title={dot.label}
                      className={`mt-1 inline-block shrink-0 rounded-full ${
                        dot.neutral
                          ? "border-2 border-[#8A867E] bg-transparent"
                          : isFit
                            ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]"
                            : "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.14)]"
                      }`}
                      style={{ width: dot.size, height: dot.size }}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`line-clamp-2 text-xs font-bold leading-snug ${
                          isFit ? "text-[#1A1917]" : "text-[#4A3B3D]"
                        }`}
                      >
                        {headline}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {isFit ? (
                          <span className="font-medium text-emerald-700">
                            {isEn
                              ? `✓ Matches ${item.passedRequirements.length}`
                              : `✓ 符合 ${item.passedRequirements.length} 项`}
                          </span>
                        ) : (
                          <span className="rounded bg-rose-600/12 px-1.5 py-0.5 font-bold text-rose-700">
                            {isEn
                              ? `Mismatch: ${item.primaryConflictShortLabel}${
                                  item.failedRequirements.length > 1
                                    ? ` +${item.failedRequirements.length - 1}`
                                    : ""
                                }`
                              : `不满足：${item.primaryConflictShortLabel}${
                                  item.failedRequirements.length > 1
                                    ? ` 等${item.failedRequirements.length}项`
                                    : ""
                                }`}
                          </span>
                        )}
                        <span className="truncate text-[#8A867E]">
                          {item.node.authorName
                            ? item.node.authorName
                            : isEn
                              ? "Zhihu Answer"
                              : "知乎回答"}
                        </span>
                      </div>

                      {isFit && matchedChoiceLabels.length > 0 && (
                        <div className="mt-1">
                          <span className="xray-choice-match-tag inline-flex max-w-[152px] items-center truncate rounded bg-[#0066FF]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0066FF]">
                            {isEn
                              ? `✓ ${matchedChoiceLabels[0]}`
                              : `✓ 贴合「${matchedChoiceLabels[0]}」`}
                            {matchedChoiceLabels.length > 1
                              ? ` +${matchedChoiceLabels.length - 1}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 条件对照矩阵表视图（可视化打勾 / 打叉矩阵） */}
      {view === "table" && (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E2D8] bg-white shadow-2xs">
          <table
            aria-label={isEn ? "Condition comparison matrix" : "条件对照矩阵表"}
            className="w-full min-w-[840px] text-left text-sm"
          >
            <thead className="bg-[#FAFAF7] text-xs text-[#57534E]">
              <tr>
                <th scope="col" className="w-[260px] px-4 py-3 font-bold text-[#1A1917]">
                  {isEn ? "Viewpoint / Author" : "核心观点 / 答主"}
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center font-bold text-[#1A1917]">
                  {isEn ? "Status" : "当前结论"}
                </th>
                {sliders.map((slider) => {
                  const currentTag = formatSliderCurrentHeader(slider, selections, isEn);
                  return (
                    <th
                      key={slider.id}
                      scope="col"
                      className="min-w-[108px] px-2.5 py-3 text-center align-top"
                    >
                      <div className="font-bold text-[#1A1917]">{slider.shortLabel}</div>
                      <div
                        title={currentTag}
                        className="mt-0.5 truncate text-[11px] font-normal text-[#0066FF]"
                      >
                        {isEn ? `Now: ${currentTag}` : `当前：${currentTag}`}
                      </div>
                    </th>
                  );
                })}
                <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#1A1917]">
                  {isEn ? "Summary" : "摘要依据"}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...fitNodes, ...conflictNodes].map((item) => {
                const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
                const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                const headline =
                  isEn && item.node.displayClaim
                    ? item.node.displayClaim
                    : item.node.shortClaim;

                return (
                  <tr
                    key={item.node.id}
                    className="border-t border-[#EFECE4] align-middle transition-colors hover:bg-[#FAFAF7]/70"
                  >
                    {/* 第 1 列：立场 + 一句话核心观点 + 答主 + 熔断徽章 */}
                    <td className="max-w-[280px] px-4 py-3.5">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                          >
                            {stance.label}
                          </span>
                        )}
                        {item.node.circuitBreaker && (
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                              item.node.circuitBreaker.kind === "corroborated"
                                ? "xray-fact-badge-corroborated border-[#0066FF]/35 bg-[#EBF3FF] text-[#0066FF]"
                                : "border-amber-400/70 bg-amber-50 text-amber-900"
                            }`}
                          >
                            {item.node.circuitBreaker.kind === "corroborated"
                              ? isEn
                                ? "✓ External match"
                                : "✓ 站外有佐证"
                              : isEn
                                ? "⚠ External conflict / update"
                                : "⚠ 站外有冲突/更新"}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectNode(item.node.id)}
                        className="line-clamp-2 text-left text-xs font-bold leading-snug text-[#1A1917] transition-colors hover:text-[#0066FF] sm:text-[13px]"
                      >
                        {headline}
                      </button>
                      <p className="mt-1 truncate text-[11px] text-[#8A867E]">
                        {item.node.authorName ?? (isEn ? "Zhihu Answer" : "知乎回答")}
                      </p>
                    </td>

                    {/* 第 2 列：当前结论状态胶囊 */}
                    <td className="whitespace-nowrap px-3 py-3.5 text-center">
                      {item.status === "fit" ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                          {isEn ? "✓ Fits you" : "✓ 可以看"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-rose-300/80 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-800">
                          {isEn ? "✕ Skip" : "✕ 别照抄"}
                        </span>
                      )}
                    </td>

                    {/* 中间 N 列：每个条件的超短打勾/打叉胶囊 */}
                    {sliders.map((slider) => {
                      const req = item.requirements.find((r) => r.sliderId === slider.id);
                      const cell = formatMatrixCell(slider, req, isEn);

                      if (cell.status === "any") {
                        return (
                          <td
                            key={slider.id}
                            className="whitespace-nowrap px-2.5 py-3.5 text-center"
                          >
                            <span
                              title={cell.tooltip}
                              className="inline-flex items-center rounded-full bg-slate-100/90 px-2.5 py-0.5 text-[11px] font-medium text-[#8A867E]"
                            >
                              {cell.badge}
                            </span>
                          </td>
                        );
                      }

                      if (cell.status === "pass") {
                        return (
                          <td
                            key={slider.id}
                            className="whitespace-nowrap px-2.5 py-3.5 text-center"
                          >
                            <div
                              title={cell.tooltip}
                              className="inline-flex flex-col items-center gap-0.5"
                            >
                              <span className="inline-flex items-center rounded-full border border-emerald-300/70 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                {cell.badge}
                              </span>
                              {cell.subtext && (
                                <span className="max-w-[96px] truncate text-[10px] text-[#6E6A63]">
                                  {cell.subtext}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={slider.id}
                          className="whitespace-nowrap px-2.5 py-3.5 text-center"
                        >
                          <span
                            title={cell.tooltip}
                            className="inline-flex max-w-[116px] items-center truncate rounded-full border border-rose-300/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700"
                          >
                            {cell.badge}
                          </span>
                        </td>
                      );
                    })}

                    {/* 最后 1 列：查看摘要按钮 */}
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectNode(item.node.id)}
                        className="inline-flex items-center rounded-lg px-2 py-1 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#EBF3FF]/70"
                      >
                        {isEn ? "View →" : "查看摘要 →"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>

      {/* 手机端分组竖排卡片流（仅 < md 展示，0 横向滚动，结论清晰可读） */}
      <div className="space-y-4 md:hidden">
        {/* 分组 1：✅ 适合你（默认展开） */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-700">
              <span>{isEn ? `✅ Fits you (${mobileFitNodes.length})` : `✅ 适合你（${mobileFitNodes.length} 条）`}</span>
            </h3>
            <span className="text-[11px] font-medium text-[#8A867E]">
              {isEn ? "Tap card for summary" : "点卡片看摘要"}
            </span>
          </div>

          {mobileFitNodes.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-5 text-center shadow-2xs">
              <p className="text-xs font-semibold text-[#57534E]">
                {isEn
                  ? "No answers match all current conditions yet."
                  : "当前条件下暂无完全符合的回答"}
              </p>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className="mt-3 inline-flex items-center rounded-full bg-[#0066FF] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors active:bg-[#0052CC]"
              >
                {isEn ? "Adjust your conditions" : "调整你的条件"}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {mobileFitNodes.map((item) => {
                const isSelected = selectedNodeId === item.node.id;
                const stance = item.node.stanceId
                  ? stanceById[item.node.stanceId]
                  : undefined;
                const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                const headline =
                  isEn && item.node.displayClaim
                    ? item.node.displayClaim
                    : item.node.shortClaim;
                const matchedChoiceLabels = getMatchedChoiceLabels(item, slidersById);
                const voteInfo =
                  item.node.voteupCount !== null
                    ? getVoteDotSize(item.node.voteupCount, isEn)
                    : null;
                const authorText =
                  item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答");

                return (
                  <button
                    key={item.node.id}
                    type="button"
                    onClick={() => onSelectNode(item.node.id)}
                    className={`w-full rounded-2xl border bg-white p-3.5 text-left shadow-2xs transition-transform active:scale-[0.99] ${
                      isSelected
                        ? "border-[#0066FF] ring-2 ring-[#0066FF]/20"
                        : "border-emerald-400/75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${stanceVisual.pillClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${stanceVisual.dotClass}`}
                            />
                            <span>{stance.label}</span>
                          </span>
                        )}
                        {item.node.circuitBreaker && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.node.circuitBreaker.kind === "corroborated"
                                ? "bg-[#0066FF]/12 text-[#0066FF]"
                                : "bg-amber-500/15 text-amber-800"
                            }`}
                          >
                            {item.node.circuitBreaker.kind === "corroborated"
                              ? isEn
                                ? "✓ External match"
                                : "✓ 站外有佐证"
                              : isEn
                                ? "⚠ External update"
                                : "⚠ 站外有冲突/更新"}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#0066FF]">
                        {isEn ? "Details →" : "详情 →"}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-3 text-sm font-bold leading-snug text-[#1A1917]">
                      {headline}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6E6A63]">
                      <span className="font-semibold text-emerald-700">
                        {isEn
                          ? `✓ Fits ${item.passedRequirements.length}`
                          : `✓ 符合 ${item.passedRequirements.length} 项`}
                      </span>
                      {matchedChoiceLabels.slice(0, 2).map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-full bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-semibold text-[#0066FF]"
                        >
                          {lbl}
                        </span>
                      ))}
                      <span aria-hidden="true" className="text-[#CFCBC0]">
                        ·
                      </span>
                      <span className="truncate font-medium text-[#57534E]">
                        {authorText}
                      </span>
                      {voteInfo && (
                        <>
                          <span aria-hidden="true" className="text-[#CFCBC0]">
                            ·
                          </span>
                          <span className="tabular-nums text-[#8A867E]">
                            {voteInfo.label}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 分组 2：❌ 别照抄（默认展开，可一键折叠收起） */}
        {conflictNodes.length > 0 && (
          <div className="space-y-2.5">
            <button
              type="button"
              aria-expanded={mobileConflictExpanded}
              onClick={() => setMobileConflictExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-rose-300/75 bg-rose-50/75 px-3.5 py-2 text-left text-xs font-bold text-rose-800 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                <span>
                  {isEn
                    ? `Skip · ${conflictNodes.length}`
                    : `别照抄 · ${conflictNodes.length} 条`}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-rose-700">
                {mobileConflictExpanded
                  ? isEn
                    ? "Hide ▴"
                    : "收起 ▴"
                  : isEn
                    ? "Show ▾"
                    : "展开 ▾"}
              </span>
            </button>

            {mobileConflictExpanded && (
              <div className="space-y-2.5">
                {conflictNodes.map((item) => {
                  const isSelected = selectedNodeId === item.node.id;
                  const stance = item.node.stanceId
                    ? stanceById[item.node.stanceId]
                    : undefined;
                  const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                  const headline =
                    isEn && item.node.displayClaim
                      ? item.node.displayClaim
                      : item.node.shortClaim;
                  const voteInfo =
                    item.node.voteupCount !== null
                      ? getVoteDotSize(item.node.voteupCount, isEn)
                      : null;
                  const authorText =
                    item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答");

                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      onClick={() => onSelectNode(item.node.id)}
                      className={`w-full rounded-2xl border bg-[#FBF6F6]/90 p-3.5 text-left transition-transform active:scale-[0.99] ${
                        isSelected
                          ? "border-[#0066FF] ring-2 ring-[#0066FF]/20"
                          : "border-rose-300/80"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.failedRequirements.map((req) => (
                          <span
                            key={req.sliderId}
                            className="inline-flex items-center rounded-full border border-rose-300/80 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700"
                          >
                            {isEn
                              ? `Mismatch: ${req.sliderShortLabel || req.sliderLabel}`
                              : `不满足：${req.sliderShortLabel || req.sliderLabel}`}
                          </span>
                        ))}
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${stanceVisual.pillClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${stanceVisual.dotClass}`}
                            />
                            <span>{stance.label}</span>
                          </span>
                        )}
                        {item.node.circuitBreaker && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.node.circuitBreaker.kind === "corroborated"
                                ? "bg-[#0066FF]/12 text-[#0066FF]"
                                : "bg-amber-500/15 text-amber-800"
                            }`}
                          >
                            {item.node.circuitBreaker.kind === "corroborated"
                              ? isEn
                                ? "✓ External match"
                                : "✓ 站外有佐证"
                              : isEn
                                ? "⚠ External update"
                                : "⚠ 站外有冲突/更新"}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 line-clamp-3 text-sm font-bold leading-snug text-[#4A3B3D]">
                        {headline}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex min-w-0 items-center gap-1.5 text-[#8A867E]">
                          <span className="truncate font-medium">{authorText}</span>
                          {voteInfo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 tabular-nums">
                                {voteInfo.label}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold text-rose-700">
                          {isEn ? "Why? →" : "看冲突原因 →"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      </div>

      {/* 手机端条件调节底部抽屉 Bottom Sheet（仅 < md 展示，调参时实时看数量变化） */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? "Adjust your situation" : "调整你的真实情况"}
          onClick={() => setMobileSheetOpen(false)}
          className="fixed inset-0 z-50 flex flex-col justify-end bg-[#141311]/45 backdrop-blur-[2px] md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[#E4E2D8] bg-white shadow-2xl"
          >
            {/* 固定顶栏：拖拽指示条 + 标题 + 实时反馈条 */}
            <div className="shrink-0 border-b border-[#EFECE4] px-4 pb-3 pt-2.5">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#D6D3C9]"
              />
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#1A1917]">
                  {isEn ? "Your situation" : "你的真实情况"}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onResetLevels}
                    className="xray-ctrl-option rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2.5 py-1 text-[11px] font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                  >
                    {isEn ? "Reset ↺" : "恢复默认 ↺"}
                  </button>
                  <button
                    type="button"
                    aria-label={isEn ? "Close" : "关闭"}
                    onClick={() => setMobileSheetOpen(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] text-xs font-bold text-[#57534E]"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50/80 px-2 py-0.5 font-bold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {isEn ? `Fits ${evaluation.fitCount}` : `可以看 ${evaluation.fitCount}`}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300/80 bg-rose-50/80 px-2 py-0.5 font-bold text-rose-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount}`}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium text-[#57534E]">
                  {verdict.headline}
                </span>
              </div>
            </div>

            {/* 中间可滚动条件卡片区 */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
              {renderConditionCards("mobile")}
            </div>

            {/* 底部固定确认 CTA */}
            <div className="shrink-0 border-t border-[#EFECE4] bg-white px-4 py-3">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="w-full rounded-full bg-[#0066FF] py-2.5 text-center text-sm font-bold text-white shadow-xs transition-colors active:bg-[#0052CC]"
              >
                {evaluation.fitCount > 0
                  ? isEn
                    ? `View ${evaluation.fitCount} matching answers`
                    : `查看 ${evaluation.fitCount} 条适合你的回答`
                  : isEn
                    ? "Done — view summary"
                    : "暂无完全符合，先收起查看"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
