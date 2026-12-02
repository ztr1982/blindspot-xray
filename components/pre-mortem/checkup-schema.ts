/**
 * 决策推演 · 第一期数据契约与校验层
 *
 * 本模块是纯 TypeScript（无 React、无运行时依赖、无 DOM），客户端与服务端共用。
 * 术语严格遵循 docs/决策推演_体验重设计方案_2026-11-30.md §10：
 * - 回声 = options[].echo，直接挂在选项上；不存在 echoKey / echoes 映射。
 * - polarity 只服务 Q1×Q2 收束句索引；Q3 的 polarity 与 echo 均为 null（留白）。
 * - 两声音 = Q2 回声 + 一句「可能浮现的念头」，仅在旗舰本地内容里出现。
 * - 重锤 / 收束句 = closers[<Q1极性>-<Q2极性>]，开场一次产出，答完只查表。
 *
 * ⚠️ 命名有意不一致：界面与文档叫「决策推演 / Decision Rehearsal」，
 *    但代码标识符（checkup-*、CheckupPack、Polarity…）保持原名不动——
 *    纯重命名会与其它 Agent 的在途改动冲突，且用户永远看不到这些名字。
 */

export type CheckupLocale = "zh" | "en";
export type Polarity = "low" | "mid" | "high";
export type CheckupFamily = "resource" | "general";
export type CheckupSourceKind = "flagship" | "template" | "model" | "fallback";

export interface LocalizedText {
  zh: string;
  en: string;
}

export const POLARITIES: readonly Polarity[] = ["low", "mid", "high"];

export const CLOSER_KEYS: readonly string[] = [
  "low-low", "low-mid", "low-high",
  "mid-low", "mid-mid", "mid-high",
  "high-low", "high-mid", "high-high",
];

/** A 表（人工内容）/ B 表（模型内容）共用的长度上限。 */
export const CHECKUP_LIMITS = {
  zh: { prompt: 40, label: 18, echo: 20, closer: 45, thought: 20 },
  en: { prompt: 90, label: 36, echoWords: 12, echoChars: 80, closerWords: 24, closerChars: 170, thoughtWords: 12, thoughtChars: 80 },
} as const;

/** §4.0 / §9.4 禁用词：感叹号、直接归因、评价词、安抚词、连续两个反问。 */
const BANNED_PATTERNS: ReadonlyArray<{ re: RegExp; why: string }> = [
  { re: /[!！]/, why: "感叹号" },
  { re: /你就是|凭什么|难道|你在自欺|你怕失败|你其实是|你不敢|你只是想逃避/, why: "直接归因或反诘" },
  { re: /别担心|我理解|这很正常|很多人也这样|太冒险|不理性/, why: "安抚或评价" },
  { re: /系统认为|系统判定|AI 认为|AI 判断/i, why: "主语不是你" },
  { re: /你的(简历|房子|房贷|存款|余额|工资|爸妈|老家|钱包)/, why: "断言用户处境" },
  { re: /简历是空的|老家的房子有了|不敢谈价|其实是想逃避/, why: "编造用户处境" },
  { re: /[0-9０-９]+\s*(元|块|万|块钱|个月工资|存款|余额)/, why: "未经核验的金额或余额预测" },
];

/** 收束句额外红线：不能出现任何数字（⑥ 具象只列项目、不报金额）。 */
const CLOSER_EXTRA_PATTERNS: ReadonlyArray<{ re: RegExp; why: string }> = [
  { re: /[0-9０-９]/, why: "收束句不得出现未经核验的数字" },
  { re: /[!！]/, why: "感叹号" },
  { re: /你就是|凭什么|难道|别担心|我理解|这很正常|太冒险|不理性/, why: "语气红线" },
];

export function textLength(text: string): number {
  return Array.from(text).length;
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function isPolarity(value: unknown): value is Polarity {
  return POLARITIES.indexOf(value as Polarity) !== -1;
}

export function closerKey(q1: Polarity | null, q2: Polarity | null): string | null {
  if (!isPolarity(q1) || !isPolarity(q2)) return null;
  return q1 + "-" + q2;
}

function bannedHit(text: string, extra: boolean): string | null {
  const list = extra ? [...BANNED_PATTERNS, ...CLOSER_EXTRA_PATTERNS] : BANNED_PATTERNS;
  for (const item of list) if (item.re.test(text)) return item.why;
  return null;
}

export function checkPrompt(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "问题为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.prompt) return "问题超过 40 字";
  if (locale === "en" && textLength(raw) > CHECKUP_LIMITS.en.prompt) return "问题过长";
  return bannedHit(raw, false);
}

export function checkLabel(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "选项为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.label) return "选项超过 18 字";
  if (locale === "en" && textLength(raw) > CHECKUP_LIMITS.en.label) return "选项过长";
  return bannedHit(raw, false);
}

export function checkEcho(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "回声为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.echo) return "回声超过 20 字";
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.echoWords) return "回声超过 12 词";
    if (textLength(raw) > CHECKUP_LIMITS.en.echoChars) return "回声过长";
  }
  if ((raw.match(/[?？]/g) || []).length >= 2) return "连续两个反问";
  return bannedHit(raw, false);
}

/**
 * 去掉回声开头与选项原文完全重合的机械复述前缀（例如「能撑一年左右。再往后呢？」→「再往后呢？」）。
 * 必须紧跟标点或空白才剥离，防止误伤英文同前缀词；剥完为空时返回空串以便退回回执档。
 */
export function stripEchoOptionPrefix(
  echo: string,
  optionLabel: string,
  locale: CheckupLocale,
): string {
  const trimmedEcho = typeof echo === "string" ? echo.trim() : "";
  const trimmedLabel = typeof optionLabel === "string" ? optionLabel.trim() : "";
  if (!trimmedEcho || !trimmedLabel) return trimmedEcho;

  const cleanLabel = trimmedLabel.replace(/[。．.，,？?！!：:—–\-;；]+$/u, "").trim();
  if (!cleanLabel) return trimmedEcho;

  const hay = locale === "en" ? trimmedEcho.toLowerCase() : trimmedEcho;
  const needle = locale === "en" ? cleanLabel.toLowerCase() : cleanLabel;
  if (!hay.startsWith(needle)) return trimmedEcho;

  const restRaw = trimmedEcho.slice(cleanLabel.length);
  if (restRaw.length > 0 && !/^[\s。．.，,？?！!：:—–\-;；]/u.test(restRaw)) {
    return trimmedEcho;
  }
  return restRaw.replace(/^[\s。．.，,？?！!：:—–\-;；]+/u, "").trim();
}

export function checkThought(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "念头为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.thought) return "念头超过 20 字";
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.thoughtWords) return "念头超过 12 词";
    if (textLength(raw) > CHECKUP_LIMITS.en.thoughtChars) return "念头过长";
  }
  return bannedHit(raw, false);
}

export function checkCloser(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "收束句为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.closer) return "收束句超过 45 字";
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.closerWords) return "收束句超过 24 词";
    if (textLength(raw) > CHECKUP_LIMITS.en.closerChars) return "收束句过长";
  }
  return bannedHit(raw, true);
}

/* ────────────────────────── 人工内容定义（A 表，构建/提交前校验） ────────────────────────── */

export interface LocalizedOption {
  id: string;
  label: LocalizedText;
  /** Q3 必须为 null：留白，不是漏写。 */
  echo: LocalizedText | null;
  /** Q1/Q2 必须是 low|mid|high；Q3 必须为 null。 */
  polarity: Polarity | null;
}

export interface LocalizedQuestion {
  axis: string;
  prompt: LocalizedText;
  options: readonly [LocalizedOption, LocalizedOption, LocalizedOption];
}

export interface LocalizedVoices {
  /** 「两声音」第二行：一种可能浮现的念头（不是用户说过的话、不是心理归因）。 */
  thought: LocalizedText;
}

export interface LocalizedPackDefinition {
  family: CheckupFamily;
  questions: readonly [LocalizedQuestion, LocalizedQuestion, LocalizedQuestion];
  /** 只有旗舰写死；实时/兜底为 null（第一期实时不生成两声音）。 */
  voices: LocalizedVoices | null;
  closers: Record<string, LocalizedText>;
  /** 第二级兜底：本地通用收束句。 */
  closerGeneric: LocalizedText;
  /** 第三级兜底：中性完成标题。 */
  neutralTitle: LocalizedText;
}

/* ────────────────────────── 运行时物料（单语言、字符串已落地） ────────────────────────── */

export interface CheckupOption {
  id: string;
  label: string;
  echo: string | null;
  polarity: Polarity | null;
}

export interface CheckupQuestion {
  axis: string;
  prompt: string;
  options: CheckupOption[];
}

export interface CheckupVoices {
  thought: string;
}

export interface CheckupPack {
  source: CheckupSourceKind;
  family: CheckupFamily;
  locale: CheckupLocale;
  /** 用户原话，永不因分类被改写。 */
  decision: string;
  flagshipId: string | null;
  templateId: string | null;
  /** 进入 Q1 时锁定，迟到响应不得替换。 */
  sessionId: string;
  questions: [CheckupQuestion, CheckupQuestion, CheckupQuestion];
  voices: CheckupVoices | null;
  closers: Record<string, string>;
  closerGeneric: string;
  neutralTitle: string;
  /** 极薄的决定文本不做通用收束，直接走第三级静默跳过。 */
  allowGenericCloser: boolean;
  /** 本轮是否发生过本地修复（用于验收与排障，不展示给用户）。 */
  repaired: boolean;
}

export interface CheckupShellCopy {
  talkingAbout: string;
  remaining: (n: number) => string;
  skipTyping: string;
  thoughtCaption: string;
  blankHint: string;
  restart: string;
  seeOthers: string;
  backToSandbox: string;
  doneTitle: string;
  waiting: string;
  compliance: string;
  entryTitle: string;
  entrySub: string;
  entryPlaceholder: string;
  entryStart: string;
  entryExamples: string;
  entryLoading: string;
  cancel: string;
  /** End Card 末尾通往 P2 的入口文案（第一期只留接缝，点击无可见变化） */
  continueDown: string;
}

export function localized(def: LocalizedText, locale: CheckupLocale): string {
  return locale === "en" ? (def.en || def.zh) : def.zh;
}

/** 把人工双语定义落地成本轮单语言题包；本轮语言在提交时固定。 */
export function materializePack(
  def: LocalizedPackDefinition,
  locale: CheckupLocale,
  meta: {
    source: CheckupSourceKind;
    decision: string;
    flagshipId: string | null;
    templateId: string | null;
    sessionId: string;
    repaired?: boolean;
    allowGenericCloser?: boolean;
  },
): CheckupPack {
  const questions = def.questions.map((q, qi) => ({
    axis: q.axis,
    prompt: localized(q.prompt, locale),
    options: q.options.map((o, oi) => ({
      id: o.id || `q${qi + 1}-o${oi + 1}`,
      label: localized(o.label, locale),
      echo: o.echo ? localized(o.echo, locale) : null,
      polarity: qi === 2 ? null : o.polarity,
    })),
  })) as [CheckupQuestion, CheckupQuestion, CheckupQuestion];

  const closers: Record<string, string> = {};
  for (const key of CLOSER_KEYS) {
    const value = def.closers[key];
    if (value) closers[key] = localized(value, locale);
  }

  return {
    source: meta.source,
    family: def.family,
    locale,
    decision: meta.decision,
    flagshipId: meta.flagshipId,
    templateId: meta.templateId,
    sessionId: meta.sessionId,
    questions,
    voices: def.voices ? { thought: localized(def.voices.thought, locale) } : null,
    closers,
    closerGeneric: localized(def.closerGeneric, locale),
    neutralTitle: localized(def.neutralTitle, locale),
    allowGenericCloser: meta.allowGenericCloser ?? !isThinDecision(meta.decision),
    repaired: meta.repaired ?? false,
  };
}

/** 「内容太薄」时连本地通用收束也不适用，End Card 只用中性标题。 */
export function isThinDecision(decision: string): boolean {
  const trimmed = (decision || "").trim();
  if (textLength(trimmed) < 4) return true;
  return !/[a-zA-Z\u3400-\u9FFF]/.test(trimmed);
}

/** A 表：人工预写内容在构建/提交前校验，任一失败阻止上线。 */
export function validateLocalDefinition(def: LocalizedPackDefinition, label: string): string[] {
  const errors: string[] = [];
  for (const locale of ["zh", "en"] as const) {
    const at = `${label}[${locale}]`;
    if (def.questions.length !== 3) errors.push(`${at}: 必须恰好 3 题`);
    def.questions.forEach((q, qi) => {
      const why = checkPrompt(localized(q.prompt, locale), locale);
      if (why) errors.push(`${at}.Q${qi + 1}.prompt: ${why}`);
      if (!q.options || q.options.length < 2) {
        errors.push(`${at}.Q${qi + 1}: 选项不足 2 个`);
        return;
      }
      q.options.forEach((o, oi) => {
        const prefix = `${at}.Q${qi + 1}.O${oi + 1}`;
        const labelWhy = checkLabel(localized(o.label, locale), locale);
        if (labelWhy) errors.push(`${prefix}.label: ${labelWhy}`);
        if (qi < 2) {
          if (!isPolarity(o.polarity)) errors.push(`${prefix}.polarity: Q1/Q2 必须为 low|mid|high`);
          if (!o.echo) errors.push(`${prefix}.echo: Q1/Q2 必须有回声`);
          else {
            const echoText = localized(o.echo, locale);
            const echoWhy = checkEcho(echoText, locale);
            if (echoWhy) errors.push(`${prefix}.echo: ${echoWhy}`);
            else if (stripEchoOptionPrefix(echoText, localized(o.label, locale), locale) !== echoText.trim()) {
              errors.push(`${prefix}.echo: 不得重复选项原文开头`);
            }
          }
        } else {
          if (o.polarity !== null) errors.push(`${prefix}.polarity: Q3 必须为 null（留白）`);
          if (o.echo !== null) errors.push(`${prefix}.echo: Q3 必须为 null（留白）`);
        }
      });
      if (qi < 2) {
        const seen = q.options.map((o) => o.polarity);
        for (const p of POLARITIES) if (seen.indexOf(p) === -1) errors.push(`${at}.Q${qi + 1}: 缺少极性 ${p}`);
      }
    });
    if (def.voices) {
      const why = checkThought(localized(def.voices.thought, locale), locale);
      if (why) errors.push(`${at}.voices.thought: ${why}`);
    }
    for (const key of CLOSER_KEYS) {
      const value = def.closers[key];
      if (!value) {
        errors.push(`${at}.closers: 缺键 ${key}`);
        continue;
      }
      const why = checkCloser(localized(value, locale), locale);
      if (why) errors.push(`${at}.closers[${key}]: ${why}`);
    }
    for (const [name, value] of [["closerGeneric", def.closerGeneric], ["neutralTitle", def.neutralTitle]] as const) {
      if (!value || !localized(value, locale).trim()) errors.push(`${at}.${name}: 为空`);
    }
    const genericWhy = checkCloser(localized(def.closerGeneric, locale), locale);
    if (genericWhy) errors.push(`${at}.closerGeneric: ${genericWhy}`);
  }
  return errors;
}

/* ────────────────────────── B 表：模型内容在收到响应时校验与本地修复 ────────────────────────── */

export interface RuntimeOption {
  id?: string;
  label?: string;
  echo?: string | null;
  polarity?: Polarity | null;
}

export interface RuntimeQuestion {
  axis?: string;
  prompt?: string;
  options?: RuntimeOption[];
}

export interface RuntimeQuestionsPayload {
  questions?: RuntimeQuestion[];
  closers?: Record<string, string>;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/**
 * 单次模型响应的运行时校验 + 纯本地修复。**绝不发起第二次模型请求**。
 * - 结构层（问题、选项、Q1/Q2 极性）失效 → 整题换本地题，并连回声一起换。
 * - 文案层（echo）失效 → 退成回执档（复述所选选项原文）。
 * - Q3 恒为留白：polarity / echo 一律强制 null。
 * - 任一题被换成本地题 → 原模型收束表整体失效，改用本地题包的 9 格收束。
 * - 收束表缺键/不合格 → 用本地通用收束句补齐。
 */
export function repairModelContent(
  raw: unknown,
  base: CheckupPack,
): { questions: [CheckupQuestion, CheckupQuestion, CheckupQuestion]; closers: Record<string, string>; replaced: boolean; notes: string[] } {
  const notes: string[] = [];
  const locale = base.locale;
  const payload: RuntimeQuestionsPayload = record(raw) ? (raw as unknown as RuntimeQuestionsPayload) : {};
  const rawQuestions = Array.isArray(payload.questions) ? payload.questions : [];
  const questions: CheckupQuestion[] = [];
  let replaced = false;

  for (let qi = 0; qi < 3; qi++) {
    const candidate = rawQuestions[qi];
    const local = base.questions[qi];
    let valid = record(candidate) && Array.isArray(candidate.options) && candidate.options.length >= 2;
    let prompt = "";
    let options: CheckupOption[] = [];

    if (valid && candidate) {
      prompt = asText(candidate.prompt);
      const promptWhy = checkPrompt(prompt, locale);
      if (promptWhy) { valid = false; notes.push(`Q${qi + 1}.prompt ${promptWhy}`); }
    }
    if (valid && candidate && candidate.options) {
      const seenLabels = new Set<string>();
      const seenPolarity = new Set<string>();
      options = candidate.options.map((o, oi) => {
        const label = asText(o && o.label);
        const labelWhy = checkLabel(label, locale);
        if (labelWhy) { valid = false; notes.push(`Q${qi + 1}.O${oi + 1}.label ${labelWhy}`); }
        if (seenLabels.has(label)) { valid = false; notes.push(`Q${qi + 1}.O${oi + 1}.label 重复`); }
        seenLabels.add(label);
        const polarity = qi < 2 && isPolarity(o && o.polarity) ? (o.polarity as Polarity) : null;
        if (qi < 2) {
          if (!isPolarity(o && o.polarity)) { valid = false; notes.push(`Q${qi + 1}.O${oi + 1}.polarity 非法`); }
          else seenPolarity.add(o.polarity as string);
        }
        return { id: `q${qi + 1}-o${oi + 1}`, label, echo: null as string | null, polarity };
      });
      if (qi < 2) {
        for (const p of POLARITIES) {
          if (!seenPolarity.has(p)) { valid = false; notes.push(`Q${qi + 1} 缺极性 ${p}`); }
        }
      }
      if (valid && candidate.options) {
        // 文案层：先剥离重复选项前缀；echo 不合格就退成回执档，不连题一起丢掉。
        options = options.map((o, oi) => {
          const source = candidate.options?.[oi];
          const rawEcho = asText(source && source.echo);
          const stripped = qi === 2 ? "" : stripEchoOptionPrefix(rawEcho, o.label, locale);
          const why = qi === 2 ? "Q3 留白" : checkEcho(stripped, locale);
          const finalEcho = qi === 2 || why ? null : stripped;
          if (qi < 2 && why) notes.push(`Q${qi + 1}.O${oi + 1}.echo ${why} → 回执档`);
          return { ...o, echo: finalEcho };
        });
      }
    }

    if (!valid) {
      // 整题换本地题：选项连同其回声、极性一起换，绝不遗留模型残片。
      questions.push(local);
      replaced = true;
      notes.push(`Q${qi + 1} 整题换成本地题`);
    } else {
      questions.push({
        axis: asText(candidate?.axis) || local.axis,
        prompt,
        options,
      });
    }
  }

  // Q3 强制留白：无论模型返回什么。
  questions[2] = {
    ...questions[2],
    options: questions[2].options.map((o) => ({ ...o, echo: null, polarity: null })),
  };

  let closers: Record<string, string>;
  if (replaced) {
    // 原收束表可能引用被换掉的问题或答案，整体作废。
    closers = { ...base.closers };
    notes.push("有题被替换 → 使用本地题包收束表");
  } else {
    closers = {};
    const rawClosers = record(payload.closers) ? payload.closers : {};
    for (const key of CLOSER_KEYS) {
      const value = asText((rawClosers as Record<string, unknown>)[key]);
      const why = checkCloser(value, locale);
      if (why) {
        closers[key] = base.closers[key] || base.closerGeneric;
        notes.push(`closers[${key}] ${why} → 本地收束`);
      } else {
        closers[key] = value;
      }
    }
  }

  return {
    questions: questions as [CheckupQuestion, CheckupQuestion, CheckupQuestion],
    closers,
    replaced,
    notes,
  };
}

/** Q1/Q2 回应永不为空：先剥离重复选项前缀；不合格时退成极短确认（回执档），不复述原文。 */
export function echoFor(option: CheckupOption, locale: CheckupLocale): string {
  if (option.echo) {
    const cleaned = stripEchoOptionPrefix(option.echo, option.label, locale);
    if (cleaned && !checkEcho(cleaned, locale)) return cleaned;
  }
  return locale === "zh" ? "已记下" : "Noted";
}

/** 收束三级兜底：① 查表命中 → ② 本地通用收束 → ③ 静默跳过（End Card 只用中性标题）。 */
export function closerFor(
  pack: CheckupPack,
  q1: Polarity | null,
  q2: Polarity | null,
): { text: string | null; level: 1 | 2 | 3 } {
  const key = closerKey(q1, q2);
  if (key && typeof pack.closers[key] === "string") {
    const value = pack.closers[key];
    if (!checkCloser(value, pack.locale)) return { text: value, level: 1 };
  }
  if (pack.allowGenericCloser && !checkCloser(pack.closerGeneric, pack.locale)) {
    return { text: pack.closerGeneric, level: 2 };
  }
  return { text: null, level: 3 };
}

/* ────────────────────────── P2 回调接缝（第一期只填好，不消费） ────────────────────────── */

/** 单题的选择快照：题面 + 所选选项文字 + 该选项极性（Q3 恒为 null）。 */
export interface CheckupSelection {
  prompt: string;
  option: string;
  polarity: Polarity | null;
}

/**
 * P2（三条路）的输入快照。
 *
 * 约束：
 * - 全部是**新建实例**，不与 pack / 组件 state 共享引用；
 * - 不含用户未提供的信息（不推断、不补全）；
 * - `closer.text` 在第三级兜底时恒为 null —— 「聊完了。」是界面壳标题，不是收束内容。
 */
export interface CheckupContinuePayload {
  /** 用户原话，永不因分类被改写（取自 pack.decision） */
  decision: string;
  family: CheckupFamily;
  /** 复用现有来源枚举，不另造一套 */
  source: CheckupSourceKind;
  flagshipId: string | null;
  templateId: string | null;
  /** 本轮会话号：P2 用它做迟到响应比对 */
  sessionId: string;
  /** 本轮内容语言（不是 UI 壳语言）；P2 若生成新内容应沿用 */
  locale: CheckupLocale;
  /** 本轮是否发生过本地修复 */
  repaired: boolean;
  /** 三题各自选了第几个选项（0 基），保证三项均为合法整数 */
  answers: [number, number, number];
  selections: [CheckupSelection, CheckupSelection, CheckupSelection];
  /** 收束句与它走到的兜底级别：1 查表 / 2 通用 / 3 静默跳过 */
  closer: { text: string | null; level: 1 | 2 | 3 };
}

/**
 * 把三题答案 + 收束结果装配成 P2 可用的快照。
 *
 * 任一题未作答、非整数、越界，或题包缺项 → 返回 null（绝不留半份 payload）。
 * 不做 `?? 0` 兜底、不做类型断言强转。
 */
export function buildContinuePayload(
  pack: CheckupPack,
  answers: ReadonlyArray<number | null>,
  closer: { text: string | null; level: 1 | 2 | 3 },
): CheckupContinuePayload | null {
  if (answers.length !== 3) return null;

  const indices: number[] = [];
  const selections: CheckupSelection[] = [];

  for (let i = 0; i < 3; i++) {
    const index = answers[i];
    if (typeof index !== "number" || !Number.isInteger(index) || index < 0) return null;

    const question = pack.questions[i];
    if (!question) return null;
    const option = question.options[index];
    if (!option) return null;

    indices.push(index);
    selections.push({
      prompt: question.prompt,
      option: option.label,
      polarity: option.polarity,
    });
  }

  // 第三级兜底没有收束内容：只带 level，text 必须保持 null。
  const safeCloser =
    closer.level === 3
      ? { text: null, level: 3 as const }
      : { text: closer.text, level: closer.level };

  return {
    decision: pack.decision,
    family: pack.family,
    source: pack.source,
    flagshipId: pack.flagshipId,
    templateId: pack.templateId,
    sessionId: pack.sessionId,
    locale: pack.locale,
    repaired: pack.repaired,
    answers: [indices[0], indices[1], indices[2]],
    selections: [selections[0], selections[1], selections[2]],
    closer: safeCloser,
  };
}

/** Keep answer drafts on back navigation. Each step is explicitly confirmed again before continuing. */
export function rewindCheckupAnswers(answers: readonly (number | null)[], target: number): Array<number | null> {
  if (!Number.isInteger(target) || target < 0 || target > 2) throw new RangeError("Invalid question index");
  return [0, 1, 2].map(index => answers[index] ?? null);
}
