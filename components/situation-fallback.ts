import type {
  CustomCardJudgment,
  DimensionId,
  QuestionType,
} from "@/components/prism-constants";

export interface SituationCardInput {
  id: string;
  claim: string;
  summary: string;
  tags: Array<{
    dimension: DimensionId;
    value: string;
    label: string;
    reason: string;
  }>;
}

export interface SituationFallbackResult {
  mode: "fallback";
  dimensionId: DimensionId;
  summary: string;
  judgments: CustomCardJudgment[];
}

const NEGATIVE_CUES = /没有|没法|没找|不够|不足|不能|不敢|不想|不指望|缺|少|紧|穷|低|差|压力|难|怕|输不起|零|裸考|吃力|慢|较短|半年|较紧|有限/;
const POSITIVE_CUES = /已有|有|能|可以|够|支持|兜底|承担|充裕|脱产|现房|优势|较高|较多|没负担|无负担|宽裕|愿意|接受|稳/;

function summarizeUserTextLocally(
  dimensionName: string,
  rawText: string,
  questionType: QuestionType = "decision",
): string {
  const cleaned = rawText
    .replace(/\s+/g, " ")
    .replace(/[。！？；，、]+$/g, "")
    .trim();

  if (questionType === "inquiry") {
    if (!cleaned) return `想聚焦${dimensionName}相关内容`;
    if (cleaned.length <= 44) {
      return cleaned.startsWith("我想") || cleaned.startsWith("想")
        ? cleaned
        : `想重点了解「${cleaned}」`;
    }
    return `想重点了解：${cleaned.slice(0, 38)}…`;
  }

  if (!cleaned) return `我的${dimensionName}情况待补充`;
  if (cleaned.length >= 14 && cleaned.length <= 44) {
    return cleaned.startsWith("我") ? cleaned : `我目前${cleaned}`;
  }
  if (cleaned.length < 14) {
    const body = cleaned.startsWith("我") ? cleaned.slice(1) : cleaned;
    const candidate = `${dimensionName}方面，我${body}`;
    return candidate.length <= 44 ? candidate : candidate.slice(0, 43);
  }
  return `${cleaned.slice(0, 41)}…`;
}

function extractBigrams(text: string): string[] {
  const compact = text.replace(/[\s，。！？、,.!?；;：“”"'()（）]/g, "");
  const out: string[] = [];
  for (let i = 0; i < compact.length - 1; i++) {
    out.push(compact.slice(i, i + 2));
  }
  return out;
}

export function buildLocalSituationFallback(params: {
  dimensionId: DimensionId;
  dimensionName: string;
  userText: string;
  questionType?: QuestionType;
  cards: SituationCardInput[];
}): SituationFallbackResult {
  const { dimensionId, dimensionName, userText, cards, questionType = "decision" } = params;
  const isInquiry = questionType === "inquiry";
  const cleanUser = userText.trim();
  const userBigrams = extractBigrams(cleanUser);
  const userHasNeg = NEGATIVE_CUES.test(cleanUser);
  const userHasPos = POSITIVE_CUES.test(cleanUser);

  const judgments: CustomCardJudgment[] = cards.map((card) => {
    const dimTag = card.tags.find((t) => t.dimension === dimensionId);
    const textCorpus = `${card.claim} ${card.summary}`;

    if (isInquiry) {
      const targetCorpus = dimTag
        ? `${dimTag.label} ${dimTag.reason} ${textCorpus}`
        : textCorpus;
      let hitCount = 0;
      let firstHit = "";
      for (const bg of userBigrams) {
        if (targetCorpus.includes(bg)) {
          hitCount += 1;
          if (!firstHit) firstHit = bg;
        }
      }
      if (hitCount >= 2 || (dimTag && hitCount >= 1)) {
        return {
          cardId: card.id,
          relation: "matched",
          reason: firstHit
            ? `摘要正面涉及「${firstHit}」等你想了解的焦点`
            : `回答重点围绕「${dimTag?.label ?? dimensionName}」展开`,
        };
      }
      if (dimTag) {
        return {
          cardId: card.id,
          relation: "neutral",
          reason: `该回答主要探讨「${dimTag.label}」，可作对照阅读`,
        };
      }
      return {
        cardId: card.id,
        relation: "neutral",
        reason: `摘要未直接聚焦该具体提问点，可作补充参考`,
      };
    }

    if (dimTag) {
      const tagCorpus = `${dimTag.label} ${dimTag.reason}`;
      const tagHasNeg = NEGATIVE_CUES.test(tagCorpus);
      const tagHasPos = POSITIVE_CUES.test(tagCorpus);

      let overlap = 0;
      for (const bg of userBigrams) {
        if (tagCorpus.includes(bg)) overlap += 1;
      }

      if (overlap >= 2 && userHasNeg === tagHasNeg) {
        return {
          cardId: card.id,
          relation: "matched",
          reason: `卡片前提为「${dimTag.label}」（${dimTag.reason}），与你的实际情况贴合`,
        };
      }

      if ((userHasNeg && !userHasPos && tagHasPos && !tagHasNeg) ||
          (userHasPos && !userHasNeg && tagHasNeg && !tagHasPos)) {
        return {
          cardId: card.id,
          relation: "conflicted",
          reason: `该回答默认前提为「${dimTag.label}」（${dimTag.reason}），与你的处境相反`,
        };
      }

      if (overlap >= 1 && userHasNeg === tagHasNeg && userHasPos === tagHasPos) {
        return {
          cardId: card.id,
          relation: "matched",
          reason: `卡片标注「${dimTag.label}」，与你提到的处境相近`,
        };
      }

      return {
        cardId: card.id,
        relation: "neutral",
        reason: `该回答前提为「${dimTag.label}」，建议结合自身情况对照参考`,
      };
    }

    let hitCount = 0;
    let firstHit = "";
    for (const bg of userBigrams) {
      if (textCorpus.includes(bg)) {
        hitCount += 1;
        if (!firstHit) firstHit = bg;
      }
    }

    if (hitCount >= 3) {
      return {
        cardId: card.id,
        relation: "matched",
        reason: `摘要涉及「${firstHit}」等相关情况，与你当前处境有一定共鸣`,
      };
    }

    return {
      cardId: card.id,
      relation: "neutral",
      reason: `本条摘要未明确限定${dimensionName}条件，可作为补充参考`,
    };
  });

  return {
    mode: "fallback",
    dimensionId,
    summary: summarizeUserTextLocally(dimensionName, cleanUser, questionType),
    judgments,
  };
}
