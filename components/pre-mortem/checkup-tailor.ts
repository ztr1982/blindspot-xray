/**
 * 决策推演 · 逐题特化检查包引擎
 *
 * 确保在实时大模型不可用（限流 / 超时 / 断网 / 局部校验替换）时，
 * 绝不再退回一模一样的千人一面通用问题：
 *   1) 先识别具体细分生活/学业/职场/消费/关系/宠物等场景子域，匹配该子域专属深度三问、两声音与九格收束；
 *   2) 同时安全抽取用户输入里的核心动作短语，动态锚定到提问、分支入口、两声音与收束句中；
 *   3) 全部产出均严格经过 checkPrompt/checkLabel/checkEcho/checkThought/checkCloser 红线验收。
 */

import {
  CLOSER_KEYS,
  deriveDecisionBranchChoices,
  materializePack,
  type CheckupLocale,
  type CheckupPack,
  type LocalizedOption,
  type LocalizedPackDefinition,
  type LocalizedQuestion,
  type LocalizedText,
  type Polarity,
} from "./checkup-schema";
import { FAMILY_PACKS, TEMPLATE_DEFINITIONS } from "./checkup-content";
import { resolveCheckupTopic, type CheckupDomainId } from "./checkup-topics";
import { EXTRA_TOPIC_DEFINITIONS } from "./checkup-topic-content";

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
  const out: Record<string, LocalizedText> = {};
  for (let i = 0; i < CLOSER_KEYS.length; i++) {
    out[CLOSER_KEYS[i]] = t(zh[i], en[i]);
  }
  return out;
}

const GENERIC_CLOSER = t(
  "这几层可能遇到的顾虑先替你摊在眼前，往后这一步怎么落脚，交给你自己慢慢看。",
  "Here are the possible worries laid out gently — whichever way you step remains completely yours.",
);
const NEUTRAL_TITLE = t("这几层先理到心底了。", "That settles the first frame.");

export type TailoredDomainId = CheckupDomainId;

/* Legacy definitions retain their text; matching lives exclusively in checkup-topics. */
type LegacyDomainId =
  | "study_abroad"
  | "campus_lab"
  | "campus_study"
  | "pet_care"
  | "relationship"
  | "startup_business"
  | "job_offer"
  | "big_purchase";

interface DomainRule {
  id: LegacyDomainId;
  def: LocalizedPackDefinition;
}

const LAB_CLOSERS_ZH = [
  "课业时间本来紧又怕不进实验室就落后同届，有个顾虑得先过一眼：进组后杂活与高数挂科风险哪个更难接？",
  "空余时间不多加上摸不清这方向是不是真适合，怕只怕一头扎进跑腿琐事后，退不出来还耽误正课。",
  "确实对科研门槛看明白些、只是大块课余时间偏紧；或许留个小顾虑：考试周压过来时实验和课怎么割舍？",
  "每周能匀出几个时段但主要图学姐学长说必须早进组，不妨想深一步：跟风进去干半年后发现枯燥，心里还坐得住吗？",
  "课外时间和心态都算够用、唯独对实验室真实节奏还存点观望；先旁听组会两周看清师兄师姐日常，也许更踏实。",
  "冲着具体课题去、每周也挤得出整块时段；剩下小顾虑在于先跟紧哪位具体学长带教，别成无人管状态。",
  "时间余裕充足可进组偏偏只怕落人后，有个小隐忧值得自问：如果没人和你比进度，还对这些实验器材有好奇吗？",
  "空档宽裕、只是在先把基础课刷稳还是进组试水间拿捏；眼下要防的一个小顾虑，只在别贪多同时挂进两三个摊子。",
  "课余余裕充足、目标方向也真切琢磨过；唯一留心的一层小顾虑，只在遇上中期毫无正反馈的闷局时能熬几周。",
];
const LAB_CLOSERS_EN = [
  "Tight weekly hours plus peer fear raise a concern: could lab chores quietly pinch exam grades first?",
  "Slim spare blocks without clarity yet leave one risk: getting stuck doing errands while coursework slips.",
  "You see how labs really work though hours stay narrow; one check sits in exam weeks colliding with bench tasks.",
  "Decent evenings driven mostly by peer pressure bring a quiet doubt: can you sit through months of repetitive prep?",
  "Schedule and curiosity sit mid-way; attending two open group meetings before signing might show real daily fit.",
  "Clear topic curiosity meets fair weekly time; one practical check lies in who actually mentors newcomers day to day.",
  "Plenty of time despite joining mostly out of FOMO leaves one doubt: minus peer talk, does bench work still pull you?",
  "Ample hours weighing core basics vs joining early leave one watch-out: avoid splitting focus across three clubs and lab.",
  "Strong hours and clear research taste stand steady; the remaining check lies in pacing quiet dry months before data clicks.",
];

const CAMPUS_STUDY_CLOSERS_ZH = [
  "眼下课业精力已紧又怕错过同学都在抢的那条线，可能有个顾虑要留神：两边各占一半精力后哪边真拿得出手？",
  "空闲时段本就薄、心底还犹豫这步到底值不值当；怕只怕硬塞进日程后，本专业绩点和那头加分项一块儿往下掉。",
  "方向算得明白只是当下余力不够宽，唯一真实顾虑大概是：这学期最重那几门专业课还能守住稳线吗？",
  "每周能拨出一截空但总因周围声音着急跟上；眼下有个实在顾虑：半年后热度退下去时，剩下这段辛苦还认不认？",
  "精力余量刚够、也正比着两条出路算性价比；或许先抓清楚这步在明年评优保研里到底占多大真实权重再押全部。",
  "想清楚要换来的东西又有中等时间垫着；剩下微小的顾虑，无非是怎么防着学期中段突然撞期的赶工周。",
  "时间本来游刃有余，偏偏只因为旁人都在报才跟着心动；不妨留神一问：如果最后没人给喝彩，这段课自己还愿意啃吗？",
  "节奏稳且在细致比较得失，脚步还算从容；眼下多留个心眼在真试运行一月后按不按预先画好的线增减。",
  "时间底盘与意愿都扎得挺实；剩下一点温和顾虑只在留出点喘气留白，别把大学一整段全排满。",
];
const CAMPUS_STUDY_CLOSERS_EN = [
  "Stretched schedule plus fear of falling behind raise one doubt: splitting focus risks diluting your core grades.",
  "Thin weekly slack and mixed certainty warn against packing one more load before midterms.",
  "Clear goals on tight weekly margins still need protection around core GPA bottlenecks.",
  "Spare hours pressured by crowd noise raise one honest question: once novelty fades mid-term, do you still want it?",
  "Moderate slack and weighing paths work better once you confirm actual weight in future applications.",
  "Clear intention and reasonable hours leave one check: guarding against surprise deadline pile-ups mid-semester.",
  "Wide free hours led mainly by FOMO invite a pause: would this still appeal without crowd momentum?",
  "Balanced hours and thoughtful weighing hold up nicely if you review load after month one.",
  "Strong capacity and clear drive sit solidly; leave small breathing gaps so burnout stays distant.",
];

const PET_CLOSERS_ZH = [
  "月开销与住处条件本就紧、又主要是看着治愈一时动念；可能有个重顾虑得想透：碰上夜里突发就医或房东拒宠时谁能接？",
  "生活余地不算宽裕、日常节假出差安排还没落稳；怕只怕把活生生的小生命接回来后，琐碎磨光了最初的新鲜。",
  "清楚以后十年日常责任且下定决心，唯独当下预算与住处略紧；眼下真实顾虑在先攒一笔专用应急金再接回家。",
  "账面勉强够花、眼下又偏被视频里的治愈瞬间打动；不妨先问自己：凌晨铲屎抓沙发和搬家受限那几幕真接得住吗？",
  "预算能盖住常规开销、只是长假回乡或突发加班还没完全顺好寄养方案；把最麻烦那一周先排清楚心里会踏实很多。",
  "生活节奏与开销都在可控线内、也想透了背后琐碎；剩下微小顾虑只在选好正规渠道避免接回家先遇隐形病灶。",
  "经济和住处条件都不错，但主要图热乎好看动的心；可能该留神个小顾虑：新鲜劲过了半年后日常清理还会不会烦？",
  "兜底宽裕且认真掂量过换房出远门的麻烦；剩下留意的一环在提前跟同住人或房东落纸写明允许养宠。",
  "预算、住处和十来年的照料心理都备得挺稳；唯一留心的是选定靠谱医生和长期作息搭配，少一份慌张。",
];
const PET_CLOSERS_EN = [
  "Tight rent and thin cash driven by lonely nights carry one serious check: who covers urgent midnight vet bills or landlord rules?",
  "Lean margins without travel backup risk turning warm company into daily resentment fast.",
  "Clear commitment on a slim cushion feels steadier once a dedicated emergency pet reserve sits untouched first.",
  "Modest budget sparked by cute reels calls for checking messy realities — ruined sofas and strict leases.",
  "Reasonable cash still needs clear holiday and sudden travel backup plans locked before adoption.",
  "Steady space and realism sit cleanly; vetting health records upfront prevents painful early vet shocks.",
  "Easy finances driven mostly by novelty leave a check on daily scooping patience six months later.",
  "Strong buffer plus eyes-open planning work best once roommate or lease approval is written down clearly.",
  "Space, funds, and long-term patience align well; picking a nearby clinic finishes the prep cleanly.",
];

const REL_CLOSERS_ZH = [
  "两个人的现实现状还摆在绷紧边缘、自己又常一急就把话说死或反复忍；眼下有个实在顾虑：把心事摊出去或继续拖，哪个伤得更慢更深？",
  "沟通筹码本就不轻松、以前遇事又总在冷战和凑合里打转；可能先得想清：这一次你最想保护的是关系还是自己的尊严边界？",
  "心意与底线算得清楚，只剩眼下现实障碍一时难挪；这步前有个关键顾虑在于双方是不是站在同一张日程表上。",
  "现实摩擦卡在中间、从前面对这段拉锯又经常瞻前顾后；或许留个温和提醒：拖到疲惫积满才开口往往比现在更难体面收尾。",
  "彼此都在试探边界、过去偶有错位沟通；也许先把你最受不了却又舍不得的那两点挑出来平心谈一次，别一下堆满整张桌。",
  "心里对边界清醒也能稳稳沟通，眼下障碍不算太大；剩下小顾虑只在听完对方真正顾忌之后，接不接得住那个不太如意的真答案。",
  "外在条件阻隔不算多、偏偏只因赌气或不甘才拉扯；不妨先睡稳两天看看：除去面子与胜负欲，人还真想继续一起走吗？",
  "现实条件算宽容、两边也还在反复衡量节奏；留一点心眼给对方的沉默信号，别光按自己设想的剧本催进度。",
  "底线清晰、交流也稳当有余地；剩下唯一小顾虑只在给了诚意期限后若仍原地踏步，舍不舍得按约放手。",
];
const REL_CLOSERS_EN = [
  "Strained real-world gaps paired with sharp past reactions raise one question: does waiting or speaking clearly hurt more gently?",
  "Shaky ground plus past cycles of freeze-and-burst invite clarity on whether protecting bond or boundary leads.",
  "Clear intentions meeting real logistical hurdles ask whether both people share the same timeline.",
  "Mid-level friction plus hesitation risk letting exhaustion dictate a clumsy ending later.",
  "Mixed signals invite picking two honest non-negotiables for one calm conversation rather than flooding everything.",
  "Calm communication and clear limits carry one open check: staying ready to accept an honest answer that disappoints.",
  "Light external barriers mixed with stubborn pride merit a pause: minus ego, do you truly want next year together?",
  "Manageable constraints alongside slow pacing ask you to read their actions instead of pushing a solo script.",
  "Grounded boundaries and calm dialogue look clear; honor your own walk-away date if stalls keep repeating.",
];

const JOB_CLOSERS_ZH = [
  "眼下缓冲不算厚、又正厌倦旧团队只图逃开；有个隐忧得先算：万一新坑试用期晃动，积蓄接得住转身吗？",
  "现金余粮卡在边上、新机会关键回报还没摸清；怕只怕跳过去忙半年，才发现隐性加班比老东家更狠。",
  "新赛道看准增长点、唯独眼前现金垫偏窄；眼下顾虑在先算清降薪或空档那头两月账怎么填平。",
  "预算勉强挨得住切换、心里更多被涨幅或名头吸引；留个小心：新团队的人均在职时长与风声打听齐了吗？",
  "缓冲区够渡磨合、正权衡安稳与新博弈；把绩效考核怎么打、汇报线给谁多问清两嘴再签更踏实。",
  "新岗实力对口也算过最坏成本；剩下小顾虑只在交接离职别闹僵，先留着熟人脉口子防意外。",
  "积蓄底气足可动心只因当下干着烦；不妨自问一句：离开眼前这个上司后，新行那类活儿真喜欢吗？",
  "退路宽裕、利弊也算得清；剩下留意的一环在试用期前三个月怎么快拿个硬交付站稳脚跟。",
  "资金与真实诉求都站得挺稳；唯一小顾虑只在谈薪条款和岗位权限落进白纸黑字前别先拆老桥。",
];
const JOB_CLOSERS_EN = [
  "Slim savings mixed with fatigue over the current boss raise one check: if probation fails cleanly, does cash hold the jump?",
  "Tight runway and foggy upside carry a trap: discovering heavier unseen overtime right after walking out.",
  "Clear role fit on lean cash demands mapping month-one and probation fallback budgets upfront.",
  "Modest cushion attracted mostly by title bumps asks whether you verified real team turnover quietly first.",
  "Safe enough transition money still benefits from confirming KPI rules and direct manager expectations pre-offer.",
  "Strong fit and honest downside checks leave one practical habit: exiting cleanly and keeping old bridges intact.",
  "Healthy savings paired with present frustration invite checking whether the new daily grind truly beats the current seat.",
  "Good cushions and sharp comparison work smoothly once month-three probation milestones stay explicit.",
  "Cash and skills match clearly; keep pay structure and exact scope in writing before closing old doors.",
];

const PURCHASE_CLOSERS_ZH = [
  "这笔支出几乎压穿备付金、心头又正上头怕错过；眼下最值得冷静算清一笔：签单后头半年突发用钱拿什么顶？",
  "预算本就紧、对到底用不用得上还在一半犹豫一半心动；怕的是热乎两周后吃灰，转卖却立刻掉一截。",
  "刚需确在眼前、只剩一次性现金压力太大；或许琢磨一下：有没有先租试两周或挑平替档的过渡打法？",
  "预算卡在边缘、更多被促销和身边人推着想出手；不妨问一句：如果不提也不发动态，这钱还掏得这么急吗？",
  "兜里还能周转、眼下也正算值不值得长期持有维护费；把后续耗材维修与退出折损全加进去比更清醒。",
  "明确解决痛点且没透支应急金，路数合理；剩下微顾虑只在留足七天冷静退换窗别一下按死。",
  "预算宽松、可主要图一时兴头或旁人都有；可能防个小念头：半年后这笔买来的快乐会不会变成占地负担？",
  "余钱宽裕也算过频次与折旧账；唯一留心的一点在下单前比对一遍差评里最常抱怨的卡点接不接得住。",
  "实用需求与资金余裕都对上号，脚步比较从容；只记得留好官方售后凭据和低频止损出手的预期。",
];
const PURCHASE_CLOSERS_EN = [
  "Stretching reserves out of urgency carries one crisp worry: once paid, what holds if an unexpected household bill drops next month?",
  "Tight budget with split certainty risks watching expensive hype gather dust while resale value drops fast.",
  "Genuine need meeting tight upfront cash raises a practical question: can renting or starting mid-tier prove daily usage first?",
  "Borderline budget nudged by peer hype begs one pause: if nobody ever saw you own it, would today feel just as urgent?",
  "Manageable cost still looks clearer once recurring maintenance, upkeep, and resale drop join the total tag.",
  "Clear daily utility within budget sits smoothly as long as return or cooling-off terms stay clear.",
  "Healthy funds spent mostly out of fleeting excitement merit checking whether storage and upkeep annoy you six months out.",
  "Ample cash plus usage math look grounded once negative reviews match flaws you easily shrug off.",
  "Budget and real daily value match neatly; keep warranty proof clear and move calmly.",
];

const SPECIALIZED_DOMAINS: readonly DomainRule[] = [
  {
    id: "study_abroad",
    def: {
      family: "resource",
      voices: { thought: t("或许还想弄清，留学能否换来自己在意的学习与去向。", "One question may linger: does studying abroad fit the learning and future you want?") },
      closers: closerMap([
        "留学费用仍有缺口或尚未核清，项目方向也在摸索；接下来对照留学与暂不留学各自的准备条件。",
        "留学费用还需核对，目标项目已有轮廓；后续沿不同路线看看预算与申请准备如何衔接。",
        "留学项目与申请条件已核对，可用预算仍需补齐；接下来看看两边路线各有什么调整空间。",
        "留学预算已有部分着落，项目方向仍在摸索；后续对照继续了解与暂缓申请分别需要投入什么。",
        "留学预算与目标项目都已有初步了解；接下来沿不同路线逐步核对尚未确定的条件。",
        "留学目标与申请条件较清楚，费用还有部分待落实；后续看看准备节奏与预算之间如何衔接。",
        "留学费用覆盖较明确，项目与毕业去向仍在探索；接下来对照不同路线与个人目标的联系。",
        "留学费用已有覆盖，项目方向也初步明确；后续看看申请准备与未来去向还有哪些信息待核对。",
        "留学预算与项目条件都有依据；接下来沿不同路线看看课程、适应与毕业去向的具体变化。",
      ], [
        "Study-abroad costs and target programs remain open; compare what applying and holding off each require.",
        "Programs are taking shape while funding needs checking; follow how budgets and applications connect.",
        "Program requirements are checked while funding still needs work; explore the room to adjust either route.",
        "Part of the study-abroad budget is mapped while programs remain open; compare further research with waiting.",
        "Budget and program research are underway; follow each route to check the remaining unknowns.",
        "Program requirements are clear with some funding unresolved; explore how preparation and costs connect.",
        "Funding is mapped while program aims remain open; compare each route against your learning and future goals.",
        "Funding and a program shortlist are in place; check what remains unknown about applications and future plans.",
        "Funding and program requirements have been checked; explore course fit, adjustment and possible future paths.",
      ]),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      branchChoices: [
        { id: "a", label: t("试试「申请留学」", "Explore studying abroad") },
        { id: "b", label: t("先暂缓留学计划", "Hold off on studying abroad") },
      ],
      questions: [
        q("budget", "先核对留学费用：学费与生活费的预算和资金来源，目前了解得怎样？", "For studying abroad, how well have you checked tuition, living costs and available funding?", [
          opt("abroad-q1-low", "费用尚未算清或资金缺口较大", "Costs unclear or funding gap remains", null, null, "low"),
          opt("abroad-q1-mid", "了解大致费用，部分资金待落实", "Costs estimated, some funding pending", null, null, "mid"),
          opt("abroad-q1-high", "核过费用，资金覆盖较明确", "Costs checked and funding mapped", null, null, "high"),
        ]),
        q("readiness", "再看留学准备：目标项目、申请要求与毕业后的去向，目前明确到哪一步？", "For studying abroad, how clear are your target programs, entry requirements and plans after graduation?", [
          opt("abroad-q2-low", "方向未定，还没核对申请条件", "No target yet, requirements unchecked", "或许还想问，自己最希望从留学中获得什么？", "What would I most want from studying abroad?", "low"),
          opt("abroad-q2-mid", "已有方向，语言或材料准备中", "Targets forming, language or documents in progress", null, null, "mid"),
          opt("abroad-q2-high", "已核对项目要求与毕业去向", "Programs, entry and future plans checked", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "campus_lab",
    def: {
      family: "general",
      voices: { thought: t("怕大一进组全在做杂活挤垮绩点，又怕一直观望落后同届。", "Joining too early may burn GPA on chores; waiting too long risks feeling behind peers.") },
      closers: closerMap(LAB_CLOSERS_ZH, LAB_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      branchChoices: [
        { id: "a", label: t("试试「趁早进组试水」", "Try joining a lab early") },
        { id: "b", label: t("试试「先稳绩点观望」", "Try holding for core grades") },
      ],
      questions: [
        q("bandwidth", "先了解一下时间余地：在当前课表和考试之外，每周能稳稳空出整块时段吗？", "First a baseline check: outside classes and exams, do steady free blocks open up weekly?", [
          opt("lab-q1-low", "基础课已经排满，基本挤不出块", "Core classes already fill weekly hours", "平时作业都紧，进组再赶考试周恐怕两头踩空。", "Adding lab chores onto exam weeks may drag core grades down.", "low"),
          opt("lab-q1-mid", "周末或晚间能挤出几段零碎时间", "Can spare scattered nights or weekends", null, null, "mid"),
          opt("lab-q1-high", "主课稳当，每周整块时间比较充裕", "Core classes steady, full blocks free", null, null, "high"),
        ]),
        q("motive", "目前考虑进实验室，更贴近你现阶段对专业和规划的哪种状态？", "Thinking about joining a lab right now, which best describes where you stand?", [
          opt("lab-q2-low", "身边同学陆续进组，怕赶不上节奏", "Peers joined, worried about falling behind", "看大家都进组才跟着报名，真要做起重复实验坐得住吗？", "Chasing peers into a bench can feel long once routine grunt work starts.", "low"),
          opt("lab-q2-mid", "对科研有点兴趣，但还不熟组里实况", "Curious yet unfamiliar with daily lab pace", null, null, "mid"),
          opt("lab-q2-high", "已有明确方向，并初步了解过课题", "Clear topic focus and group context", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "campus_study",
    def: {
      family: "general",
      voices: { thought: t("怕同时挂太多线结果本专业绩点塌方，又怕只守一头缺筹码。", "Stacking too many tracks risks breaking GPA; doing one feels narrow.") },
      closers: closerMap(CAMPUS_STUDY_CLOSERS_ZH, CAMPUS_STUDY_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("bandwidth", "先对一下目前学业负荷：在日常主课与考试之外，你的精力余量大概如何？", "First a baseline check: outside your main coursework, how much spare stamina holds?", [
          opt("stu-q1-low", "本专业课表或重修安排较紧张", "Main coursework already feels stretched", null, null, "low"),
          opt("stu-q1-mid", "平时能应付，赶作业周略紧凑", "Handles normal weeks, tight on deadlines", null, null, "mid"),
          opt("stu-q1-high", "主业成绩稳当，余力空间充足", "Core grades solid, ample spare hours", null, null, "high"),
        ]),
        q("motive", "围绕这一步学业分岔，你目前最贴近哪种信息掌握与考量现状？", "Around this academic fork, how clear are its real weight and your present need?", [
          opt("stu-q2-low", "周围人都在做，跟着了解一下", "Peers are doing it, checking it out", "看着别人都去凑个履历项，花掉的大半年到底图什么呢？", "Chasing what classmates stack often costs months for thin return.", "low"),
          opt("stu-q2-mid", "了解过大致加分项，权衡投入中", "Know rough value, weighing effort cost", null, null, "mid"),
          opt("stu-q2-high", "查清目标要求，确实缺这一块", "Verified target bar, fits direct need", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "pet_care",
    def: {
      family: "resource",
      voices: { thought: t("视频里治愈就几秒钟，接回家后生病出差和搬家受限全是硬账。", "Cute clips last seconds; vet emergencies and lease restrictions run ten years.") },
      closers: closerMap(PET_CLOSERS_ZH, PET_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("reserve", "先盘点一下日常保障条件：针对养小家伙，手头日常开支与居住环境如何？", "First a baseline check: how do your spare budget and current housing sit for a pet?", [
          opt("pet-q1-low", "日常收入偏紧，合租规则待确认", "Tight budget, lease terms unclear", "平时的猫粮开销好算，真碰上半夜急诊或退租搬家呢？", "Kibble stays cheap until midnight vet bills or sudden lease bans hit.", "low"),
          opt("pet-q1-mid", "平时开销够，医疗急用略紧凑", "Daily costs fine, clinic buffer tight", null, null, "mid"),
          opt("pet-q1-high", "居住许可稳定，有专用应急资金", "Pet-friendly home and dedicated reserve", null, null, "high"),
        ]),
        q("routine", "对照你眼下的工作出差节奏，每天的陪伴与照料条件目前怎么安排？", "Looking at your current schedule and trips, how does daily care availability fit?", [
          opt("pet-q2-low", "独居加班偏多，还没找照看人选", "Busy solo hours, no backup sitter", "加完班回家累得只想倒头睡，小家伙可等不了几天。", "Coming home drained at ten leaves little patience for daily messes.", "low"),
          opt("pet-q2-mid", "平时可顾，长假或出差需要找人", "Weekdays fine, need holiday backup", null, null, "mid"),
          opt("pet-q2-high", "作息固定，同住人或亲友可协作", "Steady hours with co-caretaker support", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "relationship",
    def: {
      family: "general",
      voices: { thought: t("怕赌一口气弄丢还可以修的关系，又怕接着委屈熬成更难收场的账。", "Too proud breaks repairable ties; holding too long racks up silent debt.") },
      closers: closerMap(REL_CLOSERS_ZH, REL_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("tension", "先了解眼下两人的基本盘面：目前卡在关系里的现实分歧点，双方对齐过吗？", "First a baseline check: have the practical differences between you been talked through?", [
          opt("rel-q1-low", "城市工作或核心诉求尚无交集", "Core city or life goals remain unaligned", null, null, "low"),
          opt("rel-q1-mid", "彼此都有保留，主要先拖着看", "Both hold doubts, mostly letting time pass", null, null, "mid"),
          opt("rel-q1-high", "核心分歧点都公开聊过且可协调", "Key topics discussed openly and workable", null, null, "high"),
        ]),
        q("pattern", "过往两人意见不一或者闹冷战时，平时的沟通方式更接近哪种？", "Looking back at past disagreements, how did communication usually flow between you?", [
          opt("rel-q2-low", "平时憋着，积攒久了突然说重话", "Hold back then snap sharply at peak heat", "平时一点点攒着不说，真摊牌那天只剩互相翻旧账。", "Small swallows quietly pile up until one night breaks out over old scores.", "low"),
          opt("rel-q2-mid", "试着沟通但容易聊回旧事或冷场", "Try talking yet slide into silence or past", null, null, "mid"),
          opt("rel-q2-high", "通常能就事论事讲清楚当前问题", "Usually resolve current topics calmly", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "startup_business",
    def: {
      family: "resource",
      voices: { thought: t("故事再美，断了进账发不出薪水那几月扛得住吗？", "Pitch decks feel inspiring until payroll hits before revenue catches up.") },
      closers: closerMap(
        [
          "账面现金垫本就紧、外部买单也还没跑通；眼下最关键在先算清下个月工资与研发谁先断档。",
          "现金流卡在边上、产品真需求也还在试；怕只怕两边兼顾把人磨散，既没做出壁垒也没攒出利润。",
          "产品原型有了看点、唯独兜底进账偏窄；先试小单或预付费探出真肯付钱的人，再定后面步子。",
          "账上还能顶一阵、眼下主要看怎么放大估值或客户池；留个心眼：半年内融不到钱怎么收场？",
          "能撑一段试错期、重点在于把有限人手压在核心付费点上，别同时铺太多线把团队精力掏空。",
          "团队节奏与原型都算扎实；当下顾虑只在接杂单别变成纯人力外包店，提前划好产品工时红线。",
          "手里有缓冲底气，反而容易低估商业化验证难度；尽早把第一批真实留存率拉出来看清虚实。",
          "现金与分工都有回旋余地；接下来盯住关键节点——什么指标没达标就提早看清止损线。",
          "底牌稳、验证路径也清楚；唯一留意别被早期零星好评冲昏头，把客单价和复购账算明白。",
        ],
        [
          "Tight cash paired with unproven willingness to pay makes next month's payroll the sharpest gate.",
          "Borderline runway and partial validation risk stretching a tiny team too thin between custom work and product.",
          "Working prototypes still need paid pilots before burning remaining runway on unverified scale.",
          "Modest buffer eyeing upside asks one blunt check: what keeps the team alive if fundraising stalls six months?",
          "Adequate buffer leaves one challenge: protect core product hours so small team focus stays intact.",
          "Solid footing and prototype carry one guardrail: fence client work time cleanly so the product survives.",
          "Comfortable cash can disguise slow organic demand; watch early retention and paid conversion closely.",
          "Good runway and clear roles face one main check: agree upfront on pause milestones if traction slips.",
          "Strong runway and clarity stay sharp when pricing and repeat usage are verified before scaling burn.",
        ],
      ),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("runway", "先对一下账面现金：在不额外进大钱的前提下，手头资金能撑多久团队运转？", "First check runway: without fresh capital, how long can current reserves sustain the team?", [
          opt("biz-q1-low", "紧张，撑不到三个月就得靠进账顶上", "Tight, under three months without new cash", "缺稳定进账顶着，团队随时会在生存与产品间被拉扯。", "Thin cash forces hard compromises between bills and product focus.", "low"),
          opt("biz-q1-mid", "大概够撑半年左右做产品与验证", "About six months to build and validate", null, null, "mid"),
          opt("biz-q1-high", "备付金充足，一年内不会因缺钱停摆", "Ample reserves cover a full year calmly", null, null, "high"),
        ]),
        q("traction", "眼下你们对产品付费需求和可行的拿钱路径，摸清到哪一步了？", "How validated are paid customer demand and financing paths right now?", [
          opt("biz-q2-low", "停留在想法或demo，尚未有付费验证", "Still concept/demo, no paid proof yet", "只有demo还没人买单时，往前走全靠假设撑着。", "Unproven demos leave both pitch decks and cash forecasts fragile.", "low"),
          opt("biz-q2-mid", "有可跑原型或意向客户，缺稳定复购", "Working prototype or interest, lacks repeat pay", null, null, "mid"),
          opt("biz-q2-high", "已有真实付费客户或明确投资意向推进", "Have real paying users or active term interest", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "job_offer",
    def: {
      family: "resource",
      voices: { thought: t("光看着涨幅名头挺诱人，进去扛试用期和隐性加班真像传言那样吗？", "Higher pay looks great on paper until unseen hours and probation hit.") },
      closers: closerMap(JOB_CLOSERS_ZH, JOB_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("runway", "先核对一下当前财务垫底：手头流动积蓄能兜住换岗期或低谷月吗？", "First checking baseline cushion: can savings cover transition or probation months?", [
          opt("job-q1-low", "储蓄不多，断薪空档周转较紧", "Thin savings, unpaid gaps feel tight", "断档期手头紧巴巴，试用期万一没过可没法慢慢挑下家。", "Thin runway leaves no calm room if probation gets rocky early.", "low"),
          opt("job-q1-mid", "紧着算大致够两三个月切换费", "Roughly bridges two or three tight months", null, null, "mid"),
          opt("job-q1-high", "储蓄充足，换岗期间资金从容", "Solid reserves cover transition calmly", null, null, "high"),
        ]),
        q("motive", "对眼前的新机会和现有岗位，目前了解到的事实与意向更偏哪种情况？", "Between this new offer and your current seat, how well verified is the new team?", [
          opt("job-q2-low", "对现团队疲惫，新方信息主要看简章", "Tired of old seat, mostly read JD pitch", "面试时画的团队饼再香，进去是不是天天填别人的坑？", "Hiring pitches rarely mention inherited messes waiting past week two.", "low"),
          opt("job-q2-mid", "涨幅吸引人，团队实况只听零星风声", "Better offer pay, mixed team rumors", null, null, "mid"),
          opt("job-q2-high", "向知情人核清团队与业务，方向对口", "Verified scope & team via insiders", null, null, "high"),
        ]),
      ],
    },
  },
  {
    id: "big_purchase",
    def: {
      family: "resource",
      voices: { thought: t("掏钱那三分钟最爽，三个月后看着吃灰或每月养车维护账单还认吗？", "Buying bliss fades in days while upkeep fees and depreciation linger years.") },
      closers: closerMap(PURCHASE_CLOSERS_ZH, PURCHASE_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("budget", "先核对一下预算占用：如果安排这笔开销，动用的是否为应急备用金？", "First checking baseline budget: does paying for this touch emergency reserves?", [
          opt("buy-q1-low", "需动核心底仓或分期，周转较紧", "Uses base savings or loan, tight flow", "每个月看着账单扣钱的时候，那股刚提货的新鲜劲还剩多少？", "Three monthly bills in, how much excitement remains on that item?", "low"),
          opt("buy-q1-mid", "可用现钱付，但后续消费需收紧", "Pays cash yet tightens coming months", null, null, "mid"),
          opt("buy-q1-high", "动用的是纯闲置预算，不伤底仓", "Pure leisure surplus, reserves untouched", null, null, "high"),
        ]),
        q("need", "眼下你对这项大件或消费的实际需求频率，目前处于哪种状态？", "Regarding actual usage frequency right now, which best describes your need?", [
          opt("buy-q2-low", "主要是看促销节点或身边人推荐", "Mostly nudged by promos or peer buzz", "趁热闹买回来的东西，过了三个月多半躺在角落吃灰。", "Hype-driven buys tend to gather quiet dust three months down the road.", "low"),
          opt("buy-q2-mid", "偶尔能派上用场，尚未试租替代", "Useful at times, haven't tried renting", null, null, "mid"),
          opt("buy-q2-high", "高频日常刚需，眼下确实缺它", "High-frequency daily necessity already", null, null, "high"),
        ]),
      ],
    },
  },
];

function clipTopicSubject(decision: string, locale: CheckupLocale): string {
  const raw = (decision || "").trim().replace(/[？?！!。．.\s]+$/g, "");
  if (locale === "en") {
    const clean = raw.replace(/^(?:should\s+i|whether\s+to)\s+/i, "").trim();
    return clean.slice(0, 28) || "this choice";
  }
  let clean = raw
    .replace(/^(?:请问|我想问|纠结|考虑|打算|我想|自己|现在|目前|到底|究竟|是否|能否|可不可以|要不要|该不该|值不值得|适不适合|应不应该)+/, "")
    .replace(/(?:好不好|值不值|行不行|合适吗|可以吗|怎么办|怎么选)$/, "")
    .trim();
  // Keep the action after a yes/no phrase instead of clipping its subject off at seven characters.
  // Comparisons keep both paths; their branch labels are derived independently below.
  const action = clean.match(/(?:要不要|该不该|值不值得|适不适合|应不应该|能不能)\s*(.+)$/);
  if (action && !/还是|或者/.test(clean)) clean = action[1].trim();
  const arr = Array.from(clean);
  if (arr.length > 18) return arr.slice(0, 9).join("") + "…" + arr.slice(-8).join("");
  return clean || "这个选择";
}

function buildDynamicTopicDefinition(decision: string, family: "resource" | "general", fallbackDef: LocalizedPackDefinition): LocalizedPackDefinition {
  const subj = clipTopicSubject(decision, "zh");
  const subjEn = clipTopicSubject(decision, "en");
  const progressZh = ["尚未核对具体信息", "已了解部分，仍有待确认", "关键要求已有核实依据"];
  const progressEn = ["Specific information unchecked", "Some information checked", "Key requirements verified"];
  const conditionsZh = ["现实条件尚未理清", "部分条件明确，仍有待确认", "重要条件均已逐项核对"];
  const conditionsEn = ["Practical conditions unclear", "Some conditions checked", "Key conditions checked individually"];
  const statesZh = ["仍有较多信息待了解", "已有部分信息依据", "关键要求已核对"];
  const conditionsSummaryZh = ["现实条件仍待理清", "部分现实条件已明确", "重要条件已逐项核对"];
  const statesEn = ["Information remains open", "Some information is checked", "Key requirements are verified"];
  const conditionsSummaryEn = ["conditions remain open", "some conditions are checked", "key conditions are checked"];
  const closers: Record<string, LocalizedText> = {};
  CLOSER_KEYS.forEach((key, index) => {
    const a = Math.floor(index / 3), b = index % 3;
    closers[key] = t(`围绕「${subj}」，${statesZh[a]}，${conditionsSummaryZh[b]}；再沿路线核对。`,
      `For "${subjEn}", ${statesEn[a]}; ${conditionsSummaryEn[b]}. Explore the possible paths from here.`);
  });
  return {
    family,
    voices: { thought: t(`关于「${subj}」，或许仍有疑问。`, `What remains to be checked about "${subjEn}"?`) },
    closers,
    closerGeneric: fallbackDef.closerGeneric,
    neutralTitle: fallbackDef.neutralTitle,
    questions: [
      q("information", `关于「${subj}」，你对具体要求了解并核对到哪一步？`,
        `For "${subjEn}", how far have you checked the actual requirements?`,
        progressZh.map((label, i) => opt(`dyn-q1-${["low", "mid", "high"][i]}`, label, progressEn[i], null, null, (["low", "mid", "high"] as const)[i]))),
      q("conditions", `考虑「${subj}」，眼下有哪些现实条件已确认？`,
        `For "${subjEn}", how well have you checked the practical conditions?`,
        conditionsZh.map((label, i) => opt(`dyn-q2-${["low", "mid", "high"][i]}`, label, conditionsEn[i],
          i === 0 ? `「${subj}」，条件核对清楚了吗？` : null,
          i === 0 ? `What conditions still need checking for "${subjEn}"?` : null, (["low", "mid", "high"] as const)[i]))),
    ],
  };
}

/**
 * 构建逐题特化兜底检查包：
 *  - 若命中 `template` 等已有专用定义（如考公 / 转行 / 坦白 / 起步），优先沿用模板并保留决策具体分支；
 *  - 若命中已覆盖的细分领域（留学 / 校园 / 宠物 / 关系 / 创业 / Offer / 消费），匹配对应题库；
 *  - 其它完全新颖自由提问，注入原问题具体动词与主语对象动态合成两问 + 两声音 + 9 格收束。
 */
export function buildTailoredFallbackPack(
  basePack: CheckupPack,
  decision: string,
  fallbackDef: LocalizedPackDefinition,
): CheckupPack {
  // 若已命中专用模板，若原问题明确拆出 3–4 个选项则保留全部多路入口，否则保留模板本身并精炼双路标签。
  const refinedBranches = deriveDecisionBranchChoices(decision, basePack.locale);
  if (basePack.templateId || basePack.flagshipId) {
    return {
      ...basePack,
      branchChoices:
        refinedBranches.length >= 3
          ? refinedBranches
          : (basePack.branchChoices || refinedBranches),
    };
  }

  const topic = resolveCheckupTopic(decision, basePack.locale);
  const chosenDef = topic.domainId
    ? EXTRA_TOPIC_DEFINITIONS[topic.domainId]
      ?? SPECIALIZED_DOMAINS.find(rule => rule.id === topic.domainId)?.def
      ?? TEMPLATE_DEFINITIONS[topic.domainId]
      ?? buildDynamicTopicDefinition(decision, topic.family, fallbackDef)
    : buildDynamicTopicDefinition(decision, topic.family, fallbackDef);

  const tailored = materializePack(chosenDef, basePack.locale, {
    source: basePack.source,
    decision,
    flagshipId: basePack.flagshipId,
    templateId: basePack.templateId,
    sessionId: basePack.sessionId,
    repaired: true,
    allowGenericCloser: basePack.allowGenericCloser,
  });
  // A domain's default binary routes must not erase alternatives explicitly listed by the user.
  return refinedBranches.length >= 3 || /还是|或者|\b(?:or|vs\.?)\b/i.test(decision)
    ? { ...tailored, branchChoices: refinedBranches }
    : tailored;
}

/** 仅按具体中文/英文上限安全裁短可能过长的模型生成单句，保留原语义不被整题丢掉。 */
export function clampToLocaleLimit(raw: string, maxChars: number): string {
  const clean = raw.trim().replace(/\s+/g, " ");
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;
  const sub = chars.slice(0, maxChars).join("");
  const lastStop = Math.max(sub.lastIndexOf("？"), sub.lastIndexOf("?"), sub.lastIndexOf("。"), sub.lastIndexOf("，"));
  if (lastStop >= Math.floor(maxChars * 0.65)) {
    return sub.slice(0, lastStop + 1);
  }
  return sub;
}

/** 供验收脚本统一跑 A 表逐句双语审定（zh + en 红线与长度门禁）。 */
export function allSpecializedDomainDefinitions(): Record<string, LocalizedPackDefinition> {
  const out: Record<string, LocalizedPackDefinition> = Object.fromEntries(Object.entries(EXTRA_TOPIC_DEFINITIONS).map(([id, def]) => [`domain:${id}`, def]));
  for (const item of SPECIALIZED_DOMAINS) {
    out[`domain:${item.id}`] = item.def;
  }
  return out;
}

/** The sole builder for new live-session repair/fallback, on both browser and server. */
export function buildLiveCheckupFallback(decision: string, locale: CheckupLocale, sessionId: string): CheckupPack {
  const topic = resolveCheckupTopic(decision, locale);
  const def = FAMILY_PACKS[topic.family];
  const base = materializePack(def, locale, { source: "fallback", decision, sessionId, flagshipId: null, templateId: null });
  return buildTailoredFallbackPack(base, decision, def);
}
