/**
 * 决策推演 · 第二部分：数据契约与运行时校验（§10 / §16.2）
 *
 * 纯 TypeScript：无 React、无 Node、无网络、无 DOM。所有外部输入从 unknown 解析，
 * 错误一律返回结构化 ValidationReport，绝不 throw 到 UI。
 * 术语与边界以 docs/决策推演_第二部分_方案书_2026-11-30.md v3 为准。
 */

import {
  isBranchChoiceId,
  type BranchChoiceId,
  type CheckupContinuePayload,
  type CheckupFamily,
  type CheckupLocale,
  type Polarity,
} from "./checkup-schema";

/* ────────────────────────── §10.1 入口 ────────────────────────── */

export interface AnswerSnapshot {
  prompt: string;
  optionId: string;
  option: string;
  index: number;
  polarity: Polarity | null;
}

export interface CheckupQ2Snapshot {
  contextSnapshotId?: string;
  sessionId: string;
  decision: string;
  family: CheckupFamily;
  /** 来自 pack.locale，不是当前 UI 语言。 */
  contentLocale: CheckupLocale;
  q1: AnswerSnapshot;
  q2: AnswerSnapshot;
  checkupAnswers?: readonly AnswerSnapshot[];
  /** 用户在第一部分末屏亲自点选的大方向（a / b / c / d）。 */
  chosenBranch?: BranchChoiceId;
  chosenBranchLabel?: string;
  otherBranchId?: BranchChoiceId;
  otherBranchLabel?: string;
  otherBranchLabels?: readonly string[];
  /** 来自「建议筛选」导入的处境条件摘要，喂给实时推演 AI 聚焦对应雷区。 */
  xrayContext?: string;
}

export interface JourneyRequest extends CheckupQ2Snapshot {
  requestId: string;
}

/* ────────────────────────── §10.2 来源、站与内容包 ────────────────────────── */

export type SourceRef =
  | { kind: "answer-summary"; sourceId: string; quote: string }
  | { kind: "comment-summary"; sourceId: string; commentIndex: number; quote: string };

export type ResolvedSource = SourceRef & {
  url: string;
  authorName: string | null;
  voteupCount: number | null;
};

export interface SourceCatalogEntry {
  sourceId: string;
  url: string;
  authorName: string | null;
  voteupCount: number | null;
  summary: string;
  comments: readonly string[];
}

export type SourceCatalog = Readonly<Record<string, SourceCatalogEntry>>;

export type ChipLevel = "wide" | "tight" | "depleted";
export type ChipKey = "runway" | "window" | "stamina";

export interface TrajectoryChips {
  runway: ChipLevel;
  window: ChipLevel;
  stamina: ChipLevel;
}

export interface ChipDelta {
  runway?: -1 | 0 | 1;
  window?: -1 | 0 | 1;
  stamina?: -1 | 0 | 1;
  addFlags?: readonly string[];
  removeFlags?: readonly string[];
}

export interface OptionRequirement {
  /** hard = 物理客观不可能(禁用); warning = 高危提醒(可点但显式警示)。缺省按 hard 处理。 */
  mode?: "hard" | "warning";
  minRunway?: ChipLevel;
  minWindow?: ChipLevel;
  minStamina?: ChipLevel;
  requiredFlags?: readonly string[];
  lockReasonZh: string;
  lockReasonEn: string;
}

export interface StationContextVariant {
  whenFlags?: readonly string[];
  whenAnyFlag?: readonly string[];
  opening?: string | null;
  optimism?: string;
  situation?: string;
  riskLabel?: string;
}

export interface LocalizedPair {
  zh: string;
  en: string;
}

export interface ConditionalEdge {
  when: OptionRequirement;
  nextStationId: string | null;
}

export interface CheckupEchoHint {
  whenFlags?: readonly string[];
  whenAnyFlag?: readonly string[];
  text: string;
}

export interface JourneyEntryRule {
  id: string;
  branches?: readonly BranchChoiceId[];
  q1Polarities?: readonly Polarity[];
  q2Polarities?: readonly Polarity[];
  entryStationId: string;
  initialChips: TrajectoryChips;
  initialFlags: readonly string[];
}

export interface OutcomeCondition {
  maxRunway?: ChipLevel;
  minRunway?: ChipLevel;
  maxWindow?: ChipLevel;
  minWindow?: ChipLevel;
  maxStamina?: ChipLevel;
  minStamina?: ChipLevel;
  requiredFlags?: readonly string[];
  excludedFlags?: readonly string[];
  visitedStationIds?: readonly string[];
}

export interface OutcomeSlice {
  id: string;
  title: string;
  summary: string;
  tag: string;
  foreshadowNote?: string | null;
  condition?: OutcomeCondition;
}

export interface BehaviorOption {
  id: string;
  /** 经审定的短概括；不等同于逐字 quote。 */
  label: string;
  source: ResolvedSource;
  /**
   * 该做法是否**直接针对本站那颗雷（severity=3）**做了准备。
   * 缺省 = 内容未标定，结论页记为「未评估」，不计入计数（不冤枉用户）。
   */
  defuses?: boolean;
  /** 一句判定理由，≤30 字；只在对账里出现。缺语言则回退中文。 */
  reason?: { zh: string; en: string };
  /** 这一应对策略可换取的定性回报或缓冲（严禁编造具体金额与百分比）。 */
  payoff?: { zh: string; en: string };
  /** 本步骤对局面三枚定性筹码及伏笔标记的影响。 */
  chipDelta?: ChipDelta;
  /** 高门槛因果锁：前置筹码/标记不足时置灰禁用并展示原因。 */
  requirement?: OptionRequirement;
  /** 分叉出边：指向下一个剧情站 ID；null 表示该边收束至结局；省略则按线性 stationIndex+1 推进。 */
  nextStationId?: string | null;
  /** 条件分叉出边（按状态命中优先级覆盖 nextStationId）。 */
  conditionalNext?: readonly ConditionalEdge[];
}

/** 一站的覆盖判定快照（由引擎产出，结论页只读）。 */
export interface StationCoverage {
  stationId: string;
  timeLabel: string;
  /** 用户实际点选的完整标签，不截断。 */
  optionLabel: string;
  /** 那一站屏上摆出的那颗雷。 */
  riskLabel: string;
  /** null = 内容缺标，记为未评估。 */
  defuses: boolean | null;
  reason: { zh: string; en: string } | null;
  /** 本步骤应对措施可换取的定性回报/缓冲或现实代价（不设数值臆测）。 */
  payoff?: { zh: string; en: string } | null;
  provenance: ResolvedSource;
}

export interface JourneyCoverage {
  /** 有选择且已标定的站数（只读站、缺标站都不计入）。 */
  counted: number;
  defused: number;
  /** 顺序 = visits 顺序。 */
  open: readonly StationCoverage[];
  unevaluated: readonly StationCoverage[];
  /** 全部 choice 站（defuses 为三态），结论页的对账行直接用它。 */
  all: readonly StationCoverage[];
  /** 全部站的雷（含只读站），全算过时并列展示用。 */
  risks: readonly { stationId: string; timeLabel: string; riskLabel: string }[];
  /** 只读站数，仅用于那句说明。 */
  readingCount: number;
}

export interface SupportedBranch {
  id: string;
  optionId: string;
  /** 我方写的条件式可能，不冒充引用。 */
  text: string;
  support: readonly ResolvedSource[];
}

export type PairOrTriple<T> = readonly [T, T] | readonly [T, T, T];

export interface StationBase {
  id: string;
  timeLabel: string;
  /** 图谱视觉分层列（1=起步，2=中段分叉，3=深水区/结算）。 */
  layer?: number;
  /** 图谱分支小标签（如「留一线线 / 返乡线」）。 */
  branchTag?: string | null;
  /** 来自第一部分三问回答的伏笔回响条件提示。 */
  checkupHints?: readonly CheckupEchoHint[];
  /** 按第一部分问答或前序状态动态切换本站文案，防止动机失忆穿帮。 */
  situationVariants?: readonly StationContextVariant[];
  /** 是否开放站内「写下我的打算」自由输入入口。 */
  allowCustomInput?: boolean;
  /** 条件式开场；A 复述由引擎按上一个真实选择插入。 */
  opening: string | null;
  optimism: string;
  situation: string;
  risk: { id: string; severity: 2 | 3; label: string };
  evidence: readonly ResolvedSource[];
}

export type JourneyStation = StationBase & (
  | {
      mode: "choice";
      options: PairOrTriple<BehaviorOption>;
      branches: readonly [SupportedBranch, SupportedBranch, SupportedBranch] | null;
    }
  | {
      mode: "reading";
      reason: "no-behavior" | "single-behavior";
      observedBehavior: BehaviorOption | null;
      nextStationId?: string | null;
    }
);

export interface JourneyBundle {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  /** 本地旗舰为 null；实时包必须匹配当前请求。 */
  requestId: string | null;
  contentLocale: CheckupLocale;
  origin: "flagship" | "live";
  quality: "complete" | "partial";
  stations: readonly JourneyStation[];
  degradations: readonly { code: string; stationId: string | null }[];
  /** linear=旧线性数组；dag=钻石收束型分叉图（所有可玩节点同样平铺在 stations 供核验）。 */
  topology?: "linear" | "dag";
  /** 典型单局步数上限（如钻石网单局通常走 3 站）。 */
  expectedDepth?: number;
  entryStationId?: string;
  entryRules?: readonly JourneyEntryRule[];
  endings?: readonly OutcomeSlice[];
  chipLabels?: Readonly<Record<ChipKey, string>>;
  /** 动态按步续演 / 自定义行动评估时的核验源目录句柄。 */
  sourceCatalog?: SourceCatalog;
}

/* ────────────────────────── §10.3 访问、选择与本期收尾 ────────────────────────── */

export interface StationSelection {
  stationId: string;
  timeLabel: string;
  optionId: string;
  optionLabel: string;
  /** 保留 sourceId、quote 及评论定位，不能只存 URL。 */
  provenance: ResolvedSource;
  branch: SupportedBranch | null;
  isCustom?: boolean;
  customText?: string;
  chipDeltaApplied?: ChipDelta;
  customDefuses?: boolean;
  customReason?: LocalizedPair;
  customPayoff?: LocalizedPair;
}

export function displaySelectionLabel(
  selection: Pick<StationSelection, "optionLabel" | "isCustom" | "customText">,
): string {
  if (selection.isCustom && typeof selection.customText === "string") {
    const full = selection.customText.trim();
    if (full) return full;
  }
  return selection.optionLabel;
}

export type StationVisit =
  | {
      kind: "choice";
      stationId: string;
      selection: StationSelection;
      chipsAfter?: TrajectoryChips;
      flagsAfter?: readonly string[];
    }
  | {
      kind: "reading";
      stationId: string;
      timeLabel: string;
      reason: "no-behavior" | "single-behavior";
      evidence: readonly ResolvedSource[];
      observedBehavior: BehaviorOption | null;
      chipsAfter?: TrajectoryChips;
      flagsAfter?: readonly string[];
    };

export interface NodeReplaySnapshot {
  visitsBefore: readonly StationVisit[];
  chipsBefore: TrajectoryChips;
  flagsBefore: readonly string[];
  choiceDrafts: Readonly<Record<string, string>>;
}

export interface JourneyCompletion {
  /** 完成快照版本：加 coverage 后为 2。注意 JourneyBundle / JourneyStreamEvent
   *  的 schemaVersion 是线上契约（校验里硬要求 1），**不要跟着改**。 */
  schemaVersion: 2;
  journeyId: string;
  sessionId: string;
  contentLocale: CheckupLocale;
  firstPart: CheckupContinuePayload;
  actualStationCount: number;
  visits: readonly StationVisit[];
  selections: readonly StationSelection[];
  /** 覆盖计数：结论页的全部依据都在这里，组件不再回查 bundle。 */
  coverage: JourneyCoverage;
  /** 多时间线局终结算卡片与回溯对比轨迹。 */
  outcomeSlice?: OutcomeSlice | null;
  initialChips?: TrajectoryChips;
  finalChips?: TrajectoryChips;
  finalFlags?: readonly string[];
  chipsTimeline?: readonly { stationId: string; timeLabel: string; chips: TrajectoryChips }[];
  runPathStationIds?: readonly string[];
  nodeSnapshots?: Readonly<Record<string, NodeReplaySnapshot>>;
}

export interface CompletedRunRecord {
  runId: string;
  chosenBranch?: BranchChoiceId;
  branchLabel?: string;
  endingId: string;
  endingTitle: string;
  endingTag: string;
  endingSummary: string;
  initialChips: TrajectoryChips;
  finalChips: TrajectoryChips;
  runPathStationIds: readonly string[];
  visits: readonly StationVisit[];
  coverage: JourneyCoverage;
  nodeSnapshots: Readonly<Record<string, NodeReplaySnapshot>>;
}

export type ClosingModel =
  | { kind: "completed"; completion: JourneyCompletion }
  | { kind: "questions-only"; reason: "template-unsupported"; firstPart: CheckupContinuePayload }
  | {
      kind: "insufficient";
      reason: "search-empty" | "quota" | "network" | "invalid-content" | "deadline";
    };

/* ────────────────────────── §17.2 流式事件 ────────────────────────── */

export type InsufficientReason = Extract<ClosingModel, { kind: "insufficient" }>["reason"];

export type JourneyEventData =
  | { type: "fallback_ready"; bundle: JourneyBundle }
  | { type: "ready"; bundle: JourneyBundle }
  | { type: "insufficient"; reason: InsufficientReason }
  | { type: "error"; code: string };

export type JourneyStreamEvent = JourneyEventData & {
  schemaVersion: 1;
  sessionId: string;
  requestId: string;
  contentLocale: CheckupLocale;
  seq: number;
};

/* ────────────────────────── 结构化错误报告 ────────────────────────── */

export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
  stationId?: string;
}

export interface ValidationReport {
  ok: boolean;
  errors: readonly ValidationIssue[];
}

export interface Parsed<T> {
  value: T | null;
  report: ValidationReport;
}

export function report(errors: readonly ValidationIssue[]): ValidationReport {
  return { ok: errors.length === 0, errors };
}

export const OK: ValidationReport = { ok: true, errors: [] };

function issue(code: string, path: string, message: string, stationId?: string): ValidationIssue {
  return stationId ? { code, path, message, stationId } : { code, path, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function str(value: unknown, path: string, errors: ValidationIssue[], max = 4000): string | null {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(issue("INVALID_STRING", path, "需要非空字符串"));
    return null;
  }
  if (value.length > max) {
    errors.push(issue("TOO_LONG", path, `超过 ${max} 字符`));
    return null;
  }
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string, errors: ValidationIssue[]): T | null {
  if (typeof value !== "string" || allowed.indexOf(value as T) === -1) {
    errors.push(issue("INVALID_ENUM", path, `必须是 ${allowed.join("|")}`));
    return null;
  }
  return value as T;
}

/* ────────────────────────── 来源解析（§4.6 / §16.2，共享给引用层） ────────────────────────── */

/**
 * 按 kind 精确定位。指定引用失败 = null = 该条隐藏，绝不换另一条顶上。
 * 评论不得继承回答的 authorName / voteupCount；回答的作者与赞数各自按有无回填。
 */
export function resolveSourceRef(ref: SourceRef, catalog: SourceCatalog): ResolvedSource | null {
  if (!isRecord(ref)) return null;
  const sourceId = typeof ref.sourceId === "string" ? ref.sourceId : "";
  const quote = typeof ref.quote === "string" ? ref.quote : "";
  const entry = catalog[sourceId];
  if (!entry || !quote || !entry.url) return null;

  if (ref.kind === "comment-summary") {
    const commentIndex = ref.commentIndex;
    if (!Number.isInteger(commentIndex) || (commentIndex as number) < 0) return null;
    const text = entry.comments[commentIndex as number];
    if (typeof text !== "string" || !text.includes(quote)) return null;
    return {
      kind: "comment-summary",
      sourceId,
      commentIndex: commentIndex as number,
      quote,
      url: entry.url,
      authorName: null,
      voteupCount: null,
    };
  }
  if (ref.kind !== "answer-summary") return null;
  if (!entry.summary.includes(quote)) return null;
  return {
    kind: "answer-summary",
    sourceId,
    quote,
    url: entry.url,
    authorName: entry.authorName,
    voteupCount: entry.voteupCount,
  };
}

export function parseSourceRef(value: unknown, path: string, errors: ValidationIssue[]): SourceRef | null {
  if (!isRecord(value)) {
    errors.push(issue("INVALID_SOURCE_REF", path, "需要对象"));
    return null;
  }
  const kind = oneOf(value.kind, ["answer-summary", "comment-summary"] as const, path + ".kind", errors);
  const sourceId = str(value.sourceId, path + ".sourceId", errors, 200);
  const quote = str(value.quote, path + ".quote", errors, 500);
  if (!kind || !sourceId || !quote) return null;
  if (kind === "comment-summary") {
    const commentIndex = value.commentIndex;
    if (!Number.isInteger(commentIndex) || (commentIndex as number) < 0) {
      errors.push(issue("INVALID_COMMENT_INDEX", path + ".commentIndex", "评论下标必须是合法非负整数"));
      return null;
    }
    return { kind, sourceId, commentIndex: commentIndex as number, quote };
  }
  return { kind, sourceId, quote };
}

/* ────────────────────────── 运行时校验：输入快照 / 包 / 事件 ────────────────────────── */

export function parseAnswerSnapshot(value: unknown, path: string, errors: ValidationIssue[]): AnswerSnapshot | null {
  if (!isRecord(value)) {
    errors.push(issue("INVALID_SNAPSHOT", path, "需要对象"));
    return null;
  }
  const prompt = str(value.prompt, path + ".prompt", errors, 200);
  const optionId = str(value.optionId, path + ".optionId", errors, 100);
  const option = str(value.option, path + ".option", errors, 100);
  const index = value.index;
  if (!Number.isInteger(index) || (index as number) < 0 || (index as number) > 4) {
    errors.push(issue("INVALID_INDEX", path + ".index", "选项下标必须落在 0–4"));
  }
  const polarity = value.polarity;
  if (polarity !== null && !["low", "mid", "high"].includes(polarity as string)) {
    errors.push(issue("INVALID_POLARITY", path + ".polarity", "极性必须是 low|mid|high|null"));
  }
  if (!prompt || !optionId || !option || !Number.isInteger(index)) return null;
  return { prompt, optionId, option, index: index as number, polarity: (polarity as Polarity | null) ?? null };
}

export function parseJourneyRequest(value: unknown): Parsed<JourneyRequest> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(value)) return { value: null, report: report([issue("INVALID_REQUEST", "$", "需要对象")]) };
  const sessionId = str(value.sessionId, "$.sessionId", errors, 100);
  const decision = str(value.decision, "$.decision", errors, 200);
  const family = oneOf(value.family, ["resource", "general"] as const, "$.family", errors);
  const contentLocale = oneOf(value.contentLocale, ["zh", "en"] as const, "$.contentLocale", errors);
  const requestId = str(value.requestId, "$.requestId", errors, 100);
  const q1 = parseAnswerSnapshot(value.q1, "$.q1", errors);
  const q2 = parseAnswerSnapshot(value.q2, "$.q2", errors);
  let checkupAnswers: AnswerSnapshot[] | undefined;
  if (Array.isArray(value.checkupAnswers)) {
    const parsedAll: AnswerSnapshot[] = [];
    for (let i = 0; i < value.checkupAnswers.length && i < 4; i += 1) {
      const parsed = parseAnswerSnapshot(value.checkupAnswers[i], `$.checkupAnswers[${i}]`, errors);
      if (parsed) parsedAll.push(parsed);
    }
    if (parsedAll.length >= 2) checkupAnswers = parsedAll;
  }
  const chosenBranch = isBranchChoiceId(value.chosenBranch) ? value.chosenBranch : undefined;
  const chosenBranchLabel = typeof value.chosenBranchLabel === "string" && value.chosenBranchLabel.trim()
    ? value.chosenBranchLabel.trim().slice(0, 60)
    : undefined;
  const otherBranchId = isBranchChoiceId(value.otherBranchId) ? value.otherBranchId : undefined;
  const otherBranchLabel = typeof value.otherBranchLabel === "string" && value.otherBranchLabel.trim()
    ? value.otherBranchLabel.trim().slice(0, 60)
    : undefined;
  const otherBranchLabels = Array.isArray(value.otherBranchLabels)
    ? value.otherBranchLabels
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 60))
        .slice(0, 3)
    : undefined;
  const xrayContext = typeof value.xrayContext === "string" && value.xrayContext.trim()
    ? value.xrayContext.trim().slice(0, 1200)
    : undefined;
  const contextSnapshotId = typeof value.contextSnapshotId === "string" && /^[a-f0-9]{48}$/.test(value.contextSnapshotId) ? value.contextSnapshotId : undefined;
  if (!sessionId || !decision || !family || !contentLocale || !requestId || !q1 || !q2 || errors.length) {
    return { value: null, report: report(errors.length ? errors : [issue("INCOMPLETE_REQUEST", "$", "字段缺失")]) };
  }
  return {
    value: {
      sessionId,
      decision,
      family,
      contentLocale,
      requestId,
      ...(contextSnapshotId ? { contextSnapshotId } : {}),
      q1,
      q2,
      ...(checkupAnswers ? { checkupAnswers } : {}),
      ...(chosenBranch ? { chosenBranch } : {}),
      ...(chosenBranchLabel ? { chosenBranchLabel } : {}),
      ...(otherBranchId ? { otherBranchId } : {}),
      ...(otherBranchLabel ? { otherBranchLabel } : {}),
      ...(otherBranchLabels && otherBranchLabels.length > 0 ? { otherBranchLabels } : {}),
      ...(xrayContext ? { xrayContext } : {}),
    },
    report: OK,
  };
}

function parseResolvedSource(value: unknown, path: string, errors: ValidationIssue[]): ResolvedSource | null {
  const ref = parseSourceRef(value, path, errors);
  if (!ref) return null;
  if (!isRecord(value)) return null;
  const url = str(value.url, path + ".url", errors, 1000);
  if (!url) return null;
  const authorName = value.authorName;
  const voteupCount = value.voteupCount;
  if (authorName !== null && typeof authorName !== "string") {
    errors.push(issue("INVALID_AUTHOR", path + ".authorName", "必须是字符串或 null"));
    return null;
  }
  if (voteupCount !== null && !(typeof voteupCount === "number" && Number.isFinite(voteupCount))) {
    errors.push(issue("INVALID_VOTES", path + ".voteupCount", "必须是有限数字或 null"));
    return null;
  }
  if (ref.kind === "comment-summary" && (authorName !== null || voteupCount !== null)) {
    errors.push(issue("COMMENT_INHERITS_META", path, "评论不得继承回答的作者与赞数"));
    return null;
  }
  const base = { url, authorName: authorName as string | null, voteupCount: voteupCount as number | null };
  return ref.kind === "comment-summary"
    ? { kind: "comment-summary", sourceId: ref.sourceId, commentIndex: ref.commentIndex, quote: ref.quote, ...base }
    : { kind: "answer-summary", sourceId: ref.sourceId, quote: ref.quote, ...base };
}

function parseChipLevel(value: unknown): ChipLevel | undefined {
  return value === "wide" || value === "tight" || value === "depleted" ? value : undefined;
}

function parseChipDelta(value: unknown): ChipDelta | undefined {
  if (!isRecord(value)) return undefined;
  const out: ChipDelta = {};
  const step = (v: unknown): -1 | 0 | 1 | undefined => (v === -1 || v === 0 || v === 1 ? v : undefined);
  const runway = step(value.runway);
  const window = step(value.window);
  const stamina = step(value.stamina);
  if (runway !== undefined) out.runway = runway;
  if (window !== undefined) out.window = window;
  if (stamina !== undefined) out.stamina = stamina;
  if (Array.isArray(value.addFlags)) {
    const flags = value.addFlags.filter((f): f is string => typeof f === "string" && f.trim().length > 0).slice(0, 6);
    if (flags.length > 0) out.addFlags = flags;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseOptionRequirement(value: unknown): OptionRequirement | undefined {
  if (!isRecord(value)) return undefined;
  const lockReasonZh = typeof value.lockReasonZh === "string" ? value.lockReasonZh.trim() : "";
  const lockReasonEn = typeof value.lockReasonEn === "string" ? value.lockReasonEn.trim() : lockReasonZh;
  if (!lockReasonZh) return undefined;
  const mode: "hard" | "warning" = value.mode === "warning" ? "warning" : "hard";
  const minRunway = parseChipLevel(value.minRunway);
  const minWindow = parseChipLevel(value.minWindow);
  const minStamina = parseChipLevel(value.minStamina);
  const requiredFlags = Array.isArray(value.requiredFlags)
    ? value.requiredFlags.filter((f): f is string => typeof f === "string" && f.trim().length > 0)
    : undefined;
  return {
    mode,
    ...(minRunway ? { minRunway } : {}),
    ...(minWindow ? { minWindow } : {}),
    ...(minStamina ? { minStamina } : {}),
    ...(requiredFlags && requiredFlags.length ? { requiredFlags } : {}),
    lockReasonZh,
    lockReasonEn: lockReasonEn || lockReasonZh,
  };
}

function parseStation(value: unknown, path: string, errors: ValidationIssue[]): JourneyStation | null {
  if (!isRecord(value)) {
    errors.push(issue("INVALID_STATION", path, "需要对象"));
    return null;
  }
  const id = str(value.id, path + ".id", errors, 100);
  const timeLabel = str(value.timeLabel, path + ".timeLabel", errors, 100);
  const optimism = typeof value.optimism === "string" ? value.optimism.trim().slice(0, 400) : "";
  const situation = str(value.situation, path + ".situation", errors, 400);
  const opening = value.opening === null ? null : str(value.opening, path + ".opening", errors, 400);
  if (!isRecord(value.risk)) {
    errors.push(issue("INVALID_RISK", path + ".risk", "需要对象"));
    return null;
  }
  const riskId = str(value.risk.id, path + ".risk.id", errors, 100);
  const riskLabel = str(value.risk.label, path + ".risk.label", errors, 200);
  const severity = value.risk.severity === 3 ? 3 : value.risk.severity === 2 ? 2 : null;
  if (severity === null) errors.push(issue("INVALID_SEVERITY", path + ".risk.severity", "必须是 2 或 3"));
  if (!Array.isArray(value.evidence)) {
    errors.push(issue("INVALID_EVIDENCE", path + ".evidence", "需要数组"));
    return null;
  }
  const evidence = value.evidence.map((e, i) => parseResolvedSource(e, `${path}.evidence[${i}]`, errors));
  const mode = oneOf(value.mode, ["choice", "reading"] as const, path + ".mode", errors);
  if (!id || !timeLabel || !situation || !riskId || !riskLabel || severity === null || !mode || errors.length) return null;
  const checkupHints = Array.isArray(value.checkupHints)
    ? value.checkupHints
        .filter((h): h is CheckupEchoHint => isRecord(h) && typeof h.text === "string" && h.text.trim().length > 0)
        .map((h) => ({
          ...(Array.isArray(h.whenFlags) ? { whenFlags: h.whenFlags.filter((f): f is string => typeof f === "string") } : {}),
          ...(Array.isArray(h.whenAnyFlag) ? { whenAnyFlag: h.whenAnyFlag.filter((f): f is string => typeof f === "string") } : {}),
          text: h.text.trim(),
        }))
    : undefined;
  const situationVariants = Array.isArray(value.situationVariants)
    ? value.situationVariants
        .filter((v): v is StationContextVariant => isRecord(v))
        .map((v) => ({
          ...(Array.isArray(v.whenFlags) ? { whenFlags: v.whenFlags.filter((f): f is string => typeof f === "string") } : {}),
          ...(Array.isArray(v.whenAnyFlag) ? { whenAnyFlag: v.whenAnyFlag.filter((f): f is string => typeof f === "string") } : {}),
          ...(v.opening === null || typeof v.opening === "string" ? { opening: v.opening } : {}),
          ...(typeof v.optimism === "string" && v.optimism.trim() ? { optimism: v.optimism.trim() } : {}),
          ...(typeof v.situation === "string" && v.situation.trim() ? { situation: v.situation.trim() } : {}),
          ...(typeof v.riskLabel === "string" && v.riskLabel.trim() ? { riskLabel: v.riskLabel.trim() } : {}),
        }))
    : undefined;
  const base: StationBase = {
    id, timeLabel, opening: opening as string | null, optimism, situation,
    risk: { id: riskId, severity, label: riskLabel },
    evidence: evidence.filter((e): e is ResolvedSource => e !== null),
    ...(typeof value.layer === "number" && Number.isInteger(value.layer) ? { layer: value.layer } : {}),
    ...(typeof value.branchTag === "string" && value.branchTag.trim() ? { branchTag: value.branchTag.trim() } : {}),
    ...(checkupHints && checkupHints.length > 0 ? { checkupHints } : {}),
    ...(situationVariants && situationVariants.length > 0 ? { situationVariants } : {}),
    ...(typeof value.allowCustomInput === "boolean" ? { allowCustomInput: value.allowCustomInput } : {}),
  };
  if (mode === "reading") {
    const reason = oneOf(value.reason, ["no-behavior", "single-behavior"] as const, path + ".reason", errors);
    let observedBehavior: BehaviorOption | null = null;
    if (value.observedBehavior !== null && value.observedBehavior !== undefined) {
      observedBehavior = parseBehaviorOption(value.observedBehavior, path + ".observedBehavior", errors);
    }
    if (!reason || errors.length) return null;
    const nextStationId = value.nextStationId === null || typeof value.nextStationId === "string" ? value.nextStationId : undefined;
    return {
      ...base,
      mode: "reading",
      reason,
      observedBehavior,
      ...(nextStationId !== undefined ? { nextStationId } : {}),
    };
  }
  if (!Array.isArray(value.options) || value.options.length < 2 || value.options.length > 3) {
    errors.push(issue("INVALID_OPTIONS", path + ".options", "交互站需要 2–3 个选项"));
    return null;
  }
  const options = value.options.map((o, i) => parseBehaviorOption(o, `${path}.options[${i}]`, errors));
  let branches: readonly [SupportedBranch, SupportedBranch, SupportedBranch] | null = null;
  if (value.branches !== null && value.branches !== undefined) {
    if (!Array.isArray(value.branches) || value.branches.length !== 3) {
      errors.push(issue("INVALID_BRANCHES", path + ".branches", "D 必须完整覆盖 3 支"));
    } else {
      const parsed = value.branches.map((b, i) => parseBranch(b, `${path}.branches[${i}]`, errors));
      if (parsed.every((b): b is SupportedBranch => b !== null)) {
        branches = parsed as [SupportedBranch, SupportedBranch, SupportedBranch];
      }
    }
  }
  if (options.some((o) => o === null) || errors.length) return null;
  const validOptions = options.filter((o): o is BehaviorOption => o !== null);
  return {
    ...base,
    mode: "choice",
    options: validOptions as unknown as PairOrTriple<BehaviorOption>,
    branches,
  };
}

function parseBehaviorOption(value: unknown, path: string, errors: ValidationIssue[]): BehaviorOption | null {
  if (!isRecord(value)) {
    errors.push(issue("INVALID_OPTION", path, "需要对象"));
    return null;
  }
  const id = str(value.id, path + ".id", errors, 100);
  const label = str(value.label, path + ".label", errors, 200);
  const source = parseResolvedSource(value.source, path + ".source", errors);
  if (!id || !label || !source || errors.length) return null;
  const out: BehaviorOption = { id, label, source };
  if (typeof value.defuses === "boolean") out.defuses = value.defuses;
  if (isRecord(value.reason) && typeof value.reason.zh === "string" && typeof value.reason.en === "string") {
    out.reason = { zh: value.reason.zh, en: value.reason.en };
  }
  if (isRecord(value.payoff) && typeof value.payoff.zh === "string" && typeof value.payoff.en === "string") {
    out.payoff = { zh: value.payoff.zh, en: value.payoff.en };
  }
  const chipDelta = parseChipDelta(value.chipDelta);
  if (chipDelta) out.chipDelta = chipDelta;
  const requirement = parseOptionRequirement(value.requirement);
  if (requirement) out.requirement = requirement;
  if (value.nextStationId === null || typeof value.nextStationId === "string") {
    out.nextStationId = value.nextStationId;
  }
  if (Array.isArray(value.conditionalNext)) {
    const edges: ConditionalEdge[] = [];
    for (const rawEdge of value.conditionalNext) {
      if (!isRecord(rawEdge)) continue;
      const when = parseOptionRequirement(rawEdge.when);
      const nextStationId = rawEdge.nextStationId === null || typeof rawEdge.nextStationId === "string" ? rawEdge.nextStationId : undefined;
      if (when && nextStationId !== undefined) edges.push({ when, nextStationId });
    }
    if (edges.length > 0) out.conditionalNext = edges;
  }
  return out;
}

function parseBranch(value: unknown, path: string, errors: ValidationIssue[]): SupportedBranch | null {
  if (!isRecord(value)) {
    errors.push(issue("INVALID_BRANCH", path, "需要对象"));
    return null;
  }
  const id = str(value.id, path + ".id", errors, 100);
  const optionId = str(value.optionId, path + ".optionId", errors, 100);
  const text = str(value.text, path + ".text", errors, 600);
  if (!Array.isArray(value.support) || value.support.length === 0) {
    errors.push(issue("INVALID_SUPPORT", path + ".support", "分支至少需要一条合格支持引用"));
    return null;
  }
  const support = value.support.map((s, i) => parseResolvedSource(s, `${path}.support[${i}]`, errors));
  if (!id || !optionId || !text || support.some((s) => s === null) || errors.length) return null;
  return { id, optionId, text, support: support.filter((s): s is ResolvedSource => s !== null) };
}

export interface BundleExpectation {
  sessionId: string;
  requestId: string | null;
  contentLocale: CheckupLocale;
  origin: "flagship" | "live";
}

export function validateJourneyBundle(value: unknown, expected: BundleExpectation): Parsed<JourneyBundle> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(value)) return { value: null, report: report([issue("INVALID_BUNDLE", "$", "需要对象")]) };
  if (value.schemaVersion !== 1) errors.push(issue("BAD_VERSION", "$.schemaVersion", "必须是 1"));
  const id = str(value.id, "$.id", errors, 100);
  const sessionId = str(value.sessionId, "$.sessionId", errors, 100);
  const requestId = value.requestId === null ? null : str(value.requestId, "$.requestId", errors, 100);
  const contentLocale = oneOf(value.contentLocale, ["zh", "en"] as const, "$.contentLocale", errors);
  const origin = oneOf(value.origin, ["flagship", "live"] as const, "$.origin", errors);
  const quality = oneOf(value.quality, ["complete", "partial"] as const, "$.quality", errors);
  if (sessionId !== expected.sessionId) errors.push(issue("SESSION_MISMATCH", "$.sessionId", "会话身份不匹配"));
  if (requestId !== expected.requestId) errors.push(issue("REQUEST_MISMATCH", "$.requestId", "请求身份不匹配"));
  if (contentLocale !== expected.contentLocale) errors.push(issue("LOCALE_MISMATCH", "$.contentLocale", "内容语言不匹配"));
  if (origin !== expected.origin) errors.push(issue("ORIGIN_MISMATCH", "$.origin", "包来源不匹配"));
  if (!Array.isArray(value.stations)) {
    errors.push(issue("INVALID_STATIONS", "$.stations", "需要数组"));
    return { value: null, report: report(errors) };
  }
  if (origin === "flagship" && (value.stations.length < 3 || value.stations.length > 16)) {
    errors.push(issue("FLAGSHIP_STATION_COUNT", "$.stations", "旗舰需含 3–16 站"));
  }
  if (origin === "live" && (value.stations.length < 1 || value.stations.length > 12)) {
    errors.push(issue("LIVE_STATION_COUNT", "$.stations", "实时档允许 1–12 站"));
  }
  const stations = value.stations.map((s, i) => parseStation(s, `$.stations[${i}]`, errors));
  const ids = new Set<string>();
  for (const s of stations) {
    if (!s) continue;
    if (ids.has(s.id)) errors.push(issue("DUPLICATE_STATION_ID", "$.stations", `站 ID 重复：${s.id}`, s.id));
    ids.add(s.id);
  }
  if (!Array.isArray(value.degradations)) errors.push(issue("INVALID_DEGRADATIONS", "$.degradations", "需要数组"));
  const degradations = Array.isArray(value.degradations)
    ? value.degradations.filter((d): d is { code: string; stationId: string | null } =>
        isRecord(d) && typeof d.code === "string" && (d.stationId === null || typeof d.stationId === "string"))
    : [];
  if (!id || !sessionId || !contentLocale || !origin || !quality || stations.some((s) => s === null) || errors.length) {
    return { value: null, report: report(errors) };
  }
  const outBundle: JourneyBundle = {
    schemaVersion: 1,
    id,
    sessionId,
    requestId,
    contentLocale,
    origin,
    quality,
    stations: stations.filter((s): s is JourneyStation => s !== null),
    degradations,
  };
  if (value.topology === "linear" || value.topology === "dag") outBundle.topology = value.topology;
  if (typeof value.expectedDepth === "number" && Number.isInteger(value.expectedDepth)) outBundle.expectedDepth = value.expectedDepth;
  if (typeof value.entryStationId === "string" && value.entryStationId.trim()) outBundle.entryStationId = value.entryStationId.trim();
  if (Array.isArray(value.entryRules)) outBundle.entryRules = value.entryRules as readonly JourneyEntryRule[];
  if (Array.isArray(value.endings)) outBundle.endings = value.endings as readonly OutcomeSlice[];
  if (isRecord(value.chipLabels)) outBundle.chipLabels = value.chipLabels as Readonly<Record<ChipKey, string>>;
  if (isRecord(value.sourceCatalog)) outBundle.sourceCatalog = value.sourceCatalog as SourceCatalog;
  return {
    value: outBundle,
    report: OK,
  };
}

export interface EventExpectation {
  sessionId: string;
  requestId: string;
  contentLocale: CheckupLocale;
  origin: "flagship" | "live";
  lastSeq: number;
}

export function validateJourneyEvent(value: unknown, expected: EventExpectation): Parsed<JourneyStreamEvent> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(value)) return { value: null, report: report([issue("INVALID_EVENT", "$", "需要对象")]) };
  if (value.schemaVersion !== 1) errors.push(issue("BAD_VERSION", "$.schemaVersion", "必须是 1"));
  const type = oneOf(value.type, ["fallback_ready", "ready", "insufficient", "error"] as const, "$.type", errors);
  const sessionId = str(value.sessionId, "$.sessionId", errors, 100);
  const requestId = str(value.requestId, "$.requestId", errors, 100);
  const contentLocale = oneOf(value.contentLocale, ["zh", "en"] as const, "$.contentLocale", errors);
  const seq = value.seq;
  if (!Number.isInteger(seq) || (seq as number) <= expected.lastSeq) {
    errors.push(issue("BAD_SEQ", "$.seq", "seq 必须严格单调递增"));
  }
  if (sessionId !== expected.sessionId) errors.push(issue("SESSION_MISMATCH", "$.sessionId", "会话身份不匹配"));
  if (requestId !== expected.requestId) errors.push(issue("REQUEST_MISMATCH", "$.requestId", "请求身份不匹配"));
  if (contentLocale !== expected.contentLocale) errors.push(issue("LOCALE_MISMATCH", "$.contentLocale", "内容语言不匹配"));

  let data: JourneyEventData | null = null;
  if (type === "fallback_ready" || type === "ready") {
    const parsed = validateJourneyBundle(value.bundle, {
      sessionId: expected.sessionId,
      requestId: expected.requestId,
      contentLocale: expected.contentLocale,
      origin: expected.origin,
    });
    errors.push(...parsed.report.errors);
    if (parsed.value) data = { type, bundle: parsed.value };
  } else if (type === "insufficient") {
    const reason = oneOf(value.reason, ["search-empty", "quota", "network", "invalid-content", "deadline"] as const, "$.reason", errors);
    if (reason) data = { type, reason };
  } else if (type === "error") {
    const code = str(value.code, "$.code", errors, 100);
    if (code) data = { type, code };
  }
  if (!type || !sessionId || !requestId || !contentLocale || !Number.isInteger(seq) || !data || errors.length) {
    return { value: null, report: report(errors) };
  }
  return {
    value: { ...(data as JourneyEventData), schemaVersion: 1, sessionId, requestId, contentLocale, seq: seq as number } as JourneyStreamEvent,
    report: OK,
  };
}

/* ────────────────────────── §18.2 站内阶段与合法事件 ────────────────────────── */

export type JourneyPhase =
  | "intro" | "reveal" | "await_choice" | "choice_exit" | "receipt"
  | "branch_gap" | "branch_reveal" | "branch_hold"
  | "station_exit" | "station_enter" | "await_read" | "handoff" | "closing";

export interface JourneyIdentity {
  sessionId: string;
  journeyId: string;
  stationId: string;
  phaseToken: number;
}

export type JourneyEvent =
  | ({ type: "PHASE_ELAPSED" } & JourneyIdentity)
  | ({ type: "TEXT_TICK" } & JourneyIdentity)
  | ({ type: "SKIP_TEXT" } & JourneyIdentity)
  | ({ type: "CHOOSE"; optionId: string; awaitLiveStep?: boolean } & JourneyIdentity)
  | ({
      type: "CHOOSE_CUSTOM";
      optionId: string;
      customText: string;
      customLabel: string;
      source: ResolvedSource;
      branchText: string;
      branchSupport: readonly ResolvedSource[];
      chipDelta?: ChipDelta;
      nextStationId?: string | null;
      customDefuses?: boolean;
      customReason?: LocalizedPair;
      customPayoff?: LocalizedPair;
      awaitLiveStep?: boolean;
    } & JourneyIdentity)
  | ({ type: "ACK_READ" } & JourneyIdentity)
  | ({ type: "CONFIRM_HANDOFF" } & JourneyIdentity)
  | ({ type: "BACK" } & JourneyIdentity)
  | ({
      type: "JUMP_TO_NODE";
      targetStationId: string;
      visitsBefore: readonly StationVisit[];
      chipsBefore: TrajectoryChips;
      flagsBefore: readonly string[];
      choiceDrafts?: Readonly<Record<string, string>>;
      seenStationIds?: readonly string[];
    } & Partial<JourneyIdentity>)
  | ({ type: "RESET"; seenStationIds?: readonly string[] } & Partial<JourneyIdentity>);

export interface JourneyState {
  schemaVersion: 1;
  sessionId: string;
  journeyId: string;
  phase: JourneyPhase;
  phaseToken: number;
  stationIndex: number;
  visibleChars: number;
  revealStep: number;
  visits: readonly StationVisit[];
  pendingChoice: StationSelection | null;
  /** Retained highlights only; completion still requires explicitly confirmed visits. */
  choiceDrafts: Readonly<Record<string, string>>;
  handoffConfirmed: boolean;
  reducedMotion: boolean;
  /** 局面三枚定性筹码（现金余地/回旋窗口/心神耗损）与伏笔标记 */
  chips: TrajectoryChips;
  flags: readonly string[];
  initialChips: TrajectoryChips;
  initialFlags: readonly string[];
  seenStationIds: readonly string[];
  /** 等待外部按步推演下一站或自定义行动评估中，锁定下一站推进 */
  pendingNextStationId?: string | null;
  /** 本步已预约动态按步续演，即使本地无预设下一站也先走 station_exit 等候结果 */
  pendingLiveStep?: boolean;
}

/* ────────────────────────── §17.2 SSE 纯解码器（跨块 / 心跳 / 尾帧 / 超限） ────────────────────────── */

export interface SsePushResult {
  accepted: readonly JourneyStreamEvent[];
  rejected: readonly ValidationIssue[];
  fatal: string | null;
}

/**
 * 无网络、无定时器的流式解码器。上游用 TextDecoder 流式解码后把字符串喂进来：
 * 覆盖跨帧 UTF-8 字节（由 TextDecoder 负责）、跨行/跨帧 JSON、心跳注释、
 * 最后不带换行的尾帧、格式错误、单事件 128KiB 与整条流 512KiB 上限。
 * seq 单调性与身份比对交给 validateJourneyEvent，不在解码器里另写一套。
 */
export class JourneySseDecoder {
  private buffer = "";
  private dataLines: string[] = [];
  private totalBytes = 0;
  private lastSeq = 0;
  private failed = false;

  constructor(private readonly expectation: Omit<EventExpectation, "lastSeq">) {}

  private takeEvent(raw: string): { event: JourneyStreamEvent | null; issues: readonly ValidationIssue[]; fatal: string | null } {
    const byteLength = new TextEncoder().encode(raw).length;
    if (byteLength > JOURNEY_CONSTANTS.MAX_EVENT_BYTES) {
      this.failed = true;
      return { event: null, issues: [], fatal: "EVENT_TOO_LARGE" };
    }
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch {
      return { event: null, issues: [{ code: "BAD_JSON", path: "$.data", message: "事件不是合法 JSON" }], fatal: null };
    }
    const result = validateJourneyEvent(parsed, { ...this.expectation, lastSeq: this.lastSeq });
    if (!result.value) return { event: null, issues: result.report.errors, fatal: null };
    this.lastSeq = result.value.seq;
    return { event: result.value, issues: [], fatal: null };
  }

  private flush(): { accepted: JourneyStreamEvent[]; rejected: ValidationIssue[]; fatal: string | null } {
    const accepted: JourneyStreamEvent[] = [];
    const rejected: ValidationIssue[] = [];
    if (this.dataLines.length === 0) return { accepted, rejected, fatal: null };
    const raw = this.dataLines.join("\n");
    this.dataLines = [];
    const out = this.takeEvent(raw);
    if (out.fatal) return { accepted, rejected, fatal: out.fatal };
    if (out.event) accepted.push(out.event);
    rejected.push(...out.issues);
    return { accepted, rejected, fatal: null };
  }

  push(chunk: string): SsePushResult {
    const accepted: JourneyStreamEvent[] = [];
    const rejected: ValidationIssue[] = [];
    if (this.failed) return { accepted, rejected, fatal: "DECODER_FAILED" };
    this.totalBytes += new TextEncoder().encode(chunk).length;
    if (this.totalBytes > JOURNEY_CONSTANTS.MAX_STREAM_BYTES) {
      this.failed = true;
      return { accepted, rejected, fatal: "STREAM_TOO_LARGE" };
    }
    this.buffer += chunk;
    let newline = this.buffer.indexOf("\n");
    while (newline !== -1) {
      const line = this.buffer.slice(0, newline).replace(/\r$/, "");
      this.buffer = this.buffer.slice(newline + 1);
      if (line === "") {
        const out = this.flush();
        accepted.push(...out.accepted);
        rejected.push(...out.rejected);
        if (out.fatal) return { accepted, rejected, fatal: out.fatal };
      } else if (line.startsWith(":")) {
        // 心跳注释，忽略
      } else if (line.startsWith("data:")) {
        this.dataLines.push(line.slice(5).replace(/^ /, ""));
      } else {
        rejected.push({ code: "BAD_SSE_LINE", path: "$.line", message: "无法识别的 SSE 行" });
      }
      newline = this.buffer.indexOf("\n");
    }
    return { accepted, rejected, fatal: null };
  }

  /** 尾帧没有换行时也要处理；返回是否还有未完成的 JSON（断流判定用）。 */
  finish(): SsePushResult & { truncated: boolean } {
    const accepted: JourneyStreamEvent[] = [];
    const rejected: ValidationIssue[] = [];
    if (this.failed) return { accepted, rejected, fatal: "DECODER_FAILED", truncated: false };
    if (this.buffer.trim()) {
      if (this.buffer.startsWith("data:")) this.dataLines.push(this.buffer.slice(5).replace(/^ /, ""));
      this.buffer = "";
    }
    const out = this.flush();
    accepted.push(...out.accepted);
    rejected.push(...out.rejected);
    return { accepted, rejected, fatal: out.fatal, truncated: this.dataLines.length > 0 };
  }
}

export const JOURNEY_CONSTANTS = {
  MAX_QUESTIONS: 3,
  ANSWERS_PER_QUESTION: 50,
  ANSWER_FETCH_CONCURRENCY: 2,
  MAX_SOURCE_CANDIDATES: 150,
  MAX_MODEL_SOURCES: 20,
  MAX_MODEL_SOURCE_CHARS: 24000,
  MAX_MODEL_SOURCE_CHARS_EACH: 1800,
  PREFETCH_WALL_TIMEOUT_MS: 35000,
  CONTINUE_GRACE_MS: 6000,
  EXIT_BUDGET_MS: 260,
  GLYPH_DURATION_MS: 120,
  STATION_ENTER_MS: 160,
  RECEIPT_MS: 900,
  BRANCH_GAP_MS: 500,
  BRANCH_REVEAL_MS: 160,
  PARENT_EXIT_MS: 140,
  INTRO_TOTAL_MS: 700,
  MAX_EVENT_BYTES: 128 * 1024,
  MAX_STREAM_BYTES: 512 * 1024,
} as const;
