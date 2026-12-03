/**
 * 决策推演 · 第一期全本地内容（站在真正面临该决定者的第一视角打磨）
 *
 * 内容原则：
 * 1. 站在真实纠结处境里发问，不说教、不审讯、不模板化拼接。
 * 2. 不编造用户处境：不写未经确认的金额、余额预测或心理断言。
 * 3. 用户选出「肯定能支撑 / 已有确切退路 / 心志笃定」的明确肯定选项时，
 *    `echo` 为 `null`（干净静默，不再弹出额外回声或「已记下」）；
 *    只有犹豫、承压或凭惯性拖延的回答才附上一句温和清醒的镜子追问。
 * 4. 问题数量按场景自然展开（3–4 问），每题选项数依真实切面设为 2–4 个；
 *    Q1/Q2 极性用于索引 9 格收束句（重锤）及第二部分实证预取。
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

function opt(
  id: string,
  zh: string,
  en: string,
  echoZh: string | null,
  echoEn: string | null,
  polarity: Polarity | null,
): LocalizedOption {
  return {
    id,
    label: t(zh, en),
    echo: echoZh === null ? null : t(echoZh, echoEn ?? echoZh),
    polarity,
  };
}

function q(
  axis: string,
  promptZh: string,
  promptEn: string,
  options: readonly LocalizedOption[],
): LocalizedQuestion {
  return { axis, prompt: t(promptZh, promptEn), options };
}

function closerMap(zh: readonly string[], en: readonly string[]): Record<string, LocalizedText> {
  const keys = [
    "low-low",
    "low-mid",
    "low-high",
    "mid-low",
    "mid-mid",
    "mid-high",
    "high-low",
    "high-mid",
    "high-high",
  ];
  const out: Record<string, LocalizedText> = {};
  for (let i = 0; i < keys.length; i++) out[keys[i]] = t(zh[i], en[i]);
  return out;
}

const GENERIC_CLOSER = t(
  "这几句先摆在桌上。剩下的取舍，留给你自己慢慢衡量。",
  "Those questions are laid on the table. The call remains yours.",
);
const NEUTRAL_TITLE = t("这些先理清了。", "That settles the frame.");

/* ────────────────────────── 1. 裸辞 vs 边上班边找（3 问） ────────────────────────── */

const RESIGN_CLOSERS_ZH = [
  "存款见底加上一时上头的怒气，离职后的第一个失眠夜或许比周五加班还要漫长。",
  "账户余粮不够扛空窗，眼下又腾不出时间面试，一离职就容易被房租推着降薪将就。",
  "身体确实需要停下来喘口气，但手头现金撑不长，休整和焦虑可能在同一天抢跑。",
  "钱勉强够熬半年，可一时的火气消得很快，市场冷的时候空白期反而会拉长。",
  "存款卡在半年线上，又苦于抽不出空投简历，最怕辞了才发现外面连已读也不回。",
  "停下来休整你有理由，手头积蓄也在可控区间，剩下的只看能不能守住降薪底线。",
  "账上有底气可慢挑，眼下的疲惫却像单纯想逃离烂人烂事，休两周真会还是同一个选择吗。",
  "钱不算卡脖子，只是挤不出请假时间，请几天假试投两轮或许比一口气裸辞更摸得到行情。",
  "钱有兜底、边界也确实该止损，那接下来唯一要守住的，只是别在空窗中期被焦虑带乱节奏。",
];
const RESIGN_CLOSERS_EN = [
  "Thin savings paired with fresh anger can make week-three silence heavier than Friday overtime.",
  "Without cash cushion or interview slots yet, rent bills quickly turn patience into rushing.",
  "Stopping for health makes sense, though tight runway makes rest race against next month's bills.",
  "Six months of runway hides a trap: anger cools in three days while a slow market lingers.",
  "Mid-sized savings meet zero interview hours — quitting first risks finding cold silence outside.",
  "Runway holds and recovery matters; the real test is refusing lowball offers halfway through.",
  "Money gives you room, yet tonight's fury fades fast — would two days off tell a different story?",
  "Cash is safe and only time feels tight; testing the water via leave reveals real market temperature.",
  "Savings cover the gap and recovery comes first; what remains is holding your own pace.",
];

export const FLAGSHIP_RESIGN: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("runway", "不签新东家直接走人，积蓄和社保能断档扛多久？", "Walking out without an offer — how long do savings cover the gap?", [
      opt("r-q1-low", "两三个月就开始发慌", "Two or three tight months", "账快见底时，你还挑得动工作还是给钱就得接？", "Once cash runs low, do you still get to choose?", "low"),
      opt("r-q1-mid", "紧着过大概撑大半年", "Maybe six frugal months", "空窗期拖过半年，面试官压薪的底气就会更足。", "Longer gaps quietly shift bargaining power to the interviewer.", "mid"),
      opt("r-q1-high-a", "肯定能支撑，攒够了休整期", "Yes, enough saved up", null, null, "high"),
      opt("r-q1-high-b", "手头早已有保底去处", "Already have a fallback offer", null, null, "high"),
    ]),
    q("impulse", "今天特别想提离职，更像哪一股劲推着你？", "What is pushing hardest behind quitting right today?", [
      opt("r-q2-low", "刚被破事气炸了，咽不下气", "Furious after a bad blow-up", "怒气消退只要一个周末，空白期的焦虑却会连拖好久。", "Fury cools over a weekend; jobless nights linger.", "low"),
      opt("r-q2-mid", "加班太满实在抽不出面试空", "Too swamped to interview", "请两天假试投一轮，真比直接裸辞干等风险大吗？", "Is taking two days of leave riskier than jumping blind?", "mid"),
      opt("r-q2-high", "身心明显透支，非停下来不可", "Health has hit a real wall", null, null, "high"),
    ]),
    q("stake", "真要连投三个月没有理想回应，哪一块最先绷不住？", "If three months bring cold silence, what cracks first?", [
      opt("r-q3-a", "看着余额每天少一截的心慌", "Watching balances bleed daily", "每天只出不进的时候，自信往往比存款掉得更快。", "Silence drains confidence faster than rent drains cash.", null),
      opt("r-q3-b", "最后被迫妥协接一份更差的", "Settling for a worse job", "到时候回头看，憋屈感可能比现在多出好几倍。", "Settling under pressure often bites twice as hard.", null),
      opt("r-q3-c", "心态和节奏都稳得住，早就铺好退路", "Pace is steady and planned", null, null, null),
    ]),
  ],
  voices: { thought: t("外面行情究竟冷还是暖，投出前三十份才算真的看见。", "Only the first real interviews tell how cold the market is.") },
  closers: closerMap(RESIGN_CLOSERS_ZH, RESIGN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 2. 掏空六个钱包买房 vs 继续租（4 问） ────────────────────────── */

const HOUSE_CLOSERS_ZH = [
  "家里兜底几乎耗尽，驱动力又只是怕同龄人落下，签名那天起失眠或许才真正开始。",
  "账面咬得很紧又只想图个不用搬家，往后每一笔物业费和装修款都会放大压迫感。",
  "虽然真是刚需落户，但首付吸干了急用钱，交房前两年的任何意外都经不起折腾。",
  "留了一点小备用但买房是跟着别人焦虑走，真正该问的是这套砖瓦真能换来安心吗。",
  "预算卡在凑合线上、想买只为不折腾搬家，可你换掉了十几年里随时能换城市的自由。",
  "刚需到位、手头也挤出了小缓冲，接下来最考耐力的反而是利率与收入波动的十年。",
  "资金本来扛得住，可要是仅因同龄都在买就背上长约，热闹散尽后留给自己的只剩月供。",
  "钱不算最悬、搬家也确实累人，看清买房同时锁住了哪一段职业试错空间再签字。",
  "安全垫足、刚需又实在，剩下的只是守住未来几年工作稳态，不被账单吓乱生活节拍。",
];
const HOUSE_CLOSERS_EN = [
  "Draining family reserves mostly out of peer pressure turns closing day into the start of worry.",
  "Tight cushions bought for fewer moves mean hidden furnishing and tax bills hit twice as hard.",
  "The need is real, yet an empty emergency fund leaves zero room if anything stalls early on.",
  "Thin savings meet FOMO — worth asking if concrete walls can actually quiet that unease.",
  "Trading moving hassle on a tight budget locks away years of low-cost career mobility.",
  "Need is genuine with some buffer left; staying steady through shifts matters next.",
  "Cash holds up fine, so peer pressure alone is a heavy reason to sign a multi-decade note.",
  "Budget holds and moving tires anyone — weigh the freedom traded against having a fixed roof.",
  "Cushion is firm and the need is genuine; protecting steady income flow is what keeps it calm.",
];

export const FLAGSHIP_HOUSE: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("cashflow", "六个钱包并进首付后，手里还留得住救命的急用钱吗？", "Once six wallets pool into the down payment, is emergency cash left?", [
      opt("h-q1-low", "基本清空，以后全靠月薪咬牙", "Nearly zero, paycheck tight", "交房后前几年最怕的，是工作变动和家里突然来一张大额账单。", "An empty reserve turns any layoff or medical bill into crisis.", "low"),
      opt("h-q1-mid", "挤出点小备用，但不敢出意外", "Tiny reserve, no room for error", "契税、物业和添置大件，往往比当初表格里算的多出一截。", "Closing taxes and furnishings always stretch a bare budget.", "mid"),
      opt("h-q1-high", "肯定能支撑，专门留足安全垫", "Yes, solid reserve locked in", null, null, "high"),
    ]),
    q("pressure", "催着你此刻一定要买下来的，心底最真实的是哪一层？", "Deep down, what is pushing hardest to buy right now?", [
      opt("h-q2-low", "身边人都在上车，再等怕落下", "Peers are buying, fear of missing out", "别人深夜对着账单松口气还是睡不着，他发朋友圈时不会写。", "Peers post keys, never the quiet dread of a twenty-year note.", "low"),
      opt("h-q2-mid", "搬家找房实在太累，想安定", "Tired of renting and moving", "不搬家的安稳，是用往后很久的抗风险空间换来的。", "Buying stops the moves by tying up years of financial agility.", "mid"),
      opt("h-q2-high", "落户结婚或学区硬刚需等不及", "Urgent family or school need", null, null, "high"),
    ]),
    q("income_risk", "往后三五年如果行业降薪或裁员，每个月那笔贷款谁来接？", "If pay cuts or layoffs hit within five years, who covers the payment?", [
      opt("h-q3-low", "全系在眼下这一份主业工资上", "Pinned strictly on one paycheck", "一根线同时吊着两代人的积蓄，稍微晃动心就跟着悬。", "Hanging two generations' savings on one job leaves zero slack.", null),
      opt("h-q3-mid", "伴侣一起供，短空能换班硬扛", "Dual income can buffer briefly", "一个人暂缺时另一个拉满负荷，日子很快变成连轴转。", "One carrying both shares means zero breathing room for either.", null),
      opt("h-q3-high", "公积金够cover，父母退休金也稳", "Provident fund plus pensions cover", null, null, null),
    ]),
    q("stake", "六个钱包真合成一张房本那天，你最在意哪个后果？", "The day all savings merge into one deed, what weighs heaviest?", [
      opt("h-q4-a", "花掉老人养老钱后的心理负担", "Carrying parents' retirement risk", "长辈嘴上不说，可此后每个选择里好像都多了一份亏欠感。", "Parents rarely complain, yet every career pivot feels borrowed.", null),
      opt("h-q4-b", "房价跌了之后，账面浮亏的煎熬", "Sleepless over paper drops", "买来自己住的房子，心却天天随着小区成交价上下晃。", "Even for living in, watching drops tests peace every night.", null),
      opt("h-q4-c", "看清了代价，自己愿意扛这一把", "Clear-eyed and ready to bear it", null, null, null),
    ]),
  ],
  voices: { thought: t("房子固定之后要是不敢换工作不敢生病，算不算另一种被套牢？", "Does owning a home mean never daring to change jobs again?") },
  closers: closerMap(HOUSE_CLOSERS_ZH, HOUSE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 3. 毕业后，考研还是直接工作？（4 问，4/3/3/3） ────────────────────────── */

const KAOYAN_CLOSERS_ZH = [
  "备考账面绷得紧紧的，推你走上这条路又更像怕现在找工作太卷。秋天别人陆续签完三方时，一个人顶住的到底是什么。",
  "钱要靠省甚至兼职挤出来，又指望一张学历换更好的门槛，需要认清的是几年后同一条赛道的水位还在不在原地。",
  "喜欢这个方向是真，但脱产备考的开销不宽裕，复习效率一被生计挤占就容易两头都悬。",
  "钱勉强紧着用一年，动心偏偏源于暂缓步入社会，等明年再面对秋招时这批焦虑会自己消失吗。",
  "生活费紧巴巴打底，指着换壳学历翻盘，万一擦线落榜或读研后依旧卷，那时的退路打算摆在哪。",
  "真想在这个专业继续走下去，眼下钱不算多但刚好能拖着你到初试结束，守住节奏别让突发开销打断就行。",
  "家里肯托底确实少了一重后顾之忧，只是如果考上主要为了多缓几年工作，延后面对的压力只会换一种形式回来。",
  "资金后盾足够稳妥、你想借学历叩开更高门槛，剩下最值得留神的，是万一失手要不要赌掉宝贵的应届身份。",
  "家里能稳稳托住生活费，自己也真是奔着专业去的。少有包袱的时候，只管守住手感按部就班推到出分那天。",
];
const KAOYAN_CLOSERS_EN = [
  "Tight prep cash paired with dodging job stress makes autumn peer offers cut right through focus.",
  "Scrimping to climb a degree ladder raises one quiet bet: will that gate still stand at the same height later?",
  "True interest is there, though part-time work and daily bills compete directly for study hours.",
  "Bare-minimum cash used mainly to delay working only postpones the exact same job hunt by one year.",
  "Tight savings plus betting on a higher degree means deciding now what happens if scores fall shy.",
  "Genuine interest keeps morale intact; guarding a frugal year from surprise costs carries you to December.",
  "Family backing eases rent stress, yet postponing job hunting out of fear just sets the clock three years later.",
  "Money holds and upgrading credentials makes sense; the real stake is trading away fresh-grad status.",
  "Backing is firm and the drive is real; protecting steady daily pacing to exam day is all that stays.",
];

export const FLAGSHIP_KAOYAN: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "如果脱产备考期比预想拉长，这大半年的吃住开销怎么落地？", "If prep stretches across the year, how do living costs hold?", [
      opt("k-q1-low", "要靠借钱或一边兼职打工来贴", "Part-time work or borrowing", "打工和专业课在抢同一天精力，晚上回来看书往往已经没电。", "Part-time shifts steal focus before evening review even starts.", "low"),
      opt("k-q1-mid", "攒了一点，算着紧巴巴够一年", "Frugal savings, tightly balanced", "紧巴巴的预算经不起意外，生场病或报冲刺班立刻就会慌。", "Tight budgets buckle fast if illness or travel fees drop in.", "mid"),
      opt("k-q1-high-a", "肯定能支撑，家里明确兜着底", "Yes, family fully backs costs", null, null, "high"),
      opt("k-q1-high-b", "先拿保底工作边干边考", "Secure backup job first", null, null, "high"),
    ]),
    q("motive", "此刻下决心准备考研，真正在后面推你的是哪一种念头？", "Right now, which force is really pushing you toward the exam?", [
      opt("k-q2-low", "不想这么早被卷进求职，先缓阵子", "Delaying tough job hunting", "如果只是把入场往后推一两年，到时候同台的焦虑未必会变小。", "Postponing the market does not make competition wait politely.", "low"),
      opt("k-q2-mid", "本科平台卡着好机会，想换条台阶", "Need higher degree for better roles", "等你三年后带着硕士毕业证回来，那个岗位的线会不会也跟着水涨船高。", "By graduation, the bar for those exact roles might move up again.", "mid"),
      opt("k-q2-high", "真心喜欢这领域，打算继续深耕", "Genuine passion to go deeper", null, null, "high"),
    ]),
    q("grind", "十月室友陆续签好工作每天早睡逛街时，自习室里的自己还坐得住吗？", "Come October, with roommates landing offers, can you sit still?", [
      opt("k-q3-low", "周围一热闹心里就先慌成一团", "Peer offers easily rattle me", "十月图书馆里最响的噪声不是翻书，是聊天群里一个个保底录用。", "The loudest noise in the library is friends sharing job offers.", null),
      opt("k-q3-mid", "闷头能忍，可一做错真题就崩溃", "Steady until mock scores dip", "自我怀疑一上来就开始重算沉没成本，越算笔越拿不稳。", "One bad mock paper triggers sunk-cost math all afternoon.", null),
      opt("k-q3-high", "早试过独自死磕半年，心静节奏稳", "Already paced long solo sprints", null, null, null),
    ]),
    q("stake", "万一明年三月初试擦线差了那么几分，出分那天打算往哪转弯？", "If March results fall just shy by a few points, which turn is next?", [
      opt("k-q4-a", "不甘心，咬牙二战再磨一年", "Retake the exam another year", "准备二战时，家里和你自己的耐心还能跟第一年一样多吗。", "Does a second round still keep first-year patience and energy?", null),
      opt("k-q4-b", "初试完就备两手，春招调剂一起追", "Prep spring jobs right after exam", null, null, null),
      opt("k-q4-c", "手里本就有保底出路，差了也不慌", "Already hold a safe exit path", null, null, null),
    ]),
  ],
  voices: { thought: t("可今年错过的秋招和应届生身份，明年还会同样在原地吗？", "Will the fresh-grad window you pass on now still stay open later?") },
  closers: closerMap(KAOYAN_CLOSERS_ZH, KAOYAN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 4. 普通家庭该留一线还是回老家？（4 问） ────────────────────────── */

const CITY_CLOSERS_ZH = [
  "月光起步加上留在外头大半为一口气、怕回去没面子，真熬到高烧没人送药的那晚很容易瞬间垮掉。",
  "起步资金紧绷又想着来一线大平台碰运气，最怕的是还没碰见机会，押一付三已经耗光勇气。",
  "确实是特定产业只在这里成规模，可眼下兜里没有缓冲，前期一旦试用期没过连转身都要借钱。",
  "凑合撑着半年钱，撑着不走多半因为不愿承认认输。如果体面都要拿持续透支健康来换，值不值得你自己知道。",
  "有半年紧巴缓冲来赌一把大城市机会，这笔时间预算最好一开始就画死截止线。",
  "手里吃的是只有一线才养得起的饭，手头又能紧省着渡过半年落脚期，稳住第一年房租关就算过半。",
  "家里不逼你赚钱寄回，可仅仅为了别人眼里的好看留在大城市加班，深夜下班只有自己听得见委屈。",
  "起步本钱有余量，心态也是来试几年看看机会。给这趟闯荡留个几年再盘点的刻度，就不会糊里糊涂陷进惯性。",
  "钱有安全垫、手艺也正需要大城市舞台。普通家庭的退路或许不在背后，而在你趁这几年攒下来的真本事。",
];
const CITY_CLOSERS_EN = [
  "Zero cushion driven mainly by avoiding embarrassment back home can break on one lonely sick night.",
  "Tight rent cash chasing vague big-city upside risks draining nerve before finding a break.",
  "Only big cities feed that niche skill, though empty reserves leave zero margin during probation.",
  "Six frugal months spent guarding pride tests how long appearance pays for midnight overtime.",
  "Half a year of tight cash chasing big-city upside works best with an explicit stop date set upfront.",
  "Your craft belongs here and savings bridge initial rent; clearing year one settles half the worry.",
  "Financial buffer gives breathing room, yet staying purely for outside applause wears thin fast.",
  "Runway is calm and you are exploring real breadth; setting a two-year review stops aimless drift.",
  "Solid buffer meets industry fit; your safety net gets built out of portable skills earned here.",
];

export const FLAGSHIP_CITY: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("runway", "自己扛下押一付三和前三个月落脚开销，兜里底气还够吗？", "Handling deposits and the first tough months — does cash hold?", [
      opt("c-q1-low", "几乎月光，走一步算一步", "Living paycheck to paycheck", "头一两个月试用期万一出变数，连搬家和回程路费都要临时凑。", "Any probation hiccup breaks a zero-buffer move within weeks.", "low"),
      opt("c-q1-mid", "够挨半年，得事事精打细算", "Half a year on strict budgets", "押一付三加置办零碎，半年缓冲往往在第三个月就见了一大半。", "Rent deposits swallow six months of savings faster than planned.", "mid"),
      opt("c-q1-high", "肯定能支撑，手里留足搬迁缓冲", "Yes, clear financial buffer ready", null, null, "high"),
    ]),
    q("fit", "硬要咬牙留在这座高节奏城市，私底下推着你不回头的究竟是什么？", "Secretly, what keeps you clinging to this expensive city?", [
      opt("c-q2-low", "觉得灰头土脸回老家太没面子", "Returning feels like losing face", "为了别人饭桌上的几句体面，半夜在出租屋硬扛冷暖的是你自己。", "Pride comforts others' talk, not you sitting alone after midnight.", "low"),
      opt("c-q2-mid", "平台机会多点，趁年轻试几年", "Bigger pond, test it for a while", "机会多意味着换血也快，你心底打算给自己几年没起色就转弯？", "Crowded ponds cut both ways — how many years is the trial?", "mid"),
      opt("c-q2-high", "老家没这行，手艺只一线吃得开", "Only tier-one holds my industry", null, null, "high"),
    ]),
    q("safety_net", "普通家庭真碰上生病或长失业低谷，老家那头实际上能怎么兜底？", "If bad illness or layoff hits, what can hometown actually carry?", [
      opt("c-q3-low", "家里自己都紧，反而还指着我寄钱", "Parents actually lean on me", "背后不仅少了一道托底，家里的突发大账单多半也得你扛。", "Without a safety net behind you, your paycheck IS the family cushion.", null),
      opt("c-q3-mid", "帮点小忙还行，真要大钱拿不出", "Small help yes, major crises no", "日常小磕碰能自己顶过去，遇上大开销就瞬间看清边界。", "Minor scrapes pass; one big crisis reveals the real edge.", null),
      opt("c-q3-high", "老两口有社保养老，不用我操心", "Parents covered, no load on me", null, null, null),
    ]),
    q("stake", "真在外面熬了四五年后哪天突然想退回老家，最割舍不掉哪一块？", "After four or five years out, what makes leaving hardest?", [
      opt("c-q4-a", "习惯了的便利规则和圈子重头归零", "Rules and circles reset to zero", "习惯了凭规矩和效率办事，再回人情重的小地方重新适应最卡顿。", "Readjusting to tight hometown rules often hurts more than pay cuts.", null),
      opt("c-q4-b", "怕父母年纪突然大了，赶不及照顾", "Parents aging faster than expected", "等真到医院门口只能连夜请假抢高铁票，才觉得离得远太贵。", "Urgent night calls from home make distance feel unpayable.", null),
      opt("c-q4-c", "本来包袱就轻，说换城市随时拔脚", "Light baggage, free to move", null, null, null),
    ]),
  ],
  voices: { thought: t("最怕熬到三十出头大厂也待不住、小地方也融不进，两头落空。", "Hitting thirty unable to stay and unable to fit back home is real dread.") },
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

/* ────────────────────────── family 本地题库（实时兜底） ────────────────────────── */

const RESOURCE_CLOSERS_ZH = [
  "手里缓冲太薄、过去又少见能硬撑半年的验证，一旦碰到预期外的长滞留就很容易先乱套。",
  "钱咬得很紧加上曾经有过一两段卡在半路的经历，最值得提前备下的其实是实在的止损线。",
  "以前长跑扛过来了，但这次手头钱给的试错空间小得多，别只靠当年的意志力去硬顶现金缺口。",
  "半年多的缓冲区不算宽也不算悬，真正决定能走多远的往往是上次停下来的那个老毛病还会不会再犯。",
  "预算和毅力都落在不上不下的中间档，把最麻烦的第一关拆成能立刻验证的小步骤最容易看清虚实。",
  "执行过关只是银子刚好够花，如果过程拉长一倍，哪一项开支还能说砍就砍？",
  "有十足现金护盘、可惜以往没正经走过长阵线，最要提防的不是缺钱，而是中途觉得算了也不缺这点。",
  "钱站得住脚，往常也啃过一两个月的硬骨头，眼下只看熬到第三个月厌倦期时还能拿什么留住手上的事。",
  "钱够扛、过往也交过硬核长跑的答卷。剩下的关键只剩把退路底线标在纸上，真碰线时别舍不得转身。",
];
const RESOURCE_CLOSERS_EN = [
  "Slim buffer plus little prior endurance turns minor delays into sudden pressure.",
  "Tight runway meeting half-finished past attempts points directly at setting a hard stop loss early.",
  "You have finished long runs before, though tight cash here leaves less room to push through on grit.",
  "Modest savings shift all focus to whether the hurdle that stalled you before still sits ahead.",
  "Middle runway meets middle stamina; testing the hardest week first reveals what actually holds.",
  "Discipline held past tests while cash covers the base — knowing what expenses trim first keeps peace.",
  "Solid cushion with light endurance history risks quitting mid-way out of mild boredom, not need.",
  "Cash is safe and you passed early hurdles before; crossing the messy middle is the true test.",
  "Backing holds and endurance is proven; marking one clear exit trigger guards you from sunk costs.",
];

export const RESOURCE_PACK: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("runway", "如果这件事比想的晚见效好几个月，手头资金还能安稳托住吗？", "If results come months later than planned, can cash still hold?", [
      opt("res-q1-low", "很难托住，两三个月就会逼近底线", "Tight within a few short months", "现金一开始告急，后面的选择就会被迫围着怎么活下去打转。", "Empty pockets quietly turn long plans into short panic.", "low"),
      opt("res-q1-mid", "算着能凑合撑一阵，不能多出花销", "Survives a bit if nothing breaks", "算盘紧着打最怕碰上顺手多出的一笔开销，那一下最伤心神。", "Zero-margin budgets fray fast at one surprise bill.", "mid"),
      opt("res-q1-high", "肯定能支撑，资金余量留够了", "Yes, generous cash buffer", null, null, "high"),
    ]),
    q("stamina", "往前数最近一件要熬着慢慢磨的事，最后自己走到了哪一步？", "Thinking back to your last long grind, how far did you actually stay?", [
      opt("res-q2-low", "没真正熬住，开头的热乎劲过完就散", "Fizzled once excitement died", "没人催没人管只剩单调重复时，这回打算靠什么一直推下去？", "When novelty fades and nobody cheers, what keeps you moving?", "low"),
      opt("res-q2-mid", "硬扛过一两个月，遇到堵点后就松手", "Pushed a bit then hit a stall", "上次卡停下来的那个位置，这一次的路上是不是还得原样过一遍？", "Is the exact friction that stopped you then sitting ahead now?", "mid"),
      opt("res-q2-high", "实打实啃到底了，拿到了确定结果", "Finished all the way cleanly", null, null, "high"),
    ]),
    q("bottom", "万一真顺不下去了，最后这笔账里哪一块最怕赔进去？", "If it falls short in the end, what hurts most to have spent?", [
      opt("res-q3-a", "白白烧掉的一段时间窗口和精力", "Irrecoverable time and focus", "钱花掉了还能重攒，错过一茬年纪里独有的机会比较难重排。", "Lost time narrows windows that cash cannot always buy back.", null),
      opt("res-q3-b", "把重要的人拉进来的失落与愧疚", "Letting close people down", null, null, null),
      opt("res-q3-c", "早有准备和退路，就算不成也能翻篇", "Clear backup, clean reset", null, null, null),
    ]),
  ],
  voices: null,
  closers: closerMap(RESOURCE_CLOSERS_ZH, RESOURCE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const GENERAL_CLOSERS_ZH = [
  "现在还说不清最怕哪里崩、过往也还没完整跑通一次，先别急着一步到位，用最小成本试个水或许能省很多错。",
  "坏点还没摸实，之前尝试又在半途停过，这一次起步前最急的不是往前猛冲，而是先弄清上次为什么收手。",
  "之前有过走通全场的底气，可眼前这个决定的隐患还没显出轮廓，先花两天把边界摸清再迈大步，会少走很多冤枉路。",
  "大致感觉得出风险在哪，但上一次停在开头没往下走，把模糊那层担心写成具体一条条看看。",
  "心底知道个大概隐忧，也经历过中途掉链子，如果现在不挑出最难的一环先过手，三个月后还会停在同处。",
  "手里握过做完硬事的经验，眼前问题只差把隐约的不对劲再抓准半寸。",
  "把可能出岔子的点一二三列这么清楚，偏偏缺一次完整收尾记录，这回开局前先定死第一周谁来盯盘。",
  "道理全看明白、过往却偏巧总停在中段，真正卡住你的从来不是看不明白，而是中段没人接住的那点疲惫。",
  "风险清单心里门清，长跑也确实走完过，那唯一欠的，只剩一个真遇到逆风敢不敢亲手按下的撤退线。",
];
const GENERAL_CLOSERS_EN = [
  "Without naming failure points or prior finishes yet, a tiny cheap trial reveals more than guessing.",
  "Unclear risks plus past half-starts call for examining what stopped you last time before launching.",
  "Finish stamina exists, yet this decision's blind spot stays hazy — map the friction before committing.",
  "You sense the fog and know quick starts fade fast; write down that single vague fear plainly.",
  "Vague worries paired with stalled runs usually trip over the same forgotten middle step.",
  "Finish power is solid; narrowing that fuzzy unease to one check keeps you ahead.",
  "Clarity on risks looks sharp while follow-through lagged before — lock down week-one friction first.",
  "You see the traps plainly, yet past runs stalled halfway; carrying tired weeks matters most now.",
  "Risks are crystal clear and grit is proven; setting one pre-agreed stop line protects the rest.",
];

export const GENERAL_PACK: LocalizedPackDefinition = {
  family: "general",
  questions: [
    q("foresight", "闭上眼想一想如果这事最后砸了，最可能崩在哪一环？", "Picture this going sideways — where does it crack first?", [
      opt("gen-q1-low", "说不上来，全靠这阵感觉还可以", "Hard to tell, moving on gut feel", "连它可能怎么坏都想象不出画面，通常意味着盲区还在背后。", "If failure cannot even be pictured yet, the blind spot still hides.", "low"),
      opt("gen-q1-mid", "心里有个隐约不对劲，还没抓实", "One fuzzy hunch, not sharp yet", "那个说不清又一直绕心头的小别扭，往往就是之后卡住你的源头。", "That faint nagging hunch is usually the exact friction waiting ahead.", "mid"),
      opt("gen-q1-high", "能清清楚楚说出最险那几条", "Can name the exact weak points", null, null, "high"),
    ]),
    q("track", "类似需要下功夫推一段的事，上一次真走到了哪个分水岭？", "On a similar commitment before, where did you end up?", [
      opt("gen-q2-low", "想过好几次，一直没跨出第一步", "Thought lots, never really moved", "从没试过真正跨出去，怎么确定眼前这关一定不像上回只是空想？", "Without one real step before, how will today break the loop?", "low"),
      opt("gen-q2-mid", "热热闹闹开了头，中间渐渐歇了", "Strong launch, quiet fade-out", "开头那周谁都有劲，可到了无人喝彩的第三周怎么接下去？", "Everyone starts strong; what carries through a quiet week three?", "mid"),
      opt("gen-q2-high", "啃过同类硬骨头，实打实落了地", "Finished similar challenges fully", null, null, "high"),
    ]),
    q("exit", "要是走进去发现不对劲，怎么判别现在已经到了该停的时候？", "Once deep in it, how do you know it is truly time to stop?", [
      opt("gen-q3-a", "还没定标准，打算边看再边打算", "No cutoff set yet, wait and see", "没有事先画好线，到时候每次坏消息都只会顺手往后拖一次。", "With no pre-set line, every bad week gets forgiven one more time.", null),
      opt("gen-q3-b", "心里有大致感觉，没落成死规矩", "Rough sense, no hard rule", null, null, null),
      opt("gen-q3-c", "早有白纸黑字的硬信号，到点就撤", "Hard cutoff already defined", null, null, null),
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

/* ────────────────────────── 专用本地模板（考公 / 转行 / 摊牌 / 起步） ────────────────────────── */

export const SUPPORTED_TEMPLATE_IDS: readonly string[] = [
  "civil_service_exam",
  "career_change",
  "speak_up",
  "start_something",
];

export function isSupportedTemplateId(value: unknown): value is string {
  return typeof value === "string" && SUPPORTED_TEMPLATE_IDS.indexOf(value) !== -1;
}

export const TEMPLATE_DEFINITIONS: Record<string, LocalizedPackDefinition> = {
  civil_service_exam: {
    ...RESOURCE_PACK,
    questions: [
      q("fund", "万一今年差一步要转二战，这一整年脱产备考靠什么支撑？", "If a second attempt is needed, how do living costs hold a year?", [
        opt("civ-q1-low", "家里拿不出多余，得自己挤着过", "Tight on my own, barely holds", "天天算计吃饭租房的时候，看申论真能完全不分心吗？", "Counting daily bills directly competes with deep essay focus.", "low"),
        opt("civ-q1-mid", "够挨个大半年，考不上有压力", "Six months ok, then steep cliff", "越靠近十月预算越见底，手里的笔往往先重过题本。", "As money thins toward autumn, panic weighs heavier than pens.", "mid"),
        opt("civ-q1-high", "肯定能支撑，家里和存款都托得住", "Yes, backing covers the full wait", null, null, "high"),
      ]),
      q("position", "盯准体制内这份稳定，真正绕不开的那口气更像哪种？", "What draws you most strongly toward a civil service seat?", [
        opt("civ-q2-low", "单纯受不了外头加班内卷想躲进去", "Just escaping private-sector grind", "进编以后面对重复琐事和低起薪，真确定不会又生另一种烦？", "Trading burnout for slow routine brings a quiet friction of its own.", "low"),
        opt("civ-q2-mid", "图个家人放心和体面生活节奏", "Family peace and predictable days", "体面有了，可如果同岗位分到边缘乡镇熬几年，心里接不接得住？", "Steady pay might come with remote posts for years — ready for that?", "mid"),
        opt("civ-q2-high", "早就看清真实工作内容，确认要这一步", "Know real work well, fully committed", null, null, "high"),
      ]),
      q("odds", "真遇到三不限或几百选一硬卷岗位时，平时模考稳住进面线了吗？", "In crowded brackets, do mock scores reliably clear interview cutoffs?", [
        opt("civ-q3-low", "差得还挺多，指望考场手感爆发", "Far below line, hoping for luck", "指望考场奇迹押中，出了考场那晚只剩下悬在半空里煎熬。", "Hoping for test-day luck leaves agonizing months waiting for scores.", null),
        opt("civ-q3-mid", "压在线边缘起伏，稳一天慌两天", "Hovering right on the edge", "踩线过笔试最怕卡在进面最后一名，面试翻盘压力大十倍。", "Barely clearing written cutoffs turns interviews into uphill climbs.", null),
        opt("civ-q3-high", "已经多次模考稳在进面区，节奏有数", "Steadily above cutoffs in mocks", null, null, null),
      ]),
      q("exit", "要是备考完两轮依然没能上岸，退出来时手里还留着哪张底牌？", "If two cycles do not land a seat, what remains in hand?", [
        opt("civ-q4-a", "岁数过了应届线，重返企业要降级", "Past grad line, restart lower", "一毕业空白两年再回私企面试桌，第一句就要先解释这两年。", "Two blank post-grad years draw blunt questions from corporate teams.", null),
        opt("civ-q4-b", "一边备考一边考过几场事业编/银行保底", "Securing parallel public backups", null, null, null),
        opt("civ-q4-c", "专业过硬，随时能回行业接活", "Solid craft ready for market return", null, null, null),
      ]),
    ],
  },
  career_change: {
    ...RESOURCE_PACK,
    questions: [
      q("runway", "转去新行头半年大概率从低薪或零起薪熬起，日常开销能顶住吗？", "First six months in a new field mean entry pay — do bills hold?", [
        opt("car-q1-low", "停掉高薪一两个月就绷紧了", "Tight within a couple of months", "一转行立刻面临生活质量骤降，家人态度和自我怀疑会一起来。", "Sharp lifestyle drops invite doubt from yourself and home at once.", "low"),
        opt("car-q1-mid", "勒紧裤腰大概能挺过转型初期", "Barely bridges the early pay cut", "前半年既要学新手技能又得忍着比旧同事拿得少，心气最易塌。", "Learning from scratch on lower pay tests pride every Friday.", "mid"),
        opt("car-q1-high", "肯定能支撑，过渡资金早就单列存好", "Yes, dedicated transition fund", null, null, "high"),
      ]),
      q("proof", "对那个看上眼的新方向，现在自己已经真的拿手试过几分？", "How far have you actually tested yourself in that new direction?", [
        opt("car-q2-low", "只在网课或别人帖子里看过，挺心痒", "Only browsed courses and posts", "滤镜里的行业光鲜，落到日常琐碎里十有八九跟想象是两码事。", "Curated posts hide the mundane eighty percent of any real job.", "low"),
        opt("car-q2-mid", "私底下拿零散时间试过些小作品", "Tinkered on side samples at night", "下班当兴趣试手不需要负全责，全职拿它换饭吃难度翻不止一倍。", "Hobby hours carry zero stakes; full-time rent changes the game.", "mid"),
        opt("car-q2-high", "接过真实外部单子甚至拿到过正反馈", "Delivered real paid or pro work", null, null, "high"),
      ]),
      q("anchor", "真转出去半年发现并不合拍，还能不能顺顺当当回旧行业？", "If six months in proves a mismatch, can you still walk back?", [
        opt("car-q3-low", "回不去原来的位置了，只能认亏硬找", "Bridge burnt, no easy return", null, null, null),
        opt("car-q3-mid", "能回去，但工龄和薪级大概率打折", "Possible return at lower pay", "一旦回来还要吃回头草降薪，当时那个憋屈比现在不想干更沉。", "Stepping back at lower rank stings harder than starting tired.", null),
        opt("car-q3-high", "老手艺在身又有老关系，进退自如", "Old craft and network stay open", null, null, null),
      ]),
    ],
  },
  speak_up: {
    ...GENERAL_PACK,
    questions: [
      q("consequence", "把这句藏了很久的话真正说出口，最先接住的风波是什么？", "Once that long-held truth leaves your mouth, what lands first?", [
        opt("spk-q1-low", "没敢往深里想，只想一吐为快痛快一下", "Haven't traced past feeling relief", "话痛快出口的那十秒过去了，之后漫长的冷场和关系僵局谁收拾？", "Those ten seconds of relief pass fast; the long chill stays.", "low"),
        opt("spk-q1-mid", "料到场面会僵一阵，但不知道怎么圆", "Expect tension, unclear on next", "要是对方瞬间翻脸或直接沉默转身，你当场准备了下一句话吗？", "If they freeze or walk away on the spot, what comes out next?", "mid"),
        opt("spk-q1-high", "想透了最坏局面，结果自己接得住", "Mapped worst fallout and accept it", null, null, "high"),
      ]),
      q("pattern", "之前攒着类似憋屈没说或摊过牌，最后一般落到什么结果？", "Last time tension like this built up, how did speaking end?", [
        opt("spk-q2-low", "总是临时咽回去，结果更憋成内伤", "Swallowed it and burned inside", "每回多咽一口，真正再开口时语气往往要么发抖要么过火。", "Swallowing anger repeatedly makes the eventual snap far too sharp.", "low"),
        opt("spk-q2-mid", "冲口而出说过重话，事后彼此难堪收场", "Blunt snap left awkward fallout", "急着发泄时对方只记住了态度，原本想争取的理反而被一句带偏。", "Sharp delivery lets them remember the tone and ignore the point.", "mid"),
        opt("spk-q2-high", "讲清楚核心诉求而且换来了实在变化", "Stated clear boundary, got results", null, null, "high"),
      ]),
      q("bottomline", "今天非说不可的时候，最坏就算谈崩了你真打算按什么走？", "If the talk goes sideways today, what is your true next step?", [
        opt("spk-q3-a", "崩溃掉头就走或彻底割席，不管后续", "Walk out cleanly regardless", null, null, null),
        opt("spk-q3-b", "话先递过去试探，真谈不拢慢慢抽身", "Test boundaries, quietly pivot", null, null, null),
        opt("spk-q3-c", "最坏去向早敲定好，说出来只是通知", "Fallback locked, this is notice", null, null, null),
      ]),
    ],
  },
  start_something: {
    ...GENERAL_PACK,
    questions: [
      q("demand", "拿出来想做想卖的东西，眼下真有人愿意掏钱或正经买单过吗？", "Has anyone outside friends actually paid for or used what you plan?", [
        opt("str-q1-low", "纯粹觉得点子不错，还没让人试过", "Great idea on paper, untested", "自己脑子里跑了一百遍闭环，往往敌不过第一个真实路人摇摇头。", "Ten smart theories inside your head fold at one real customer's pass.", "low"),
        opt("str-q1-mid", "身边熟人夸挺好，但没人实打实掏钱", "Friends praise it, zero paid yet", "朋友给面子夸好听不算数，让陌生人掏出一块钱才是另一道门。", "Polite friends give free applause; strangers paying real money is the gate.", "mid"),
        opt("str-q1-high", "已有陌生人痛快付费买过单，验过了", "Strangers already paid real money", null, null, "high"),
      ]),
      q("margin", "做这摊事卡住的时间金钱投入，没见回头钱前自己顶得住多久？", "How long can your pocket and nights sustain this before break-even?", [
        opt("str-q2-low", "垫不了多少，两三个月不开张就慌", "Small runway, two months max", "一开张就指望流水马上回血，动作会很快变形去迁就低价杂单。", "Needing instant cash forces taking any bad deal just to stay open.", "low"),
        opt("str-q2-mid", "下班业余搭时间小试，赔了也算有限", "Evenings test with capped loss", "业余分心去熬，真正磨死人的不是赔钱，是连做三个月没人看。", "In quiet side sprints, zero traction drains nights faster than cash loss.", "mid"),
        opt("str-q2-high", "专划了可亏试错本，亏光也不伤主业", "Isolated test cap, safe to fail", null, null, "high"),
      ]),
      q("stop_rule", "如果跑完第一阶段数据依然冷清，心里画死停手的线了吗？", "If stage-one numbers stay flat cold, did you mark a hard stop line?", [
        opt("str-q3-a", "看心情看手气，撑一天算一天", "Play it by ear, day by day", "不先画线就总想着再投一点就能翻盘，往往越陷越深抽不出手。", "Without a line upfront, sinking one more month always feels tempting.", null),
        opt("str-q3-b", "心里有大致数，到了点就想想再定", "Rough sense, decide later", null, null, null),
        opt("str-q3-c", "早写好截止日和亏损上限，到线必撤", "Hard cutoff date and loss cap", null, null, null),
      ]),
    ],
  },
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

/* ────────────────────────── UI 壳文案 ────────────────────────── */

export const CHECKUP_COPY: Record<CheckupLocale, CheckupShellCopy> = {
  zh: {
    talkingAbout: "我们在聊：",
    remaining: (n: number) => (n > 0 ? `还有 ${n} 问` : "最后一问"),
    skipTyping: "点一下或按空格，立刻显示整句",
    thoughtCaption: "",
    blankHint: "",
    restart: "重新聊一个决定",
    seeOthers: "看看别人怎么说",
    backToSandbox: "回到这个问题的沙盘",
    doneTitle: "这些先理清了。",
    waiting: "正在为这个决定梳理关键追问…",
    compliance: "知乎内容均为公开摘要，非完整回答。不做裁决，不替你选。",
    entryTitle: "做决定之前，先看会崩在哪一步",
    entrySub: "不替你选，只把没想清楚的地方先问出来。",
    entryPlaceholder: "说一个你正在做的决定",
    entryStart: "开始 →",
    entryExamples: "或者直接选一个",
    entryLoading: "正在想…",
    cancel: "取消",
    continueDown: "继续往下走",
  },
  en: {
    talkingAbout: "We're talking about:",
    remaining: (n: number) => (n > 0 ? `${n} more question${n === 1 ? "" : "s"}` : "Last question"),
    skipTyping: "Click or press Space to show the full line",
    thoughtCaption: "",
    blankHint: "",
    restart: "Talk through another decision",
    seeOthers: "See what others say",
    backToSandbox: "Back to this sandbox",
    doneTitle: "That settles the frame.",
    waiting: "Framing the tough questions for this decision…",
    compliance: "Zhihu material is a public summary, not the full answer. No verdicts, no picking for you.",
    entryTitle: "Before you decide, see where it might break.",
    entrySub: "No picking for you — just the parts you have not thought through yet.",
    entryPlaceholder: "Name a decision you are making",
    entryStart: "Start →",
    entryExamples: "Or pick one of these",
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
