import { KANSHAN_NOTE_LIMIT } from "../../lib/kanshan-conversation";
import { personalScopeKey } from "../../lib/personal-context-schema";
import { clearPersonalInput } from "../personal-context-client";
import type { PersonalIntent, PersonalStatement } from "../../lib/personal-context-schema";
import type {
  CompletedRunRecord,
  JourneyBundle,
  JourneyCompletion,
  SourceCatalogEntry,
  StationVisit,
  TrajectoryChips,
} from "../pre-mortem/journey-schema";
import type { CheckupContinuePayload, CheckupLocale, CheckupPack } from "../pre-mortem/checkup-schema";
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
import { conditionSchemaKey } from "./xray-data-identity";

export const XRAY_ARCHIVES_STORAGE_KEY = "xray_archives_v1";
export const XRAY_ARCHIVES_UPDATED_EVENT = "xray-archives-updated";

const MAX_ARCHIVES = 12;
const MAX_CACHED_LIVE_DATA = 4;
const MAX_PREMORTEM_SNAPSHOTS = 6;

export type HistoryEntryType = "xray" | "pre-mortem";

export interface PreMortemJourneyProgress {
  visits: StationVisit[];
  chips: TrajectoryChips;
  flags: string[];
  currentStationId: string;
  seenStationIds: string[];
  choiceDrafts: Record<string, string>;
}

export interface PreMortemHistorySnapshot {
  version: 1;
  stage?: "checkup" | "journey" | "closing";
  locale: CheckupLocale;
  flagshipId: string | null;
  decision: string;
  entryMode?: "example" | "live";
  chosenBranchLabel?: string;
  otherBranchLabel?: string;
  completion?: JourneyCompletion;
  completedRuns: CompletedRunRecord[];
  checkupAnswers?: Array<number | null>;
  firstPart?: CheckupContinuePayload;
  journeyProgress?: PreMortemJourneyProgress;
  bundle: JourneyBundle | null;
  pack: CheckupPack | null;
}

export interface LocalXRayArchive {
  id: string;
  dataId: string;
  entryType?: HistoryEntryType;
  title: string;
  query?: string;
  href: string;
  isLiveSearch: boolean;
  selections: ConditionSelectionMap;
  personalOrigins?: Record<string, PersonalIntent>;
  personalStatements?: PersonalStatement[];
  personalClearSlots?: string[];
  /** Stable definition of the condition labels and options used by selections. */
  selectionSchema?: string;
  conditionSummary: string;
  fitCount: number;
  conflictCount: number;
  topStanceLabel?: string;
  hasCustomConditions?: boolean;
  verdictLabel?: string;
  verdictLabelEn?: string;
  verdictTone?: StanceTone | "fit" | "empty";
  cachedData?: XRaySandboxData;
  cachedSupplementSignature?: string;
  /** 仅作历史 localStorage 条目向后兼容，不参与缓存失效判定 */
  cachedLocale?: Locale;
  preMortemSnapshot?: PreMortemHistorySnapshot;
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

function isValidPreMortemSnapshot(value: unknown): value is PreMortemHistorySnapshot {
  if (!isRecord(value) || value.version !== 1 || typeof value.decision !== "string") return false;
  const validVisits = (visits: unknown) => Array.isArray(visits) && visits.every(visit =>
    isRecord(visit) && typeof visit.stationId === "string" &&
    (visit.kind === "choice" ? isRecord(visit.selection) && typeof visit.selection.optionLabel === "string"
      : visit.kind === "reading" && Array.isArray(visit.evidence)));

  if (value.stage === "checkup") {
    return (
      isRecord(value.pack) &&
      typeof value.pack.sessionId === "string" &&
      Array.isArray(value.pack.questions) &&
      value.pack.questions.length > 0 &&
      Array.isArray(value.checkupAnswers) &&
      value.checkupAnswers.some((a) => typeof a === "number" && Number.isInteger(a) && a >= 0)
    );
  }

  if (value.stage === "journey") {
    const jp = value.journeyProgress;
    return (
      isRecord(value.bundle) &&
      Array.isArray(value.bundle.stations) &&
      value.bundle.stations.length > 0 &&
      isRecord(value.firstPart) &&
      Array.isArray(value.firstPart.selections) &&
      isRecord(jp) &&
      validVisits(jp.visits) &&
      typeof jp.currentStationId === "string" &&
      isRecord(jp.chips) &&
      Array.isArray(jp.flags) &&
      Array.isArray(jp.seenStationIds) &&
      isRecord(jp.choiceDrafts)
    );
  }

  const completion = value.completion;
  if (!isRecord(completion) || completion.schemaVersion !== 2 ||
      !isRecord(completion.firstPart) || !Array.isArray(completion.firstPart.selections) ||
      !Array.isArray(completion.visits) || !Array.isArray(completion.selections) ||
      !isValidCoverage(completion.coverage)) return false;
  if (!validVisits(completion.visits) || !Array.isArray(value.completedRuns) ||
      !value.completedRuns.every(run => isRecord(run) && validVisits(run.visits) &&
        isValidCoverage(run.coverage) && Array.isArray(run.runPathStationIds) && isRecord(run.nodeSnapshots))) return false;
  return true;
}

function isValidCoverage(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const count = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (!count(value.counted) || !count(value.defused) || !count(value.readingCount) ||
      Number(value.defused) > Number(value.counted)) return false;
  return ["open", "unevaluated", "all", "risks"].every(key => Array.isArray(value[key]) &&
    (value[key] as unknown[]).every(item => isRecord(item) && typeof item.stationId === "string" &&
      typeof item.timeLabel === "string" && typeof item.riskLabel === "string"));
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
    typeof raw.userInput === "string" ? raw.userInput.trim().slice(0, KANSHAN_NOTE_LIMIT) : "";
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
  savedSchema?: string,
): ConditionSelectionMap {
  const result = buildDefaultSelections(sliders);
  if (savedSchema !== undefined && savedSchema !== conditionSchemaKey(sliders)) return result;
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

/** Unversioned live history is only reusable when its original definitions exist. */
export function restoreArchiveSelections(sliders: readonly XRaySlider[], archive: LocalXRayArchive | null): ConditionSelectionMap {
  if (!archive) return buildDefaultSelections(sliders);
  // Preset IDs have fixed option semantics; switching the UI language must not reset them.
  if (!archive.isLiveSearch) return sanitizeSelectionsForSliders(sliders, archive.selections);
  const schema = archive.selectionSchema ?? (archive.cachedData ? conditionSchemaKey(archive.cachedData.sliders) : undefined);
  if (archive.isLiveSearch && !schema) return buildDefaultSelections(sliders);
  return sanitizeSelectionsForSliders(sliders, archive.selections, schema);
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
  if ((evaluation.pendingCount ?? 0) > 0) return {
    verdictLabel: `${evaluation.fitCount} 条已符合 · ${evaluation.pendingCount} 条待核对`,
    verdictLabelEn: `${evaluation.fitCount} confirmed · ${evaluation.pendingCount} pending`,
    verdictTone: "neutral",
  };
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
      verdictLabel: `匹配 ${evaluation.fitCount} 条观点`,
      verdictLabelEn: `${evaluation.fitCount} matching tips`,
      verdictTone: "fit",
    };
  }

  if (mode === "multi_option") {
    if (active.length === 1) {
      return {
        verdictLabel: `匹配方案：${active[0].label}（${active[0].fitCount} 个来源）`,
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
    verdictLabel: `偏向 ${active[0].label}（${active[0].fitCount}/${evaluation.independentFitCount ?? evaluation.fitCount} 个来源）`,
    verdictLabelEn: `Leans ${active[0].label} (${active[0].fitCount}/${evaluation.independentFitCount ?? evaluation.fitCount} sources)`,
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
      let normalized: LocalXRayArchive = { ...item,
        personalOrigins: item.personalOrigins && typeof item.personalOrigins === "object" && !Array.isArray(item.personalOrigins)
          ? Object.fromEntries(Object.entries(item.personalOrigins).filter(([, v]) => v === "actual" || v === "hypothesis" || v === "unknown")) : {},
        personalStatements: Array.isArray(item.personalStatements) ? item.personalStatements.filter(s => s && typeof s.id === "string" && typeof s.sliderId === "string" && typeof s.text === "string" && s.text.length <= 1000).slice(-32) : [],
        personalClearSlots: Array.isArray(item.personalClearSlots) ? item.personalClearSlots.filter(s => typeof s === "string").slice(0, 16) : [],
      };
      if (normalized.cachedData !== undefined && !isValidSandboxData(normalized.cachedData)) {
        const { cachedData: _drop, ...rest } = normalized;
        void _drop;
        normalized = rest;
      }
      if (normalized.preMortemSnapshot !== undefined && !isValidPreMortemSnapshot(normalized.preMortemSnapshot)) {
        const { preMortemSnapshot: _dropPm, ...rest } = normalized;
        void _dropPm;
        normalized = rest;
      }
      valid.push(normalized);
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
      if (archives[i].entryType === "pre-mortem") continue;
      if (archives[i].id === targetId) return archives[i];
    }
  }

  const normalizedQ = params.query ? normalizeArchiveQuery(params.query) : "";
  if (normalizedQ) {
    const searchId = "search:" + normalizedQ;
    for (let i = 0; i < archives.length; i++) {
      const item = archives[i];
      if (item.entryType === "pre-mortem") continue;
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
      if (archives[i].entryType === "pre-mortem") continue;
      if (archives[i].dataId === targetDataId || archives[i].id === targetDataId) {
        return archives[i];
      }
    }
  }

  return null;
}

export function findPreMortemArchiveById(id: string): LocalXRayArchive | null {
  const targetId = id.trim();
  if (!targetId) return null;
  const archives = readXRayArchives();
  for (let i = 0; i < archives.length; i++) {
    if (archives[i].entryType === "pre-mortem" && archives[i].id === targetId) {
      return archives[i];
    }
  }
  return null;
}

function pruneArchives(list: LocalXRayArchive[]): LocalXRayArchive[] {
  const trimmed = list.slice(0, MAX_ARCHIVES);
  let liveCacheCount = 0;
  let pmSnapshotCount = 0;

  return trimmed.map((item) => {
    let nextItem = item;
    if (nextItem.preMortemSnapshot !== undefined) {
      pmSnapshotCount++;
      if (pmSnapshotCount > MAX_PREMORTEM_SNAPSHOTS) {
        const { preMortemSnapshot: _dropPm, ...rest } = nextItem;
        void _dropPm;
        nextItem = rest;
      }
    }
    if (!nextItem.isLiveSearch) {
      if (nextItem.cachedData === undefined && nextItem.cachedSupplementSignature === undefined) return nextItem;
      const { cachedData: _drop, cachedSupplementSignature: _dropSig, ...rest } = nextItem;
      void _drop;
      void _dropSig;
      return rest;
    }

    liveCacheCount++;
    if (liveCacheCount <= MAX_CACHED_LIVE_DATA) {
      return nextItem;
    }

    if (nextItem.cachedData === undefined) return nextItem;
    const { cachedData: _drop, cachedLocale: _dropLocale, cachedSupplementSignature: _dropSig, ...rest } = nextItem;
    void _drop;
    void _dropLocale;
    void _dropSig;
    return rest;
  });
}

function persistArchives(list: LocalXRayArchive[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(XRAY_ARCHIVES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 若配额已满，先去掉全部 cachedData 并仅保留最新 2 份推演详情快照重试一次
    try {
      let keptPm = 0;
      const stripped = list.map((item) => {
        const { cachedData: _drop, cachedLocale: _dropLocale, ...rest } = item;
        void _drop;
        void _dropLocale;
        if (rest.preMortemSnapshot !== undefined) {
          keptPm++;
          if (keptPm > 2) {
            const { preMortemSnapshot: _dropPm, ...thin } = rest;
            void _dropPm;
            return thin;
          }
        }
        return rest;
      });
      window.localStorage.setItem(XRAY_ARCHIVES_STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // ignore storage quota errors gracefully
    }
  }
  dispatchArchiveUpdate();
}

function trimBundleForHistory(bundle: JourneyBundle | null): JourneyBundle | null {
  if (!bundle) return null;
  if (!bundle.sourceCatalog) return bundle;
  const usedIds = new Set<string>();
  for (const st of bundle.stations) {
    for (const ev of st.evidence) usedIds.add(ev.sourceId);
    if (st.mode === "choice") {
      for (const opt of st.options) usedIds.add(opt.source.sourceId);
      for (const br of st.branches ?? []) {
        for (const sup of br.support) usedIds.add(sup.sourceId);
      }
    } else if (st.observedBehavior) {
      usedIds.add(st.observedBehavior.source.sourceId);
    }
  }
  const compactCatalog: Record<string, SourceCatalogEntry> = {};
  for (const id of usedIds) {
    const entry = bundle.sourceCatalog[id];
    if (entry) compactCatalog[id] = entry;
  }
  return { ...bundle, sourceCatalog: compactCatalog };
}

export function upsertPreMortemProgressArchive(params: {
  sessionId: string;
  stage: "checkup" | "journey";
  decision: string;
  flagshipId: string | null;
  entryMode?: "example" | "live";
  locale: CheckupLocale;
  pack: CheckupPack | null;
  checkupAnswers?: Array<number | null>;
  firstPart?: CheckupContinuePayload;
  bundle?: JourneyBundle | null;
  journeyProgress?: PreMortemJourneyProgress;
}): string {
  const {
    sessionId,
    stage,
    decision,
    flagshipId,
    entryMode,
    locale,
    pack,
    checkupAnswers,
    firstPart,
    bundle,
    journeyProgress,
  } = params;
  const id = `pm:${sessionId}`;

  if (stage === "checkup" && pack && checkupAnswers) {
    const answeredLabels: string[] = [];
    let answeredCount = 0;
    for (let i = 0; i < pack.questions.length; i++) {
      const a = checkupAnswers[i];
      if (typeof a === "number" && pack.questions[i]?.options[a]) {
        answeredCount++;
        answeredLabels.push(pack.questions[i].options[a].label);
      }
    }
    const total = pack.questions.length;
    const readyForBranch = answeredCount >= total;
    const verdictLabel = readyForBranch
      ? "推演中 · 待选路线"
      : `推演中 · 开场第 ${Math.max(1, answeredCount)}/${total} 问`;
    const verdictLabelEn = readyForBranch
      ? "In progress · Pick path"
      : `In progress · Q${Math.max(1, answeredCount)}/${total}`;

    const snapshot: PreMortemHistorySnapshot = {
      version: 1,
      stage: "checkup",
      locale,
      flagshipId,
      decision,
      ...(entryMode ? { entryMode } : {}),
      completedRuns: [],
      checkupAnswers: [...checkupAnswers],
      bundle: null,
      pack,
    };

    upsertXRayArchive({
      id,
      dataId: flagshipId ?? decision,
      entryType: "pre-mortem",
      title: decision,
      href: `/pre-mortem?history=${encodeURIComponent(id)}`,
      isLiveSearch: false,
      selections: {},
      conditionSummary: answeredLabels.slice(0, 2).join(" · "),
      fitCount: answeredCount,
      conflictCount: 0,
      hasCustomConditions: true,
      verdictLabel,
      verdictLabelEn,
      verdictTone: "option_a",
      preMortemSnapshot: snapshot,
      updatedAt: Date.now(),
    });
    return id;
  }

  if (stage === "journey" && bundle && firstPart && journeyProgress) {
    const isDag = bundle.topology === "dag";
    const totalStations = Math.max(1, isDag ? (bundle.expectedDepth || 4) : bundle.stations.length);
    const curStep = Math.min(totalStations, journeyProgress.visits.length + 1);
    const otherBranchLabel = firstPart.branchChoices?.find((b) => b.id !== firstPart.chosenBranch)?.label;
    const conditionParts = [
      firstPart.chosenBranchLabel || "",
      firstPart.selections[0]?.option || "",
      firstPart.selections[1]?.option || "",
    ].filter(Boolean);

    const snapshot: PreMortemHistorySnapshot = {
      version: 1,
      stage: "journey",
      locale,
      flagshipId,
      decision,
      ...(entryMode ? { entryMode } : {}),
      chosenBranchLabel: firstPart.chosenBranchLabel,
      ...(otherBranchLabel ? { otherBranchLabel } : {}),
      completedRuns: [],
      firstPart,
      journeyProgress: {
        visits: [...journeyProgress.visits],
        chips: { ...journeyProgress.chips },
        flags: [...journeyProgress.flags],
        currentStationId: journeyProgress.currentStationId,
        seenStationIds: [...journeyProgress.seenStationIds],
        choiceDrafts: { ...journeyProgress.choiceDrafts },
      },
      bundle: trimBundleForHistory(bundle),
      pack,
    };

    upsertXRayArchive({
      id,
      dataId: flagshipId ?? decision,
      entryType: "pre-mortem",
      title: decision,
      href: `/pre-mortem?history=${encodeURIComponent(id)}`,
      isLiveSearch: false,
      selections: {},
      conditionSummary: conditionParts.slice(0, 2).join(" · "),
      fitCount: journeyProgress.visits.length,
      conflictCount: 0,
      hasCustomConditions: true,
      verdictLabel: `推演中 · 第 ${curStep}/${totalStations} 站`,
      verdictLabelEn: `In progress · Station ${curStep}/${totalStations}`,
      verdictTone: "option_a",
      preMortemSnapshot: snapshot,
      updatedAt: Date.now(),
    });
  }
  return id;
}

export function upsertPreMortemArchive(params: {
  completion: JourneyCompletion;
  bundle: JourneyBundle | null;
  completedRuns: readonly CompletedRunRecord[];
  pack: CheckupPack | null;
  flagshipId: string | null;
  locale: CheckupLocale;
  entryMode?: "example" | "live";
}): string {
  const { completion, bundle, completedRuns, pack, flagshipId, locale, entryMode } = params;
  const id = `pm:${completion.sessionId}`;
  const openCount = completion.coverage.open.length;
  const defusedCount = completion.coverage.defused;
  const counted = completion.coverage.counted;
  const fp = completion.firstPart;

  const conditionParts = [
    fp.chosenBranchLabel || "",
    fp.selections[0]?.option || "",
    fp.selections[1]?.option || "",
  ].filter(Boolean);
  const otherBranchLabel = fp.branchChoices?.find((b) => b.id !== fp.chosenBranch)?.label;

  const verdictLabel =
    counted === 0
      ? "完成本轮推演"
      : openCount === 0
        ? `正面应对 ${counted} 项`
        : `应对 ${defusedCount} · 盲区 ${openCount}`;
  const verdictLabelEn =
    counted === 0
      ? "Rehearsal complete"
      : openCount === 0
        ? `${counted} risks addressed`
        : `${defusedCount} addressed · ${openCount} open`;
  const verdictTone: StanceTone | "fit" | "empty" =
    openCount === 0 ? "fit" : defusedCount > 0 ? "neutral" : "option_b";

  const snapshot: PreMortemHistorySnapshot = {
    version: 1,
    stage: "closing",
    locale,
    flagshipId,
    decision: fp.decision,
    ...(entryMode ? { entryMode } : {}),
    chosenBranchLabel: fp.chosenBranchLabel,
    ...(otherBranchLabel ? { otherBranchLabel } : {}),
    completion,
    completedRuns: [...completedRuns],
    bundle: trimBundleForHistory(bundle),
    pack,
  };

  upsertXRayArchive({
    id,
    dataId: flagshipId ?? fp.decision,
    entryType: "pre-mortem",
    title: fp.decision,
    href: `/pre-mortem?history=${encodeURIComponent(id)}`,
    isLiveSearch: false,
    selections: {},
    conditionSummary: conditionParts.slice(0, 2).join(" · "),
    fitCount: defusedCount,
    conflictCount: openCount,
    hasCustomConditions: true,
    verdictLabel,
    verdictLabelEn,
    verdictTone,
    preMortemSnapshot: snapshot,
    updatedAt: Date.now(),
  });
  return id;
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
          ? {
              cachedData: entry.cachedData,
              ...(entry.cachedSupplementSignature !== undefined
                ? { cachedSupplementSignature: entry.cachedSupplementSignature }
                : {}),
            }
          : prevMatch?.cachedData
            ? {
                cachedData: prevMatch.cachedData,
                ...(prevMatch.cachedSupplementSignature !== undefined
                  ? { cachedSupplementSignature: prevMatch.cachedSupplementSignature }
                  : {}),
              }
            : {}),
      }
    : (() => {
        const { cachedData: _drop, cachedLocale: _dropLocale, cachedSupplementSignature: _dropSig, ...rest } = entry;
        void _drop;
        void _dropLocale;
        void _dropSig;
        return rest;
      })();

  const next = pruneArchives([sanitizedEntry, ...filtered]);
  persistArchives(next);
}

export const XRAY_ARCHIVES_CLEARED_EVENT = "xray-archives-cleared";

export function removeXRayArchive(id: string): void {
  if (typeof window === "undefined") return;
  const records = readXRayArchives();
  const clearedScopes = new Set<string>();
  for (const record of records) {
    if (record.id === id) revokePersonalArchive(record, clearedScopes);
  }
  const next = records.filter((item) => item.id !== id);
  persistArchives(next);
}

export function clearXRayArchives(): void {
  if (typeof window === "undefined") return;
  const clearedScopes = new Set<string>();
  for (const record of readXRayArchives()) revokePersonalArchive(record, clearedScopes);
  try {
    window.localStorage.removeItem(XRAY_ARCHIVES_STORAGE_KEY);
    window.localStorage.removeItem("xray_topic_memories_v1");
    window.localStorage.removeItem("xray_topic_memory_suppressed_v1");
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event(XRAY_ARCHIVES_CLEARED_EVENT));
  } catch {
    // ignore
  }
  dispatchArchiveUpdate();
  try {
    window.dispatchEvent(new Event("xray-local-memory-updated"));
  } catch {
    // ignore
  }
}

function revokePersonalArchive(record: LocalXRayArchive, seen?: Set<string>) {
  if (!record.selectionSchema || record.entryType === "pre-mortem") return;
  const scopeId = personalScopeKey(record.id, record.selectionSchema);
  if (seen) {
    if (seen.has(scopeId)) return;
    seen.add(scopeId);
  }
  void clearPersonalInput(scopeId).catch(() => {});
}
