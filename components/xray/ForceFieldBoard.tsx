"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import { KanshanXRaySpot } from "./KanshanXRaySpot";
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

  const sliderIndexMap: Record<string, number> = {};
  const sliderConflictCounts: Record<string, number> = {};
  for (let i = 0; i < sliders.length; i++) {
    sliderIndexMap[sliders[i].id] = i;
    sliderConflictCounts[sliders[i].id] = 0;
  }
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    for (let j = 0; j < item.failedRequirements.length; j++) {
      const sid = item.failedRequirements[j].sliderId;
      sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
    }
  }

  const { tippingPoint, stanceSummary } = evaluation;
  const fitNodes = evaluation.evaluatedNodes.filter((n) => n.status === "fit");
  const conflictNodes = evaluation.evaluatedNodes.filter((n) => n.status === "conflict");
  const stanceFitTotal = stanceSummary.reduce((sum, item) => sum + item.fitCount, 0);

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
  const anchorNode = verdict.anchorNode;
  const anchorAuthor = anchorNode
    ? anchorNode.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")
    : "";
  const anchorClaim = anchorNode
    ? isEn && anchorNode.node.displayClaim
      ? anchorNode.node.displayClaim
      : anchorNode.node.shortClaim
    : "";

  return (
    <section aria-labelledby="xray-board-heading" className="space-y-4">
      {/* 顶部标题与简洁数量统计 */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-board-heading"
            className="text-lg font-bold tracking-tight text-[#1A1917] sm:text-xl"
          >
            {isEn
              ? "Dial in your real situation to see which answers actually fit"
              : "调出你的真实情况，看看哪些高赞不适合你"}
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            {isEn
              ? "Click any card to inspect the public Zhihu summary and condition breakdown"
              : "点任意一条建议卡片，可以查看知乎公开摘要与条件对照"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50/75 px-3 py-1 font-semibold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {isEn ? `Fits ${evaluation.fitCount}` : `可以看 ${evaluation.fitCount} 条`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/80 bg-rose-50/75 px-3 py-1 font-semibold text-rose-800">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount} 条`}
          </span>
          {evaluation.circuitBreakerCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/80 px-3 py-1 font-semibold text-amber-900">
              {isEn
                ? `⚠ Updated info ${evaluation.circuitBreakerCount}`
                : `⚠ 信息有更新 ${evaluation.circuitBreakerCount} 条`}
            </span>
          )}
        </div>
      </div>

      {/* 当前条件风向结论条（Condition Verdict Bar：动态风向句 + 对比色条 + ★ 最贴近参照） */}
      <div
        aria-live="polite"
        className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-4 shadow-2xs sm:px-5"
      >
        {/* 1. 左侧微缩刘看山 + 动态条件风向主句与客观说明 */}
        <div className="flex items-start gap-3">
          <KanshanXRaySpot mode="mini" className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1 flex-col gap-1.5 flex">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm font-bold leading-relaxed text-[#1A1917] sm:text-[15px]">
                {verdict.headline}
              </p>
              <span className="shrink-0 rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2.5 py-0.5 text-[10px] font-semibold text-[#6E6A63]">
                {isEn ? "Live condition readout" : "基于当前条件的摘要统计"}
              </span>
            </div>
            {verdict.subline && (
              <p className="text-xs leading-relaxed text-[#57534E]">
                {verdict.subline}
              </p>
            )}
          </div>
        </div>

        {/* 2. 立场/多方案计数分布与比例色条（当存在分类且绿区非空时呈现） */}
        {stanceSummary.length > 0 && stanceFitTotal > 0 && (
          <div className="mt-3 border-t border-[#EFECE4] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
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
              <span className="text-[11px] text-[#8A867E]">
                {verdict.questionMode === "multi_option"
                  ? isEn
                    ? "Matching option mix"
                    : "绿区具体方案分布"
                  : isEn
                    ? "Green-zone breakdown"
                    : "绿区立场占比"}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]"
            >
              {stanceSummary.map((item) => {
                if (item.fitCount <= 0) return null;
                const visual = getStanceVisual(item.tone);
                const widthPct = (item.fitCount / stanceFitTotal) * 100;
                return (
                  <div
                    key={item.id}
                    style={{ width: `${widthPct}%` }}
                    className={`h-full transition-[width] duration-300 ${visual.barClass} first:rounded-l-full last:rounded-r-full`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* 3. ★ 当前最贴近参照节点芯片（点击直接弹出右侧详情抽屉） */}
        {anchorNode && (
          <div className="mt-3 border-t border-[#EFECE4] pt-3">
            <button
              type="button"
              onClick={() => onSelectNode(anchorNode.node.id)}
              className="xray-ctrl-option group flex w-full flex-col items-start justify-between gap-2 rounded-xl border border-[#EAE7DF] bg-[#FAFAF7]/75 px-3 py-2 text-left text-xs transition-colors hover:border-[#0066FF]/50 hover:bg-[#EBF3FF]/45 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="shrink-0 font-bold text-[#0066FF]">
                  {isEn ? "★ Closest reference:" : "★ 当前最贴近参照："}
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
                  <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {isEn ? "⚠ Updated info" : "⚠ 含站外信息更新"}
                  </span>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#0066FF] group-hover:underline">
                {isEn ? "View summary & source →" : "查看摘要与出处 →"}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 条件变化提示条 */}
      {tippingPoint ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/70 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-[#1A1917] sm:text-[13px]">
            💡 {tippingPoint.actionText}
            {isEn ? "." : "。"}
          </p>
          <button
            type="button"
            onClick={() => onApplyTippingPoint(tippingPoint)}
            className="shrink-0 rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0052CC]"
          >
            {isEn ? "Try this →" : "试着调过去 →"}
          </button>
        </div>
      ) : evaluation.conflictCount === 0 ? (
        <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/65 px-4 py-3 text-xs font-medium text-emerald-900">
          {isEn ? (
            <>
              ✓ All {evaluation.fitCount} answers match your current constraints; check any card marked{" "}
              <strong>⚠ Updated info</strong> for recent changes.
            </>
          ) : (
            <>
              ✓ 按你目前的情况，这 {evaluation.fitCount} 条建议都符合条件；带{" "}
              <strong>⚠ 信息有更新</strong> 标记的回答建议点开看看最新变化。
            </>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E2D8] bg-white px-4 py-3 text-xs text-[#57534E]">
          {isEn
            ? `The ${evaluation.conflictCount} answers on the left conflict on multiple conditions—adjust two or more constraints to unlock them.`
            : `左侧这 ${evaluation.conflictCount} 条建议同时卡了多项条件，需要调整两项以上才适合参考。`}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={isEn ? "Display view" : "结果展示方式"}
          className="inline-flex rounded-xl border border-[#E4E2D8] bg-white p-1"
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
        <p className="text-xs text-[#8A867E]">
          {isEn
            ? "Hover or click a red card to highlight its conflicting constraint"
            : "悬停或点击左侧红卡可看对应冲突条件连线"}
        </p>
      </div>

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
        <div className="flex min-w-[820px] items-center justify-between gap-4 border-b border-[#EFECE4] bg-[#FAFAF7]/90 px-5 py-2.5 text-xs font-semibold">
          <span className="text-rose-700">
            {isEn ? "❌ Further left = less fit" : "❌ 越靠左越不合条件"}
          </span>
          <span className="text-[11px] font-medium text-[#6E6A63]">
            {isEn
              ? "↑ Top: higher cost / effort · ↓ Bottom: simpler / safer"
              : "↑ 上：更费钱/耗时 · ↓ 下：更省事/稳妥"}
          </span>
          <span className="text-emerald-700">
            {isEn ? "✅ Further right = better fit" : "✅ 越靠右越适合你"}
          </span>
        </div>

        {/* 四象限棋盘主画布 */}
        <div
          ref={boardRef}
          className="xray-board-canvas relative h-[560px] w-full min-w-[820px] select-none overflow-hidden"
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
            {isEn ? "❌ Skip · High effort & mismatch" : "❌ 别照抄 · 又费劲又不符"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 left-4 select-none text-xs font-bold tracking-wide text-rose-700/45"
          >
            {isEn ? "❌ Skip · Easy but mismatch" : "❌ 别照抄 · 省事但不合条件"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute right-4 top-3.5 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            {isEn ? "✅ Fits you · High effort, worth a look" : "✅ 适合你 · 投入高但值得"}
          </div>
          <div
            aria-hidden="true"
            className="xray-quadrant-watermark pointer-events-none absolute bottom-3.5 right-4 select-none text-xs font-bold tracking-wide text-emerald-700/45"
          >
            {isEn ? "✅ Fits you · Easy wins first" : "✅ 适合你 · 省事优先看"}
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

            {evaluation.evaluatedNodes.map((item) => {
              if (item.status !== "conflict" || !item.primaryConflictSliderId) return null;
              const isActive =
                hoveredNodeId === item.node.id || selectedNodeId === item.node.id;
              if (!isActive) return null;

              const sx = (item.x / 100) * boardSize.width;
              const sy = (item.y / 100) * boardSize.height;
              const sliderIdx = sliderIndexMap[item.primaryConflictSliderId] ?? 0;
              const tx = ((sliderIdx + 0.5) / Math.max(sliders.length, 1)) * boardSize.width;
              const ty = boardSize.height - 6;

              return (
                <g key={`fracture-${item.node.id}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={tx}
                    y2={ty}
                    stroke="#E11D48"
                    strokeOpacity={0.72}
                    strokeWidth={1.8}
                    strokeDasharray="5 5"
                  />
                  <circle cx={tx} cy={ty - 1} r={4} fill="#E11D48" fillOpacity={0.9} />
                </g>
              );
            })}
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
                className={`xray-node-capsule group absolute left-0 top-0 w-[202px] rounded-2xl border px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50 ${
                  isFit
                    ? "z-20 border-emerald-400/75 bg-white/95 shadow-sm hover:z-30 hover:border-emerald-500 hover:shadow-md"
                    : "z-10 border-rose-300/80 bg-[#FBF6F6]/90 opacity-85 shadow-xs hover:z-30 hover:border-rose-500 hover:opacity-100 hover:shadow-md"
                } ${isSelected ? "z-30 ring-2 ring-[#0066FF]" : ""}`}
              >
                {item.node.circuitBreaker && (
                  <span className="xray-breaker-pulse absolute -right-2 -top-2.5 inline-flex items-center gap-0.5 rounded-full border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 shadow-xs">
                    {isEn ? "⚠ Updated info" : "⚠ 信息有更新"}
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
                            : `✓ 符合 ${item.passedRequirements.length} 项条件`}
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
                          <span className="inline-flex items-center rounded-md border border-amber-400/70 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-900">
                            {isEn ? "⚠ Updated" : "⚠ 信息有更新"}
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

      {/* 底部 4 格混排控制面板（程度滑块 + 多选分类胶囊） */}
      <div className="rounded-3xl border border-[#E4E2D8] bg-white p-4 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1A1917]">
              {isEn ? "Set your real situation" : "调出你的真实情况"}
            </h3>
            <p className="mt-0.5 text-xs text-[#6E6A63]">
              {isEn
                ? "Drag sliders or toggle goals—the answers above re-sort instantly"
                : "拖动滑块或勾选你的具体诉求，上面的回答会马上重新分类"}
            </p>
          </div>
          <button
            type="button"
            onClick={onResetLevels}
            className="xray-ctrl-option rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-3 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            {isEn ? "Reset ↺" : "恢复默认 ↺"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {sliders.map((slider) => {
            const kind = getSliderKind(slider);
            const blockedCount = sliderConflictCounts[slider.id] ?? 0;
            const isTippingSlider = tippingPoint?.sliderId === slider.id;

            if (kind === "choice") {
              const selectedChoices = getChoiceLevels(slider, selections);
              const selectedSummary =
                selectedChoices.length > 0
                  ? selectedChoices
                      .map((idx) => slider.levels[idx])
                      .join(isEn ? ", " : "、")
                  : isEn
                    ? "Any"
                    : "不限";

              return (
                <div
                  key={slider.id}
                  className={`xray-ctrl-card flex flex-col justify-between rounded-2xl border p-3.5 transition-colors ${
                    isTippingSlider
                      ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                      : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1A1917]">
                        {slider.label}
                      </span>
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

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-[#0066FF]">
                        {selectedSummary}
                      </span>
                      <span className="shrink-0 text-[10px] text-[#8A867E]">
                        {isEn ? "Multi-select · Empty = Any" : "可多选 · 不选为不限"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {slider.levels.map((choiceLabel, idx) => {
                      const level = idx as SliderLevel;
                      const active = selectedChoices.indexOf(level) !== -1;
                      return (
                        <button
                          key={choiceLabel}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onToggleChoice(slider.id, level)}
                          className={`rounded-xl border px-2 py-2 text-center text-[11px] font-semibold leading-tight transition-colors ${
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
                className={`xray-ctrl-card rounded-2xl border p-3.5 transition-colors ${
                  isTippingSlider
                    ? "border-[#0066FF]/45 bg-[#F4F8FF]/70"
                    : "border-[#EAE7DF] bg-[#FAFAF7]/75"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`slider-${slider.id}`}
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

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0066FF]">
                    {slider.levels[currentLevel]}
                  </span>
                </div>

                <input
                  id={`slider-${slider.id}`}
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={currentLevel}
                  onChange={(e) =>
                    onChangeLevel(slider.id, Number(e.target.value) as SliderLevel)
                  }
                  className="xray-range-input mt-2.5 w-full cursor-pointer accent-[#0066FF]"
                />

                <div className="mt-2 grid grid-cols-4 gap-1">
                  {slider.levels.map((tickLabel, idx) => {
                    const level = idx as SliderLevel;
                    const active = currentLevel === level;
                    return (
                      <button
                        key={tickLabel}
                        type="button"
                        onClick={() => onChangeLevel(slider.id, level)}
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
          })}
        </div>
      </div>
    </section>
  );
}
