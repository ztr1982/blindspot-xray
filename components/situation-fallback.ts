import type {
  CustomCardJudgment,
  DimensionId,
  DimensionOption,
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
  closestOptionValues: string[];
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
    .replace(
      /(?:正在考虑|想了解|希望寻找|想请教|想问一下|不知道该怎么|该如何|怎么办|求建议)[^，。！？；]*/g,
      ""
    )
    .replace(/^我(?:目前|现在)?(?:的情况是|大概是|主要是)?[：:,，\s]*/g, "")
    .replace(/[。！？；，、\s]+$/g, "")
    .trim();

  if (questionType === "inquiry") {
    if (!cleaned) return `想看${dimensionName}相关解读`;
    if (cleaned.length >= 8 && cleaned.length <= 18) {
      return cleaned;
    }
    if (cleaned.length < 8) {
      const candidate = cleaned.startsWith("我想") || cleaned.startsWith("想看")
        ? cleaned
        : `想重点看${cleaned}`;
      return candidate.length <= 18 ? candidate : candidate.slice(0, 18);
    }
    const firstClause = cleaned.split(/[，,；;]/)[0]?.trim() ?? cleaned;
    if (firstClause.length >= 8 && firstClause.length <= 18) {
      return firstClause;
    }
    return `${cleaned.slice(0, 17)}…`;
  }

  if (!cleaned) return `${dimensionName}情况待补充`;
  if (cleaned.length >= 8 && cleaned.length <= 18) {
    return cleaned;
  }
  if (cleaned.length < 8) {
    const body = cleaned.startsWith("我") ? cleaned : `我${cleaned}`;
    const candidate = `${dimensionName}：${body}`;
    return candidate.length <= 18 ? candidate : candidate.slice(0, 18);
  }
  const clauses = cleaned.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean);
  if (clauses.length >= 2 && `${clauses[0]}，${clauses[1]}`.length <= 18) {
    return `${clauses[0]}，${clauses[1]}`;
  }
  if (clauses[0] && clauses[0].length >= 8 && clauses[0].length <= 18) {
    return clauses[0];
  }
  return `${cleaned.slice(0, 17)}…`;
}

function extractBigrams(text: string): string[] {
  const compact = text.replace(/[\s，。！？、,.!?；;：“”"'()（）]/g, "");
  const out: string[] = [];
  for (let i = 0; i < compact.length - 1; i++) {
    out.push(compact.slice(i, i + 2));
  }
  return out;
}

function extractSemanticChars(text: string): string[] {
  const stopChars = new Set(["我", "的", "了", "是", "在", "和", "与", "或", "及", "还", "也", "都", "很"]);
  const compact = text.replace(/[\s，。！？、,.!?；;：“”"'()（）]/g, "");
  const seen = new Set<string>();
  const chars: string[] = [];
  for (let i = 0; i < compact.length; i++) {
    const ch = compact.charAt(i);
    if (!stopChars.has(ch) && !seen.has(ch)) {
      seen.add(ch);
      chars.push(ch);
    }
  }
  return chars;
}

function findClosestOptionValues(
  rawText: string,
  options: Array<Pick<DimensionOption, "value" | "label">> = []
): string[] {
  if (!options || options.length === 0) return [];
  const cleanUser = rawText.trim();
  if (!cleanUser) return [];

  const userBigrams = extractBigrams(cleanUser);
  const userChars = extractSemanticChars(cleanUser);
  const userHasNeg = NEGATIVE_CUES.test(cleanUser);
  const userHasPos = POSITIVE_CUES.test(cleanUser);

  const scored = options
    .map((opt) => {
      const label = opt.label.trim();
      let score = 0;

      for (const bg of userBigrams) {
        if (label.includes(bg)) score += 3;
      }
      const optChars = new Set(extractSemanticChars(label));
      let charOverlap = 0;
      for (let i = 0; i < userChars.length; i++) {
        if (optChars.has(userChars[i])) charOverlap += 1;
      }
      score += charOverlap;

      const optHasNeg = NEGATIVE_CUES.test(label);
      const optHasPos = POSITIVE_CUES.test(label);
      if (userHasNeg && !userHasPos && optHasNeg && !optHasPos) score += 2.5;
      else if (userHasPos && !userHasNeg && optHasPos && !optHasNeg) score += 2.5;
      else if (
        (userHasNeg && !userHasPos && optHasPos && !optHasNeg) ||
        (userHasPos && !userHasNeg && optHasNeg && !optHasPos)
      ) {
        score -= 3;
      }

      return { value: opt.value, score };
    })
    .filter((item) => item.score >= 2.5)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 2).map((item) => item.value);
}

export function buildLocalSituationFallback(params: {
  dimensionId: DimensionId;
  dimensionName: string;
  userText: string;
  questionType?: QuestionType;
  options?: Array<Pick<DimensionOption, "value" | "label">>;
  cards: SituationCardInput[];
}): SituationFallbackResult {
  const { dimensionId, dimensionName, userText, cards, options = [], questionType = "decision" } = params;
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
    closestOptionValues: findClosestOptionValues(cleanUser, options),
    judgments,
  };
}
