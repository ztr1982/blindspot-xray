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
  "省着花大约能撑半年，加班又挤不出面试时间。如果先离职再找，半年储备能给你留出多少余地？",
  "停下休养有充分理由，半年账面也还稳；剩下可能顾虑的，无非是拖到后面能不能忍住不将就降薪。",
  "账上有底气可慢慢挑，只是有层小顾虑或许该问问自己：如果纯因刚受的气辞职，睡两天还一样决定吗？",
  "钱不算太大卡点、主要是抽不开身面试，或许有个省心的思路待考量：先借几天假探探水温会不会心更有底？",
  "休整资金够用、边界也确实现实存在，大致妥当；剩下微小顾虑只在离职后如何别把闲适拖成迷茫。",
];
const RESIGN_CLOSERS_EN = [
  "With thin savings and fresh anger, one possible worry is how silent nights feel once Friday's anger fades.",
  "With tight savings and little time for interviews, how much room would you have if the search took longer than expected?",
  "Pausing for health makes sense, though a worry lingers: could rent start rushing recovery too early?",
  "Six frugal months paired with today's anger carry one gentle question: if fury cools in days, does waiting feel right?",
  "Your savings could last roughly six months on a tight budget, and overtime leaves little time for interviews. How much room would you have if you quit first?",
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
    q("runway", "先确认一下资金底盘：若暂不靠下月工资，手头现有存款大概能覆盖多久开销？", "First a baseline check: without new salary, how long can current savings cover costs?", [
      opt("r-q1-low", "大约两三个月以内", "Two or three months at most", "万一投出去两三个月还没回音，房租饭钱怎么办？", "What if interviews drag past two months before bills come due?", "low"),
      opt("r-q1-mid", "省着花大概半年左右", "Around six frugal months", null, null, "mid"),
      opt("r-q1-high-a", "留足一年以上的储备", "Over a year of savings set", null, null, "high"),
      opt("r-q1-high-b", "已有确定的保底去处", "Already hold a backup destination", null, null, "high"),
    ]),
    q("impulse", "目前让你产生离职念头或再等等看的，主要是哪种眼下的工作现状？", "What current workplace situation is mainly prompting this thought right now?", [
      opt("r-q2-low", "近期刚起冲突，情绪较波动", "Recent friction, feeling rattled", "气头上的决定，等冷静两天还会一样吗？", "Once tonight's frustration cools off, will leaving still feel urgent?", "low"),
      opt("r-q2-mid", "日常加班太满，抽不开身面试", "Heavy hours block interviewing", null, null, "mid"),
      opt("r-q2-high", "长期超负荷，作息与健康吃紧", "Sustained overwork straining health", null, null, "high"),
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
    q("cashflow", "先盘点一下当前资金结构：如果近期安排首付及相关费用，手头还能留多少活钱？", "First checking baseline funds: after a down payment and fees, what liquid cash remains?", [
      opt("h-q1-low", "基本投完，后续全靠月薪周转", "Nearly emptied, rely on monthly pay", "一点应急都不留，往后突然要花大钱谁顶得住？", "With cash stripped bare, how would one sudden family bill feel?", "low"),
      opt("h-q1-mid", "剩小笔应急钱，日常开支较紧凑", "Small emergency fund, tight monthly budget", null, null, "mid"),
      opt("h-q1-high", "应急储备充足，不影响日常", "Solid emergency reserve remains", null, null, "high"),
    ]),
    q("pressure", "目前促使你考虑买房或继续租房的，主要是眼下哪种现实情况？", "Right now, which practical situation sits behind weighing buying vs renting?", [
      opt("h-q2-low", "看同龄人陆续买了，心里着急", "Seeing peers buy makes me anxious", "只因为别人买了才赶着上车，真住进去能安稳吗？", "Chasing peers into a massive loan rarely buys actual peace inside.", "low"),
      opt("h-q2-mid", "经常搬家累了，又顾虑背长期贷款", "Tired of moving yet wary of long loans", null, null, "mid"),
      opt("h-q2-high", "婚房、落户或入学有明确时间点", "Clear marriage, hukou, or school deadline", null, null, "high"),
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
    q("fund", "先对一下目前的基础条件：未来一年备考或求职期间，日常开销主要由哪里支撑？", "First a quick baseline: over the next year of prep or job hunting, what covers living costs?", [
      opt("k-q1-low", "需要兼职或借款解决开销", "Need part-time gigs or loans", "一边打工还顾着背书，精力真够分成两半吗？", "Splitting tired evenings between shifts and study rarely ends well.", "low"),
      opt("k-q1-mid", "现有预算勉强够撑一年左右", "Tight budget covers about one year", null, null, "mid"),
      opt("k-q1-high-a", "家里可以稳定兜底生活费", "Family steadily covers costs", null, null, "high"),
      opt("k-q1-high-b", "已拿到保底工作留有退路", "Backup offer held already", null, null, "high"),
    ]),
    q("motive", "当前站在考研与直接工作的路口，更贴近你现阶段哪种实际情况或专业背景？", "Right now, which description best fits your present goal and major background?", [
      opt("k-q2-low", "暂时没定好岗位，想多留一年", "No clear job target yet, want a year", "读完研那年，兴许照样还得重走一遭找工作。", "Graduating later still brings the exact same job-hunt crossroads back.", "low"),
      opt("k-q2-mid", "权衡学历门槛与早两年入行", "Weighing degree bars vs early work", null, null, "mid"),
      opt("k-q2-high", "本专业深造需求强，方向明确", "Field needs deep study, clear target", null, null, "high"),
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
    q("runway", "先盘一盘眼下的流动资金：留在一线租房周转或回老家起步，手头积蓄够用吗？", "First a baseline check: whether staying tier-1 or heading home, how do liquid funds hold?", [
      opt("c-q1-low", "基本月光，手头暂无多余缓冲", "Paycheck to paycheck, no extra cushion", "口袋见底的时候生场小病，都没个人顺手搭把手。", "Getting sick alone with an empty checking account hits twice as hard.", "low"),
      opt("c-q1-mid", "大概够挨半年左右的过渡期", "Roughly holds a six-month transition", null, null, "mid"),
      opt("c-q1-high", "缓冲充足，能从容应对起步", "Solid buffer for starting cleanly", null, null, "high"),
    ]),
    q("fit", "眼下你在城市去留之间考虑，最贴近你目前哪一种职业与个人状态？", "When weighing cities right now, which state matches your work and personal life?", [
      opt("c-q2-low", "其实厌倦飘着，主要顾忌面子", "Tired of drifting, worry about pride", "扛着外头的眼光硬撑下来，日子到底是谁在过呢？", "Staying purely for how it looks back home gets lonely fast.", "low"),
      opt("c-q2-mid", "一线行业广，但老家生活成本低", "Hubs offer range, hometown lowers cost", null, null, "mid"),
      opt("c-q2-high", "本行或手艺高度依赖一线生态", "My craft depends on tier-1 clusters", null, null, "high"),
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
    q("runway", "先确认眼下的基础盘面：目前手头的现金或时间余地，大概在什么水平？", "First a baseline check: right now, where do your available funds or time sit?", [
      opt("res-q1-low", "两三月内余量比较紧", "Tight within two or three months", "余量这么薄，头几周真出了差池连转弯的钱都没有。", "With margins that thin, one early surprise leaves zero room to turn.", "low"),
      opt("res-q1-mid", "紧着算够应付一段过渡", "Covers a modest transition period", null, null, "mid"),
      opt("res-q1-high", "资金和时间余量都比较宽裕", "Generous reserve and time slack", null, null, "high"),
    ]),
    q("stamina", "目前围绕这件事，你眼下推进到哪个实际阶段或状态？", "At this point, what best describes your current readiness and pace?", [
      opt("res-q2-low", "还没实际试水，主要在对比", "Still weighing options, not tested yet", "只在脑子里来回盘算，真上手多半还是两码事。", "Comparing on paper feels neat; day one in reality hits differently.", "low"),
      opt("res-q2-mid", "试探过一部分，还在摸清细节", "Tested slightly, still mapping details", null, null, "mid"),
      opt("res-q2-high", "信息收集较全，节奏比较稳", "Well researched with a steady pace", null, null, "high"),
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
    q("foresight", "先确认一下当前信息准备度：对这件事两边的实际门槛和条件，目前摸清几分？", "First a baseline check: how clearly have you mapped the concrete terms on both sides?", [
      opt("gen-q1-low", "目前只停留在初步念头阶段", "Still a rough idea, little mapped", null, null, "low"),
      opt("gen-q1-mid", "了解过一部分，还有些细节待核", "Know parts, some details open", null, null, "mid"),
      opt("gen-q1-high", "两边条件和成本都摸得比较清", "Clear facts on both sides already", null, null, "high"),
    ]),
    q("track", "就目前个人日程和客观状态来看，做这件事的推进节奏处于哪种情况？", "Looking at your current schedule and situation, where does execution pace stand?", [
      opt("gen-q2-low", "眼下很忙，尚未排上具体日程", "Busy now, no concrete timeline yet", "忙得连空档都挤不出，最后多半拖成明年再说。", "Without real calendar space, this quietly slides into next year.", "low"),
      opt("gen-q2-mid", "可以挪出部分碎片时间先试试", "Can spare partial time to start", null, null, "mid"),
      opt("gen-q2-high", "时间与客观条件都已安排妥当", "Time and practical terms arranged", null, null, "high"),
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
      q("fund", "先盘一盘当前个人背景：未来半年备考期间，日常吃住与开销主要由哪里解决？", "First a baseline check: over the next six months of prep, how are living expenses covered?", [
        opt("civ-q1-low", "靠现有积蓄或零工勉强周转", "Tight savings or side gigs needed", "复习到秋天花钱没停过，家里问起进度的压力最磨人。", "Savings drip away all autumn while quiet questions about progress mount.", "low"),
        opt("civ-q1-mid", "够挨半年左右，再长需要工资", "Covers roughly six months max", null, null, "mid"),
        opt("civ-q1-high", "家里支持或自有储备充足", "Family backing or solid reserves", null, null, "high"),
      ]),
      q("position", "目前在全职冲考和在职备考之间考虑，你眼下更接近哪种职业与模拟现状？", "Regarding full-time prep vs studying on payroll, where do your job and mock scores sit?", [
        opt("civ-q2-low", "偏想脱离现工作，模考刚起步", "Want out of current job, scores early", "如果只是太想逃开现在的工作，考进场才刚开局。", "Running away from a bad job rarely keeps focus steady through winter.", "low"),
        opt("civ-q2-mid", "手头有在职工作，模考贴着线", "Hold a job, practice near cutoff", null, null, "mid"),
        opt("civ-q2-high", "目标岗位清晰，模考比较稳", "Clear target post, scores steady", null, null, "high"),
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
      q("runway", "先确认一下转型的基础预算：面对新赛道前期可能出现的低薪期，手头储备如何？", "First a budget check: for lower starter pay during a pivot, how do savings stand?", [
        opt("car-q1-low", "手头紧，一降薪生活就会发紧", "Thin funds, pay cuts pinch quickly", null, null, "low"),
        opt("car-q1-mid", "紧一点大约能撑半年过渡期", "Tightly bridges around six months", null, null, "mid"),
        opt("car-q1-high", "有充足积蓄或可平稳内调过渡", "Ample reserves or internal transfer", null, null, "high"),
      ]),
      q("proof", "对心仪的那条新方向，你目前实际投入并验证到了哪一步？", "Towards that new direction, how far have you tested hands-on work so far?", [
        opt("car-q2-low", "目前主要看了分享和入门课程", "Mostly browsed posts and tutorials", "看着教程好像不难，真去投简历接活会不会卡在第一面？", "Tutorials look clean until your first rookie portfolio review.", "low"),
        opt("car-q2-mid", "业余练过几个小作品还没变现", "Built side samples, unpaid so far", null, null, "mid"),
        opt("car-q2-high", "已有真实交付或付费项目经验", "Delivered real paid work already", null, null, "high"),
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
      q("consequence", "先确认一下目前的相处背景：眼下这件事大概积压了多久，沟通渠道还在吗？", "First a baseline check: how long has this stayed unspoken, and are talks still open?", [
        opt("spk-q1-low", "情绪正绷在临界点，快兜不住", "Close to boiling over right now", null, null, "low"),
        opt("spk-q1-mid", "压了一段日子，双方都较敏感", "Piled up awhile, both feel touchy", null, null, "mid"),
        opt("spk-q1-high", "关系还在可控线内，能正常谈", "Relation remains calm enough to talk", null, null, "high"),
      ]),
      q("pattern", "对照过往和对方的对话习惯，双方遇到分歧时通常呈什么节奏？", "Thinking back on past talks together, how do disagreements usually play out?", [
        opt("spk-q2-low", "多半先忍着，最后一下翻脸", "Bottle up until an abrupt blow-up", "压久了突然炸出来，对方只听得见语气重，听不见委屈。", "Wait until you snap, and people only remember the sharp tone.", "low"),
        opt("spk-q2-mid", "常会聊偏成翻旧账或各自沉默", "Slide into old scores or chill silence", null, null, "mid"),
        opt("spk-q2-high", "能就事论事讲清楚各自底线", "Usually discuss limits constructively", null, null, "high"),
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
      q("demand", "先了解眼下的验证进度：针对这个想法，目前真实需求侧走到了哪一步？", "First a baseline check: how far has outside demand validation progressed so far?", [
        opt("str-q1-low", "还在自己构想阶段，未对外试", "Still in my head, not tested yet", "自己觉得再顺手的点子，真摆去让人掏钱往往冷清一片。", "Ideas that feel obvious alone can face dead silence at checkout.", "low"),
        opt("str-q1-mid", "熟人称赞过，还没陌生人买单", "Friends cheer, zero stranger sales", null, null, "mid"),
        opt("str-q1-high", "已有陌生用户实际掏钱买单", "Strangers have already paid cash", null, null, "high"),
      ]),
      q("margin", "就目前投入预算与日常工时来看，手头具备哪种支撑结构？", "Looking at your spare cash and weekly hours, what support sits behind this?", [
        opt("str-q2-low", "得动主力资金，回本周期要求急", "Needs main cash, quick payback vital", "指望头两月立刻回本，很容易被缺钱逼着乱降价接单。", "Needing fast payback soon tempts desperate discounts and messy work.", "low"),
        opt("str-q2-mid", "利用业余轻投入试水，有主业兜", "Side hours & budget on steady payroll", null, null, "mid"),
        opt("str-q2-high", "已单独划出可亏损额度不伤根基", "Isolated loss budget won't hurt base", null, null, "high"),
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
