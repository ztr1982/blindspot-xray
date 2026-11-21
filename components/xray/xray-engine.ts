import type {
  ConditionSelectionMap,
  EvaluatedNode,
  EvaluatedRequirement,
  ForceFieldEvaluation,
  NodeRequirement,
  SliderKind,
  SliderLevel,
  SliderLevelMap,
  StanceSummaryItem,
  TippingPoint,
  XRayAnswerNode,
  XRaySlider,
  XRayStanceOption,
} from "./xray-types";

export function getSliderKind(slider: XRaySlider): SliderKind {
  return slider.kind === "choice" ? "choice" : "range";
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
      map[slider.id] = slider.defaultChoices ? [...slider.defaultChoices] : [];
    } else {
      map[slider.id] = slider.defaultLevel;
    }
  }
  return map;
}

export function getRangeLevel(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel {
  const raw = selections[slider.id];
  if (typeof raw === "number" && raw >= 0 && raw <= 3) {
    return raw as SliderLevel;
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return raw[0];
  }
  return slider.defaultLevel;
}

export function getChoiceLevels(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
): SliderLevel[] {
  const raw = selections[slider.id];
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === "number" && raw >= 0 && raw <= 3) {
    return [raw as SliderLevel];
  }
  return slider.defaultChoices ? [...slider.defaultChoices] : [];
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
): string {
  if (allowed.length === 0) return "不限";

  if (kind === "choice") {
    const names = allowed.map((idx) => slider.levels[idx]);
    return `适用于：${names.join(" / ")}`;
  }

  if (allowed.length === 4) {
    return "不限档位";
  }

  const first = allowed[0];
  const last = allowed[allowed.length - 1];

  if (isContiguous(allowed) && last === 3 && first > 0) {
    if (allowed.length === 1) {
      return `需达到「${slider.levels[3]}」`;
    }
    return `需达到「${slider.levels[first]}」及以上`;
  }

  if (isContiguous(allowed) && first === 0 && last < 3) {
    if (allowed.length === 1) {
      return `适用于「${slider.levels[0]}」`;
    }
    return `适用于「${slider.levels[last]}」及以下`;
  }

  const names = allowed.map((idx) => slider.levels[idx]);
  return `适用于「${names.join(" / ")}」`;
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
): EvaluatedRequirement[] {
  const results: EvaluatedRequirement[] = [];
  for (let i = 0; i < node.requirements.length; i++) {
    const req = node.requirements[i];
    const slider = slidersById[req.sliderId];
    if (!slider) continue;

    const kind = getSliderKind(slider);
    const allowed = normalizeAllowedLevels(req);
    const minLevel = allowed[0];
    const requirementText = formatRequirementText(slider, allowed, kind);

    if (kind === "choice") {
      const currentChoices = getChoiceLevels(slider, selections);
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
          ? currentChoices.map((idx) => slider.levels[idx]).join("、")
          : "不限";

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
        passed,
        gap: passed ? 0 : 1,
        evidence: req.evidence,
      });
    } else {
      const currentLevel = getRangeLevel(slider, selections);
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
      const currentChoices = getChoiceLevels(slider, selections);
      if (currentChoices.length === 0) continue;
      let hit = false;
      for (let c = 0; c < currentChoices.length; c++) {
        if (allowed.indexOf(currentChoices[c]) !== -1) {
          hit = true;
          break;
        }
      }
      if (!hit) return false;
    } else {
      const current = getRangeLevel(slider, selections);
      if (allowed.indexOf(current) === -1) return false;
    }
  }
  return true;
}

export function findBestTippingPoint(
  sliders: readonly XRaySlider[],
  nodes: readonly XRayAnswerNode[],
  selections: ConditionSelectionMap,
): TippingPoint | null {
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
      const currentChoices = getChoiceLevels(slider, selections);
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
        const candidate: TippingPoint = {
          sliderId: slider.id,
          sliderLabel: slider.label,
          sliderShortLabel: slider.shortLabel,
          kind: "choice",
          fromLevel: currentChoices[0],
          toLevel: optLevel,
          toLevelLabel: label,
          actionText: `如果你也考虑「${label}」，会多出 ${unlockedNodeIds.length} 条适合你的建议`,
          delta: 1,
          unlockedCount: unlockedNodeIds.length,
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

    const fromLevel = getRangeLevel(slider, selections);
    for (let target = 0; target <= 3; target++) {
      if (target === fromLevel) continue;
      const toLevel = target as SliderLevel;
      const delta = Math.abs(toLevel - fromLevel);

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
      const candidate: TippingPoint = {
        sliderId: slider.id,
        sliderLabel: slider.label,
        sliderShortLabel: slider.shortLabel,
        kind: "range",
        fromLevel,
        toLevel,
        toLevelLabel: label,
        actionText: `如果把「${slider.label}」调到「${label}」，会多出 ${unlockedNodeIds.length} 条适合你的建议`,
        delta,
        unlockedCount: unlockedNodeIds.length,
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
  if (req.kind === "choice") {
    return req.currentChoices && req.currentChoices.length > 0 ? 1.2 : 0.6;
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
): ForceFieldEvaluation {
  const slidersById: Record<string, XRaySlider> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
  }

  const items: EvaluatedNode[] = [];
  let fitCount = 0;
  let conflictCount = 0;
  let circuitBreakerCount = 0;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.circuitBreaker) circuitBreakerCount++;

    const evaluatedReqs = evaluateNodeRequirements(node, slidersById, selections);
    const failed: EvaluatedRequirement[] = [];
    const passed: EvaluatedRequirement[] = [];
    let totalGap = 0;
    let totalMargin = 0;

    for (let r = 0; r < evaluatedReqs.length; r++) {
      const req = evaluatedReqs[r];
      if (req.passed) {
        passed.push(req);
        totalMargin += computeRequirementMargin(req);
      } else {
        failed.push(req);
        totalGap += req.gap;
      }
    }

    const status: "fit" | "conflict" = failed.length === 0 ? "fit" : "conflict";
    if (status === "fit") fitCount++;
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
      totalGap,
      avgMargin,
      primaryConflictSliderId: failed.length > 0 ? failed[0].sliderId : null,
      primaryConflictShortLabel: failed.length > 0 ? failed[0].sliderShortLabel : null,
    });
  }

  // 8 轮轻量 2D 碰撞微排斥：防止胶囊互相遮挡，同时严守红/绿象限边界
  const minDx = 21.5;
  const minDy = 15;
  for (let iter = 0; iter < 8; iter++) {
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
          if (absDx < 0.01 && absDy < 0.01) {
            dx = (i % 2 === 0 ? 1 : -1) * 0.6;
            dy = (j % 2 === 0 ? 1 : -1) * 0.8;
          }
          const overlapX = (minDx - absDx) / minDx;
          const overlapY = (minDy - absDy) / minDy;

          if (overlapY <= overlapX * 1.15) {
            const pushY = (minDy - absDy) * 0.54 * (dy >= 0 ? 1 : -1);
            a.y -= pushY;
            b.y += pushY;
            const pushX = (minDx - absDx) * 0.16 * (dx >= 0 ? 1 : -1);
            a.x -= pushX;
            b.x += pushX;
          } else {
            const pushX = (minDx - absDx) * 0.42 * (dx >= 0 ? 1 : -1);
            a.x -= pushX;
            b.x += pushX;
            const pushY = (minDy - absDy) * 0.25 * (dy >= 0 ? 1 : -1);
            a.y -= pushY;
            b.y += pushY;
          }

          if (a.status === "fit") {
            a.x = clamp(a.x, 58.5, 88.5);
            b.x = clamp(b.x, 58.5, 88.5);
          } else {
            a.x = clamp(a.x, 11.5, 41.5);
            b.x = clamp(b.x, 11.5, 41.5);
          }
          a.y = clamp(a.y, 13, 87);
          b.y = clamp(b.y, 13, 87);
        }
      }
    }
  }

  const tippingPoint = findBestTippingPoint(sliders, nodes, selections);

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
    for (let i = 0; i < items.length; i++) {
      const sid = items[i].node.stanceId;
      if (sid && summaryMap[sid]) {
        anyTagged = true;
        summaryMap[sid].totalCount++;
        if (items[i].status === "fit") {
          summaryMap[sid].fitCount++;
        }
      }
    }
    if (anyTagged) {
      for (let i = 0; i < stances.length; i++) {
        stanceSummary.push(summaryMap[stances[i].id]);
      }
      stanceSummary.sort(
        (a, b) => b.fitCount - a.fitCount || b.totalCount - a.totalCount,
      );
    }
  }

  return {
    evaluatedNodes: items,
    fitCount,
    conflictCount,
    circuitBreakerCount,
    tippingPoint,
    stanceSummary,
  };
}
