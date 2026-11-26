import {
  buildDefaultSelections,
  getChoiceSelection,
  getRangeSelection,
  getSliderKind,
  isCustomConditionLevel,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  CustomConditionLevel,
  ForceFieldEvaluation,
  Locale,
  SliderLevel,
  StanceTone,
  XRayQuestionMode,
  XRaySandboxData,
  XRaySlider,
} from "./xray-types";

export const XRAY_ARCHIVES_STORAGE_KEY = "xray_archives_v1";
export const XRAY_ARCHIVES_UPDATED_EVENT = "xray-archives-updated";

const MAX_ARCHIVES = 8;
const MAX_CACHED_LIVE_DATA = 4;

export interface LocalXRayArchive {
  id: string;
  dataId: string;
  title: string;
  query?: string;
  href: string;
  isLiveSearch: boolean;
  selections: ConditionSelectionMap;
  conditionSummary: string;
  fitCount: number;
  conflictCount: number;
  topStanceLabel?: string;
  hasCustomConditions?: boolean;
  verdictLabel?: string;
  verdictLabelEn?: string;
  verdictTone?: StanceTone | "fit" | "empty";
  cachedData?: XRaySandboxData;
  /** 仅作历史 localStorage 条目向后兼容，不参与缓存失效判定 */
  cachedLocale?: Locale;
  updatedAt: number;
}

export function normalizeArchiveQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ");
}

export function makeLiveArchiveId(query: string): string {
  return "search:" + normalizeArchiveQuery(query);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidLevel(value: unknown): value is SliderLevel {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3;
}

function isValidSandboxData(value: unknown): value is XRaySandboxData {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    Array.isArray(value.sliders) &&
    value.sliders.length > 0 &&
    Array.isArray(value.nodes) &&
    value.nodes.length > 0
  );
}

function isValidArchive(value: unknown): value is LocalXRayArchive {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.dataId === "string" &&
    typeof value.title === "string" &&
    typeof value.href === "string" &&
    typeof value.isLiveSearch === "boolean" &&
    isRecord(value.selections) &&
    typeof value.conditionSummary === "string" &&
    typeof value.fitCount === "number" &&
    typeof value.conflictCount === "number" &&
    typeof value.updatedAt === "number"
  );
}

function sanitizeLevelList(raw: unknown, maxCount: number): SliderLevel[] {
  if (!Array.isArray(raw)) return [];
  const seen = [false, false, false, false];
  const clean: SliderLevel[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (isValidLevel(item) && !seen[item]) {
      seen[item] = true;
      clean.push(item);
      if (clean.length >= maxCount) break;
    }
  }
  clean.sort((a, b) => a - b);
  return clean;
}

function sanitizeCustomConditionLevel(raw: unknown): CustomConditionLevel | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.label !== "string") return null;
  const label = raw.label.trim().slice(0, 24);
  if (label.length === 0) return null;
  if (typeof raw.position !== "number" || !Number.isFinite(raw.position)) return null;
  const clamped = Math.max(0, Math.min(3, raw.position));
  const position = Math.round(clamped * 2) / 2;
  const matchedLevels = sanitizeLevelList(raw.matchedLevels, 2);
  if (matchedLevels.length === 0) return null;
  let neighborLevels = sanitizeLevelList(raw.neighborLevels, 2);
  if (neighborLevels.length === 0) neighborLevels = [...matchedLevels];
  const explanation =
    typeof raw.explanation === "string" ? raw.explanation.trim().slice(0, 160) : "";
  const userInput =
    typeof raw.userInput === "string" ? raw.userInput.trim().slice(0, 240) : "";
  return {
    label,
    position,
    matchedLevels,
    neighborLevels,
    explanation,
    userInput,
  };
}

export function sanitizeSelectionsForSliders(
  sliders: readonly XRaySlider[],
  saved?: ConditionSelectionMap,
): ConditionSelectionMap {
  const result = buildDefaultSelections(sliders);
  if (!saved || !isRecord(saved)) return result;

  for (let i = 0; i < sliders.length; i++) {
    const slider = sliders[i];
    const rawVal = saved[slider.id];
    if (rawVal === undefined) continue;

    if (rawVal === null) {
      result[slider.id] = getSliderKind(slider) === "choice" ? [] : null;
      continue;
    }

    const custom = sanitizeCustomConditionLevel(rawVal);
    if (custom) {
      result[slider.id] = custom;
      continue;
    }

    if (getSliderKind(slider) === "choice") {
      if (Array.isArray(rawVal)) {
        result[slider.id] = sanitizeLevelList(rawVal, 4);
      } else if (isValidLevel(rawVal)) {
        result[slider.id] = [rawVal];
      }
    } else if (isValidLevel(rawVal)) {
      result[slider.id] = rawVal;
    } else if (Array.isArray(rawVal) && rawVal.length > 0 && isValidLevel(rawVal[0])) {
      result[slider.id] = rawVal[0];
    }
  }

  return result;
}

export function buildConditionSummary(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  sliderConflictCounts?: Record<string, number>,
): string {
  const prioritized: Array<{ text: string; priority: number; idx: number }> = [];

  for (let i = 0; i < sliders.length; i++) {
    const slider = sliders[i];
    const kind = getSliderKind(slider);
    const conflictCount = sliderConflictCounts?.[slider.id] ?? 0;

    if (kind === "choice") {
      const sel = getChoiceSelection(slider, selections);
      if (isCustomConditionLevel(sel)) {
        prioritized.push({
          text: `✦ ${sel.label}`,
          priority: 35 + conflictCount * 5,
          idx: i,
        });
      } else {
        if (sel.length === 0) continue; // 多选为空代表「不清楚 / 不限」，跳过
        const label = sel
          .slice(0, 2)
          .map((lvl) => slider.levels[lvl])
          .join("/");
        prioritized.push({
          text: label,
          priority: 30 + conflictCount * 5,
          idx: i,
        });
      }
    } else {
      const sel = getRangeSelection(slider, selections);
      if (sel === null) continue; // 未设限跳过
      if (isCustomConditionLevel(sel)) {
        prioritized.push({
          text: `✦ ${sel.label}`,
          priority: 35 + conflictCount * 5,
          idx: i,
        });
      } else {
        const priority = 20 + (conflictCount > 0 ? 10 + conflictCount : 0);
        prioritized.push({
          text: slider.levels[sel],
          priority,
          idx: i,
        });
      }
    }
  }

  prioritized.sort((a, b) => b.priority - a.priority || a.idx - b.idx);
  const picked = prioritized.slice(0, 3);
  picked.sort((a, b) => a.idx - b.idx);

  return picked.map((item) => item.text).join(" · ");
}

/**
 * 判断用户是否显式设置过任意条件（range 非 null 或 choice 非空 / 专属档位），用于区分「已设定条件」与「待设定条件」。
 */
export function hasUserCustomizedSelections(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
): boolean {
  for (let i = 0; i < sliders.length; i++) {
    const slider = sliders[i];
    if (getSliderKind(slider) === "choice") {
      const sel = getChoiceSelection(slider, selections);
      if (isCustomConditionLevel(sel) || sel.length > 0) return true;
    } else {
      const sel = getRangeSelection(slider, selections);
      if (sel !== null) return true;
    }
  }
  return false;
}

/**
 * 基于当前条件分流结果生成侧边栏历史卡片的中英双语精简结论与色调，保持中立非裁决口径且不修改原数组。
 */
export function buildArchiveVerdict(
  evaluation: ForceFieldEvaluation,
  questionMode?: XRayQuestionMode,
): {
  verdictLabel: string;
  verdictLabelEn: string;
  verdictTone: StanceTone | "fit" | "empty";
} {
  if (evaluation.fitCount === 0) {
    return {
      verdictLabel: "当前条件较严，暂无匹配",
      verdictLabelEn: "No matches under strict filters",
      verdictTone: "empty",
    };
  }

  const mode: XRayQuestionMode =
    questionMode ??
    (evaluation.stanceSummary.length === 0
      ? "open_tips"
      : evaluation.stanceSummary.some((s) => s.tone.indexOf("option_") === 0) ||
          evaluation.stanceSummary.length >= 4
        ? "multi_option"
        : "binary");

  const ranked = [...evaluation.stanceSummary].sort(
    (a, b) => b.fitCount - a.fitCount || b.totalCount - a.totalCount,
  );
  const active = ranked.filter((s) => s.fitCount > 0);

  if (mode === "open_tips" || active.length === 0) {
    return {
      verdictLabel: `匹配 ${evaluation.fitCount} 篇可行做法`,
      verdictLabelEn: `${evaluation.fitCount} matching tips`,
      verdictTone: "fit",
    };
  }

  if (mode === "multi_option") {
    if (active.length === 1) {
      return {
        verdictLabel: `匹配方案：${active[0].label}（${active[0].fitCount} 篇）`,
        verdictLabelEn: `Fits: ${active[0].label} (${active[0].fitCount})`,
        verdictTone: active[0].tone,
      };
    }

    if (active[0].fitCount === active[1].fitCount) {
      const tied = active.filter((s) => s.fitCount === active[0].fitCount);
      return {
        verdictLabel: `并列适合：${tied[0].label} / ${tied[1].label}${tied.length > 2 ? ` 等${tied.length}项` : ""}`,
        verdictLabelEn: `Tied: ${tied[0].label} / ${tied[1].label}${tied.length > 2 ? ` +${tied.length - 2}` : ""}`,
        verdictTone: tied[0].tone,
      };
    }

    return {
      verdictLabel: `${active[0].label}（${active[0].fitCount}）· ${active[1].label}（${active[1].fitCount}）${active.length > 2 ? ` 等${active.length}项` : ""}`,
      verdictLabelEn: `${active[0].label} (${active[0].fitCount}) · ${active[1].label} (${active[1].fitCount})${active.length > 2 ? ` +${active.length - 2}` : ""}`,
      verdictTone: active[0].tone,
    };
  }

  if (active.length >= 2 && active[0].fitCount === active[1].fitCount) {
    return {
      verdictLabel: `${active[0].label} 与 ${active[1].label} 打平`,
      verdictLabelEn: `${active[0].label} vs ${active[1].label} (tied)`,
      verdictTone: "neutral",
    };
  }

  return {
    verdictLabel: `偏向 ${active[0].label}（${active[0].fitCount}/${evaluation.fitCount} 篇）`,
    verdictLabelEn: `Leans ${active[0].label} (${active[0].fitCount}/${evaluation.fitCount})`,
    verdictTone: active[0].tone,
  };
}

function dispatchArchiveUpdate(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(XRAY_ARCHIVES_UPDATED_EVENT));
  } catch {
    // ignore dispatch failure in restricted environments
  }
}

export function readXRayArchives(): LocalXRayArchive[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(XRAY_ARCHIVES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LocalXRayArchive[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      if (!isValidArchive(item)) continue;
      if (item.cachedData !== undefined && !isValidSandboxData(item.cachedData)) {
        const { cachedData: _drop, ...rest } = item;
        void _drop;
        valid.push(rest);
      } else {
        valid.push(item);
      }
    }
    valid.sort((a, b) => b.updatedAt - a.updatedAt);
    return valid;
  } catch {
    return [];
  }
}

export function findArchiveByTarget(params: {
  id?: string;
  query?: string;
  dataId?: string;
}): LocalXRayArchive | null {
  const archives = readXRayArchives();
  if (archives.length === 0) return null;

  const targetId = params.id?.trim();
  if (targetId) {
    for (let i = 0; i < archives.length; i++) {
      if (archives[i].id === targetId) return archives[i];
    }
  }

  const normalizedQ = params.query ? normalizeArchiveQuery(params.query) : "";
  if (normalizedQ) {
    const searchId = "search:" + normalizedQ;
    for (let i = 0; i < archives.length; i++) {
      const item = archives[i];
      if (
        item.id === searchId ||
        (item.query && normalizeArchiveQuery(item.query) === normalizedQ)
      ) {
        return item;
      }
    }
  }

  const targetDataId = params.dataId?.trim();
  if (targetDataId) {
    for (let i = 0; i < archives.length; i++) {
      if (archives[i].dataId === targetDataId || archives[i].id === targetDataId) {
        return archives[i];
      }
    }
  }

  return null;
}

function pruneArchives(list: LocalXRayArchive[]): LocalXRayArchive[] {
  const trimmed = list.slice(0, MAX_ARCHIVES);
  let liveCacheCount = 0;

  return trimmed.map((item) => {
    if (!item.isLiveSearch) {
      if (item.cachedData === undefined) return item;
      const { cachedData: _drop, ...rest } = item;
      void _drop;
      return rest;
    }

    liveCacheCount++;
    if (liveCacheCount <= MAX_CACHED_LIVE_DATA) {
      return item;
    }

    if (item.cachedData === undefined) return item;
    const { cachedData: _drop, cachedLocale: _dropLocale, ...rest } = item;
    void _drop;
    void _dropLocale;
    return rest;
  });
}

function persistArchives(list: LocalXRayArchive[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(XRAY_ARCHIVES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 若配额已满，去掉全部 cachedData 后重试一次以保住条件快照与历史记录
    try {
      const stripped = list.map((item) => {
        const { cachedData: _drop, cachedLocale: _dropLocale, ...rest } = item;
        void _drop;
        void _dropLocale;
        return rest;
      });
      window.localStorage.setItem(XRAY_ARCHIVES_STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // ignore storage quota errors gracefully
    }
  }
  dispatchArchiveUpdate();
}

export function upsertXRayArchive(entry: LocalXRayArchive): void {
  if (typeof window === "undefined") return;
  const existing = readXRayArchives();
  const prevMatch = existing.find((item) => item.id === entry.id);
  const filtered = existing.filter((item) => item.id !== entry.id);

  const sanitizedEntry: LocalXRayArchive = entry.isLiveSearch
    ? {
        ...entry,
        ...(entry.cachedData
          ? { cachedData: entry.cachedData }
          : prevMatch?.cachedData
            ? { cachedData: prevMatch.cachedData }
            : {}),
      }
    : (() => {
        const { cachedData: _drop, cachedLocale: _dropLocale, ...rest } = entry;
        void _drop;
        void _dropLocale;
        return rest;
      })();

  const next = pruneArchives([sanitizedEntry, ...filtered]);
  persistArchives(next);
}

export function removeXRayArchive(id: string): void {
  if (typeof window === "undefined") return;
  const next = readXRayArchives().filter((item) => item.id !== id);
  persistArchives(next);
}

export function clearXRayArchives(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(XRAY_ARCHIVES_STORAGE_KEY);
  } catch {
    // ignore
  }
  dispatchArchiveUpdate();
}
