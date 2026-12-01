/**
 * 决策推演 · 第一期全本地内容（人工写死、逐句审定）
 *
 * 命名有意不一致：界面与文档叫「决策推演 / Decision Rehearsal」，
 * 代码标识符（checkup-*、CheckupPack…）保持原名不动，详见 checkup-schema.ts 头注释。
 *
 * 内容边界（优先于方案书旧句）：
 * 1. 不编造用户处境：不写未经确认的金额、余额预测、个人经历或心理归因；
 *    不直接断言「简历是空的」「老家的房子有了」「不敢谈价」这类话。
 * 2. 「两声音」第二行是一种**可能浮现的念头**：界面另有明文标注，
 *    文案本身带「也许 / 说不定」等限定语，破折号与引号都不当作用户表达过的证据。
 * 3. 收束句只列项目、不报金额，一律条件式或基于用户已选答案的中性追问，不出现数字。
 * 4. Q3 的 polarity 与 echo 恒为 null（留白）；回声只挂在选项的 echo 字段上。
 *
 * 本文件零运行时依赖，可被服务端（本地兜底）与客户端同时引用。
 * 所有人工内容在 scripts/verify-decision-checkup.cjs 中做构建/提交前校验。
 */

import type {
  CheckupLocale,
  CheckupShellCopy,
  LocalizedOption,
  LocalizedPackDefinition,
  LocalizedQuestion,
  LocalizedText,
  Polarity,
} from "./checkup-schema";

function t(zh: string, en: string): LocalizedText {
  return { zh, en };
}

function opt(id: string, zh: string, en: string, echoZh: string | null, echoEn: string | null, polarity: Polarity | null): LocalizedOption {
  return {
    id,
    label: t(zh, en),
    echo: echoZh === null ? null : t(echoZh, echoEn ?? echoZh),
    polarity,
  };
}

function q(axis: string, promptZh: string, promptEn: string, options: readonly [LocalizedOption, LocalizedOption, LocalizedOption]): LocalizedQuestion {
  return { axis, prompt: t(promptZh, promptEn), options };
}

function closerMap(zh: readonly string[], en: readonly string[]): Record<string, LocalizedText> {
  const keys = ["low-low", "low-mid", "low-high", "mid-low", "mid-mid", "mid-high", "high-low", "high-mid", "high-high"];
  const out: Record<string, LocalizedText> = {};
  for (let i = 0; i < keys.length; i++) out[keys[i]] = t(zh[i], en[i]);
  return out;
}

const GENERIC_CLOSER = t(
  "这三句先聊到这儿。剩下的，由你自己拿主意。",
  "That is the three questions. The call is yours.",
);
const NEUTRAL_TITLE = t("聊完了。", "That's it for now.");

/* ────────────────────────── 四套旗舰 ────────────────────────── */

const RESIGN_CLOSERS_ZH = [
  "收入接不上的月份，社保、房租、吃饭都不会停。上一次没真正开始。",
  "收入接不上的月份，社保、房租、吃饭都不会停。有过一两个月，后来停在哪儿？",
  "收入接不上的月份，社保、房租、吃饭都不会停。坚持过半年以上，条件还一样吗？",
  "能撑一年左右，边界就在那里。没真正开始，从哪一步算起？",
  "能撑一年左右，边界就在那里。有过一两个月，这次靠什么接上？",
  "能撑一年左右，边界就在那里。坚持过半年以上，条件一样吗？",
  "家里能托底，期限还是个未知数。没真正开始，第一步在哪？",
  "家里能托底，期限还是个未知数。有过一两个月，后来停在哪儿？",
  "钱和坚持都还算稳。那第三个问题里，你最输不起的是哪一块？",
];
const RESIGN_CLOSERS_EN = [
  "With no income coming in, insurance, rent and food do not pause. Last time never really started.",
  "With no income coming in, insurance, rent and food do not pause. A month or two before — where did it stop?",
  "With no income coming in, insurance, rent and food do not pause. Six months or more before — same conditions?",
  "About a year of room; the edge is visible. Last time never really started — where does this one begin?",
  "About a year of room; the edge is visible. A month or two before — what carries it further this time?",
  "About a year of room; the edge is visible. Six months or more before — are the conditions the same?",
  "Family can cover it; how long remains open. Last time never really started — where is step one?",
  "Family can cover it; how long remains open. A month or two before — where did it stop?",
  "Money and follow-through both look steady. Then the third question: what can you least afford to lose?",
];

export const FLAGSHIP_RESIGN: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果暂时没有收入进来，你能撑多久？", "If no income comes in for a while, how long can you hold out?", [
      opt("r-q1-low", "撑不过三个月", "Under three months", "撑不过三个月。后面靠什么接？", "Under three months. What comes after that?", "low"),
      opt("r-q1-mid", "能撑一年左右", "About a year", "能撑一年左右。再往后呢？", "About a year. And after that?", "mid"),
      opt("r-q1-high", "家里能托底", "Family can cover it", "家里能托底。这份托底有期限吗？", "Family can cover it. For how long?", "high"),
    ]),
    q("discipline", "上一次需要长期坚持的事，你走到了哪一步？", "The last thing that needed long effort — how far did you get?", [
      opt("r-q2-low", "没真正开始", "Never really started", "没真正开始。这次从哪一步起？", "Never really started. Where would this one begin?", "low"),
      opt("r-q2-mid", "有过一两个月", "A month or two", "有过一两个月。上次停在哪里？", "A month or two. Where did it stop?", "mid"),
      opt("r-q2-high", "坚持过半年以上", "Six months or more", "坚持过半年以上。这次条件一样吗？", "Six months or more. Are the conditions the same?", "high"),
    ]),
    q("stake", "如果不成，你最输不起的是什么？", "If it does not work out, what can you least afford to lose?", [
      opt("r-q3-a", "眼下的收入", "Current income", null, null, null),
      opt("r-q3-b", "家里人的看法", "Family's view", null, null, null),
      opt("r-q3-c", "还能重来的时间", "Time to start over", null, null, null),
    ]),
  ],
  voices: { thought: t("也许这次能撑得久一点。", "Maybe this time it lasts longer.") },
  closers: closerMap(RESIGN_CLOSERS_ZH, RESIGN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const HOUSE_CLOSERS_ZH = [
  "月供、物业、水电这些固定项不会等人。上一次没真正开始准备。",
  "月供、物业、水电这些固定项不会等人。准备过一阵，后来停在哪儿？",
  "月供、物业、水电这些固定项不会等人。一路准备到底，这次条件一样吗？",
  "固定支出能撑一年左右，边界就在那里。没真正开始，从哪一步算起？",
  "固定支出能撑一年左右，边界就在那里。准备过一阵，这次靠什么接上？",
  "固定支出能撑一年左右，边界就在那里。一路准备到底，条件还一样吗？",
  "另有稳定来源，能一直在还是未知数。没真正开始，第一步在哪？",
  "另有稳定来源，能一直在还是未知数。准备过一阵，后来停在哪儿？",
  "钱和准备都还算稳。要是将来想改主意，最难动的是哪一块？",
];
const HOUSE_CLOSERS_EN = [
  "Mortgage, service fees, utilities do not wait. Last time the long preparation never really started.",
  "Mortgage, service fees, utilities do not wait. Preparation went on for a while — where did it stop?",
  "Mortgage, service fees, utilities do not wait. Preparation went all the way — same conditions this time?",
  "Fixed costs covered for about a year; the edge is visible. Never really started — where does it begin?",
  "Fixed costs covered for about a year; the edge is visible. A while of preparation — what carries it on?",
  "Fixed costs covered for about a year; the edge is visible. Prepared all the way — are conditions the same?",
  "Another steady source; how long it lasts is open. Never really started — where is step one?",
  "Another steady source; how long it lasts is open. A while of preparation — where did it stop?",
  "Money and preparation both look steady. If you change your mind later, what is hardest to undo?",
];

export const FLAGSHIP_HOUSE: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果收入暂时中断，固定支出能撑多久？", "If income stops for a while, how long do the fixed costs hold?", [
      opt("h-q1-low", "几个月就见底", "Only a few months", "几个月就见底。之后靠什么接？", "Only a few months. What comes after that?", "low"),
      opt("h-q1-mid", "能撑一年左右", "About a year", "能撑一年左右。再往后呢？", "About a year. And after that?", "mid"),
      opt("h-q1-high", "另有稳定来源", "Another steady source", "另有稳定来源。它一直都在吗？", "Another steady source. Is it always there?", "high"),
    ]),
    q("discipline", "上一次为一件大事做长期准备，走到了哪一步？", "The last big thing you prepared for — how far did it go?", [
      opt("h-q2-low", "没真正开始", "Never really started", "没真正开始。这次从哪一步起？", "Never really started. Where does this one begin?", "low"),
      opt("h-q2-mid", "准备过一阵", "Prepared for a while", "准备过一阵。上次停在哪里？", "Prepared for a while. Where did it stop?", "mid"),
      opt("h-q2-high", "一路准备到底", "Prepared all the way", "一路准备到底。这次条件一样吗？", "Prepared all the way. Same conditions this time?", "high"),
    ]),
    q("stake", "要是将来想改主意，最难动的是哪一块？", "If you change your mind later, what is hardest to undo?", [
      opt("h-q3-a", "签下的约定", "The agreement signed", null, null, null),
      opt("h-q3-b", "家里人的期待", "Family's expectations", null, null, null),
      opt("h-q3-c", "换住处的余地", "Room to move again", null, null, null),
    ]),
  ],
  voices: { thought: t("说不定这次会顺利些。", "Maybe this time goes more smoothly.") },
  closers: closerMap(HOUSE_CLOSERS_ZH, HOUSE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const KAOYAN_CLOSERS_ZH = [
  "备考的教材、报名、住宿一样都不会少。上一次没真正开始。",
  "备考的教材、报名、住宿一样都不会少。有过一两个月，后来停在哪儿？",
  "备考的教材、报名、住宿一样都不会少。坚持过半年以上，条件还一样吗？",
  "备考开销能撑一年左右，边界就在那里。没真正开始，从哪一步算起？",
  "备考开销能撑一年左右，边界就在那里。有过一两个月，这次靠什么接上？",
  "备考开销能撑一年左右，边界就在那里。坚持过半年以上，条件一样吗？",
  "家里能支持，能支持到哪一步还未知。没真正开始，第一步在哪？",
  "家里能支持，能支持到哪一步还未知。有过一两个月，后来停在哪儿？",
  "钱和坚持都还算稳。要是结果不如预期，你最在意哪一块？",
];
const KAOYAN_CLOSERS_EN = [
  "Study materials, exam fees, lodging do not disappear. Last time the long effort never really started.",
  "Study materials, exam fees, lodging do not disappear. A month or two before — where did it stop?",
  "Study materials, exam fees, lodging do not disappear. Six months or more before — same conditions?",
  "Exam costs covered for about a year; the edge is visible. Never really started — where does it begin?",
  "Exam costs covered for about a year; the edge is visible. A month or two before — what carries it on?",
  "Exam costs covered for about a year; the edge is visible. Six months or more before — same conditions?",
  "Family can support it; how far that goes is open. Never really started — where is step one?",
  "Family can support it; how far that goes is open. A month or two before — where did it stop?",
  "Money and follow-through both look steady. If the result falls short, what matters most to you?",
];

export const FLAGSHIP_KAOYAN: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果备考期比预想长，开销能撑多久？", "If preparation runs longer than planned, how long do costs hold?", [
      opt("k-q1-low", "撑不了太久", "Not very long", "撑不了太久。后面靠什么接？", "Not very long. What comes after that?", "low"),
      opt("k-q1-mid", "大概够用", "Roughly enough", "大概够用。再往后呢？", "Roughly enough. And after that?", "mid"),
      opt("k-q1-high", "家里能支持", "Family can support it", "家里能支持。能支持到哪一步？", "Family can support it. Up to which point?", "high"),
    ]),
    q("discipline", "上一次需要长期坚持的备考或项目，走到哪一步？", "The last long exam or project you stuck with — how far did it go?", [
      opt("k-q2-low", "没真正开始", "Never really started", "没真正开始。这次从哪一步起？", "Never really started. Where does this one begin?", "low"),
      opt("k-q2-mid", "有过一两个月", "A month or two", "有过一两个月。上次停在哪里？", "A month or two. Where did it stop?", "mid"),
      opt("k-q2-high", "坚持过半年以上", "Six months or more", "坚持过半年以上。这次条件一样吗？", "Six months or more. Are the conditions the same?", "high"),
    ]),
    q("stake", "如果结果不如预期，你最在意哪一块？", "If the result falls short, which part matters most to you?", [
      opt("k-q3-a", "已经投入的时间", "Time already put in", null, null, null),
      opt("k-q3-b", "家里人的期待", "Family's expectations", null, null, null),
      opt("k-q3-c", "别的机会窗口", "Other open windows", null, null, null),
    ]),
  ],
  voices: { thought: t("也许这次能一次过。", "Maybe it works out first try.") },
  closers: closerMap(KAOYAN_CLOSERS_ZH, KAOYAN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const CITY_CLOSERS_ZH = [
  "租房、搬家、通勤一样都不会少。上一次没真正开始。",
  "租房、搬家、通勤一样都不会少。有过一两个月，后来停在哪儿？",
  "租房、搬家、通勤一样都不会少。坚持过半年以上，条件还一样吗？",
  "开销能撑一年左右，边界就在那里。没真正开始，从哪一步算起？",
  "开销能撑一年左右，边界就在那里。有过一两个月，这次靠什么接上？",
  "开销能撑一年左右，边界就在那里。坚持过半年以上，条件一样吗？",
  "另有稳定来源，能一直在还是未知数。没真正开始，第一步在哪？",
  "另有稳定来源，能一直在还是未知数。有过一两个月，后来停在哪儿？",
  "钱和坚持都还算稳。要是两年后想换，最先卡住的是什么？",
];
const CITY_CLOSERS_EN = [
  "Rent, moving, commuting do not pause. Last time the fresh start never really began.",
  "Rent, moving, commuting do not pause. A month or two before — where did it stop?",
  "Rent, moving, commuting do not pause. Six months or more before — same conditions?",
  "Costs covered for about a year; the edge is visible. Never really started — where does it begin?",
  "Costs covered for about a year; the edge is visible. A month or two before — what carries it on?",
  "Costs covered for about a year; the edge is visible. Six months or more before — same conditions?",
  "Another steady source; how long it lasts is open. Never really started — where is step one?",
  "Another steady source; how long it lasts is open. A month or two before — where did it stop?",
  "Money and follow-through both look steady. If you want to switch later, what jams first?",
];

export const FLAGSHIP_CITY: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果换城市后收入先不稳，开销能撑多久？", "If income wobbles after the move, how long do costs hold?", [
      opt("c-q1-low", "撑不了太久", "Not very long", "撑不了太久。后面靠什么接？", "Not very long. What comes after that?", "low"),
      opt("c-q1-mid", "大概够用", "Roughly enough", "大概够用。再往后呢？", "Roughly enough. And after that?", "mid"),
      opt("c-q1-high", "另有稳定来源", "Another steady source", "另有稳定来源。它一直都在吗？", "Another steady source. Is it always there?", "high"),
    ]),
    q("discipline", "上一次在陌生环境里从头开始，走到哪一步？", "The last time you started over somewhere new — how far did it go?", [
      opt("c-q2-low", "没真正开始", "Never really started", "没真正开始。这次从哪一步起？", "Never really started. Where does this one begin?", "low"),
      opt("c-q2-mid", "有过一两个月", "A month or two", "有过一两个月。上次停在哪里？", "A month or two. Where did it stop?", "mid"),
      opt("c-q2-high", "坚持过半年以上", "Six months or more", "坚持过半年以上。这次条件一样吗？", "Six months or more. Are the conditions the same?", "high"),
    ]),
    q("stake", "如果两年后想换，最先卡住的是什么？", "If you want to switch in two years, what jams first?", [
      opt("c-q3-a", "眼下这份节奏", "The rhythm here", null, null, null),
      opt("c-q3-b", "家里人的安排", "Family's arrangements", null, null, null),
      opt("c-q3-c", "还能再搬的余地", "Room to move again", null, null, null),
    ]),
  ],
  voices: { thought: t("也许随时都能回来。", "Maybe I can always come back.") },
  closers: closerMap(CITY_CLOSERS_ZH, CITY_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

export const FLAGSHIP_DEFINITIONS: Record<string, LocalizedPackDefinition> = {
  kaoyan_2026: FLAGSHIP_KAOYAN,
  city_tier_2026: FLAGSHIP_CITY,
  resign_2026: FLAGSHIP_RESIGN,
  house_buy_2026: FLAGSHIP_HOUSE,
};

/* ────────────────────────── family 本地题库（超时/断网/超额兜底） ────────────────────────── */

const RESOURCE_CLOSERS_ZH = [
  "收入接不上的时候，固定支出不会停。上一次没真正开始。",
  "收入接不上的时候，固定支出不会停。有过一两个月，后来停在哪儿？",
  "收入接不上的时候，固定支出不会停。坚持过半年以上，条件还一样吗？",
  "能撑一年左右，边界就在那里。没真正开始，从哪一步算起？",
  "能撑一年左右，边界就在那里。有过一两个月，这次靠什么接上？",
  "能撑一年左右，边界就在那里。坚持过半年以上，条件一样吗？",
  "另有稳定来源，能一直在还是未知数。没真正开始，第一步在哪？",
  "另有稳定来源，能一直在还是未知数。有过一两个月，后来停在哪儿？",
  "钱和坚持都还算稳。那第三个问题里，你最输不起的是哪一块？",
];
const RESOURCE_CLOSERS_EN = [
  "With no income coming in, fixed costs do not pause. Last time never really started.",
  "With no income coming in, fixed costs do not pause. A month or two before — where did it stop?",
  "With no income coming in, fixed costs do not pause. Six months or more before — same conditions?",
  "About a year of room; the edge is visible. Never really started — where does it begin?",
  "About a year of room; the edge is visible. A month or two before — what carries it on?",
  "About a year of room; the edge is visible. Six months or more before — same conditions?",
  "Another steady source; how long it lasts is open. Never really started — where is step one?",
  "Another steady source; how long it lasts is open. A month or two before — where did it stop?",
  "Money and follow-through both look steady. Then the third question: what can you least afford to lose?",
];

export const RESOURCE_PACK: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果这段时间没有新收入，你的开销能撑多久？", "If no new income comes in, how long do your costs hold?", [
      opt("res-q1-low", "撑不了太久", "Not very long", "撑不了太久。后面靠什么接？", "Not very long. What comes after that?", "low"),
      opt("res-q1-mid", "能撑一年左右", "About a year", "能撑一年左右。再往后呢？", "About a year. And after that?", "mid"),
      opt("res-q1-high", "另有稳定来源", "Another steady source", "另有稳定来源。它一直都在吗？", "Another steady source. Is it always there?", "high"),
    ]),
    q("discipline", "上一次需要长期坚持的事，你走到了哪一步？", "The last thing that needed long effort — how far did you get?", [
      opt("res-q2-low", "没真正开始", "Never really started", "没真正开始。这次从哪一步起？", "Never really started. Where does this one begin?", "low"),
      opt("res-q2-mid", "有过一两个月", "A month or two", "有过一两个月。上次停在哪里？", "A month or two. Where did it stop?", "mid"),
      opt("res-q2-high", "坚持过半年以上", "Six months or more", "坚持过半年以上。这次条件一样吗？", "Six months or more. Are the conditions the same?", "high"),
    ]),
    q("stake", "如果不成，你最输不起的是什么？", "If it does not work out, what can you least afford to lose?", [
      opt("res-q3-a", "眼下的收入", "Current income", null, null, null),
      opt("res-q3-b", "家里人的看法", "Family's view", null, null, null),
      opt("res-q3-c", "还能重来的时间", "Time to start over", null, null, null),
    ]),
  ],
  voices: null,
  closers: closerMap(RESOURCE_CLOSERS_ZH, RESOURCE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const GENERAL_CLOSERS_ZH = [
  "原因说不上来，上次也没开始。那第一个能看见的信号是什么？",
  "原因说不上来，上次开了头没坚持。什么算走到头？",
  "原因说不上来，上次做完了。这次的终点还是同一个吗？",
  "有个模糊的想法，上次没开始。第一步会落在哪里？",
  "有个模糊的想法，上次开了头没坚持。什么算走到头？",
  "有个模糊的想法，上次做完了。这次的终点还是同一个吗？",
  "能说出一二三条，上次没开始。第一条会从哪里显出来？",
  "能说出一二三条，上次开了头没坚持。什么算走到头？",
  "原因和经历都想得清。那什么时候该停，由什么来定？",
];
const GENERAL_CLOSERS_EN = [
  "No clear reason, and last time never started. What is the first visible signal?",
  "No clear reason, and last time it stalled. What counts as the end?",
  "No clear reason, and last time you finished. Is the endpoint the same this time?",
  "A vague reason, and last time never started. Where would step one land?",
  "A vague reason, and last time it stalled. What counts as the end?",
  "A vague reason, and last time you finished. Is the endpoint the same this time?",
  "Clear reasons, and last time never started. Where does the first one show?",
  "Clear reasons, and last time it stalled. What counts as the end?",
  "Both reason and experience are clear. Then what says it is time to stop?",
];

export const GENERAL_PACK: LocalizedPackDefinition = {
  family: "general",
  questions: [
    q("cause", "这件事真败了，你能说出具体原因吗？", "If this fails, can you say exactly why?", [
      opt("gen-q1-low", "说不上来", "Could not say", "说不上来。哪一步最先看不清？", "Could not say. Which step goes unclear first?", "low"),
      opt("gen-q1-mid", "有个模糊的想法", "A vague idea", "有个模糊的想法。它指哪一步？", "A vague idea. Which step does it point to?", "mid"),
      opt("gen-q1-high", "能说出一二三条", "Could list a few", "能说出一二三条。哪条最难验？", "Could list a few. Which is hardest to check?", "high"),
    ]),
    q("experience", "上一次类似的事，你走到哪一步？", "The last similar thing — how far did you get?", [
      opt("gen-q2-low", "没开始", "Never started", "没开始。这次从哪一步起？", "Never started. Where does this one begin?", "low"),
      opt("gen-q2-mid", "开了头没坚持", "Started but stalled", "开了头没坚持。上次停在哪里？", "Started but stalled. Where did it stop?", "mid"),
      opt("gen-q2-high", "做完了", "Finished it", "做完了。这次条件一样吗？", "Finished it. Are the conditions the same?", "high"),
    ]),
    q("stop_signal", "你怎么知道它已经败了？", "How would you know it has failed?", [
      opt("gen-q3-a", "完全没想过", "Never thought about it", null, null, null),
      opt("gen-q3-b", "大概知道", "Roughly know", null, null, null),
      opt("gen-q3-c", "有明确信号", "There is a clear signal", null, null, null),
    ]),
  ],
  voices: null,
  closers: closerMap(GENERAL_CLOSERS_ZH, GENERAL_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

export const FAMILY_PACKS: Record<string, LocalizedPackDefinition> = {
  resource: RESOURCE_PACK,
  general: GENERAL_PACK,
};

/* ────────────────────────── 专用本地模板（命中即完整本地流程，零模型） ────────────────────────── */

/** 模板 ID 白名单：只能取本模块支持的 ID，防止主站 AI 工具 / 熬夜题被强转成本模块剧本。 */
export const SUPPORTED_TEMPLATE_IDS: readonly string[] = [
  "civil_service_exam",
  "career_change",
  "speak_up",
  "start_something",
];

export function isSupportedTemplateId(value: unknown): value is string {
  return typeof value === "string" && SUPPORTED_TEMPLATE_IDS.indexOf(value) !== -1;
}

function fromFamily(base: LocalizedPackDefinition, promptZh: readonly [string, string, string], promptEn: readonly [string, string, string]): LocalizedPackDefinition {
  return {
    ...base,
    questions: base.questions.map((item, i) => ({
      ...item,
      prompt: t(promptZh[i], promptEn[i]),
    })) as unknown as LocalizedPackDefinition["questions"],
  };
}

export const TEMPLATE_DEFINITIONS: Record<string, LocalizedPackDefinition> = {
  civil_service_exam: fromFamily(
    RESOURCE_PACK,
    ["如果备考期比预想长，开销能撑多久？", "上一次长期备考，你走到了哪一步？", "如果这次没成，你最输不起的是什么？"],
    ["If prep runs longer than planned, how long do costs hold?", "The last long exam prep — how far did it go?", "If it does not work out, what can you least afford to lose?"],
  ),
  career_change: fromFamily(
    RESOURCE_PACK,
    ["如果新方向的收入先低一段，开销能撑多久？", "上一次从头学一门新东西，走到哪一步？", "如果新方向走不通，你最输不起的是什么？"],
    ["If the new path pays less at first, how long do costs hold?", "The last time you learned something from scratch — how far did it go?", "If the new path fails, what can you least afford to lose?"],
  ),
  speak_up: fromFamily(
    GENERAL_PACK,
    ["这件事真说出口了，你能说出具体结果吗？", "上一次类似的话，你说到了哪一步？", "你怎么知道该开口的时机过了？"],
    ["If you actually said it, can you name the concrete outcome?", "The last time you said something similar — how far did it go?", "How would you know the moment to speak has passed?"],
  ),
  start_something: fromFamily(
    GENERAL_PACK,
    ["这件事真开始了，你能说出具体原因吗？", "上一次起步的事，你走到了哪一步？", "你怎么知道该停下来了？"],
    ["If you actually start, can you say exactly why?", "The last thing you started — how far did it go?", "How would you know it is time to stop?"],
  ),
};

export function getDefinitionFor(opts: {
  flagshipId: string | null;
  templateId: string | null;
  family: "resource" | "general";
}): { def: LocalizedPackDefinition; source: "flagship" | "template" | "fallback" } {
  if (opts.flagshipId && FLAGSHIP_DEFINITIONS[opts.flagshipId]) {
    return { def: FLAGSHIP_DEFINITIONS[opts.flagshipId], source: "flagship" };
  }
  if (opts.templateId && isSupportedTemplateId(opts.templateId) && TEMPLATE_DEFINITIONS[opts.templateId]) {
    return { def: TEMPLATE_DEFINITIONS[opts.templateId], source: "template" };
  }
  return { def: FAMILY_PACKS[opts.family] || GENERAL_PACK, source: "fallback" };
}

/* ────────────────────────── UI 壳文案（轮内可随语言切换，内容语言固定） ────────────────────────── */

export const CHECKUP_COPY: Record<CheckupLocale, CheckupShellCopy> = {
  zh: {
    talkingAbout: "我们在聊：",
    remaining: (n: number) => (n > 0 ? `还有 ${n} 问` : "最后一问"),
    skipTyping: "点一下或按空格，立刻显示整句",
    thoughtCaption: "可能冒出来的一句",
    blankHint: "",
    restart: "重新聊一个决定",
    seeOthers: "看看别人怎么说 →",
    backToSandbox: "回到这道题的沙盘 →",
    doneTitle: "聊完了。",
    waiting: "正在为这个决定想三句话…",
    compliance: "知乎内容均为公开摘要，非完整回答。不做裁决，不替你选。",
    entryTitle: "做决定之前，先看会崩在哪一步",
    entrySub: "不替你选，只把没想清楚的地方先问出来。",
    entryPlaceholder: "说一个你正在做的决定",
    entryStart: "开始 →",
    entryExamples: "或者直接选一个",
    entryFoot: "三问 · 三站 · 一张推演单",
    entryLoading: "正在想…",
    cancel: "取消",
    continueDown: "继续往下走",
  },
  en: {
    talkingAbout: "We're talking about:",
    remaining: (n: number) => (n > 0 ? `${n} more question${n === 1 ? "" : "s"}` : "Last question"),
    skipTyping: "Click or press Space to show the full line",
    thoughtCaption: "A thought that might surface",
    blankHint: "",
    restart: "Talk through another decision",
    seeOthers: "See what others say →",
    backToSandbox: "Back to this sandbox →",
    doneTitle: "That's it for now.",
    waiting: "Thinking of three questions for this decision…",
    compliance: "Zhihu material is a public summary, not the full answer. No verdicts, no picking for you.",
    entryTitle: "Before you decide, see where it might break.",
    entrySub: "No picking for you — just the parts you have not thought through yet.",
    entryPlaceholder: "Name a decision you are making",
    entryStart: "Start →",
    entryExamples: "Or pick one of these",
    entryFoot: "Three questions · Three stops · One rehearsal sheet",
    entryLoading: "Thinking…",
    cancel: "Cancel",
    continueDown: "Keep going",
  },
};

/** 暴露给构建/提交前校验：所有人工内容定义。 */
export function allLocalDefinitions(): Record<string, LocalizedPackDefinition> {
  return {
    ...FLAGSHIP_DEFINITIONS,
    "family:resource": RESOURCE_PACK,
    "family:general": GENERAL_PACK,
    ...TEMPLATE_DEFINITIONS,
  };
}
