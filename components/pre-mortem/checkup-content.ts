/**
 * 决策推演 · 第一期全本地内容（当事人视角精简版 + 顾虑式重锤）
 *
 * 内容原则：
 * 1. 问题、回答选项、回声整体轻快简练，直指当事人真实卡点，不啰嗦、不说教。
 * 2. 笃定肯定或已有清晰兜底的选项 `echo` 置 `null`（干净静默推进）；
 *    犹豫/吃紧/赌运气的选项附带一句简短温和的镜像追问。
 * 3. 收束重锤绝不下结论、不做决定性预言（禁用「只会 / 必然会 / 肯定会」），
 *    一律以「可能存在的顾虑 / 值得多想一层的隐患」温柔摆在眼前。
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
  "这几层可能遇到的顾虑先替你摊在眼前，往后这一步怎么落脚，交给你自己慢慢看。",
  "Here are the possible worries laid out gently — whichever way you step remains completely yours.",
);
const NEUTRAL_TITLE = t("这几层先理到心底了。", "That settles the first frame.");

/* ────────────────────────── 1. 裸辞 vs 边上班边找（3 问） ────────────────────────── */

const RESIGN_CLOSERS_ZH = [
  "存款不多又赶上正生气，或许有个顾虑要留意：两天火气消完后，长长的空窗夜会怎么过？",
  "积蓄偏紧又腾不出空去面试，怕的是真离了才发现外头机会比想的少，退步空间不太宽裕。",
  "为了健康先按暂停可以理解，只是一层顾虑或许在前面：没休整透时房租会不会先来催？",
  "预算勉强撑半年、心里带着一时火气；可能要防个小顾虑：停下来冷了两天，还能不能甘心看冷清的投递箱？",
  "预算卡在半年线上、平时还没投过水试探，也许藏着个担忧：直接辞掉是不是比请假面两轮少了缓冲？",
  "停下休养有充分理由，半年账面也还稳；剩下可能顾虑的，无非是拖到后面能不能忍住不将就降薪。",
  "账上有底气可慢慢挑，只是有层小顾虑或许该问问自己：如果纯因刚受的气辞职，睡两天还一样决定吗？",
  "钱不算太大卡点、主要是抽不开身面试，或许有个省心的思路待考量：先借几天假探探水温会不会心更有底？",
  "休整资金够用、边界也确实现实存在，大致妥当；剩下微小顾虑只在离职后如何别把闲适拖成迷茫。",
];
const RESIGN_CLOSERS_EN = [
  "With thin savings and fresh anger, one possible worry is how silent nights feel once Friday's anger fades.",
  "Tight savings plus zero interview tries yet raise a concern: finding colder markets with little room left.",
  "Pausing for health makes sense, though a worry lingers: could rent start rushing recovery too early?",
  "Six frugal months paired with today's anger carry one gentle question: if fury cools in days, does waiting feel right?",
  "Mid-sized cash with no market test raises one worry: is jumping first giving up low-cost exploration?",
  "Recovery matters and six months can cover it; one concern ahead might be guarding against settling under silence.",
  "Cash gives breathing room, yet one worry lingers: after a long weekend's rest, does walking out feel just as urgent?",
  "With safe cash and busy hours, one thought remains open: could two days of leave test the waters gently first?",
  "Cushion covers rest and health limits count; only a small concern remains around pacing the quiet gap well.",
];

export const FLAGSHIP_RESIGN: LocalizedPackDefinition = {
  family: "resource",
  branchChoices: [
    { id: "a", label: t("试试「直接裸辞」这条路", "Try resigning cold") },
    { id: "b", label: t("试试「在职骑驴找马」", "Try job hunting on payroll") },
  ],
  questions: [
    q("runway", "眼下还没交辞呈，如果不靠下个月工资，手里存款能撑多久？", "Before handing in any letter, how long can savings hold without pay?", [
      opt("r-q1-low", "两三个月就发慌", "Two or three months", "账快见底时，真停了工还挑得动下一份工作吗？", "Once cash runs low without pay, do you still get to choose?", "low"),
      opt("r-q1-mid", "紧着能撑大半年", "Maybe six tight months", "要是不小心耗过半年，空窗期会慢慢把议价底气让出去。", "If a gap drags past six months, leverage quietly shifts away.", "mid"),
      opt("r-q1-high-a", "肯定能支撑，攒够了", "Yes, enough saved up", null, null, "high"),
      opt("r-q1-high-b", "早有保底去处", "Already hold a fallback", null, null, "high"),
    ]),
    q("impulse", "正左右拉扯想直接走还是继续熬着找的，眼下更像哪一股劲？", "Pulling between walking out now or staying to search, what pushes hardest?", [
      opt("r-q2-low", "刚受了大委屈只想走", "Fresh blow-up or anger", "怒气消退只要一个周末，可立刻断薪后的寂静却会连拖好久。", "Fury cools over a weekend; jobless nights linger.", "low"),
      opt("r-q2-mid", "加班太满抽不开身面", "Too swamped to interview", "请两天假试投一轮看行情，真比先交辞呈代价更大吗？", "Is taking two leave days riskier than handing in notice first?", "mid"),
      opt("r-q2-high", "身心确实透支要停", "Burned out, need a pause", null, null, "high"),
    ]),
    q("stake", "无论最后选先裸辞还是先边干边找，最怕哪一步先扛不住？", "Whether quitting cold or staying to search, which friction hits first?", [
      opt("r-q3-a", "断薪后看着余额只出不进", "Watching cash bleed daily", "每天只出不进的时候，自信往往比存款掉得更快。", "Silence drains confidence faster than rent drains cash.", null),
      opt("r-q3-b", "白天挨耗晚上赶面两头空", "Day drain plus night interviews", "在职硬熬久了精力见底，真面试时还打得起精神吗？", "Burning both ends on payroll can dull your sharpest interview pitch.", null),
      opt("r-q3-c", "心态节奏稳，早就铺好", "Pace steady and backed", null, null, null),
    ]),
  ],
  voices: { thought: t("外面行情究竟冷还是暖，投出前三十份才算真的看见。", "Only the first real interviews tell how cold the market is.") },
  closers: closerMap(RESIGN_CLOSERS_ZH, RESIGN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 2. 掏空六个钱包买房 vs 继续租（4 问） ────────────────────────── */

const HOUSE_CLOSERS_ZH = [
  "储备几乎见底又主要怕被同龄人甩下，或许有个隐忧得掂量：签下长约之后，夜里踏实感真能多起来吗？",
  "账面咬得挺紧、买下来只图不再频繁搬家，可能藏着顾虑：往后装修税费每多出一笔，日子紧不紧？",
  "刚需条件摆在这里，可首付吸光了救急钱；或许值得留意一下：头两年真碰到工资或健康晃动怎么办？",
  "只剩一小点备用金、心气偏跟风攀比，眼下有一点顾虑：砖瓦墙围出来的安稳，会不会抵不住月供绷紧的焦虑？",
  "预算刚够卡在线上、换取不再折腾搬家；可能存在的顾虑是，往后想换座城市试一试时还方不方便转身？",
  "刚需真切、手里还挤着小缓冲；接下来几年主要留心的顾虑，大概是家庭收入别轻易出现空窗。",
  "钱本来周转得开，但仅仅看别人买就跟上长贷，有个小顾虑或许该过一眼：热闹过去以后，每天面对长约图的是什么？",
  "现金垫还在、厌倦频繁搬家也属实情；可能多留一点顾虑在心里：背起这笔长债同时收窄了多少换工作的余地？",
  "安全垫稳当、需求又真切摆在那儿，心神算比较定；剩下唯一小顾虑，大概只在别让固定负担锁住太长远的脚步。",
];
const HOUSE_CLOSERS_EN = [
  "Slim reserves driven mainly by peer FOMO carry one worry: does signing really settle nighttime unease?",
  "Tight budgets buying moving peace raise one concern: hidden tax or furnishing bills pinching tightly.",
  "Urgent family needs make sense, though empty reserves raise one worry if pay dips in year one.",
  "Tiny cushions mixed with keeping up leave a concern: can owning quiet worry if cash gets tight?",
  "Trading moving hassle on a bare budget leaves one possible catch: less flexibility to switch cities later.",
  "Genuine need with small buffer left leaves one steady concern: protecting unbroken household cash flow.",
  "Affording down payments eases stress, yet chasing peers raises a doubt: after closing day, what truly stays yours?",
  "Healthy buffers meet real fatigue over moving; one quiet concern is how much job risk narrows next.",
  "Solid reserve meets genuine demand; only one gentle worry remains — guarding future room to adapt.",
];

export const FLAGSHIP_HOUSE: LocalizedPackDefinition = {
  family: "resource",
  branchChoices: [
    { id: "a", label: t("试试「咬牙上车买房」", "Try buying now") },
    { id: "b", label: t("试试「先租房留现金」", "Try renting for cash margin") },
  ],
  questions: [
    q("cashflow", "在买房与继续租房之间权衡，六个钱包凑完首付还留得住急用钱吗？", "Weighing buying vs renting — does emergency cash survive a down payment?", [
      opt("h-q1-low", "一买就清零全靠月薪扛", "Buying empties cash entirely", "真把积蓄都填进去后，往后前几年工作或家里最经不起大账单晃动。", "An empty reserve turns any layoff or medical bill into crisis.", "low"),
      opt("h-q1-mid", "留小备用得紧巴巴扛着", "Tiny cushion if we buy", "真要签下来，契税、物业和添置大件往往比表格里算的多出一截。", "Closing taxes and furnishings always stretch a bare budget.", "mid"),
      opt("h-q1-high", "肯定能支撑，安全垫充足", "Yes, solid reserve remains", null, null, "high"),
    ]),
    q("pressure", "一直在买与租之间拉扯你的，心底最重的是哪一层？", "Between buying now or keeping flexible leases, what weighs heaviest?", [
      opt("h-q2-low", "怕再等就跟同龄人拉开了", "Fear falling behind peers", "别人深夜对着账单松口气还是睡不着，他发朋友圈时不会写。", "Peers post keys, never the quiet dread of a twenty-year note.", "low"),
      opt("h-q2-mid", "老搬家太累也怕被长债绑", "Hate moving yet fear long debt", "不想再频繁搬家，和保留随时换城换工的自由，此刻更舍不得哪个？", "Trading moving fatigue locks down career mobility for decades.", "mid"),
      opt("h-q2-high", "结婚落户或学区期限在前", "Urgent school or marriage need", null, null, "high"),
    ]),
    q("income_risk", "往后三五年如果行业降薪，买下的月供和继续租房的压力各由谁接？", "If pay cuts hit within five years, how do mortgage vs rent hold up?", [
      opt("h-q3-low", "全系眼下这一份主业", "Pinned on one main salary", "一根线同时吊着两代人的积蓄，稍微晃动心就跟着悬。", "Hanging two generations' savings on one job leaves zero slack.", null),
      opt("h-q3-mid", "两人合供短缺可换班扛", "Dual pay covers briefly", "一个人暂缺时另一个拉满负荷，日子很快变成连轴转。", "One carrying both shares means zero breathing room for either.", null),
      opt("h-q3-high", "公积金加储蓄可稳妥托住", "Provident fund plus reserves", null, null, null),
    ]),
    q("stake", "不管是现在买还是继续租下去，最后最怕碰上哪一个后果？", "Whether signing keys or extending rent, which risk weighs heaviest?", [
      opt("h-q4-a", "用完父母养老钱怕亏欠", "Using parents' pension money", "长辈嘴上不说，可此后每个选择里好像都多了一份亏欠感。", "Parents rarely complain, yet every career pivot feels borrowed.", null),
      opt("h-q4-b", "怕被涨租赶搬或跌价难受", "Rent hikes or market drops", "租着担心房东收房、买了又怕盯紧跌价，这两头哪边更折磨你夜里合眼？", "Landlord notices versus market drops both test peace in different ways.", null),
      opt("h-q4-c", "两笔账都算清，各自能扛", "Both ledgers clear and bearable", null, null, null),
    ]),
  ],
  voices: { thought: t("房子固定之后要是不敢换工作不敢生病，算不算另一种被套牢？", "Does owning a home mean never daring to change jobs again?") },
  closers: closerMap(HOUSE_CLOSERS_ZH, HOUSE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 3. 毕业后，考研还是直接工作？（4 问，4/3/3/3） ────────────────────────── */

const KAOYAN_CLOSERS_ZH = [
  "手头开销偏紧、又在找工作缓冲间犹豫，有个顾虑或许得想深点：要是选全职备考，钱与心态能一并撑到秋天吗？",
  "开销紧还要对比文凭和早入行，怕的是两头同时惦记着，最后兼职与备考互相拖累都没站稳。",
  "喜欢这个方向是真，只留一层实打实的顾虑：在预算偏紧时选哪头起手，才能既顾生计又不熄掉那股劲？",
  "预算刚够卡在边上、心气偏缓步就业，有一点顾虑或许值得过一眼：往后推一年进市场时，同台竞争会不会少些？",
  "生活费刚够打底、在拼文凭还是直接上班间摇摆；或许得多存个心眼：不管先选哪一边，留没留出转弯的窗口？",
  "确实奔着专业去、手里预算也勉强能撑一年；剩下要权衡的小顾虑，在于直上脱产和先签工作后考哪个更踏实。",
  "家里肯托底确实少了眼下开销压力，只是有层顾虑或许值得想想：借读书避开的那次择业，毕业后是不是仍要过？",
  "有兜底在身、主要是拿学历和入行资历比轻重；眼下留着的小顾虑，在于押哪一边时愿不愿意交出应届生时间牌。",
  "家里兜得住开销、专业也有真兴趣，包袱相对挺轻；剩下一点选择顾虑，只在先深耕三年还是先抓一线经验更契合自己。",
];
const KAOYAN_CLOSERS_EN = [
  "Tight budget meets job-hunt pressure — one concern stays open: if picking prep, can cash and calm hold until autumn?",
  "Tight cash comparing credentials vs early pay raises a practical worry: splitting focus between gigs and study or picking cleanly.",
  "True major passion meets tight living costs — one honest concern is which opening move keeps both survival and interest alive.",
  "Modest budget leaning away from job hunting leaves one concern: next year's recruiting line may hold the same hurdle.",
  "Tight living runway choosing between a master's shot or starting work — one question sits in how much exit room stays open.",
  "Genuine subject interest on a tight budget leaves a grounded choice: going full-time now or anchoring income first.",
  "Family backing eases daily bills, yet one concern remains: does postponing job market entry change the hurdle waiting after?",
  "Safe backing comparing degree bars vs early projects raises one quiet concern: which path better spends your fresh-grad card.",
  "Strong backing and genuine passion give rare breathing room; only one thought sits in whether academic years or field years suit first.",
];

export const FLAGSHIP_KAOYAN: LocalizedPackDefinition = {
  family: "resource",
  branchChoices: [
    { id: "a", label: t("试试「考研」这条路", "Try grad school path") },
    { id: "b", label: t("试试「直接工作」这条路", "Try working first") },
  ],
  questions: [
    q("fund", "在考研与直接工作间摇摆，手头开销更支撑脱产读研还是急需进账？", "Still weighing grad school vs work — do costs hold prep or require pay soon?", [
      opt("k-q1-low", "靠借或边打零工，脱产难扛", "Tight funds, part-time shifts needed", "真要选脱产备考，兼职和生计抢精力时复习还坐得住吗？", "If prep needs part-time shifts, do energy and focus hold steady?", "low"),
      opt("k-q1-mid", "紧巴巴勉强够一年生活费", "Tight budget barely holds a year", "紧巴巴的预算经不起闪失，选错一边后转弯还来得及吗？", "Tight budgets buckle fast if one turn misses — is a pivot open?", "mid"),
      opt("k-q1-high-a", "肯定能支撑，家里能兜底", "Yes, family covers living costs", null, null, "high"),
      opt("k-q1-high-b", "先有工作保底，两头不慌", "Backup offer ready, calm either way", null, null, "high"),
    ]),
    q("motive", "此刻让你在考研与直接工作路口一直拿不定的，更像哪种念头？", "Right at the crossroads before choosing, what pulls hardest inside?", [
      opt("k-q2-low", "想先躲开今年秋招的内卷", "Want a buffer from intense hiring", "如果只是想把进社会往后推一两年，几年后的竞争会小很多吗？", "Postponing the market rarely guarantees calmer hiring later.", "low"),
      opt("k-q2-mid", "纠结硕士文凭还是早两年入行", "Master's card vs early experience", "一边怕卡学历，一边又怕等你毕业那年岗位门槛跟着水涨船高。", "Holding out for degrees risks watching industry bars climb simultaneously.", "mid"),
      opt("k-q2-high", "确实喜欢这专业想再深耕", "True interest in going deeper", null, null, "high"),
    ]),
    q("grind", "到了十月看室友和同届各自走上不同路，哪种局面最怕让自己慌？", "Come October as peers lock paths, which picture rattles you most?", [
      opt("k-q3-low", "别人拿了录用，自己还在兜转", "Peers hold offers while I hesitate", "听见群里一个个保底签约时，手边没底的结果会让人心里瞬间发紧吗？", "When peer chats fill with offers, standing unanchored tests calm.", null),
      opt("k-q3-mid", "早进职场怕难再整块抽身读书", "Early job eats block study hours", "每天下班七八点累得睁不开眼时，还啃得动大部头书本和考试吗？", "After eight-hour shifts, can evening review truly carry an exam?", null),
      opt("k-q3-high", "两条线都有规划，节奏稳", "Clear plan either way, steady", null, null, null),
    ]),
    q("stake", "万一选定其中一条路走了一年觉得不合拍，最怕赔掉哪一张底牌？", "If a year on either side hits friction, which loss weighs heaviest?", [
      opt("k-q4-a", "脱产落榜错失宝贵应届身份", "Missing fresh-grad recruiting card", "空白一年再重回秋招面试桌，第一句往往就要先解释这段时间。", "A one-year blank draws blunt questions on corporate desks.", null),
      opt("k-q4-b", "入行撞上硬门槛难晋升", "Hitting hard degree caps at work", "发现核心研发只认学历时，边干边补或再脱产还扛得起吗？", "Once degree caps bite mid-career, pivoting back costs twice as much.", null),
      opt("k-q4-c", "早有保底出路，随时可换", "Fallback route clear, ready to turn", null, null, null),
    ]),
  ],
  voices: { thought: t("今年捏在手里的应届生窗口，走开之后明年未必还在原地。", "The fresh-grad window open today might quietly close by next autumn.") },
  closers: closerMap(KAOYAN_CLOSERS_ZH, KAOYAN_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 4. 普通家庭该留一线还是回老家？（4 问） ────────────────────────── */

const CITY_CLOSERS_ZH = [
  "几乎没留缓冲、心里又主要是怕回去被看成认输，有一点顾虑得想想：万一生病或失业时孤身一个扛得过吗？",
  "钱不多还想赌大城市平台机会，怕只怕房租押一付三抽干底气之前，机会还没等来先心慌了。",
  "这行确实只有大城市吃得开，只剩眼下缓冲太薄的一层顾虑：试用期稍微出点变故会不会周转不开？",
  "靠省能勉强熬半年、多半为了顾住面子才不回；或许得问一句自己：拿深夜熬透健康换别人的认可值得吗？",
  "手里有点缓冲来撞几年机会挺合理，可能要提前留个小顾虑：要是两三年没起色，给自己定的转身线在哪？",
  "技能合拍、起步开销也能紧紧挨过半年；唯一可能留着的顾虑，大约只是头一年别碰上意外断工期。",
  "资金本来周转充足，如果留下偏偏只因怕别人说混得不好，不妨留神个小念头：没人看的时候自己舒不舒坦？",
  "有本钱试着闯几年心态不错，可能的小顾虑在于：别在日复一日惯性里待过五年，反倒错过想回或想换的窗口。",
  "安全垫和行业机会都对上号，脚步比较从容；远一点的小顾虑，或许只在父母年纪渐渐长起来时能不能及时搭把手。",
];
const CITY_CLOSERS_EN = [
  "Thin savings paired with fear of losing face leaves one real worry: what holds if sudden illness hits alone?",
  "Low cash chasing big-city upside brings one concern: rent deposits draining nerve before opportunities land.",
  "Niche craft belongs here, though zero cushion leaves one worry: probation surprises with no fallback cash.",
  "Frugal runway guarding pride raises one gentle doubt: does outside applause really match lonely nights?",
  "Six tight months exploring a bigger pond work better with one worry settled: when would you decide to pivot?",
  "Skills match and initial runway holds; one concern remains in crossing year one without unexpected gaps.",
  "Ample cash removes rent dread, yet pride-led staying raises one doubt: does daily work fit how you feel alone?",
  "Cash and curiosity align well; one lingering concern is drifting five years past your preferred exit window.",
  "Buffer and fit align smoothly; one distant concern remains around timing when parents grow older.",
];

export const FLAGSHIP_CITY: LocalizedPackDefinition = {
  family: "resource",
  branchChoices: [
    { id: "a", label: t("试试「先留一线」这条路", "Try staying tier-1") },
    { id: "b", label: t("试试「回老家发展」这条路", "Try heading home") },
  ],
  questions: [
    q("runway", "在留一线和回老家间权衡，兜里的钱扛异地房租或回家起手够吗？", "Between tier-1 and home — can cash cover rent deposits or local start?", [
      opt("c-q1-low", "几乎月光，两头都没缓冲", "Paycheck to paycheck, no slack", "不管去留，头两个月一旦碰到试用卡壳或补贴难拿都要现凑。", "Without buffer, early turbulence hits both paths quickly.", "low"),
      opt("c-q1-mid", "够挨半年，得精打细算", "Half a year, tight budget", "留着要扣押一付三，回去也难免一圈人情开销，半年垫耗得很快。", "Rent deposits one side and gift customs the other chew savings fast.", "mid"),
      opt("c-q1-high", "肯定能支撑，备足缓冲", "Yes, clear buffer saved", null, null, "high"),
    ]),
    q("fit", "正左右拉扯拿不定去留的，心底最真实的是哪一股劲？", "Pulling between staying tier-1 and returning home, what really drives you?", [
      opt("c-q2-low", "怕回老家丢面，留着也熬", "Fear losing face if going home", "为了别人饭桌上的体面，可半夜在出租屋硬扛冷暖的是你自己。", "Pride comforts others' talk, not you sitting alone after midnight.", "low"),
      opt("c-q2-mid", "大城机会多想闯，小城图稳", "Big-city upside vs calm home", "大城换血快机会多，老家安稳但路窄，心底给自己划了几年试探线？", "Crowded hubs move fast; hometowns settle slow — what horizon sits inside?", "mid"),
      opt("c-q2-high", "手艺偏偏只在一线用得上", "Only big cities fit my craft", null, null, "high"),
    ]),
    q("safety_net", "不管是留大城还是回老家，真碰上生病或长失业低谷，家里能怎么兜？", "On either path, if illness or long gaps hit, what can family carry?", [
      opt("c-q3-low", "家里自己紧还指望我寄钱", "Home actually needs my pay", "背后不仅少了一道托底，家里的突发大账单多半也得你扛。", "Without a safety net behind you, your paycheck IS the family cushion.", null),
      opt("c-q3-mid", "小忙帮得上，大钱拿不出", "Small help yes, big cash no", "日常小磕碰能自己顶过去，遇上大开销就瞬间看清边界。", "Minor scrapes pass; one big crisis reveals the real edge.", null),
      opt("c-q3-high", "父母养老稳，不用我操心", "Parents covered cleanly", null, null, null),
    ]),
    q("stake", "如果在其中一边先走过四五年突然想调头，最难割舍或跨越哪一关？", "Four years into either choice, what barrier makes reversing hardest?", [
      opt("c-q4-a", "怕小城人情网与低天花板", "Local rules and narrow ceilings", "靠关系办事加上同城可选岗位稀少，一旦想换步往往两难。", "Thick local ties plus narrow local markets freeze switches later.", null),
      opt("c-q4-b", "怕父母老了远方赶不及照应", "Aging parents far away", "等真到医院门口只能连夜请假抢高铁票，才觉得离得远太贵。", "Urgent night calls from home make distance feel unpayable.", null),
      opt("c-q4-c", "本来包袱轻，随时可换", "Light baggage, easy pivot", null, null, null),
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
  "缓冲太薄又没太多硬撑半年的过往经历，眼下或许藏个顾虑：一旦碰到计划外的停滞，手脚会不会乱？",
  "预算偏紧加上先前试过几回中途卡住，可能要提前盘算一件事：给自己画条怎样的底线才算真该收手？",
  "虽然啃过长硬仗、心里抗压过关，可这回现金留的试错框很窄；或许得防着别让精力扛进财务缺口里。",
  "手头够过一阵不算宽裕，更值得留意的小顾虑大约是：上回让你松手停步那个卡点，这轮绕得开吗？",
  "资金和耐力都落在一半水平上，也许先拿最小代价试完头两周看看反应，比一下押全部更有数。",
  "耐力经受过考验、开销刚好勉强压住，唯一留个顾虑在心里：万一战线再拖长一倍，哪项支出能随时削掉？",
  "现金余量还宽裕，只是先前较少走完长跑阵线；可能要提防的顾虑反倒不在钱，而在中途觉得算了也罢。",
  "钱托得住脚、早先也啃过硬骨头；剩下多心一点的顾虑，大约是熬进第三个月倦怠期时靠什么接着推。",
  "钱稳、过往也有啃完硬仗的底气，挺扎实；剩下微小顾虑只在真触及自己画好的退出线时，舍不舍得按停。",
];
const RESOURCE_CLOSERS_EN = [
  "Slim buffer plus little prior endurance leaves one concern: what steadies the plan if unexpected delays hit?",
  "Tight runway and past mid-way stalls highlight a key concern: marking a clear stop line before funds run thin.",
  "Endurance held before, though lean savings raise one worry: grit alone may not fill unexpected cash gaps.",
  "Tight middle savings point toward one lingering question: does this path still pass the hurdle that stalled you once?",
  "Mid runway meets mid stamina; a tiny worry stays until you test the hardest early week at minimal cost.",
  "Finish history helps and cash barely fits; one concern sits in which costs trim first if timelines stretch long.",
  "Cushion is firm while long-haul habits feel light; one subtle worry is fading motivation before crunch arrives.",
  "Cash is steady and early fights held; one concern waits around crossing month-three fatigue without drifting.",
  "Backing holds cleanly and endurance is proven; one quiet concern remains — respecting your pre-agreed exit line.",
];

export const RESOURCE_PACK: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("runway", "在还没彻底拍板前算笔账，手头余粮能兜住新旧切换时的空档吗？", "Before locking a direction, can current reserves bridge a slower shift?", [
      opt("res-q1-low", "很难托，两三月就吃紧", "Tight in two or three months", "现金一开始告急，后面的选择就会被迫围着怎么活下去打转。", "Empty pockets quietly turn long plans into short panic.", "low"),
      opt("res-q1-mid", "凑合够用但不能添开销", "Barely holds with zero extras", "算盘紧着打最怕碰上顺手多出的一笔开销，那一下最伤心神。", "Zero-margin budgets fray fast at one surprise bill.", "mid"),
      opt("res-q1-high", "肯定能支撑，余量充足", "Yes, generous cash reserve", null, null, "high"),
    ]),
    q("stamina", "往前数最近一次面对类似长期分岔，自己通常最耗在哪里？", "Thinking back to your last big tug-of-war, where did energy drain first?", [
      opt("res-q2-low", "来回纠结没真正下场干", "Looping without starting", "站得越久越耗神，迟迟不动与盲目冲出去哪边更让你心慌？", "Waiting endlessly drains confidence nearly as fast as jumping blind.", "low"),
      opt("res-q2-mid", "扛过一阵遇阻就开始打退", "Stalled at a hard roadblock", "上次卡停下来的那个位置，这一回不管选哪头是不是还会碰上？", "Is the exact friction that stopped you then sitting ahead now?", "mid"),
      opt("res-q2-high", "定下来就能咬牙啃到底", "Steady finish once chosen", null, null, "high"),
    ]),
    q("bottom", "如果选一边真走了一截发现不对劲，你最在意赔进去哪一块？", "If one side goes sideways halfway in, what hurts most to lose?", [
      opt("res-q3-a", "白白耗掉的时间窗口精力", "Irrecoverable time and focus", "钱花掉了还能重攒，错过一茬年纪里独有的机会比较难重排。", "Lost time narrows windows that cash cannot always buy back.", null),
      opt("res-q3-b", "怕连累相信自己的人", "Letting close people down", null, null, null),
      opt("res-q3-c", "早备退路，随时能换回", "Backup ready, easy reset", null, null, null),
    ]),
  ],
  voices: null,
  closers: closerMap(RESOURCE_CLOSERS_ZH, RESOURCE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

const GENERAL_CLOSERS_ZH = [
  "哪里最易出岔还没想清、之前也没跑通过类似全场，或许值得先想个小顾虑：用极小代价试个水是不是更清晰？",
  "隐患还有点模糊、早先尝试停过在半道，眼下可能要顾虑一件事：起步前先复盘清上次因何收手了吗？",
  "以前有做成硬事的耐力，但眼下这个决定的关键风险还没抓实；可能留的小顾虑是先把边界探明再全押。",
  "心底感觉得出隐忧在哪，只是从前没真正迈过第一步；眼下顾虑或许是先写一条最具体的破冰动作试试。",
  "大致看清卡点、经历里也曾在中段泄气，也许要留个顾虑：到了最枯燥的第三周，靠什么接着往下？",
  "做事有头有尾的底气还在，眼下唯有一点模糊顾虑：把隐约担心的那一小环查准一点，心里更笃定。",
  "坏账风险写得明白，偏巧过去缺一次完整走完记录；眼下可能该顾虑谁在开头几周盯住你别滑出去。",
  "问题条理摸得通透，往常却总卡在中途疲惫里；或许得留意一层顾虑：中段无人捧场时，心气怎么接力？",
  "隐患与耐力都在心里有数，实在清亮；唯一留白的小顾虑只在真碰见逆风信号时，舍不舍得按线停下。",
];
const GENERAL_CLOSERS_EN = [
  "Unclear risks and zero finished runs leave one worry: would testing cheaply upfront reveal hidden friction first?",
  "Hazy blind spots paired with past pauses leave a gentle question: what actually stopped the last try?",
  "You know how to finish tough runs, yet one spot stays foggy — mapping that blind spot before jumping pays off.",
  "You sense the risk though never took step one; one worry is turning vague fears into a concrete small step.",
  "Rough fears meet mid-way stalls; one concern sits around what carries you through a boring week three.",
  "Track record holds; one small worry remains in sharpening that faint hunch down to a concrete check.",
  "Clear risks paired with incomplete past runs highlight one worry: guarding momentum through quiet opening weeks.",
  "You spot traps sharply while energy faded halfway before; a lingering concern is keeping morale steady mid-flight.",
  "Both risk clarity and grit look ready; only a quiet concern remains — trusting your stop line if winds shift.",
];

export const GENERAL_PACK: LocalizedPackDefinition = {
  family: "general",
  questions: [
    q("foresight", "在还没做决定前先设想一轮，选错哪一边最容易让你卡住？", "Before choosing a side, which failure scares you more right now?", [
      opt("gen-q1-low", "两头都没想透，先按直觉看", "Neither mapped, just gut feel", "连可能在哪卡住都还没落到画面里，盲区往往正藏在没算清的那边。", "When neither downside is concrete yet, blind spots hide quietly.", "low"),
      opt("gen-q1-mid", "心里隐约偏向一边又总打鼓", "Leaning one way with doubts", "那个说不清又一直绕心头的小别扭，往往就是迈出去后先踩中的雷。", "That faint nagging hunch is usually the exact friction waiting ahead.", "mid"),
      opt("gen-q1-high", "两边利弊与底线都理清楚了", "Clear-eyed about both paths", null, null, "high"),
    ]),
    q("track", "类似需要在两条路间拍板的事，上一回最后卡在什么心态里？", "Facing a similar crossroads before, what tripped you up most?", [
      opt("gen-q2-low", "光想过一直没迈出头步", "Thought lots, never stepped out", "一直原地比较却不落地试一步，时间是不是也在替你先做决定？", "Stalling forever lets the clock decide while draining your nerve.", "low"),
      opt("gen-q2-mid", "挑了一头开头猛中途泄了气", "Started fast, faded halfway", "开头那周谁都有劲，可到了没人喝彩的第三周怎么接下去？", "Everyone starts strong; what carries through a quiet week three?", "mid"),
      opt("gen-q2-high", "看清后选一边能落地啃完", "Committed clearly and finished", null, null, "high"),
    ]),
    q("exit", "不管等会先试哪一条路线，你心里画好什么时候改判的信号了吗？", "Whichever direction you test first, did you mark a cutoff signal?", [
      opt("gen-q3-a", "没定标准，边走再边看", "No cutoff, play by ear", "没有事先画好线，到时候每次坏消息都只会顺手往后拖一次。", "With no pre-set line, every bad week gets forgiven one more time.", null),
      opt("gen-q3-b", "心里有感觉，没写成规矩", "Rough sense, no hard rule", null, null, null),
      opt("gen-q3-c", "早定好硬信号，到线就调头", "Hard signals set upfront", null, null, null),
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

/* ────────────────────────── 专用本地模板 ────────────────────────── */

export const SUPPORTED_TEMPLATE_IDS: readonly string[] = [
  "civil_service_exam",
  "career_change",
  "speak_up",
  "start_something",
];

export function isSupportedTemplateId(value: unknown): value is string {
  return typeof value === "string" && SUPPORTED_TEMPLATE_IDS.indexOf(value) !== -1;
}

const CIVIL_CLOSERS_ZH = [
  "备考资金本就偏紧又只想逃开外头内卷，有个顾虑或许得想深点：熬进枯燥琐碎后，兜不住的日子怎么过？",
  "经费绷得有点紧、在家里期待和现实工资间摇摆；怕的是脱产拖过半年还没进面，退回私企时身价已被压低。",
  "心里看清体制两面、只是手头开支余地很薄；一层真实顾虑或许在于：房租吃饭都在扣钱，备考能坐住多久？",
  "靠着几月缓冲勉强脱产、动因又偏逃避压力；有个隐忧值得留意：考场翻不过山时，是不是只想把明年再押进去？",
  "预算能挨过一两轮又对编内安稳和外部空间拿不准；也许先想清一件事：踩在半山腰没考中时，准备哪步接住自己？",
  "清楚两头得失又有半年托底，局面还不算急；剩下小顾虑只在万一贴线差两分落选，愿不愿按原期限抽身出来。",
  "资金本来周转得开，但仅仅嫌外面累想躲进编制；不妨留神个小顾虑：进去了却发现低薪磨人，心里还甘不甘心？",
  "本钱托得住脚、也拿家人的安稳与外面的闯荡对照；眼下留的小顾虑，是拿宝贵应届或黄金年华去博一次值不值。",
  "开支底盘稳、权衡过两边利弊再选边考公挺扎实；唯有一层微小顾虑，只在万一连续两轮不中时舍不舍得及时停手。",
];
const CIVIL_CLOSERS_EN = [
  "Tight prep cash paired with escaping private grind leaves one worry: how long do bills hold before low routine stings?",
  "Lean runway weighing family approval against pay leaves one doubt: missing cutoffs past half a year trims private leverage.",
  "You see both sides clearly yet funds are slim; one real concern is rent draining daily focus during study.",
  "Short buffer plus escape motive carry one question: if cycle one misses, would you keep sinking another year blindly?",
  "Modest funds weighing security against private growth leave one check: what catches you mid-slope if scores stay close?",
  "Clear eyes and steady cash give room; one lingering concern sits in honoring your cutoff if scores miss by hair.",
  "Ample cash removes money dread, yet hiding from stress inside steady walls leaves a doubt if low pay chaffs later.",
  "Safe cash comparing elder expectations with career freedom brings one quiet question around trading prime years for one shot.",
  "Reserves and clarity look solid either way; one gentle check remains on respecting your hard stop line if rounds stretch.",
];

const CAREER_CLOSERS_ZH = [
  "一降薪就发慌又只凭几堂网课心动，有个顾虑或许藏在前面：真落进新手杂活那头三个月，房租和落差顶得住吗？",
  "积蓄紧、平时也只练过点边角作品；怕的是辞掉老本行扑进去后，头一笔真实订单却比想象中晚来很久。",
  "确实接过单尝到真滋味，只剩过渡预算还挺薄；眼下真实顾虑大概在于：低薪起步那半年的水电房租从哪儿垫？",
  "半年转型期勉强能勒紧、可对新赛道只看了光鲜分享；或许留个顾虑：头一个月被新手拒单时，还扛不扛得住后悔？",
  "转型期垫层勉强够、手艺也试过几回水温；可能要细想一环：万一半年后发现新行比旧行还卷，退回旧行降不降得了价？",
  "跑通过真实付费单又有半年缓冲区，路数比较稳；剩下微小的顾虑，无非是怎么撑过新手口碑还没攒起来那段冷清期。",
  "老本钱托得住降薪转型，但对新赛道还没真正上手试过单；可能留个小心：光看教程觉得有趣，真扛kpi时是不是一回事？",
  "转型资金充裕、业余也试出点手感；剩下要算的一点顾虑，在于何时把业余副业切换成全职才不至两头踏空。",
  "口袋托底稳、也拿着真实客户账单比过两行；唯一小顾虑，只在切换初期面对周围质疑眼光时心态稳不稳得住。",
];
const CAREER_CLOSERS_EN = [
  "Thin savings paired with tutorial-only impressions raise a clear worry: when entry grunt work hits with low pay, can bills hold?",
  "Tight cushion and unpaid hobby samples leave one risk: cutting old pay before the first real client check lands.",
  "Paid tests worked yet runway stays slim; one practical worry sits in covering quiet months while starter income catches up.",
  "Frugal half-year funds chasing polished online stories carry a subtle risk: cooling enthusiasm after your first dry month.",
  "Modest cushion with early samples leaves one open question: if the new market feels harsh after half a year, can you pivot cleanly?",
  "Paid validation meets a reasonable transition cushion; one quiet concern remains around riding out slow early client buildup.",
  "Solid cash buys safety, though tutorial fantasies hide daily drudgery until real stakes arrive without backup.",
  "Cash is strong and side output feels real; one timing worry remains on turning weekend traction into full-time survival.",
  "Proven demand backed by real buffer gives strong footing; one quiet test lies in tuning out noise during early rookie months.",
];

const SPEAK_CLOSERS_ZH = [
  "情绪快忍不住了、又常是先咽回去再突然伤人；眼下或许有个顾虑：话真脱口那十秒之后，想好的退路在不在手边？",
  "火气悬在嗓子眼、平时一急还容易话赶话把理讲歪；可能要先过一眼：这句出口是真想修补边界，还是纯图当下出气？",
  "这回逼近了耐受线、不过你向来还能稳着讲清；剩下一点顾虑或许是：挑个双方不急着下结论的时段摊开，会不会少一点硬撞？",
  "在冷场僵局和继续内伤间拉扯、从前又常吞进肚里；眼下隐忧或许在于：拖得越久，下回开口是不是更难保住体面？",
  "顾忌冷场也曾在过去把话讲绝；可能留个柔和顾虑在心底：先把真正卡住你的那一两条底线说完就收口，会不会更管用？",
  "能稳稳说清界限、眼前也在拿捏说与不说的分寸；剩下小顾虑在于真摊开后若对方只打太极，自己下一步落脚在哪。",
  "后果账算得明白、可从前常把委屈先忍成暗火；或许值得留意一下：就算把底牌先按在手里不发，这次忍下来真能翻篇吗？",
  "两边台阶和代价心知肚明、只从前偶尔冲口过重；剩下留意的一个小顾虑，是先放轻开场两句而不是一上来下通牒。",
  "理清了后果也有稳着边界谈的能力，心神算明朗；唯一小顾虑，只在说完后不论结果向哪边摆，别再回头反刍内耗。",
];
const SPEAK_CLOSERS_EN = [
  "Close to bursting after past silent swallows leaves one worry: ten seconds after truth drops into chill air, where do you step next?",
  "Tension near boiling paired with sharp blunt slips risks letting tone eclipse the exact boundary you meant to keep.",
  "Limits hurt though calm delivery holds; one helpful question sits in choosing a steady moment instead of reacting under heat.",
  "Torn between awkward freeze and slow resentment after swallowing before: how much harder does waiting make the next talk?",
  "Fearing fallout with past harsh snaps invites one quiet check: stating two clear limits briefly instead of unloading everything.",
  "Boundary clarity meets measured weighing; one lingering question waits if the other side simply stalls or stays vague after you speak.",
  "You mapped outcomes well, yet swallowed hurt tends to ferment quietly — will holding back this time actually let the issue heal?",
  "Stakes stay clear despite occasional sharp phrases; softening just the opening line helps protect the core message.",
  "Clear expectations paired with calm phrasing look grounded; the small open check lies in refusing endless replay afterward.",
];

const START_CLOSERS_ZH = [
  "全凭自己想象好坏、一旦开干两三月没进账就会发慌；眼下有个实在顾虑：能不能先用十几天无本探个真实付费信号再投钱？",
  "想法还没陌生人掏钱试过、自己又倾向边干边凑合试；或许留一层顾虑：别在没人问津的冷清里把业余耐心慢慢磨光。",
  "心里还没攒到陌生订单却提前画好止损上限，挺难得；唯一值得留心的顾虑是：先花极小代价向真实买家问出一句实在价吗？",
  "熟人捧场不少、生人却还没买过单，空转两三月也会心虚；眼下顾虑或许是：趁着热乎劲头，这周敢不敢问完第一个陌生人掏腰包？",
  "熟人说好听、自己又用业余小成本在探；可能藏个慢顾虑：拖了几个不冷不热的月头后，会不会因为舍不得已花精力迟迟不改方向？",
  "熟人称赞过且兜底与亏损帽写得明明白白；剩下小顾虑只在能不能分清捧场夸奖与真实愿意复购的那条界线。",
  "已经有陌生人掏过钱验证需求，可全押下去空转回款一慢就容易动作变形；眼下顾虑在于：先把扩大的摊子锁在已有现金流内吗？",
  "真买家付过钱、眼下也拿业余轻装在跑；剩下值得琢磨的小顾虑，是把第一批买家反复回头的原因摸透再谈加码。",
  "需求见了真金白银、退路与可亏上限也划得透亮；唯有一层远一点的小顾虑，是规模刚起头时别顺手把固定成本垒太高。",
];
const START_CLOSERS_EN = [
  "Only self-tested ideas paired with fast burn panic point to one move: checking whether strangers pay anything before committing rent or cash.",
  "Zero outside buyers yet while testing on tight nights carries one quiet trap: losing months polishing features no buyer asked for.",
  "Good loss caps sit ready despite untested sales; one focused question stays open around asking real strangers for money early.",
  "Polite friend praise without stranger cash alongside quick panic raises a test: will unfamiliar buyers open wallets when friends step aside?",
  "Friendly applause meeting side-project costs leaves one subtle trap: sunk weekend effort delaying hard pivots past dull months.",
  "Friends cheer and loss caps hold firm; one key check lies cleanly separating polite applause from cold stranger checkout.",
  "Strangers already paid once, though fast panic can twist early expansion into chasing bad custom work just for weekly cash.",
  "Real strangers paid while side momentum holds cleanly; one next question stays on why early buyers came back twice.",
  "Real paid signals paired with hard loss caps stand on solid ground; one quiet risk lies keeping overhead light during early traction.",
];

export const TEMPLATE_DEFINITIONS: Record<string, LocalizedPackDefinition> = {
  civil_service_exam: {
    family: "resource",
    voices: { thought: t("万一两轮下来还没上岸，再回市场拿得出什么筹码？", "If two exam cycles miss, what market leverage stays intact?") },
    closers: closerMap(CIVIL_CLOSERS_ZH, CIVIL_CLOSERS_EN),
    closerGeneric: GENERIC_CLOSER,
    neutralTitle: NEUTRAL_TITLE,
    branchChoices: [
      { id: "a", label: t("试试「全职脱产考公」", "Try full-time exam sprint") },
      { id: "b", label: t("试试「先在职边干边考」", "Try studying on the job") },
    ],
    questions: [
      q("fund", "还没定全职冲还是在职考，这大半年的吃住与备考账怎么托得住？", "Undecided between quitting to study vs staying on pay — how do costs hold?", [
        opt("civ-q1-low", "没进账得抠房租吃饭熬", "Self-funded tightly, scraping by", "要选脱产时天天算着房租买菜，看申论真能完全不分心吗？", "Counting daily bills directly competes with deep essay focus.", "low"),
        opt("civ-q1-mid", "紧挨半年，后面得靠工资", "Six months ok, then steep cliff", "真拖过一轮还没上岸，预算和心态往往在同一天见底。", "If cycle one misses as savings empty, nerves fray instantly.", "mid"),
        opt("civ-q1-high", "肯定能支撑，家里或进账托", "Yes, reserves or steady income hold", null, null, "high"),
      ]),
      q("position", "拉扯你在体制岗位与先工作之间犹豫的，心里更看重或顾虑哪一头？", "Pulling between civil exam and holding a regular job, what weighs heaviest?", [
        opt("civ-q2-low", "外面太卷实在想躲进去", "Just escaping private grind", "图避开内卷冲进编内后面对低薪和琐事，真能确定不添另一种烦？", "Trading burnout for slow routine brings a quiet friction of its own.", "low"),
        opt("civ-q2-mid", "图家里放心也怕困住节奏", "Family peace vs tight routine", "选考编多份长辈安心，但在职先挣几年钱是不是也有另一种活法？", "Family approval carries comfort while salaried paths build agility.", "mid"),
        opt("civ-q2-high", "早就看清两头利弊想挑一", "Know both paths, ready to test", null, null, "high"),
      ]),
      q("odds", "对照眼下竞争岗位和自己的时间，平时模拟和实操站稳在什么档？", "Looking at target competition and your current hours, where do odds stand?", [
        opt("civ-q3-low", "离进面线还远，偏向赌运气", "Behind line, hoping for luck", "模考差一截时再押全脱产，出的考场那一晚心里会不会更虚？", "Full-time pressure hurts twice as hard when practice scores trail.", null),
        opt("civ-q3-mid", "贴着线起伏，稳天慌天", "Hovering right on the edge", "踩线过笔试最怕卡在最后一名，在职保底或许心态更平。", "Hovering near cutoffs makes a fallback income calm test-day nerves.", null),
        opt("civ-q3-high", "多次模考稳在进面区了", "Repeatedly above cutoff lines", null, null, null),
      ]),
      q("exit", "若走完一两轮还没落地，两手之间哪边退出来的成本最让你发憷？", "If two attempts fall short, which exit cost weighs heaviest?", [
        opt("civ-q4-a", "脱产两年失去应届还要降级", "Past grad line after long study", "空白两年再回私企面试桌，第一句往往先要解释这两年。", "Two blank post-grad years draw blunt questions from corporate teams.", null),
        opt("civ-q4-b", "在职两头熬怕耗干精力落空", "Job fatigue leaves exams half-cooked", null, null, null),
        opt("civ-q4-c", "进退手艺都在，随时可调", "Craft strong, ready either way", null, null, null),
      ]),
    ],
  },
  career_change: {
    family: "resource",
    voices: { thought: t("跨行头半年既是新手又少了底薪，家里和自己扛得住吗？", "Being a paid rookie again cuts both pay and ego at once.") },
    closers: closerMap(CAREER_CLOSERS_ZH, CAREER_CLOSERS_EN),
    closerGeneric: GENERIC_CLOSER,
    neutralTitle: NEUTRAL_TITLE,
    branchChoices: [
      { id: "a", label: t("试试「切入新赛道」", "Try pivoting to the new track") },
      { id: "b", label: t("试试「先留原行调整」", "Try staying & reshaping here") },
    ],
    questions: [
      q("runway", "正掂量换不换行当，新跑道头半年低薪甚至零薪阶段扛得住吗？", "Weighing staying vs switching — can cash hold six low-pay startup months?", [
        opt("car-q1-low", "一降薪两三月立刻发紧", "Tight within a couple months", "要是贸然切过去立刻遭遇生活降级，家人和自我怀疑会一起来。", "Sharp drops if switching early invite doubt from yourself and home.", "low"),
        opt("car-q1-mid", "勒紧大概能渡过转型期", "Barely bridges early pay drop", "前半年既要当新手又要少拿钱，和留守旧岗比忍得住这种落差吗？", "Entry pay on a new track stings beside keeping old seniority.", "mid"),
        opt("car-q1-high", "肯定能支撑，转型金充足", "Yes, transition fund saved", null, null, "high"),
      ]),
      q("proof", "对心仪的那个新行当，目前自己拿手试过几分再决定要不要真跳？", "Before leaping or staying, how much of that new field have you tested?", [
        opt("car-q2-low", "只看了网课分享有点心动", "Only browsed posts and courses", "滤镜里的新行当和实际打工琐碎，往往落下去是完全两回事。", "Curated posts hide the mundane eighty percent of any real job.", "low"),
        opt("car-q2-mid", "业余练过几个作品还没接单", "Built side samples, unpaid", "业余试试不需要负全责，如果真全职拿它吃饭风险一样吗？", "Hobby hours carry zero stakes; full-time rent changes the game.", "mid"),
        opt("car-q2-high", "接过真单子，也比过旧行", "Delivered paid work, compared both", null, null, "high"),
      ]),
      q("anchor", "哪怕真跳出去半年觉得不合拍，或者留着再熬一阵，哪边更难回头？", "Between regretting a leap vs regretting staying, which door shuts harder?", [
        opt("car-q3-low", "走出去后旧岗位就回不来了", "Bridge burnt, no easy return", null, null, null),
        opt("car-q3-mid", "跳出去难回，留下又磨精力", "Pay drop back vs slow drain", "回来还要吃降薪草，可留原地继续磨也一样悄悄耗干热情。", "Returning at lower pay hurts; staying stale drains years quietly.", null),
        opt("car-q3-high", "老手艺人脉在，两头可退", "Old craft stays transferable", null, null, null),
      ]),
    ],
  },
  speak_up: {
    family: "general",
    voices: { thought: t("憋着怕拖出更大的伤，说了又怕连眼前的体面也掀了桌。", "Silence lets hurt fester; speaking up risks breaking peace fast.") },
    closers: closerMap(SPEAK_CLOSERS_ZH, SPEAK_CLOSERS_EN),
    closerGeneric: GENERIC_CLOSER,
    neutralTitle: NEUTRAL_TITLE,
    branchChoices: [
      { id: "a", label: t("试试「当面把话说清」", "Try speaking up honestly") },
      { id: "b", label: t("试试「先缓一缓不摊牌」", "Try holding silence for now") },
    ],
    questions: [
      q("consequence", "正掂量开不开口摊牌，最先担心说出去或继续忍着哪个先炸？", "Before deciding to speak or stay quiet, which fallout hits faster?", [
        opt("spk-q1-low", "没多想后果，快忍不住了", "About to burst without a plan", "话痛快出口的那十秒过去了，之后漫长的冷场和僵局谁来收？", "Those ten seconds of relief pass fast; the long chill stays.", "low"),
        opt("spk-q1-mid", "料到会僵又怕越忍越内伤", "Fear chill vs inner resentment", "当面冷场怕接不住，继续憋下去又会不会在某个夜里彻底爆掉？", "Freezing mid-talk scares you; swallowing forever quietly poisons trust.", "mid"),
        opt("spk-q1-high", "算过摊牌与暂缓各自后果", "Mapped both talk and silence paths", null, null, "high"),
      ]),
      q("pattern", "以前遇到相似的憋屈，每次冲动摊牌或吞下去通常落在哪种结果？", "In past conflicts like this, where did blunt talks or silence end up?", [
        opt("spk-q2-low", "常临阵吞下，回头越想越气", "Swallowed it, burned inside", "每次吞回去不甘心，拖到后来一出口就控制不住伤人伤己。", "Swallowing anger repeatedly makes the eventual snap far too sharp.", "low"),
        opt("spk-q2-mid", "曾脱口太重把话讲绝难堪", "Blunt snap left bad fallout", "急着发泄时对方只记住了态度，原本想争取的理反而被带偏。", "Sharp delivery lets them remember the tone and ignore the point.", "mid"),
        opt("spk-q2-high", "能稳稳讲界限也留着转圜", "Calm boundary keeps dialogue open", null, null, "high"),
      ]),
      q("bottomline", "真到了选定说还是先不说的那一刻，最坏算到哪步后才不后悔？", "Whichever way you go today, what worst outcome stays acceptable?", [
        opt("spk-q3-a", "说完若崩就彻底各走各路", "Walk out cleanly if it breaks", null, null, null),
        opt("spk-q3-b", "先留余地看反应，慢些调", "Test gently, leave an exit door", null, null, null),
        opt("spk-q3-c", "早有退路，说与不说都不慌", "Fallback set regardless", null, null, null),
      ]),
    ],
  },
  start_something: {
    family: "general",
    voices: { thought: t("朋友的掌声不掏钱，陌生人那第一张单究竟在哪儿？", "Applause costs zero — where does the first stranger order come from?") },
    closers: closerMap(START_CLOSERS_ZH, START_CLOSERS_EN),
    closerGeneric: GENERIC_CLOSER,
    neutralTitle: NEUTRAL_TITLE,
    branchChoices: [
      { id: "a", label: t("试试「立刻迈出启动」", "Try launching the attempt") },
      { id: "b", label: t("试试「先小成本试水」", "Try holding & testing tiny") },
    ],
    questions: [
      q("demand", "在正式投身启动还是先观望之间，现在真有人掏钱买过一次单吗？", "Before launching big or staying put, has anyone actually paid yet?", [
        opt("str-q1-low", "光自己琢磨好，没人试过", "Good on paper, untested live", "脑子里跑了一百遍闭环，往往敌不过第一个陌生人真金白银不买单。", "Ten smart theories fold fast when strangers walk past.", "low"),
        opt("str-q1-mid", "熟人捧场但陌生人没出钱", "Friends praise, zero paid yet", "朋友给面子夸好听不算数，直接重投入之前先骗过市场这一关吗？", "Polite friends give free applause before real buyers even look.", "mid"),
        opt("str-q1-high", "已有陌生人掏钱验证需求", "Strangers already paid real cash", null, null, "high"),
      ]),
      q("margin", "如果真下场干一摊和稳着先拿副业试手比，空转几月手里扛得住吗？", "Comparing full launch vs tiny test — how long do pocket and nights hold?", [
        opt("str-q2-low", "一全投入两三月不回钱慌", "Two dry months break balance", "指望开头立刻见流水回血，动作会很快变形去接低价杂活。", "Needing instant cash forces taking any bad deal just to stay open.", "low"),
        opt("str-q2-mid", "业余小成本试水，亏也有限", "Side nights test, capped loss", "业余小步探错虽然保住饭碗，可连试几月冷清你还熬得下去吗？", "Side sprints keep pay safe while quiet feedback drains focus slowly.", "mid"),
        opt("str-q2-high", "划好了可亏上限，进退自如", "Isolated cap set, safe either way", null, null, "high"),
      ]),
      q("stop_rule", "不管是现在干起来还是再等一等，你定死什么时候按停或再上的线了吗？", "Launch now or wait longer — did you set an explicit go/stop signal?", [
        opt("str-q3-a", "先走着看，没画具体的线", "Play it by ear day by day", "不先画线就总想再多等一周或再多投一点，两边都容易耗成拖延。", "Without a line upfront, sinking one more month always feels tempting.", null),
        opt("str-q3-b", "心里大致有数，边看边调", "Rough sense, decide later", null, null, null),
        opt("str-q3-c", "写死了验证指标和截止日", "Hard date and metric locked", null, null, null),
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
    doneTitle: "这几层先理到心底了。",
    waiting: "正在顺着你的处境，理出几个绕不开的关口…",
    compliance: "知乎内容均为公开摘要，非完整回答。不做裁决，不替你选。",
    entryTitle: "做决定之前，先看会崩在哪一步？",
    entrySub: "不替你做决定，先陪你预演几个还没细算的真实瞬间。",
    entryPlaceholder: "说一个你正在掂量的决定",
    entryStart: "开始 →",
    entryExamples: "或者选一道眼前的关卡",
    entryLoading: "正在走进这一关…",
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
    doneTitle: "That settles the first frame.",
    waiting: "Tracing the real crossroads inside this decision…",
    compliance: "Zhihu material is a public summary, not the full answer. No verdicts, no picking for you.",
    entryTitle: "Before you decide, see where it might break.",
    entrySub: "No picking for you — just rehearsing the moments you have not lived through yet.",
    entryPlaceholder: "Name a decision weighing on you",
    entryStart: "Start →",
    entryExamples: "Or pick a crossroads below",
    entryLoading: "Stepping inside…",
    cancel: "Cancel",
    continueDown: "Continue",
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
