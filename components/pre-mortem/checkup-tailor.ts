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
  checkCloser,
  checkEcho,
  checkLabel,
  checkPrompt,
  checkThought,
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

export type TailoredDomainId =
  | "campus_lab"
  | "campus_study"
  | "pet_care"
  | "relationship"
  | "job_offer"
  | "big_purchase";

interface DomainRule {
  id: TailoredDomainId;
  pattern: RegExp;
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
    id: "campus_lab",
    pattern: /实验室|实验组|进组|课题组|科研|导师|大创|发论文|发文章|保研科研|大一.*(?:实验室|导师|科研)/,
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
        q("bandwidth", "在决定趁早进组还是先打基础前，课表和考试之外每周稳稳空得出整块时间吗？", "Before picking joining early vs waiting, do steady block hours exist outside class?", [
          opt("lab-q1-low", "高数英语都赶得紧，挤不出块", "Classes take all hours already", "专业基础课还没站稳时进组熬夜，容易两头踩空一起滑坡。", "Joining before core courses settle risks slipping on both ends.", "low"),
          opt("lab-q1-mid", "周末和零碎晚间能挤几小时", "Can spare a few evenings/weekends", "零碎时间通常只够跑杂活，真能卡进正经小课题节奏里吗？", "Scattered nights often buy routine chores rather than real training.", "mid"),
          opt("lab-q1-high", "课业稳当，每周整块空出充足", "Grades solid, steady blocks free", null, null, "high"),
        ]),
        q("motive", "正掂量要不要现在联系进实验室，心底推着你动念的更像哪一头？", "Pulling between emailing a prof now or holding back, what pushes hardest?", [
          opt("lab-q2-low", "看同寝同学都报了怕被甩下", "Peers signed up, fear lagging", "光怕比别人晚那股慌劲，能不能撑过组里连坐三周看英文文献？", "Peer panic fades fast during week three of dense unreadable papers.", "low"),
          opt("lab-q2-mid", "怕大一全打杂但也怕错过履历", "Fear chores vs missing resume boost", "不亲手旁听两回组会看看师兄在干嘛，光听传言心里总悬浮。", "Speculating online rarely beats sitting in two live lab meetings first.", "mid"),
          opt("lab-q2-high", "真好奇科研或看准了具体方向", "Genuine curiosity in real lab work", null, null, "high"),
        ]),
        q("fallback", "就算最后挑中某组试了一学期发现根本不合拍，最怕赔掉哪一样？", "If one semester in either side proves wrong, what stings most to lose?", [
          opt("lab-q3-a", "怕打杂耗光热情还掉了绩点", "Burnout plus dropping core GPA", "大一绩点掉一截往后修起来极费劲，比少一段早早打杂痛得多。", "Freshman GPA dips cost twice as much to repair later.", null),
          opt("lab-q3-b", "怕退组尴尬得罪老师不好转", "Awkward leaving after signing in", "只以试听和短期帮忙方式切入，是不是就能给自己留出体面出口？", "Starting as a short trial observer keeps an easy polite exit.", null),
          opt("lab-q3-c", "早划好成绩红线，不对即撤", "GPA cutoff set, easy pivot out", null, null, null),
        ]),
      ],
    },
  },
  {
    id: "campus_study",
    pattern: /保研|辅修|双学位|转专业|跨专业|实习还是|竞赛|学生会|交换生|挂科|延毕|学分|夏令营|读博/,
    def: {
      family: "general",
      voices: { thought: t("怕同时挂太多线结果本专业绩点塌方，又怕只守一头缺筹码。", "Stacking too many tracks risks breaking GPA; doing one feels narrow.") },
      closers: closerMap(CAMPUS_STUDY_CLOSERS_ZH, CAMPUS_STUDY_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("bandwidth", "还没拍板要不要加上这档安排前，日常硬核课表还留得出多宽喘气余地？", "Before taking this extra academic load, how much buffer sits behind core classes?", [
          opt("stu-q1-low", "本专业重修或正课就紧巴巴", "Core classes already stretch thin", "主线课程都勉强压着线跑时再挂一条重负载，最先崩的常是考试周。", "Adding load onto an already tight core schedule hurts finals first.", "low"),
          opt("stu-q1-mid", "正常能顾住，但赶大作业会慌", "Holds normally, pinches mid-term", "遇到两门课答辩和这件事撞在同一周，手里能先放掉哪边？", "When two major deadlines collide in week twelve, what drops first?", "mid"),
          opt("stu-q1-high", "课业早就稳住了，余力充足", "Core grades safe, solid spare room", null, null, "high"),
        ]),
        q("motive", "此刻让你对着这个学业分岔口反复拿不定的，心里更怕哪一层？", "Right before deciding on this academic fork, which tension pulls hardest?", [
          opt("stu-q2-low", "周围人都在卷，不跟就焦虑", "Everyone else piles on, feel FOMO", "别人晒出来的证书头衔热闹归热闹，跟自己想去的下一站对得上吗？", "Crowd badges rarely transfer cleanly unless matched to your actual path.", "low"),
          opt("stu-q2-mid", "既想抢个加分牌又怕耗时无效", "Want edge yet fear sunk hours", "核对过往届真实录取或招聘清单里这一项到底算不算硬门槛吗？", "Have you checked whether past target desks actually count this item?", "mid"),
          opt("stu-q2-high", "看准下一阶段必经门槛想补齐", "Targets exact next-step criterion", null, null, "high"),
        ]),
        q("exit", "哪怕试完一学期觉得性价比不高或熬不住，给自己画了保底撤退线吗？", "If trial months prove underwhelming or heavy, what exit floor stays ready?", [
          opt("stu-q3-a", "硬撑到底，怕中途退了白干", "Fear sinking time if quitting mid-way", "因为舍不得沉没掉的一两个月，常反而赔进剩下更贵的一整年。", "Chasing sunk weeks often costs an entire good semester next.", null),
          opt("stu-q3-b", "先试用半月看学业冲击再定", "Test two weeks against GPA impact", null, null, null),
          opt("stu-q3-c", "早画好绩点与精力止损红线", "Hard GPA & energy stop rule set", null, null, null),
        ]),
      ],
    },
  },
  {
    id: "pet_care",
    pattern: /养.{0,4}(?:猫|狗|宠物|毛孩子)|领养.{0,4}(?:猫|狗|宠物)|买.{0,4}(?:猫|狗)/,
    def: {
      family: "resource",
      voices: { thought: t("视频里治愈就几秒钟，接回家后生病出差和搬家受限全是硬账。", "Cute clips last seconds; vet emergencies and lease restrictions run ten years.") },
      closers: closerMap(PET_CLOSERS_ZH, PET_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("reserve", "真把小家伙接回家之前盘笔现实账，突然夜里生病住院几千块接得住吗？", "Before bringing a pet home, can savings absorb sudden emergency vet bills?", [
          opt("pet-q1-low", "自己工资都紧张，靠凑才行", "Pay tight already, little emergency room", "平时猫粮砂盆看似没多少钱，一旦踩上急诊手术账单就会瞬间慌神。", "Routine bowls stay cheap until one overnight vet clinic visit lands.", "low"),
          opt("pet-q1-mid", "常规够花，急诊大病会吃紧", "Daily costs fine, big clinic pinches", "若住的房子房东突然不让续租或涨价，带着宠物找下家贵出一截。", "Landlord shifts hurt twice as hard when moving requires pet-friendly rooms.", "mid"),
          opt("pet-q1-high", "早攒出专用医疗应急垫，不慌", "Dedicated pet emergency fund set", null, null, "high"),
        ]),
        q("routine", "现在这么心动想养和一直克制着再想想，心底拉扯最深的是哪点？", "Between adopting right now and waiting longer, what pulls hardest inside?", [
          opt("pet-q2-low", "独自下班太冷清图口情绪安慰", "Lonely nights, crave fast warmth", "孤单时接个小家伙回来热闹是真，可熬夜拆家生病烦躁时脾气稳得住吗？", "Warm company helps loneliness right up until 3 a.m. mess or clinic worries.", "low"),
          opt("pet-q2-mid", "喜欢毛孩子也发愁假期出差没人喂", "Love pets yet dread holiday/trip care", "春节回乡十天半月或突然出差一周，同城真有靠谱熟人能接手照顾吗？", "Who steps in reliably during long holidays or sudden work trips?", "mid"),
          opt("pet-q2-high", "作息居住稳定，早就接纳背后琐碎", "Stable home, fully ready for routine chores", null, null, "high"),
        ]),
        q("lease", "往后两三年万一碰到搬家、换城或家里有人反对，有兜得住的安排吗？", "If moving cities, changing leases, or allergies strike next year, what catches you?", [
          opt("pet-q3-a", "还没跟同住或房东问清底线", "Haven't confirmed landlord or partner ok", "没白纸黑字或当面核清许可就抱回来，第一天起就在赌房东不知情。", "Bringing pets in unapproved creates ticking tension on day one.", null),
          opt("pet-q3-b", "大不了高价寄养或再多跑看房", "Pay extra rent or boarding later", null, null, null),
          opt("pet-q3-c", "自有住房或同住人全赞成兜底", "Owned or approved home + backup sitter", null, null, null),
        ]),
      ],
    },
  },
  {
    id: "relationship",
    pattern: /分手|复合|异地|结婚|见家长|领证|彩礼|同居|挽回|暗恋|暧昧/,
    def: {
      family: "general",
      voices: { thought: t("怕赌一口气弄丢还可以修的关系，又怕接着委屈熬成更难收场的账。", "Too proud breaks repairable ties; holding too long racks up silent debt.") },
      closers: closerMap(REL_CLOSERS_ZH, REL_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("tension", "在推进这一步还是先停住拉锯之前，卡在两人中间最现实那道坎是什么？", "Before moving forward or holding distance, which concrete hurdle sits between you?", [
          opt("rel-q1-low", "核心现实矛盾（城市/钱/性格）无解", "Core city, money or value gap unresolved", "没触到那道核心现实卡点时聊情分都轻松，真要搭伙过日子能绕开吗？", "Romantic talks stay warm until daily city, money, or family clashes surface.", "low"),
          opt("rel-q1-mid", "两边都有顾虑，一直靠情绪拖着", "Both hesitate, drifting emotionally", "谁都不肯先摊开底牌多问一句，拖出来的猜忌比直接听答案更磨人。", "Unspoken doubts weigh heavier month by month than one clear talk.", "mid"),
          opt("rel-q1-high", "具体分歧摆过桌面，两边都能扛", "Core friction discussed and manageable", null, null, "high"),
        ]),
        q("pattern", "以前遇到相似情绪卡死或冷战时刻，最后通常怎么收住或滚大？", "When past tension or silence crept in between you, how did things usually break?", [
          opt("rel-q2-low", "一上头撂狠话或死忍后猛爆发", "Snap harshly or bottle up then explode", "情绪上头甩出那几句重话以后，就算回头想补救，那道裂口还合得回吗？", "Words snapped in peak anger stay remembered long after fights cool.", "low"),
          opt("rel-q2-mid", "想好好谈总变成翻旧账打太极", "Try talking yet slide into old scores", "刚开口提当下那件事却顺手翻出去年旧账，往往谈完比不谈还累。", "Dragging old history into today's issue leaves both sides exhausted.", "mid"),
          opt("rel-q2-high", "能就事论事讲清楚底线不翻旧账", "Keep talks grounded on current issue", null, null, "high"),
        ]),
        q("exit", "不管往前迈一步还是干脆先退开，心底划好最坏落点的接受线了吗？", "Before closing the deal or walking apart, what worst case stays acceptable?", [
          opt("rel-q3-a", "最怕彻底翻脸连朋友都做不成", "Dread breaking cleanly with total chill", "为了怕彻底闹僵所以一直模糊拖着，其实对方是不是也在等一句准话？", "Keeping things blurry out of fear of silence traps both people longer.", null),
          opt("rel-q3-b", "试着对齐半年看看行动再决定", "Set a clear quiet timeline to observe actions", null, null, null),
          opt("rel-q3-c", "不管哪边落定都能接住自己生活", "Own life stays grounded either outcome", null, null, null),
        ]),
      ],
    },
  },
  {
    id: "job_offer",
    pattern: /offer|跳槽|去不去.*(?:公司|厂|外企|国企)|外包|实习|换部门|转岗|谈薪|裁员/,
    def: {
      family: "resource",
      voices: { thought: t("光看着涨幅名头挺诱人，进去扛试用期和隐性加班真像传言那样吗？", "Higher pay looks great on paper until unseen hours and probation hit.") },
      closers: closerMap(JOB_CLOSERS_ZH, JOB_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("runway", "在去接新坑还是稳守眼前盘子之前，手里现金足够接住试用期万一晃动吗？", "Before picking the new offer vs staying put, does cash survive a rocky probation?", [
          opt("job-q1-low", "卡里没多少积蓄，一断薪发紧", "Thin savings, any pay pause pinches", "若过去后碰上业务突然裁撤或架构调整，没攒下余粮还敢二次挑吗？", "If a re-org hits during probation on empty reserves, leverage vanishes fast.", "low"),
          opt("job-q1-mid", "紧巴巴能垫过两三个月切换", "Bridges two or three quiet months", "换场前后算过社保空档、年终奖放弃和通勤涨房租的净差价吗？", "Factoring lost bonuses, commuting, and rent, is real net pay truly higher?", "mid"),
          opt("job-q1-high", "余钱充裕，最坏再换也兜得住", "Solid savings cover any setback cleanly", null, null, "high"),
        ]),
        q("motive", "此刻在这个机会面前反复掂量去留的，最驱动你心动的到底是什么？", "Weighing this move right now, what pulls hardest underneath?", [
          opt("job-q2-low", "单纯受够现团队想趁机会逃开", "Mostly escaping toxic current boss/team", "只为了躲开眼前这团烂摊子而急着签下家，最容易闭眼钻进下个同类坑。", "Fleeing present friction makes blind spots inside the next offer invisible.", "low"),
          opt("job-q2-mid", "名头钱涨了一截但风声听说很卷", "Better pay/title yet rumored intense grind", "多出来的那点包月薪水，够不够买断往后每周连轴加班失去的晚间生活？", "Does that pay bump cover permanently losing weeknights and health margin?", "mid"),
          opt("job-q2-high", "核心业务对口，算清了真实回报", "Core craft aligns cleanly with clear terms", null, null, "high"),
        ]),
        q("proof", "对着这个待定选择，关键隐形信息（真实留存/绩效标准/业务线生死）核过几分？", "On this pending choice, how much real team intelligence did you verify directly?", [
          opt("job-q3-a", "全靠招聘简章与猎头口头画饼", "Only HR pitch and optimistic job description", "没托脉问过真正坐过那个工位的人，面试桌上的承诺往往最虚。", "Hiring pitches glow brightest before anyone asks an insider what broke.", null),
          opt("job-q3-b", "零星看过网上评价，虚实参半", "Read online reviews, mixed real signals", null, null, null),
          opt("job-q3-c", "找前员工问实情，红线写入合同", "Verified with insiders & terms in writing", null, null, null),
        ]),
      ],
    },
  },
  {
    id: "big_purchase",
    pattern: /买车|电车|油车|换手机|买相机|报班|培训班|花钱|分期|医美|贷款买/,
    def: {
      family: "resource",
      voices: { thought: t("掏钱那三分钟最爽，三个月后看着吃灰或每月养车维护账单还认吗？", "Buying bliss fades in days while upkeep fees and depreciation linger years.") },
      closers: closerMap(PURCHASE_CLOSERS_ZH, PURCHASE_CLOSERS_EN),
      closerGeneric: GENERIC_CLOSER,
      neutralTitle: NEUTRAL_TITLE,
      questions: [
        q("budget", "还没把这笔大钱刷出去之前看一眼账本，扣完它后急用备付金还稳不稳？", "Before swiping for this purchase, does your true emergency fund remain intact?", [
          opt("buy-q1-low", "得动底仓或刷分期，立刻发紧", "Needs loan or drains base safety cash", "把保命急用金填进去后，往后半年工作或家里有一点风吹草动就悬了。", "Draining safety reserves turns any small bump later into real panic.", "low"),
          opt("buy-q1-mid", "付完后得连着紧缩消费好一阵", "Pays cash yet shrinks months of slack", "加上每年保险保养配件折旧一起算进表格里，这笔单价翻没翻倍？", "Add upkeep, repairs, and depreciation — does true monthly cost surprise you?", "mid"),
          opt("buy-q1-high", "动的是纯闲钱，不动核心保障线", "Strict leisure surplus, emergency untouched", null, null, "high"),
        ]),
        q("need", "对着购物车或签约单犹豫再三时，推着你想立刻拥有它的更像哪股劲？", "Hovering before paying, what actually drives the urge right now?", [
          opt("buy-q2-low", "怕限时优惠过了或身边都在用", "Fear missing promo or peer envy", "商家造出来的倒计时最会催人上头，三个月后没促销时你还真会买吗？", "Promo countdowns manufacture urgency that rarely survives two quiet weeks.", "low"),
          opt("buy-q2-mid", "有些用处但怕买回来闲置贬值", "Useful at times, fear gathering dust", "在真的全款买断之前，先租用或拿手头旧工具凑合试两周看频率行不行？", "Can a short two-week rental prove real weekly usage before buying?", "mid"),
          opt("buy-q2-high", "高频刚需反复卡壳，早就该换", "Daily bottleneck costing real hours already", null, null, "high"),
        ]),
        q("exit", "哪怕买完用了两个月发现远不如预期，折损转手的代价算心里有数吗？", "If reality disappoints after two months, did you price the exit resale drop?", [
          opt("buy-q3-a", "没算过二手折价，买定就扛着", "No resale check, likely trapped with it", "一拆封立刻跌掉一大截时，既卖不下手看着又烦心的消耗最常见。", "Steep day-one depreciation traps owners between regret and bad resale.", null),
          opt("buy-q3-b", "知道亏几成，但勉强还接得住", "Know rough drop, annoying yet bearable", null, null, null),
          opt("buy-q3-c", "早比过保值率且留足冷静退货窗", "Checked resale floor & return terms upfront", null, null, null),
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
  if (clean.includes("还是")) {
    const parts = clean.split(/还是/).map((s) => s.trim()).filter(Boolean);
    if (parts[0]) clean = parts[0];
  }
  const arr = Array.from(clean);
  if (arr.length > 10) return arr.slice(0, 10).join("");
  return clean || "这个选择";
}

function safeFitZh(text: string, max: number): string {
  const clean = text.replace(/[!！]+/g, "。").replace(/\s+/g, " ").trim();
  const arr = Array.from(clean);
  if (arr.length <= max) return clean;
  return arr.slice(0, max).join("");
}

function buildDynamicTopicDefinition(decision: string, family: "resource" | "general", fallbackDef: LocalizedPackDefinition): LocalizedPackDefinition {
  const subj = clipTopicSubject(decision, "zh");
  const subjShort = Array.from(subj).slice(0, 7).join("");
  const subjEn = clipTopicSubject(decision, "en");
  const isRes = family === "resource";

  const q1Zh = safeFitZh(
    isRes
      ? `还没拍板「${subjShort}」前算笔账，手头时间与预算余粮兜得住空转吗？`
      : `在定下要不要「${subjShort}」之前，你眼下每周能稳稳匀出整块心力应付它吗？`,
    44,
  );
  const q1En = `Before committing to "${subjEn}", can current margins and free blocks truly absorb early bumps?`;

  const q2Zh = safeFitZh(
    `对着「${subjShort}」左右权衡一直没落锤的，心底最拽着你不放的是哪头？`,
    44,
  );
  const q2En = `Between diving into "${subjEn}" and holding back, which pull tugs hardest right now?`;

  const q3Zh = safeFitZh(
    `如果选「${subjShort}」试过头一两个月撞墙了，最怕赔进哪一项收不回来？`,
    44,
  );
  const q3En = `If two months around "${subjEn}" hit real friction, what loss hurts hardest to undo?`;

  const dynamicThoughtZh = safeFitZh(`真冲「${subjShort}」去了又遇阻，最怕现下的保底阵脚一并松动。`, 30);
  const dynamicThoughtEn = `Jumping into "${subjEn}" and hitting early friction risks shaking steady fallback ground.`;

  const dynamicClosersZh = [
    safeFitZh(`余粮或余力偏紧又急着跟进「${subjShort}」，可能先得留意头两个月遇阻怎么稳住基本盘。`, 60),
    safeFitZh(`余地本就不宽加上对「${subjShort}」还有犹豫，先拿极小代价探一轮实感兴许比一下全押稳妥。`, 60),
    safeFitZh(`看清「${subjShort}」诉求只是现实筹码很薄，眼下核心顾虑只在先把断档时的防身线划出来。`, 60),
    safeFitZh(`手头刚够挨过「${subjShort}」开头那阵又有点怕跟风，想清没人看的时候自己图什么才坐得稳。`, 60),
    safeFitZh(`成本和犹豫卡在半山腰上，或许先给「${subjShort}」设个两周微缩试错再谈加注会明朗许多。`, 60),
    safeFitZh(`明确奔着「${subjShort}」去又有中等余地兜着，剩下留心别让隐性繁琐中途把兴致磨光。`, 60),
    safeFitZh(`筹码宽裕但对「${subjShort}」偏偏源于怕错过，不妨静两天看看没外界催促时还急不急。`, 60),
    safeFitZh(`余力充裕也在细算「${subjShort}」两头得失，剩下只在记得替最不顺手那环提前写好退出线。`, 60),
    safeFitZh(`准备和预期围绕「${subjShort}」都算得清晰扎实，接下来只按画好的边界慢慢跑稳第一步。`, 60),
  ];

  const dynamicClosersEn = [
    `Slim slack while rushing "${subjEn}" raises one check: how do daily baselines hold if month one stalls?`,
    `Tight cushion paired with hesitation around "${subjEn}" works cleaner after a cheap tiny test first.`,
    `Clear urge toward "${subjEn}" on bare margin leaves one key step: marking a firm early stop line upfront.`,
    `Modest slack nudged by FOMO around "${subjEn}" invites checking whether solitary interest lasts.`,
    `Mid margins and mixed clarity around "${subjEn}" call for a low-stakes trial before full commitment.`,
    `Clear drive for "${subjEn}" on decent cushion leaves one watch-out: hidden mundane grind down the road.`,
    `Strong slack driven mainly by urgency invites two quiet days checking if "${subjEn}" still pulls alone.`,
    `Steady cushion weighing "${subjEn}" cleanly leaves just setting concrete cutoff metrics upfront.`,
    `Strong clarity and safe fallback around "${subjEn}" stand ready; keep checking real feedback early.`,
  ];

  const q1Options = [
    opt("dyn-q1-low", safeFitZh(isRes ? "资金时间紧，经不起拖" : "日常忙得团团转，没空块", 19), "Thin slack, no margin", safeFitZh(`真因为「${subjShort}」耗光仅剩缓冲，遇上突发事谁来兜底？`, 31), "If unexpected friction lands mid-run, what backup holds?", "low"),
    opt("dyn-q1-mid", "勉强挤得出，但容错较窄", "Tight margin, slim buffer", safeFitZh(`卡在边缘走「${subjShort}」时，隐性耗神往往比预想多一截。`, 31), "Edge budgets rarely absorb silent extra chores calmly.", "mid"),
    opt("dyn-q1-high", "肯定能支撑，余地充足", "Yes, steady slack saved", null, null, "high"),
  ];

  const q2Options = [
    opt("dyn-q2-low", safeFitZh(`怕错过「${subjShort}」才急动`, 19), "Fear missing out if waiting", safeFitZh(`别人晒出「${subjShort}」好看一面时，背后的琐碎他不会写。`, 31), "Highlights hide the boring 80 percent behind that choice.", "low"),
    opt("dyn-q2-mid", "两边优劣卡在一半拿不准", "Split equally on both sides", safeFitZh(`没先拿小代价探「${subjShort}」一下前，心里大概还会一直悬。`, 31), "One small trial settles assumptions faster than endless weighing.", "mid"),
    opt("dyn-q2-high", "想透实情，就是想做这事", "Clear goal and true urge", null, null, "high"),
  ];

  const q3Options = [
    opt("dyn-q3-a", safeFitZh(`白耗大段本业与好筹码`, 19), "Sinking core time or status", safeFitZh(`花在「${subjShort}」的时间若没收口规则，最难回头补课。`, 31), "Without a cutoff date, sunk months hurt your main track.", null),
    opt("dyn-q3-b", "先微缩试一段，不对就停", "Test tiny first, exit if wrong", null, null, null),
    opt("dyn-q3-c", "早画好退路，随时能抽身", "Clean backup set upfront", null, null, null),
  ];

  const candidateDef: LocalizedPackDefinition = {
    family,
    voices: { thought: t(dynamicThoughtZh, dynamicThoughtEn) },
    closers: closerMap(dynamicClosersZh, dynamicClosersEn),
    closerGeneric: fallbackDef.closerGeneric,
    neutralTitle: fallbackDef.neutralTitle,
    branchChoices: [
      { id: "a", label: t(safeFitZh(`试试「${subj}」`, 18), `Try "${subjEn}"`) },
      { id: "b", label: t(safeFitZh(`先缓一缓不急「${subjShort}」`, 18), `Hold off on "${subjEn}"`) },
    ],
    questions: [
      q("bandwidth", q1Zh, q1En, q1Options),
      q("motive", q2Zh, q2En, q2Options),
      q("exit", q3Zh, q3En, q3Options),
    ],
  };

  // 安全自检兜底：任意一句若极端情况未过红线校验则安全退回 fallbackDef 对应字段，绝不溢出报错。
  const allOk =
    !checkPrompt(q1Zh, "zh") &&
    !checkPrompt(q2Zh, "zh") &&
    !checkPrompt(q3Zh, "zh") &&
    !checkThought(dynamicThoughtZh, "zh") &&
    dynamicClosersZh.every((c) => !checkCloser(c, "zh")) &&
    [q1Options, q2Options, q3Options].every((list) =>
      list.every((o) => !checkLabel(o.label.zh, "zh") && (!o.echo || !checkEcho(o.echo.zh, "zh"))),
    );

  return allOk ? candidateDef : fallbackDef;
}

/**
 * 构建逐题特化兜底检查包：
 *  - 若命中 `template` 等已有专用定义（如考公 / 转行 / 坦白 / 起步），优先沿用模板并保留决策具体分支；
 *  - 若命中 6 个典型细分领域（校园进实验室 / 校园学业 / 养宠 / 亲密关系 / Offer 跳槽 / 大额消费），匹配高度特化题库；
 *  - 其它完全新颖自由提问，注入原问题具体动词与主语对象动态合成三问 + 两声音 + 9 格收束。
 */
export function buildTailoredFallbackPack(
  basePack: CheckupPack,
  decision: string,
  fallbackDef: LocalizedPackDefinition,
): CheckupPack {
  // 若已命中专用四模板，保留该模板本身，只按原问题精炼分支标签。
  if (basePack.templateId || basePack.flagshipId) {
    const refinedBranches = deriveDecisionBranchChoices(decision, basePack.locale);
    return {
      ...basePack,
      branchChoices: basePack.branchChoices || refinedBranches,
    };
  }

  const matched = SPECIALIZED_DOMAINS.find((rule) => rule.pattern.test(decision));
  const chosenDef = matched
    ? matched.def
    : buildDynamicTopicDefinition(decision, basePack.family, fallbackDef);

  return materializePack(chosenDef, basePack.locale, {
    source: basePack.source,
    decision,
    flagshipId: basePack.flagshipId,
    templateId: basePack.templateId,
    sessionId: basePack.sessionId,
    repaired: true,
    allowGenericCloser: basePack.allowGenericCloser,
  });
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
  const out: Record<string, LocalizedPackDefinition> = {};
  for (const item of SPECIALIZED_DOMAINS) {
    out[`domain:${item.id}`] = item.def;
  }
  return out;
}
