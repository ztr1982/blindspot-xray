import { getSliderKind, isCustomConditionLevel } from "./xray-engine";
import type { ConditionSelectionMap, XRaySlider } from "./xray-types";

/** An untouched control is not an answer; skipping explicitly leaves it out of filtering. */
export function conditionSetupProgress(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  skippedIds: readonly string[],
) {
  const resolvedIds = sliders.filter(slider => {
    if (skippedIds.includes(slider.id)) return true;
    const value = selections[slider.id];
    if (isCustomConditionLevel(value)) return true;
    if (getSliderKind(slider) === "choice")
      return Array.isArray(value) && value.length > 0 && value.every(v => Number.isInteger(v) && v >= 0 && v <= 3);
    return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3;
  }).map(slider => slider.id);
  return { resolvedIds, completed: resolvedIds.length, total: sliders.length, ready: resolvedIds.length === sliders.length };
}
