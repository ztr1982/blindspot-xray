import { answerSourceKey } from "./xray-data-identity";
import type {
  ConditionSelectionMap,
  ConditionVerdictSummary,
  CustomConditionLevel,
  EvaluatedNode,
  EvaluatedRequirement,
  ForceFieldEvaluation,
  Locale,
  NodeRequirement,
  SliderKind,
  SliderLevel,
  SliderLevelMap,
  StanceSummaryItem,
  TippingPoint,
  XRayAnswerNode,
  XRayQuestionMode,
  XRaySlider,
  XRayStanceOption,
} from "./xray-types";

export function getSliderKind(slider: XRaySlider): SliderKind {
  return slider.kind === "choice" ? "choice" : "range";
}

function isValidSliderLevel(raw: unknown): raw is SliderLevel {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 3;
}

export function isCustomConditionLevel(raw: unknown): raw is CustomConditionLevel {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.label !== "string" || obj.label.trim().length === 0) return false;
  if (typeof obj.position !== "number" || !Number.isFinite(obj.position) || obj.position < 0 || obj.position > 3) {
    return false;
  }
  if (!Array.isArray(obj.matchedLevels) || obj.matchedLevels.length === 0) return false;
  for (let i = 0; i < obj.matchedLevels.length; i++) {
    if (!isValidSliderLevel(obj.matchedLevels[i])) return false;
  }
  if (!Array.isArray(obj.neighborLevels)) return false;
  for (let i = 0; i < obj.neighborLevels.length; i++) {
    if (!isValidSliderLevel(obj.neighborLevels[i])) return false;
  }
  return typeof obj.explanation === "string" && typeof obj.userInput === "string";
}

export function getRangeSelection(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel | CustomConditionLevel | null {
  const raw = selections[slider.id];
  if (raw === null || raw === undefined) return null;
  if (isCustomConditionLevel(raw)) return raw;
  if (isValidSliderLevel(raw)) return raw;
  if (Array.isArray(raw) && raw.length > 0 && isValidSliderLevel(raw[0])) {
    return raw[0];
  }
  return null;
}

export function getChoiceSelection(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel[] | CustomConditionLevel {
  const raw = selections[slider.id];
  if (isCustomConditionLevel(raw)) return raw;
  if (Array.isArray(raw)) return raw;
  if (isValidSliderLevel(raw)) return [raw];
  return [];
}

export function buildDefaultLevels(sliders: readonly XRaySlider[]): SliderLevelMap {
  const map: SliderLevelMap = {};
  for (let i = 0; i < sliders.length; i++) {
    map[sliders[i].id] = sliders[i].defaultLevel;
  }
  return map;
}

export function buildDefaultSelections(sliders: readonly XRaySlider[]): ConditionSelectionMap {
  const map: ConditionSelectionMap = {};
  for (let i = 0; i < sliders.length; i++) {
    const slider = sliders[i];
    if (getSliderKind(slider) === "choice") {
      map[slider.id] = [];
    } else {
      map[slider.id] = null;
    }
  }
  return map;
}

export function getRangeLevel(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel {
  const sel = getRangeSelection(slider, selections);
  if (sel === null) return slider.defaultLevel;
  if (isCustomConditionLevel(sel)) {
    return sel.matchedLevels[0] ?? slider.defaultLevel;
  }
  return sel;
}

export function getChoiceLevels(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel[] {
  const sel = getChoiceSelection(slider, selections);
  if (isCustomConditionLevel(sel)) {
    return sel.matchedLevels;
  }
  return sel;
}

export function normalizeAllowedLevels(req: NodeRequirement): SliderLevel[] {
  if (Array.isArray(req.allowedLevels) && req.allowedLevels.length > 0) {
    const seen = [false, false, false, false];
    const clean: SliderLevel[] = [];
    for (let i = 0; i < req.allowedLevels.length; i++) {
      const lvl = req.allowedLevels[i];
      if (typeof lvl === "number" && Number.isInteger(lvl) && lvl >= 0 && lvl <= 3 && !seen[lvl]) {
        seen[lvl] = true;
        clean.push(lvl as SliderLevel);
      }
    }
    if (clean.length > 0) {
      clean.sort((a, b) => a - b);
      return clean;
    }
  }

  const rawMin = typeof req.minLevel === "number" ? req.minLevel : 0;
  const min = Math.max(0, Math.min(3, Math.round(rawMin))) as SliderLevel;
  const fallback: SliderLevel[] = [];
  for (let l = min; l <= 3; l++) {
    fallback.push(l as SliderLevel);
  }
  return fallback;
}

function isContiguous(levels: readonly SliderLevel[]): boolean {
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] !== levels[i - 1] + 1) return false;
  }
  return true;
}

export function formatRequirementText(
  slider: XRaySlider,
  allowed: readonly SliderLevel[],
  kind: SliderKind,
  locale: Locale = "zh",
): string {
  const isEn = locale === "en";
  if (allowed.length === 0) return isEn ? "Any" : "不限";

  if (kind === "choice") {
    const names = allowed.map((idx) => slider.levels[idx]);
    return isEn ? `Fits: ${names.join(" / ")}` : `适用于：${names.join(" / ")}`;
  }

  if (allowed.length === 4) {
    return isEn ? "Any level" : "不限档位";
  }

  const first = allowed[0];
  const last = allowed[allowed.length - 1];

  if (isContiguous(allowed) && last === 3 && first > 0) {
    if (allowed.length === 1) {
      return isEn ? `Requires "${slider.levels[3]}"` : `需达到「${slider.levels[3]}」`;
    }
    return isEn
      ? `Requires "${slider.levels[first]}" or above`
      : `需达到「${slider.levels[first]}」及以上`;
  }

  if (isContiguous(allowed) && first === 0 && last < 3) {
    if (allowed.length === 1) {
      return isEn ? `Best for "${slider.levels[0]}"` : `适用于「${slider.levels[0]}」`;
    }
    return isEn
      ? `Best for "${slider.levels[last]}" or below`
      : `适用于「${slider.levels[last]}」及以下`;
  }

  const names = allowed.map((idx) => slider.levels[idx]);
  return isEn ? `Best for "${names.join(" / ")}"` : `适用于「${names.join(" / ")}」`;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function stableHashOffset(seed: string): { dx: number; dy: number } {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normA = ((hash >>> 0) % 1000) / 1000 - 0.5;
  const normB = (((hash >>> 10) & 1023) / 1023) - 0.5;
  return { dx: normA * 3.6, dy: normB * 2.4 };
}

function evaluateNodeRequirements(
  node: XRayAnswerNode,
  slidersById: Record<string, XRaySlider>,
  selections: ConditionSelectionMap,
  locale: Locale = "zh",
): EvaluatedRequirement[] {
  const isEn = locale === "en";
  const results: EvaluatedRequirement[] = [];
  for (let i = 0; i < node.requirements.length; i++) {
    const req = node.requirements[i];
    const slider = slidersById[req.sliderId];
    if (!slider) continue;

    const kind = getSliderKind(slider);
    const allowed = normalizeAllowedLevels(req);
    const minLevel = allowed[0];
    const requirementText = formatRequirementText(slider, allowed, kind, locale);

    if (kind === "choice") {
      const sel = getChoiceSelection(slider, selections);
      if (isCustomConditionLevel(sel)) {
        let passed = false;
        for (let c = 0; c < sel.matchedLevels.length; c++) {
          if (allowed.indexOf(sel.matchedLevels[c]) !== -1) {
            passed = true;
            break;
          }
        }
        results.push({
          sliderId: req.sliderId,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind,
          minLevel,
          allowedLevels: allowed,
          requiredLabel: allowed.map((idx) => slider.levels[idx]).join(" / "),
          requirementText,
          currentLevel: sel.matchedLevels[0] ?? slider.defaultLevel,
          currentChoices: sel.matchedLevels,
          currentLabel: `✦ ${sel.label}`,
          passed,
          gap: passed ? 0 : 1,
          evidence: req.evidence,
        });
      } else {
        const currentChoices = sel;
        let passed = true;
        if (currentChoices.length > 0) {
          passed = false;
          for (let c = 0; c < currentChoices.length; c++) {
            if (allowed.indexOf(currentChoices[c]) !== -1) {
              passed = true;
              break;
            }
          }
        }
        const currentLabel =
          currentChoices.length > 0
            ? currentChoices.map((idx) => slider.levels[idx]).join(isEn ? ", " : "、")
            : isEn
              ? "Not sure"
              : "不清楚";

        results.push({
          sliderId: req.sliderId,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind,
          minLevel,
          allowedLevels: allowed,
          requiredLabel: allowed.map((idx) => slider.levels[idx]).join(" / "),
          requirementText,
          currentLevel: currentChoices[0] ?? slider.defaultLevel,
          currentChoices,
          currentLabel,
          passed: currentChoices.length > 0 && passed,
          unknown: currentChoices.length === 0,
          gap: passed ? 0 : 1,
          evidence: req.evidence,
        });
      }
    } else {
      const sel = getRangeSelection(slider, selections);
      if (sel === null) {
        results.push({
          sliderId: req.sliderId,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind,
          minLevel,
          allowedLevels: allowed,
          requiredLabel: slider.levels[minLevel],
          requirementText,
          currentLevel: slider.defaultLevel,
          currentLabel: isEn ? "Not sure" : "不清楚",
          passed: false,
          unknown: true,
          gap: 0,
          evidence: req.evidence,
        });
      } else if (isCustomConditionLevel(sel)) {
        let passed = false;
        for (let c = 0; c < sel.matchedLevels.length; c++) {
          if (allowed.indexOf(sel.matchedLevels[c]) !== -1) {
            passed = true;
            break;
          }
        }
        let gap = 0;
        if (!passed) {
          let bestDist = 3;
          for (let a = 0; a < allowed.length; a++) {
            const dist = Math.abs(sel.position - allowed[a]);
            if (dist < bestDist) bestDist = dist;
          }
          gap = Math.max(1, bestDist);
        }
        const currentLevel = clamp(Math.round(sel.position), 0, 3) as SliderLevel;

        results.push({
          sliderId: req.sliderId,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind,
          minLevel,
          allowedLevels: allowed,
          requiredLabel: slider.levels[minLevel],
          requirementText,
          currentLevel,
          currentLabel: `✦ ${sel.label}`,
          passed,
          gap,
          evidence: req.evidence,
        });
      } else {
        const currentLevel = sel;
        const passed = allowed.indexOf(currentLevel) !== -1;
        let gap = 0;
        if (!passed) {
          let bestDist = 3;
          for (let a = 0; a < allowed.length; a++) {
            const dist = Math.abs(currentLevel - allowed[a]);
            if (dist < bestDist) bestDist = dist;
          }
          gap = bestDist;
        }

        results.push({
          sliderId: req.sliderId,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind,
          minLevel,
          allowedLevels: allowed,
          requiredLabel: slider.levels[minLevel],
          requirementText,
          currentLevel,
          currentLabel: slider.levels[currentLevel],
          passed,
          gap,
          evidence: req.evidence,
        });
      }
    }
  }
  return results;
}

function isNodeFitAtSelections(
  node: XRayAnswerNode,
  slidersById: Record<string, XRaySlider>,
  selections: ConditionSelectionMap,
): boolean {
  for (let i = 0; i < node.requirements.length; i++) {
    const req = node.requirements[i];
    const slider = slidersById[req.sliderId];
    if (!slider) continue;
    const kind = getSliderKind(slider);
    const allowed = normalizeAllowedLevels(req);
    if (kind === "choice") {
      const sel = getChoiceSelection(slider, selections);
      const currentChoices = isCustomConditionLevel(sel) ? sel.matchedLevels : sel;
      if (currentChoices.length === 0) return false;
      let hit = false;
      for (let c = 0; c < currentChoices.length; c++) {
        if (allowed.indexOf(currentChoices[c]) !== -1) {
          hit = true;
          break;
        }
      }
      if (!hit) return false;
    } else {
      const sel = getRangeSelection(slider, selections);
      if (sel === null) return false;
      if (isCustomConditionLevel(sel)) {
        let hit = false;
        for (let c = 0; c < sel.matchedLevels.length; c++) {
          if (allowed.indexOf(sel.matchedLevels[c]) !== -1) {
            hit = true;
            break;
          }
        }
        if (!hit) return false;
      } else {
        if (allowed.indexOf(sel) === -1) return false;
      }
    }
  }
  return true;
}

export function findBestTippingPoint(
  sliders: readonly XRaySlider[],
  nodes: readonly XRayAnswerNode[],
  selections: ConditionSelectionMap,
  locale: Locale = "zh",
): TippingPoint | null {
  const isEn = locale === "en";
  const slidersById: Record<string, XRaySlider> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
  }

  const currentlyConflicted: XRayAnswerNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (!isNodeFitAtSelections(nodes[i], slidersById, selections)) {
      currentlyConflicted.push(nodes[i]);
    }
  }
  if (currentlyConflicted.length === 0) return null;

  let best: TippingPoint | null = null;

  for (let sIdx = 0; sIdx < sliders.length; sIdx++) {
    const slider = sliders[sIdx];
    const kind = getSliderKind(slider);

    if (kind === "choice") {
      const sel = getChoiceSelection(slider, selections);
      const currentChoices = isCustomConditionLevel(sel) ? sel.matchedLevels : sel;
      if (currentChoices.length === 0) continue;

      for (let opt = 0; opt <= 3; opt++) {
        const optLevel = opt as SliderLevel;
        if (currentChoices.indexOf(optLevel) !== -1) continue;

        const simulated: ConditionSelectionMap = {
          ...selections,
          [slider.id]: [...currentChoices, optLevel],
        };
        const unlockedNodeIds: string[] = [];
        for (let nIdx = 0; nIdx < currentlyConflicted.length; nIdx++) {
          const node = currentlyConflicted[nIdx];
          if (isNodeFitAtSelections(node, slidersById, simulated)) {
            unlockedNodeIds.push(node.id);
          }
        }

        if (unlockedNodeIds.length === 0) continue;

        const label = slider.levels[optLevel];
        const count = unlockedNodeIds.length;
        const candidate: TippingPoint = {
          sliderId: slider.id,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind: "choice",
          fromLevel: currentChoices[0],
          toLevel: optLevel,
          toLevelLabel: label,
          actionText: isEn
            ? `Also pick "${label}" for +${count} ${count === 1 ? "match" : "matches"}`
            : `同时勾选「${label}」，可多看 ${count} 条`,
          delta: 1,
          unlockedCount: count,
          unlockedNodeIds,
        };

        if (
          !best ||
          candidate.unlockedCount > best.unlockedCount ||
          (candidate.unlockedCount === best.unlockedCount && candidate.delta < best.delta)
        ) {
          best = candidate;
        }
      }
      continue;
    }

    const sel = getRangeSelection(slider, selections);
    if (sel === null) continue;
    const fromLevel = isCustomConditionLevel(sel)
      ? (clamp(Math.round(sel.position), 0, 3) as SliderLevel)
      : sel;
    const skipLevels = isCustomConditionLevel(sel) ? sel.matchedLevels : [sel];

    for (let target = 0; target <= 3; target++) {
      const toLevel = target as SliderLevel;
      if (skipLevels.indexOf(toLevel) !== -1) continue;
      const delta = Math.max(1, Math.abs(toLevel - fromLevel));

      const simulated: ConditionSelectionMap = { ...selections, [slider.id]: toLevel };
      const unlockedNodeIds: string[] = [];
      for (let nIdx = 0; nIdx < currentlyConflicted.length; nIdx++) {
        const node = currentlyConflicted[nIdx];
        if (isNodeFitAtSelections(node, slidersById, simulated)) {
          unlockedNodeIds.push(node.id);
        }
      }

      if (unlockedNodeIds.length === 0) continue;

      const label = slider.levels[toLevel];
      const count = unlockedNodeIds.length;
      const candidate: TippingPoint = {
        sliderId: slider.id,
        sliderLabel: slider.label,
        sliderShortLabel: slider.shortLabel,
        kind: "range",
        fromLevel,
        toLevel,
        toLevelLabel: label,
        actionText: isEn
          ? `Set "${slider.shortLabel || slider.label}" to "${label}" for +${count} ${count === 1 ? "match" : "matches"}`
          : `${toLevel > fromLevel ? "调高" : "调低"}「${slider.shortLabel || slider.label}」至「${label}」，可多看 ${count} 条`,
        delta,
        unlockedCount: count,
        unlockedNodeIds,
      };

      if (
        !best ||
        candidate.unlockedCount > best.unlockedCount ||
        (candidate.unlockedCount === best.unlockedCount && candidate.delta < best.delta)
      ) {
        best = candidate;
      }
    }
  }

  return best;
}

function computeRequirementMargin(req: EvaluatedRequirement): number {
  if (!req.passed) return 0;
  if (req.currentLabel === "不清楚" || req.currentLabel === "Not sure") return 0.45;
  if (req.kind === "choice") {
    return req.currentChoices && req.currentChoices.length > 0 ? 1.65 : 0.45;
  }
  const allowed = req.allowedLevels;
  if (allowed.length === 0) return 0.5;
  const first = allowed[0];
  const last = allowed[allowed.length - 1];
  if (last === 3 && first > 0) {
    return req.currentLevel - first;
  }
  if (first === 0 && last < 3) {
    return last - req.currentLevel;
  }
  return 0.85;
}

export function evaluateForceField(
  sliders: readonly XRaySlider[],
  nodes: readonly XRayAnswerNode[],
  selections: ConditionSelectionMap,
  stances?: readonly XRayStanceOption[],
  locale: Locale = "zh",
): ForceFieldEvaluation {
  const slidersById: Record<string, XRaySlider> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
  }

  const items: EvaluatedNode[] = [];
  let fitCount = 0;
  let conflictCount = 0;
  let pendingCount = 0;
  let circuitBreakerCount = 0;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.circuitBreaker) circuitBreakerCount++;

    const evaluatedReqs = evaluateNodeRequirements(node, slidersById, selections, locale);
    const failed: EvaluatedRequirement[] = [];
    const passed: EvaluatedRequirement[] = [];
    const pending: EvaluatedRequirement[] = [];
    let totalGap = 0;
    let totalMargin = 0;

    for (let r = 0; r < evaluatedReqs.length; r++) {
      const req = evaluatedReqs[r];
      if (req.unknown) {
        pending.push(req);
      } else if (req.passed) {
        passed.push(req);
        totalMargin += computeRequirementMargin(req);
      } else {
        failed.push(req);
        totalGap += req.gap;
      }
    }

    const status: "fit" | "conflict" = failed.length === 0 ? "fit" : "conflict";
    if (status === "fit" && pending.length > 0) pendingCount++;
    else if (status === "fit") fitCount++;
    else conflictCount++;

    const avgMargin =
      evaluatedReqs.length > 0 ? totalMargin / evaluatedReqs.length : 0;

    failed.sort((a, b) => b.gap - a.gap);

    const jitter = stableHashOffset(node.id);
    let rawX: number;
    if (status === "fit") {
      rawX = 62 + Math.min(avgMargin, 2.4) * 9.8 + jitter.dx;
      rawX = clamp(rawX, 58, 88);
    } else {
      const severity = Math.min(totalGap * 5.6 + (failed.length - 1) * 3.8, 28);
      rawX = 40 - severity + jitter.dx;
      rawX = clamp(rawX, 12, 42);
    }

    const rawY = clamp(87 - (clamp(node.effortScore, 0, 100) / 100) * 72 + jitter.dy, 14, 86);

    items.push({
      node,
      status,
      x: rawX,
      y: rawY,
      requirements: evaluatedReqs,
      failedRequirements: failed,
      passedRequirements: passed,
      pendingRequirements: pending,
      totalGap,
      avgMargin,
      primaryConflictSliderId: failed.length > 0 ? failed[0].sliderId : null,
      primaryConflictShortLabel: failed.length > 0 ? failed[0].sliderShortLabel : null,
    });
  }

  let hasActiveCondition = false;
  for (let s = 0; s < sliders.length; s++) {
    const slider = sliders[s];
    if (getSliderKind(slider) === "choice") {
      const sel = getChoiceSelection(slider, selections);
      if (isCustomConditionLevel(sel) || sel.length > 0) {
        hasActiveCondition = true;
        break;
      }
    } else if (getRangeSelection(slider, selections) !== null) {
      hasActiveCondition = true;
      break;
    }
  }

  if (hasActiveCondition) {
    // 24 轮轻量 2D 碰撞微排斥：按 560–610px 高画布与精简卡片严防重叠，并为四角水印保留上下安全边距
    const minDx = 24.5;
    const minDy = 19.5;
    const fitMinX = 62.5;
    const fitMaxX = 87.5;
    const conflictMinX = 12.5;
    const conflictMaxX = 37.5;
    const minY = 17;
    const maxY = 84;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      item.x =
        item.status === "fit"
          ? clamp(item.x, fitMinX, fitMaxX)
          : clamp(item.x, conflictMinX, conflictMaxX);
      item.y = clamp(item.y, minY, maxY);
    }

    for (let iter = 0; iter < 24; iter++) {
      let anyOverlap = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.status !== b.status) continue;

          let dx = b.x - a.x;
          let dy = b.y - a.y;
          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);

          if (absDx < minDx && absDy < minDy) {
            anyOverlap = true;
            if (absDx < 0.01 && absDy < 0.01) {
              dx = (i % 2 === 0 ? 1 : -1) * 0.8;
              dy = (j % 2 === 0 ? 1 : -1) * 1.1;
            }
            const overlapX = (minDx - absDx) / minDx;
            const overlapY = (minDy - absDy) / minDy;

            if (overlapY <= overlapX * 1.15) {
              const pushY = (minDy - absDy) * 0.56 * (dy >= 0 ? 1 : -1);
              a.y -= pushY;
              b.y += pushY;
              const pushX = (minDx - absDx) * 0.22 * (dx >= 0 ? 1 : -1);
              a.x -= pushX;
              b.x += pushX;
            } else {
              const pushX = (minDx - absDx) * 0.48 * (dx >= 0 ? 1 : -1);
              a.x -= pushX;
              b.x += pushX;
              const pushY = (minDy - absDy) * 0.3 * (dy >= 0 ? 1 : -1);
              a.y -= pushY;
              b.y += pushY;
            }

            if (a.status === "fit") {
              a.x = clamp(a.x, fitMinX, fitMaxX);
              b.x = clamp(b.x, fitMinX, fitMaxX);
            } else {
              a.x = clamp(a.x, conflictMinX, conflictMaxX);
              b.x = clamp(b.x, conflictMinX, conflictMaxX);
            }
            a.y = clamp(a.y, minY, maxY);
            b.y = clamp(b.y, minY, maxY);
          }
        }
      }
      if (!anyOverlap) break;
    }

    // 同侧多卡安全排布兜底：单侧 >= 4 张且排斥后仍有任意两卡过近，则按原 y 排序在同侧双列交错槽位均匀排布
    const sides: Array<{ status: "fit" | "conflict"; colA: number; colB: number }> = [
      { status: "conflict", colA: 14.5, colB: 37.5 },
      { status: "fit", colA: 62.5, colB: 85.5 },
    ];

    for (let s = 0; s < sides.length; s++) {
      const side = sides[s];
      const sideItems = items.filter((item) => item.status === side.status);
      if (sideItems.length < 4) continue;

      let hasTightPair = false;
      for (let i = 0; i < sideItems.length && !hasTightPair; i++) {
        for (let j = i + 1; j < sideItems.length; j++) {
          const dx = Math.abs(sideItems[i].x - sideItems[j].x);
          const dy = Math.abs(sideItems[i].y - sideItems[j].y);
          if (dx < 23.5 && dy < 18.5) {
            hasTightPair = true;
            break;
          }
        }
      }

      if (!hasTightPair) continue;

      // 按原始纵向投入高低排序，保留上下四象限语义
      sideItems.sort((a, b) => a.y - b.y || a.node.id.localeCompare(b.node.id));
      const colAItems: EvaluatedNode[] = [];
      const colBItems: EvaluatedNode[] = [];
      for (let i = 0; i < sideItems.length; i++) {
        if (i % 2 === 0) colAItems.push(sideItems[i]);
        else colBItems.push(sideItems[i]);
      }

      const assignColumnY = (colItems: EvaluatedNode[], colX: number, staggerOffset: number) => {
        const n = colItems.length;
        if (n === 0) return;
        const topBound = 17 + staggerOffset;
        const bottomBound = 84 - (staggerOffset === 0 ? 3 : 0);
        if (n === 1) {
          colItems[0].x = colX;
          colItems[0].y = 50;
          return;
        }
        const step = (bottomBound - topBound) / (n - 1);
        for (let k = 0; k < n; k++) {
          colItems[k].x = colX;
          colItems[k].y = clamp(topBound + k * step, 17, 84);
        }
      };

      assignColumnY(colAItems, side.colA, 0);
      assignColumnY(colBItems, side.colB, 3);
    }
  } else if (items.length > 0) {
    // 未启用任何筛选条件时：按投入度从高到低全盘均匀铺开，避免右侧堆叠与压住角标
    const sorted = [...items].sort(
      (a, b) => b.node.effortScore - a.node.effortScore || a.node.id.localeCompare(b.node.id),
    );
    const cols = sorted.length >= 7 ? [14.5, 38.2, 61.8, 85.5] : [18, 50, 82];
    const colCount = cols.length;
    const rowCount = Math.max(1, Math.ceil(sorted.length / colCount));
    const rowYs: number[] = [];
    if (rowCount === 1) {
      rowYs.push(50);
    } else if (rowCount === 2) {
      rowYs.push(28, 71);
    } else if (rowCount === 3) {
      rowYs.push(21, 50, 79);
    } else {
      for (let r = 0; r < rowCount; r++) {
        rowYs.push(19 + (r * 62) / (rowCount - 1));
      }
    }

    for (let r = 0; r < rowCount; r++) {
      const rowItems = sorted.slice(r * colCount, (r + 1) * colCount);
      let rowXs = cols;
      if (rowItems.length !== colCount) {
        if (rowItems.length === 3) rowXs = [18, 50, 82];
        else if (rowItems.length === 2) rowXs = [32, 68];
        else rowXs = [50];
      }
      for (let colIdx = 0; colIdx < rowItems.length; colIdx++) {
        const stagger = rowCount <= 3 ? (colIdx % 2 === 1 ? 2.5 : -2.5) : 0;
        rowItems[colIdx].x = rowXs[colIdx];
        rowItems[colIdx].y = clamp(rowYs[r] + stagger, 18, 83);
      }
    }
  }

  const tippingPoint = findBestTippingPoint(sliders, nodes, selections, locale);

  const stanceSummary: StanceSummaryItem[] = [];
  if (stances && stances.length > 0) {
    let anyTagged = false;
    const summaryMap: Record<string, StanceSummaryItem> = {};
    for (let i = 0; i < stances.length; i++) {
      const s = stances[i];
      summaryMap[s.id] = {
        id: s.id,
        label: s.label,
        tone: s.tone,
        fitCount: 0,
        totalCount: 0,
      };
    }
    const counted = new Set<string>();
    const matched = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      const sid = items[i].node.stanceId;
      if (sid && summaryMap[sid]) {
        anyTagged = true;
        const source = sid + ":" + answerSourceKey(items[i].node);
        if (!counted.has(source)) { summaryMap[sid].totalCount++; counted.add(source); }
        if (isConfirmedFit(items[i]) && !matched.has(source)) {
          summaryMap[sid].fitCount++;
          matched.add(source);
        }
      }
    }
    if (anyTagged) {
      for (let i = 0; i < stances.length; i++) {
        stanceSummary.push(summaryMap[stances[i].id]);
      }
      let hasBinaryTone = false;
      let hasOptionTone = false;
      for (let i = 0; i < stanceSummary.length; i++) {
        const tone = stanceSummary[i].tone;
        if (tone === "positive" || tone === "caution") hasBinaryTone = true;
        if (tone.indexOf("option_") === 0) hasOptionTone = true;
      }
      if (hasBinaryTone && !hasOptionTone && stanceSummary.length <= 3) {
        const binaryRank: Record<string, number> = {
          positive: 0,
          neutral: 1,
          caution: 2,
        };
        stanceSummary.sort(
          (a, b) => (binaryRank[a.tone] ?? 1) - (binaryRank[b.tone] ?? 1),
        );
      }
    }
  }

  return {
    evaluatedNodes: items,
    fitCount,
    conflictCount,
    pendingCount,
    independentFitCount: new Set(items.filter(isConfirmedFit).map(item => answerSourceKey(item.node))).size,
    circuitBreakerCount,
    tippingPoint,
    stanceSummary,
    hasActiveCondition,
  };
}


export function isConfirmedFit(item: EvaluatedNode): boolean {
  return item.status === "fit" && !(item.pendingRequirements?.length);
}

function extractVerdictConditionText(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  evaluation: ForceFieldEvaluation,
  locale: Locale,
): string | null {
  const isEn = locale === "en";
  const conflictCounts: Record<string, number> = {};
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const failed = evaluation.evaluatedNodes[i].failedRequirements;
    for (let j = 0; j < failed.length; j++) {
      const sid = failed[j].sliderId;
      conflictCounts[sid] = (conflictCounts[sid] ?? 0) + 1;
    }
  }

  let hasActiveChange = false;
  const candidates: Array<{ text: string; priority: number; idx: number }> = [];

  for (let i = 0; i < sliders.length; i++) {
    const slider = sliders[i];
    const kind = getSliderKind(slider);
    const blocked = conflictCounts[slider.id] ?? 0;

    if (kind === "choice") {
      const sel = getChoiceSelection(slider, selections);
      if (isCustomConditionLevel(sel)) {
        hasActiveChange = true;
        candidates.push({
          text: `✦ ${sel.label}`,
          priority: 45 + blocked * 4,
          idx: i,
        });
      } else {
        if (sel.length === 0) continue;
        hasActiveChange = true;
        const joined = sel
          .slice(0, 2)
          .map((lvl) => slider.levels[lvl])
          .join("/");
        candidates.push({
          text: joined,
          priority: 40 + blocked * 4,
          idx: i,
        });
      }
    } else {
      const sel = getRangeSelection(slider, selections);
      if (sel === null) continue;
      hasActiveChange = true;
      if (isCustomConditionLevel(sel)) {
        candidates.push({
          text: `✦ ${sel.label}`,
          priority: 45 + blocked * 4,
          idx: i,
        });
      } else {
        candidates.push({
          text: slider.levels[sel],
          priority: 30 + (blocked > 0 ? 10 + blocked : 0),
          idx: i,
        });
      }
    }
  }

  if (!hasActiveChange) {
    return null;
  }

  candidates.sort((a, b) => b.priority - a.priority || a.idx - b.idx);
  const picked = candidates
    .filter((item) => item.priority > 0)
    .slice(0, 3);
  picked.sort((a, b) => a.idx - b.idx);

  if (picked.length === 0) return null;
  return picked.map((item) => item.text).join(isEn ? " · " : " · ");
}

function findTopConflictDimensionLabel(
  sliders: readonly XRaySlider[],
  evaluation: ForceFieldEvaluation,
): string | null {
  const counts: Record<string, number> = {};
  const labelById: Record<string, string> = {};
  const orderById: Record<string, number> = {};

  for (let i = 0; i < sliders.length; i++) {
    labelById[sliders[i].id] = sliders[i].shortLabel || sliders[i].label;
    orderById[sliders[i].id] = i;
  }

  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    if (item.status !== "conflict") continue;
    const key = item.primaryConflictSliderId;
    if (key) {
      counts[key] = (counts[key] ?? 0) + 1;
      if (!labelById[key] && item.primaryConflictShortLabel) {
        labelById[key] = item.primaryConflictShortLabel;
      }
    }
  }

  let bestKey: string | null = null;
  let bestCount = 0;
  const keys = Object.keys(counts);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const c = counts[k];
    if (
      c > bestCount ||
      (c === bestCount &&
        bestKey !== null &&
        (orderById[k] ?? 99) < (orderById[bestKey] ?? 99))
    ) {
      bestKey = k;
      bestCount = c;
    }
  }

  return bestKey ? labelById[bestKey] ?? null : null;
}

function pickAnchorFitNode(evaluation: ForceFieldEvaluation): EvaluatedNode | null {
  const indexedFit: Array<{ item: EvaluatedNode; idx: number }> = [];
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    if (isConfirmedFit(item)) {
      indexedFit.push({ item, idx: i });
    }
  }
  if (indexedFit.length === 0) return null;

  indexedFit.sort((a, b) => {
    const aBreaker =
      a.item.node.circuitBreaker && a.item.node.circuitBreaker.kind !== "corroborated" ? 1 : 0;
    const bBreaker =
      b.item.node.circuitBreaker && b.item.node.circuitBreaker.kind !== "corroborated" ? 1 : 0;
    if (aBreaker !== bBreaker) return aBreaker - bBreaker;

    const aFail = a.item.failedRequirements.length;
    const bFail = b.item.failedRequirements.length;
    if (aFail !== bFail) return aFail - bFail;

    const marginDiff = b.item.avgMargin - a.item.avgMargin;
    if (Math.abs(marginDiff) > 0.0001) return marginDiff;

    const aVotes = a.item.node.voteupCount ?? -1;
    const bVotes = b.item.node.voteupCount ?? -1;
    if (aVotes !== bVotes) return bVotes - aVotes;

    return a.idx - b.idx;
  });

  return indexedFit[0].item;
}

function resolveVerdictQuestionMode(
  stanceSummary: readonly StanceSummaryItem[],
  explicitMode?: XRayQuestionMode,
): XRayQuestionMode {
  if (stanceSummary.length === 0) return "open_tips";
  if (explicitMode) return explicitMode;
  for (let i = 0; i < stanceSummary.length; i++) {
    if (stanceSummary[i].tone.indexOf("option_") === 0) {
      return "multi_option";
    }
  }
  return stanceSummary.length >= 4 ? "multi_option" : "binary";
}

export function buildConditionVerdictSummary(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  evaluation: ForceFieldEvaluation,
  locale: Locale = "zh",
  questionMode?: XRayQuestionMode,
): ConditionVerdictSummary {
  const isEn = locale === "en";
  const pending = evaluation.pendingCount ?? 0;
  if (pending > 0) {
    return {
      kind: "neutral_count", questionMode: questionMode ?? "open_tips", conditionText: null,
      headline: isEn
        ? `${evaluation.fitCount} confirmed views · ${pending} need more information · ${evaluation.conflictCount} mismatches`
        : `${evaluation.fitCount} 条观点已符合 · ${pending} 条待核对 · ${evaluation.conflictCount} 条不符`,
      subline: isEn ? "Skipped conditions are unverified. Confirm them before comparing directions." : "已跳过的条件仍待核对，补齐后再比较方向。",
      topConflictDimensionLabel: null, anchorNode: pickAnchorFitNode(evaluation),
    };
  }
  const conditionText = extractVerdictConditionText(
    sliders,
    selections,
    evaluation,
    locale,
  );

  const totalCount = evaluation.evaluatedNodes.length;
  const topConflictDimensionLabel = findTopConflictDimensionLabel(sliders, evaluation);
  const anchorNode = pickAnchorFitNode(evaluation);
  const { stanceSummary } = evaluation;
  const resolvedMode = resolveVerdictQuestionMode(stanceSummary, questionMode);
  const rankedStances = [...stanceSummary].sort(
    (a, b) => b.fitCount - a.fitCount || b.totalCount - a.totalCount,
  );

  // 分支 A：绿区为空
  if (evaluation.fitCount === 0) {
    const headline = isEn
      ? `No full matches yet (0/${totalCount})`
      : `暂无完全符合的观点（0/${totalCount}）`;
    const subline = topConflictDimensionLabel
      ? isEn
        ? `Conflicts center on "${topConflictDimensionLabel}"—try relaxing it`
        : `冲突集中在「${topConflictDimensionLabel}」，可调松条件试试`
      : isEn
        ? "Try relaxing a constraint below"
        : "可调松下方任一条件试试";

    return {
      kind: "empty",
      questionMode: resolvedMode,
      conditionText,
      headline,
      subline,
      topConflictDimensionLabel,
      anchorNode: null,
    };
  }

  // 分支 M：多方案选型题（multi_option：输出具体工具/方案名称及 2~N 方并列结论）
  if (resolvedMode === "multi_option" && rankedStances.length > 0) {
    const activeFits = rankedStances.filter((s) => s.fitCount > 0);
    if (activeFits.length === 1) {
      const top = activeFits[0];
      const headline = isEn
        ? `${evaluation.independentFitCount ?? evaluation.fitCount} matching sources point to "${top.label}"`
        : `符合条件的 ${evaluation.independentFitCount ?? evaluation.fitCount} 个来源均指向「${top.label}」`;

      return {
        kind: "leading",
        questionMode: "multi_option",
        conditionText,
        headline,
        subline: null,
        leadingStance: top,
        topConflictDimensionLabel,
        anchorNode,
      };
    }

    if (activeFits.length >= 2) {
      const top = activeFits[0];
      const second = activeFits[1];

      if (top.fitCount > second.fitCount) {
        const others = activeFits.slice(1, 4);
        const othersTextZh = others
          .map((o) => `「${o.label}」（${o.fitCount} 个来源）`)
          .join("、");
        const othersTextEn = others
          .map((o) => `"${o.label}" (${o.fitCount})`)
          .join(", ");
        const headline = isEn
          ? `"${top.label}" leads (${top.fitCount}), plus ${othersTextEn}`
          : `更指向「${top.label}」（${top.fitCount} 个来源），备选${othersTextZh}`;

        return {
          kind: "leading",
          questionMode: "multi_option",
          conditionText,
          headline,
          subline: null,
          leadingStance: top,
          topConflictDimensionLabel,
          anchorNode,
        };
      }

      // 2~N 套具体方案在绿区打平（绝不遗漏第 3、4 名）
      const topCount = top.fitCount;
      const tiedList = activeFits.filter((s) => s.fitCount === topCount);
      const tiedLabelsZh = tiedList.map((s) => `「${s.label}」`).join("");
      const tiedLabelsEn = tiedList.map((s) => `"${s.label}"`).join(", ");
      const headline = isEn
        ? `${tiedList.length} options tie: ${tiedLabelsEn} (${topCount} each)`
        : `${tiedList.length} 套方案均适合：${tiedLabelsZh}（各 ${topCount} 篇）`;

      return {
        kind: "tied",
        questionMode: "multi_option",
        conditionText,
        headline,
        subline: null,
        tiedStances: tiedList,
        topConflictDimensionLabel,
        anchorNode,
      };
    }
  }

  // 分支 B & C：二元取舍题（binary）
  if (resolvedMode === "binary" && rankedStances.length > 0) {
    const top = rankedStances[0];
    const second = rankedStances[1];

    // 分支 B：存在明确领先立场
    if (top.fitCount > (second?.fitCount ?? 0)) {
      const headline = isEn
        ? `Leans "${top.label}" (${top.fitCount} of ${evaluation.independentFitCount ?? evaluation.fitCount} matching sources)`
        : `当前偏向「${top.label}」（${top.fitCount}/${evaluation.independentFitCount ?? evaluation.fitCount} 个来源符合）`;

      return {
        kind: "leading",
        questionMode: "binary",
        conditionText,
        headline,
        subline: null,
        leadingStance: top,
        topConflictDimensionLabel,
        anchorNode,
      };
    }

    // 分支 C：绿区篇数打平
    if (top.fitCount > 0 && second && top.fitCount === second.fitCount) {
      const tiedList = rankedStances.filter((s) => s.fitCount === top.fitCount);
      const tiedLabelsZh = tiedList.map((s) => `「${s.label}」`).join("与");
      const tiedLabelsEn = tiedList.map((s) => `"${s.label}"`).join(" vs ");
      const headline = isEn
        ? `Even split: ${tiedLabelsEn} (${top.fitCount} each)`
        : `${tiedLabelsZh}势均力敌（各 ${top.fitCount} 个来源）`;

      return {
        kind: "tied",
        questionMode: "binary",
        conditionText,
        headline,
        subline: null,
        tiedStances: tiedList,
        topConflictDimensionLabel,
        anchorNode,
      };
    }
  }

  // 分支 D：开放技巧类或未区分立场（open_tips，绝不留白隐藏）
  const headline = isEn
    ? `${evaluation.fitCount} usable ${evaluation.fitCount === 1 ? "summary matches" : "summaries match"} · ${evaluation.conflictCount} ${evaluation.conflictCount === 1 ? "conflicts" : "conflict"}`
    : `当前 ${evaluation.fitCount} 条观点可参考，${evaluation.conflictCount} 条观点条件不符`;

  return {
    kind: "neutral_count",
    questionMode: resolvedMode,
    conditionText,
    headline,
    subline: null,
    topConflictDimensionLabel,
    anchorNode,
  };
}
