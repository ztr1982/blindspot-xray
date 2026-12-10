import { personalScopeKey, parsePersonalInput } from "../../lib/personal-context-schema";
import type { PersonalIntent, PersonalStatement } from "../../lib/personal-context-schema";
import { conditionSchemaKey } from "../xray/xray-data-identity";
import {
  buildDefaultSelections,
  getChoiceSelection,
  getRangeSelection,
  getSliderKind,
  isCustomConditionLevel,
} from "../xray/xray-engine";
import { readXRayArchives, type LocalXRayArchive } from "../xray/xray-archive-store";
import { getLocalizedPresetData } from "../xray/xray-flagship-mock";
import type {
  ConditionSelectionMap,
  ForceFieldEvaluation,
  SliderLevel,
  XRayBlindSpot,
  XRaySandboxData,
  XRaySlider,
} from "../xray/xray-types";
import type {
  BranchChoiceId,
  CheckupFamily,
  CheckupImportedXRayMemory,
  CheckupLocale,
  CheckupPack,
  Polarity,
} from "./checkup-schema";
import type { JourneyCompletion } from "./journey-schema";

export const REHEARSAL_CTX_PREFIX = "vp_rehearsal_ctx_v1:";
const REHEARSAL_CTX_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_STORED_CTXS = 8;

export interface RehearsalBlindSpotNote {
  stationId: string;
  timeLabel: string;
  riskLabel: string;
  reason: { zh: string; en: string } | null;
}

export interface RehearsalToXRayContext {
  ctxId: string;
  createdAt: number;
  decision: string;
  flagshipId: string | null;
  family?: CheckupFamily;
  chosenBranch?: BranchChoiceId;
  chosenBranchLabel?: string;
  otherBranchLabel?: string;
  /** Only conditions explicitly recorded in the originating filter profile. */
  filterMemory?: CheckupImportedXRayMemory;
  q1Prompt: string;
  q1Option: string;
  q1Polarity: Polarity | null;
  q2Prompt: string;
  q2Option: string;
  q2Polarity: Polarity | null;
  q3Prompt?: string;
  q3Option?: string;
  q3Polarity?: Polarity | null;
  exposedRisks: { stationId: string; timeLabel: string; riskLabel: string }[];
  openBlindSpots: RehearsalBlindSpotNote[];
  coveredCount: number;
  totalCount: number;
}

export function buildRehearsalContextFromCompletion(
  completion: JourneyCompletion,
  flagshipId: string | null,
  family?: CheckupFamily,
): RehearsalToXRayContext {
  const fp = completion.firstPart;
  const sel0 = fp.selections[0];
  const sel1 = fp.selections[1];
  const sel2 = fp.selections[2];

  const q1Option = sel0?.option ?? "";
  const q1Polarity = sel0?.polarity ?? null;
  const q2Option = sel1?.option ?? "";
  const q2Polarity = sel1?.polarity ?? null;
  const q3Option = sel2?.option;
  const q3Polarity = sel2?.polarity ?? null;

  const otherBranchLabel = fp.branchChoices?.find((b) => b.id !== fp.chosenBranch)?.label;

  return {
    ctxId: `ctx_${completion.sessionId || Date.now()}`,
    createdAt: Date.now(),
    decision: fp.decision,
    flagshipId,
    ...(family ? { family } : {}),
    ...(fp.chosenBranch ? { chosenBranch: fp.chosenBranch } : {}),
    ...(fp.chosenBranchLabel ? { chosenBranchLabel: fp.chosenBranchLabel } : {}),
    ...(otherBranchLabel ? { otherBranchLabel } : {}),
    ...(fp.xrayMemory ? { filterMemory: fp.xrayMemory } : {}),
    q1Prompt: sel0?.prompt ?? "",
    q1Option,
    q1Polarity,
    q2Prompt: sel1?.prompt ?? "",
    q2Option,
    q2Polarity,
    ...(sel2?.prompt ? { q3Prompt: sel2.prompt } : {}),
    ...(q3Option ? { q3Option } : {}),
    ...(q3Polarity ? { q3Polarity } : {}),
    exposedRisks: completion.coverage.risks.map((r) => ({ ...r })),
    openBlindSpots: completion.coverage.open.map((o) => ({
      stationId: o.stationId,
      timeLabel: o.timeLabel,
      riskLabel: o.riskLabel,
      reason: o.reason ? { ...o.reason } : null,
    })),
    coveredCount: completion.coverage.defused,
    totalCount: completion.coverage.counted,
  };
}

function pruneOldContexts(): void {
  if (typeof window === "undefined") return;
  try {
    const entries: { key: string; createdAt: number }[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(REHEARSAL_CTX_PREFIX)) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<RehearsalToXRayContext>;
        const ts = typeof parsed.createdAt === "number" ? parsed.createdAt : 0;
        if (Date.now() - ts > REHEARSAL_CTX_TTL_MS) {
          window.localStorage.removeItem(k);
        } else {
          entries.push({ key: k, createdAt: ts });
        }
      } catch {
        window.localStorage.removeItem(k);
      }
    }
    if (entries.length > MAX_STORED_CTXS) {
      entries.sort((a, b) => b.createdAt - a.createdAt);
      for (let i = MAX_STORED_CTXS; i < entries.length; i++) {
        window.localStorage.removeItem(entries[i].key);
      }
    }
  } catch {
    // ignore storage pruning errors
  }
}

export function saveRehearsalContext(ctx: RehearsalToXRayContext): string {
  if (typeof window === "undefined") return ctx.ctxId;
  const key = REHEARSAL_CTX_PREFIX + ctx.ctxId;
  const serialized = JSON.stringify(ctx);
  try {
    pruneOldContexts();
    window.localStorage.setItem(key, serialized);
  } catch {
    // ignore localStorage failure
  }
  try {
    window.sessionStorage.setItem(key, serialized);
  } catch {
    // ignore sessionStorage failure
  }
  return ctx.ctxId;
}

export function readRehearsalContext(ctxId: string): RehearsalToXRayContext | null {
  const cleanId = ctxId.trim();
  if (!cleanId || typeof window === "undefined") return null;
  const key = REHEARSAL_CTX_PREFIX + cleanId;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  if (!raw) {
    try {
      raw = window.sessionStorage.getItem(key);
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RehearsalToXRayContext>;
    if (!parsed || typeof parsed.decision !== "string" || typeof parsed.createdAt !== "number") {
      return null;
    }
    if (Date.now() - parsed.createdAt > REHEARSAL_CTX_TTL_MS) {
      return null;
    }
    return parsed as RehearsalToXRayContext;
  } catch {
    return null;
  }
}

export function buildXRayLinkedHref(baseHref: string, ctxId: string): string {
  const cleanId = ctxId.trim();
  if (!cleanId) return baseHref;
  const [pathPart, hashPart] = baseHref.split("#");
  const sep = pathPart.includes("?") ? "&" : "?";
  const next = `${pathPart}${sep}from=rehearsal&ctx=${encodeURIComponent(cleanId)}`;
  return hashPart ? `${next}#${hashPart}` : next;
}

export interface RehearsalPrefillResult {
  selections: ConditionSelectionMap;
  mappedSummaries: string[];
}

export function mapRehearsalContextToSandboxSelections(
  ctx: RehearsalToXRayContext,
  sandboxId: string,
  sliders: readonly XRaySlider[],
): RehearsalPrefillResult {
  const next: ConditionSelectionMap = buildDefaultSelections(sliders);
  const mappedSummaries: string[] = [];

  // Polarity, chosen path and willingness cannot establish personal facts.
  // Restore only exact label/value pairs explicitly imported from this sandbox.
  const memory = ctx.filterMemory;
  if (!memory || memory.sandboxId !== sandboxId || !Array.isArray(memory.items)) {
    return { selections: next, mappedSummaries };
  }
  for (const slider of sliders) {
    const item: { label: string; valueLabel: string } | undefined = memory.items.find(item => item.label === slider.label || item.label === slider.shortLabel);
    if (!item) continue;
    if (getSliderKind(slider) === "choice") {
      const labels = item.valueLabel.split(" / ");
      const levels = labels.map(label => slider.levels.indexOf(label));
      if (levels.every(level => level >= 0)) {
        next[slider.id] = levels as SliderLevel[];
        mappedSummaries.push(`${slider.shortLabel || slider.label}：${item.valueLabel}`);
      }
      continue;
    }
    const exact = slider.levels.indexOf(item.valueLabel);
    if (exact < 0) continue;
    next[slider.id] = getSliderKind(slider) === "choice" ? [exact as SliderLevel] : exact as SliderLevel;
    mappedSummaries.push(`${slider.shortLabel || slider.label}：${slider.levels[exact]}`);
  }
  return { selections: next, mappedSummaries };
}

/* ────────────────────────── 建议筛选 → 决策推演 双向记忆导入与联动 ────────────────────────── */

export const XRAY_CTX_PREFIX = "vp_xray_ctx_v1:";
const XRAY_CTX_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_STORED_XRAY_CTXS = 8;

export interface XRayConditionSnapshotItem {
  intent?: PersonalIntent;
  sliderId: string;
  label: string;
  valueLabel: string;
  customText?: string;
}

export interface XRayToRehearsalContext {
  scopeId?: string;
  contextSnapshotId?: string;
  contextRevision?: number;
  verifiedOptionIds?: Array<string | null>;
  statements?: readonly PersonalStatement[];
  clearSlots?: readonly string[];
  originalQuestion?: string;
  xctxId: string;
  createdAt: number;
  decision: string;
  sandboxId: string;
  isLiveSearch: boolean;
  conditionSummary: string;
  items: readonly XRayConditionSnapshotItem[];
  fitCount: number;
  conflictCount: number;
  verdictLabel?: string;
  topStanceLabel?: string;
  blindSpotTitles: readonly string[];
  q1Polarity: Polarity | null;
  q2Polarity: Polarity | null;
}

export function collectXRayConditionItems(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  origins: Readonly<Record<string, PersonalIntent>> = {},
): XRayConditionSnapshotItem[] {
  const out: XRayConditionSnapshotItem[] = [];
  for (let i = 0; i < sliders.length; i++) {
    const s = sliders[i];
    const kind = getSliderKind(s);
    const label = (s.shortLabel || s.label).trim();
    const raw = selections[s.id];
    if (isCustomConditionLevel(raw)) {
      const valText = (raw.label || raw.userInput || "").trim();
      if (valText) {
        out.push({
          sliderId: s.id,
          intent: origins[s.id] ?? "unknown",
          label,
          valueLabel: valText,
          ...(raw.userInput ? { customText: raw.userInput } : {}),
        });
      }
      continue;
    }
    if (kind === "choice") {
      const picks = getChoiceSelection(s, selections);
      if (Array.isArray(picks) && picks.length > 0) {
        out.push({
          sliderId: s.id,
          intent: origins[s.id] ?? "unknown",
          label,
          valueLabel: picks.map((lvl: SliderLevel) => s.levels[lvl] ?? "").filter(Boolean).join(" / "),
        });
      }
      continue;
    }
    const sel = getRangeSelection(s, selections);
    if (sel !== null && !isCustomConditionLevel(sel)) {
      const val = s.levels[sel];
      if (val) {
        out.push({ sliderId: s.id, label, valueLabel: val, intent: origins[s.id] ?? "unknown" });
      }
    }
  }
  return out;
}

/** Kept for compatibility. A condition position is not evidence for a checkup answer. */
export function inferCheckupPolaritiesFromSliders(
  _sliders: readonly XRaySlider[], _selections: ConditionSelectionMap, _sandboxId?: string,
): { q1Polarity: Polarity | null; q2Polarity: Polarity | null } {
  return { q1Polarity: null, q2Polarity: null };
}

export function buildXRayToRehearsalContext(params: {
  data: XRaySandboxData;
  evaluation: ForceFieldEvaluation;
  selections: ConditionSelectionMap;
  isLiveSearch?: boolean;
  verdictLabel?: string;
  topStanceLabel?: string;
  blindSpots?: readonly XRayBlindSpot[];
  personalOrigins?: Readonly<Record<string, PersonalIntent>>;
  statements?: readonly PersonalStatement[];
  clearSlots?: readonly string[];
  originalQuestion?: string;
}): XRayToRehearsalContext {
  const { data, evaluation, selections, isLiveSearch = false } = params;
  const items = collectXRayConditionItems(data.sliders, selections, params.personalOrigins);
  const { q1Polarity, q2Polarity } = inferCheckupPolaritiesFromSliders(data.sliders, selections, data.id);
  const conditionSummary = items.map((i) => `${i.label}：${i.valueLabel}`).join(" · ");
  const blindSpots = params.blindSpots ?? data.blindSpots ?? [];
  const blindSpotTitles = blindSpots
    .slice(0, 4)
    .map((b) => b.title.replace(/还需要更多说明$/, "").trim())
    .filter(Boolean);

  return {
    scopeId: personalScopeKey(isLiveSearch ? "search:" + (params.originalQuestion || data.title) : data.id, conditionSchemaKey(data.sliders)),
    statements: params.statements ?? [], clearSlots: params.clearSlots ?? [],
    ...(params.originalQuestion ? { originalQuestion: params.originalQuestion } : {}),
    xctxId: `xctx_${data.id.slice(0, 24).replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now().toString(36)}`,
    createdAt: Date.now(),
    decision: data.title,
    sandboxId: data.id,
    isLiveSearch,
    conditionSummary,
    items,
    fitCount: evaluation.fitCount,
    conflictCount: evaluation.conflictCount,
    ...(params.verdictLabel ? { verdictLabel: params.verdictLabel } : {}),
    ...(params.topStanceLabel ? { topStanceLabel: params.topStanceLabel } : {}),
    blindSpotTitles,
    q1Polarity,
    q2Polarity,
  };
}

export function buildXRayContextFromArchive(
  archive: LocalXRayArchive,
  locale: CheckupLocale,
): XRayToRehearsalContext | null {
  if (!archive || archive.entryType === "pre-mortem") return null;
  const sliders =
    archive.cachedData?.sliders ??
    getLocalizedPresetData(archive.dataId, locale === "en" ? "en" : "zh")?.sliders ??
    [];
  const items = sliders.length > 0
    ? collectXRayConditionItems(sliders, archive.selections, archive.personalOrigins)
    : [];
  const { q1Polarity, q2Polarity } =
    sliders.length > 0
      ? inferCheckupPolaritiesFromSliders(sliders, archive.selections, archive.dataId)
      : { q1Polarity: null, q2Polarity: null };
  const summary = items.length > 0
    ? items.map((i) => `${i.label}：${i.valueLabel}`).join(" · ")
    : archive.conditionSummary;
  const fallbackItems: XRayConditionSnapshotItem[] =
    items.length > 0
      ? items
      : summary
          .split(/[·｜|]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 4)
          .map((seg, idx) => {
            const parts = seg.split(/[：:]/);
            return parts.length >= 2
              ? { sliderId: `arch-${idx}`, label: parts[0].trim(), valueLabel: parts.slice(1).join("：").trim() }
              : { sliderId: `arch-${idx}`, label: locale === "en" ? `Filter ${idx + 1}` : `条件 ${idx + 1}`, valueLabel: seg };
          });
  const blindSpots =
    archive.cachedData?.blindSpots ??
    getLocalizedPresetData(archive.dataId, locale === "en" ? "en" : "zh")?.blindSpots ??
    [];

  return {
    scopeId: personalScopeKey(archive.id, archive.selectionSchema || conditionSchemaKey(sliders)),
    statements: Array.isArray(archive.personalStatements) ? archive.personalStatements : [],
    clearSlots: archive.personalClearSlots ?? [],
    originalQuestion: archive.query || archive.title,
    xctxId: `xctx_${archive.dataId.slice(0, 24).replace(/[^a-zA-Z0-9_-]/g, "_")}_${archive.updatedAt.toString(36)}`,
    createdAt: Date.now(),
    decision: archive.title,
    sandboxId: archive.dataId,
    isLiveSearch: archive.isLiveSearch,
    conditionSummary: summary,
    items: fallbackItems,
    fitCount: archive.fitCount,
    conflictCount: archive.conflictCount,
    ...(locale === "en"
      ? (archive.verdictLabelEn || archive.verdictLabel ? { verdictLabel: archive.verdictLabelEn || archive.verdictLabel } : {})
      : (archive.verdictLabel ? { verdictLabel: archive.verdictLabel } : {})),
    ...(archive.topStanceLabel ? { topStanceLabel: archive.topStanceLabel } : {}),
    blindSpotTitles: blindSpots.slice(0, 4).map((b) => b.title.replace(/还需要更多说明$/, "").trim()).filter(Boolean),
    q1Polarity,
    q2Polarity,
  };
}

export function listImportableXRayMemories(
  locale: CheckupLocale,
  maxItems = 4,
): XRayToRehearsalContext[] {
  const archives = readXRayArchives().filter(
    (item) =>
      item.entryType !== "pre-mortem" &&
      Boolean(item.title) &&
      (Boolean(item.hasCustomConditions) || Boolean(item.personalStatements?.length)),
  );
  // 优先展示用户主动微调过条件的筛选记忆，再补足最近查看的筛选条目，按同题去重
  const sorted = [...archives].sort((a, b) => {
    const ca = a.hasCustomConditions ? 1 : 0;
    const cb = b.hasCustomConditions ? 1 : 0;
    if (ca !== cb) return cb - ca;
    return b.updatedAt - a.updatedAt;
  });
  const seenTitles = new Set<string>();
  const out: XRayToRehearsalContext[] = [];
  for (let i = 0; i < sorted.length && out.length < maxItems; i++) {
    const a = sorted[i];
    if (seenTitles.has(a.title)) continue;
    seenTitles.add(a.title);
    const ctx = buildXRayContextFromArchive(a, locale);
    if (ctx && (ctx.items.length > 0 || ctx.statements?.length || ctx.conditionSummary)) {
      out.push(ctx);
    }
  }
  return out;
}

function pruneOldXRayContexts(): void {
  if (typeof window === "undefined") return;
  try {
    const entries: { key: string; createdAt: number }[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(XRAY_CTX_PREFIX)) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<XRayToRehearsalContext>;
        const ts = typeof parsed.createdAt === "number" ? parsed.createdAt : 0;
        if (Date.now() - ts > XRAY_CTX_TTL_MS) {
          window.localStorage.removeItem(k);
        } else {
          entries.push({ key: k, createdAt: ts });
        }
      } catch {
        window.localStorage.removeItem(k);
      }
    }
    if (entries.length > MAX_STORED_XRAY_CTXS) {
      entries.sort((a, b) => b.createdAt - a.createdAt);
      for (let i = MAX_STORED_XRAY_CTXS; i < entries.length; i++) {
        window.localStorage.removeItem(entries[i].key);
      }
    }
  } catch {
    // ignore storage pruning errors
  }
}

export function saveXRayContext(ctx: XRayToRehearsalContext): string {
  if (typeof window === "undefined") return ctx.xctxId;
  const key = XRAY_CTX_PREFIX + ctx.xctxId;
  const serialized = JSON.stringify(ctx);
  try {
    pruneOldXRayContexts();
    window.localStorage.setItem(key, serialized);
  } catch {
    // ignore localStorage failure
  }
  try {
    window.sessionStorage.setItem(key, serialized);
  } catch {
    // ignore sessionStorage failure
  }
  return ctx.xctxId;
}

export function readXRayContext(xctxId: string): XRayToRehearsalContext | null {
  const cleanId = xctxId.trim();
  if (!cleanId || typeof window === "undefined") return null;
  const key = XRAY_CTX_PREFIX + cleanId;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  if (!raw) {
    try {
      raw = window.sessionStorage.getItem(key);
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<XRayToRehearsalContext>;
    if (!parsed || typeof parsed.decision !== "string" || typeof parsed.createdAt !== "number") {
      return null;
    }
    if (Date.now() - parsed.createdAt > XRAY_CTX_TTL_MS) {
      return null;
    }
    if (typeof parsed.sandboxId !== "string" || typeof parsed.conditionSummary !== "string" || !Array.isArray(parsed.blindSpotTitles)) return null;
    const safe = parsePersonalInput({ scopeId: parsed.scopeId || personalScopeKey(parsed.sandboxId, parsed.decision), decision: parsed.decision,
      sandboxId: parsed.sandboxId, items: parsed.items, statements: parsed.statements ?? [], clearSlots: parsed.clearSlots ?? [], originalQuestion: parsed.originalQuestion });
    return { ...parsed, items: safe.items, statements: safe.statements, clearSlots: safe.clearSlots } as XRayToRehearsalContext;
  } catch {
    return null;
  }
}

export function buildPreMortemFromXRayHref(xctxId: string): string {
  const cleanId = xctxId.trim();
  if (!cleanId) return "/pre-mortem";
  return `/pre-mortem?from=xray&xctx=${encodeURIComponent(cleanId)}`;
}

export function mapXRayContextToCheckupAnswers(
  ctx: XRayToRehearsalContext, pack: CheckupPack,
): Array<number | null> {
  return pack.questions.map((question, index) => {
    const id = ctx.verifiedOptionIds?.[index];
    if (!ctx.contextSnapshotId || !id) return null;
    const found = question.options.findIndex(option => option.id === id);
    return found >= 0 ? found : null;
  });
}

export function toCheckupImportedXRayMemory(
  ctx: XRayToRehearsalContext,
): CheckupImportedXRayMemory {
  return {
    sandboxId: ctx.sandboxId,
    ...(ctx.contextSnapshotId ? { contextSnapshotId: ctx.contextSnapshotId } : {}),
    ...(ctx.contextRevision !== undefined ? { contextRevision: ctx.contextRevision } : {}),
    conditionSummary: ctx.conditionSummary,
    items: ctx.items.map((item) => ({ label: item.label, valueLabel: item.valueLabel, ...(item.customText ? { customText: item.customText } : {}), ...(item.intent ? { intent: item.intent } : {}) })),
    fitCount: ctx.fitCount,
    conflictCount: ctx.conflictCount,
    ...(ctx.verdictLabel ? { verdictLabel: ctx.verdictLabel } : {}),
    ...(ctx.blindSpotTitles.length > 0 ? { blindSpotTitles: [...ctx.blindSpotTitles] } : {}),
  };
}

export function formatXRayContextForPrompt(ctx: XRayToRehearsalContext): string {
  const conds = ctx.items
    .slice(0, 4)
    .map((item) => `${item.label}:${item.valueLabel}${item.customText ? " (" + item.customText + ")" : ""}${item.intent === "hypothesis" ? " [what-if]" : item.intent !== "actual" ? " [unconfirmed]" : ""}`)
    .join("; ");
  const stmts = (ctx.statements ?? [])
    .map((s) => s.text.trim())
    .filter(Boolean)
    .join(" | ");
  const verdict = ctx.verdictLabel ? ` | Result:${ctx.verdictLabel}` : ` | Fits:${ctx.fitCount} Conflicts:${ctx.conflictCount}`;
  const spots = ctx.blindSpotTitles.length > 0
    ? ` | Open checks:${ctx.blindSpotTitles.slice(0, 3).join(", ")}`
    : "";
  const baseText = [conds, stmts || (!conds ? ctx.conditionSummary : "")].filter(Boolean).join(" | ");
  return `${baseText}${verdict}${spots}`.slice(0, 1200);
}
