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
  "眼下可能留着的顾虑先摆在这里，剩下的交由你慢慢权衡。",
  "Here are the possible worries to sit with; the call remains yours.",
);
const NEUTRAL_TITLE = t("先理清到这里。", "That settles the frame.");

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
  questions: [
    q("runway", "不签下家直接离职，存款能扛多久？", "Quitting without an offer — how long does cash hold?", [
      opt("r-q1-low", "两三个月就发慌", "Two or three months", "余额见底时，还挑得动工作吗？", "Can you still stay picky near empty?", "low"),
      opt("r-q1-mid", "紧着能撑大半年", "Maybe six tight months", "空窗越拖长，谈薪底气会减弱吗？", "Does a longer gap weaken pay leverage?", "mid"),
      opt("r-q1-high-a", "肯定能支撑，攒够了", "Yes, enough saved up", null, null, "high"),
      opt("r-q1-high-b", "早有保底去处", "Already hold a fallback", null, null, "high"),
    ]),
    q("impulse", "今天急着想提离职，更像因为什么？", "What pushes hardest to quit today?", [
      opt("r-q2-low", "刚受了大委屈想走", "Fresh blow-up or anger", "气消两天就过，空白期却可能很长。", "Fury cools fast; quiet gaps stretch long.", "low"),
      opt("r-q2-mid", "加班太满抽不出空面", "Too swamped to interview", "请假面两轮真比直接辞更难吗？", "Is taking two leave days harder than quitting?", "mid"),
      opt("r-q2-high", "身心确实透支要停", "Burned out, need a pause", null, null, "high"),
    ]),
    q("stake", "万一连投三月没音讯，最怕哪块先垮？", "If three months bring silence, what worries you first?", [
      opt("r-q3-a", "看着余额只出不进", "Watching cash bleed daily", "没进账的日子，心里比数字掉得急。", "Silent mornings drain nerve faster than bills.", null),
      opt("r-q3-b", "被迫降薪进更差的坑", "Settling for a worse role", "到时退一步接单，心底会更憋屈吗？", "Would settling under worry sting twice as hard?", null),
      opt("r-q3-c", "心态节奏稳，早就铺好", "Pace steady and backed", null, null, null),
    ]),
  ],
  voices: { thought: t("外面今年真冷还是暖，投出二十份才摸得准。", "Only real replies tell how cold the market runs.") },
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
  questions: [
    q("cashflow", "首付掏空后，家里还留得住急用钱吗？", "After the down payment, is emergency cash left?", [
      opt("h-q1-low", "几乎清零全靠月薪扛", "Nearly none, tight on pay", "前几年稍微有点突发开支就会紧吗？", "Would any surprise bill squeeze year one?", "low"),
      opt("h-q1-mid", "留了小备用不敢乱花", "Tiny cushion, spend carefully", "税费物业加置办大件常比算的多些。", "Taxes and furnishings often stretch thin margins.", "mid"),
      opt("h-q1-high", "肯定能支撑，安全垫足", "Yes, solid reserve ready", null, null, "high"),
    ]),
    q("pressure", "现在急着上车买房，心底更因为什么？", "What pushes hardest to buy right now?", [
      opt("h-q2-low", "怕再等就跟同龄人拉开", "Fear falling behind peers", "别人背贷图稳还是焦虑，外人看不真。", "Peers show keys, rarely their nighttime worries.", "low"),
      opt("h-q2-mid", "老租房搬家太累求安定", "Tired of moving rentals", "少搬几次家之外，也锁住很久流动性。", "Fewer moves also tie up long-term flexibility.", "mid"),
      opt("h-q2-high", "结婚落户或学区硬刚需", "Urgent school or marriage need", null, null, "high"),
    ]),
    q("income_risk", "往后几若逢行业降薪裁员，月供谁顶？", "If pay cuts hit in a few years, who pays?", [
      opt("h-q3-low", "全靠眼下这一份主业", "Pinned on one main salary", "两代人积蓄全系一根线，容错会不会太窄？", "Hanging two generations on one job leaves narrow slack.", null),
      opt("h-q3-mid", "两人合供短缺可换班扛", "Dual pay covers briefly", "一方暂歇另一方拉满工时，累不累？", "One covering both doubles pressure on the home.", null),
      opt("h-q3-high", "公积金加养老金够托", "Provident fund plus pensions", null, null, null),
    ]),
    q("stake", "六个钱包并进房本那天，最顾虑哪种代价？", "Merging six wallets into one deed — what worries you?", [
      opt("h-q4-a", "用完父母养老钱怕亏欠", "Using parents' pension money", "长辈不说，以后换工作时也会多顾忌吧。", "Harder to pivot freely once parents chip in.", null),
      opt("h-q4-b", "怕以后跌价账面难受", "Sleepless over market dips", "哪怕自己住，盯着跌价心里也容易晃。", "Even for living, watching prices dip tests calm.", null),
      opt("h-q4-c", "算清代价自己愿意扛", "Clear-eyed, willing to bear", null, null, null),
    ]),
  ],
  voices: { thought: t("房子固定了，往后还敢不敢辞工换城市？", "Does owning mean hesitating before every job move?") },
  closers: closerMap(HOUSE_CLOSERS_ZH, HOUSE_CLOSERS_EN),
  closerGeneric: GENERIC_CLOSER,
  neutralTitle: NEUTRAL_TITLE,
};

/* ────────────────────────── 3. 毕业后，考研还是直接工作？（4 问，4/3/3/3） ────────────────────────── */

const KAOYAN_CLOSERS_ZH = [
  "备考预算紧绷、心气又带着想先避开求职的压力，有个顾虑或许得想深点：秋天周围人陆续签约时，还能不能安稳坐住？",
  "钱要靠兼职省吃俭用贴补、又盼着靠学历换更好门票，怕的是中间精力被两头扯散，哪一边都没接稳。",
  "喜欢这个方向是真，只留一层实打实的顾虑：如果打零工和生计一直抢时间，备考状态会不会悄悄掉下来？",
  "钱刚好卡在够用的边上、考上多半为缓一步找工，有一点顾虑或许值得过一眼：明年重回秋招桌前时，心慌还在不在？",
  "生活费紧巴巴打底、指望换条平台出路；或许得多存个心眼：万一差几分落空，来不来得及顺手接上春招？",
  "确实奔着专业去、手头开销也够紧省熬完；眼下唯一要避开的小顾虑，大概是别让突发急用打破冲刺节奏。",
  "家里肯托底确实少一重压力，只是一层顾虑或许值得想想：借读书往后推开的择业门槛，几年后是不是还得再面对？",
  "开销有兜底、想借高学历抬台阶也实在；可能剩下的小顾虑在于，万一失手时愿不愿意一并赌上应届身份这张牌。",
  "家里能稳托生活费、心气也真想深耕这一行，包袱挺轻的；如果还留一点顾虑，无非是到十月看别人拿录用时稳住自己节拍。",
];
const KAOYAN_CLOSERS_EN = [
  "Tight prep cash paired with dodging job pressure leaves one worry: can focus hold when autumn peer offers flood in?",
  "Working shifts to fund a degree bet brings one concern: splitting daily energy down the middle for both.",
  "Passion for the major is real, leaving one practical worry: could living costs quietly cut into study hours?",
  "Modest budget mainly delaying work raises one question: next hiring cycle, does that same pressure still wait?",
  "Tight funds betting on credentials carry one worry: if scores fall shy, is enough time left to pivot into spring hiring?",
  "True major passion on a careful budget looks grounded; one small concern is guarding focus from surprise bills.",
  "Family backing eases cost worry, though one thought lingers: might delaying the market postpone the exact same test?",
  "Backing holds and degree leverage is logical; one quiet worry sits in staking fresh-grad timing on a single score.",
  "Strong backing and genuine passion remove heavy baggage; only a small concern stays around autumn peer comparisons.",
];

export const FLAGSHIP_KAOYAN: LocalizedPackDefinition = {
  family: "resource",
  questions: [
    q("fund", "真要脱产备考，这一年生活费怎么扛？", "If prep takes a full year, how do costs hold?", [
      opt("k-q1-low", "靠借或边打工贴补", "Borrow or work part-time", "打工抢走精力，晚上还能专心刷题吗？", "Do shifts steal focus before night study?", "low"),
      opt("k-q1-mid", "紧巴巴勉强够一年", "Tight budget, barely a year", "不留余量的账，碰上生病或调剂呢？", "No margin left if sickness or travel hits.", "mid"),
      opt("k-q1-high-a", "肯定能支撑，家里兜底", "Yes, family backs costs", null, null, "high"),
      opt("k-q1-high-b", "先签保底边干边考", "Sign backup job, study after", null, null, "high"),
    ]),
    q("motive", "眼下决定考研，更像哪种念头在推你？", "What pushes you most toward grad school now?", [
      opt("k-q2-low", "先躲开现在找工作内卷", "Delay tough job hunting", "只是把找工作往后推，焦虑会顺延吗？", "If it buys a year, does worry wait too?", "low"),
      opt("k-q2-mid", "本科卡简历，想换张门票", "Upgrade degree for roles", "三年后毕业时，那道岗位线会跟着涨吗？", "Will the hiring bar shift again by graduation?", "mid"),
      opt("k-q2-high", "确实喜欢这专业想深耕", "True interest in this field", null, null, "high"),
    ]),
    q("grind", "十月室友都拿了录用，你还能坐稳吗？", "When peers get autumn offers, can you stay calm?", [
      opt("k-q3-low", "身边一热闹心里就乱", "Peer offers rattle me", "群里每天晒录用时，专注很容易被打散。", "Offer chats quickly break library quiet.", null),
      opt("k-q3-mid", "一做错真题就怀疑自己", "Bad mock papers shake me", "自我怀疑一上来，复习进度常跟着卡顿。", "Doubt slows daily study faster than hard topics.", null),
      opt("k-q3-high", "早习惯独处冲刺，节奏稳", "Used to long solo sprints", null, null, null),
    ]),
    q("stake", "万一三月出分差一点，打算往哪转？", "If March scores come just shy, what comes next?", [
      opt("k-q4-a", "咬牙继续再二战一年", "Retake for a second year", "明年家里和自己的耐心还跟今年一样足吗？", "Will energy hold as strong in year two?", null),
      opt("k-q4-b", "考完就同时追春招调剂", "Chase spring jobs in parallel", null, null, null),
      opt("k-q4-c", "早有保底出路，不太慌", "Backup path already set", null, null, null),
    ]),
  ],
  voices: { thought: t("今年错过的秋招和应届身份，明年还留着吗？", "Does the fresh-grad window wait politely next year?") },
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
  questions: [
    q("runway", "初去外地那几个月，房租生活费扛得住吗？", "Early months in a new city — do bills hold?", [
      opt("c-q1-low", "几乎月光，没留缓冲", "Paycheck to paycheck, no slack", "前两月试用若有变数，退租返程费够吗？", "If probation wobbles, does exit cash cover?", "low"),
      opt("c-q1-mid", "够挨半年，得精打细算", "Half a year, tight budget", "押一付三加置办日用，半年很快就会吃薄。", "Deposits eat a six-month cushion fast.", "mid"),
      opt("c-q1-high", "肯定能支撑，备足缓冲", "Yes, clear buffer saved", null, null, "high"),
    ]),
    q("fit", "咬牙想留在高节奏大城市，更图的是什么？", "What pulls you most to stay in a fast tier-one city?", [
      opt("c-q2-low", "觉得回老家像认输丢面", "Going back feels like losing", "为外人嘴里的体面扛住，深夜累的是自己。", "Pride pleases talk, not you at midnight.", "low"),
      opt("c-q2-mid", "机会多些，想趁早试几年", "More options, test a bit", "打算给自己几年试错，到点怎么算？", "How many years marks the fair trial line?", "mid"),
      opt("c-q2-high", "老家没这行，手艺只一线用", "Only big cities fit my craft", null, null, "high"),
    ]),
    q("safety_net", "普通家庭碰上急病或失业，老家真能托底吗？", "If major illness or layoff hits, can home help?", [
      opt("c-q3-low", "家里自己紧还指望我寄钱", "Home actually needs my pay", "你自己一旦卡住，后面一家人的花销怎么办？", "If your income stops, who covers home bills?", null),
      opt("c-q3-mid", "小忙帮得上，大钱拿不出", "Small help yes, big cash no", "平日小坎过得去，撞上大开销还是悬。", "Small bumps pass; large shocks expose limits.", null),
      opt("c-q3-high", "父母养老稳，不用我操心", "Parents covered cleanly", null, null, null),
    ]),
    q("stake", "在外漂三五年后再想退回老家，最顾忌啥？", "Moving back after years out — what feels hardest?", [
      opt("c-q4-a", "人情规则要全部重头适应", "Relearning tight local circles", "惯了效率办事回人情小圈子，心态常卡顿。", "Readjusting to tight local rules takes toll.", null),
      opt("c-q4-b", "怕父母突然老了赶不及照顾", "Parents aging faster far away", "到了深夜医院抢高铁票那刻，离得远太贵。", "Urgent night calls make distance heavy.", null),
      opt("c-q4-c", "本来包袱轻，随时可换", "Light baggage, easy pivot", null, null, null),
    ]),
  ],
  voices: { thought: t("怕熬到三十岁外面待不住、老家也融不进，两头悬。", "Hitting thirty unable to stay or return is real dread.") },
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
    q("runway", "如果这件事比预期慢见效，资金还托得住吗？", "If results take months longer, does cash still hold?", [
      opt("res-q1-low", "很难托，两三月就吃紧", "Tight in two or three months", "钱一吃紧，后面的动作容易全变形。", "Tight cash quietly bends later choices.", "low"),
      opt("res-q1-mid", "凑合够用但不能添开销", "Barely holds with zero extras", "算盘打太死时，最怕顺手多出一笔账。", "Thin plans fray on one surprise expense.", "mid"),
      opt("res-q1-high", "肯定能支撑，余量充足", "Yes, generous cash reserve", null, null, "high"),
    ]),
    q("stamina", "最近一件需要长期磨的事，你走到了哪？", "On your last long grind, how far did you stick?", [
      opt("res-q2-low", "没真正熬住，开头劲完就散", "Fizzled once excitement cooled", "新鲜感过去没人催时，靠什么坐得住？", "Once novelty fades, what keeps you moving?", "low"),
      opt("res-q2-mid", "硬扛过一阵遇到堵点松手", "Stalled at a hard roadblock", "上次停下来的那个卡点，这回也在吗？", "Does that exact friction sit ahead again?", "mid"),
      opt("res-q2-high", "实打实啃完拿到了结果", "Finished cleanly with results", null, null, "high"),
    ]),
    q("bottom", "万一顺不下去，这笔账里最怕赔进什么？", "If it stalls out, what hurts most to have spent?", [
      opt("res-q3-a", "白白耗掉的时间窗口精力", "Irrecoverable time and focus", "钱能重攒，有些年纪里的机会窗口难重排。", "Lost time narrows doors money cannot buy back.", null),
      opt("res-q3-b", "怕连累相信自己的人", "Letting close people down", null, null, null),
      opt("res-q3-c", "早备退路，不成也能翻篇", "Backup ready, easy reset", null, null, null),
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
    q("foresight", "想一想若这件事砸了，最可能崩在哪一环？", "Picture this stalling — where does it crack first?", [
      opt("gen-q1-low", "说不清，先按直觉看", "Hard to tell, moving on gut", "连坏掉的样子都想不出，盲区往往正藏在那。", "If failure cannot be pictured, blind spots hide there.", "low"),
      opt("gen-q1-mid", "心里有个隐约小不对劲", "Vague hunch, not sharp yet", "一直绕心头那丝不对劲，通常就是卡点。", "That nagging faint doubt often names the trap.", "mid"),
      opt("gen-q1-high", "能清清楚楚指出最险几条", "Can name exact weak spots", null, null, "high"),
    ]),
    q("track", "之前需要下功夫推进的事，你走到哪了？", "On a similar hard push before, how far did it go?", [
      opt("gen-q2-low", "光想过一直没迈出头步", "Thought lots, never stepped out", "一直没迈步，怎么确认这次不又止于空想？", "With no first step yet, what makes this real?", "low"),
      opt("gen-q2-mid", "热热闹闹开头中途歇了", "Fast launch, quiet fade-out", "开头劲过完，到了没人喝彩的第三周怎么接？", "Once applause stops by week three, what carries on?", "mid"),
      opt("gen-q2-high", "实打实啃过同类骨头落了地", "Finished similar things fully", null, null, "high"),
    ]),
    q("exit", "走进局后若发觉不对劲，拿什么判断该停？", "Once inside, how will you spot when to stop?", [
      opt("gen-q3-a", "没定标准，边走再边看", "No cutoff, play by ear", "没事先画线，每次坏信号都会想再赌一轮。", "Without a preset cutoff, bad signs get forgiven repeatedly.", null),
      opt("gen-q3-b", "心里有感觉，没写成规矩", "Rough sense, no hard rule", null, null, null),
      opt("gen-q3-c", "早定好硬信号，到线就撤", "Hard signals locked upfront", null, null, null),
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

export const TEMPLATE_DEFINITIONS: Record<string, LocalizedPackDefinition> = {
  civil_service_exam: {
    ...RESOURCE_PACK,
    questions: [
      q("fund", "若要脱产备考或转二战，这一年吃住靠啥？", "If prep runs full-time a year, how do bills hold?", [
        opt("civ-q1-low", "得自己抠着房租吃饭熬", "Self-funded tightly, scraping by", "天天算计房租饭钱，申论看得进吗？", "Counting daily bills pulls focus from essays.", "low"),
        opt("civ-q1-mid", "够挨半年，后面压力大", "Six months ok, then steep cliff", "临考越见底，慌心常比题目还磨人。", "Running low near autumn tests nerve hard.", "mid"),
        opt("civ-q1-high", "肯定能支撑，家里兜着", "Yes, family backing covers", null, null, "high"),
      ]),
      q("position", "盯准体制内这份安稳，更想解决啥？", "What draws you most to a civil service seat?", [
        opt("civ-q2-low", "外面太卷实在想躲进去", "Just escaping private grind", "进了编后碰上琐碎与低薪，适应得住吗？", "Does slow routine with modest pay truly fit?", "low"),
        opt("civ-q2-mid", "图家里放心节奏规矩些", "Family peace, steady rhythm", "若同岗分到边远乡镇几年，能接住吗？", "What if the post sits in a remote town?", "mid"),
        opt("civ-q2-high", "早就看清实情确认要这步", "Know real work, fully sure", null, null, "high"),
      ]),
      q("odds", "面对几百选一硬卷岗，模考稳进面线了吗？", "In crowded tracks, do mocks clear interview cutoffs?", [
        opt("civ-q3-low", "还差不少，赌考场超常", "Behind line, hoping for luck", "指望现场超常爆发，等出分那阵好悬。", "Betting on test-day miracles leaves tense waits.", null),
        opt("civ-q3-mid", "贴着线起伏，稳天慌天", "Hovering right on the edge", "踩边过笔试的话，面试翻盘压力大十倍。", "Barely clearing cutoffs doubles interview stress.", null),
        opt("civ-q3-high", "多次模考稳在进面区了", "Repeatedly above cutoff lines", null, null, null),
      ]),
      q("exit", "两轮仍未上岸时，手里还留着啥退路？", "If two tries fall shy, what fallback stays?", [
        opt("civ-q4-a", "过了应届再找企工要降级", "Past grad line, restart lower", "空白两年重上企业面试桌，怎么解释？", "How do you explain two blank years out?", null),
        opt("civ-q4-b", "同步追着银行或国企保底", "Chasing banks or state backups", null, null, null),
        opt("civ-q4-c", "专业够硬，随时可回市场", "Craft strong, ready for market", null, null, null),
      ]),
    ],
  },
  career_change: {
    ...RESOURCE_PACK,
    questions: [
      q("runway", "转行头半年先拿低薪，日常开销撑得住吗？", "New career starts at entry pay — do bills hold?", [
        opt("car-q1-low", "一停高薪两三月就发紧", "Tight within a couple months", "消费落差加上怀疑，心理压力会一起涌来。", "Sharp lifestyle drops invite sudden doubts.", "low"),
        opt("car-q1-mid", "勒紧大概能渡过前期", "Barely bridges early pay drop", "学新工具同时拿的少，落差期熬人吧？", "Starting over on lower pay tests pride weekly.", "mid"),
        opt("car-q1-high", "肯定能支撑，备好转型金", "Yes, transition fund saved", null, null, "high"),
      ]),
      q("proof", "对看中的新方向，现在亲手真试过几分？", "How far have you actually tested this new path?", [
        opt("car-q2-low", "仅看网课和分享有点心动", "Only browsed posts and courses", "别人展示的亮面，落在日常琐碎多半不同。", "Curated stories hide daily eighty-percent grind.", "low"),
        opt("car-q2-mid", "下班业余练过几个小作品", "Built small samples at night", "当兴趣练无需担责，换饭吃难度翻倍。", "Hobby hours carry zero stakes vs paying rent.", "mid"),
        opt("car-q2-high", "接过外部真单子拿到反馈", "Delivered real paid work", null, null, "high"),
      ]),
      q("anchor", "真转出去半年发现不合拍，还退得回旧行吗？", "If six months shows a mismatch, can you go back?", [
        opt("car-q3-low", "原位回不去了，只能硬找", "Bridge burnt, no easy return", null, null, null),
        opt("car-q3-mid", "能回但工龄薪水大概率打折", "Return possible at lower pay", "回头吃降薪那口闷气，比现在还沉吧？", "Walking back at lower pay stings twice as hard.", null),
        opt("car-q3-high", "老手艺人脉在，进退自如", "Old skills and network open", null, null, null),
      ]),
    ],
  },
  speak_up: {
    ...GENERAL_PACK,
    questions: [
      q("consequence", "把憋了很久的话摊开说完，最先接啥风波？", "Speaking that long-held truth — what hits first?", [
        opt("spk-q1-low", "没多想，只想一吐为快", "Just need relief right now", "痛快完那十秒之后，长久的冷场怎么圆？", "Ten seconds of relief leave long chill behind.", "low"),
        opt("spk-q1-mid", "料到场面僵但不知怎么接", "Expect chill, unsure of next", "对方万一翻脸或起身沉默，下一句备好吗？", "If they freeze or walk out, what follows next?", "mid"),
        opt("spk-q1-high", "想透最坏后果，也接得住", "Mapped fallout, ready to hold", null, null, "high"),
      ]),
      q("pattern", "过去碰到类似憋屈或摊牌，多半落哪一步？", "Last time tension piled up, how did talks end?", [
        opt("spk-q2-low", "每回临阵咽回去更憋内伤", "Swallowed it, burned inside", "憋太久再开口，语气常要么颤要么重。", "Swallowing long makes eventual words too sharp.", "low"),
        opt("spk-q2-mid", "脱口说过重话，彼此难堪", "Blunt snap left bad fallout", "急着宣泄时对方只记住态度忽略理。", "Sharp delivery lets tone overshadow your point.", "mid"),
        opt("spk-q2-high", "讲清边界并换来真变化", "Clear boundary brought shift", null, null, "high"),
      ]),
      q("bottomline", "今天非说不可，最坏谈崩了按哪步走？", "If it goes sideways today, what happens next?", [
        opt("spk-q3-a", "直接决裂走人，不管之后", "Walk out cleanly regardless", null, null, null),
        opt("spk-q3-b", "先递过去试试再慢抽身", "Test gently, quietly pivot", null, null, null),
        opt("spk-q3-c", "退路早定好，说完算通知", "Fallback locked, this is notice", null, null, null),
      ]),
    ],
  },
  start_something: {
    ...GENERAL_PACK,
    questions: [
      q("demand", "拿出来要卖的东西，真有人买过单吗？", "Has any stranger paid for what you want to build?", [
        opt("str-q1-low", "自己觉得好，还没让人试", "Good on paper, untested live", "脑内闭环百遍，常敌不过路人真摇摇头。", "Smart inside ideas meet blunt real-user silence.", "low"),
        opt("str-q1-mid", "熟人夸不错但没人掏过钱", "Friends praise, zero paid yet", "熟人面子好听不作数，陌生人付钱才算门。", "Free applause differs from strangers paying cash.", "mid"),
        opt("str-q1-high", "已有陌生人掏钱买单验过", "Strangers already paid real cash", null, null, "high"),
      ]),
      q("margin", "卡进去的时间钱，没见回头前撑多久？", "Before break-even, how long do pockets hold?", [
        opt("str-q2-low", "垫不起，两三月不开张慌", "Two dry months break balance", "急盼回血时动作最易变形去接低价单。", "Needing fast cash bends focus to low bids.", "low"),
        opt("str-q2-mid", "下班业余小试，亏也有限", "Side nights test, capped loss", "业余连跑三月无人问，心里熬不熬得住？", "Three silent months test nights harder than cash.", "mid"),
        opt("str-q2-high", "单划了可亏本，不伤主业", "Isolated test cap, safe to fail", null, null, "high"),
      ]),
      q("stop_rule", "跑完头一段数据仍冷清，画停手线了吗？", "If early traction stays cold, marked a stop line?", [
        opt("str-q3-a", "看心情算一天过一天", "Play it by ear day by day", "没先画线，往往总想再赌一个月翻盘。", "No cutoff line keeps pulling one more month in.", null),
        opt("str-q3-b", "心里有大致数到时再说", "Rough sense, decide later", null, null, null),
        opt("str-q3-c", "早写死截止日和亏损上限", "Hard date and loss cap locked", null, null, null),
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
    doneTitle: "先理清到这里。",
    waiting: "正在为这个决定梳理几个关键追问…",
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
    waiting: "Framing a few key questions for this decision…",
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
