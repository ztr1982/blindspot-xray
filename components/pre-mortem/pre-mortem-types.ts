/**
 * 事前验尸实验室 · 数据契约
 *
 * 设计约束（与审计报告 §7.3 一致）：
 * 1. 所有证据只存「引用」——sourceNodeId + 连续子串 quote，
 *    渲染时从已实证的预置数据里解析，未通过逐字校验的一律丢弃。
 * 2. 所有面向用户的自撰文案均为双语对象；知乎引文保持中文原样，不进 LocalizedText。
 * 3. 本文件不引入任何运行时依赖，可被客户端与服务端同时引用（只做 type 导入）。
 */

import type { FactBenchExternalSource, XRayAnswerNode } from "../xray/xray-types";

export type PreMortemScenarioId =
  | "kaoyan_2026"
  | "city_tier_2026"
  | "resign_2026"
  | "house_buy_2026";

/**
 * 自带数据集（路线 A）：
 * 与主站预置题库解耦的剧本，把抓取到的真实摘要固化在本模块内。
 * nodes / externals 复用主站类型，解析器无需改逻辑。
 */
export interface PreMortemDataset {
  title: LocalizedText;
  questionUrl: string;
  nodes: XRayAnswerNode[];
  externals: FactBenchExternalSource[];
}

/** 代价侧证言的取材档次；none 表示本阶段未取得，界面上必须显式说明，不得凑数。 */
export type CostEvidenceKind =
  | "low-vote-answer"
  | "comment"
  | "external"
  | "none";

/** 三道自问分别影响的维度，决定它放大哪一类雷。 */
export type SelfCheckDimension = "fund" | "discipline" | "stake";

export interface LocalizedText {
  zh: string;
  en: string;
}

export interface PreMortemRisk {
  id: string;
  /** 雷的标题，中文 ≤ 40 字 */
  label: LocalizedText;
  /** 3 = 死穴级，2 = 普通 */
  severity: 2 | 3;
  /** 为什么这一站会触发它，中文 ≤ 60 字 */
  rationale: LocalizedText;
  /** 哪一道自问会放大这颗雷 */
  dimension: SelfCheckDimension;
}

export interface EvidenceRef {
  /** 必须是四套预置数据中真实存在的 node id */
  sourceNodeId: string;
  /** 必须是对应 summary 的连续子串（逐字复制，不改写） */
  quote: string;
  /** selectedComments 的 0-based 下标；不填则取第一条有实质内容的评论 */
  commentIndex?: number;
  /** 站外来源 id（必须存在于对应 FactBench 的 externalSources） */
  externalSourceId?: string;
  /** 站外来源摘要中的连续子串 */
  externalQuote?: string;
}

export interface CostEvidenceRef {
  kind: CostEvidenceKind;
  sourceNodeId?: string;
  quote?: string;
  commentIndex?: number;
  externalSourceId?: string;
  externalQuote?: string;
  /** 兜底说明，仅 kind="none" 时使用 */
  note?: LocalizedText;
}

export interface PreMortemMilestone {
  /** 1 / 2 / 3，与时间线顺序一致 */
  index: 1 | 2 | 3;
  /** 自适应时间刻度，中文 ≤ 16 字 */
  timeLabel: LocalizedText;
  /** 这一步会怎么连锁失控，中文 ≤ 60 字 */
  collapseChain: LocalizedText;
  /** 「当初让你心动的预期」——我方撰写的诱因，不冒充任何答主 */
  optimism: LocalizedText;
  risks: [PreMortemRisk, PreMortemRisk];
  evidence: EvidenceRef;
  costEvidence: CostEvidenceRef;
}

export interface SelfCheckOption {
  id: string;
  label: LocalizedText;
  /** 0.85 缓解 / 1.0 中性 / 1.15 放大，作用于同 dimension 的雷 */
  selfFactor: number;
}

export interface SelfCheckQuestion {
  dimension: SelfCheckDimension;
  prompt: LocalizedText;
  options: SelfCheckOption[];
  defaultOptionId: string;
}

export interface PreMortemScenarioContent {
  id: PreMortemScenarioId;
  milestones: [PreMortemMilestone, PreMortemMilestone, PreMortemMilestone];
  selfChecks: [SelfCheckQuestion, SelfCheckQuestion, SelfCheckQuestion];
  /** 自带数据集；缺省时回落到主站预置题库（kaoyan / city_tier） */
  dataset?: PreMortemDataset;
}

/** 解析后的证据（已通过三级校验，可直接渲染） */
export interface ResolvedEvidence {
  sourceTitle: string | null;
  authorName: string | null;
  voteupCount: number | null;
  url: string;
  quote: string;
  commentSnippet: string | null;
  externalTitle: string | null;
  externalHost: string | null;
  externalUrl: string | null;
  externalQuote: string | null;
  externalPublishedLabel: string | null;
}

export interface ResolvedCostEvidence {
  kind: CostEvidenceKind;
  label: string;
  authorName: string | null;
  voteupCount: number | null;
  url: string | null;
  quote: string | null;
  note: string | null;
}

export interface ResolvedMilestone {
  index: 1 | 2 | 3;
  timeLabel: string;
  collapseChain: string;
  optimism: string;
  risks: Array<{
    id: string;
    label: string;
    severity: 2 | 3;
    rationale: string;
    dimension: SelfCheckDimension;
  }>;
  evidence: ResolvedEvidence | null;
  costEvidence: ResolvedCostEvidence;
}

/** 仪表读数 */
export interface RiskReading {
  /** 0–100 整数 */
  score: number;
  /** 已防备的雷数 */
  defusedCount: number;
  totalCount: number;
  /** 未防备且 severity=3 的雷 */
  fatalRiskIds: string[];
  band: "low" | "guarded" | "high" | "critical";
}

/** 用户在自问屏的选择 */
export type SelfCheckSelection = Record<string, string>;

/* ── 实时链路（服务端 → 客户端）的响应类型 ── */

export interface PreMortemAskResult {
  answer: string;
  followUp: string | null;
  disclaimer: string;
}

export interface PreMortemLivePlan {
  kind: "plan";
  degraded: "search_empty" | "search_failed" | null;
  sourceCount: number;
  droppedEvidenceCount: number;
  milestones: ResolvedMilestone[];
  title: string;
  questionUrl: string | null;
}

export interface PreMortemErrorPayload {
  error: string;
  message: string;
}

