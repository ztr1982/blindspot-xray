/**
 * 决策推演 · 第二部分：纯函数与 reducer（§16.2 / §18.2 / §6.3）
 *
 * 不请求、不写存储、不运行计时器、不碰 DOM。所有输入从 unknown 解析；
 * 非法 / 迟到事件原样返回，不做任何副作用。
 */

import type {
  BehaviorOption,
  ChipDelta,
  ChipLevel,
  ClosingModel,
  CompletedRunRecord,
  InsufficientReason,
  JourneyBundle,
  JourneyCompletion,
  JourneyCoverage,
  JourneyEntryRule,
  JourneyEvent,
  JourneyPhase,
  JourneyState,
  JourneyStation,
  NodeReplaySnapshot,
  OptionRequirement,
  OutcomeCondition,
  OutcomeSlice,
  PairOrTriple,
  Parsed,
  ResolvedSource,
  SourceCatalog,
  SourceRef,
  StationContextVariant,
  StationCoverage,
  StationSelection,
  StationVisit,
  SupportedBranch,
  TrajectoryChips,
  ValidationIssue,
  ValidationReport,
} from "./journey-schema";
import {
  displaySelectionLabel,
  JOURNEY_CONSTANTS,
  OK,
  report,
  resolveSourceRef,
} from "./journey-schema";
import type {
  JourneyBehaviorDef,
  JourneyEvidenceDef,
  JourneyFlagshipDef,
  JourneyStationDef,
} from "./journey-content";
import { FLAGSHIP_JOURNEY_DEFINITIONS, JOURNEY_SHELL } from "./journey-content";
import { coverageNoteOf } from "./journey-coverage";
import type { CheckupContinuePayload, CheckupLocale } from "./checkup-schema";

const CHIP_RANK: Readonly<Record<ChipLevel, number>> = {
  depleted: 0,
  tight: 1,
  wide: 2,
};
const RANK_TO_CHIP: readonly ChipLevel[] = ["depleted", "tight", "wide"];

export function defaultTrajectoryChips(): TrajectoryChips {
  return { runway: "tight", window: "wide", stamina: "wide" };
}

export function applyChipDelta(
  chips: TrajectoryChips,
  flags: readonly string[],
  delta?: ChipDelta,
): { chips: TrajectoryChips; flags: readonly string[] } {
  const clamp = (lv: ChipLevel, step: number | undefined): ChipLevel => {
    if (!step) return lv;
    const nextRank = Math.max(0, Math.min(2, CHIP_RANK[lv] + step));
    return RANK_TO_CHIP[nextRank];
  };
  const removed = delta?.removeFlags?.length ? new Set(delta.removeFlags) : null;
  const baseFlags = removed ? flags.filter((f) => !removed.has(f)) : [...flags];
  const nextFlags = delta?.addFlags?.length
    ? Array.from(new Set([...baseFlags, ...delta.addFlags]))
    : baseFlags;
  return {
    chips: {
      runway: clamp(chips.runway, delta?.runway),
      window: clamp(chips.window, delta?.window),
      stamina: clamp(chips.stamina, delta?.stamina),
    },
    flags: nextFlags,
  };
}

export function matchesRequirement(
  req: OptionRequirement,
  chips: TrajectoryChips,
  flags: ReadonlySet<string>,
): boolean {
  if (req.minRunway && CHIP_RANK[chips.runway] < CHIP_RANK[req.minRunway]) return false;
  if (req.minWindow && CHIP_RANK[chips.window] < CHIP_RANK[req.minWindow]) return false;
  if (req.minStamina && CHIP_RANK[chips.stamina] < CHIP_RANK[req.minStamina]) return false;
  if (req.requiredFlags) {
    for (const f of req.requiredFlags) if (!flags.has(f)) return false;
  }
  return true;
}

export interface OptionLockResult {
  locked: boolean;
  warned: boolean;
  mode: "hard" | "warning" | "none";
  reason: string | null;
}

export function evaluateOptionLock(
  option: BehaviorOption,
  chips: TrajectoryChips,
  flags: readonly string[] | ReadonlySet<string>,
  locale: CheckupLocale,
): OptionLockResult {
  if (!option.requirement) return { locked: false, warned: false, mode: "none", reason: null };
  const flagSet = flags instanceof Set ? flags : new Set(flags);
  if (matchesRequirement(option.requirement, chips, flagSet)) {
    return { locked: false, warned: false, mode: "none", reason: null };
  }
  const reqMode: "hard" | "warning" = option.requirement.mode === "warning" ? "warning" : "hard";
  const reason = locale === "en"
    ? (option.requirement.lockReasonEn || option.requirement.lockReasonZh)
    : option.requirement.lockReasonZh;
  return {
    locked: reqMode === "hard",
    warned: reqMode === "warning",
    mode: reqMode,
    reason,
  };
}

export interface InitialJourneyContext {
  entryStationIndex: number;
  chips: TrajectoryChips;
  flags: readonly string[];
}

/** 由第一部分问答极性与选项，推导第二部分起点站、三枚定性筹码与初始伏笔标记。 */
export function deriveInitialJourneyContext(
  bundle: JourneyBundle,
  firstPart?: CheckupContinuePayload | null,
): InitialJourneyContext {
  const q1Pol = firstPart?.selections?.[0]?.polarity ?? null;
  const q2Pol = firstPart?.selections?.[1]?.polarity ?? null;
  const branch = firstPart?.chosenBranch ?? null;
  const baseFlags: string[] = [];
  if (branch) baseFlags.push(`chosen_branch_${branch}`);
  if (q1Pol) baseFlags.push(`checkup_q1_${q1Pol}`);
  if (q2Pol) baseFlags.push(`checkup_q2_${q2Pol}`);
  if (firstPart?.selections?.[0]?.option) baseFlags.push("has_checkup_q1");
  if (firstPart?.selections?.[1]?.option) baseFlags.push("has_checkup_q2");

  // Only authored flagship questions define how polarity maps to specific resources.
  // Live Q1 may ask about information, research or personal wishes, not financial reserves.
  const authoredResources = bundle.origin === "flagship";
  let chips: TrajectoryChips = authoredResources ? {
    runway: q1Pol === "low" ? "depleted" : q1Pol === "mid" ? "tight" : "wide",
    window: q2Pol === "low" ? "tight" : "wide",
    stamina: q1Pol === "low" && q2Pol === "low" ? "tight" : "wide",
  } : defaultTrajectoryChips();
  let entryId = bundle.entryStationId || bundle.stations[0]?.id || "";

  if (bundle.entryRules && bundle.entryRules.length > 0) {
    for (const rule of bundle.entryRules) {
      const branchOk = !rule.branches || (branch !== null && rule.branches.includes(branch));
      const q1Ok = !rule.q1Polarities || (q1Pol !== null && rule.q1Polarities.includes(q1Pol));
      const q2Ok = !rule.q2Polarities || (q2Pol !== null && rule.q2Polarities.includes(q2Pol));
      if (branchOk && q1Ok && q2Ok) {
        entryId = rule.entryStationId;
        chips = authoredResources ? {
          ...rule.initialChips,
          stamina: q2Pol === "low" && rule.initialChips.stamina === "wide" ? "tight" : rule.initialChips.stamina,
        } : defaultTrajectoryChips();
        for (const f of rule.initialFlags) if (!baseFlags.includes(f)) baseFlags.push(f);
        break;
      }
    }
  }
  const idx = bundle.stations.findIndex((s) => s.id === entryId);
  return {
    entryStationIndex: idx >= 0 ? idx : 0,
    chips,
    flags: baseFlags,
  };
}

function issue(code: string, path: string, message: string, stationId?: string): ValidationIssue {
  return stationId ? { code, path, message, stationId } : { code, path, message };
}

function refOf(def: JourneyEvidenceDef | JourneyBehaviorDef): SourceRef {
  if (def.kind === "comment-summary" && "commentIndex" in def && typeof def.commentIndex === "number") {
    return { kind: "comment-summary", sourceId: def.sourceId, commentIndex: def.commentIndex, quote: def.quote };
  }
  return { kind: "answer-summary", sourceId: def.sourceId, quote: def.quote };
}

function pick(zh: string, en: string, locale: CheckupLocale): string {
  return locale === "en" ? (en || zh) : zh;
}

/* ────────────────────────── §6.3 逐字错峰与阅读时长 ────────────────────────── */

export interface StaggerPlan {
  n: number;
  stagger: number;
  actualMs: number;
}

/**
 * 由总时长反推 stagger，不写死 15ms、不保留 4ms 下限。
 * exitBudget 260ms / glyphDuration 120ms；空串、单字、中英按同一公式。
 */
export function staggerFor(text: string): StaggerPlan {
  const n = Array.from(text || "").length;
  const { EXIT_BUDGET_MS: exitBudget, GLYPH_DURATION_MS: glyph } = JOURNEY_CONSTANTS;
  const stagger = n <= 1 ? 0 : Math.min(16, Math.max(0, (exitBudget - glyph) / (n - 1)));
  const actualMs = n === 0 ? 0 : (n - 1) * stagger + glyph;
  return { n, stagger, actualMs };
}

export function stationTransitionMs(): number {
  return JOURNEY_CONSTANTS.EXIT_BUDGET_MS + JOURNEY_CONSTANTS.STATION_ENTER_MS;
}

/** 中文按 12 字/秒、英文按 3 词/秒，均至少 2000ms；属于阅读节拍，不计入 420ms 视觉转场。 */
export function readingHoldMs(text: string, locale: CheckupLocale): number {
  const base = 2000;
  if (locale === "en") {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(base, Math.ceil((words / 3) * 1000));
  }
  return Math.max(base, Math.ceil((Array.from(text || "").length / 12) * 1000));
}

export function clockProgress(index: number, total: number): number {
  return total <= 1 ? 0 : index / (total - 1);
}

/* ────────────────────────── 人工内容物化 ────────────────────────── */

export interface JourneyIdentityInput {
  sessionId: string;
  journeyId?: string;
}

export interface EffectiveStationCopy {
  opening: string | null;
  optimism: string;
  situation: string;
  riskLabel: string;
}

/** 按第一部分问答极性与前序标签动态合成当前站的有效台词，避免动机"失忆"。 */
export function resolveStationCopy(
  station: JourneyStation,
  flags?: readonly string[],
): EffectiveStationCopy {
  let opening = station.opening;
  let optimism = station.optimism;
  let situation = station.situation;
  let riskLabel = station.risk.label;
  if (station.situationVariants && station.situationVariants.length > 0 && flags && flags.length > 0) {
    const flagSet = new Set(flags);
    for (const variant of station.situationVariants) {
      const allMatch = !variant.whenFlags || variant.whenFlags.every((f) => flagSet.has(f));
      const anyMatch = !variant.whenAnyFlag || variant.whenAnyFlag.some((f) => flagSet.has(f));
      if (allMatch && anyMatch) {
        if (variant.opening !== undefined) opening = variant.opening;
        if (variant.optimism) optimism = variant.optimism;
        if (variant.situation) situation = variant.situation;
        if (variant.riskLabel) riskLabel = variant.riskLabel;
      }
    }
  }
  return { opening, optimism, situation, riskLabel };
}

/** 条件式开场 + A 复述 + 来自第一部分的三问伏笔回响；自由输入进入预设站时不硬念冲突假设。 */
export function openingFor(
  station: JourneyStation,
  previousVisit: StationVisit | null,
  locale: CheckupLocale,
  flags?: readonly string[],
): string | null {
  const shell = JOURNEY_SHELL[locale];
  const effective = resolveStationCopy(station, flags);
  const conditional = effective.opening ? effective.opening.trim() : "";

  if (previousVisit && previousVisit.kind === "choice" && previousVisit.selection.isCustom) {
    const aPart = shell.aClause(previousVisit.selection.optionLabel);
    if (station.id.startsWith("live-s") && conditional) {
      return `${aPart}${conditional}`;
    }
    const bridge = locale === "en"
      ? " Carrying your own plan forward, this next reality still crosses your path:"
      : "沿着你自己的步子往后推半步，眼前这一道关口仍会迎面碰上：";
    return `${aPart}${bridge}`;
  }

  let hintText = "";
  if (station.checkupHints && station.checkupHints.length > 0 && flags && flags.length > 0) {
    const flagSet = new Set(flags);
    for (const h of station.checkupHints) {
      const allMatch = !h.whenFlags || h.whenFlags.every((f) => flagSet.has(f));
      const anyMatch = !h.whenAnyFlag || h.whenAnyFlag.some((f) => flagSet.has(f));
      if (allMatch && anyMatch) {
        hintText = h.text.trim();
        break;
      }
    }
  }
  const parts: string[] = [];
  if (previousVisit && previousVisit.kind === "choice") {
    parts.push(shell.aClause(previousVisit.selection.optionLabel));
  }
  if (hintText) parts.push(hintText);
  if (conditional) parts.push(conditional);
  return parts.length > 0 ? parts.join("") : null;
}

function materializeStation(
  def: JourneyStationDef,
  locale: CheckupLocale,
  catalog: SourceCatalog,
  errors: ValidationIssue[],
  degradations: { code: string; stationId: string | null }[],
): JourneyStation | null {
  const path = `station:${def.id}`;
  // 展示证言：指定引用失败 = 隐藏该条，绝不换另一条顶上。
  const evidence: ResolvedSource[] = [];
  for (const e of def.evidence) {
    const resolved = resolveSourceRef(refOf(e), catalog);
    if (resolved) evidence.push(resolved);
    else {
      degradations.push({ code: "evidence-hidden", stationId: def.id });
    }
  }

  // 行为选项：来源失败是内容错误，旗舰不得静默变二选一 / 只读。
  const options: BehaviorOption[] = [];
  for (const o of def.options) {
    const resolved = resolveSourceRef(refOf(o), catalog);
    if (!resolved) {
      errors.push(issue("OPTION_SOURCE_FAILED", `${path}.${o.id}`, `行为选项 ${o.id} 的支持片段不可核验`));
      continue;
    }
    const note = coverageNoteOf(o.id);
    const optAny = o as JourneyBehaviorDef & {
      chipDelta?: ChipDelta;
      requirement?: OptionRequirement;
      nextStationId?: string | null;
      conditionalNext?: JourneyBehaviorDef["conditionalNext"];
    };
    options.push({
      id: o.id,
      label: pick(o.labelZh, o.labelEn, locale),
      source: resolved,
      // 覆盖判定只透传，不做推断：缺标 = undefined，结论页记为「未评估」。
      ...(note
        ? {
            defuses: note.defuses,
            reason: { zh: note.reasonZh, en: note.reasonEn },
            payoff: { zh: note.payoffZh, en: note.payoffEn },
          }
        : {}),
      ...(optAny.chipDelta ? { chipDelta: optAny.chipDelta } : {}),
      ...(optAny.requirement ? { requirement: optAny.requirement } : {}),
      ...(optAny.nextStationId !== undefined ? { nextStationId: optAny.nextStationId } : {}),
      ...(optAny.conditionalNext ? { conditionalNext: optAny.conditionalNext } : {}),
    });
  }
  if (options.length !== 3) return null;
  const uniqueIds = new Set(options.map((o) => o.id));
  const uniqueLabels = new Set(options.map((o) => o.label));
  if (uniqueIds.size !== 3 || uniqueLabels.size !== 3) {
    errors.push(issue("DUPLICATE_OPTION", path, "行为选项 ID 或标签重复"));
    return null;
  }

  let branches: readonly [SupportedBranch, SupportedBranch, SupportedBranch] | null = null;
  if (def.branches) {
    const parsed: SupportedBranch[] = [];
    let branchOk = true;
    for (const b of def.branches) {
      const support: ResolvedSource[] = [];
      for (const s of b.support) {
        const resolved = resolveSourceRef(refOf(s), catalog);
        if (resolved) support.push(resolved);
        else { branchOk = false; degradations.push({ code: "branch-support-hidden", stationId: def.id }); }
      }
      if (support.length === 0) branchOk = false;
      parsed.push({
        id: b.id,
        optionId: b.optionId,
        text: pick(b.textZh, b.textEn, locale),
        support,
      });
    }
    const covered = new Set(parsed.map((b) => b.optionId));
    const expected = new Set(options.map((o) => o.id));
    if (parsed.length !== 3 || covered.size !== 3 || [...expected].some((id) => !covered.has(id))) branchOk = false;
    if (branchOk) {
      branches = parsed as [SupportedBranch, SupportedBranch, SupportedBranch];
    } else {
      // 缺一支 = 整套退回 A 只复述，不能只让某个选项没有后续。
      degradations.push({ code: "branch-reverted-to-A", stationId: def.id });
    }
  }

  const sAny = def as JourneyStationDef & {
    layer?: number;
    branchTagZh?: string;
    branchTagEn?: string;
    checkupHints?: readonly { whenFlags?: readonly string[]; whenAnyFlag?: readonly string[]; textZh: string; textEn: string }[];
    situationVariants?: readonly {
      whenFlags?: readonly string[];
      whenAnyFlag?: readonly string[];
      openingZh?: string | null;
      openingEn?: string | null;
      optimismZh?: string;
      optimismEn?: string;
      situationZh?: string;
      situationEn?: string;
      riskZh?: string;
      riskEn?: string;
    }[];
    allowCustomInput?: boolean;
  };
  const situationVariants: StationContextVariant[] | undefined = sAny.situationVariants
    ? sAny.situationVariants.map((v) => ({
        ...(v.whenFlags ? { whenFlags: v.whenFlags } : {}),
        ...(v.whenAnyFlag ? { whenAnyFlag: v.whenAnyFlag } : {}),
        ...(v.openingZh !== undefined || v.openingEn !== undefined
          ? { opening: locale === "en" ? (v.openingEn ?? v.openingZh ?? null) : (v.openingZh ?? null) }
          : {}),
        ...(v.optimismZh || v.optimismEn ? { optimism: pick(v.optimismZh || "", v.optimismEn || "", locale) } : {}),
        ...(v.situationZh || v.situationEn ? { situation: pick(v.situationZh || "", v.situationEn || "", locale) } : {}),
        ...(v.riskZh || v.riskEn ? { riskLabel: pick(v.riskZh || "", v.riskEn || "", locale) } : {}),
      }))
    : undefined;
  return {
    id: def.id,
    timeLabel: pick(def.timeZh, def.timeEn, locale),
    ...(typeof sAny.layer === "number" ? { layer: sAny.layer } : {}),
    ...(sAny.branchTagZh ? { branchTag: pick(sAny.branchTagZh, sAny.branchTagEn || sAny.branchTagZh, locale) } : {}),
    ...(sAny.checkupHints
      ? {
          checkupHints: sAny.checkupHints.map((h) => ({
            ...(h.whenFlags ? { whenFlags: h.whenFlags } : {}),
            ...(h.whenAnyFlag ? { whenAnyFlag: h.whenAnyFlag } : {}),
            text: pick(h.textZh, h.textEn, locale),
          })),
        }
      : {}),
    ...(situationVariants && situationVariants.length > 0 ? { situationVariants } : {}),
    ...(typeof sAny.allowCustomInput === "boolean" ? { allowCustomInput: sAny.allowCustomInput } : {}),
    opening: locale === "en" ? def.openingEn : def.openingZh,
    optimism: pick(def.optimismZh, def.optimismEn, locale),
    situation: pick(def.situationZh, def.situationEn, locale),
    risk: { id: def.riskId, severity: def.riskSev, label: pick(def.riskZh, def.riskEn, locale) },
    evidence,
    mode: "choice",
    options: options as unknown as PairOrTriple<BehaviorOption>,
    branches,
  };
}

/** 人工定义 → 运行时单语言包。新建对象，不改旧数据；引文不随英文壳翻译。 */
export function materializeFlagshipJourney(
  flagshipId: string,
  locale: CheckupLocale,
  identity: JourneyIdentityInput,
  catalog: SourceCatalog,
): Parsed<JourneyBundle> {
  const def: (JourneyFlagshipDef & {
    topology?: "linear" | "dag";
    expectedDepth?: number;
    entryStationId?: string;
    entryRules?: readonly JourneyEntryRule[];
    endings?: readonly {
      id: string;
      titleZh: string; titleEn: string;
      tagZh: string; tagEn: string;
      summaryZh: string; summaryEn: string;
      foreshadowZh?: string | null; foreshadowEn?: string | null;
      condition?: OutcomeCondition;
    }[];
  }) | undefined = FLAGSHIP_JOURNEY_DEFINITIONS[flagshipId] as JourneyFlagshipDef & Record<string, unknown>;
  if (!def) {
    return { value: null, report: report([issue("UNKNOWN_FLAGSHIP", "$.flagshipId", `未登记的旗舰 ${flagshipId}`)]) };
  }
  const errors: ValidationIssue[] = [];
  const degradations: { code: string; stationId: string | null }[] = [];
  const stations = def.stations.map((s) => materializeStation(s, locale, catalog, errors, degradations));
  if (stations.some((s) => s === null) || errors.length) {
    return { value: null, report: report(errors) };
  }
  const valid = stations.filter((s): s is JourneyStation => s !== null);
  const endings: OutcomeSlice[] | undefined = def.endings
    ? def.endings.map((e) => ({
        id: e.id,
        title: pick(e.titleZh, e.titleEn, locale),
        tag: pick(e.tagZh, e.tagEn, locale),
        summary: pick(e.summaryZh, e.summaryEn, locale),
        ...(e.foreshadowZh || e.foreshadowEn
          ? { foreshadowNote: pick(e.foreshadowZh || "", e.foreshadowEn || "", locale) }
          : {}),
        ...(e.condition ? { condition: e.condition } : {}),
      }))
    : undefined;
  const bundle: JourneyBundle = {
    schemaVersion: 1,
    id: identity.journeyId || `flagship:${flagshipId}:${identity.sessionId}`,
    sessionId: identity.sessionId,
    requestId: null,
    contentLocale: locale,
    origin: "flagship",
    quality: degradations.length ? "partial" : "complete",
    stations: valid as unknown as readonly JourneyStation[],
    degradations,
    ...(def.topology ? { topology: def.topology } : {}),
    ...(typeof def.expectedDepth === "number" ? { expectedDepth: def.expectedDepth } : {}),
    ...(def.entryStationId ? { entryStationId: def.entryStationId } : {}),
    ...(def.entryRules ? { entryRules: def.entryRules } : {}),
    ...(endings ? { endings } : {}),
    sourceCatalog: catalog,
  };
  return { value: bundle, report: OK };
}

/** §16.3 人工内容门禁：全部行为选项与展示证言来源核验失败即阻止内容验收。 */
export function validateFlagshipPack(
  definitions: Readonly<Record<string, JourneyFlagshipDef>>,
  catalog: SourceCatalog,
): ValidationReport {
  const errors: ValidationIssue[] = [];
  const ids = Object.keys(definitions);
  for (const expected of ["kaoyan_2026", "city_tier_2026", "resign_2026", "house_buy_2026"]) {
    if (!definitions[expected]) errors.push(issue("MISSING_FLAGSHIP", "$.definitions", `缺少旗舰 ${expected}`));
  }
  if (ids.length !== 4) errors.push(issue("FLAGSHIP_COUNT", "$.definitions", `应有 4 套，实际 ${ids.length}`));
  const stationIds = new Set<string>();
  const optionIds = new Set<string>();
  for (const [fid, rawDef] of Object.entries(definitions)) {
    const def = rawDef as JourneyFlagshipDef & {
      topology?: "linear" | "dag";
      entryStationId?: string;
      entryRules?: readonly JourneyEntryRule[];
      endings?: readonly { id: string; titleZh: string; titleEn: string; summaryZh: string; summaryEn: string }[];
    };
    if (def.stations.length < 3 || def.stations.length > 16) {
      errors.push(issue("STATION_COUNT", fid, `应有 3–16 站，实际 ${def.stations.length}`));
    }
    const localStationIds = new Set(def.stations.map((s) => s.id));
    if (def.entryStationId && !localStationIds.has(def.entryStationId)) {
      errors.push(issue("BAD_ENTRY", fid, `entryStationId ${def.entryStationId} 不存在`));
    }
    if (def.entryRules) {
      for (const r of def.entryRules) {
        if (!localStationIds.has(r.entryStationId)) {
          errors.push(issue("BAD_ENTRY_RULE", `${fid}.${r.id}`, `起点 ${r.entryStationId} 不存在`));
        }
      }
    }
    for (const s of def.stations) {
      if (stationIds.has(s.id)) errors.push(issue("DUPLICATE_STATION", `${fid}.${s.id}`, "站 ID 重复", s.id));
      stationIds.add(s.id);
      if (!s.timeZh || !s.timeEn || !s.optimismZh || !s.optimismEn || !s.situationZh || !s.situationEn || !s.riskZh || !s.riskEn) {
        errors.push(issue("MISSING_BILINGUAL", `${fid}.${s.id}`, "中英字段不齐", s.id));
      }
      if (s.riskSev !== 3) errors.push(issue("NO_SEVERITY_3", `${fid}.${s.id}`, "缺少 severity=3 的那颗雷", s.id));
      if (s.options.length !== 3) errors.push(issue("OPTION_COUNT", `${fid}.${s.id}`, `应恰好 3 个选项，实际 ${s.options.length}`, s.id));
      for (const o of s.options) {
        if (optionIds.has(o.id)) errors.push(issue("DUPLICATE_OPTION", `${fid}.${s.id}.${o.id}`, "选项 ID 重复", s.id));
        optionIds.add(o.id);
        if (!o.labelZh || !o.labelEn || !o.quote || !o.semantic) {
          errors.push(issue("INCOMPLETE_OPTION", `${fid}.${s.id}.${o.id}`, "标签 / 支持片段 / 语义审定不齐", s.id));
        }
        if (Array.from(o.labelZh).length > 14) errors.push(issue("LABEL_TOO_LONG", `${fid}.${s.id}.${o.id}`, "中文标签超过 14 字", s.id));
        const entry = catalog[o.sourceId];
        const oMeta = o as { kind?: string; commentIndex?: number };
        const sourceHaystack = oMeta.kind === "comment-summary"
          ? (typeof oMeta.commentIndex === "number" ? (entry?.comments?.[oMeta.commentIndex] ?? "") : "")
          : (entry?.summary ?? "");
        if (!entry) errors.push(issue("NO_CATALOG_ENTRY", `${fid}.${s.id}.${o.id}`, `来源 ${o.sourceId} 不在素材表`, s.id));
        else if (!sourceHaystack.includes(o.quote)) errors.push(issue("QUOTE_NOT_VERBATIM", `${fid}.${s.id}.${o.id}`, "支持片段不是摘要连续子串", s.id));
        if (!resolveSourceRef(refOf(o), catalog)) errors.push(issue("OPTION_SOURCE_FAILED", `${fid}.${s.id}.${o.id}`, "行为来源不可解析", s.id));
        if (o.nextStationId && !localStationIds.has(o.nextStationId)) {
          errors.push(issue("BAD_NEXT_STATION", `${fid}.${s.id}.${o.id}`, `nextStationId ${o.nextStationId} 不存在`, s.id));
        }
        if (o.nextStationId === s.id) {
          errors.push(issue("SELF_LOOP", `${fid}.${s.id}.${o.id}`, "站点不得自循环", s.id));
        }
        if (o.conditionalNext) {
          for (const edge of o.conditionalNext) {
            if (edge.nextStationId && !localStationIds.has(edge.nextStationId)) {
              errors.push(issue("BAD_COND_NEXT", `${fid}.${s.id}.${o.id}`, `conditionalNext ${edge.nextStationId} 不存在`, s.id));
            }
          }
        }
      }
      for (const e of s.evidence) {
        if (!resolveSourceRef(refOf(e), catalog)) errors.push(issue("EVIDENCE_SOURCE_FAILED", `${fid}.${s.id}`, "展示证言不可解析", s.id));
      }
      if (s.branches) {
        const covered = new Set(s.branches.map((b) => b.optionId));
        const expectedOptions = new Set(s.options.map((o) => o.id));
        if (s.branches.length !== 3 || covered.size !== 3 || [...expectedOptions].some((id) => !covered.has(id))) {
          errors.push(issue("BRANCH_COVERAGE", `${fid}.${s.id}`, "D 必须三支完整覆盖三个 optionId", s.id));
        }
        for (const b of s.branches) {
          if (Array.from(b.textZh).length > 60) errors.push(issue("BRANCH_TOO_LONG", `${fid}.${s.id}.${b.id}`, "D 段超过 60 字", s.id));
          if (!b.textEn) errors.push(issue("BRANCH_NO_EN", `${fid}.${s.id}.${b.id}`, "D 段缺英文", s.id));
          for (const sup of b.support) {
            if (!resolveSourceRef(refOf(sup), catalog)) errors.push(issue("BRANCH_SUPPORT_FAILED", `${fid}.${s.id}.${b.id}`, "分支支持引用不可解析", s.id));
          }
        }
      }
    }
    if (def.topology !== "dag") {
      const ownD = def.stations.filter((s) => s.branches).length;
      if (ownD > 1) errors.push(issue("TOO_MANY_D", fid, `线性模式最多 1 处 D，实际 ${ownD}`));
    }
    if (def.endings) {
      for (const ending of def.endings) {
        const badEnding = /建议|应该|更稳|更理性|你错了|必然会|注定会|[0-9０-９]/;
        if (badEnding.test(ending.titleZh) || badEnding.test(ending.summaryZh)) {
          errors.push(issue("ENDING_REDLINE", `${fid}.${ending.id}`, "结局卡片含禁用词或未核验数字"));
        }
      }
    }
  }
  return report(errors);
}

export function validateBranchCoverage(
  station: JourneyStation,
  catalog: SourceCatalog,
): ValidationReport {
  const errors: ValidationIssue[] = [];
  if (station.mode !== "choice" || !station.branches) return OK;
  const optionIds = new Set(station.options.map((o) => o.id));
  const covered = new Set(station.branches.map((b) => b.optionId));
  for (const id of optionIds) if (!covered.has(id)) errors.push(issue("ORPHAN_OPTION", `branches.${id}`, "选项没有对应分支", station.id));
  for (const b of station.branches) {
    if (!optionIds.has(b.optionId)) errors.push(issue("ORPHAN_BRANCH", `branches.${b.id}`, "分支指向不存在的选项", station.id));
    if (b.support.length === 0) errors.push(issue("NO_SUPPORT", `branches.${b.id}`, "分支缺少合格支持引用", station.id));
    for (const s of b.support) {
      if (!resolveSourceRef(s, catalog)) errors.push(issue("BAD_SUPPORT", `branches.${b.id}`, "支持引用不可核验", station.id));
    }
  }
  return report(errors);
}

/* ────────────────────────── 实时档单站校验 ────────────────────────── */

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

const LIVE_REDLINE_BANNED = /建议|应该|更稳|更理性|你错了|必然会|注定会|一定会|肯定会/;

function sanitizeLiveCopy(raw: unknown, maxChars: number, disallowDigits = false): string | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().replace(/\s+/g, " ");
  if (!clean || LIVE_REDLINE_BANNED.test(clean)) return null;
  if (disallowDigits && /[0-9０-９]/.test(clean)) return null;
  return Array.from(clean).slice(0, maxChars).join("");
}

function parseLiveLocalizedPair(raw: unknown, maxChars: number, disallowDigits = false): { zh: string; en: string } | undefined {
  if (typeof raw === "string") {
    const clean = sanitizeLiveCopy(raw, maxChars, disallowDigits);
    return clean ? { zh: clean, en: clean } : undefined;
  }
  if (isRecord(raw)) {
    const zh = sanitizeLiveCopy(raw.zh, maxChars, disallowDigits);
    const en = sanitizeLiveCopy(raw.en, maxChars * 3, disallowDigits) || zh;
    if (zh) return { zh, en: en || zh };
  }
  return undefined;
}

/**
 * 展示证言可剔除；选项重新校验及去重后再算 reading/choice；
 * 至少保留一条与本站相关的合格支撑，否则整站拒绝。
 * 0/1 个做法 → reading；2 个 → 二选一；3 个 → 三选一（§4.7）。
 */
export function validateLiveStation(
  value: unknown,
  catalog: SourceCatalog,
  _locale: CheckupLocale,
): Parsed<JourneyStation> {
  void _locale;
  const errors: ValidationIssue[] = [];
  if (!isRecord(value)) return { value: null, report: report([issue("INVALID_LIVE_STATION", "$", "需要对象")]) };
  const id = typeof value.id === "string" && value.id.trim() ? value.id.trim() : null;
  const timeLabel = typeof value.timeLabel === "string" && value.timeLabel.trim() ? value.timeLabel.trim() : null;
  const optimism = sanitizeLiveCopy(value.optimism, 48, false) || "";
  const situation = typeof value.situation === "string" && value.situation.trim() ? value.situation.trim() : null;
  if (!id || !timeLabel || !situation) {
    errors.push(issue("INCOMPLETE_LIVE_STATION", "$", "站 ID / 时间刻度 / 核心风险缺失"));
    return { value: null, report: report(errors) };
  }
  const riskRaw = isRecord(value.risk) ? value.risk : {};
  const riskLabel = typeof riskRaw.label === "string" && riskRaw.label.trim() ? riskRaw.label.trim() : null;
  const riskId = typeof riskRaw.id === "string" && riskRaw.id.trim() ? riskRaw.id.trim() : `${id}-risk`;
  const severity = riskRaw.severity === 2 ? 2 : 3;
  if (!riskLabel) errors.push(issue("NO_RISK", "$.risk", "缺少那颗雷的标签"));

  const isLowInfoQuote = (text: string) => {
    const bare = text.replace(/^[「"'""\s]+|[」"'""\s。！？,.!]+$/g, "").trim();
    return /^(?:我理解(?:这个|你的|大家)?(?:问题|焦虑|担忧|纠结|心情|处境)(?:背后的焦虑)?|很能理解|感同身受|谢邀|谢谢邀请|先说结论|话不多说)$/.test(bare) || bare.length < 10;
  };
  const evidence: ResolvedSource[] = [];
  if (Array.isArray(value.evidence)) {
    for (const raw of value.evidence) {
      if (!isRecord(raw)) continue;
      const sourceId = typeof raw.sourceId === "string" ? raw.sourceId : "";
      const quote = typeof raw.quote === "string" ? raw.quote : "";
      if (isLowInfoQuote(quote)) continue;
      const kind = raw.commentIndex === undefined ? "answer-summary" : "comment-summary";
      const ref: SourceRef = kind === "comment-summary"
        ? { kind, sourceId, commentIndex: Number(raw.commentIndex), quote }
        : { kind, sourceId, quote };
      const resolved = resolveSourceRef(ref, catalog);
      if (resolved) evidence.push(resolved);
    }
  }

  const options: BehaviorOption[] = [];
  const rawBranchTexts = new Map<string, { text: string; support: ResolvedSource }>();
  const seenLabels = new Set<string>();
  const seenQuotes = new Set<string>();
  if (Array.isArray(value.options)) {
    for (const raw of value.options) {
      if (!isRecord(raw)) continue;
      const sourceId = typeof raw.sourceId === "string" ? raw.sourceId : "";
      const quote = typeof raw.quote === "string" ? raw.quote : "";
      if (isLowInfoQuote(quote)) continue;
      const label = typeof raw.label === "string" ? raw.label.trim() : "";
      const resolved = resolveSourceRef({ kind: "answer-summary", sourceId, quote }, catalog);
      if (!resolved || !label || seenLabels.has(label) || seenQuotes.has(quote)) continue;
      seenLabels.add(label);
      seenQuotes.add(quote);
      const rawDelta = isRecord(raw.chipDelta) ? raw.chipDelta : null;
      const stepVal = (v: unknown): -1 | 0 | 1 | undefined => (v === -1 || v === 0 || v === 1 ? v : undefined);
      const addFlags = rawDelta && Array.isArray(rawDelta.addFlags)
        ? rawDelta.addFlags.filter((f): f is string => typeof f === "string" && /^[a-z0-9_]{2,32}$/.test(f)).slice(0, 3)
        : [];
      const chipDelta: ChipDelta | undefined = rawDelta
        ? {
            ...(stepVal(rawDelta.runway) !== undefined ? { runway: stepVal(rawDelta.runway) } : {}),
            ...(stepVal(rawDelta.window) !== undefined ? { window: stepVal(rawDelta.window) } : {}),
            ...(stepVal(rawDelta.stamina) !== undefined ? { stamina: stepVal(rawDelta.stamina) } : {}),
            ...(addFlags.length > 0 ? { addFlags } : {}),
          }
        : undefined;
      const defuses = typeof raw.defuses === "boolean" ? raw.defuses : undefined;
      const reason = parseLiveLocalizedPair(raw.reason, 42, false);
      const payoff =
        parseLiveLocalizedPair(raw.payoff, 40, true) ??
        (chipDelta ? qualitativePayoffForMove(chipDelta) ?? undefined : undefined);
      const nextStationId =
        raw.nextStationId === null || typeof raw.nextStationId === "string"
          ? raw.nextStationId
          : undefined;
      let requirement: OptionRequirement | undefined;
      if (isRecord(raw.requirement) && typeof raw.requirement.lockReasonZh === "string") {
        const cleanWarn = sanitizeLiveCopy(raw.requirement.lockReasonZh, 44, true);
        if (cleanWarn) {
          const minLv = (x: unknown) => (x === "wide" || x === "tight" || x === "depleted" ? x : undefined);
          requirement = {
            mode: "warning",
            ...(minLv(raw.requirement.minRunway) ? { minRunway: minLv(raw.requirement.minRunway) } : {}),
            ...(minLv(raw.requirement.minWindow) ? { minWindow: minLv(raw.requirement.minWindow) } : {}),
            ...(minLv(raw.requirement.minStamina) ? { minStamina: minLv(raw.requirement.minStamina) } : {}),
            lockReasonZh: cleanWarn,
            lockReasonEn: sanitizeLiveCopy(raw.requirement.lockReasonEn, 110, true) || cleanWarn,
          };
        }
      }
      const optId = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `${id}-o${options.length + 1}`;
      const cleanBranchText = sanitizeLiveCopy(raw.branchText, 64, false);
      if (cleanBranchText) {
        let branchSupport: ResolvedSource = resolved;
        if (typeof raw.branchQuote === "string" && raw.branchQuote.trim()) {
          const bSid = typeof raw.branchSourceId === "string" && raw.branchSourceId.trim() ? raw.branchSourceId : sourceId;
          const verifiedBranchSrc = resolveSourceRef({ kind: "answer-summary", sourceId: bSid, quote: raw.branchQuote }, catalog);
          if (verifiedBranchSrc) branchSupport = verifiedBranchSrc;
        }
        rawBranchTexts.set(optId, { text: cleanBranchText, support: branchSupport });
      }
      options.push({
        id: optId,
        label,
        source: resolved,
        ...(defuses !== undefined ? { defuses } : {}),
        ...(reason ? { reason } : {}),
        ...(payoff ? { payoff } : {}),
        ...(chipDelta && Object.keys(chipDelta).length > 0 ? { chipDelta } : {}),
        ...(requirement ? { requirement } : {}),
        ...(nextStationId !== undefined ? { nextStationId } : {}),
      });
    }
  }
  const kept = options.slice(0, 3);
  let validatedBranches: JourneyStation["mode"] extends never ? never : readonly [SupportedBranch, SupportedBranch, SupportedBranch] | null = null;
  if (kept.length === 3) {
    const built: SupportedBranch[] = [];
    for (let oi = 0; oi < kept.length; oi++) {
      const opt = kept[oi];
      let fromArr: { text: string; support: ResolvedSource } | undefined = rawBranchTexts.get(opt.id);
      if (!fromArr && Array.isArray(value.branches)) {
        const bItem = value.branches.find((b) => isRecord(b) && b.optionId === opt.id) ?? value.branches[oi];
        if (isRecord(bItem)) {
          const bText = sanitizeLiveCopy(bItem.text, 64, false);
          if (bText) {
            let bSupport: ResolvedSource | null = null;
            if (Array.isArray(bItem.support)) {
              for (const s of bItem.support) {
                if (!isRecord(s)) continue;
                const sKind = s.commentIndex === undefined ? "answer-summary" : "comment-summary";
                const ref: SourceRef = sKind === "comment-summary"
                  ? { kind: sKind, sourceId: String(s.sourceId || ""), commentIndex: Number(s.commentIndex), quote: String(s.quote || "") }
                  : { kind: sKind, sourceId: String(s.sourceId || ""), quote: String(s.quote || "") };
                const ver = resolveSourceRef(ref, catalog);
                if (ver) { bSupport = ver; break; }
              }
            }
            fromArr = { text: bText, support: bSupport || opt.source };
          }
        }
      }
      if (fromArr) {
        built.push({
          id: `${id}-d${oi + 1}`,
          optionId: opt.id,
          text: fromArr.text,
          support: [fromArr.support],
        });
      }
    }
    if (built.length === 3) {
      validatedBranches = built as unknown as readonly [SupportedBranch, SupportedBranch, SupportedBranch];
    }
  }
  const openingClean = typeof value.opening === "string" ? sanitizeLiveCopy(value.opening, 90, false) : null;
  const branchTagClean = typeof value.branchTag === "string" ? sanitizeLiveCopy(value.branchTag, 40, false) : null;
  const layer = typeof value.layer === "number" && Number.isInteger(value.layer) ? value.layer : undefined;
  const checkupHints = Array.isArray(value.checkupHints)
    ? value.checkupHints
        .filter((h): h is { whenFlags?: readonly string[]; whenAnyFlag?: readonly string[]; text: string } =>
          isRecord(h) && typeof h.text === "string" && Boolean(sanitizeLiveCopy(h.text, 64, false)),
        )
        .map((h) => ({
          ...(Array.isArray(h.whenFlags) ? { whenFlags: h.whenFlags.filter((f): f is string => typeof f === "string") } : {}),
          ...(Array.isArray(h.whenAnyFlag) ? { whenAnyFlag: h.whenAnyFlag.filter((f): f is string => typeof f === "string") } : {}),
          text: sanitizeLiveCopy(h.text, 64, false)!,
        }))
    : undefined;
  const stationNextId =
    value.nextStationId === null || typeof value.nextStationId === "string" ? value.nextStationId : undefined;

  const base = {
    id,
    timeLabel,
    ...(layer !== undefined ? { layer } : {}),
    ...(branchTagClean ? { branchTag: branchTagClean } : {}),
    ...(checkupHints && checkupHints.length > 0 ? { checkupHints } : {}),
    opening: openingClean,
    optimism,
    situation,
    risk: { id: riskId, severity: severity as 2 | 3, label: riskLabel || "" },
    evidence,
  };
  const hasSupport = evidence.length > 0 || kept.length > 0;
  if (!hasSupport || errors.length) {
    if (!hasSupport) errors.push(issue("NO_VERIFIED_SUPPORT", "$", "整站没有合格支撑"));
    return { value: null, report: report(errors) };
  }
  if (kept.length <= 1) {
    // 0 个做法 → no-behavior；1 个做法 → single-behavior，保留该做法及出处。
    return {
      value: {
        ...base,
        mode: "reading",
        reason: kept.length === 0 ? "no-behavior" : "single-behavior",
        observedBehavior: kept[0] || null,
        ...(stationNextId !== undefined ? { nextStationId: stationNextId } : {}),
      },
      report: OK,
    };
  }
  return {
    value: {
      ...base,
      mode: "choice",
      options: kept as unknown as PairOrTriple<BehaviorOption>,
      branches: validatedBranches,
    },
    report: OK,
  };
}

/* ────────────────────────── 完成快照与收尾模型 ────────────────────────── */

export function selectionsOf(visits: readonly StationVisit[]): readonly StationSelection[] {
  const out: StationSelection[] = [];
  for (const v of visits) if (v.kind === "choice") out.push(v.selection);
  return out;
}

/**
 * 只在全部站完成且用户确认 handoff 后返回新建快照。
 * 校验记录顺序及站点/选项归属；重复完成事件由 reducer 保证无副作用。
 */
/**
 * 覆盖计数（结论页的唯一依据）：只用 visits + bundle，纯函数。
 *
 * 判定顺序写死，避免各处各判（方案书 §18-N）：
 *   1. reading                    → readingCount++（不进 counted / open）
 *   2. 选项缺 defuses 或该站找不到选项 → unevaluated（不进 counted）
 *   3. defuses === true           → counted++, defused++
 *   4. defuses === false          → counted++, open.push(...)
 */
/**
 * 从定性筹码变化生成纯定性回报/缓冲提示（专用于动态推演与自定义行动兜底）。
 */
export function qualitativePayoffForMove(
  delta: ChipDelta | undefined,
  chipsAfter?: TrajectoryChips,
): { zh: string; en: string } | null {
  if (!delta) {
    if (!chipsAfter) return null;
    if (chipsAfter.runway === "wide" && chipsAfter.window !== "depleted") {
      return {
        zh: "账面与退路暂稳，仍留有调头空间",
        en: "Cash and fallback room stay relatively buffered for now",
      };
    }
    return null;
  }
  const gainedZh: string[] = [];
  const gainedEn: string[] = [];
  const tightZh: string[] = [];
  const tightEn: string[] = [];

  if (delta.runway && delta.runway > 0) {
    gainedZh.push("扩充现金垫层");
    gainedEn.push("wider cash cushion");
  } else if (delta.runway && delta.runway < 0) {
    tightZh.push("现金余地收窄");
    tightEn.push("tighter cash runway");
  }
  if (delta.window && delta.window > 0) {
    gainedZh.push("留住回旋退路");
    gainedEn.push("preserved fallback window");
  } else if (delta.window && delta.window < 0) {
    tightZh.push("回旋窗口变窄");
    tightEn.push("narrower pivot window");
  }
  if (delta.stamina && delta.stamina > 0) {
    gainedZh.push("保住心力恢复节奏");
    gainedEn.push("protected mental stamina");
  } else if (delta.stamina && delta.stamina < 0) {
    tightZh.push("心力消耗升高");
    tightEn.push("higher stamina strain");
  }

  if (gainedZh.length > 0 && tightZh.length > 0) {
    return {
      zh: `可${gainedZh.join("、")}，同时带来${tightZh.join("、")}`,
      en: `Brings ${gainedEn.join(" and ")} while trading off ${tightEn.join(" and ")}`,
    };
  }
  if (gainedZh.length > 0) {
    return {
      zh: `有助${gainedZh.join("并")}，减缓单边压缩压力`,
      en: `Helps build ${gainedEn.join(" and ")} against single-point pressure`,
    };
  }
  if (tightZh.length > 0) {
    return {
      zh: `短期推进当前动作，同时造成${tightZh.join("、")}`,
      en: `Moves the immediate step forward at the cost of ${tightEn.join(" and ")}`,
    };
  }
  return {
    zh: "推进了现实摸底，维持眼下各项筹码均衡",
    en: "Moves real-world verification forward while keeping buffers balanced",
  };
}

export function buildCoverage(
  bundle: JourneyBundle,
  visits: readonly StationVisit[],
  initialFlags?: readonly string[],
): JourneyCoverage {
  let counted = 0;
  let defused = 0;
  let readingCount = 0;
  const open: StationCoverage[] = [];
  const unevaluated: StationCoverage[] = [];
  const all: StationCoverage[] = [];
  const risks: { stationId: string; timeLabel: string; riskLabel: string }[] = [];

  for (let i = 0; i < visits.length; i++) {
    const visit = visits[i];
    const station = bundle.stations.find((s) => s.id === visit.stationId) ?? bundle.stations[i];
    const effectiveRisk = station ? resolveStationCopy(station, initialFlags).riskLabel : "";

    if (station) {
      risks.push({
        stationId: station.id,
        timeLabel: station.timeLabel,
        riskLabel: effectiveRisk,
      });
    }

    if (visit.kind === "reading") {
      readingCount += 1;
      continue;
    }

    const chosen = station && station.mode === "choice"
      ? station.options.find((o) => o.id === visit.selection.optionId)
      : undefined;

    const noteFallback = chosen ? undefined : coverageNoteOf(visit.selection.optionId);
    const derivedPayoff = chosen?.payoff
      ? { zh: chosen.payoff.zh, en: chosen.payoff.en }
      : noteFallback
        ? { zh: noteFallback.payoffZh, en: noteFallback.payoffEn }
        : qualitativePayoffForMove(
            visit.selection.chipDeltaApplied ?? chosen?.chipDelta,
            visit.chipsAfter,
          );

    const entry: StationCoverage = {
      stationId: visit.stationId,
      timeLabel: visit.selection.timeLabel,
      optionLabel: displaySelectionLabel(visit.selection),
      riskLabel: effectiveRisk,
      defuses: null,
      reason: null,
      payoff: derivedPayoff,
      provenance: { ...visit.selection.provenance },
    };

    // 未找到对应选项 / 内容没标定 → 若属于带已核定覆盖判定结果的自定义动作则计入，其余仍记为未评估。
    if ((!chosen || typeof chosen.defuses !== "boolean") && visit.selection.isCustom && typeof visit.selection.customDefuses === "boolean") {
      counted += 1;
      const customRow: StationCoverage = {
        ...entry,
        defuses: visit.selection.customDefuses,
        reason: visit.selection.customReason ? { ...visit.selection.customReason } : null,
        payoff: visit.selection.customPayoff ? { ...visit.selection.customPayoff } : entry.payoff,
      };
      all.push(customRow);
      if (visit.selection.customDefuses) defused += 1;
      else open.push(customRow);
      continue;
    }

    if (!chosen || typeof chosen.defuses !== "boolean") {
      unevaluated.push(entry);
      all.push(entry);
      continue;
    }

    const reason = chosen.reason ? { zh: chosen.reason.zh, en: chosen.reason.en } : null;
    counted += 1;
    const row: StationCoverage = { ...entry, defuses: chosen.defuses, reason };
    all.push(row);
    if (chosen.defuses) {
      defused += 1;
    } else {
      open.push(row);
    }
  }

  return { counted, defused, open, unevaluated, all, risks, readingCount };
}

/**
 * 结论句（纯函数，供 verify 直接断言）。
 * 三态互斥：counted=0 / open=0 / open≥1；counted=1 时用单数说法。
 */
export function coverageSentence(cov: JourneyCoverage, locale: CheckupLocale): string {
  const zh = locale !== "en";
  if (cov.counted === 0) {
    return zh ? "这一轮没有可据以计算的选择。" : "There was nothing countable in this round.";
  }
  if (cov.open.length === 0) {
    return zh
      ? `这 ${cov.counted} 条，你都算过了。`
      : `All ${cov.counted} of these, you had already counted in.`;
  }
  if (cov.counted === 1) {
    return zh ? "这一条，你没算过。" : "This one, you never counted in.";
  }
  return zh
    ? `这 ${cov.counted} 条里，还剩 ${cov.open.length} 条你没算过。`
    : `Of these ${cov.counted}, ${cov.open.length} you never counted in.`;
}

function outcomeMatches(
  cond: OutcomeCondition | undefined,
  chips: TrajectoryChips,
  flags: ReadonlySet<string>,
  visitedIds: ReadonlySet<string>,
): boolean {
  if (!cond) return true;
  if (cond.minRunway && CHIP_RANK[chips.runway] < CHIP_RANK[cond.minRunway]) return false;
  if (cond.maxRunway && CHIP_RANK[chips.runway] > CHIP_RANK[cond.maxRunway]) return false;
  if (cond.minWindow && CHIP_RANK[chips.window] < CHIP_RANK[cond.minWindow]) return false;
  if (cond.maxWindow && CHIP_RANK[chips.window] > CHIP_RANK[cond.maxWindow]) return false;
  if (cond.minStamina && CHIP_RANK[chips.stamina] < CHIP_RANK[cond.minStamina]) return false;
  if (cond.maxStamina && CHIP_RANK[chips.stamina] > CHIP_RANK[cond.maxStamina]) return false;
  if (cond.requiredFlags && cond.requiredFlags.some((f) => !flags.has(f))) return false;
  if (cond.excludedFlags && cond.excludedFlags.some((f) => flags.has(f))) return false;
  if (cond.visitedStationIds && cond.visitedStationIds.some((id) => !visitedIds.has(id))) return false;
  return true;
}

export function resolveOutcomeSlice(
  bundle: JourneyBundle,
  visits: readonly StationVisit[],
  finalChips: TrajectoryChips,
  finalFlags: readonly string[],
): OutcomeSlice {
  const flagSet = new Set(finalFlags);
  const visitedIds = new Set(visits.map((v) => v.stationId));
  if (bundle.endings && bundle.endings.length > 0) {
    for (const ending of bundle.endings) {
      if (outcomeMatches(ending.condition, finalChips, flagSet, visitedIds)) {
        return { ...ending };
      }
    }
    const lastEnding = bundle.endings[bundle.endings.length - 1];
    return { ...lastEnding };
  }
  const en = bundle.contentLocale === "en";
  if (finalChips.runway === "wide" && finalChips.window !== "depleted") {
    return {
      id: "outcome-buffered",
      tag: en ? "Buffered path" : "留有回旋余地",
      title: en ? "Holding room to pivot if the wind shifts" : "手里还捏着能调头的余地",
      summary: en
        ? "Along this line, cash and room to maneuver stayed intact across stops, though trade-offs still sit open on paper."
        : "顺着刚才那几步走下来，手里的缓冲与回旋余地没有一次耗干，哪怕真遇到变数，仍可能换个站台再调整。",
      foreshadowNote: null,
    };
  }
  if (finalChips.runway === "depleted" || finalChips.window === "depleted") {
    return {
      id: "outcome-stretched",
      tag: en ? "Tightened runway" : "容错收窄切片",
      title: en ? "Running close to the edge of reserves" : "几步消耗之后，容错边际明显收窄",
      summary: en
        ? "Following these moves might compress cash or fallback room at the same time; later turns would leave narrower margin."
        : "按这条线往后推，现金缓冲或备选窗口可能同时绷到边缘，后续再想硬切换赛道，要扛的成本会明显抬高。",
      foreshadowNote: null,
    };
  }
  return {
    id: "outcome-balanced",
    tag: en ? "Mixed trade-off" : "拉扯权衡局面",
    title: en ? "Walking forward with clear friction points" : "一边往前推，一边留着几处现实拉扯",
    summary: en
      ? "You took concrete steps rather than guessing blindly, while still carrying real fatigue or timing pressure ahead."
      : "这条路上已经落下了几个真动作，只是体力或时间成本还在暗处拉锯，后续仍需要盯着最容易吃紧的那一端。",
    foreshadowNote: null,
  };
}

function defaultLinearNextId(bundle: JourneyBundle, stationId: string): string | null {
  const idx = bundle.stations.findIndex((s) => s.id === stationId);
  if (idx < 0 || idx + 1 >= bundle.stations.length) return null;
  return bundle.stations[idx + 1].id;
}

export function resolveNextStationId(
  station: JourneyStation,
  optionId: string | null,
  chips: TrajectoryChips,
  flags: readonly string[],
  bundle: JourneyBundle,
  explicitNextId?: string | null,
): string | null {
  if (explicitNextId !== undefined) return explicitNextId;
  if (station.mode === "reading") {
    return station.nextStationId !== undefined
      ? station.nextStationId
      : defaultLinearNextId(bundle, station.id);
  }
  const chosen = optionId ? station.options.find((o) => o.id === optionId) : undefined;
  if (chosen) {
    const flagSet = new Set(flags);
    if (chosen.conditionalNext && chosen.conditionalNext.length > 0) {
      for (const edge of chosen.conditionalNext) {
        if (matchesRequirement(edge.when, chips, flagSet)) return edge.nextStationId;
      }
    }
    if (chosen.nextStationId !== undefined) return chosen.nextStationId;
  }
  return defaultLinearNextId(bundle, station.id);
}

export function buildJourneyCompletion(
  bundle: JourneyBundle,
  visits: readonly StationVisit[],
  firstPart: CheckupContinuePayload,
  handoffConfirmed: boolean,
): JourneyCompletion | null {
  if (!handoffConfirmed) return null;
  const isDag = bundle.topology === "dag";
  const initialCtx = deriveInitialJourneyContext(bundle, firstPart);
  let rollingChips: TrajectoryChips = initialCtx.chips;
  let rollingFlags: readonly string[] = initialCtx.flags;

  if (!isDag) {
    if (bundle.origin !== "live") {
      if (visits.length !== bundle.stations.length) return null;
    } else {
      if (visits.length < 1 || visits.length > bundle.stations.length) return null;
    }
    for (let i = 0; i < visits.length; i++) {
      const station = bundle.stations[i];
      const visit = visits[i];
      if (!station || !visit || visit.stationId !== station.id) return null;
      if (station.mode === "reading" && visit.kind !== "reading") return null;
      if (station.mode === "choice") {
        if (visit.kind !== "choice") return null;
        if (visit.selection.isCustom) {
          if (!visit.selection.optionLabel || !visit.selection.provenance?.quote) return null;
        } else {
          const chosen = station.options.find((o) => o.id === visit.selection.optionId);
          if (!chosen) return null;
          if (visit.selection.optionLabel !== chosen.label) return null;
          if (visit.selection.provenance.quote !== chosen.source.quote) return null;
          if (visit.selection.branch && !station.branches?.some((b) => b.id === visit.selection.branch?.id)) return null;
        }
      }
    }
  } else {
    if (visits.length < 1 || visits.length > bundle.stations.length) return null;
    const validEntries = new Set<string>([
      bundle.entryStationId || bundle.stations[0]?.id || "",
      ...(bundle.entryRules?.map((r) => r.entryStationId) || []),
    ]);
    if (!validEntries.has(visits[0].stationId)) return null;
    const seen = new Set<string>();
    let stepChips: TrajectoryChips = initialCtx.chips;
    let stepFlags: readonly string[] = initialCtx.flags;
    for (let i = 0; i < visits.length; i++) {
      const visit = visits[i];
      if (seen.has(visit.stationId)) return null;
      seen.add(visit.stationId);
      const station = bundle.stations.find((s) => s.id === visit.stationId);
      if (!station) return null;
      if (station.mode === "reading" && visit.kind !== "reading") return null;

      let chosenOptionId: string | null = null;
      let isCustomChoice = false;
      if (station.mode === "choice") {
        if (visit.kind !== "choice") return null;
        if (visit.selection.isCustom) {
          if (!visit.selection.optionLabel || !visit.selection.provenance?.quote) return null;
          isCustomChoice = true;
          const updated = visit.chipsAfter && visit.flagsAfter
            ? { chips: visit.chipsAfter, flags: visit.flagsAfter }
            : applyChipDelta(stepChips, stepFlags, visit.selection.chipDeltaApplied);
          stepChips = updated.chips;
          stepFlags = updated.flags;
        } else {
          const chosen = station.options.find((o) => o.id === visit.selection.optionId);
          if (!chosen) return null;
          if (visit.selection.optionLabel !== chosen.label) return null;
          if (visit.selection.provenance.quote !== chosen.source.quote) return null;
          if (visit.selection.branch && !station.branches?.some((b) => b.id === visit.selection.branch?.id)) return null;
          chosenOptionId = chosen.id;
          const delta = visit.selection.chipDeltaApplied ?? chosen.chipDelta;
          const updated = visit.chipsAfter && visit.flagsAfter
            ? { chips: visit.chipsAfter, flags: visit.flagsAfter }
            : applyChipDelta(stepChips, stepFlags, delta);
          stepChips = updated.chips;
          stepFlags = updated.flags;
        }
      } else if (visit.chipsAfter && visit.flagsAfter) {
        stepChips = visit.chipsAfter;
        stepFlags = visit.flagsAfter;
      }

      const nextTarget = isCustomChoice
        ? null
        : resolveNextStationId(station, chosenOptionId, stepChips, stepFlags, bundle);

      if (i + 1 < visits.length) {
        const nextVisit = visits[i + 1];
        const nextStation = bundle.stations.find((s) => s.id === nextVisit.stationId);
        if (!nextStation) return null;
        if (!isCustomChoice) {
          if (!nextTarget || nextVisit.stationId !== nextTarget) return null;
        } else if (typeof station.layer === "number" && typeof nextStation.layer === "number") {
          if (nextStation.layer <= station.layer) return null;
        }
      } else {
        if (!isCustomChoice) {
          if (nextTarget !== null) {
            const targetExists = bundle.stations.some((s) => s.id === nextTarget);
            if (bundle.origin !== "live" || targetExists) return null;
          }
        } else if (bundle.origin !== "live") {
          const expectedDepth = bundle.expectedDepth ?? 3;
          const lastLayer = station.layer ?? visits.length;
          if (lastLayer < expectedDepth && visits.length < expectedDepth) return null;
        }
      }
    }
  }

  // 新建实例 + 计算筹码时间轨迹与回溯快照，不共享可变 state 引用。
  const clonedVisits: StationVisit[] = [];
  const chipsTimeline: { stationId: string; timeLabel: string; chips: TrajectoryChips }[] = [];
  const nodeSnapshots: Record<string, NodeReplaySnapshot> = {};
  const choiceDrafts: Record<string, string> = {};

  for (let i = 0; i < visits.length; i++) {
    const v = visits[i];
    const station = bundle.stations.find((s) => s.id === v.stationId) ?? bundle.stations[i];
    const visitsBefore = clonedVisits.map((item) => item);
    nodeSnapshots[v.stationId] = {
      visitsBefore,
      chipsBefore: { ...rollingChips },
      flagsBefore: [...rollingFlags],
      choiceDrafts: { ...choiceDrafts },
    };

    if (v.kind === "choice") {
      const chosen = !v.selection.isCustom && station?.mode === "choice"
        ? station.options.find((o) => o.id === v.selection.optionId)
        : undefined;
      const delta = v.selection.chipDeltaApplied ?? chosen?.chipDelta;
      const updated = v.chipsAfter && v.flagsAfter
        ? { chips: { ...v.chipsAfter }, flags: [...v.flagsAfter] }
        : applyChipDelta(rollingChips, rollingFlags, delta);
      rollingChips = updated.chips;
      rollingFlags = updated.flags;
      choiceDrafts[v.stationId] = v.selection.optionId;
      clonedVisits.push({
        kind: "choice",
        stationId: v.stationId,
        selection: {
          ...v.selection,
          provenance: { ...v.selection.provenance },
          branch: v.selection.branch ? { ...v.selection.branch, support: [...v.selection.branch.support] } : null,
        },
        chipsAfter: { ...rollingChips },
        flagsAfter: [...rollingFlags],
      });
    } else {
      const updated = v.chipsAfter && v.flagsAfter
        ? { chips: { ...v.chipsAfter }, flags: [...v.flagsAfter] }
        : { chips: { ...rollingChips }, flags: [...rollingFlags] };
      rollingChips = updated.chips;
      rollingFlags = updated.flags;
      clonedVisits.push({
        kind: "reading",
        stationId: v.stationId,
        timeLabel: v.timeLabel,
        reason: v.reason,
        evidence: [...v.evidence],
        observedBehavior: v.observedBehavior ? { ...v.observedBehavior, source: { ...v.observedBehavior.source } } : null,
        chipsAfter: { ...rollingChips },
        flagsAfter: [...rollingFlags],
      });
    }

    chipsTimeline.push({
      stationId: v.stationId,
      timeLabel: station ? station.timeLabel : (v.kind === "choice" ? v.selection.timeLabel : v.timeLabel),
      chips: { ...rollingChips },
    });
  }

  const outcomeSlice = resolveOutcomeSlice(bundle, clonedVisits, rollingChips, rollingFlags);
  return {
    schemaVersion: 2,
    journeyId: bundle.id,
    sessionId: bundle.sessionId,
    contentLocale: bundle.contentLocale,
    firstPart: { ...firstPart },
    actualStationCount: clonedVisits.length,
    visits: clonedVisits,
    selections: selectionsOf(clonedVisits),
    // 与 visits 同源产出：不事后回查，避免两处各判一次。
    coverage: buildCoverage(bundle, clonedVisits, initialCtx.flags),
    outcomeSlice,
    initialChips: initialCtx.chips,
    finalChips: rollingChips,
    finalFlags: rollingFlags,
    chipsTimeline,
    runPathStationIds: clonedVisits.map((v) => v.stationId),
    nodeSnapshots,
  };
}

export function makeCompletedRunRecord(completion: JourneyCompletion, runId?: string): CompletedRunRecord {
  const outcome = completion.outcomeSlice;
  return {
    runId: runId || `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    ...(completion.firstPart.chosenBranch ? { chosenBranch: completion.firstPart.chosenBranch } : {}),
    ...(completion.firstPart.chosenBranchLabel ? { branchLabel: completion.firstPart.chosenBranchLabel } : {}),
    endingId: outcome?.id || "outcome-default",
    endingTitle: outcome?.title || "",
    endingTag: outcome?.tag || "",
    endingSummary: outcome?.summary || "",
    initialChips: completion.initialChips || defaultTrajectoryChips(),
    finalChips: completion.finalChips || defaultTrajectoryChips(),
    runPathStationIds: completion.runPathStationIds || completion.visits.map((v) => v.stationId),
    visits: completion.visits,
    coverage: completion.coverage,
    nodeSnapshots: completion.nodeSnapshots || {},
  };
}

export type ClosingInput =
  | { kind: "completed"; completion: JourneyCompletion }
  | { kind: "questions-only"; reason: "template-unsupported"; firstPart: CheckupContinuePayload }
  | { kind: "insufficient"; reason: InsufficientReason };

/** 明确区分三种出口，不用 selections.length === 0 猜测流程来源。 */
export function buildClosingModel(input: ClosingInput): ClosingModel {
  if (input.kind === "completed") return { kind: "completed", completion: input.completion };
  if (input.kind === "questions-only") {
    return { kind: "questions-only", reason: "template-unsupported", firstPart: input.firstPart };
  }
  return { kind: "insufficient", reason: input.reason };
}

/* ────────────────────────── §18.2 纯 reducer ────────────────────────── */

export function initialJourneyState(
  bundle: JourneyBundle,
  reducedMotion: boolean,
  firstPart?: CheckupContinuePayload | null,
  seenStationIds?: readonly string[],
): JourneyState {
  const ctx = deriveInitialJourneyContext(bundle, firstPart);
  const startStation = bundle.stations[ctx.entryStationIndex] || null;
  return {
    schemaVersion: 1,
    sessionId: bundle.sessionId,
    journeyId: bundle.id,
    // 减少动效：直接显示本站全部文本与选项，进入 await（§18.3）。
    phase: reducedMotion
      ? (startStation ? awaitPhaseFor(startStation) : "handoff")
      : "intro",
    phaseToken: 0,
    stationIndex: ctx.entryStationIndex,
    visibleChars: 0,
    revealStep: 0,
    visits: [],
    pendingChoice: null,
    choiceDrafts: {},
    handoffConfirmed: false,
    reducedMotion,
    chips: ctx.chips,
    flags: ctx.flags,
    initialChips: { ...ctx.chips },
    initialFlags: [...ctx.flags],
    seenStationIds: seenStationIds ? [...seenStationIds] : [],
    pendingNextStationId: undefined,
    pendingLiveStep: false,
  };
}

function next(state: JourneyState, patch: Partial<JourneyState>): JourneyState {
  return { ...state, ...patch, phaseToken: state.phaseToken + 1 };
}

function currentStation(bundle: JourneyBundle, state: JourneyState): JourneyStation | null {
  return bundle.stations[state.stationIndex] || null;
}

function identityMatches(event: JourneyEvent, state: JourneyState, bundle: JourneyBundle): boolean {
  if ("sessionId" in event && event.sessionId !== undefined && event.sessionId !== state.sessionId) return false;
  if ("journeyId" in event && event.journeyId !== undefined && event.journeyId !== state.journeyId) return false;
  if ("stationId" in event && event.stationId !== undefined) {
    const station = currentStation(bundle, state);
    if (!station || event.stationId !== station.id) return false;
  }
  if ("phaseToken" in event && event.phaseToken !== undefined && event.phaseToken !== state.phaseToken) return false;
  return true;
}

function awaitPhaseFor(station: JourneyStation): JourneyPhase {
  return station.mode === "reading" ? "await_read" : "await_choice";
}

/** reveal 段的权威顺序：① 预期 → ② 情况与雷 → ③ 各条证言 → 选项 / 唯一做法。 */
export function journeyRevealSteps(station: JourneyStation): readonly string[] {
  // ② 只打情况正文；那颗雷自己成行、在 ② 之后落下（避免同一句话出现两次）。
  const steps: string[] = [station.optimism, station.situation];
  for (const e of station.evidence) steps.push(e.quote);
  if (station.mode === "choice") {
    for (const o of station.options) steps.push(o.label);
  } else {
    steps.push(station.observedBehavior ? station.observedBehavior.label : "");
  }
  return steps;
}

function finishStation(state: JourneyState, bundle: JourneyBundle, station: JourneyStation): JourneyState {
  let visits = state.visits;
  let nextChips = state.chips;
  let nextFlags = state.flags;
  let nextTargetId: string | null = null;

  if (state.pendingChoice) {
    const delta = state.pendingChoice.chipDeltaApplied;
    const applied = applyChipDelta(state.chips, state.flags, delta);
    nextChips = applied.chips;
    nextFlags = applied.flags;
    visits = [
      ...visits,
      {
        kind: "choice",
        stationId: station.id,
        selection: state.pendingChoice,
        chipsAfter: nextChips,
        flagsAfter: nextFlags,
      },
    ];
    nextTargetId = resolveNextStationId(
      station,
      state.pendingChoice.isCustom ? null : state.pendingChoice.optionId,
      nextChips,
      nextFlags,
      bundle,
      state.pendingNextStationId,
    );
  } else {
    nextTargetId = resolveNextStationId(station, null, nextChips, nextFlags, bundle, state.pendingNextStationId);
  }

  const nextIdx = nextTargetId ? bundle.stations.findIndex((s) => s.id === nextTargetId) : -1;
  const isLast = nextIdx < 0 && !state.pendingLiveStep;
  const seenStationIds = state.seenStationIds.includes(station.id)
    ? state.seenStationIds
    : [...state.seenStationIds, station.id];

  return next(state, {
    visits,
    chips: nextChips,
    flags: nextFlags,
    seenStationIds,
    pendingChoice: null,
    pendingNextStationId: isLast ? null : nextTargetId,
    pendingLiveStep: false,
    phase: isLast ? "handoff" : "station_exit",
    visibleChars: 0,
    revealStep: 0,
  });
}

function restoreChipsFromVisits(
  visits: readonly StationVisit[],
  initialChips: TrajectoryChips,
  initialFlags: readonly string[],
): { chips: TrajectoryChips; flags: readonly string[] } {
  if (visits.length === 0) return { chips: { ...initialChips }, flags: [...initialFlags] };
  const last = visits[visits.length - 1];
  return {
    chips: last.chipsAfter ? { ...last.chipsAfter } : { ...initialChips },
    flags: last.flagsAfter ? [...last.flagsAfter] : [...initialFlags],
  };
}

export function journeyReducer(
  state: JourneyState,
  event: JourneyEvent,
  bundle: JourneyBundle,
): JourneyState {
  if (event.type === "RESET") {
    const mergedSeen = event.seenStationIds
      ? Array.from(new Set([...state.seenStationIds, ...event.seenStationIds]))
      : state.seenStationIds;
    const resetIdx = (() => {
      if (state.visits[0]) {
        const firstIdx = bundle.stations.findIndex((s) => s.id === state.visits[0].stationId);
        if (firstIdx >= 0) return firstIdx;
      }
      if (bundle.entryStationId) {
        const idx = bundle.stations.findIndex((s) => s.id === bundle.entryStationId);
        if (idx >= 0) return idx;
      }
      return 0;
    })();
    const startSt = bundle.stations[resetIdx] || null;
    return {
      schemaVersion: 1,
      sessionId: bundle.sessionId,
      journeyId: bundle.id,
      phase: state.reducedMotion ? (startSt ? awaitPhaseFor(startSt) : "handoff") : "intro",
      phaseToken: 0,
      stationIndex: resetIdx,
      visibleChars: 0,
      revealStep: 0,
      visits: [],
      pendingChoice: null,
      choiceDrafts: {},
      handoffConfirmed: false,
      reducedMotion: state.reducedMotion,
      chips: { ...state.initialChips },
      flags: [...state.initialFlags],
      initialChips: { ...state.initialChips },
      initialFlags: [...state.initialFlags],
      seenStationIds: [...mergedSeen],
      pendingNextStationId: undefined,
      pendingLiveStep: false,
    };
  }

  if (event.type === "JUMP_TO_NODE") {
    const targetIdx = bundle.stations.findIndex((s) => s.id === event.targetStationId);
    if (
      targetIdx < 0 ||
      !Array.isArray(event.visitsBefore) ||
      !event.chipsBefore ||
      !Array.isArray(event.flagsBefore)
    ) {
      return state;
    }
    const targetStation = bundle.stations[targetIdx];
    const seen = Array.from(new Set([...state.seenStationIds, ...(event.seenStationIds || []), targetStation.id]));
    return next(state, {
      stationIndex: targetIdx,
      phase: awaitPhaseFor(targetStation),
      visits: [...event.visitsBefore],
      chips: { ...event.chipsBefore },
      flags: [...event.flagsBefore],
      choiceDrafts: event.choiceDrafts ? { ...event.choiceDrafts } : { ...state.choiceDrafts },
      pendingChoice: null,
      pendingNextStationId: undefined,
      pendingLiveStep: false,
      handoffConfirmed: false,
      seenStationIds: seen,
      visibleChars: 0,
      revealStep: journeyRevealSteps(targetStation).length,
    });
  }

  if (!identityMatches(event, state, bundle)) return state;
  const station = currentStation(bundle, state);
  if (!station) return state;

  if (event.type === "BACK") {
    if (state.phase === "closing") return state;
    const revisitCurrent = Boolean(state.pendingChoice) || state.visits.some((v) => v.stationId === station.id);
    const choiceDrafts = { ...state.choiceDrafts };
    for (const visit of state.visits) {
      if (visit.kind === "choice" && choiceDrafts[visit.stationId] === undefined) {
        choiceDrafts[visit.stationId] = visit.selection.optionId;
      }
    }
    if (state.pendingChoice) choiceDrafts[state.pendingChoice.stationId] = state.pendingChoice.optionId;

    if (revisitCurrent) {
      const idxInVisits = state.visits.findIndex((v) => v.stationId === station.id);
      const nextVisits = idxInVisits >= 0 ? state.visits.slice(0, idxInVisits) : [...state.visits];
      const restored = restoreChipsFromVisits(nextVisits, state.initialChips, state.initialFlags);
      return next(state, {
        stationIndex: state.stationIndex,
        phase: awaitPhaseFor(station),
        visits: nextVisits,
        chips: restored.chips,
        flags: restored.flags,
        pendingChoice: null,
        pendingNextStationId: undefined,
        pendingLiveStep: false,
        choiceDrafts,
        handoffConfirmed: false,
        visibleChars: 0,
        revealStep: journeyRevealSteps(station).length,
      });
    }

    if (state.visits.length === 0) return state; // 首站无更早访问记录时，交由父组件退回三问。
    const lastVisit = state.visits[state.visits.length - 1];
    const prevIdx = bundle.stations.findIndex((s) => s.id === lastVisit.stationId);
    if (prevIdx < 0) return state;
    const previous = bundle.stations[prevIdx];
    const nextVisits = state.visits.slice(0, -1);
    const restored = restoreChipsFromVisits(nextVisits, state.initialChips, state.initialFlags);
    return next(state, {
      stationIndex: prevIdx,
      phase: awaitPhaseFor(previous),
      visits: nextVisits,
      chips: restored.chips,
      flags: restored.flags,
      pendingChoice: null,
      pendingNextStationId: undefined,
      pendingLiveStep: false,
      choiceDrafts,
      handoffConfirmed: false,
      visibleChars: 0,
      revealStep: journeyRevealSteps(previous).length,
    });
  }

  switch (state.phase) {
    case "intro":
      if (event.type !== "PHASE_ELAPSED") return state;
      return next(state, { phase: state.reducedMotion ? awaitPhaseFor(station) : "reveal" });

    case "reveal": {
      if (event.type === "TEXT_TICK") {
        return { ...state, visibleChars: state.visibleChars + 1 };
      }
      if (event.type !== "SKIP_TEXT" && event.type !== "PHASE_ELAPSED") return state;
      // SKIP_TEXT 只补全当前段，不作答、不换站；段按顺序铺开。
      const totalSteps = journeyRevealSteps(station).length;
      const nextStep = state.revealStep + 1;
      if (state.reducedMotion || nextStep >= totalSteps) {
        return next(state, { phase: awaitPhaseFor(station), visibleChars: 0, revealStep: totalSteps });
      }
      return next(state, { revealStep: nextStep, visibleChars: 0 });
    }

    case "await_choice": {
      if (state.pendingChoice || station.mode !== "choice") return state;
      if (event.type === "CHOOSE") {
        const chosen = station.options.find((o) => o.id === event.optionId);
        if (!chosen) return state;
        const lock = evaluateOptionLock(chosen, state.chips, state.flags, bundle.contentLocale);
        if (lock.locked) return state;
        const branch = station.branches?.find((b) => b.optionId === chosen.id) || null;
        const selection: StationSelection = {
          stationId: station.id,
          timeLabel: station.timeLabel,
          optionId: chosen.id,
          optionLabel: chosen.label,
          provenance: { ...chosen.source },
          branch: branch ? { ...branch, support: [...branch.support] } : null,
          ...(chosen.chipDelta ? { chipDeltaApplied: chosen.chipDelta } : {}),
        };
        return next(state, {
          pendingChoice: selection,
          choiceDrafts: { ...state.choiceDrafts, [station.id]: chosen.id },
          pendingNextStationId: undefined,
          pendingLiveStep: Boolean(event.awaitLiveStep),
          phase: "choice_exit",
        });
      }
      if (event.type === "CHOOSE_CUSTOM") {
        const selection: StationSelection = {
          stationId: station.id,
          timeLabel: station.timeLabel,
          optionId: event.optionId,
          optionLabel: event.customLabel,
          provenance: { ...event.source },
          branch: {
            id: `${station.id}-custom-d`,
            optionId: event.optionId,
            text: event.branchText,
            support: [...event.branchSupport],
          },
          isCustom: true,
          customText: event.customText,
          ...(event.chipDelta ? { chipDeltaApplied: event.chipDelta } : {}),
          ...(typeof event.customDefuses === "boolean" ? { customDefuses: event.customDefuses } : {}),
          ...(event.customReason ? { customReason: event.customReason } : {}),
          ...(event.customPayoff ? { customPayoff: event.customPayoff } : {}),
        };
        return next(state, {
          pendingChoice: selection,
          choiceDrafts: { ...state.choiceDrafts, [station.id]: event.optionId },
          pendingNextStationId: event.nextStationId,
          pendingLiveStep: Boolean(event.awaitLiveStep),
          phase: "choice_exit",
        });
      }
      return state;
    }

    case "await_read": {
      if (event.type !== "ACK_READ" || station.mode !== "reading") return state;
      const visit: StationVisit = {
        kind: "reading",
        stationId: station.id,
        timeLabel: station.timeLabel,
        reason: station.reason,
        evidence: [...station.evidence],
        observedBehavior: station.observedBehavior
          ? { ...station.observedBehavior, source: { ...station.observedBehavior.source } }
          : null,
        chipsAfter: { ...state.chips },
        flagsAfter: [...state.flags],
      };
      const targetId = resolveNextStationId(station, null, state.chips, state.flags, bundle);
      const nextIdx = targetId ? bundle.stations.findIndex((s) => s.id === targetId) : -1;
      const isLast = nextIdx < 0;
      const seenStationIds = state.seenStationIds.includes(station.id)
        ? state.seenStationIds
        : [...state.seenStationIds, station.id];
      return next(state, {
        visits: [...state.visits, visit],
        seenStationIds,
        pendingNextStationId: isLast ? null : targetId,
        phase: isLast ? "handoff" : "station_exit",
        visibleChars: 0,
        revealStep: 0,
      });
    }

    case "choice_exit":
      return event.type === "PHASE_ELAPSED" ? next(state, { phase: "receipt" }) : state;

    case "receipt":
      if (event.type !== "PHASE_ELAPSED") return state;
      return finishStation(state, bundle, station);

    case "branch_gap":
      return event.type === "PHASE_ELAPSED" ? next(state, { phase: "branch_reveal" }) : state;

    case "branch_reveal":
      return event.type === "PHASE_ELAPSED" ? next(state, { phase: "branch_hold" }) : state;

    case "branch_hold":
      return event.type === "PHASE_ELAPSED" ? finishStation(state, bundle, station) : state;

    case "station_exit":
      return event.type === "PHASE_ELAPSED" ? next(state, { phase: "station_enter" }) : state;

    case "station_enter": {
      if (event.type !== "PHASE_ELAPSED") return state;
      if (state.pendingNextStationId === null) {
        return next(state, { phase: "handoff", pendingNextStationId: undefined });
      }
      const nextIndex = typeof state.pendingNextStationId === "string"
        ? bundle.stations.findIndex((s) => s.id === state.pendingNextStationId)
        : state.stationIndex + 1;
      if (nextIndex < 0 || nextIndex >= bundle.stations.length) {
        return next(state, { phase: "handoff", pendingNextStationId: undefined });
      }
      return next(state, {
        phase: "reveal",
        stationIndex: nextIndex,
        pendingNextStationId: undefined,
        visibleChars: 0,
        revealStep: 0,
      });
    }

    case "handoff":
      if (event.type !== "CONFIRM_HANDOFF") return state;
      return next(state, { handoffConfirmed: true, phase: "closing" });

    case "closing":
      return state;

    default:
      return state;
  }
}

/** 越界索引一律返回 null，不允许 UI 猜一个默认站。 */
export function stationAt(bundle: JourneyBundle, index: number): JourneyStation | null {
  if (!Number.isInteger(index) || index < 0 || index >= bundle.stations.length) return null;
  return bundle.stations[index];
}

/* ────────────────────────── §17.3 预取截止纯判定 ────────────────────────── */

export type PrefetchOutcome =
  | { kind: "lock"; bundle: JourneyBundle; degraded: boolean }
  | { kind: "wait" }
  | { kind: "insufficient"; reason: InsufficientReason };

/**
 * 只有 continueRequested 且尚未锁包才可设置一次 lockedBundle；
 * 预取自身不能触发切页。六秒到期 / 断流时，有合格 partial 才锁单站，否则材料不足。
 * 迟到 ready 不得替换已锁包。
 */
export function decidePrefetchOutcome(input: {
  continueRequested: boolean;
  graceExpired: boolean;
  readyBundle: JourneyBundle | null;
  fallbackBundle: JourneyBundle | null;
  terminalReason: InsufficientReason | null;
  locked: boolean;
}): PrefetchOutcome {
  if (!input.continueRequested || input.locked) return { kind: "wait" };
  if (input.readyBundle) return { kind: "lock", bundle: input.readyBundle, degraded: input.readyBundle.quality === "partial" };
  if (input.graceExpired) {
    if (input.fallbackBundle) return { kind: "lock", bundle: input.fallbackBundle, degraded: true };
    return { kind: "insufficient", reason: input.terminalReason || "deadline" };
  }
  return { kind: "wait" };
}
