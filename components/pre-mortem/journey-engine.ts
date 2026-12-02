/**
 * 决策推演 · 第二部分：纯函数与 reducer（§16.2 / §18.2 / §6.3）
 *
 * 不请求、不写存储、不运行计时器、不碰 DOM。所有输入从 unknown 解析；
 * 非法 / 迟到事件原样返回，不做任何副作用。
 */

import type {
  BehaviorOption,
  BundleExpectation,
  ClosingModel,
  InsufficientReason,
  JourneyBundle,
  JourneyCompletion,
  JourneyCoverage,
  JourneyEvent,
  JourneyPhase,
  JourneyState,
  JourneyStation,
  PairOrTriple,
  Parsed,
  ResolvedSource,
  SourceCatalog,
  SourceRef,
  StationCoverage,
  StationSelection,
  StationVisit,
  SupportedBranch,
  ValidationIssue,
  ValidationReport,
} from "./journey-schema";
import {
  JOURNEY_CONSTANTS,
  OK,
  report,
  resolveSourceRef,
  validateJourneyBundle,
} from "./journey-schema";
import type {
  JourneyBehaviorDef,
  JourneyBranchDef,
  JourneyEvidenceDef,
  JourneyFlagshipDef,
  JourneyStationDef,
} from "./journey-content";
import { FLAGSHIP_JOURNEY_DEFINITIONS, JOURNEY_SHELL } from "./journey-content";
import { coverageNoteOf } from "./journey-coverage";
import type { CheckupContinuePayload, CheckupLocale } from "./checkup-schema";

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

/** 条件式开场 + A 复述；只读站前不编「你选了」。 */
export function openingFor(
  station: JourneyStation,
  previousVisit: StationVisit | null,
  locale: CheckupLocale,
): string | null {
  const shell = JOURNEY_SHELL[locale];
  const conditional = station.opening ? station.opening.trim() : "";
  if (previousVisit && previousVisit.kind === "choice") {
    const clause = shell.aClause(previousVisit.selection.optionLabel);
    return `${clause}${conditional}`;
  }
  return conditional || null;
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
    options.push({
      id: o.id,
      label: pick(o.labelZh, o.labelEn, locale),
      source: resolved,
      // 覆盖判定只透传，不做推断：缺标 = undefined，结论页记为「未评估」。
      ...(note ? { defuses: note.defuses, reason: { zh: note.reasonZh, en: note.reasonEn } } : {}),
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

  return {
    id: def.id,
    timeLabel: pick(def.timeZh, def.timeEn, locale),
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
  const def: JourneyFlagshipDef | undefined = FLAGSHIP_JOURNEY_DEFINITIONS[flagshipId];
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
  };
  return { value: bundle, report: OK };
}

/** §16.3 人工内容门禁：36 项来源核验失败即阻止内容验收，不允许靠隐藏选项过关。 */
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
  let optionCount = 0;
  let dStationCount = 0;
  for (const [fid, def] of Object.entries(definitions)) {
    if (def.stations.length !== 3) errors.push(issue("STATION_COUNT", fid, `应恰好 3 站，实际 ${def.stations.length}`));
    for (const s of def.stations) {
      if (stationIds.has(s.id)) errors.push(issue("DUPLICATE_STATION", `${fid}.${s.id}`, "站 ID 重复", s.id));
      stationIds.add(s.id);
      if (!s.timeZh || !s.timeEn || !s.optimismZh || !s.optimismEn || !s.situationZh || !s.situationEn || !s.riskZh || !s.riskEn) {
        errors.push(issue("MISSING_BILINGUAL", `${fid}.${s.id}`, "中英字段不齐", s.id));
      }
      if (s.riskSev !== 3) errors.push(issue("NO_SEVERITY_3", `${fid}.${s.id}`, "缺少 severity=3 的那颗雷", s.id));
      if (s.options.length !== 3) errors.push(issue("OPTION_COUNT", `${fid}.${s.id}`, `应恰好 3 个选项，实际 ${s.options.length}`, s.id));
      for (const o of s.options) {
        optionCount += 1;
        if (optionIds.has(o.id)) errors.push(issue("DUPLICATE_OPTION", `${fid}.${s.id}.${o.id}`, "选项 ID 重复", s.id));
        optionIds.add(o.id);
        if (!o.labelZh || !o.labelEn || !o.quote || !o.semantic) {
          errors.push(issue("INCOMPLETE_OPTION", `${fid}.${s.id}.${o.id}`, "标签 / 支持片段 / 语义审定不齐", s.id));
        }
        if (Array.from(o.labelZh).length > 14) errors.push(issue("LABEL_TOO_LONG", `${fid}.${s.id}.${o.id}`, "中文标签超过 14 字", s.id));
        const entry = catalog[o.sourceId];
        if (!entry) errors.push(issue("NO_CATALOG_ENTRY", `${fid}.${s.id}.${o.id}`, `来源 ${o.sourceId} 不在素材表`, s.id));
        else if (!entry.summary.includes(o.quote)) errors.push(issue("QUOTE_NOT_VERBATIM", `${fid}.${s.id}.${o.id}`, "支持片段不是摘要连续子串", s.id));
        if (!resolveSourceRef(refOf(o), catalog)) errors.push(issue("OPTION_SOURCE_FAILED", `${fid}.${s.id}.${o.id}`, "行为来源不可解析", s.id));
      }
      for (const e of s.evidence) {
        if (!resolveSourceRef(refOf(e), catalog)) errors.push(issue("EVIDENCE_SOURCE_FAILED", `${fid}.${s.id}`, "展示证言不可解析", s.id));
      }
      if (s.branches) {
        dStationCount += 1;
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
    const ownD = def.stations.filter((s) => s.branches).length;
    if (ownD > 1) errors.push(issue("TOO_MANY_D", fid, `每套最多 1 处 D，实际 ${ownD}`));
  }
  if (optionCount !== 36) errors.push(issue("OPTION_TOTAL", "$.options", `应有 36 个行为选项，实际 ${optionCount}`));
  if (dStationCount > 4) errors.push(issue("D_TOTAL", "$.branches", `最多 4 个 D 站，实际 ${dStationCount}`));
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

/**
 * 展示证言可剔除；选项重新校验及去重后再算 reading/choice；
 * 至少保留一条与本站相关的合格支撑，否则整站拒绝。
 * 0/1 个做法 → reading；2 个 → 二选一；3 个 → 三选一（§4.7）。
 */
export function validateLiveStation(
  value: unknown,
  catalog: SourceCatalog,
  locale: CheckupLocale,
): Parsed<JourneyStation> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(value)) return { value: null, report: report([issue("INVALID_LIVE_STATION", "$", "需要对象")]) };
  const id = typeof value.id === "string" && value.id.trim() ? value.id : null;
  const timeLabel = typeof value.timeLabel === "string" && value.timeLabel.trim() ? value.timeLabel : null;
  const optimism = typeof value.optimism === "string" && value.optimism.trim() ? value.optimism : null;
  const situation = typeof value.situation === "string" && value.situation.trim() ? value.situation : null;
  if (!id || !timeLabel || !optimism || !situation) {
    errors.push(issue("INCOMPLETE_LIVE_STATION", "$", "站 ID / 时间刻度 / ① / ② 缺失"));
    return { value: null, report: report(errors) };
  }
  const riskRaw = isRecord(value.risk) ? value.risk : {};
  const riskLabel = typeof riskRaw.label === "string" && riskRaw.label.trim() ? riskRaw.label : null;
  const riskId = typeof riskRaw.id === "string" && riskRaw.id.trim() ? riskRaw.id : `${id}-risk`;
  const severity = riskRaw.severity === 2 ? 2 : 3;
  if (!riskLabel) errors.push(issue("NO_RISK", "$.risk", "缺少那颗雷的标签"));

  const evidence: ResolvedSource[] = [];
  if (Array.isArray(value.evidence)) {
    for (const raw of value.evidence) {
      if (!isRecord(raw)) continue;
      const sourceId = typeof raw.sourceId === "string" ? raw.sourceId : "";
      const quote = typeof raw.quote === "string" ? raw.quote : "";
      const kind = raw.commentIndex === undefined ? "answer-summary" : "comment-summary";
      const ref: SourceRef = kind === "comment-summary"
        ? { kind, sourceId, commentIndex: Number(raw.commentIndex), quote }
        : { kind, sourceId, quote };
      const resolved = resolveSourceRef(ref, catalog);
      if (resolved) evidence.push(resolved);
    }
  }

  const options: BehaviorOption[] = [];
  const seenLabels = new Set<string>();
  const seenQuotes = new Set<string>();
  if (Array.isArray(value.options)) {
    for (const raw of value.options) {
      if (!isRecord(raw)) continue;
      const sourceId = typeof raw.sourceId === "string" ? raw.sourceId : "";
      const quote = typeof raw.quote === "string" ? raw.quote : "";
      const label = typeof raw.label === "string" ? raw.label.trim() : "";
      const resolved = resolveSourceRef({ kind: "answer-summary", sourceId, quote }, catalog);
      if (!resolved || !label || seenLabels.has(label) || seenQuotes.has(quote)) continue;
      seenLabels.add(label);
      seenQuotes.add(quote);
      options.push({
        id: typeof raw.id === "string" && raw.id.trim() ? raw.id : `${id}-o${options.length + 1}`,
        label,
        source: resolved,
      });
    }
  }
  const kept = options.slice(0, 3);
  const base = {
    id,
    timeLabel,
    opening: typeof value.opening === "string" ? value.opening : null,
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
      },
      report: OK,
    };
  }
  return {
    value: {
      ...base,
      mode: "choice",
      options: kept as unknown as PairOrTriple<BehaviorOption>,
      branches: null,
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
export function buildCoverage(
  bundle: JourneyBundle,
  visits: readonly StationVisit[],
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

    if (station) {
      risks.push({
        stationId: station.id,
        timeLabel: station.timeLabel,
        riskLabel: station.risk.label,
      });
    }

    if (visit.kind === "reading") {
      readingCount += 1;
      continue;
    }

    const entry: StationCoverage = {
      stationId: visit.stationId,
      timeLabel: visit.selection.timeLabel,
      optionLabel: visit.selection.optionLabel,
      riskLabel: station ? station.risk.label : "",
      defuses: null,
      reason: null,
      provenance: { ...visit.selection.provenance },
    };

    const chosen = station && station.mode === "choice"
      ? station.options.find((o) => o.id === visit.selection.optionId)
      : undefined;

    // 未找到对应选项 / 内容没标定 → 未评估，不计入（不冤枉用户）。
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

export function buildJourneyCompletion(
  bundle: JourneyBundle,
  visits: readonly StationVisit[],
  firstPart: CheckupContinuePayload,
  handoffConfirmed: boolean,
): JourneyCompletion | null {
  if (!handoffConfirmed) return null;
  if (visits.length !== bundle.stations.length) return null;
  for (let i = 0; i < bundle.stations.length; i++) {
    const station = bundle.stations[i];
    const visit = visits[i];
    if (!visit || visit.stationId !== station.id) return null;
    if (station.mode === "reading" && visit.kind !== "reading") return null;
    if (station.mode === "choice") {
      if (visit.kind !== "choice") return null;
      const chosen = station.options.find((o) => o.id === visit.selection.optionId);
      if (!chosen) return null;
      if (visit.selection.optionLabel !== chosen.label) return null;
      if (visit.selection.provenance.quote !== chosen.source.quote) return null;
      if (visit.selection.branch && !station.branches?.some((b) => b.id === visit.selection.branch?.id)) return null;
    }
  }
  // 新建实例，不共享可变 state 引用。
  const clonedVisits: StationVisit[] = visits.map((v) =>
    v.kind === "choice"
      ? {
          kind: "choice",
          stationId: v.stationId,
          selection: {
            ...v.selection,
            provenance: { ...v.selection.provenance },
            branch: v.selection.branch ? { ...v.selection.branch, support: [...v.selection.branch.support] } : null,
          },
        }
      : {
          kind: "reading",
          stationId: v.stationId,
          timeLabel: v.timeLabel,
          reason: v.reason,
          evidence: [...v.evidence],
          observedBehavior: v.observedBehavior ? { ...v.observedBehavior, source: { ...v.observedBehavior.source } } : null,
        },
  );
  return {
    schemaVersion: 2,
    journeyId: bundle.id,
    sessionId: bundle.sessionId,
    contentLocale: bundle.contentLocale,
    firstPart: { ...firstPart },
    actualStationCount: bundle.stations.length,
    visits: clonedVisits,
    selections: selectionsOf(clonedVisits),
    // 与 visits 同源产出：不事后回查，避免两处各判一次。
    coverage: buildCoverage(bundle, clonedVisits),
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
): JourneyState {
  return {
    schemaVersion: 1,
    sessionId: bundle.sessionId,
    journeyId: bundle.id,
    // 减少动效：直接显示本站全部文本与选项，进入 await（§18.3）。
    phase: reducedMotion
      ? (bundle.stations[0] ? awaitPhaseFor(bundle.stations[0]) : "handoff")
      : "intro",
    phaseToken: 0,
    stationIndex: 0,
    visibleChars: 0,
    revealStep: 0,
    visits: [],
    pendingChoice: null,
    choiceDrafts: {},
    handoffConfirmed: false,
    reducedMotion,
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
  if (state.pendingChoice) {
    visits = [...visits, { kind: "choice", stationId: station.id, selection: state.pendingChoice }];
  }
  const isLast = state.stationIndex >= bundle.stations.length - 1;
  return next(state, {
    visits,
    pendingChoice: null,
    phase: isLast ? "handoff" : "station_exit",
    visibleChars: 0,
    revealStep: 0,
  });
}

export function journeyReducer(
  state: JourneyState,
  event: JourneyEvent,
  bundle: JourneyBundle,
): JourneyState {
  if (event.type === "RESET") return initialJourneyState(bundle, state.reducedMotion);
  if (!identityMatches(event, state, bundle)) return state;
  const station = currentStation(bundle, state);
  if (!station) return state;

  if (event.type === "BACK") {
    if (state.phase === "closing") return state;
    // Withdraw the current confirmation, retaining its highlight; otherwise revisit the previous station.
    const revisitCurrent = Boolean(state.pendingChoice) || state.visits.some(v => v.stationId === station.id);
    const target = revisitCurrent ? state.stationIndex : state.stationIndex - 1;
    if (target < 0) return state; // The parent returns from station one to the three questions.
    const previous = bundle.stations[target];
    const earlierIds = new Set(bundle.stations.slice(0, target).map(s => s.id));
    const choiceDrafts = { ...state.choiceDrafts };
    for (const visit of state.visits) {
      if (visit.kind === "choice" && choiceDrafts[visit.stationId] === undefined) {
        choiceDrafts[visit.stationId] = visit.selection.optionId;
      }
    }
    if (state.pendingChoice) choiceDrafts[state.pendingChoice.stationId] = state.pendingChoice.optionId;
    return next(state, {
      stationIndex: target, phase: awaitPhaseFor(previous),
      visits: state.visits.filter(v => earlierIds.has(v.stationId)),
      pendingChoice: null, choiceDrafts, handoffConfirmed: false,
      visibleChars: 0, revealStep: journeyRevealSteps(previous).length,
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
      if (state.pendingChoice || event.type !== "CHOOSE" || station.mode !== "choice") return state;
      const chosen = station.options.find((o) => o.id === event.optionId);
      if (!chosen) return state;
      const branch = station.branches?.find((b) => b.optionId === chosen.id) || null;
      const selection: StationSelection = {
        stationId: station.id,
        timeLabel: station.timeLabel,
        optionId: chosen.id,
        optionLabel: chosen.label,
        provenance: { ...chosen.source },
        branch: branch ? { ...branch, support: [...branch.support] } : null,
      };
      return next(state, {
        pendingChoice: selection,
        choiceDrafts: { ...state.choiceDrafts, [station.id]: chosen.id },
        phase: "choice_exit",
      });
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
      };
      const withVisit = { ...state, visits: [...state.visits, visit] };
      const isLast = state.stationIndex >= bundle.stations.length - 1;
      return next(withVisit, { phase: isLast ? "handoff" : "station_exit", visibleChars: 0, revealStep: 0 });
    }

    case "choice_exit":
      return event.type === "PHASE_ELAPSED" ? next(state, { phase: "receipt" }) : state;

    case "receipt":
      if (event.type !== "PHASE_ELAPSED") return state;
      // 无 D 的站也要在离开前把 pendingChoice 落成唯一一次 visit，
      // 否则 buildJourneyCompletion 会因 visits 不足而拒绝收尾。
      if (state.pendingChoice?.branch) return next(state, { phase: "branch_gap" });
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
      const nextIndex = state.stationIndex + 1;
      if (nextIndex >= bundle.stations.length) return next(state, { phase: "handoff" });
      return next(state, { phase: "reveal", stationIndex: nextIndex, visibleChars: 0, revealStep: 0 });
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

export function validateLockedBundle(value: unknown, expected: BundleExpectation): Parsed<JourneyBundle> {
  return validateJourneyBundle(value, expected);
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
