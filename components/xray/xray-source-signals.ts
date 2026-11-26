import type { XRayAnswerNode } from "./xray-types";

const COMMENT_FILLER_PHRASES = [
  "说到心坎里了",
  "一针见血",
  "醍醐灌顶",
  "受益匪浅",
  "人间清醒",
  "值得一看",
  "先马后看",
  "说到心坎",
  "太有道理了",
  "很有道理",
  "有道理",
  "太真实了",
  "太深刻了",
  "太透彻了",
  "太到位了",
  "太中肯了",
  "太客观了",
  "太实用了",
  "好有道理",
  "分析得",
  "总结得",
  "回答得",
  "说得对",
  "讲得对",
  "写得好",
  "说得好",
  "讲得好",
  "学到了",
  "学习了",
  "蹲一个",
  "真不错",
  "挺不错",
  "非常好",
  "特别好",
  "真清醒",
  "说得",
  "写得",
  "讲得",
  "答主",
  "博主",
  "作者",
  "老师",
  "大佬",
  "每次",
  "总能",
  "真的",
  "真是",
  "非常",
  "超级",
  "简直",
  "特别",
  "这么",
  "那么",
  "客观",
  "深刻",
  "透彻",
  "中肯",
  "真实",
  "在理",
  "到位",
  "通透",
  "清醒",
  "实用",
  "干货",
  "受教",
  "收藏",
  "码住",
  "马克",
  "点赞",
  "支持",
  "感谢",
  "谢谢",
  "同意",
  "赞同",
  "共鸣",
  "破防",
  "扎心",
  "插眼",
  "同问",
  "路过",
  "打卡",
  "围观",
  "哈哈",
  "呵呵",
  "确实",
  "是的",
  "没错",
  "不错",
  "分享",
  "太",
  "很",
  "挺",
  "蛮",
  "好",
  "棒",
  "赞",
  "绝",
  "对",
  "牛",
  "强",
];

const QUESTION_REQUEST_RE =
  /(?:有什么推荐|推荐一款|推荐一下|求推荐|求安利|能推荐|给推荐|哪款好|哪个好|买哪|选哪|怎么选|怎么办|该如何|哪里买|求链接|请问|问一下|请教一下|求助|帮看|帮选|难道是因为|可以吗|可吗|行吗|好吗|值吗|合适吗|推荐呐|推荐呢|推荐吗)/i;

/**
 * 过滤无实质观点、纯问询求推荐或打卡水评，
 * 仅保留具备独立观点、实测经验或条件补充的真实讨论评论。
 */
export function isMeaningfulZhihuComment(snippet: string): boolean {
  if (typeof snippet !== "string") return false;
  const trimmed = snippet.trim();
  if (!trimmed) return false;

  const trimmedNoEmoji = trimmed
    .replace(/\[[^\[\]]{1,8}\]/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!trimmedNoEmoji) return false;

  const cleanedText = trimmedNoEmoji
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, " ")
    .replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D]/g, " ")
    .replace(
      /[\u3000-\u303F\uFF01-\uFF0F\uFF1A-\uFF20\uFF3B-\uFF40\uFF5B-\uFF65!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•“”‘’]/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanedText) return false;

  const core = cleanedText.replace(/\s+/g, "");
  if (!core) return false;
  if (/^\d+$/.test(core)) return false;
  if (/^(.)\1+$/.test(core)) return false;

  const hasChinese = /[\u4e00-\u9fff]/.test(core);
  if (hasChinese) {
    if (core.length < 10) return false;

    // 规则 A：纯问句结尾，且最后一个句界标点之前不存在 >= 20 字的实质陈述句
    if (/[?？]\s*$/.test(trimmedNoEmoji)) {
      const noTrailingQ = trimmedNoEmoji.replace(/[?？\s]+$/, "");
      const lastBoundary = Math.max(
        noTrailingQ.lastIndexOf("。"),
        noTrailingQ.lastIndexOf("！"),
        noTrailingQ.lastIndexOf("!"),
        noTrailingQ.lastIndexOf("；"),
        noTrailingQ.lastIndexOf(";"),
      );
      const precedingCore =
        lastBoundary >= 0
          ? noTrailingQ
              .slice(0, lastBoundary)
              .replace(
                /[\s\u3000-\u303F\uFF01-\uFF65!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•“”‘’]/g,
                "",
              )
          : "";
      if (precedingCore.length < 20) return false;
    }

    // 规则 B：求推荐 / 咨询伸手党拦截
    if (QUESTION_REQUEST_RE.test(trimmedNoEmoji) && core.length < 55) {
      return false;
    }

    if (core.length <= 18) {
      let stripped = core;
      for (let i = 0; i < COMMENT_FILLER_PHRASES.length; i++) {
        const phrase = COMMENT_FILLER_PHRASES[i];
        if (stripped.indexOf(phrase) !== -1) {
          stripped = stripped.split(phrase).join("");
        }
      }
      stripped = stripped.replace(/[了啊呀吧呢嘛哦哇啦的]/g, "");
      if (stripped.length < 5) return false;
    }
    return true;
  }

  // 规则 C：英文问句兜底（问号前不存在由 . / ! / ; 隔开的 >= 4 词独立陈述句）
  if (/\?\s*$/.test(trimmedNoEmoji)) {
    const noTrailingQ = trimmedNoEmoji.replace(/\?+\s*$/, "");
    const lastBoundary = Math.max(
      noTrailingQ.lastIndexOf("."),
      noTrailingQ.lastIndexOf("!"),
      noTrailingQ.lastIndexOf(";"),
    );
    const precedingWords =
      lastBoundary >= 0
        ? noTrailingQ
            .slice(0, lastBoundary)
            .replace(/[^a-zA-Z0-9\s]/g, " ")
            .trim()
            .split(/\s+/)
            .filter((w) => w.length > 0)
        : [];
    if (precedingWords.length < 4) return false;
  }

  const words = cleanedText.split(" ").filter((w) => w.length > 0);
  if (words.length < 4 || core.length < 16) return false;
  return true;
}

const NUANCE_FALLBACK_RE =
  /(?:太草率|草率了|不对|不赞同|不同意|反对|反驳|未必|不一定|\u6253\u8138|\u7ffb\u8f66|踩坑|过时|失效|早变了|太片面|幸存者|内分泌紊乱|犟什么|味儿太大|没这么简单|不是这样|忽略了|只适用于|前提不对|太理想化|别被误导|不见得|何必说得?这么绝对|以结果定原因)/;

const PROMO_CUE_RE =
  /(?:私信.{0,4}(?:领|发|回|获取|免费)|加(?:微|微信|V|v)|扫码.{0,4}(?:领|进群|关注)|公众号.{0,6}回复|点击下方.{0,4}(?:卡片|链接)|报.{0,2}(?:训练营|培训班)|不再伤身|完全无害|包治|包过|神药|神效)/g;

const PROMO_NEGATION_RE = /(?:不要|别|切忌|警惕|避坑|慎|千万别|没必要)/;

export interface ResolvedCommentItem {
  snippet: string;
  stance: string;
  isNuance: boolean;
}

export function isZhihuColumn(
  node: Pick<XRayAnswerNode, "sourceKind" | "url">,
): boolean {
  return (
    node.sourceKind === "article" ||
    /zhuanlan\.zhihu\.com\/p\//.test(node.url || "")
  );
}

export function resolveCommentNuance(
  node: Pick<XRayAnswerNode, "selectedComments" | "commentNuanceIndices">,
): { hasNuance: boolean; comments: ResolvedCommentItem[] } {
  const meaningful: Array<{
    origIdx: number;
    snippet: string;
    stance: string;
  }> = [];

  for (let i = 0; i < node.selectedComments.length; i++) {
    const c = node.selectedComments[i];
    if (isMeaningfulZhihuComment(c.snippet)) {
      meaningful.push({
        origIdx: i,
        snippet: c.snippet,
        stance: c.stance,
      });
      if (meaningful.length >= 3) break;
    }
  }

  const hasExplicitIndices = Array.isArray(node.commentNuanceIndices);
  const nuanceItems: ResolvedCommentItem[] = [];
  const normalItems: ResolvedCommentItem[] = [];

  for (let i = 0; i < meaningful.length; i++) {
    const item = meaningful[i];
    const isNuance = hasExplicitIndices
      ? node.commentNuanceIndices!.indexOf(item.origIdx) !== -1
      : NUANCE_FALLBACK_RE.test(item.snippet);

    const entry: ResolvedCommentItem = {
      snippet: item.snippet,
      stance: item.stance,
      isNuance,
    };
    if (isNuance) nuanceItems.push(entry);
    else normalItems.push(entry);
  }

  return {
    hasNuance: nuanceItems.length > 0,
    comments: [...nuanceItems, ...normalItems],
  };
}

function findUnnegatedMatch(haystack: string, target: string): boolean {
  if (!haystack || !target) return false;
  let searchFrom = 0;
  while (searchFrom <= haystack.length - target.length) {
    const idx = haystack.indexOf(target, searchFrom);
    if (idx === -1) break;
    const prefix = haystack.slice(Math.max(0, idx - 8), idx);
    if (!PROMO_NEGATION_RE.test(prefix)) {
      return true;
    }
    searchFrom = idx + 1;
  }
  return false;
}

export function resolvePromoCue(
  node: Pick<XRayAnswerNode, "sourceTitle" | "summary" | "promoCueQuote">,
): { hasPromoCue: boolean; matchedCue: string | null } {
  const summary = node.summary || "";
  const title = node.sourceTitle || "";
  const quote = typeof node.promoCueQuote === "string" ? node.promoCueQuote.trim() : "";

  if (quote.length >= 4) {
    if (findUnnegatedMatch(summary, quote) || findUnnegatedMatch(title, quote)) {
      return { hasPromoCue: true, matchedCue: quote };
    }
  }

  const candidates = [title, summary];
  for (let c = 0; c < candidates.length; c++) {
    const text = candidates[c];
    if (!text) continue;
    PROMO_CUE_RE.lastIndex = 0;
    let m: RegExpExecArray | null = PROMO_CUE_RE.exec(text);
    while (m !== null) {
      const prefix = text.slice(Math.max(0, m.index - 8), m.index);
      if (!PROMO_NEGATION_RE.test(prefix)) {
        return { hasPromoCue: true, matchedCue: m[0] };
      }
      m = PROMO_CUE_RE.exec(text);
    }
  }

  return { hasPromoCue: false, matchedCue: null };
}

const FAST_MOVING_ZH_RE =
  /(?:\bAI\b|大模型|模型|编程|Agent|智能体|Cursor|Claude|Codex|Trae|ChatGPT|GPT|DeepSeek|Copilot|框架|显卡|手机|数码|新能源|电动车|考研|考公|国考|招生|政策|房贷|楼市|房价|利率|秋招|春招|校招|就业形势|行情|20(?:2[4-9]|3\d))/;
const FAST_MOVING_EN_RE =
  /(?:\bAI\b|\bLLM\b|agent|coding|cursor|claude|codex|copilot|deepseek|chatgpt|grad(?:uate)? school|postgrad|entrance exam|policy|mortgage|housing|interest rate|job market|campus recruit|20(?:2[4-9]|3\d))/i;

function isFastMovingTitle(title: string): boolean {
  return FAST_MOVING_ZH_RE.test(title) || FAST_MOVING_EN_RE.test(title);
}

export interface TopicTimeliness {
  isFastMoving: boolean;
  minYm: string | null;
  maxYm: string | null;
  spanLabel: string | null;
  spanMonths: number;
  referenceNowSec: number;
}

export interface AnswerFreshness {
  yearMonth: string | null;
  isOlder: boolean;
  ageMonths: number;
}

function toSeconds(editTime: unknown): number | null {
  if (typeof editTime !== "number" || !isFinite(editTime) || editTime <= 1e9) return null;
  return editTime > 1e12 ? Math.floor(editTime / 1000) : editTime;
}

function beijingYearMonth(sec: number): { y: number; m: number } {
  const d = new Date(sec * 1000 + 8 * 3600 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
}

function pad2(n: number): string {
  return n < 10 ? "0" + n : String(n);
}

/** 秒级时间戳 → 北京时间 YYYY-MM；无效返回 null。 */
export function formatEditYearMonth(editTime: unknown): string | null {
  const sec = toSeconds(editTime);
  if (sec === null) return null;
  const ym = beijingYearMonth(sec);
  return ym.y + "-" + pad2(ym.m);
}

export function analyzeTopicTimeliness(
  title: string,
  nodes: Array<Pick<XRayAnswerNode, "editTime">>,
): TopicTimeliness {
  const isFastMoving = isFastMovingTitle(title || "");
  let minSec = Infinity;
  let maxSec = 0;
  for (let i = 0; i < nodes.length; i++) {
    const sec = toSeconds(nodes[i].editTime);
    if (sec === null) continue;
    if (sec < minSec) minSec = sec;
    if (sec > maxSec) maxSec = sec;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const referenceNowSec = Math.max(nowSec, maxSec);
  if (maxSec === 0) {
    return { isFastMoving, minYm: null, maxYm: null, spanLabel: null, spanMonths: 0, referenceNowSec };
  }
  const a = beijingYearMonth(minSec);
  const b = beijingYearMonth(maxSec);
  const minYm = a.y + "-" + pad2(a.m);
  const maxYm = b.y + "-" + pad2(b.m);
  let spanLabel: string;
  if (minYm === maxYm) spanLabel = minYm;
  else if (a.y === b.y) spanLabel = minYm + "~" + pad2(b.m);
  else spanLabel = minYm + "~" + maxYm;
  const spanMonths = (b.y - a.y) * 12 + (b.m - a.m);
  return { isFastMoving, minYm, maxYm, spanLabel, spanMonths, referenceNowSec };
}

export function evaluateAnswerFreshness(
  editTime: unknown,
  isFastMoving: boolean,
  referenceNowSec: number,
): AnswerFreshness {
  const sec = toSeconds(editTime);
  if (sec === null) return { yearMonth: null, isOlder: false, ageMonths: 0 };
  const a = beijingYearMonth(sec);
  const b = beijingYearMonth(referenceNowSec);
  const ageMonths = Math.max(0, (b.y - a.y) * 12 + (b.m - a.m));
  const threshold = isFastMoving ? 6 : 18;
  return { yearMonth: a.y + "-" + pad2(a.m), isOlder: ageMonths >= threshold, ageMonths };
}
