"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import { KanshanXRaySpot, type KanshanXRayMood } from "./KanshanXRaySpot";
import {
  evaluateAnswerFreshness,
  isZhihuColumn,
  resolveCommentNuance,
  resolvePromoCue,
} from "./xray-source-signals";
import {
  buildConditionVerdictSummary,
  getChoiceSelection,
  getRangeSelection,
  getSliderKind,
  isCustomConditionLevel,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  CustomConditionLevel,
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
  questionTitle: string;
  sliders: XRaySlider[];
  questionMode?: XRayQuestionMode;
  stances?: XRayStanceOption[];
  selections: ConditionSelectionMap;
  evaluation: ForceFieldEvaluation;
  selectedNodeId: string | null;
  onChangeLevel: (sliderId: string, level: SliderLevel | null) => void;
  onToggleChoice: (sliderId: string, level: SliderLevel) => void;
  onApplyCustomCondition: (
    sliderId: string,
    custom: CustomConditionLevel | null,
  ) => void;
  onApplyTippingPoint: (tippingPoint: TippingPoint) => void;
  onSelectNode: (nodeId: string) => void;
  /** 议题是否强时效（缺省按普通题处理） */
  isFastMoving?: boolean;
  /** 时效判断参照时间（秒） */
  referenceNowSec?: number;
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
    const sel = getChoiceSelection(slider, selections);
    if (isCustomConditionLevel(sel)) {
      return `✦ ${sel.label}`;
    }
    if (sel.length === 0) return isEn ? "Not sure" : "不清楚";
    const labels = sel.slice(0, 2).map((lvl) => slider.levels[lvl]);
    const joined = labels.join("/");
    return sel.length > 2 ? `${joined}+` : joined;
  }
  const sel = getRangeSelection(slider, selections);
  if (sel === null) return isEn ? "Not sure" : "不清楚";
  if (isCustomConditionLevel(sel)) return `✦ ${sel.label}`;
  return slider.levels[sel];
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
  questionTitle,
  sliders,
  questionMode,
  stances,
  selections,
  evaluation,
  selectedNodeId,
  onChangeLevel,
  onToggleChoice,
  onApplyCustomCondition,
  onApplyTippingPoint,
  onSelectNode,
  isFastMoving = false,
  referenceNowSec,
}: ForceFieldBoardProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const freshnessNowSec = referenceNowSec ?? Math.floor(Date.now() / 1000);
  function freshnessSuffix(editTime: number | null | undefined): string {
    const f = evaluateAnswerFreshness(editTime, isFastMoving, freshnessNowSec);
    if (!f.yearMonth) return "";
    return " · " + (f.isOlder ? "⏱ " : "") + f.yearMonth;
  }
  function freshnessHint(editTime: number | null | undefined): string | undefined {
    const f = evaluateAnswerFreshness(editTime, isFastMoving, freshnessNowSec);
    if (!f.isOlder) return undefined;
    return isEn
      ? "Written a while ago; check for newer changes before relying on it."
      : "该回答写作时间较早，参考前建议先核对近况。";
  }

  const boardRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 920, height: 560 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileConflictExpanded, setMobileConflictExpanded] = useState(true);
  const [introActive, setIntroActive] = useState(true);
  const [askOpenBySlider, setAskOpenBySlider] = useState<Record<string, boolean>>({});
  const [askDraftBySlider, setAskDraftBySlider] = useState<Record<string, string>>({});
  const [askLoadingBySlider, setAskLoadingBySlider] = useState<Record<string, boolean>>({});
  const [askHistoryBySlider, setAskHistoryBySlider] = useState<
    Record<string, Array<{ role: "user" | "assistant"; content: string }>>
  >({});
  const [askQuickRepliesBySlider, setAskQuickRepliesBySlider] = useState<
    Record<string, string[]>
  >({});
  const [askErrorBySlider, setAskErrorBySlider] = useState<Record<string, string | null>>({});
  const [savedCustomBySlider, setSavedCustomBySlider] = useState<
    Record<string, CustomConditionLevel | null>
  >({});
  const [customExpandedBySlider, setCustomExpandedBySlider] = useState<
    Record<string, boolean>
  >({});
  const askTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const prevQuestionTitleRef = useRef(questionTitle);
  const rangeChangeHandledRef = useRef<string | null>(null);
  const [controlPulse, setControlPulse] = useState<{
    sliderId: string;
    kind: "range" | "choice";
    tick: number;
  } | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const pulseFrameRef = useRef<number | null>(null);
  const pulseTickRef = useRef(0);

  useEffect(() => {
    if (prevQuestionTitleRef.current === questionTitle) return;
    prevQuestionTitleRef.current = questionTitle;
    setSavedCustomBySlider({});
    setCustomExpandedBySlider({});
    setAskOpenBySlider({});
    setAskHistoryBySlider({});
    setAskQuickRepliesBySlider({});
    setAskDraftBySlider({});
    setAskErrorBySlider({});
  }, [questionTitle]);

  useEffect(() => {
    const customUpdates: Array<[string, CustomConditionLevel]> = [];
    for (let i = 0; i < sliders.length; i++) {
      const sid = sliders[i].id;
      const rawSel = selections[sid];
      if (isCustomConditionLevel(rawSel)) {
        customUpdates.push([sid, rawSel]);
      }
    }
    if (customUpdates.length === 0) return;

    setSavedCustomBySlider((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < customUpdates.length; i++) {
        const [sid, customVal] = customUpdates[i];
        if (prev[sid] !== customVal) {
          next[sid] = customVal;
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    setCustomExpandedBySlider((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < customUpdates.length; i++) {
        const sid = customUpdates[i][0];
        if (prev[sid] === undefined) {
          next[sid] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [sliders, selections]);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntroActive(false), 780);
    return () => window.clearTimeout(timer);
  }, []);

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
    setIntroActive(false);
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

  function focusAskTextarea(sliderId: string) {
    window.requestAnimationFrame(() => {
      const preferredKey = `${mobileSheetOpen ? "mobile" : "desktop"}-${sliderId}`;
      const fallbackKey = `${mobileSheetOpen ? "desktop" : "mobile"}-${sliderId}`;
      const el =
        askTextareaRefs.current[preferredKey] ?? askTextareaRefs.current[fallbackKey];
      el?.focus({ preventScroll: true });
    });
  }

  function openAskPanel(sliderId: string, prefill?: string) {
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: true }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
    if (prefill !== undefined) {
      setAskDraftBySlider((prev) => ({ ...prev, [sliderId]: prefill }));
    }
    focusAskTextarea(sliderId);
  }

  function closeAskPanel(sliderId: string) {
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: false }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
  }

  function clearSliderAskDialog(sliderId: string) {
    setAskHistoryBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskDraftBySlider((prev) => ({ ...prev, [sliderId]: "" }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
  }

  function handleRefineCustomLevel(sliderId: string, pinned: CustomConditionLevel) {
    if (askOpenBySlider[sliderId]) {
      closeAskPanel(sliderId);
      return;
    }
    setCustomExpandedBySlider((prev) => ({ ...prev, [sliderId]: true }));
    const existingHistory = askHistoryBySlider[sliderId] ?? [];
    if (existingHistory.length === 0) {
      const seeded: Array<{ role: "user" | "assistant"; content: string }> = [];
      if (pinned.userInput && pinned.userInput.trim().length > 0) {
        seeded.push({ role: "user", content: pinned.userInput.trim() });
      }
      seeded.push({
        role: "assistant",
        content: isEn
          ? `Placed as "${pinned.label}": ${pinned.explanation}`
          : `已落位为「${pinned.label}」：${pinned.explanation}`,
      });
      setAskHistoryBySlider((prev) => ({ ...prev, [sliderId]: seeded }));
    }
    openAskPanel(sliderId, "");
  }

  function handleActivatePinnedCustom(
    sliderId: string,
    kind: "range" | "choice",
    pinned: CustomConditionLevel,
  ) {
    triggerControlPulse(sliderId, kind);
    onApplyCustomCondition(sliderId, pinned);
  }

  function handleDeleteCustomLevel(
    sliderId: string,
    kind: "range" | "choice",
    isActive: boolean,
  ) {
    setSavedCustomBySlider((prev) => ({ ...prev, [sliderId]: null }));
    setCustomExpandedBySlider((prev) => {
      const next = { ...prev };
      delete next[sliderId];
      return next;
    });
    clearSliderAskDialog(sliderId);
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: false }));
    if (isActive) {
      triggerControlPulse(sliderId, kind);
      onApplyCustomCondition(sliderId, null);
    }
  }

  async function handleAskKanshanSubmit(slider: XRaySlider, overrideText?: string) {
    if (askLoadingBySlider[slider.id]) return;
    const isQuickReply = overrideText !== undefined;
    const draft = (overrideText ?? askDraftBySlider[slider.id] ?? "").trim();
    if (draft.length < 2) {
      setAskErrorBySlider((prev) => ({
        ...prev,
        [slider.id]: isEn
          ? "Please add a short note (2+ chars) so Kanshan can place you."
          : "请至少输入 2 个字描述你的具体情况，看山才能帮你定位。",
      }));
      return;
    }

    const kind = getSliderKind(slider);
    const priorHistory = (askHistoryBySlider[slider.id] ?? []).slice(-4);
    setAskHistoryBySlider((prev) => ({
      ...prev,
      [slider.id]: [
        ...(prev[slider.id] ?? []),
        { role: "user" as const, content: draft },
      ].slice(-6),
    }));
    if (!isQuickReply) {
      setAskDraftBySlider((prev) => ({ ...prev, [slider.id]: "" }));
    }
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [slider.id]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [slider.id]: null }));
    setAskLoadingBySlider((prev) => ({ ...prev, [slider.id]: true }));

    try {
      const res = await fetch("/api/xray/estimate-condition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: questionTitle,
          sliderLabel: slider.label,
          sliderKind: kind,
          levels: slider.levels,
          userInput: draft,
          history: priorHistory,
          locale,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?:
          | { uncertain: true; explanation: string; quickReplies?: string[] }
          | { uncertain: false; customLevel: CustomConditionLevel };
        message?: string;
      } | null;

      if (!res.ok || !json?.data) {
        if (!isQuickReply) {
          setAskDraftBySlider((prev) => ({
            ...prev,
            [slider.id]: prev[slider.id] || draft,
          }));
        }
        setAskErrorBySlider((prev) => ({
          ...prev,
          [slider.id]:
            json?.message ||
            (isEn
              ? "Kanshan is temporarily busy. You can still pick a tier directly."
              : "看山暂时忙碌，你也可以直接点击上方预设档位。"),
        }));
        return;
      }

      if (json.data.uncertain) {
        const replyExplain = json.data.explanation;
        const quickReplies = Array.isArray(json.data.quickReplies)
          ? json.data.quickReplies
          : [];
        setAskHistoryBySlider((prev) => ({
          ...prev,
          [slider.id]: [
            ...(prev[slider.id] ?? []),
            { role: "assistant" as const, content: replyExplain },
          ].slice(-6),
        }));
        setAskQuickRepliesBySlider((prev) => ({
          ...prev,
          [slider.id]: quickReplies,
        }));
        return;
      }

      const nextCustom = json.data.customLevel;
      const placementSummary = isEn
        ? `Placed as "${nextCustom.label}": ${nextCustom.explanation}`
        : `已落位为「${nextCustom.label}」：${nextCustom.explanation}`;
      setAskHistoryBySlider((prev) => ({
        ...prev,
        [slider.id]: [
          ...(prev[slider.id] ?? []),
          { role: "assistant" as const, content: placementSummary },
        ].slice(-6),
      }));
      setAskQuickRepliesBySlider((prev) => ({ ...prev, [slider.id]: [] }));
      setAskErrorBySlider((prev) => ({ ...prev, [slider.id]: null }));
      setSavedCustomBySlider((prev) => ({ ...prev, [slider.id]: nextCustom }));
      setCustomExpandedBySlider((prev) => ({ ...prev, [slider.id]: true }));
      triggerControlPulse(slider.id, kind);
      onApplyCustomCondition(slider.id, nextCustom);
      closeAskPanel(slider.id);
    } catch {
      if (!isQuickReply) {
        setAskDraftBySlider((prev) => ({
          ...prev,
          [slider.id]: prev[slider.id] || draft,
        }));
      }
      setAskErrorBySlider((prev) => ({
        ...prev,
        [slider.id]: isEn
          ? "Network error while asking Kanshan. Please retry or pick a tier."
          : "网络波动，看山暂时没收到，请重试或直接点选预设档位。",
      }));
    } finally {
      setAskLoadingBySlider((prev) => ({ ...prev, [slider.id]: false }));
    }
  }

  function handleLevelSelect(sliderId: string, level: SliderLevel | null) {
    closeAskPanel(sliderId);
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
    triggerControlPulse(sliderId, "range");
    onChangeLevel(sliderId, level);
  }

  function handleChoiceClick(sliderId: string, level: SliderLevel) {
    closeAskPanel(sliderId);
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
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
    if (evaluation.evaluatedNodes[i].status !== "fit") continue;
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

  let hasAnyActiveCondition = false;
  for (let i = 0; i < sliders.length; i++) {
    const s = sliders[i];
    if (getSliderKind(s) === "choice") {
      const sel = getChoiceSelection(s, selections);
      if (isCustomConditionLevel(sel) || sel.length > 0) {
        hasAnyActiveCondition = true;
        break;
      }
    } else {
      if (getRangeSelection(s, selections) !== null) {
        hasAnyActiveCondition = true;
        break;
      }
    }
  }
  const isFilteringActive = evaluation.hasActiveCondition ?? hasAnyActiveCondition;
  const isUnfiltered = !isFilteringActive;

  const { nearFitNodes, nearFitIdMap } = useMemo(() => {
    const idMap: Record<string, boolean> = {};
    if (!isFilteringActive || evaluation.fitCount > 0 || conflictNodes.length === 0) {
      return { nearFitNodes: [] as typeof conflictNodes, nearFitIdMap: idMap };
    }
    const oneGap = conflictNodes.filter((n) => n.failedRequirements.length === 1);
    let pool = oneGap;
    if (pool.length === 0) {
      let minFailCount = Infinity;
      for (let i = 0; i < conflictNodes.length; i++) {
        if (conflictNodes[i].failedRequirements.length < minFailCount) {
          minFailCount = conflictNodes[i].failedRequirements.length;
        }
      }
      pool = conflictNodes.filter((n) => n.failedRequirements.length === minFailCount);
    }
    const sorted = [...pool].sort(
      (a, b) =>
        a.totalGap - b.totalGap ||
        (b.node.voteupCount ?? -1) - (a.node.voteupCount ?? -1),
    );
    const picked = sorted.slice(0, 2);
    for (let i = 0; i < picked.length; i++) {
      idMap[picked[i].node.id] = true;
    }
    return { nearFitNodes: picked, nearFitIdMap: idMap };
  }, [isFilteringActive, evaluation.fitCount, conflictNodes]);
  const primaryNearFit = nearFitNodes[0] ?? null;
  const primaryNearFitGap = primaryNearFit?.failedRequirements.length ?? 1;

  function renderConditionCards(idPrefix: string) {
    return sliders.map((slider) => {
      const kind = getSliderKind(slider);
      const isTippingSlider = tippingPoint?.sliderId === slider.id;
      const isConflictFocused = Boolean(activeConflictSliderIds[slider.id]);
      const isAskOpen = Boolean(askOpenBySlider[slider.id]);
      const isAskLoading = Boolean(askLoadingBySlider[slider.id]);
      const sliderHistory = askHistoryBySlider[slider.id] ?? [];
      const sliderQuickReplies = askQuickRepliesBySlider[slider.id] ?? [];
      const askError = askErrorBySlider[slider.id] ?? null;
      const askDraft = askDraftBySlider[slider.id] ?? "";

      const choiceSel = kind === "choice" ? getChoiceSelection(slider, selections) : null;
      const rangeSel = kind === "range" ? getRangeSelection(slider, selections) : null;
      const activeCustomLevel =
        kind === "choice"
          ? isCustomConditionLevel(choiceSel)
            ? choiceSel
            : null
          : isCustomConditionLevel(rangeSel)
            ? rangeSel
            : null;
      const pinnedCustomLevel = activeCustomLevel ?? savedCustomBySlider[slider.id] ?? null;
      const isCustomActive = Boolean(activeCustomLevel);
      const isCustomExpanded = customExpandedBySlider[slider.id] ?? true;
      const selectedChoices =
        kind === "choice" && !activeCustomLevel && Array.isArray(choiceSel)
          ? choiceSel
          : [];
      const currentPresetLevel =
        kind === "range" && !activeCustomLevel && typeof rangeSel === "number"
          ? (rangeSel as SliderLevel)
          : null;
      const isUnsure =
        kind === "choice"
          ? !activeCustomLevel && selectedChoices.length === 0
          : !activeCustomLevel && currentPresetLevel === null;
      const hasPendingFollowup =
        !pinnedCustomLevel &&
        (sliderQuickReplies.length > 0 ||
          (sliderHistory.length > 0 &&
            sliderHistory[sliderHistory.length - 1].role === "assistant"));

      const cardToneClass = isConflictFocused
        ? "xray-ctrl-card-conflict-focus border-rose-400 bg-rose-50/55 ring-2 ring-rose-500/20"
        : isCustomActive
          ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
          : isTippingSlider
            ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
            : "border-[#EAE7DF] bg-[#FAFAF7]/75";

      const askButtonClass = pinnedCustomLevel
        ? isCustomExpanded || isAskOpen
          ? "border-[#0066FF]/45 bg-[#EBF3FF] text-[#0066FF]"
          : "xray-ctrl-option border-[#0066FF]/35 bg-white text-[#0066FF] hover:bg-[#EBF3FF]/80"
        : isAskOpen
          ? "border-[#0066FF]/45 bg-[#EBF3FF] text-[#0066FF]"
          : hasPendingFollowup
            ? "border-[#0066FF]/50 bg-[#EBF3FF] text-[#0066FF] shadow-2xs"
            : isUnsure
              ? "border-[#0066FF]/35 bg-[#F4F8FF] text-[#0066FF] hover:border-[#0066FF]/60 hover:bg-[#EBF3FF]"
              : "xray-ctrl-option border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF]/45 hover:bg-[#EBF3FF]/70 hover:text-[#0066FF]";

      const askButtonLabel = pinnedCustomLevel
        ? isCustomExpanded || isAskOpen
          ? isEn
            ? "Collapse ▴"
            : "收起 ▴"
          : isEn
            ? "Expand ▾"
            : "展开 ▾"
        : isAskOpen
          ? isEn
            ? "Close ▴"
            : "收起 ▴"
          : hasPendingFollowup
            ? isEn
              ? "● Continue AI ▾"
              : "● 继续问 AI ▾"
            : isUnsure
              ? isEn
                ? "Not sure · Ask AI ▾"
                : "不清楚 · 问 AI ▾"
              : isEn
                ? "✨ Ask AI ▾"
                : "✨ 问 AI ▾";

      const handleHeaderControlClick = () => {
        if (pinnedCustomLevel) {
          if (isCustomExpanded || isAskOpen) {
            setCustomExpandedBySlider((prev) => ({ ...prev, [slider.id]: false }));
            closeAskPanel(slider.id);
          } else {
            setCustomExpandedBySlider((prev) => ({ ...prev, [slider.id]: true }));
          }
          return;
        }
        if (isAskOpen) closeAskPanel(slider.id);
        else openAskPanel(slider.id);
      };

      const askHeaderControl = (
        <button
          type="button"
          aria-expanded={pinnedCustomLevel ? isCustomExpanded || isAskOpen : isAskOpen}
          onClick={handleHeaderControlClick}
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${askButtonClass}`}
        >
          {askButtonLabel}
        </button>
      );

      const askKanshanBox = (
        <div
          className={`xray-ai-collapse ${isAskOpen ? "" : "pointer-events-none"}`}
          data-open={isAskOpen ? "true" : "false"}
          aria-hidden={!isAskOpen}
        >
          <div className="xray-ai-collapse-inner">
            <div className="pt-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskKanshanSubmit(slider);
                }}
                className="xray-ai-dialog-surface rounded-xl border border-[#0066FF]/30 bg-[#F4F8FF] p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#0066FF]">
                    {isEn
                      ? "Kanshan AI · Describe your case"
                      : "看山 AI · 用大白话描述你的情况"}
                  </span>
                  {sliderHistory.length > 0 && (
                    <button
                      type="button"
                      tabIndex={isAskOpen ? undefined : -1}
                      disabled={isAskLoading}
                      onClick={() => clearSliderAskDialog(slider.id)}
                      className="shrink-0 text-[10px] font-semibold text-[#6E6A63] hover:text-[#1A1917] disabled:opacity-50"
                    >
                      {isEn ? "Clear" : "清空"}
                    </button>
                  )}
                </div>

                {sliderHistory.length > 0 && (
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
                    {sliderHistory.map((msg, msgIdx) => (
                      <div
                        key={msgIdx}
                        className={`flex ${
                          msg.role === "user" ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[92%] rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed ${
                            msg.role === "user"
                              ? "bg-[#0066FF] font-medium text-white"
                              : "border border-[#E4E2D8] bg-white text-[#3D3A36]"
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isAskLoading && sliderQuickReplies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sliderQuickReplies.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        tabIndex={isAskOpen ? undefined : -1}
                        onClick={() => void handleAskKanshanSubmit(slider, reply)}
                        className="xray-ctrl-option rounded-full border border-[#0066FF]/35 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#EBF3FF]"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  ref={(el) => {
                    askTextareaRefs.current[`${idPrefix}-${slider.id}`] = el;
                  }}
                  rows={2}
                  tabIndex={isAskOpen ? undefined : -1}
                  value={askDraft}
                  disabled={isAskLoading}
                  onChange={(e) =>
                    setAskDraftBySlider((prev) => ({
                      ...prev,
                      [slider.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void handleAskKanshanSubmit(slider);
                    }
                  }}
                  placeholder={
                    pinnedCustomLevel
                      ? isEn
                        ? "Tell Kanshan AI how to adjust…"
                        : "告诉看山 AI 想怎么微调（如：其实我更偏省会岗位…）"
                      : sliderHistory.length > 0
                        ? isEn
                          ? "Reply with a quick detail…"
                          : "补充一句回答看山的追问，或点上方快捷选项…"
                        : isEn
                          ? `e.g. my situation for "${slider.shortLabel || slider.label}"…`
                          : `如：我不确定「${slider.shortLabel || slider.label}」算哪档，我的情况是…`
                  }
                  className="mt-2 block w-full resize-none rounded-lg border border-[#E4E2D8] bg-white px-2.5 py-1.5 text-[11px] leading-relaxed text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none disabled:opacity-60"
                />

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#8A867E]">
                    {isEn ? "Enter to send" : "Enter 发送"}
                  </span>
                  <button
                    type="submit"
                    tabIndex={isAskOpen ? undefined : -1}
                    disabled={isAskLoading}
                    className="shrink-0 rounded-lg bg-[#0066FF] px-3 py-1 text-[11px] font-bold text-white shadow-2xs transition-colors hover:bg-[#0052CC] disabled:opacity-60"
                  >
                    {isAskLoading
                      ? isEn
                        ? "Thinking…"
                        : "看山分析中…"
                      : isEn
                        ? "Send to AI"
                        : "发送给看山 AI"}
                  </button>
                </div>

                {askError && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-rose-700">
                    {askError}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      );

      const customLevelCard = pinnedCustomLevel ? (
        <div
          className={`xray-ai-result-pop mt-2 rounded-xl border p-2.5 transition-colors ${
            isCustomActive
              ? "xray-ai-pinned-active border-[#0066FF]/40 bg-[#EBF3FF]/80"
              : "xray-ai-pinned-idle border-dashed border-[#0066FF]/35 bg-white/90 hover:border-[#0066FF]/70 hover:bg-[#F4F8FF]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            {isCustomActive ? (
              <span className="min-w-0 truncate text-[11px] font-bold text-[#0066FF]">
                ✦ {pinnedCustomLevel.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleActivatePinnedCustom(slider.id, kind, pinnedCustomLevel)
                }
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                <span className="min-w-0 truncate text-[11px] font-bold text-[#1A1917]">
                  ✦ {pinnedCustomLevel.label}
                </span>
                <span className="shrink-0 rounded-full bg-[#0066FF]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0066FF]">
                  {isEn ? "Use AI tier" : "点此切回"}
                </span>
              </button>
            )}

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleRefineCustomLevel(slider.id, pinnedCustomLevel)}
                className={`xray-ctrl-option rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  isAskOpen
                    ? "border-[#0066FF] bg-[#EBF3FF] text-[#0066FF]"
                    : "border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF] hover:text-[#0066FF]"
                }`}
              >
                {isAskOpen
                  ? isEn
                    ? "Hide chat"
                    : "收起对话"
                  : isEn
                    ? "Refine"
                    : "继续调整"}
              </button>
              <button
                type="button"
                aria-label={isEn ? "Remove custom tier" : "删除专属档位"}
                onClick={() => handleDeleteCustomLevel(slider.id, kind, isCustomActive)}
                className="xray-ctrl-option inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#E4E2D8] bg-white text-[11px] font-bold text-[#6E6A63] transition-colors hover:border-rose-300 hover:text-rose-700"
              >
                ×
              </button>
            </div>
          </div>

          {pinnedCustomLevel.explanation && (
            <div
              className="xray-ai-collapse"
              data-open={isCustomExpanded ? "true" : "false"}
              aria-hidden={!isCustomExpanded}
            >
              <div className="xray-ai-collapse-inner">
                <p className="pt-1.5 text-[11px] leading-relaxed text-[#57534E]">
                  {pinnedCustomLevel.explanation}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : null;

      if (kind === "choice") {
        return (
          <div
            key={slider.id}
            className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3 transition-all duration-200 xl:p-2.5 ${cardToneClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1A1917]">{slider.label}</span>
              {askHeaderControl}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5 xl:mt-2">
              {slider.levels.map((choiceLabel, idx) => {
                const level = idx as SliderLevel;
                const active = selectedChoices.indexOf(level) !== -1;
                const isNeighborHighlight = Boolean(
                  activeCustomLevel &&
                    activeCustomLevel.neighborLevels.indexOf(level) !== -1,
                );
                return (
                  <button
                    key={choiceLabel}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleChoiceClick(slider.id, level)}
                    className={`rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${
                      active
                        ? "border-[#0066FF] bg-[#0066FF] text-white shadow-2xs"
                        : isNeighborHighlight
                          ? "border-[#0066FF]/45 bg-[#EBF3FF]/80 text-[#0066FF] shadow-[0_0_0_2px_rgba(0,102,255,0.08)]"
                          : "xray-ctrl-option border-[#E4E2D8] bg-white text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF]"
                    }`}
                  >
                    {choiceLabel}
                  </button>
                );
              })}
            </div>

            {customLevelCard}
            {askKanshanBox}
          </div>
        );
      }

      const sliderInputValue =
        currentPresetLevel !== null
          ? currentPresetLevel
          : activeCustomLevel
            ? Math.round(activeCustomLevel.position)
            : slider.defaultLevel;

      const customSpan =
        activeCustomLevel && activeCustomLevel.neighborLevels.length >= 2
          ? {
              leftPct: (activeCustomLevel.neighborLevels[0] / 3) * 100,
              widthPct:
                ((activeCustomLevel.neighborLevels[
                  activeCustomLevel.neighborLevels.length - 1
                ] -
                  activeCustomLevel.neighborLevels[0]) /
                  3) *
                100,
            }
          : null;

      return (
        <div
          key={slider.id}
          className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3 transition-all duration-200 xl:p-2.5 ${cardToneClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-slider-${slider.id}`}
              className="text-xs font-bold text-[#1A1917]"
            >
              {slider.label}
            </label>
            {askHeaderControl}
          </div>

          <div className="relative mt-2 flex h-6 items-center select-none xl:mt-1.5">
            <div
              aria-hidden="true"
              className="relative h-1.5 w-full rounded-full bg-[#E6E4DC]"
            >
              {currentPresetLevel !== null && (
                <div
                  style={{ width: `${(currentPresetLevel / 3) * 100}%` }}
                  className="h-full rounded-full bg-[#0066FF] transition-all duration-150"
                />
              )}
              {customSpan && (
                <div
                  style={{
                    left: `${customSpan.leftPct}%`,
                    width: `${customSpan.widthPct}%`,
                  }}
                  className="absolute inset-y-0 rounded-full bg-[#0066FF]/45 transition-all duration-150"
                />
              )}
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[7px] top-1/2 -translate-y-1/2"
            >
              {[0, 1, 2, 3].map((stepIdx) => (
                <span
                  key={stepIdx}
                  style={{ left: `${(stepIdx / 3) * 100}%` }}
                  className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#CFCBC0]/85"
                />
              ))}
              {pinnedCustomLevel &&
                !isCustomActive &&
                Number.isInteger(pinnedCustomLevel.position) && (
                  <span
                    style={{ left: `${(pinnedCustomLevel.position / 3) * 100}%` }}
                    className="xray-ai-pinned-diamond absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-[#0066FF]/75 bg-white/95 shadow-[0_0_0_3px_rgba(0,102,255,0.12)]"
                  />
                )}
              {currentPresetLevel !== null && (
                <span
                  style={{ left: `${(currentPresetLevel / 3) * 100}%` }}
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0066FF] shadow-sm transition-all duration-150"
                />
              )}
              {activeCustomLevel && (
                <span
                  style={{ left: `${(activeCustomLevel.position / 3) * 100}%` }}
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[4px] border-2 border-white bg-[#0066FF] shadow-[0_0_0_4px_rgba(0,102,255,0.2)] transition-all duration-150"
                />
              )}
            </div>

            <input
              id={`${idPrefix}-slider-${slider.id}`}
              type="range"
              min={0}
              max={3}
              step={1}
              value={sliderInputValue}
              aria-valuetext={
                activeCustomLevel
                  ? `✦ ${activeCustomLevel.label}`
                  : currentPresetLevel !== null
                    ? slider.levels[currentPresetLevel]
                    : isEn
                      ? "Not sure"
                      : "不清楚"
              }
              onPointerDown={() => {
                if (rangeChangeHandledRef.current === slider.id) {
                  rangeChangeHandledRef.current = null;
                }
              }}
              onChange={(e) => {
                rangeChangeHandledRef.current = slider.id;
                handleLevelSelect(slider.id, Number(e.target.value) as SliderLevel);
              }}
              onClick={(e) => {
                if (isUnsure && rangeChangeHandledRef.current !== slider.id) {
                  handleLevelSelect(
                    slider.id,
                    Number(e.currentTarget.value) as SliderLevel,
                  );
                }
                rangeChangeHandledRef.current = null;
              }}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />

            {pinnedCustomLevel &&
              !isCustomActive &&
              !Number.isInteger(pinnedCustomLevel.position) && (
                <div className="pointer-events-none absolute inset-x-[7px] top-1/2 z-20 -translate-y-1/2">
                  <button
                    type="button"
                    onClick={() =>
                      handleActivatePinnedCustom(slider.id, "range", pinnedCustomLevel)
                    }
                    style={{ left: `${(pinnedCustomLevel.position / 3) * 100}%` }}
                    title={
                      isEn
                        ? `Switch back to AI tier: ${pinnedCustomLevel.label}`
                        : `点击切回 AI 档位：${pinnedCustomLevel.label}`
                    }
                    aria-label={
                      isEn
                        ? `Switch back to AI tier ${pinnedCustomLevel.label}`
                        : `点击切回 AI 档位 ${pinnedCustomLevel.label}`
                    }
                    className="pointer-events-auto absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50"
                  >
                    <span className="xray-ai-pinned-diamond h-3.5 w-3.5 rotate-45 rounded-[3px] border-2 border-[#0066FF]/75 bg-white/95 shadow-[0_0_0_3px_rgba(0,102,255,0.12)] transition-transform hover:scale-110" />
                  </button>
                </div>
              )}
          </div>

          <div className="mt-1.5 grid grid-cols-4 gap-1 xl:mt-1">
            {slider.levels.map((tickLabel, idx) => {
              const level = idx as SliderLevel;
              const active = currentPresetLevel === level;
              const isNeighborHighlight = Boolean(
                activeCustomLevel &&
                  activeCustomLevel.neighborLevels.indexOf(level) !== -1,
              );
              return (
                <button
                  key={tickLabel}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    handleLevelSelect(slider.id, active ? null : level)
                  }
                  className={`rounded-lg px-1 py-1 text-center text-[10px] leading-tight transition-colors ${
                    active
                      ? "bg-[#0066FF] font-bold text-white shadow-2xs"
                      : isNeighborHighlight
                        ? "border border-[#0066FF]/45 bg-[#EBF3FF]/80 font-semibold text-[#0066FF] shadow-[0_0_0_2px_rgba(0,102,255,0.08)]"
                        : "xray-ctrl-option bg-white/80 text-[#6E6A63] hover:bg-[#EBF3FF] hover:text-[#0066FF]"
                  }`}
                >
                  {tickLabel}
                </button>
              );
            })}
          </div>

          {customLevelCard}
          {askKanshanBox}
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
            const isCustom = isCustomConditionLevel(selections[slider.id]);
            return (
              <button
                key={slider.id}
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  hasConflict
                    ? "border-rose-300 bg-rose-50/75 text-rose-800"
                    : isCustom
                      ? "border-[#0066FF]/45 bg-[#EBF3FF]/80 text-[#0066FF]"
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
      <div
        className={`hidden w-full rounded-3xl border border-[#E4E2D8] bg-white p-3.5 shadow-xs sm:p-4 md:block xl:sticky xl:top-[68px] xl:w-[292px] xl:shrink-0 ${
          introActive ? "xray-enter-panel" : ""
        }`}
      >
        <div className="mb-3">
          <h3 className="text-sm font-bold text-[#1A1917]">
            {isEn ? "Your situation" : "你的真实情况"}
          </h3>
          <p className="mt-1 text-[11px] leading-snug text-[#6E6A63]">
            {isEn
              ? 'Pick a tier that fits you, or tap "Not sure · Ask AI" to describe your case'
              : "点选贴近你的档位；拿不准可点「不清楚 · 问 AI」直接问看山"}
          </p>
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
        style={introActive ? { animationDelay: "60ms" } : undefined}
        className={`rounded-2xl border border-[#E4E2D8] bg-white p-3.5 shadow-2xs sm:px-5 sm:py-3.5 ${
          introActive ? "xray-enter-panel" : ""
        }`}
      >
        {/* 1. 左侧微缩刘看山 + 动态条件风向主句 */}
        <div
          className={`flex gap-3 ${verdict.subline ? "items-start" : "items-center"}`}
        >
          <KanshanXRaySpot
            mode="mini"
            mood={kanshanMood}
            isFastMoving={isFastMoving}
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
                        ? "⚠ External update"
                        : "⚠ 站外提示变化"}
                  </span>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#0066FF] group-hover:underline">
                {isEn ? "View →" : "查看 →"}
              </span>
            </button>
          </div>
        )}

        {!anchorNode && primaryNearFit && (
          <div className="mt-3 border-t border-[#EFECE4] pt-2.5">
            <button
              type="button"
              onClick={() => onSelectNode(primaryNearFit.node.id)}
              className="xray-near-fit-card xray-ctrl-option group flex w-full flex-row items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50/75 px-3 py-2 text-left text-xs transition-colors hover:border-amber-500"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="shrink-0 font-bold text-amber-800">
                  {isEn
                    ? `★ Closest (${primaryNearFitGap} ${primaryNearFitGap === 1 ? "gap" : "gaps"}):`
                    : `★ 最接近参考（仅差 ${primaryNearFitGap} 项）：`}
                </span>
                <span className="shrink-0 font-semibold text-[#1A1917]">
                  {primaryNearFit.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")}
                </span>
                <span aria-hidden="true" className="text-[#B8B4AC]">
                  ·
                </span>
                <span className="line-clamp-1 min-w-0 flex-1 text-[#57534E]">
                  {isEn
                    ? `"${primaryNearFit.node.displayClaim || primaryNearFit.node.shortClaim}"`
                    : `“${primaryNearFit.node.shortClaim}”`}
                </span>
                {primaryNearFit.primaryConflictShortLabel && (
                  <span className="shrink-0 rounded-full border border-amber-300/80 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    {isEn
                      ? `Only misses "${primaryNearFit.primaryConflictShortLabel}"`
                      : `仅差「${primaryNearFit.primaryConflictShortLabel}」`}
                  </span>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-amber-800 group-hover:underline">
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
        !hasAnyActiveCondition ? (
          <div className="rounded-2xl border border-[#0066FF]/20 bg-[#F4F8FF] px-4 py-2.5 text-xs font-medium text-[#57534E]">
            <span className="hidden md:inline">
              {isEn
                ? '💡 Pick a few conditions on the left (or tap "Not sure · Ask AI" for Kanshan) to filter answers for your situation.'
                : '💡 在左侧选几项你的真实情况（拿不准可点「不清楚 · 问 AI」问看山），立刻筛出适合你的建议'}
            </span>
            <span className="md:hidden">
              {isEn
                ? '💡 Tap "Tune" above to pick conditions (or tap "Not sure · Ask AI" for Kanshan).'
                : '💡 点击顶部「调条件」选择你的情况（拿不准可点「不清楚 · 问 AI」问看山）'}
            </span>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/65 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {isEn
              ? contextShiftCount > 0
                ? `✓ All ${evaluation.fitCount} answers match; check ⚠ cards for external updates.`
                : `✓ All ${evaluation.fitCount} answers match your current conditions.`
              : contextShiftCount > 0
                ? `✓ 当前 ${evaluation.fitCount} 条都符合；有「⚠」标记的建议点开核对`
                : `✓ 当前 ${evaluation.fitCount} 条回答都符合你的条件`}
          </div>
        )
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
          contextShiftCount === 0 && corroboratedCount === 0 && !isFastMoving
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
          {isUnfiltered ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-[#D8D4C9] bg-[#FAFAF7] px-3 py-1 font-semibold text-[#57534E] md:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#8A867E]" />
              {isEn
                ? `Unfiltered ${evaluation.evaluatedNodes.length}`
                : `待筛选 ${evaluation.evaluatedNodes.length} 条`}
            </span>
          ) : (
            <>
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50/75 px-3 py-1 font-semibold text-emerald-800 md:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isEn ? `Fits ${evaluation.fitCount}` : `可以看 ${evaluation.fitCount} 条`}
              </span>
              <span className="hidden items-center gap-1.5 rounded-full border border-rose-300/80 bg-rose-50/75 px-3 py-1 font-semibold text-rose-800 md:inline-flex">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount} 条`}
              </span>
            </>
          )}
          {contextShiftCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/80 px-3 py-1 font-semibold text-amber-900">
              {isEn
                ? `⚠ External update ${contextShiftCount}`
                : `⚠ 站外提示变化 ${contextShiftCount}`}
            </span>
          )}
          {corroboratedCount > 0 && (
            <span className="xray-fact-badge-corroborated inline-flex items-center gap-1 rounded-full border border-[#0066FF]/30 bg-[#EBF3FF] px-3 py-1 font-semibold text-[#0066FF]">
              {isEn
                ? `✓ External matches ${corroboratedCount}`
                : `✓ 站外有佐证 ${corroboratedCount}`}
            </span>
          )}
          {isFastMoving && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-50/90 px-3 py-1 font-bold text-amber-900">
              {isEn
                ? "⏱ Time-sensitive · Check dates"
                : "⏱ 强时效议题 · 注意写作时间"}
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
        <div className="flex min-w-[840px] items-center justify-between gap-4 border-b border-[#EFECE4] bg-[#FAFAF7]/90 px-5 py-2.5 text-xs font-semibold">
          {isUnfiltered ? (
            <>
              <span className="text-[#6E6A63]">
                {isEn ? "Pick conditions on left to split" : "选左侧条件后自动分流"}
              </span>
              <span className="text-[11px] font-medium text-[#6E6A63]">
                {isEn ? "↑ Higher effort · ↓ Easier" : "↑ 更费劲 · ↓ 更省事"}
              </span>
              <span className="text-[#57534E]">
                {isEn
                  ? `All ${evaluation.evaluatedNodes.length} answers`
                  : `全部 ${evaluation.evaluatedNodes.length} 条回答`}
              </span>
            </>
          ) : (
            <>
              <span className="text-rose-700">
                {isEn ? "❌ Mismatch" : "❌ 不合条件"}
              </span>
              <span className="text-[11px] font-medium text-[#6E6A63]">
                {isEn ? "↑ Higher effort · ↓ Easier" : "↑ 更费劲 · ↓ 更省事"}
              </span>
              <span className="text-emerald-700">
                {isEn ? "✅ Fits you" : "✅ 适合你"}
              </span>
            </>
          )}
        </div>

        {/* 四象限棋盘主画布 */}
        <div
          ref={boardRef}
          className="xray-board-canvas relative h-[520px] w-full min-w-[840px] select-none overflow-hidden"
        >
          {introActive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
            >
              <div className="xray-board-beam" />
            </div>
          )}
          {!isUnfiltered && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-rose-500/[0.06] via-rose-500/[0.03] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-emerald-500/[0.07] via-emerald-500/[0.03] to-transparent"
              />
            </>
          )}

          {/* 四象限柔和低干扰水印标题 */}
          {isUnfiltered ? (
            <>
              <div
                aria-hidden="true"
                className="xray-quadrant-watermark pointer-events-none absolute left-4 top-3.5 select-none text-xs font-bold tracking-wide text-[#8A867E]/65"
              >
                {isEn ? "Higher effort" : "更费劲 · 投入高"}
              </div>
              <div
                aria-hidden="true"
                className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 left-4 select-none text-xs font-bold tracking-wide text-[#8A867E]/65"
              >
                {isEn ? "Easier to start" : "更省事 · 上手快"}
              </div>
            </>
          ) : (
            <>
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
            </>
          )}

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
            {!isUnfiltered && (
              <line
                x1={boardSize.width * 0.5}
                y1={0}
                x2={boardSize.width * 0.5}
                y2={boardSize.height}
                stroke="rgba(100,116,139,0.48)"
                strokeDasharray="6 6"
                strokeWidth="1.5"
              />
            )}
          </svg>

          {/* 定宽防重叠可交互回答胶囊 */}
          {evaluation.evaluatedNodes.map((item, idx) => {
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
            const commentNuance = resolveCommentNuance(item.node);
            const isNearFit = Boolean(nearFitIdMap[item.node.id]);
            const freshness = evaluateAnswerFreshness(
              item.node.editTime,
              isFastMoving,
              freshnessNowSec,
            );
            const promoCue = resolvePromoCue(item.node);
            const hasFitSignalPills =
              (isFit || isUnfiltered) &&
              ((freshness.isOlder && Boolean(freshness.yearMonth)) ||
                commentNuance.hasNuance ||
                promoCue.hasPromoCue);

            let pulseRingClass = "";
            let pulseInnerClass = "";
            if (controlPulse) {
              const pulseReq = item.requirements.find(
                (r) => r.sliderId === controlPulse.sliderId,
              );
              const pulseSlider = slidersById[controlPulse.sliderId];
              if (controlPulse.kind === "range") {
                const rangeVal = pulseSlider
                  ? getRangeSelection(pulseSlider, selections)
                  : null;
                if (pulseReq && rangeVal !== null) {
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
                const choiceSel = pulseSlider
                  ? getChoiceSelection(pulseSlider, selections)
                  : [];
                const hasActiveChoice =
                  isCustomConditionLevel(choiceSel) || choiceSel.length > 0;
                if (pulseReq && hasActiveChoice) {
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
              <div
                key={item.node.id}
                style={{
                  transform: `translate3d(${pxX}px, ${pxY}px, 0) translate(-50%, -50%)`,
                }}
                className={`xray-node-pos absolute left-0 top-0 ${
                  isSelected
                    ? "z-30"
                    : isFit
                      ? "z-20 hover:z-30"
                      : "z-10 hover:z-30"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (introActive) setIntroActive(false);
                    onSelectNode(item.node.id);
                  }}
                  onMouseEnter={() => setHoveredNodeId(item.node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  style={
                    introActive
                      ? { animationDelay: `${110 + idx * 45}ms` }
                      : undefined
                  }
                  className={`xray-node-capsule group block w-[192px] rounded-2xl border px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50 ${
                    isUnfiltered
                      ? "border-[#D8D4C9] bg-white/95 shadow-sm hover:border-[#0066FF]/55 hover:shadow-md"
                      : isFit
                        ? "border-emerald-400/75 bg-white/95 shadow-sm hover:border-emerald-500 hover:shadow-md"
                        : isNearFit
                          ? "xray-near-fit-card border-dashed border-amber-400/90 bg-amber-50/70 opacity-100 shadow-sm hover:border-amber-500 hover:shadow-md"
                          : "border-rose-300/80 bg-[#FBF6F6]/90 opacity-85 shadow-xs hover:border-rose-500 hover:opacity-100 hover:shadow-md"
                  } ${isSelected ? "ring-2 ring-[#0066FF]" : ""} ${pulseRingClass} ${
                    introActive ? "xray-card-drop" : ""
                  }`}
                >
                <div className={`relative ${pulseInnerClass}`}>
                  {isFit && item.node.circuitBreaker && (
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
                          ? "⚠ External update"
                          : "⚠ 站外提示变化"}
                    </span>
                  )}

                  {(isNearFit || (stance && stanceVisual)) && (
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      {stance && stanceVisual && (
                        <span
                          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                        >
                          {stance.label}
                        </span>
                      )}
                      {isNearFit && (
                        <span className="inline-flex items-center rounded-md border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-900">
                          {isEn
                            ? `Near match · ${item.failedRequirements.length} gap`
                            : `近似参考 · 仅差 ${item.failedRequirements.length} 项`}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <span
                      title={dot.label}
                      className={`mt-1 inline-block shrink-0 rounded-full ${
                        dot.neutral
                          ? "border-2 border-[#8A867E] bg-transparent"
                          : isUnfiltered
                            ? "bg-[#8A867E]"
                            : isFit
                              ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]"
                              : "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.14)]"
                      }`}
                      style={{ width: dot.size, height: dot.size }}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`line-clamp-2 text-xs font-bold leading-snug ${
                          isFit || isUnfiltered ? "text-[#1A1917]" : "text-[#4A3B3D]"
                        }`}
                      >
                        {headline}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {isUnfiltered ? (
                          <span className="font-medium text-[#6E6A63]">
                            {isEn
                              ? `Unfiltered · ${item.requirements.length} conditions`
                              : `待筛选 · 含 ${item.requirements.length} 项前提`}
                          </span>
                        ) : isFit ? (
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

                      {hasFitSignalPills && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {freshness.isOlder && freshness.yearMonth && (
                            <span
                              title={freshnessHint(item.node.editTime)}
                              className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800"
                            >
                              {isEn
                                ? `⏱ ${freshness.yearMonth} older`
                                : `⏱ ${freshness.yearMonth} 较早`}
                            </span>
                          )}
                          {commentNuance.hasNuance && (
                            <span
                              title={
                                isEn
                                  ? "Comments add nuance—click to view"
                                  : "评论区有不同视角或前提补充，点开查看"
                              }
                              className="xray-nuance-pill inline-flex items-center rounded-full border border-indigo-300/80 bg-indigo-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-indigo-700"
                            >
                              {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                            </span>
                          )}
                          {promoCue.hasPromoCue && (
                            <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800">
                              {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
                            </span>
                          )}
                        </div>
                      )}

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
              </div>
            );
          })}

          {isFilteringActive && evaluation.fitCount === 0 && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-1/2 items-center justify-center p-6">
              <div className="xray-near-fit-card pointer-events-auto max-w-[300px] rounded-2xl border border-amber-300/85 bg-white/95 p-4 text-center shadow-md backdrop-blur-xs">
                <p className="text-xs font-bold leading-relaxed text-[#1A1917]">
                  {nearFitNodes.length > 0
                    ? isEn
                      ? `No full match yet · ${nearFitNodes.length} near-match ${nearFitNodes.length === 1 ? "answer" : "answers"} (${primaryNearFitGap} gap) highlighted on the left`
                      : `当前条件较严，暂无完全匹配 · 左侧已标出 ${nearFitNodes.length} 篇「仅差 ${primaryNearFitGap} 项」近似参考`
                    : isEn
                      ? "No answers match all current conditions yet."
                      : "当前条件较严，暂无完全匹配"}
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {tippingPoint && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerControlPulse(tippingPoint.sliderId, tippingPoint.kind);
                        onApplyTippingPoint(tippingPoint);
                      }}
                      className="rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0052CC]"
                    >
                      {tippingPoint.actionText}
                    </button>
                  )}
                  {primaryNearFit && (
                    <button
                      type="button"
                      onClick={() => onSelectNode(primaryNearFit.node.id)}
                      className="rounded-full border border-amber-300/85 bg-amber-50/90 px-3.5 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:border-amber-500"
                    >
                      {isEn
                        ? `Inspect closest (${primaryNearFitGap} gap) →`
                        : "查看首条近似参考 →"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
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
                const isColumn = isZhihuColumn(item.node);
                const commentNuance = resolveCommentNuance(item.node);
                const isNearFit = Boolean(nearFitIdMap[item.node.id]);
                const freshness = evaluateAnswerFreshness(
                  item.node.editTime,
                  isFastMoving,
                  freshnessNowSec,
                );
                const promoCue = resolvePromoCue(item.node);
                const showSignals = item.status === "fit" || isUnfiltered;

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
                        {isNearFit && (
                          <span className="inline-flex items-center rounded-md border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-900">
                            {isEn
                              ? `Near match · ${item.failedRequirements.length} gap`
                              : `近似参考 · 仅差 ${item.failedRequirements.length} 项`}
                          </span>
                        )}
                        {item.status === "fit" && item.node.circuitBreaker && (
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
                                ? "⚠ External update"
                                : "⚠ 站外提示变化"}
                          </span>
                        )}
                        {showSignals && freshness.isOlder && freshness.yearMonth && (
                          <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800">
                            {isEn
                              ? `⏱ ${freshness.yearMonth} older`
                              : `⏱ ${freshness.yearMonth} 较早`}
                          </span>
                        )}
                        {showSignals && commentNuance.hasNuance && (
                          <span className="xray-nuance-pill inline-flex items-center rounded-full border border-indigo-300/80 bg-indigo-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-indigo-700">
                            {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                          </span>
                        )}
                        {showSignals && promoCue.hasPromoCue && (
                          <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800">
                            {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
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
                        {isColumn ? (isEn ? " · Column" : " · 专栏") : ""}
                        <span title={freshnessHint(item.node.editTime)}>
                          {freshnessSuffix(item.node.editTime)}
                        </span>
                      </p>
                    </td>

                    {/* 第 2 列：当前结论状态胶囊 */}
                    <td className="whitespace-nowrap px-3 py-3.5 text-center">
                      {isUnfiltered ? (
                        <span className="inline-flex items-center rounded-full border border-[#D8D4C9] bg-[#FAFAF7] px-2.5 py-1 text-xs font-semibold text-[#57534E]">
                          {isEn ? "Unfiltered" : "待筛选"}
                        </span>
                      ) : item.status === "fit" ? (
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
        {/* 分组 1：✅ 适合你 / 待筛选全部回答（默认展开） */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3
              className={`flex items-center gap-1.5 text-sm font-extrabold ${
                isUnfiltered ? "text-[#1A1917]" : "text-emerald-700"
              }`}
            >
              <span>
                {isUnfiltered
                  ? isEn
                    ? `All answers (${mobileFitNodes.length})`
                    : `全部回答（${mobileFitNodes.length} 条）`
                  : isEn
                    ? `✅ Fits you (${mobileFitNodes.length})`
                    : `✅ 适合你（${mobileFitNodes.length} 条）`}
              </span>
            </h3>
            <span className="text-[11px] font-medium text-[#8A867E]">
              {isEn ? "Tap card for summary" : "点卡片看摘要"}
            </span>
          </div>

          {mobileFitNodes.length === 0 ? (
            <div className="space-y-2.5">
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
              {primaryNearFit && (
                <button
                  type="button"
                  onClick={() => onSelectNode(primaryNearFit.node.id)}
                  className="xray-near-fit-card w-full rounded-2xl border border-dashed border-amber-400/90 bg-amber-50/75 p-3.5 text-left shadow-2xs transition-transform active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-800">
                    <span>
                      {isEn
                        ? `★ Closest near match (${primaryNearFitGap} gap)`
                        : `★ 最接近参考（仅差 ${primaryNearFitGap} 项）`}
                    </span>
                    <span>{isEn ? "Details →" : "详情 →"}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-[#1A1917]">
                    {isEn && primaryNearFit.node.displayClaim
                      ? primaryNearFit.node.displayClaim
                      : primaryNearFit.node.shortClaim}
                  </p>
                  {primaryNearFit.primaryConflictShortLabel && (
                    <p className="mt-1 text-[11px] text-amber-900">
                      {isEn
                        ? `Only misses "${primaryNearFit.primaryConflictShortLabel}"`
                        : `仅差「${primaryNearFit.primaryConflictShortLabel}」`}
                    </p>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {mobileFitNodes.map((item, idx) => {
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
                const commentNuance = resolveCommentNuance(item.node);
                const freshness = evaluateAnswerFreshness(
                  item.node.editTime,
                  isFastMoving,
                  freshnessNowSec,
                );
                const promoCue = resolvePromoCue(item.node);
                const voteInfo =
                  item.node.voteupCount !== null
                    ? getVoteDotSize(item.node.voteupCount, isEn)
                    : null;
                const authorText =
                  (item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")) +
                  freshnessSuffix(item.node.editTime);

                return (
                  <button
                    key={item.node.id}
                    type="button"
                    onClick={() => {
                      if (introActive) setIntroActive(false);
                      onSelectNode(item.node.id);
                    }}
                    style={
                      introActive
                        ? { animationDelay: `${90 + idx * 40}ms` }
                        : undefined
                    }
                    className={`w-full rounded-2xl border bg-white p-3.5 text-left shadow-2xs transition-transform active:scale-[0.99] ${
                      isSelected
                        ? "border-[#0066FF] ring-2 ring-[#0066FF]/20"
                        : isUnfiltered
                          ? "border-[#D8D4C9]"
                          : "border-emerald-400/75"
                    } ${introActive ? "xray-card-drop" : ""}`}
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
                                : "⚠ 站外提示变化"}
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
                      <span
                        className={`font-semibold ${
                          isUnfiltered ? "text-[#6E6A63]" : "text-emerald-700"
                        }`}
                      >
                        {isUnfiltered
                          ? isEn
                            ? `Unfiltered · ${item.requirements.length} conditions`
                            : `待筛选 · 含 ${item.requirements.length} 项前提`
                          : isEn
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
                      {((freshness.isOlder && Boolean(freshness.yearMonth)) ||
                        commentNuance.hasNuance ||
                        promoCue.hasPromoCue) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {freshness.isOlder && freshness.yearMonth && (
                            <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {isEn
                                ? `⏱ ${freshness.yearMonth} older`
                                : `⏱ ${freshness.yearMonth} 较早`}
                            </span>
                          )}
                          {commentNuance.hasNuance && (
                            <span className="xray-nuance-pill inline-flex items-center rounded-full border border-indigo-300/80 bg-indigo-50/90 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                              {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                            </span>
                          )}
                          {promoCue.hasPromoCue && (
                            <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50/90 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
                            </span>
                          )}
                        </div>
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
                {conflictNodes.map((item, idx) => {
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
                    (item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")) +
                    freshnessSuffix(item.node.editTime);

                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      onClick={() => {
                        if (introActive) setIntroActive(false);
                        onSelectNode(item.node.id);
                      }}
                      style={
                        introActive
                          ? { animationDelay: `${90 + (mobileFitNodes.length + idx) * 40}ms` }
                          : undefined
                      }
                      className={`w-full rounded-2xl border bg-[#FBF6F6]/90 p-3.5 text-left transition-transform active:scale-[0.99] ${
                        isSelected
                          ? "border-[#0066FF] ring-2 ring-[#0066FF]/20"
                          : "border-rose-300/80"
                      } ${introActive ? "xray-card-drop" : ""}`}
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
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-[#1A1917]">
                    {isEn ? "Your situation" : "你的真实情况"}
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#6E6A63]">
                    {isEn
                      ? 'Pick a tier that fits you, or tap "Not sure · Ask AI" to describe your case'
                      : "点选贴近你的档位；拿不准可点「不清楚 · 问 AI」直接问看山"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={isEn ? "Close" : "关闭"}
                  onClick={() => setMobileSheetOpen(false)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E4E2D8] bg-[#FAFAF7] text-xs font-bold text-[#57534E]"
                >
                  ✕
                </button>
              </div>

              <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                {isUnfiltered ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D8D4C9] bg-[#FAFAF7] px-2 py-0.5 font-semibold text-[#57534E]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8A867E]" />
                    {isEn
                      ? `Unfiltered ${evaluation.evaluatedNodes.length}`
                      : `待筛选 ${evaluation.evaluatedNodes.length}`}
                  </span>
                ) : (
                  <>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50/80 px-2 py-0.5 font-bold text-emerald-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {isEn ? `Fits ${evaluation.fitCount}` : `可以看 ${evaluation.fitCount}`}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300/80 bg-rose-50/80 px-2 py-0.5 font-bold text-rose-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                      {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount}`}
                    </span>
                  </>
                )}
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
                {isUnfiltered
                  ? isEn
                    ? `View all ${evaluation.evaluatedNodes.length} answers`
                    : `查看全部 ${evaluation.evaluatedNodes.length} 条回答`
                  : evaluation.fitCount > 0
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
