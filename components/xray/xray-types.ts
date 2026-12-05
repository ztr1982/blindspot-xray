export type Locale = "zh" | "en";

export const MAX_XRAY_CANDIDATE_SOURCES = 30;
export const MAX_XRAY_NODES = 10;
export const MAX_XRAY_SLIDERS = 4;

export type SliderLevel = 0 | 1 | 2 | 3;

export type SliderLevelMap = Record<string, SliderLevel>;

export type SliderKind = "range" | "choice";

export interface CustomConditionLevel {
  label: string;
  position: number;
  matchedLevels: SliderLevel[];
  neighborLevels: SliderLevel[];
  explanation: string;
  userInput: string;
}

export type ConditionSelectionMap = Record<
  string,
  SliderLevel | SliderLevel[] | CustomConditionLevel | null
>;

export type XRayQuestionMode = "binary" | "multi_option" | "open_tips";

export type StanceTone =
  | "positive"
  | "caution"
  | "neutral"
  | "option_a"
  | "option_b"
  | "option_c"
  | "option_d"
  | "option_e";

export interface XRayStanceOption {
  id: string;
  label: string;
  tone: StanceTone;
}

/** 观点卡自身的取向：pro_a 支持第一个极侧 / pro_b 支持第二个极侧 / conditional 分处境 / none 不表态 */
export type XRayStanceDirection = "pro_a" | "pro_b" | "conditional" | "none";

export interface XRaySlider {
  id: string;
  label: string;
  shortLabel: string;
  levels: [string, string, string, string];
  defaultLevel: SliderLevel;
  kind?: SliderKind;
  defaultChoices?: SliderLevel[];
}

export interface NodeRequirement {
  sliderId: string;
  minLevel?: SliderLevel;
  allowedLevels?: SliderLevel[];
  evidence: string;
}

export type ExternalSourceCategory = "official" | "academic" | "docs" | "media";

export interface CircuitBreakerAlert {
  kind?: "context_shift" | "corroborated";
  badgeText: string;
  zhihuClaimSnippet: string;
  warningReason: string;
  sourceTitle: string;
  sourceHost: string;
  sourceUrl: string;
  sourceCategory?: ExternalSourceCategory;
  authorityLevel: 3 | 4 | 5;
  publishedYear: string;
}

export interface NodeCommentPulse {
  stance: string;
  snippet: string;
}

export interface XRayAnswerNode {
  sourceTitle?: string | null;
  sourceKind?: "answer" | "article";
  authorityLevel?: number | null;
  authorBadgeText?: string | null;
  editTime?: number | null;
  stanceId?: string;
  direction?: XRayStanceDirection;
  stanceEvidence?: string;
  id: string;
  shortClaim: string;
  displayClaim?: string;
  scenarioLabel?: string;
  sourceAnswerId?: string;
  keyPoints?: string[];
  summary: string;
  url: string;
  authorName: string | null;
  voteupCount: number | null;
  effortScore: number;
  requirements: NodeRequirement[];
  selectedComments: NodeCommentPulse[];
  commentNuanceIndices?: number[];
  promoCueQuote?: string;
  circuitBreaker?: CircuitBreakerAlert;
}

export interface XRayHookBet {
  id: string;
  label: string;
  sliderId: string;
  triggerLevel: SliderLevel;
  collapseReason: string;
}

export interface XRayHookCard {
  id: string;
  nodeId: string;
  baitQuote: string;
  revealBadge: string;
  hiddenBets: [XRayHookBet, XRayHookBet, XRayHookBet];
}

export interface XRayBlindSpot {
  id: string;
  missingCount: number;
  totalCount: number;
  title: string;
  detail: string;
  followUpTemplate: string;
  creatorPromptTemplate: string;
}

export interface XRaySandboxData {
  id: string;
  questionId: string;
  title: string;
  questionUrl: string;
  updatedAt: string;
  sampleLabel: string;
  questionMode?: XRayQuestionMode;
  stances?: XRayStanceOption[];
  sliders: XRaySlider[];
  nodes: XRayAnswerNode[];
  xrayHooks: XRayHookCard[];
  blindSpots: XRayBlindSpot[];
  /** 两侧观点覆盖不足时的如实提示；覆盖充足时为 null/缺省。绝不用于伪造平衡。 */
  coverageNotice?: string | null;
}

export interface HomeCaseCardMeta {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  sampleNote: string;
  ready: boolean;
  targetHref: string;
  sliderPreview: string[];
  circuitBreakerCount: number;
}

export interface EvaluatedRequirement {
  sliderId: string;
  sliderLabel: string;
  sliderShortLabel: string;
  kind: SliderKind;
  minLevel: SliderLevel;
  allowedLevels: SliderLevel[];
  requiredLabel: string;
  requirementText: string;
  currentLevel: SliderLevel;
  currentChoices?: SliderLevel[];
  currentLabel: string;
  passed: boolean;
  /** Unknown is neither a satisfied condition nor a mismatch. */
  unknown?: boolean;
  gap: number;
  evidence: string;
}

export interface EvaluatedNode {
  node: XRayAnswerNode;
  status: "fit" | "conflict";
  x: number;
  y: number;
  requirements: EvaluatedRequirement[];
  failedRequirements: EvaluatedRequirement[];
  passedRequirements: EvaluatedRequirement[];
  pendingRequirements?: EvaluatedRequirement[];
  totalGap: number;
  avgMargin: number;
  primaryConflictSliderId: string | null;
  primaryConflictShortLabel: string | null;
}

export interface TippingPoint {
  sliderId: string;
  sliderLabel: string;
  sliderShortLabel: string;
  kind: SliderKind;
  fromLevel: SliderLevel;
  toLevel: SliderLevel;
  toLevelLabel: string;
  actionText: string;
  delta: number;
  unlockedCount: number;
  unlockedNodeIds: string[];
}

export interface StanceSummaryItem {
  id: string;
  label: string;
  tone: StanceTone;
  fitCount: number;
  totalCount: number;
}

export interface ForceFieldEvaluation {
  evaluatedNodes: EvaluatedNode[];
  fitCount: number;
  conflictCount: number;
  pendingCount?: number;
  independentFitCount?: number;
  circuitBreakerCount: number;
  tippingPoint: TippingPoint | null;
  stanceSummary: StanceSummaryItem[];
  hasActiveCondition?: boolean;
}

export type ConditionVerdictKind = "empty" | "leading" | "tied" | "neutral_count";

export interface ConditionVerdictSummary {
  kind: ConditionVerdictKind;
  questionMode: XRayQuestionMode;
  conditionText: string | null;
  headline: string;
  subline: string | null;
  leadingStance?: StanceSummaryItem;
  tiedStances?: StanceSummaryItem[];
  topConflictDimensionLabel: string | null;
  anchorNode: EvaluatedNode | null;
}

export type XRayQuestionPreparation =
  | { kind: "decision"; query: string }
  | {
      kind: "suggestion";
      query: string;
      reason: string;
      question: string;
    };

export type XRayLoadPhase = "preparing" | "searching" | "analyzing" | "verifying";

export interface XRaySourcePreview {
  id: string;
  title: string;
  summary: string;
  url: string;
  authorName: string | null;
  voteupCount: number | null;
}

export type XRayAnalysisProgress =
  | { type: "stage"; phase: XRayLoadPhase }
  | { type: "sources"; title: string; sourceCount: number; sources: XRaySourcePreview[] }
  | { type: "stances"; stances: XRayStanceOption[] }
  | { type: "node"; node: XRayPreviewNode };

/** 流式预览卡：模型刚吐出这一张，还没做逐字核验，只用于提前上色。 */
export interface XRayPreviewNode {
  id: string;
  stanceId?: string;
  displayClaim: string;
}

export type XRayStreamEvent = XRayAnalysisProgress
  | { type: "suggestion"; preparation: Extract<XRayQuestionPreparation, {kind:"suggestion"}> }
  | { type: "done"; data: XRaySandboxData }
  | { type: "error"; error: string; message: string; status: number };

export type FactBenchVerdictType =
  | "corroborated"
  | "context_shift"
  | "no_hard_evidence";

export interface FactBenchExternalSource {
  id: string;
  title: string;
  summary: string;
  url: string;
  host: string;
  sourceCategory?: ExternalSourceCategory;
  authorityLevel: 3 | 4 | 5;
  editTime: number | null;
  publishedLabel: string | null;
}

export interface FactBenchItem {
  id: string;
  zhihuAssertion: string;
  matchedNodeIds: string[];
  verdictType: FactBenchVerdictType;
  externalSourceId?: string;
  externalQuote?: string;
  comparisonNote: string;
  followUpPrompt: string;
}

export interface NodeFactBenchEntry {
  nodeId: string;
  verdictType: FactBenchVerdictType;
  zhihuClaimSnippet: string;
  externalSourceId?: string;
  externalQuote?: string;
  comparisonNote: string;
  followUpPrompt: string;
}

export interface FactBenchResult {
  status: "ready" | "no_authoritative_sources" | "sources_only";
  items: FactBenchItem[];
  externalSources: FactBenchExternalSource[];
  nodeBenchById: Record<string, NodeFactBenchEntry>;
  nodeAlerts: Record<string, CircuitBreakerAlert>;
  checkedAt: string;
}
