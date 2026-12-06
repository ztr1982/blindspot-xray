import {
  getLocalizedPresetData,
  matchPresetSandboxRoute,
} from "../xray/xray-flagship-mock";
import type { FactBenchExternalSource, Locale, XRayAnswerNode } from "../xray/xray-types";
import { isMeaningfulZhihuComment } from "../xray/xray-source-signals";
import type {
  CostEvidenceKind,
  CostEvidenceRef,
  PreMortemScenarioContent,
  PreMortemScenarioId,
  ResolvedCostEvidence,
} from "./pre-mortem-types";

/* ────────────────────────────────────────────────────────────
   1. 逐字校验（L2）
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
   2. 归类：零模型。先复用主站匹配器，再走决定意图词表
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
   3. 卡片元信息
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

/* ────────────────────────────────────────────────────────────
   4. 第二部分共享引用层（§4.6）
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
