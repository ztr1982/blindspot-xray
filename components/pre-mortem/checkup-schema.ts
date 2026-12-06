/**
 * 决策推演 · 第一期数据契约与校验层
 *
 * 本模块是纯 TypeScript（无 React、无运行时依赖、无 DOM），客户端与服务端共用。
 * 术语严格遵循 docs/决策推演_三问对话重设计方案_2026-12-01.md（含 v1.2 修订）：
 * - 回声 = options[].echo，直接挂在选项上；当用户选择非常确定的肯定/有兜底选项时，
 *   echo 须置为 null（页面不弹任何回声，也不凑「已记下」）。
 * - 问题数量支持 2–4 题（固定前两题带 low/mid/high 极性用于收束表与第二部分预取，最后一题留白收口）；
 *   每题支持 2–4 个真实情境选项。
 * - 两声音 = Q2 回声消散后追加的一句「可能浮现的念头」，仅在 Q2 本身触发了回声时伴随播放。
 * - 重锤 / 收束句 = closers[<Q1极性>-<Q2极性>]，开场一次产出，答完后由颗粒聚合揭示。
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

export const CHECKUP_QUESTION_COUNT = { min: 2, max: 4 } as const;
export const CHECKUP_OPTION_COUNT = { min: 2, max: 4 } as const;

/** A 表（人工内容）/ B 表（模型内容）共用的长度上限。 */
export const CHECKUP_LIMITS = {
  zh: { prompt: 45, label: 20, echo: 32, closer: 62, thought: 32 },
  en: {
    prompt: 115,
    label: 52,
    echoWords: 20,
    echoChars: 120,
    closerWords: 34,
    closerChars: 220,
    thoughtWords: 20,
    thoughtChars: 120,
  },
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
  { re: /建议你|你应该|更稳|更理性|你错了/, why: "裁决或建议禁词" },
];

/** 收束句额外红线：不能出现任何数字（⑥ 具象只列项目、不报金额）。 */
const CLOSER_EXTRA_PATTERNS: ReadonlyArray<{ re: RegExp; why: string }> = [
  { re: /[0-9０-９]/, why: "收束句不得出现未经核验的数字" },
  { re: /[!！]/, why: "感叹号" },
  { re: /你就是|凭什么|难道|别担心|我理解|这很正常|太冒险|不理性/, why: "语气红线" },
  { re: /只会|必然会|肯定会|注定会|说明你/, why: "收束句应表达可能存在的顾虑，不得下结论式断语" },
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
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.prompt) {
    return `问题超过 ${CHECKUP_LIMITS.zh.prompt} 字`;
  }
  if (locale === "en" && textLength(raw) > CHECKUP_LIMITS.en.prompt) return "问题过长";
  return bannedHit(raw, false);
}

export function checkLabel(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "选项为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.label) {
    return `选项超过 ${CHECKUP_LIMITS.zh.label} 字`;
  }
  if (locale === "en" && textLength(raw) > CHECKUP_LIMITS.en.label) return "选项过长";
  return bannedHit(raw, false);
}

export function checkEcho(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "回声为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.echo) {
    return `回声超过 ${CHECKUP_LIMITS.zh.echo} 字`;
  }
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.echoWords) return `回声超过 ${CHECKUP_LIMITS.en.echoWords} 词`;
    if (textLength(raw) > CHECKUP_LIMITS.en.echoChars) return "回声过长";
  }
  if ((raw.match(/[?？]/g) || []).length >= 2) return "连续两个反问";
  return bannedHit(raw, false);
}

/**
 * 去掉回声开头与选项原文完全重合的机械复述前缀（例如「能撑一年左右。再往后呢？」→「再往后呢？」）。
 * 必须紧跟标点或空白才剥离，防止误伤英文同前缀词；剥完为空时返回空串。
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
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.thought) {
    return `念头超过 ${CHECKUP_LIMITS.zh.thought} 字`;
  }
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.thoughtWords) return `念头超过 ${CHECKUP_LIMITS.en.thoughtWords} 词`;
    if (textLength(raw) > CHECKUP_LIMITS.en.thoughtChars) return "念头过长";
  }
  return bannedHit(raw, false);
}

export function checkCloser(text: string, locale: CheckupLocale): string | null {
  if (typeof text !== "string" || !text.trim()) return "收束句为空";
  const raw = text.trim();
  if (locale === "zh" && textLength(raw) > CHECKUP_LIMITS.zh.closer) {
    return `收束句超过 ${CHECKUP_LIMITS.zh.closer} 字`;
  }
  if (locale === "en") {
    if (wordCount(raw) > CHECKUP_LIMITS.en.closerWords) return `收束句超过 ${CHECKUP_LIMITS.en.closerWords} 词`;
    if (textLength(raw) > CHECKUP_LIMITS.en.closerChars) return "收束句过长";
  }
  return bannedHit(raw, true);
}

/* ────────────────────────── 人工内容定义（A 表，构建/提交前校验） ────────────────────────── */

export interface LocalizedOption {
  id: string;
  label: LocalizedText;
  /** 笃定/有稳妥退路的肯定答案设为 null（静默不弹回声）；最后一题通常为 null，若有特定担忧亦可附温和追问。 */
  echo: LocalizedText | null;
  /** Q1/Q2 必须是 low|mid|high；Q3 及以后为 null。 */
  polarity: Polarity | null;
}

export interface LocalizedQuestion {
  axis: string;
  prompt: LocalizedText;
  options: readonly LocalizedOption[];
}

export interface LocalizedVoices {
  /** 「两声音」第二句：仅在 Q2 选出触发回声的回答时，于第一句回声淡出后单独浮现的补充念头。 */
  thought: LocalizedText;
}

export type BranchChoiceId = "a" | "b" | "c" | "d";

export const BRANCH_CHOICE_IDS: readonly BranchChoiceId[] = ["a", "b", "c", "d"] as const;

export function isBranchChoiceId(value: unknown): value is BranchChoiceId {
  return value === "a" || value === "b" || value === "c" || value === "d";
}

export interface LocalizedBranchChoice {
  id: BranchChoiceId;
  label: LocalizedText;
}

export interface CheckupBranchChoice {
  id: BranchChoiceId;
  label: string;
}

export interface LocalizedPackDefinition {
  family: CheckupFamily;
  questions: readonly LocalizedQuestion[];
  /** 只有旗舰写死；实时/兜底为 null。 */
  voices: LocalizedVoices | null;
  closers: Record<string, LocalizedText>;
  /** 第二级兜底：本地通用收束句。 */
  closerGeneric: LocalizedText;
  /** 第三级兜底：中性完成标题。 */
  neutralTitle: LocalizedText;
  /** 基础信息盘点完成后，由玩家亲手抉择的主推演路径入口（2–4 条：A / B / C / D）。 */
  branchChoices?: readonly LocalizedBranchChoice[];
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
  questions: CheckupQuestion[];
  voices: CheckupVoices | null;
  closers: Record<string, string>;
  closerGeneric: string;
  neutralTitle: string;
  /** 极薄的决定文本不做通用收束，直接走第三级静默跳过。 */
  allowGenericCloser: boolean;
  /** 本轮是否发生过本地修复（用于验收与排障，不展示给用户）。 */
  repaired: boolean;
  /** 基础信息盘点完成后供玩家点选的推演入口（支持 2–4 条路径）。 */
  branchChoices?: readonly CheckupBranchChoice[];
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
  continueDown: string;
}

export function localized(def: LocalizedText, locale: CheckupLocale): string {
  return locale === "en" ? (def.en || def.zh) : def.zh;
}

function clipClause(raw: string, maxChars: number): string {
  const cleaned = raw
    .replace(/^[，,、\s：:]+|[？?！!。．.\s，,、]+$/g, "")
    .replace(/^(?:请问|我|自己|现在|目前|毕业后|到底|究竟|是|该不该|要不要|能不能|考虑|纠结|准备|打算|想)+/, "")
    .trim();
  const arr = Array.from(cleaned);
  return arr.length > maxChars ? arr.slice(0, maxChars).join("") : cleaned;
}

function stripChoiceTailZh(text: string): string {
  return text
    .replace(
      /[，,、\s]*(?:(?:到底|究竟)?(?:该|要)?(?:怎么|如何|咋)?(?:选[择取]?|挑)|选哪[个条家边种位]?|去哪[个条家边]?|走哪条|挑哪[个家]?|该去哪|哪[个条家]?更?[好强合适靠谱划算]|怎么办|怎么决定|该咋选|求建议)\s*$/,
      "",
    )
    .trim();
}

function isBackgroundClauseZh(clause: string): boolean {
  const c = clause.trim();
  if (!c || Array.from(c).length < 2) return true;
  if (/^(?:怎么|如何|咋|哪[个条家]?|选哪|该去哪|怎么办)/.test(c)) return true;
  if (/^(?:目前|现在|今年|近来|最近|手[里头]有|面临|摆在面前|其实|由于|因为|虽然|工作了|毕业后|已经)/.test(c) && Array.from(c).length >= 5) {
    return true;
  }
  if (/(?:[两三四234][个家条项]|几个|几家)(?:offer|选择|方向|去向|工作|路)/i.test(c)) return true;
  return false;
}

function extractOptionCoreZh(clause: string, maxChars = 8): string {
  let c = stripChoiceTailZh(clause)
    .replace(/^[，,、\s：:]+|[？?！!。．.\s，,、]+$/g, "")
    .replace(/^(?:方案[一二三四A-D1-4]|第[一二三四]个?)[：:\s]*/i, "")
    .replace(/^(?:请问|我|自己|到底|究竟|或者|还是|选择)\s*/, "")
    .trim();
  // 把「大厂高薪但压力大」在转折词前截出核心特征
  const contrastParts = c.split(/(?:但是|可是|不过|然而|只是|但|却)/);
  if (contrastParts[0] && Array.from(contrastParts[0].trim()).length >= 2) {
    c = contrastParts[0].trim();
  }
  // 若转折前仍偏长且连着多个修饰（如「小厂压力小薪水尚可」），优先切在次级修饰前保持可读
  if (Array.from(c).length > 7) {
    const subMatch = c.match(/^(.{3,7}?)(?:薪水|工资|待遇|收入|发展|晋升|前途|前景|时间|生活)/);
    if (subMatch && subMatch[1] && Array.from(subMatch[1]).length >= 3) {
      c = subMatch[1].trim();
    }
  }
  return clipClause(c, maxChars);
}

function deriveMultiWayBranchesZh(raw: string): CheckupBranchChoice[] | null {
  const hasExplicitBinaryYn = /(?:要不要|该不该|值不值得|适不适合|能不能|应不应该|划算吗|好不好)/.test(raw);
  const sepCount = (raw.match(/、|还是|或者/g) || []).length;
  const hasChoicePrompt = /(?:怎么选|如何选|怎么挑|选哪|走哪|去哪|挑哪|哪[个条家]?好|怎么办|还是|或者)/.test(raw);

  if (hasExplicitBinaryYn && sepCount < 2) return null;

  // 若前置冒号带总起句（如「三个offer怎么选：大厂…，小厂…，国企…」），只拆冒号后半段
  const colonSplit = raw.split(/[：:]/);
  const target =
    colonSplit.length >= 2 && /[，,、]|还是|或者/.test(colonSplit[colonSplit.length - 1])
      ? colonSplit.slice(1).join("：")
      : raw;

  const trimmed = stripChoiceTailZh(target);

  // 优先按「、 / 还是 / 或者」切并列枚举
  let parts = trimmed
    .split(/\s*[、/|；;]+\s*|\s*(?:还是|或者|vs\.?)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  // 若未用顿号/「还是」切成 3+ 项且明确是「怎么选」类对比问句，再允许按中英文逗号切分选项
  if (parts.length < 3 && hasChoicePrompt && !hasExplicitBinaryYn && /[，,]/.test(trimmed)) {
    const commaParts = trimmed
      .split(/[，,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const nonBg = commaParts.filter((p) => !isBackgroundClauseZh(p));
    if (nonBg.length >= 2 && nonBg.length <= 4) {
      parts = nonBg;
    }
  }

  // 再展开单段内残留的「、/还是/或者」
  if (parts.length >= 2) {
    const expanded: string[] = [];
    for (const part of parts) {
      if (/[、]|还是|或者/.test(part)) {
        const sub = part.split(/\s*[、]+\s*|\s*(?:还是|或者)\s*/).map((s) => s.trim()).filter(Boolean);
        expanded.push(...sub);
      } else {
        expanded.push(part);
      }
    }
    parts = expanded.filter((p) => !isBackgroundClauseZh(p));
  }

  // 单项切不成对比则退回常规二元逻辑；2~4 项则生成对应入口
  if (parts.length < 2) return null;
  if (parts.length === 2 && !/[，,].*[怎么挑选]/.test(raw) && sepCount === 0) return null;

  const cores: string[] = [];
  const seen = new Set<string>();
  for (const p of parts.slice(0, 4)) {
    const core = extractOptionCoreZh(p, 8);
    if (Array.from(core).length < 2 || seen.has(core)) continue;
    const label = `试试「${core}」`;
    if (checkLabel(label, "zh")) continue;
    seen.add(core);
    cores.push(label);
  }
  if (cores.length < 2) return null;
  if (cores.length === 2 && sepCount === 0 && !/(?:怎么选|如何选|怎么挑|选哪|挑哪)/.test(raw)) return null;

  return cores.map((label, idx) => ({
    id: BRANCH_CHOICE_IDS[idx],
    label,
  }));
}

function deriveMultiWayBranchesEn(raw: string): CheckupBranchChoice[] | null {
  const cleaned = raw
    .replace(
      /[,;\-—\s]*(?:which\s+(?:one|option|path)\b.*|what\s+should\s+i\s+(?:pick|choose)\b.*|how\s+(?:should\s+i|to)\s+(?:choose|decide)\b.*)$/i,
      "",
    )
    .replace(/^(?:should\s+i\s+(?:pick|choose|go\s+with|try)\s+|between\s+)/i, "")
    .trim();
  const hasCommaList = /,.*,/.test(cleaned) || /,\s*(?:or|vs\.?)\s+/i.test(cleaned);
  if (!hasCommaList) return null;

  const parts = cleaned
    .split(/\s*,\s*(?:or\s+|vs\.?\s+)?|\s+(?:or|vs\.?)\s+|\s*[/|;]\s*/i)
    .map((p) => p.trim().replace(/^(?:or|and)\s+/i, "").trim())
    .filter((p) => p.length >= 2);

  if (parts.length < 3) return null;
  const out: CheckupBranchChoice[] = [];
  const seen = new Set<string>();
  for (const p of parts.slice(0, 4)) {
    const clipped = p.length > 22 ? p.slice(0, 22).trim() : p;
    const label = `Try "${clipped}"`;
    if (seen.has(label) || checkLabel(label, "en")) continue;
    seen.add(label);
    out.push({ id: BRANCH_CHOICE_IDS[out.length], label });
  }
  return out.length >= 3 ? out : null;
}

/** 从决定文本提取 2–4 条推演路径入口；实时模型若给出更优入口则优先用模型结果。 */
export function deriveDecisionBranchChoices(
  decision: string,
  locale: CheckupLocale,
): readonly CheckupBranchChoice[] {
  const raw = (decision || "").trim().replace(/[？?！!。．.\s]+$/g, "");
  if (locale === "en") {
    const multiEn = deriveMultiWayBranchesEn(raw);
    if (multiEn) return multiEn;
    const orMatch = raw.match(/^(?:should\s+i\s+)?(.+?)\s+(?:or|vs\.?)\s+(.+)$/i);
    if (orMatch) {
      const a = orMatch[1].trim().slice(0, 24);
      const b = orMatch[2].trim().slice(0, 24);
      if (a.length >= 2 && b.length >= 2) {
        return [
          { id: "a", label: `Try "${a}"` },
          { id: "b", label: `Try "${b}"` },
        ];
      }
    }
    return [
      { id: "a", label: "Try making this move" },
      { id: "b", label: "Hold & wait in place" },
    ];
  }

  const multiZh = deriveMultiWayBranchesZh(raw);
  if (multiZh) return multiZh;

  const cmp = raw.match(/(.{2,30}?)\s*(?:还是|或者|or|vs\.?)\s*(.{2,30})/i);
  if (cmp) {
    const firstRaw = cmp[1].includes("，") ? (cmp[1].split(/[，,]/).pop() || cmp[1]) : cmp[1];
    const a = clipClause(firstRaw, 10);
    const b = clipClause(stripChoiceTailZh(cmp[2]), 10);
    if (a.length >= 2 && b.length >= 2 && a !== b) {
      return [
        { id: "a", label: `试试「${a}」` },
        { id: "b", label: `试试「${b}」` },
      ];
    }
  }
  const yn = raw.match(/(?:要不要|该不该|值不值得|适不适合|是不是|能不能|打算|考虑|想)\s*(.{2,22})/);
  if (yn) {
    const core = clipClause(stripChoiceTailZh(yn[1]), 10);
    if (core.length >= 2) {
      return [
        { id: "a", label: `试试「${core}」` },
        { id: "b", label: `先观望暂不「${Array.from(core).slice(0, 6).join("")}」` },
      ];
    }
  }
  const shortCore = clipClause(raw, 8);
  if (shortCore.length >= 2) {
    return [
      { id: "a", label: `试试「${shortCore}」` },
      { id: "b", label: "先按兵不动稳在原地" },
    ];
  }
  return [
    { id: "a", label: "试试「迈出这一步」" },
    { id: "b", label: "先暂缓不迈这步" },
  ];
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
      polarity: qi < 2 ? o.polarity : null,
    })),
  }));

  const closers: Record<string, string> = {};
  for (const key of CLOSER_KEYS) {
    const value = def.closers[key];
    if (value) closers[key] = localized(value, locale);
  }

  const branchChoices: readonly CheckupBranchChoice[] =
    def.branchChoices && def.branchChoices.length >= 2
      ? def.branchChoices.slice(0, 4).map((b, bi) => ({
          id: BRANCH_CHOICE_IDS[bi],
          label: localized(b.label, locale),
        }))
      : deriveDecisionBranchChoices(meta.decision, locale);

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
    branchChoices,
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
    if (def.questions.length < CHECKUP_QUESTION_COUNT.min || def.questions.length > CHECKUP_QUESTION_COUNT.max) {
      errors.push(`${at}: 题数必须在 ${CHECKUP_QUESTION_COUNT.min}–${CHECKUP_QUESTION_COUNT.max} 之间`);
    }
    def.questions.forEach((q, qi) => {
      const why = checkPrompt(localized(q.prompt, locale), locale);
      if (why) errors.push(`${at}.Q${qi + 1}.prompt: ${why}`);
      if (!q.options || q.options.length < CHECKUP_OPTION_COUNT.min || q.options.length > CHECKUP_OPTION_COUNT.max) {
        errors.push(`${at}.Q${qi + 1}: 选项数必须在 ${CHECKUP_OPTION_COUNT.min}–${CHECKUP_OPTION_COUNT.max} 之间`);
        return;
      }
      q.options.forEach((o, oi) => {
        const prefix = `${at}.Q${qi + 1}.O${oi + 1}`;
        const labelWhy = checkLabel(localized(o.label, locale), locale);
        if (labelWhy) errors.push(`${prefix}.label: ${labelWhy}`);
        if (qi < 2) {
          if (!isPolarity(o.polarity)) errors.push(`${prefix}.polarity: Q1/Q2 必须为 low|mid|high`);
        } else if (o.polarity !== null) {
          errors.push(`${prefix}.polarity: Q${qi + 1} 必须为 null`);
        }
        // 非 null 的回声必须逐条合规且禁止复述选项原文；null 表示肯定/无需打扰选项的故意静默
        if (o.echo !== null) {
          const echoText = localized(o.echo, locale);
          const echoWhy = checkEcho(echoText, locale);
          if (echoWhy) errors.push(`${prefix}.echo: ${echoWhy}`);
          else if (stripEchoOptionPrefix(echoText, localized(o.label, locale), locale) !== echoText.trim()) {
            errors.push(`${prefix}.echo: 不得重复选项原文开头`);
          }
        }
      });
      if (qi < 2) {
        const seen = q.options.map((o) => o.polarity);
        for (const p of POLARITIES) {
          if (seen.indexOf(p) === -1 && !(q.options.length === 2 && p === "mid")) {
            errors.push(`${at}.Q${qi + 1}: 缺少极性 ${p}`);
          }
        }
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
    if (def.branchChoices) {
      if (def.branchChoices.length < 2 || def.branchChoices.length > 4) {
        errors.push(`${at}.branchChoices: 需包含 2–4 个路线入口`);
      } else {
        def.branchChoices.forEach((b, bi) => {
          const bWhy = checkLabel(localized(b.label, locale), locale);
          if (bWhy) errors.push(`${at}.branchChoices[${bi}].label: ${bWhy}`);
        });
      }
    }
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

export interface RuntimeBranchChoice {
  id?: string;
  label?: string;
}

export interface RuntimeQuestionsPayload {
  questions?: RuntimeQuestion[];
  closers?: Record<string, string>;
  branches?: RuntimeBranchChoice[];
  voices?: { thought?: string | null } | null;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/**
 * 单次模型响应的运行时校验 + 纯本地修复。**绝不发起第二次模型请求**。
 * - 题数支持 2–4 题（默认向 3–4 题对齐），选项数支持 2–4 个。
 * - 结构层（问题、选项、Q1/Q2 极性）失效 → 整题换本地兜底题。
 * - 文案层：允许肯定选项携带 `echo: null` 静默推进；若非空 echo 不合规或仅重复原文，则清为 null（静默，不强行弹出多余旁白）。
 * - 任一 Q1/Q2 题被替换 → 原模型收束表整体作废，改用本地收束表。
 */
export function repairModelContent(
  raw: unknown,
  base: CheckupPack,
): {
  questions: CheckupQuestion[];
  closers: Record<string, string>;
  replaced: boolean;
  coreReplaced: boolean;
  notes: string[];
  branchChoices: readonly CheckupBranchChoice[];
  voices: CheckupVoices | null;
} {
  const notes: string[] = [];
  const locale = base.locale;
  const payload: RuntimeQuestionsPayload = record(raw) ? (raw as unknown as RuntimeQuestionsPayload) : {};
  const fallbackBranches = base.branchChoices || deriveDecisionBranchChoices(base.decision, locale);
  let branchChoices: readonly CheckupBranchChoice[] = fallbackBranches;
  if (Array.isArray(payload.branches) && payload.branches.length >= 2) {
    const picked: CheckupBranchChoice[] = [];
    const seenBranchLabels = new Set<string>();
    for (const rawBranch of payload.branches.slice(0, 4)) {
      const lbl = asText(rawBranch?.label);
      if (!lbl || seenBranchLabels.has(lbl) || checkLabel(lbl, locale)) continue;
      seenBranchLabels.add(lbl);
      picked.push({ id: BRANCH_CHOICE_IDS[picked.length], label: lbl });
    }
    if (picked.length >= 2) {
      branchChoices = picked;
    }
  }
  let voices: CheckupVoices | null = base.voices ? { ...base.voices } : null;
  if (record(payload.voices) && typeof payload.voices.thought === "string") {
    const thought = asText(payload.voices.thought);
    if (thought && !checkThought(thought, locale)) {
      voices = { thought };
    }
  }
  const rawQuestions = Array.isArray(payload.questions) ? payload.questions : [];
  const desiredCount =
    rawQuestions.length >= CHECKUP_QUESTION_COUNT.min && rawQuestions.length <= CHECKUP_QUESTION_COUNT.max
      ? rawQuestions.length
      : base.questions.length;

  const questions: CheckupQuestion[] = [];
  let replaced = false;
  let coreReplaced = false;

  if (rawQuestions.length < CHECKUP_QUESTION_COUNT.min) {
    replaced = true;
    coreReplaced = true;
    notes.push(`模型题数不足 ${CHECKUP_QUESTION_COUNT.min} → 整套回退本地题包`);
    return {
      questions: base.questions.map((item) => ({
        ...item,
        options: item.options.map((opt) => ({ ...opt })),
      })),
      closers: { ...base.closers },
      replaced,
      coreReplaced,
      notes,
      branchChoices,
      voices: base.voices ? { ...base.voices } : null,
    };
  }

  for (let qi = 0; qi < desiredCount; qi++) {
    const candidate = rawQuestions[qi];
    const local = base.questions[qi] ?? base.questions[base.questions.length - 1];
    let valid =
      record(candidate) &&
      Array.isArray(candidate.options) &&
      candidate.options.length >= CHECKUP_OPTION_COUNT.min &&
      candidate.options.length <= CHECKUP_OPTION_COUNT.max;
    let prompt = "";
    let options: CheckupOption[] = [];

    if (valid && candidate) {
      prompt = asText(candidate.prompt);
      const promptWhy = checkPrompt(prompt, locale);
      if (promptWhy) {
        valid = false;
        notes.push(`Q${qi + 1}.prompt ${promptWhy}`);
      }
    }
    if (valid && candidate && candidate.options) {
      const seenLabels = new Set<string>();
      const seenPolarity = new Set<string>();
      options = candidate.options.map((o, oi) => {
        const label = asText(o && o.label);
        const labelWhy = checkLabel(label, locale);
        if (labelWhy) {
          valid = false;
          notes.push(`Q${qi + 1}.O${oi + 1}.label ${labelWhy}`);
        }
        if (seenLabels.has(label)) {
          valid = false;
          notes.push(`Q${qi + 1}.O${oi + 1}.label 重复`);
        }
        seenLabels.add(label);
        const polarity = qi < 2 && isPolarity(o && o.polarity) ? (o.polarity as Polarity) : null;
        if (qi < 2) {
          if (!isPolarity(o && o.polarity)) {
            valid = false;
            notes.push(`Q${qi + 1}.O${oi + 1}.polarity 非法`);
          } else {
            seenPolarity.add(o.polarity as string);
          }
        }
        return { id: `q${qi + 1}-o${oi + 1}`, label, echo: null as string | null, polarity };
      });
      if (qi < 2) {
        for (const p of POLARITIES) {
          if (!seenPolarity.has(p) && !(candidate.options.length === 2 && p === "mid")) {
            valid = false;
            notes.push(`Q${qi + 1} 缺极性 ${p}`);
          }
        }
      }
      if (valid && candidate.options) {
        options = options.map((o, oi) => {
          const source = candidate.options?.[oi];
          if (source?.echo === null || source?.echo === undefined) {
            return { ...o, echo: null };
          }
          const rawEcho = asText(source.echo);
          if (!rawEcho) return { ...o, echo: null };
          const stripped = stripEchoOptionPrefix(rawEcho, o.label, locale);
          if (!stripped) {
            notes.push(`Q${qi + 1}.O${oi + 1}.echo 仅含重复前缀 → 静默`);
            return { ...o, echo: null };
          }
          const why = checkEcho(stripped, locale);
          if (why) {
            notes.push(`Q${qi + 1}.O${oi + 1}.echo ${why} → 静默`);
            return { ...o, echo: null };
          }
          return { ...o, echo: stripped };
        });
      }
    }

    if (!valid) {
      questions.push(local);
      replaced = true;
      if (qi < 2) coreReplaced = true;
      notes.push(`Q${qi + 1} 整题换成本地题`);
    } else {
      questions.push({
        axis: asText(candidate?.axis) || local.axis,
        prompt,
        options,
      });
    }
  }

  let closers: Record<string, string>;
  if (coreReplaced) {
    closers = { ...base.closers };
    notes.push("核心题被替换 → 使用本地题包收束表");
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
    questions,
    closers,
    replaced,
    coreReplaced,
    notes,
    branchChoices,
    voices: coreReplaced ? (base.voices ? { ...base.voices } : null) : voices,
  };
}

/**
 * 选项回声解析：
 * - 肯定/笃定选项（`echo === null`）主动返回 `null`，页面静默不弹回声。
 * - 携带追问回声时先剥离可能意外重复的选项原文前缀；若无效亦静默返回 `null`。
 */
export function echoFor(option: CheckupOption, locale: CheckupLocale): string | null {
  if (!option.echo) return null;
  const cleaned = stripEchoOptionPrefix(option.echo, option.label, locale);
  if (cleaned && !checkEcho(cleaned, locale)) return cleaned;
  return null;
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

/* ────────────────────────── P2 回调接缝 ────────────────────────── */

/** 单题的选择快照：题面 + 所选选项文字 + 该选项极性（Q3+ 恒为 null）。 */
export interface CheckupSelection {
  prompt: string;
  option: string;
  polarity: Polarity | null;
}

/**
 * P2（第二部分三站）的输入快照。
 *
 * 约束：
 * - 全部是**新建实例**，不与 pack / 组件 state 共享引用；
 * - 不含用户未提供的信息（不推断、不补全）；
 * - `closer.text` 在第三级兜底时恒为 null。
 */
export interface CheckupImportedXRayItem {
  customText?: string;
  intent?: "actual" | "hypothesis" | "unknown";
  label: string;
  valueLabel: string;
}

export interface CheckupImportedXRayMemory {
  contextSnapshotId?: string;
  contextRevision?: number;
  sandboxId: string;
  conditionSummary: string;
  items: readonly CheckupImportedXRayItem[];
  fitCount: number;
  conflictCount: number;
  verdictLabel?: string;
  blindSpotTitles?: readonly string[];
}

export interface CheckupContinuePayload {
  decision: string;
  family: CheckupFamily;
  source: CheckupSourceKind;
  flagshipId: string | null;
  templateId: string | null;
  sessionId: string;
  locale: CheckupLocale;
  repaired: boolean;
  /** 各题所选选项下标（0 基），长度与 pack.questions.length 对齐。 */
  answers: number[];
  selections: CheckupSelection[];
  closer: { text: string | null; level: 1 | 2 | 3 };
  /** 玩家在第一部分末尾亲自点选的推演大方向（A / B / C / D）。 */
  chosenBranch?: BranchChoiceId;
  chosenBranchLabel?: string;
  branchChoices?: readonly CheckupBranchChoice[];
  /** 若由「建议筛选」导入记忆启动，携带当时的筛选条件快照进第二部分与报告。 */
  xrayMemory?: CheckupImportedXRayMemory;
}

/**
 * 把全部回答 + 收束结果装配成 P2 可用的快照。
 *
 * 任一题未作答、非整数、越界，或题包缺项 → 返回 null（绝不留半份 payload）。
 */
export function buildContinuePayload(
  pack: CheckupPack,
  answers: ReadonlyArray<number | null>,
  closer: { text: string | null; level: 1 | 2 | 3 },
  branch?: CheckupBranchChoice,
  xrayMemory?: CheckupImportedXRayMemory,
): CheckupContinuePayload | null {
  const expected = pack.questions.length;
  if (expected < CHECKUP_QUESTION_COUNT.min || answers.length !== expected) return null;

  const indices: number[] = [];
  const selections: CheckupSelection[] = [];

  for (let i = 0; i < expected; i++) {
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

  const safeCloser =
    closer.level === 3
      ? { text: null, level: 3 as const }
      : { text: closer.text, level: closer.level };

  const clonedBranches = pack.branchChoices
    ? pack.branchChoices.map((b) => ({ ...b }))
    : undefined;

  const clonedXRay = xrayMemory
    ? {
        sandboxId: xrayMemory.sandboxId,
        ...(xrayMemory.contextSnapshotId ? { contextSnapshotId: xrayMemory.contextSnapshotId } : {}),
        ...(xrayMemory.contextRevision !== undefined ? { contextRevision: xrayMemory.contextRevision } : {}),
        conditionSummary: xrayMemory.conditionSummary,
        items: xrayMemory.items.map((item) => ({ label: item.label, valueLabel: item.valueLabel, ...(item.customText ? { customText: item.customText } : {}), ...(item.intent ? { intent: item.intent } : {}) })),
        fitCount: xrayMemory.fitCount,
        conflictCount: xrayMemory.conflictCount,
        ...(xrayMemory.verdictLabel ? { verdictLabel: xrayMemory.verdictLabel } : {}),
        ...(xrayMemory.blindSpotTitles ? { blindSpotTitles: [...xrayMemory.blindSpotTitles] } : {}),
      }
    : undefined;

  return {
    decision: pack.decision,
    family: pack.family,
    source: pack.source,
    flagshipId: pack.flagshipId,
    templateId: pack.templateId,
    sessionId: pack.sessionId,
    locale: pack.locale,
    repaired: pack.repaired,
    answers: indices,
    selections,
    closer: safeCloser,
    ...(branch ? { chosenBranch: branch.id, chosenBranchLabel: branch.label } : {}),
    ...(clonedBranches ? { branchChoices: clonedBranches } : {}),
    ...(clonedXRay ? { xrayMemory: clonedXRay } : {}),
  };
}

/** Keep answer drafts on back navigation across 2–4 questions. Each step is explicitly confirmed again before continuing. */
export function rewindCheckupAnswers(
  answers: readonly (number | null)[],
  target: number,
  questionCount: number = answers.length || 3,
): Array<number | null> {
  const total = Math.max(CHECKUP_QUESTION_COUNT.min, questionCount);
  if (!Number.isInteger(target) || target < 0 || target >= total) {
    throw new RangeError("Invalid question index");
  }
  return Array.from({ length: total }, (_, index) => answers[index] ?? null);
}
