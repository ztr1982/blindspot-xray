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

function clampLevel(val: number, slider: XRaySlider): SliderLevel {
  const max = Math.max(0, Math.min(3, slider.levels.length - 1));
  const clamped = Math.max(0, Math.min(max, Math.round(val)));
  return clamped as SliderLevel;
}

function polarityToLevel(p: Polarity | null | undefined, high = 2, mid = 1, low = 0): number {
  if (p === "high") return high;
  if (p === "low") return low;
  return mid;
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

  if (sandboxId === "kaoyan_2026") {
    for (const s of sliders) {
      if (s.id === "axis_0" && getSliderKind(s) === "range") {
        const lvl = clampLevel(polarityToLevel(ctx.q2Polarity, 2, 1, 0), s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_1" && getSliderKind(s) === "range") {
        const baseLvl =
          ctx.chosenBranch === "a" && ctx.q2Polarity === "high"
            ? 2
            : ctx.chosenBranch === "b"
              ? 1
              : polarityToLevel(ctx.q2Polarity, 2, 2, 1);
        const lvl = clampLevel(baseLvl, s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_2" && getSliderKind(s) === "range") {
        const lvl = clampLevel(polarityToLevel(ctx.q1Polarity, 2, 1, 0), s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_3" && getSliderKind(s) === "choice") {
        const choices: SliderLevel[] =
          ctx.q2Polarity === "high"
            ? [0, 1]
            : ctx.q2Polarity === "low"
              ? [2, 3]
              : [0, 3];
        const valid = choices.filter((c) => c < s.levels.length);
        next[s.id] = valid;
        if (valid.length > 0) {
          mappedSummaries.push(`${s.shortLabel || s.label}：${valid.map((v) => s.levels[v]).join("/")}`);
        }
      }
    }
    return { selections: next, mappedSummaries };
  }

  if (sandboxId === "city_tier_2026") {
    for (const s of sliders) {
      if (s.id === "axis_0" && getSliderKind(s) === "range") {
        const lvl = clampLevel(polarityToLevel(ctx.q1Polarity, 2, 1, 0), s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_1" && getSliderKind(s) === "range") {
        const lvl = clampLevel(polarityToLevel(ctx.q2Polarity, 3, 2, 0), s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_2" && getSliderKind(s) === "range") {
        const base =
          ctx.chosenBranch === "a"
            ? polarityToLevel(ctx.q2Polarity, 3, 2, 1)
            : ctx.chosenBranch === "b"
              ? 0
              : 1;
        const lvl = clampLevel(base, s);
        next[s.id] = lvl;
        mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      } else if (s.id === "axis_3" && getSliderKind(s) === "choice") {
        const choices: SliderLevel[] =
          ctx.chosenBranch === "a"
            ? ctx.q2Polarity === "high"
              ? [0]
              : [1]
            : ctx.q1Polarity === "low"
              ? [3]
              : [2, 3];
        const valid = choices.filter((c) => c < s.levels.length);
        next[s.id] = valid;
        if (valid.length > 0) {
          mappedSummaries.push(`${s.shortLabel || s.label}：${valid.map((v) => s.levels[v]).join("/")}`);
        }
      }
    }
    return { selections: next, mappedSummaries };
  }

  // 实时知乎检索题或其它沙盘通用语义映射
  let mappedRangeCount = 0;
  for (let i = 0; i < sliders.length; i++) {
    const s = sliders[i];
    if (getSliderKind(s) !== "range") continue;
    const label = `${s.label} ${s.shortLabel || ""}`;
    if (/钱|经济|存款|预算|积蓄|家庭|托底|月供|成本|薪|房|首付|负债|资金|现金|收入|开支|cash|budget|salary|saving/i.test(label)) {
      const lvl = clampLevel(polarityToLevel(ctx.q1Polarity, 2, 1, 0), s);
      next[s.id] = lvl;
      mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      mappedRangeCount += 1;
    } else if (/目标|决心|依赖|热爱|必要|意愿|消耗|抗压|学历|门槛|压力|稳定|风险|年龄|行业|城市|成长|晋升|加班|机会|退路|时间|周期|intent|goal|risk|career/i.test(label)) {
      const lvl = clampLevel(polarityToLevel(ctx.q2Polarity, 2, 1, 0), s);
      next[s.id] = lvl;
      mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
      mappedRangeCount += 1;
    }
  }
  if (mappedRangeCount === 0) {
    const rangeSliders = sliders.filter((s) => getSliderKind(s) === "range");
    rangeSliders.slice(0, 2).forEach((s, idx) => {
      const pol = idx === 0 ? ctx.q1Polarity : ctx.q2Polarity;
      const lvl = clampLevel(polarityToLevel(pol, 2, 1, 0), s);
      next[s.id] = lvl;
      mappedSummaries.push(`${s.shortLabel || s.label}：${s.levels[lvl]}`);
    });
  }
  return { selections: next, mappedSummaries };
}

/* ────────────────────────── 建议筛选 → 决策推演 双向记忆导入与联动 ────────────────────────── */

export const XRAY_CTX_PREFIX = "vp_xray_ctx_v1:";
const XRAY_CTX_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_STORED_XRAY_CTXS = 8;

export interface XRayConditionSnapshotItem {
  sliderId: string;
  label: string;
  valueLabel: string;
  customText?: string;
}

export interface XRayToRehearsalContext {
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

function levelToPolarity(level: number, maxIdx: number, invert = false): Polarity {
  const ratio = maxIdx > 0 ? level / maxIdx : 0.5;
  const eff = invert ? 1 - ratio : ratio;
  if (eff >= 0.66) return "high";
  if (eff <= 0.34) return "low";
  return "mid";
}

function isResourceSliderLabel(label: string): boolean {
  return /钱|经济|存款|预算|积蓄|储蓄|月余|薪|房|首付|负债|资金|现金|成本|开销|费用|投入|时间|工时|精力|作息|cash|budget|salary|saving|cost|time/i.test(label);
}

function isIntentSliderLabel(label: string): boolean {
  return /目标|明确|意愿|依赖|热度|热爱|必要|决心|门槛|能力|专业|方向|背景|规划|状态|基础|实力|stage|goal|intent|ready|skill|path|domain/i.test(label);
}

function isPressureInvertedLabel(label: string): boolean {
  return /压力|负债|月供|负担|紧绷|透支|焦虑|风险|耗时|难度|pressure|debt|burden|risk|strain/i.test(label);
}

export function collectXRayConditionItems(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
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
        out.push({ sliderId: s.id, label, valueLabel: val });
      }
    }
  }
  if (out.length === 0) {
    for (let i = 0; i < sliders.length; i++) {
      const s = sliders[i];
      if (getSliderKind(s) !== "range") continue;
      const val = s.levels[s.defaultLevel];
      if (val) {
        out.push({ sliderId: s.id, label: (s.shortLabel || s.label).trim(), valueLabel: val });
      }
    }
  }
  return out;
}

export function inferCheckupPolaritiesFromSliders(
  sliders: readonly XRaySlider[],
  selections: ConditionSelectionMap,
  sandboxId?: string,
): { q1Polarity: Polarity | null; q2Polarity: Polarity | null } {
  const resolvePolarityFor = (slider: XRaySlider): Polarity => {
    const invert = isPressureInvertedLabel(`${slider.label} ${slider.shortLabel || ""}`);
    const maxIdx = Math.max(1, slider.levels.length - 1);
    const raw = selections[slider.id];
    if (isCustomConditionLevel(raw)) {
      if (raw.matchedLevels.length > 0) {
        const avg = raw.matchedLevels.reduce<number>((sum, v) => sum + v, 0) / raw.matchedLevels.length;
        return levelToPolarity(avg, maxIdx, invert);
      }
      const txt = `${raw.label || ""} ${raw.userInput || ""}`;
      if (/充裕|充足|够|稳|低风险|宽|solid|ample|strong|clear/i.test(txt)) return "high";
      if (/紧|缺|不够|弱|零|穷|薄|thin|tight|lack|zero/i.test(txt)) return "low";
      return "mid";
    }
    if (getSliderKind(slider) === "choice") {
      const picks = getChoiceSelection(slider, selections);
      if (!Array.isArray(picks) || picks.length === 0) return "mid";
      const avg = picks.reduce<number>((sum, v) => sum + v, 0) / picks.length;
      return levelToPolarity(avg, maxIdx, false);
    }
    const sel = getRangeSelection(slider, selections);
    const lvl = sel !== null && !isCustomConditionLevel(sel) ? sel : slider.defaultLevel;
    return levelToPolarity(lvl, maxIdx, invert);
  };

  if (sandboxId === "kaoyan_2026") {
    const budgetSlider = sliders.find((s) => s.id === "axis_2");
    const goalSlider = sliders.find((s) => s.id === "axis_0");
    return {
      q1Polarity: budgetSlider ? resolvePolarityFor(budgetSlider) : null,
      q2Polarity: goalSlider ? resolvePolarityFor(goalSlider) : null,
    };
  }
  if (sandboxId === "city_tier_2026") {
    const cashSlider = sliders.find((s) => s.id === "axis_1");
    const craftSlider = sliders.find((s) => s.id === "axis_0");
    return {
      q1Polarity: cashSlider ? resolvePolarityFor(cashSlider) : null,
      q2Polarity: craftSlider ? resolvePolarityFor(craftSlider) : null,
    };
  }

  let q1Polarity: Polarity | null = null;
  let q2Polarity: Polarity | null = null;
  for (let i = 0; i < sliders.length; i++) {
    const s = sliders[i];
    const lbl = `${s.label} ${s.shortLabel || ""}`;
    if (!q1Polarity && isResourceSliderLabel(lbl)) {
      q1Polarity = resolvePolarityFor(s);
    } else if (!q2Polarity && isIntentSliderLabel(lbl)) {
      q2Polarity = resolvePolarityFor(s);
    }
  }
  if (!q1Polarity && sliders[0]) q1Polarity = resolvePolarityFor(sliders[0]);
  if (!q2Polarity && sliders[1]) q2Polarity = resolvePolarityFor(sliders[1]);
  if (!q2Polarity && sliders[0]) q2Polarity = q1Polarity;
  return { q1Polarity, q2Polarity };
}

export function buildXRayToRehearsalContext(params: {
  data: XRaySandboxData;
  evaluation: ForceFieldEvaluation;
  selections: ConditionSelectionMap;
  isLiveSearch?: boolean;
  verdictLabel?: string;
  topStanceLabel?: string;
  blindSpots?: readonly XRayBlindSpot[];
}): XRayToRehearsalContext {
  const { data, evaluation, selections, isLiveSearch = false } = params;
  const items = collectXRayConditionItems(data.sliders, selections);
  const { q1Polarity, q2Polarity } = inferCheckupPolaritiesFromSliders(data.sliders, selections, data.id);
  const conditionSummary = items.map((i) => `${i.label}：${i.valueLabel}`).join(" · ");
  const blindSpots = params.blindSpots ?? data.blindSpots ?? [];
  const blindSpotTitles = blindSpots
    .slice(0, 4)
    .map((b) => b.title.replace(/还需要更多说明$/, "").trim())
    .filter(Boolean);

  return {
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
    ? collectXRayConditionItems(sliders, archive.selections)
    : [];
  const { q1Polarity, q2Polarity } =
    sliders.length > 0
      ? inferCheckupPolaritiesFromSliders(sliders, archive.selections, archive.dataId)
      : { q1Polarity: "mid" as Polarity, q2Polarity: "mid" as Polarity };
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
      (item.hasCustomConditions || Object.keys(item.selections || {}).length > 0 || Boolean(item.conditionSummary)),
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
    if (ctx && (ctx.items.length > 0 || ctx.conditionSummary)) {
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
    return parsed as XRayToRehearsalContext;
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
  ctx: XRayToRehearsalContext,
  pack: CheckupPack,
): number[] {
  const findIdx = (qi: number, target: Polarity | null): number => {
    const q = pack.questions[qi];
    if (!q || q.options.length === 0) return 0;
    if (!target) return Math.min(1, q.options.length - 1);
    const exact = q.options.findIndex((o) => o.polarity === target);
    if (exact >= 0) return exact;
    const midIdx = q.options.findIndex((o) => o.polarity === "mid");
    return midIdx >= 0 ? midIdx : 0;
  };
  return pack.questions.map((_, qi) => {
    if (qi === 0) return findIdx(0, ctx.q1Polarity);
    if (qi === 1) return findIdx(1, ctx.q2Polarity);
    return 0;
  });
}

export function toCheckupImportedXRayMemory(
  ctx: XRayToRehearsalContext,
): CheckupImportedXRayMemory {
  return {
    sandboxId: ctx.sandboxId,
    conditionSummary: ctx.conditionSummary,
    items: ctx.items.map((item) => ({ label: item.label, valueLabel: item.valueLabel })),
    fitCount: ctx.fitCount,
    conflictCount: ctx.conflictCount,
    ...(ctx.verdictLabel ? { verdictLabel: ctx.verdictLabel } : {}),
    ...(ctx.blindSpotTitles.length > 0 ? { blindSpotTitles: [...ctx.blindSpotTitles] } : {}),
  };
}

export function formatXRayContextForPrompt(ctx: XRayToRehearsalContext): string {
  const conds = ctx.items
    .slice(0, 4)
    .map((item) => `${item.label}:${item.valueLabel}`)
    .join("; ");
  const verdict = ctx.verdictLabel ? ` | Result:${ctx.verdictLabel}` : ` | Fits:${ctx.fitCount} Conflicts:${ctx.conflictCount}`;
  const spots = ctx.blindSpotTitles.length > 0
    ? ` | Open checks:${ctx.blindSpotTitles.slice(0, 3).join(", ")}`
    : "";
  return `${conds || ctx.conditionSummary}${verdict}${spots}`.slice(0, 380);
}
