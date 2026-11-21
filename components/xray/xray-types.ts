export type SliderLevel = 0 | 1 | 2 | 3;

export type SliderLevelMap = Record<string, SliderLevel>;

export interface XRaySlider {
  id: string;
  label: string;
  shortLabel: string;
  levels: [string, string, string, string];
  defaultLevel: SliderLevel;
}

export interface NodeRequirement {
  sliderId: string;
  minLevel: SliderLevel;
  evidence: string;
}

export interface CircuitBreakerAlert {
  badgeText: string;
  zhihuClaimSnippet: string;
  warningReason: string;
  sourceTitle: string;
  sourceHost: string;
  sourceUrl: string;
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
  id: string;
  shortClaim: string;
  summary: string;
  url: string;
  authorName: string | null;
  voteupCount: number | null;
  effortScore: number;
  requirements: NodeRequirement[];
  selectedComments: NodeCommentPulse[];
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
  sliders: XRaySlider[];
  nodes: XRayAnswerNode[];
  xrayHooks: XRayHookCard[];
  blindSpots: XRayBlindSpot[];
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
  minLevel: SliderLevel;
  requiredLabel: string;
  currentLevel: SliderLevel;
  currentLabel: string;
  passed: boolean;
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
  totalGap: number;
  avgMargin: number;
  primaryConflictSliderId: string | null;
  primaryConflictShortLabel: string | null;
}

export interface TippingPoint {
  sliderId: string;
  sliderLabel: string;
  sliderShortLabel: string;
  fromLevel: SliderLevel;
  toLevel: SliderLevel;
  toLevelLabel: string;
  delta: number;
  unlockedCount: number;
  unlockedNodeIds: string[];
}

export interface ForceFieldEvaluation {
  evaluatedNodes: EvaluatedNode[];
  fitCount: number;
  conflictCount: number;
  circuitBreakerCount: number;
  tippingPoint: TippingPoint | null;
}

export type XRayQuestionPreparation =
  | { kind: "decision"; query: string }
  | {
      kind: "suggestion";
      query: string;
      reason: string;
      question: string;
    };
