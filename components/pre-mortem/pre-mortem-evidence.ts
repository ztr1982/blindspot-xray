import {
  getLocalizedPresetData,
  getPresetFactBench,
  matchPresetSandboxRoute,
} from "../xray/xray-flagship-mock";
import type { FactBenchExternalSource, Locale, XRayAnswerNode } from "../xray/xray-types";
import { isMeaningfulZhihuComment } from "../xray/xray-source-signals";
import type {
  CostEvidenceKind,
  CostEvidenceRef,
  EvidenceRef,
  PreMortemMilestone,
  PreMortemRisk,
  PreMortemScenarioContent,
  PreMortemScenarioId,
  ResolvedCostEvidence,
  ResolvedEvidence,
  ResolvedMilestone,
  RiskReading,
  SelfCheckQuestion,
  SelfCheckSelection,
} from "./pre-mortem-types";

/* ────────────────────────────────────────────────────────────
   1. 净化（只作用于模型生成的文案；知乎逐字引文绝不经过这里）
   ──────────────────────────────────────────────────────────── */

const NEUTRAL_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/原文/g, "原回答"],
  [/全文/g, "摘要"],
  [/证伪/g, "对照"],
  [/虚假/g, "存在差异"],
  [/节点/g, "阶段"],
  [/L3\s*高权威/gi, ""],
  [/水军/g, "推广账号"],
  [/骗子/g, "夸大宣传"],
  [/广告/g, "推广内容"],
  [/软文/g, "推广内容"],
  [/割韭菜/g, "过度营销"],
  [/打脸/g, "出现反差"],
  [/翻车/g, "偏离预期"],
  [/AI\s*替你做决定/gi, "由你自己判断"],
  [/AI\s*裁决谁对谁错/gi, "只呈现条件冲突"],
];

/** 只对模型新生成的展示文案使用；不得用于 quote / authorName / commentSnippet。 */
export function sanitizeModelText(raw: string): string {
  if (typeof raw !== "string" || !raw) return "";
  let next = raw;
  for (let i = 0; i < NEUTRAL_REPLACEMENTS.length; i++) {
    next = next.replace(NEUTRAL_REPLACEMENTS[i][0], NEUTRAL_REPLACEMENTS[i][1]);
  }
  return next.replace(/\s{2,}/g, " ").trim();
}

/* ────────────────────────────────────────────────────────────
   2. 逐字校验（L2）
   ──────────────────────────────────────────────────────────── */

const TRAILING_PUNCT = "。！？；;，,、”」』\"’'…．. ";

function firstSentence(text: string, maxLen = 120): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  let end = trimmed.length;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "。" || ch === "！" || ch === "？" || ch === "；" || ch === "\n") {
      end = i + 1;
      break;
    }
  }
  return trimmed.slice(0, Math.min(end, maxLen)).trim();
}

/**
 * 把作者写的 quote 尽可能「还原」成一个真实存在于 summary 里的连续片段。
 * 返回 null 表示还原失败，该条证据必须丢弃（绝不改写原文凑上去）。
 */
export function matchVerbatim(haystack: string, quote: string): string | null {
  if (typeof haystack !== "string" || !haystack) return null;
  const needle = typeof quote === "string" ? quote.trim() : "";
  if (!needle) return null;
  if (haystack.includes(needle)) return needle;

  // 容错 1：逐步剥掉尾部标点与空白
  let end = needle.length;
  while (end > 4 && TRAILING_PUNCT.includes(needle[end - 1])) {
    end -= 1;
    const candidate = needle.slice(0, end);
    if (haystack.includes(candidate)) return candidate;
  }

  // 容错 2：只取第一句
  const sentence = firstSentence(needle);
  if (sentence.length >= 6 && haystack.includes(sentence)) return sentence;

  // 容错 3：从引文里找最长可命中前缀（≥10 字才接受，避免退化成无意义碎片）
  const limit = Math.min(needle.length, 90);
  for (let len = limit; len >= 10; len--) {
    const candidate = needle.slice(0, len);
    if (haystack.includes(candidate)) return candidate;
  }
  return null;
}

function findNode(
  nodes: readonly XRayAnswerNode[],
  sourceNodeId: string,
): XRayAnswerNode | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === sourceNodeId) return nodes[i];
  }
  return null;
}

/**
 * 严格评论引用（§4.6 修复 1 / 修复 3）：
 * - 指定下标或指定片段时，只在该引用上逐字校验；**失败即返回 null，绝不换另一条顶上**。
 * - 回答摘要与评论摘要分别校验：评论片段只对评论文本比对，不混用回答摘要的 matchVerbatim。
 * - 既未指定下标也未指定片段时，仅取第一条有实质内容的评论作为「附带评论」，
 *   不再无条件退到 list[0]（那会展示无关评论）。
 */
export function pickComment(
  node: XRayAnswerNode,
  commentIndex: number | undefined,
  quote: string | null,
): { index: number; snippet: string } | null {
  const list = node.selectedComments || [];
  const hasIndex = typeof commentIndex === "number" && Number.isInteger(commentIndex);
  const hasQuote = typeof quote === "string" && quote.trim().length > 0;

  if (hasIndex) {
    const index = commentIndex as number;
    if (index < 0 || index >= list.length) return null;
    const snippet = list[index].snippet;
    if (hasQuote && !snippet.includes((quote as string).trim())) return null;
    return { index, snippet };
  }

  if (hasQuote) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].snippet.includes((quote as string).trim())) return { index: i, snippet: list[i].snippet };
    }
    return null;
  }

  for (let i = 0; i < list.length; i++) {
    if (isMeaningfulZhihuComment(list[i].snippet)) return { index: i, snippet: list[i].snippet };
  }
  return null;
}

function findExternal(
  sources: readonly FactBenchExternalSource[],
  externalSourceId: string | undefined,
  externalQuote: string | undefined,
): { source: FactBenchExternalSource; quote: string } | null {
  if (!externalSourceId) return null;
  for (let i = 0; i < sources.length; i++) {
    if (sources[i].id !== externalSourceId) continue;
    const source = sources[i];
    const matched = externalQuote ? matchVerbatim(source.summary, externalQuote) : null;
    if (!matched) return null;
    return { source, quote: matched };
  }
  return null;
}

export interface ResolveReport {
  milestones: ResolvedMilestone[];
  /** 主证据未通过 L2 被丢弃的站点数 */
  droppedEvidenceCount: number;
  /** 代价侧显式兜底（kind="none" 或素材未命中）的站点数 */
  costFallbacks: number;
}

function resolveEvidence(
  ref: EvidenceRef,
  nodes: readonly XRayAnswerNode[],
  externals: readonly FactBenchExternalSource[],
): ResolvedEvidence | null {
  const node = findNode(nodes, ref.sourceNodeId);
  if (!node) return null;
  const matched = matchVerbatim(node.summary, ref.quote);
  if (!matched) return null;
  const ext = findExternal(externals, ref.externalSourceId, ref.externalQuote);
  const comment = pickComment(node, ref.commentIndex, null);
  return {
    sourceTitle: node.sourceTitle ?? null,
    authorName: node.authorName ?? null,
    voteupCount: node.voteupCount ?? null,
    url: node.url,
    quote: matched,
    commentSnippet: comment ? comment.snippet : null,
    externalTitle: ext ? ext.source.title : null,
    externalHost: ext ? ext.source.host : null,
    externalUrl: ext ? ext.source.url : null,
    externalQuote: ext ? ext.quote : null,
    externalPublishedLabel: ext ? ext.source.publishedLabel : null,
  };
}

const COST_LABEL: Record<CostEvidenceKind, { zh: string; en: string }> = {
  "low-vote-answer": { zh: "代价侧 · 同题另一种结局", en: "Cost side · another ending" },
  comment: { zh: "代价侧 · 精选评论里的经历", en: "Cost side · from selected comments" },
  external: { zh: "代价侧 · 站外事实", en: "Cost side · external fact" },
  none: { zh: "本阶段未取得代价侧证言", en: "No cost-side testimony for this stage" },
};

export function resolveCostEvidence(
  ref: CostEvidenceRef | undefined,
  nodes: readonly XRayAnswerNode[],
  externals: readonly FactBenchExternalSource[],
  isEn: boolean,
): ResolvedCostEvidence {
  const labelOf = (kind: CostEvidenceKind): string =>
    isEn ? COST_LABEL[kind].en : COST_LABEL[kind].zh;
  if (!ref || ref.kind === "none") {
    return {
      kind: "none",
      label: labelOf("none"),
      authorName: null,
      voteupCount: null,
      url: null,
      quote: null,
      note: ref?.note ? (isEn ? ref.note.en : ref.note.zh) : null,
    };
  }

  if (ref.kind === "comment") {
    const node = ref.sourceNodeId ? findNode(nodes, ref.sourceNodeId) : null;
    // 评论片段只对评论文本逐字校验（不再拿回答摘要 matchVerbatim 混用）；
    // 指定引用失败 → 隐藏该条，绝不换另一条评论顶上。
    const comment = node ? pickComment(node, ref.commentIndex, ref.quote ?? null) : null;
    if (node && comment) {
      return {
        kind: "comment",
        label: labelOf("comment"),
        // §4.6 修复 2：评论数据本身没有作者与赞数，绝不继承父回答。
        authorName: null,
        voteupCount: null,
        url: node.url,
        quote: comment.snippet,
        note: null,
      };
    }
    return {
      kind: "none",
      label: labelOf("none"),
      authorName: null,
      voteupCount: null,
      url: null,
      quote: null,
      note: null,
    };
  }

  if (ref.kind === "external") {
    const ext = findExternal(externals, ref.externalSourceId, ref.externalQuote);
    if (ext) {
      return {
        kind: "external",
        label: labelOf("external"),
        authorName: null,
        voteupCount: null,
        url: ext.source.url,
        quote: ext.quote,
        note: null,
      };
    }
    return {
      kind: "none",
      label: labelOf("none"),
      authorName: null,
      voteupCount: null,
      url: null,
      quote: null,
      note: null,
    };
  }

  // low-vote-answer
  const node = ref.sourceNodeId ? findNode(nodes, ref.sourceNodeId) : null;
  const matched = node && ref.quote ? matchVerbatim(node.summary, ref.quote) : null;
  if (node && matched) {
    return {
      kind: "low-vote-answer",
      label: labelOf("low-vote-answer"),
      authorName: node.authorName ?? null,
      voteupCount: node.voteupCount ?? null,
      url: node.url,
      quote: matched,
      note: null,
    };
  }
  return {
    kind: "none",
    label: labelOf("none"),
    authorName: null,
    voteupCount: null,
    url: null,
    quote: null,
    note: null,
  };
}

/* ────────────────────────────────────────────────────────────
   3. 组装：内容 + 真实数据 → 可渲染的里程碑
   ──────────────────────────────────────────────────────────── */

function pick(node: { zh: string; en: string }, isEn: boolean): string {
  return isEn ? node.en || node.zh : node.zh;
}

export function resolveScenario(
  content: PreMortemScenarioContent,
  locale: Locale,
): ResolveReport {
  const isEn = locale === "en";
  const sandbox = content.dataset ? null : getLocalizedPresetData(content.id, "zh");
  const bench = content.dataset ? null : getPresetFactBench(content.id, "zh");
  const nodes = content.dataset ? content.dataset.nodes : sandbox ? sandbox.nodes : [];
  const externals = content.dataset
    ? content.dataset.externals
    : bench
      ? bench.externalSources
      : [];

  let dropped = 0;
  let costFallbacks = 0;
  const milestones: ResolvedMilestone[] = [];

  for (let i = 0; i < content.milestones.length; i++) {
    const m: PreMortemMilestone = content.milestones[i];
    const evidence = resolveEvidence(m.evidence, nodes, externals);
    if (!evidence) dropped += 1;
    const cost = resolveCostEvidence(m.costEvidence, nodes, externals, isEn);
    if (cost.kind === "none") costFallbacks += 1;
    milestones.push({
      index: m.index,
      timeLabel: pick(m.timeLabel, isEn),
      collapseChain: pick(m.collapseChain, isEn),
      optimism: pick(m.optimism, isEn),
      risks: m.risks.map((r: PreMortemRisk) => ({
        id: r.id,
        label: pick(r.label, isEn),
        severity: r.severity,
        rationale: pick(r.rationale, isEn),
        dimension: r.dimension,
      })),
      evidence,
      costEvidence: cost,
    });
  }

  return { milestones, droppedEvidenceCount: dropped, costFallbacks };
}

/* ────────────────────────────────────────────────────────────
   4. 风险模型（二审已修：真死穴 = severity 3 且未防备）
   ──────────────────────────────────────────────────────────── */

export function riskKey(milestoneIndex: number, riskId: string): string {
  return "m" + milestoneIndex + ":" + riskId;
}

function factorOf(
  questions: readonly SelfCheckQuestion[],
  selection: SelfCheckSelection,
  dimension: string,
): number {
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (q.dimension !== dimension) continue;
    const chosenId = selection[q.dimension] || q.defaultOptionId;
    for (let j = 0; j < q.options.length; j++) {
      if (q.options[j].id === chosenId) {
        const value = q.options[j].selfFactor;
        return Number.isFinite(value) && value > 0 ? value : 1;
      }
    }
  }
  return 1;
}

export function computeRisk(
  milestones: readonly ResolvedMilestone[],
  questions: readonly SelfCheckQuestion[],
  selection: SelfCheckSelection,
  defused: ReadonlySet<string>,
): RiskReading {
  let numerator = 0;
  let denominator = 0;
  let total = 0;
  let defusedCount = 0;
  const fatalRiskIds: string[] = [];

  for (let i = 0; i < milestones.length; i++) {
    const m = milestones[i];
    for (let j = 0; j < m.risks.length; j++) {
      const risk = m.risks[j];
      const key = riskKey(m.index, risk.id);
      const factor = factorOf(questions, selection, risk.dimension);
      const guarded = defused.has(key);
      const weight = guarded ? 0 : 1;
      total += 1;
      if (guarded) defusedCount += 1;
      numerator += weight * risk.severity * factor;
      denominator += 3 * factor;
      if (!guarded && risk.severity === 3) fatalRiskIds.push(key);
    }
  }

  const raw = denominator > 0 ? (100 * numerator) / denominator : 0;
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const band: RiskReading["band"] =
    score < 25 ? "low" : score < 50 ? "guarded" : score < 75 ? "high" : "critical";

  return { score, defusedCount, totalCount: total, fatalRiskIds, band };
}

export function riskLabelOf(key: string, milestones: readonly ResolvedMilestone[]): string {
  const [prefix, riskId] = key.split(":");
  const index = Number(prefix.replace("m", ""));
  for (let i = 0; i < milestones.length; i++) {
    if (milestones[i].index !== index) continue;
    for (let j = 0; j < milestones[i].risks.length; j++) {
      if (milestones[i].risks[j].id === riskId) return milestones[i].risks[j].label;
    }
  }
  return "";
}

/* ────────────────────────────────────────────────────────────
   5. 归类：零模型。先复用主站匹配器，再走决定意图词表
   ──────────────────────────────────────────────────────────── */

const DECISION_KEYWORDS: ReadonlyArray<{
  id: PreMortemScenarioId;
  /** 强特征词：单独命中即足以归类（权重 2） */
  strong: ReadonlyArray<string>;
  /** 辅助词：需要与其它命中叠加（权重 1） */
  weak: ReadonlyArray<string>;
}> = [
  {
    id: "kaoyan_2026",
    strong: ["考研", "读研", "脱产", "二战", "三战", "备考"],
    weak: ["上岸", "初试", "复试", "研究生", "调剂", "考试"],
  },
  {
    id: "city_tier_2026",
    strong: ["回老家", "留一线", "北漂", "沪漂", "返乡", "回二线", "回三线"],
    weak: ["老家", "一线", "北上广", "小城市", "大城市", "直辖市"],
  },
  {
    id: "resign_2026",
    strong: ["裸辞", "辞职", "离职", "不干了"],
    weak: ["跳槽", "换工作", "骑驴找马", "待业", "空窗期", "递辞呈"],
  },
  {
    id: "house_buy_2026",
    strong: ["买房", "首付", "房贷", "上车"],
    weak: ["租房子", "房租", "月供", "六个钱包", "置换", "学区"],
  },
];

export interface ClassifyResult {
  presetId: PreMortemScenarioId | null;
  confidence: "high" | "low";
  /** 命中方式，便于界面明示 */
  via: "route-matcher" | "keyword" | "none";
}

export function classifyDecision(decision: string): ClassifyResult {
  const text = (decision || "").trim();
  if (text.length < 2) return { presetId: null, confidence: "low", via: "none" };

  const route = matchPresetSandboxRoute(text);
  if (route && route.startsWith("/xray/")) {
    const id = route.slice("/xray/".length) as PreMortemScenarioId;
    return { presetId: id, confidence: "high", via: "route-matcher" };
  }

  const lower = text.toLowerCase();
  let best: PreMortemScenarioId | null = null;
  let bestScore = 0;
  let runnerUp = 0;
  for (let i = 0; i < DECISION_KEYWORDS.length; i++) {
    const entry = DECISION_KEYWORDS[i];
    let score = 0;
    for (let j = 0; j < entry.strong.length; j++) {
      if (lower.indexOf(entry.strong[j]) !== -1) score += 2;
    }
    for (let j = 0; j < entry.weak.length; j++) {
      if (lower.indexOf(entry.weak[j]) !== -1) score += 1;
    }
    if (score > bestScore) {
      runnerUp = bestScore;
      bestScore = score;
      best = entry.id;
    } else if (score > runnerUp) {
      runnerUp = score;
    }
  }

  // 强特征词单独命中（score 2）且没有第二个题材咬住，即可归入；否则需明显胜出。
  if (best && bestScore >= 2 && bestScore > runnerUp) {
    return { presetId: best, confidence: "high", via: "keyword" };
  }
  return { presetId: null, confidence: "low", via: "none" };
}

/* ────────────────────────────────────────────────────────────
   6. 卡片元信息
   ──────────────────────────────────────────────────────────── */

export interface ScenarioCardMeta {
  id: PreMortemScenarioId;
  title: string;
  targetHref: string;
  timeLabels: string[];
  summaryCount: number;
  topAuthor: string | null;
  topVotes: number | null;
  riskCount: number;
}

export function buildCardMeta(
  id: PreMortemScenarioId,
  content: PreMortemScenarioContent,
  locale: Locale,
): ScenarioCardMeta {
  const isEn = locale === "en";
  const dataset = content.dataset ?? null;
  const sandbox = dataset ? null : getLocalizedPresetData(id, locale);
  const sourceNodes = dataset ? dataset.nodes : (getLocalizedPresetData(id, "zh")?.nodes ?? []);
  let topAuthor: string | null = null;
  let topVotes: number | null = null;
  for (let i = 0; i < sourceNodes.length; i++) {
    const votes = sourceNodes[i].voteupCount;
    if (typeof votes === "number" && (topVotes === null || votes > topVotes)) {
      topVotes = votes;
      topAuthor = sourceNodes[i].authorName ?? null;
    }
  }
  const title = dataset
    ? isEn
      ? dataset.title.en || dataset.title.zh
      : dataset.title.zh
    : sandbox
      ? sandbox.title
      : id;
  return {
    id,
    title,
    targetHref: "/xray/" + id,
    timeLabels: content.milestones.map((m) => (isEn ? m.timeLabel.en || m.timeLabel.zh : m.timeLabel.zh)),
    summaryCount: sourceNodes.length,
    topAuthor,
    topVotes,
    riskCount: content.milestones.length * 2,
  };
}

export function formatVotes(votes: number | null, isEn: boolean): string {
  if (typeof votes !== "number") return isEn ? "votes n/a" : "赞数未提供";
  return isEn ? votes + " upvotes" : votes + " 赞";
}

/* ────────────────────────────────────────────────────────────
   7. 第二部分共享引用层（§4.6）
   - resolveSourceRef：按 kind 精确定位，评论下标必须合法，失败即 null；
     作者与赞数只在同一回答上回填，评论固定为 null。
   - 两类来源分别校验、分别标注：展示文案由 COST_SOURCE_LABEL 区分，
     有作者赞数时回答摘要可追加「· 作者 · N 赞」，评论一律只标类型 + 链接。
   ──────────────────────────────────────────────────────────── */

export { resolveSourceRef } from "./journey-schema";
export type {
  ResolvedSource,
  SourceRef,
  SourceCatalog,
  SourceCatalogEntry,
} from "./journey-schema";

export const COST_SOURCE_LABEL = {
  "answer-summary": { zh: "知乎回答摘要", en: "Zhihu answer summary" },
  "comment-summary": { zh: "精选评论摘要", en: "Selected comment summary" },
} as const;

/** 展示规则（§4.6）：有作者赞数 → 「—— 知乎回答摘要 · 作者 · N 赞」；没有 → 「—— 知乎回答摘要」。 */
export function sourceCitationLabel(
  source: { kind: "answer-summary" | "comment-summary"; authorName: string | null; voteupCount: number | null },
  isEn: boolean,
): string {
  if (source.kind === "comment-summary") {
    return isEn ? COST_SOURCE_LABEL["comment-summary"].en : COST_SOURCE_LABEL["comment-summary"].zh;
  }
  const base = isEn ? COST_SOURCE_LABEL["answer-summary"].en : COST_SOURCE_LABEL["answer-summary"].zh;
  const author = source.authorName ? ` · ${source.authorName}` : "";
  const votes = typeof source.voteupCount === "number"
    ? (isEn ? ` · ${source.voteupCount} upvotes` : ` · ${source.voteupCount} 赞`)
    : "";
  return base + author + votes;
}
