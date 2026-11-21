import type {
  EvaluatedNode,
  EvaluatedRequirement,
  ForceFieldEvaluation,
  SliderLevel,
  SliderLevelMap,
  TippingPoint,
  XRayAnswerNode,
  XRaySlider,
} from "./xray-types";

export function buildDefaultLevels(sliders: readonly XRaySlider[]): SliderLevelMap {
  const map: SliderLevelMap = {};
  for (let i = 0; i < sliders.length; i++) {
    map[sliders[i].id] = sliders[i].defaultLevel;
  }
  return map;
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
  levels: SliderLevelMap,
): EvaluatedRequirement[] {
  const results: EvaluatedRequirement[] = [];
  for (let i = 0; i < node.requirements.length; i++) {
    const req = node.requirements[i];
    const slider = slidersById[req.sliderId];
    if (!slider) continue;
    const currentLevel: SliderLevel = levels[req.sliderId] ?? slider.defaultLevel;
    const gap = req.minLevel - currentLevel;
    results.push({
      sliderId: req.sliderId,
      sliderLabel: slider.label,
      sliderShortLabel: slider.shortLabel,
      minLevel: req.minLevel,
      requiredLabel: slider.levels[req.minLevel],
      currentLevel,
      currentLabel: slider.levels[currentLevel],
      passed: gap <= 0,
      gap: gap > 0 ? gap : 0,
      evidence: req.evidence,
    });
  }
  return results;
}

function isNodeFitAtLevels(
  node: XRayAnswerNode,
  slidersById: Record<string, XRaySlider>,
  levels: SliderLevelMap,
): boolean {
  for (let i = 0; i < node.requirements.length; i++) {
    const req = node.requirements[i];
    const slider = slidersById[req.sliderId];
    if (!slider) continue;
    const current = levels[req.sliderId] ?? slider.defaultLevel;
    if (current < req.minLevel) return false;
  }
  return true;
}

export function findBestTippingPoint(
  sliders: readonly XRaySlider[],
  nodes: readonly XRayAnswerNode[],
  levels: SliderLevelMap,
): TippingPoint | null {
  const slidersById: Record<string, XRaySlider> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
  }

  const currentlyConflicted: XRayAnswerNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (!isNodeFitAtLevels(nodes[i], slidersById, levels)) {
      currentlyConflicted.push(nodes[i]);
    }
  }
  if (currentlyConflicted.length === 0) return null;

  let best: TippingPoint | null = null;

  for (let sIdx = 0; sIdx < sliders.length; sIdx++) {
    const slider = sliders[sIdx];
    const fromLevel: SliderLevel = levels[slider.id] ?? slider.defaultLevel;

    for (let delta = 1; delta <= 2; delta++) {
      const candidateNum = fromLevel + delta;
      if (candidateNum > 3) break;
      const toLevel = candidateNum as SliderLevel;

      const simulated: SliderLevelMap = { ...levels, [slider.id]: toLevel };
      const unlockedNodeIds: string[] = [];
      for (let nIdx = 0; nIdx < currentlyConflicted.length; nIdx++) {
        const node = currentlyConflicted[nIdx];
        if (isNodeFitAtLevels(node, slidersById, simulated)) {
          unlockedNodeIds.push(node.id);
        }
      }

      if (unlockedNodeIds.length === 0) continue;

      const candidate: TippingPoint = {
        sliderId: slider.id,
        sliderLabel: slider.label,
        sliderShortLabel: slider.shortLabel,
        fromLevel,
        toLevel,
        toLevelLabel: slider.levels[toLevel],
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

export function evaluateForceField(
  sliders: readonly XRaySlider[],
  nodes: readonly XRayAnswerNode[],
  levels: SliderLevelMap,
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

    const evaluatedReqs = evaluateNodeRequirements(node, slidersById, levels);
    const failed: EvaluatedRequirement[] = [];
    const passed: EvaluatedRequirement[] = [];
    let totalGap = 0;
    let totalMargin = 0;

    for (let r = 0; r < evaluatedReqs.length; r++) {
      const req = evaluatedReqs[r];
      if (req.passed) {
        passed.push(req);
        totalMargin += req.currentLevel - req.minLevel;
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

    // 排序找出缺口最大的首要断裂前提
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

    // Y 轴：上方（小百分比）= 高投入/长周期，下方（大百分比）= 低成本/稳妥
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
  const minDy = 14.5;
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

          // 优先沿垂直方向微推开，让红/绿区内的纵向层次舒展且保留 X 轴契合度梯度
          if (overlapY <= overlapX * 1.15) {
            const pushY = ((minDy - absDy) * 0.54) * (dy >= 0 ? 1 : -1);
            a.y -= pushY;
            b.y += pushY;
            const pushX = ((minDx - absDx) * 0.16) * (dx >= 0 ? 1 : -1);
            a.x -= pushX;
            b.x += pushX;
          } else {
            const pushX = ((minDx - absDx) * 0.42) * (dx >= 0 ? 1 : -1);
            a.x -= pushX;
            b.x += pushX;
            const pushY = ((minDy - absDy) * 0.25) * (dy >= 0 ? 1 : -1);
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

  const tippingPoint = findBestTippingPoint(sliders, nodes, levels);

  return {
    evaluatedNodes: items,
    fitCount,
    conflictCount,
    circuitBreakerCount,
    tippingPoint,
  };
}
