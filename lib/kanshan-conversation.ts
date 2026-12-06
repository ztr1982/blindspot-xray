/** Shared conversation limits; safe in both browser and server bundles. */
export interface KanshanMessage { role: "user" | "assistant"; content: string }
export const KANSHAN_HISTORY_LIMIT = 10;
export const KANSHAN_NOTE_LIMIT = 1000;
export const KANSHAN_BODY_BYTES = 16384;
export const KANSHAN_REPLY_LIMIT = { zh: 220, en: 420 } as const;

/** Keep the opening background as well as recent corrections and follow-ups. */
export function keepKanshanHistory<T extends KanshanMessage>(messages: readonly T[], limit = KANSHAN_HISTORY_LIMIT): T[] {
  if (messages.length <= limit) return [...messages];
  const opening = messages.find(message => message.role === "user");
  const tail = messages.slice(-(limit - 1));
  return opening && !tail.includes(opening) ? [opening, ...tail] : messages.slice(-limit);
}

/** A compact badge note, not a substitute for the separately recorded submitted turns. */
export function kanshanUserNote(history: readonly KanshanMessage[], latest: string, isEn: boolean): string {
  const parts = history.filter(message => message.role === "user").map(message => message.content);
  if (parts.at(-1) !== latest) parts.push(latest);
  const separator = isEn ? "; " : "；";
  const full = parts.join(separator);
  if (full.length <= KANSHAN_NOTE_LIMIT) return full;
  const opening = parts[0].slice(0, 240);
  const tail: string[] = [];
  let length = opening.length + 5;
  for (let index = parts.length - 1; index > 0; index--) {
    if (length + parts[index].length + separator.length > KANSHAN_NOTE_LIMIT) break;
    tail.unshift(parts[index]); length += parts[index].length + separator.length;
  }
  return [opening, "[…]", ...tail].join(separator).slice(0, KANSHAN_NOTE_LIMIT);
}

export function kanshanClarification(sliderLabel: string, isEn: boolean, hasPriorAssistantTurn = false) {
  if (hasPriorAssistantTurn) {
    return {
      explanation: isEn
        ? "I can place a tentative range based on your direction so far, and you can adjust it anytime."
        : "我先结合你目前的倾向给出一个区间参考，之后随时可以微调或点击上方单档。",
      quickReplies: isEn
        ? ["Either direction works, give a middle range", "Place a tentative range in the middle first"]
        : ["这两者我都有点看中，先帮我定个区间", "先把方向大致定在中间看看"],
    };
  }
  const education = /学历|学位|岗位.*门槛|degree|education|qualification/i.test(sliderLabel);
  if (education) return {
    explanation: isEn
      ? "A major alone does not establish a job's degree requirement. We can first explore possible work directions, then check a specific job description. Would you like to explore directions or compare a listing you have?"
      : "只知道专业还不能确定岗位的学历要求，没定岗位也没关系：可以先了解可能的工作方向，再核对具体招聘要求。你想先了解方向，还是已有想对照的岗位？",
    quickReplies: isEn ? ["Explore possible roles first", "I have a specific job listing", "Explain how to check requirements"]
      : ["先了解可能的岗位方向", "我有具体招聘要求", "先解释这项怎么判断"],
  };
  return {
    explanation: isEn
      ? "I cannot place this condition from the information so far. Would you like me to explain what it means first, or can you add a concrete example?"
      : "目前的信息还不足以判断这项条件。你想先了解这项条件具体在看什么，还是补充一个与你有关的例子？",
    quickReplies: isEn ? ["Explain this condition first", "I can add a concrete example", "I am still unsure"]
      : ["先解释这项条件", "我补充一个具体例子", "我暂时还拿不准"],
  };
}

/** Missing context must never turn into leading guesses about preset tier names/indices, while allowing real role directions like "偏研发". */
export function isLeadingTierReply(text: string, levels: readonly string[]): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  if (
    /^(?:更?偏(?:向)?\s*[「"'""]?(?:第?\s*[一二三四1-4]\s*档|[高中低]档|中间档)|(?:直接)?选第?\s*[一二三四1-4]\s*档|居中(?:档|位|区间|[「"'""(（]|$)|选(?:居中|中间)(?:档|区间)?$|(?:更高|更低|[高中低])档$|closer to(?:\s+tier|\s+(?:the\s+)?(?:high|higher|low|lower|middle)|$)|^middle\s*ground$|^(?:higher|lower)\s+tier$|^(?:pick|choose)\s+(?:tier|high|low|middle))/i.test(
      normalized,
    )
  ) {
    return true;
  }
  return levels.some((level) => level.length > 1 && normalized.includes(level));
}

export function sanitizeKanshanQuickReplies(
  raw: readonly string[],
  isEn: boolean,
  levels: readonly string[],
  sliderLabel: string,
  hasPriorAssistantTurn = false,
): string[] {
  const deduped: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i].trim();
    if (item.length < 2 || isLeadingTierReply(item, levels)) continue;
    if (deduped.indexOf(item) === -1) deduped.push(item);
    if (deduped.length >= 3) break;
  }
  if (deduped.length >= 2) return deduped;

  const fallback = kanshanClarification(sliderLabel, isEn, hasPriorAssistantTurn).quickReplies;
  const targetLen = hasPriorAssistantTurn ? 2 : 3;
  for (let i = 0; i < fallback.length && deduped.length < targetLen; i++) {
    const item = fallback[i];
    if (item.length >= 2 && deduped.indexOf(item) === -1) deduped.push(item);
  }
  return deduped;
}

/** Pure exploration/term lookup in round 1 should clarify first; never lock out explicit round-2 choices or clear stance declarations. */
export function isKanshanExploration(text: string, hasPriorAssistantTurn = false): boolean {
  if (hasPriorAssistantTurn) return false;
  const hasConcreteStance =
    /(?:我想(?:去|做|干|进|往|选|了解看看去)|我倾向|我更想|我打算|偏向(?:工程|研发|算法|测试|销售|市场|临床|注册|质量|产品|运营)|写明要求|只招|必须)/.test(
      text,
    );
  if (hasConcreteStance && !/^先(?:了解|解释)/.test(text.trim())) {
    return false;
  }
  return /先(?:了解|解释)|(?:专业|岗位|工作|方向|条件).*(?:是什么|有哪些|怎么样|怎样|怎么|什么意思)|能做(?:什么|哪些)|what (?:roles|jobs|does)|which roles|explain|explore.*(?:role|job|direction)/i.test(
    text,
  );
}
