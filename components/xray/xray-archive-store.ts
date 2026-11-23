import {
  buildDefaultSelections,
  getChoiceLevels,
  getRangeLevel,
  getSliderKind,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  Locale,
  SliderLevel,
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

    if (getSliderKind(slider) === "choice") {
      if (Array.isArray(rawVal)) {
        const seen = [false, false, false, false];
        const clean: SliderLevel[] = [];
        for (let j = 0; j < rawVal.length; j++) {
          const item = rawVal[j];
          if (isValidLevel(item) && !seen[item]) {
            seen[item] = true;
            clean.push(item);
          }
        }
        clean.sort((a, b) => a - b);
        result[slider.id] = clean;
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
      const choices = getChoiceLevels(slider, selections);
      if (choices.length === 0) continue; // 多选为空代表「不限」，跳过
      const label = choices
        .slice(0, 2)
        .map((lvl) => slider.levels[lvl])
        .join("/");
      prioritized.push({
        text: label,
        priority: 30 + conflictCount * 5,
        idx: i,
      });
    } else {
      const current = getRangeLevel(slider, selections);
      const changed = current !== slider.defaultLevel;
      const priority = (changed ? 20 : 0) + (conflictCount > 0 ? 10 + conflictCount : 0);
      prioritized.push({
        text: slider.levels[current],
        priority,
        idx: i,
      });
    }
  }

  prioritized.sort((a, b) => b.priority - a.priority || a.idx - b.idx);
  const picked = prioritized.slice(0, 3);
  picked.sort((a, b) => a.idx - b.idx);

  return picked.map((item) => item.text).join(" · ");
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
