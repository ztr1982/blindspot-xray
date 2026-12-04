import {
  buildDefaultSelections,
  getSliderKind,
} from "../xray/xray-engine";
import type {
  ConditionSelectionMap,
  SliderLevel,
  XRaySlider,
} from "../xray/xray-types";
import type { CheckupFamily, Polarity } from "./checkup-schema";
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
  chosenBranch?: "a" | "b";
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
