/**
 * 覆盖判定表（结论页 §4「算过 / 没算过」的唯一数据源）。
 *
 * 覆盖范围：4 大旗舰钻石分叉网共 32 站 × 3 选项 = 96 条标注。
 * 判定口径：
 *  defuses = true  仅当这个做法**直接针对该站那颗 severity=3 的雷**做了准备
 *                  （减少了它发生的概率，或减少了它的后果）
 *  defuses = false 它解决的是别的东西（钱 / 时间 / 面子 / 信息 —— 没碰这颗雷）
 */

export interface CoverageNote {
  defuses: boolean;
  reasonZh: string;
  reasonEn: string;
  payoffZh: string;
  payoffEn: string;
}

export const COVERAGE_NOTES: Readonly<Record<string, CoverageNote>> = {
  /* ── 裸辞 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：把逃离当成恢复的开始
  "resign-s1-o1": {
    defuses: false,
    reasonZh: "算的是钱，没回答歇下来会不会恢复",
    reasonEn: "It budgets money, not whether rest restores you",
    payoffZh: "看清账户能撑多久，缓住刚离职时的账面心慌",
    payoffEn: "Clarifies how long savings can hold off bill panic",
  },
  "resign-s1-o2": {
    defuses: false,
    reasonZh: "马上找下家，绕开了休息这一关",
    reasonEn: "It jumps straight to the next job, skipping the rest question",
    payoffZh: "更快摸清在招行情与身价，接续收入断档窗口",
    payoffEn: "Maps current hiring demand fast to shorten unpaid gaps",
  },
  "resign-s1-o3": {
    defuses: true,
    reasonZh: "真的拿假期去试了休息够不够",
    reasonEn: "It actually tests whether rest is enough",
    payoffZh: "借短假实地检验休息够不够，保住工位不盲冲",
    payoffEn: "Tests whether short rest repairs energy before quitting",
  },

  // 第 1B 站（路线 B · 在职骑驴找马）· 雷：双线熬干精力还怕走漏风声
  "resign-s1b-o1": {
    defuses: true,
    reasonZh: "用还在进账的心态稳住筛机会节奏，不靠透支焦虑死拼",
    reasonEn: "Pacing search on steady pay prevents burnout-driven panic",
    payoffZh: "在职流水稳住谈薪腰杆，筛机会更从容不急签",
    payoffEn: "Active payroll supports selective, unhurried interviewing",
  },
  "resign-s1b-o2": {
    defuses: false,
    reasonZh: "提前退出双线虽少消耗，却立刻裸露断薪风险",
    reasonEn: "Quitting mid-search stops fatigue while exposing zero pay",
    payoffZh: "卸下当前消耗换来全天投递时间，同时停发月薪",
    payoffEn: "Frees full days for job search while stopping monthly pay",
  },
  "resign-s1b-o3": {
    defuses: true,
    reasonZh: "划清离职存款门槛线，熬双线有明确停点不盲目消耗",
    reasonEn: "Setting a cash exit line stops aimless dual-track burnout",
    payoffZh: "定下底线停损点，不让双线消耗无止境拖垮状态",
    payoffEn: "Sets a clear cash guardrail against endless dual-track strain",
  },

  // 第 2 站 · 雷：没了月薪兜底，寂静会咬人
  "resign-s2-o1": {
    defuses: true,
    reasonZh: "收入不断，压力源不出现",
    reasonEn: "Income never stops, so the pressure never appears",
    payoffZh: "工资不断档、社保不中断，心里始终留着底气",
    payoffEn: "Keeps monthly cash flow and benefits uninterrupted",
  },
  "resign-s2-o2": {
    defuses: false,
    reasonZh: "收入直接归零，没有任何对策",
    reasonEn: "Income drops to zero with no countermeasure",
    payoffZh: "拿到整段自由恢复时间，同时现金与空白焦虑并增",
    payoffEn: "Buys full open time to decompress while burning cash",
  },
  "resign-s2-o3": {
    defuses: true,
    reasonZh: "用期限压住钱耗尽后的慌乱",
    reasonEn: "A deadline keeps panic from arriving with an empty account",
    payoffZh: "划清找工作死线与退路节点，不至于越拖越慌",
    payoffEn: "Anchors a time limit before savings wear thin",
  },

  // 第 2B 站 · 雷：双线拉扯先消耗精力与风声
  "resign-s2b-o1": {
    defuses: true,
    reasonZh: "按节奏背调筛选，不靠熬干自己硬冲",
    reasonEn: "Controlled screening keeps burnout from rushing an exit",
    payoffZh: "控住背调与请假频率，减少双线过早暴露风险",
    payoffEn: "Keeps stealth interviews paced without tipping off work",
  },
  "resign-s2b-o2": {
    defuses: true,
    reasonZh: "留住凭证和退路，防走漏风声被动",
    reasonEn: "Keeping records protects leverage if word leaks internally",
    payoffZh: "留齐业绩交付证据与退路筹码，被动时有话可谈",
    payoffEn: "Preserves project proof and leverage if secrecy leaks",
  },
  "resign-s2b-o3": {
    defuses: false,
    reasonZh: "直接离场避开了双线，却放开了新风险",
    reasonEn: "Walking out stops double shifts while trading off steady pay",
    payoffZh: "立刻甩开双线拉扯与保密紧绷，但需自担断薪压力",
    payoffEn: "Drops stealth fatigue at once while pausing regular pay",
  },

  // 第 3 站 · 雷：越往后熬，越难挺直腰谈薪
  "resign-s3-o1": {
    defuses: false,
    reasonZh: "管的是社保，不是怎么答这道题",
    reasonEn: "It handles insurance, not the answer to that question",
    payoffZh: "接住医疗与公积金不断缴，降低空窗期生活意外风险",
    payoffEn: "Protects medical coverage and housing fund continuity",
  },
  "resign-s3-o2": {
    defuses: false,
    reasonZh: "换了 offer，没回答空窗怎么解释",
    reasonEn: "A different offer still leaves the gap unexplained",
    payoffZh: "先靠兼职或过渡单补一口现金，延缓存款见底速度",
    payoffEn: "Adds bridge income to slow down cash depletion",
  },
  "resign-s3-o3": {
    defuses: true,
    reasonZh: "正面回答那道必答题",
    reasonEn: "It answers the question head-on",
    payoffZh: "正面梳理离职原因与复盘证据，谈薪时站得住逻辑",
    payoffEn: "Frames the gap around concrete work, steadying pay talks",
  },

  // 第 3B 站 · 雷：扛着倦意签字，容易急着妥协
  "resign-s3b-o1": {
    defuses: true,
    reasonZh: "拿在职收入当底气，不为疲惫急着让步",
    reasonEn: "Anchoring terms in payroll keeps fatigue from caving on pay",
    payoffZh: "靠仍在发放的薪资顶住倦意，谈不拢仍有不签余地",
    payoffEn: "Payroll cushion lets you walk away from weak offers",
  },
  "resign-s3b-o2": {
    defuses: false,
    reasonZh: "管的是入职前休息，不是条款谈判底线",
    reasonEn: "It schedules pre-start rest, not contract negotiation floor",
    payoffZh: "留出几天喘息衔接下一份工，不过没垫高条款底线",
    payoffEn: "Buys a short breather before onboarding, not stronger pay",
  },
  "resign-s3b-o3": {
    defuses: true,
    reasonZh: "卡严到岗衔接期限，不在急切里失被动",
    reasonEn: "Locking notice timelines prevents messy rushed handovers",
    payoffZh: "卡死到岗与交接时间窗，防止两边催促乱成一团",
    payoffEn: "Protects handover pacing from conflicting start demands",
  },

  // 第 4 站 · 雷：为停慌急签下家，撞上二次踩坑
  "resign-s4-o1": {
    defuses: true,
    reasonZh: "按明确主线踩实当前工位交付，不因慌张再次乱跳",
    reasonEn: "Anchoring to clear career targets prevents frantic job-hopping",
    payoffZh: "借稳定项目记录修补前段空窗观感，重树履历连贯性",
    payoffEn: "Stabilizes track record cleanly instead of logging another quick hop",
  },
  "resign-s4-o2": {
    defuses: false,
    reasonZh: "用还在职稳住资金流，并未消除新坑磨合本身摩擦",
    reasonEn: "Staying employed cushions cash without curing a bad role match",
    payoffZh: "先保住当月进账后再悄悄筛选下家，避免再次断薪慌神",
    payoffEn: "Protects monthly pay while looking calmly for a better seat",
  },
  "resign-s4-o3": {
    defuses: true,
    reasonZh: "留齐试用业绩与交接凭证，防部门生变时被被动清理",
    reasonEn: "Documenting outputs shields leverage during early team shifts",
    payoffZh: "握有扎实交付凭据与绩效记录，应对突发变动更有底",
    payoffEn: "Preserves objective output records if team expectations shift abruptly",
  },

  // 第 4B 站 · 雷：只盯涨薪幅度，没摸清文化消耗
  "resign-s4b-o1": {
    defuses: true,
    reasonZh: "先背调新团队加班节奏与管理作风，提前排查文化消耗",
    reasonEn: "Auditing overtime norms upfront exposes hidden cultural friction",
    payoffZh: "摸清汇报习惯与加班强度底细，避开高薪换高压的暗坑",
    payoffEn: "Filters out burnout teams early rather than discovering after months",
  },
  "resign-s4b-o2": {
    defuses: false,
    reasonZh: "管的是存下备用底气，未直接摸清管理层与加班习惯",
    reasonEn: "Saving builds fallback cash without vetting new team culture directly",
    payoffZh: "增厚应急垫层并把消费锁在原档位，保住以后敢说不的门票",
    payoffEn: "Turns raises into thick cash reserves keeping exit options open",
  },
  "resign-s4b-o3": {
    defuses: true,
    reasonZh: "把精力重心锚回可迁移手艺而非单家头衔，不易被拿捏",
    reasonEn: "Rooting confidence in portable craft protects against manager squeeze",
    payoffZh: "积累能带走的项目成果与行业能力，不因单一环境好恶失控",
    payoffEn: "Compounds transferable skills rather than relying on one boss",
  },

  /* ── 考研 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：用坐满图书馆逃避真问题
  "kaoyan-s1-o1": {
    defuses: false,
    reasonZh: "跟风报名，不管进度真假",
    reasonEn: "Signing up with the crowd says nothing about real progress",
    payoffZh: "跟着大部队节奏少些孤单感，但需自测真实吸收率",
    payoffEn: "Crowd pace reduces loneliness while hiding weak retention",
  },
  "kaoyan-s1-o2": {
    defuses: false,
    reasonZh: "换了赛道，没解决假进度",
    reasonEn: "A different track leaves the fake-progress problem alone",
    payoffZh: "拿实务项目先试市场手感，保留不考也有的退路",
    payoffEn: "Builds real project proof early, keeping direct-hire open",
  },
  "kaoyan-s1-o3": {
    defuses: true,
    reasonZh: "时间被压紧，只剩真的那部分做得了",
    reasonEn: "Squeezed hours leave room only for work that counts",
    payoffZh: "边做边考挤掉虚耗时间，同时拿着工资垫底心态更稳",
    payoffEn: "Tight hours cut fake busywork while active income calms stress",
  },

  // 第 1B 站（路线 B · 直接工作）· 雷：海投碰壁后急着随便签份保底
  "kaoyan-s1b-o1": {
    defuses: false,
    reasonZh: "先入实务岗积累项目，仍未提前核清行业对文凭硬门槛",
    reasonEn: "Landing a role early does not check hidden promotion barriers",
    payoffZh: "提早攒下一线履历与薪水，替后续选择留出底气",
    payoffEn: "Starts income and hands-on resume building right away",
  },
  "kaoyan-s1b-o2": {
    defuses: true,
    reasonZh: "按真实招聘条件查清含金量与门槛，不盲急随便乱签",
    reasonEn: "Auditing real postings stops panic-signing dead-end offers",
    payoffZh: "拿招聘表摸清学历是不是真卡口，少走几年弯路",
    payoffEn: "Checks real hiring filters before sinking extra prep years",
  },
  "kaoyan-s1b-o3": {
    defuses: true,
    reasonZh: "先落一纸秋招保底再进退从容，不被初期拒信吓慌",
    reasonEn: "Securing one fallback removes rejection panic when deciding",
    payoffZh: "手里攥着保底录用通知再谋划，不怕春招失控踏空",
    payoffEn: "Holds a signed fallback offer before weighing next moves",
  },

  // 第 2 站 · 雷：靠熬夜换安慰，丢掉双线节奏（修复 H8）
  "kaoyan-s2-o1": {
    defuses: true,
    reasonZh: "保留求职简历投递节奏，不再单靠熬夜硬顶",
    reasonEn: "Keeping job applications moving avoids relying on late-night prep alone",
    payoffZh: "双线同步投简历留住保底渠道，免得单押考场失手",
    payoffEn: "Keeps job pipelines warm in case the exam underperforms",
  },
  "kaoyan-s2-o2": {
    defuses: false,
    reasonZh: "问的是方向，不是作息和双线",
    reasonEn: "It asks about direction, not sleep or timeline pace",
    payoffZh: "把紧绷情绪暂且理顺点，不过书桌和求职都还没减负",
    payoffEn: "Eases mental noise briefly while leaving double load intact",
  },
  "kaoyan-s2-o3": {
    defuses: false,
    reasonZh: "自问的是方向，没动作息和节奏",
    reasonEn: "The self-questions are about direction, not pace",
    payoffZh: "想清自己真正要什么，省得考到半路又心里打鼓",
    payoffEn: "Clarifies personal motive, though schedule pressure remains",
  },

  // 第 2B 站 · 雷：进了商业节奏后，难再捡回书本
  "kaoyan-s2b-o1": {
    defuses: false,
    reasonZh: "顺着职场跑，并未维持考研复习节奏",
    reasonEn: "Focusing solely on work drops textbook prep",
    payoffZh: "贴紧业务节奏积累能带走的能力，职场站稳更有抓手",
    payoffEn: "Converts daily delivery into portable workplace experience",
  },
  "kaoyan-s2b-o2": {
    defuses: true,
    reasonZh: "转为在职路径，绕开了脱产重捡书本的难点",
    reasonEn: "Targeting part-time tracks bridges work without quitting",
    payoffZh: "不断薪也不丢学历升级机会，只把精力挤压在业余",
    payoffEn: "Keeps paycheck flowing while upgrading credentials on nights",
  },
  "kaoyan-s2b-o3": {
    defuses: true,
    reasonZh: "按行业真门槛决定学不学，消掉无效焦虑",
    reasonEn: "Checking department promotion rules settles study doubts cleanly",
    payoffZh: "按行业真实晋升卡点决定考不考，消掉无端内耗",
    payoffEn: "Matches study choice to promotion rules, cutting blind worry",
  },

  // 第 3 站 · 雷：落榜撞上调剂冷门与春招收尾
  "kaoyan-s3-o1": {
    defuses: true,
    reasonZh: "趁调剂窗口挑专业认可度尚可的学校，免掉再耗一年的空转风险",
    reasonEn: "Accepting a workable transfer seat avoids dragging out another costly retake year",
    payoffZh: "守住今年上岸机会不落空，省下重考一年的时间开销",
    payoffEn: "Locks in graduate entry now, avoiding another prep year",
  },
  "kaoyan-s3-o2": {
    defuses: true,
    reasonZh: "三月立刻把战线切回春招投递，正面对冲考研失利后错过校招的风险",
    reasonEn: "Pivoting directly into late spring hiring counters missed fall campus windows",
    payoffZh: "抢回春招末班车面邀机会，免得毕业时全线无着落",
    payoffEn: "Catches remaining spring hiring before graduation closes",
  },
  "kaoyan-s3-o3": {
    defuses: false,
    reasonZh: "先挣工资缓住经济断流，不过下班后再准备二战的时间精力门槛依然严峻",
    reasonEn: "Earning regular pay eases cash stress, while studying nights for a retake stays draining",
    payoffZh: "先有月薪稳住开支断流压力，保留二战翻盘的念想",
    payoffEn: "Stabilizes bills via a job while keeping retake energy thin",
  },

  // 第 3B 站 · 雷：把重返校园当成职场累了的避风港
  "kaoyan-s3b-o1": {
    defuses: true,
    reasonZh: "核准非它不可才去考，不为逃避疲劳读书",
    reasonEn: "Studying only when truly needed avoids escaping fatigue",
    payoffZh: "确信目标岗位真要这块敲门砖才出发，不白交时间成本",
    payoffEn: "Avoids paying campus tuition just to escape routine fatigue",
  },
  "kaoyan-s3b-o2": {
    defuses: false,
    reasonZh: "直接留下工作，绕过了重返校园动机自检",
    reasonEn: "Staying at work bypasses checking campus motives",
    payoffZh: "继续吃透手头项目换绩效涨幅，避免中断职业连续性",
    payoffEn: "Compounds current tenure and raises instead of resetting",
  },
  "kaoyan-s3b-o3": {
    defuses: true,
    reasonZh: "工作内补足能力，无需脱产买避风港",
    reasonEn: "Learning inside work fulfills curiosity without quitting",
    payoffZh: "在职补齐短板同样提身价，不用脱产押上几年光阴",
    payoffEn: "Upgrades marketable skills on payroll without full-time tuition",
  },

  // 第 4 站 · 雷：调剂落差与经济依赖同时磨心气
  "kaoyan-s4-o1": {
    defuses: true,
    reasonZh: "直接按未来落脚城市产业对标课程，把落差换成实习筹码",
    reasonEn: "Orienting study toward target city jobs turns pedigree grief into leverage",
    payoffZh: "减少校名比较内耗，攒出贴合目标落脚地的精准实习记录",
    payoffEn: "Redirects focus toward regional employers matching your destination",
  },
  "kaoyan-s4-o2": {
    defuses: true,
    reasonZh: "借导师团队真课题攒实操成果，对冲文凭或调剂标签落差",
    reasonEn: "Building real lab outputs offsets school-label disappointment directly",
    payoffZh: "拿到真能写进简历的项目经验与交付成果，底气不靠校牌硬撑",
    payoffEn: "Earns tangible project proof that strengthens future interviews",
  },
  "kaoyan-s4-o3": {
    defuses: false,
    reasonZh: "稳住心态不再动摇很重要，仍未直接解决经济依赖与就业对接",
    reasonEn: "Steadying focus helps nerves without solving income or job alignment",
    payoffZh: "减少三心二意内耗，把现阶段课程证书踏实修完减少退步风险",
    payoffEn: "Protects study stamina by putting endless regret questions aside",
  },

  // 第 4B 站 · 雷：早干三年却只攒年头没攒门槛
  "kaoyan-s4b-o1": {
    defuses: true,
    reasonZh: "拿清晰可量化的线上项目战绩补强履历，正面突破纯年资困境",
    reasonEn: "Leading with quantified deliverables proves seniority beyond tenure",
    payoffZh: "把三年职场时光折算成带得走的硬项目战果，提升谈薪话语权",
    payoffEn: "Turns years worked into verifiable impact that clears screening bars",
  },
  "kaoyan-s4b-o2": {
    defuses: true,
    reasonZh: "按目标岗位真学历底线决定是否深造，不盲目囤文凭或停滞",
    reasonEn: "Auditing real target-role requirements prevents wasted credentials",
    payoffZh: "看清本科学历够得着哪些赛道后再投时间，省掉盲考几年学费",
    payoffEn: "Avoids unnecessary degree costs when hands-on tenure clears the bar",
  },
  "kaoyan-s4b-o3": {
    defuses: false,
    reasonZh: "用市场投递探清身价能校准方向，但尚未直接补出稀缺门槛",
    reasonEn: "Benchmarking live offers prices your seat without upgrading skills",
    payoffZh: "拿到外部真实薪资反馈，消除闭门对比硕士同学时的模糊虚慌",
    payoffEn: "Reveals real market pricing instead of guessing degree gaps mentally",
  },

  /* ── 留一线 / 回老家 ────────────────────────────────── */

  // 第 1 站 · 雷：现金还没捂热，先被房租路费抽空
  "city-s1-o1": {
    defuses: false,
    reasonZh: "留在一线本身就在烧现金流",
    reasonEn: "Staying in the big city is what burns the cash",
    payoffZh: "留在密度最高的城市网里找机会，上限视野更开阔",
    payoffEn: "Stays inside top job density and diverse industry networks",
  },
  "city-s1-o2": {
    defuses: true,
    reasonZh: "记了结余，才看得见被吃掉多少",
    reasonEn: "Tracking the surplus makes the drain visible",
    payoffZh: "盯紧每月真实结余，早点算出大城市能留多少余量",
    payoffEn: "Shows net savings clearly instead of chasing nominal salary",
  },
  "city-s1-o3": {
    defuses: true,
    reasonZh: "先查清回家能拿多少补贴",
    reasonEn: "It checks the subsidies before deciding",
    payoffZh: "算清返乡安家和人才补贴账，对比落差不再拍脑袋",
    payoffEn: "Surfaces local housing and talent subsidies before relocating",
  },

  // 第 1B 站（路线 B · 回老家发展）· 雷：图省心回了家才发现无门路可走
  "city-s1b-o1": {
    defuses: false,
    reasonZh: "改赴高密度城能攒样本，但尚未先试测家乡真实适配",
    reasonEn: "Switching back to big hubs skips testing hometown openings",
    payoffZh: "借助一线多岗位样本先挑路子，避免回家初期没门路",
    payoffEn: "Uses metro job variety early to avoid thin hometown options",
  },
  "city-s1b-o2": {
    defuses: true,
    reasonZh: "先借两周试住实测本地岗、开销与人情门路，不盲退",
    reasonEn: "Two-week live testing exposes real local fit before committing",
    payoffZh: "花少许成本做短期生活试测，摸清本地机会和开销再定",
    payoffEn: "Real short trial exposes actual local jobs and living pace",
  },
  "city-s1b-o3": {
    defuses: false,
    reasonZh: "靠父母关系兜底安顿，并未解决无独立退路卡位",
    reasonEn: "Relying on family ties leaves independent mobility thin",
    payoffZh: "迅速接入家人熟人托底安顿，减缓落脚初期的孤立感",
    payoffEn: "Taps family backing for smooth setup, though exits narrow",
  },

  // 第 2 站 · 雷：两年晃过去，哪一边都没扎下根（修复 H8）
  "city-s2-o1": {
    defuses: true,
    reasonZh: "挑产业有承接的新一线落脚，不再两头悬空",
    reasonEn: "Anchoring in a strong Tier-2 stops endless drifting between ends",
    payoffZh: "落地有对应产业链的省会或强二线，兼顾收入与居住",
    payoffEn: "Reaches solid regional industries with calmer housing costs",
  },
  "city-s2-o2": {
    defuses: false,
    reasonZh: "吃苦是态度，不是坚持扎根的机制",
    reasonEn: "Enduring is an attitude, not a rooting mechanism",
    payoffZh: "多扛一段熬出工龄与人脉，但仍需防身体与攒钱同步瘪",
    payoffEn: "Buys more time in the metro while cash buffer stays exposed",
  },
  "city-s2-o3": {
    defuses: false,
    reasonZh: "换赛道回家，仍要面对当地适应性",
    reasonEn: "A hometown shift still faces local fit tests",
    payoffZh: "回到熟悉生活圈省下大笔房租，先替钱包止住出血",
    payoffEn: "Lowers rent fast inside familiar support, trading industry depth",
  },

  // 第 2B 站 · 雷：脱离大市后，同城转身几乎无路
  "city-s2b-o1": {
    defuses: true,
    reasonZh: "挑竞争性工业产业链立足，不靠单一单位兜底",
    reasonEn: "Industrial supply chains preserve merit-based switches",
    payoffZh: "挂靠成规模的本地制造或产业链，不怕单个老板变动",
    payoffEn: "Anchors career in broader local industry rather than one boss",
  },
  "city-s2b-o2": {
    defuses: true,
    reasonZh: "借一线认知在本地填空白自营，不卡死在单个岗位",
    reasonEn: "Bringing hub know-how avoids single-employer lock-in",
    payoffZh: "用一线带回的信息差做出海或本地细分，掌握主动权",
    payoffEn: "Monetizes metro know-how locally without single-post lock-in",
  },
  "city-s2b-o3": {
    defuses: false,
    reasonZh: "图稳进单一盘子，反而最怕后面无法同城转身",
    reasonEn: "One rigid local post cuts future sideways exits",
    payoffZh: "换取作息平稳和圈内安稳感，同时收窄同城跳槽余地",
    payoffEn: "Gains steady local routine while trading off lateral moves",
  },

  // 第 3 站 · 雷：固定账单落下，退路成本猛涨
  "city-s3-o1": {
    defuses: false,
    reasonZh: "买房把月供钉得更死",
    reasonEn: "Buying nails the monthly payment down harder",
    payoffZh: "拿到本地安家归属与学区资格，同时拉满刚性月供成本",
    payoffEn: "Locks in household roots while tightening monthly flexibility",
  },
  "city-s3-o2": {
    defuses: true,
    reasonZh: "不背月供，选择就不会被钉住",
    reasonEn: "No mortgage means the choice stays movable",
    payoffZh: "握着现金保持随时迁徙的机动性，进退一线都不被套牢",
    payoffEn: "Preserves high cash liquidity and low relocation friction",
  },
  "city-s3-o3": {
    defuses: false,
    reasonZh: "问的是社保，不是月供",
    reasonEn: "It asks about insurance, not the mortgage",
    payoffZh: "看清异地医保与公积金接续政策，少些跨省折腾阻力",
    payoffEn: "Maps cross-city benefits clearly, though cash rules remain",
  },

  // 第 3B 站 · 雷：没人脉时留在县域，大事小事都费劲
  "city-s3b-o1": {
    defuses: true,
    reasonZh: "挪去明面规则较清的省会，医疗上学不必处处求人",
    reasonEn: "Provincial hubs provide rules-based public services",
    payoffZh: "往明规则更稳的省会挪一步，办事就医少靠人情求人",
    payoffEn: "Moves toward transparent civic rules with less favor-seeking",
  },
  "city-s3b-o2": {
    defuses: false,
    reasonZh: "图舒适留在县域，办事依旧绕不开熟人关系网",
    reasonEn: "Quiet town comfort leaves favor-dependent hurdles untouched",
    payoffZh: "享受到低生活节奏和熟面孔照应，同时接纳小城人情法则",
    payoffEn: "Keeps relaxed town pace while navigating close-knit ties",
  },
  "city-s3b-o3": {
    defuses: true,
    reasonZh: "保留阶段切换自由，不在没有关系时把自己钉死",
    reasonEn: "Treating the move as a stage keeps exit ability intact",
    payoffZh: "只做阶段性过渡不买死产，留出随时回大市或改道的门",
    payoffEn: "Treats small-town stay as reversible, keeping escape routes",
  },

  // 第 4 站 · 雷：产业变薄遇上全家峰值开销
  "city-s4-o1": {
    defuses: true,
    reasonZh: "按老人就医与伴侣职业联动核盘，正面应对家庭结构重压",
    reasonEn: "Re-aligning city choices around elders & partners solves core stress",
    payoffZh: "兼顾长辈看病距离与另一半工作连续性，少走单边踩空弯路",
    payoffEn: "Coordinates elder care access with dual-income resilience cleanly",
  },
  "city-s4-o2": {
    defuses: true,
    reasonZh: "靠都市圈卫星城降固定支出同时留住产业圈层，摊薄两头压力",
    reasonEn: "Metro satellite belts cut rent while keeping core industry ties",
    payoffZh: "用通勤空间置换高昂城区房价，同时接得住核心城市工作机会",
    payoffEn: "Cuts fixed housing load while staying plugged into core job hubs",
  },
  "city-s4-o3": {
    defuses: false,
    reasonZh: "增厚应急金能缓冲击，未能解决所在城产业本身变薄的趋势",
    reasonEn: "Extra savings buffer bills without fixing a shrinking local market",
    payoffZh: "加厚家庭抗波动流动资金，争取到突发降薪时换城市的缓气时间",
    payoffEn: "Adds months of liquidity margin against sudden local layoffs",
  },

  // 第 4B 站 · 雷：人已回乡安顿，心还在和旧城较劲
  "city-s4b-o1": {
    defuses: true,
    reasonZh: "从逃离较劲转向本地重建心态，真正终结两头踏空的精神内耗",
    reasonEn: "Shifting to an active-build mindset ends split-identity regret",
    payoffZh: "把注意力落回手头能做的长期项目，不再每日耗在对比过去",
    payoffEn: "Channels focus into local growth instead of nostalgic self-doubt",
  },
  "city-s4b-o2": {
    defuses: true,
    reasonZh: "拿外城打法对接本地空白市场并赚取实在收益，建立主场锚点",
    reasonEn: "Applying outside craft to local gaps builds real ownership at home",
    payoffZh: "盘活以往积累并做出差异化本地小生意，用真产出安住心气",
    payoffEn: "Turns past big-city experience into profitable local advantage",
  },
  "city-s4b-o3": {
    defuses: false,
    reasonZh: "改善睡眠和陪伴提升了幸福感，仍未直接化解心理上的对比不甘",
    reasonEn: "Better sleep improves daily comfort without ending career FOMO",
    payoffZh: "拿回通勤挤掉的大段作息时间，先修补多年奔波积下的心力亏损",
    payoffEn: "Repairs chronic fatigue with calm evenings and family dinners",
  },

  /* ── 买房 / 继续租 ──────────────────────────────────── */

  // 第 1 站 · 雷：首付落袋那一刻，救急钱归零
  "house-s1-o1": {
    defuses: false,
    reasonZh: "管的是月供，不是首付后的应急金",
    reasonEn: "It sizes the payment, not the emergency fund",
    payoffZh: "买下可安顿居所与稳定居住预期，手头应急垫层变薄",
    payoffEn: "Secures stable shelter while leaving emergency reserves thin",
  },
  "house-s1-o2": {
    defuses: false,
    reasonZh: "借来的首付让应急金更薄",
    reasonEn: "Borrowed down payment leaves the buffer thinner",
    payoffZh: "提前凑足首付锁下当前房源，需额外偿还亲友账单",
    payoffEn: "Closes down payment sooner while stacking informal debt",
  },
  "house-s1-o3": {
    defuses: true,
    reasonZh: "不掏首付，应急金还在",
    reasonEn: "No down payment, so the buffer survives",
    payoffZh: "按兵不动保住全部应急活水，抗裁员与突发事件能力强",
    payoffEn: "Keeps cash buffer intact against layoffs or sudden bills",
  },

  // 第 1B 站（路线 B · 先租房留现金）· 雷：钱虽在手却未设租约与上车阈值
  "house-s1b-o1": {
    defuses: true,
    reasonZh: "明确留足十二个月必要开支才考虑买，有清晰上车门槛",
    reasonEn: "Requiring 12 months of living reserves sets clear buy-in rules",
    payoffZh: "先垫满一年兜底备用金再挑房，哪怕跌价断收也不慌",
    payoffEn: "Locks twelve-month survival reserves before taking any loan",
  },
  "house-s1b-o2": {
    defuses: false,
    reasonZh: "被催促打破规则直接填光家底，失去现金安全线",
    reasonEn: "Giving in to pressure breaks liquidity protection completely",
    payoffZh: "迎合家人期待早日定下婚房，代价是把现金余地归零",
    payoffEn: "Meets family expectations fast at the price of zero liquidity",
  },
  "house-s1b-o3": {
    defuses: true,
    reasonZh: "守住现金流动性优先原则，不被短期情绪带偏节奏",
    reasonEn: "Anchoring around household liquidity keeps options disciplined",
    payoffZh: "保持家庭账面净现金呼吸感，不被催买情绪带进高杠杆",
    payoffEn: "Maintains clean household liquidity against rush buying",
  },

  // 第 2 站 · 雷：收入一晃动，月供立刻掐住呼吸
  "house-s2-o1": {
    defuses: false,
    reasonZh: "双份支出，收入波动更要命",
    reasonEn: "Paying both makes a dip in income worse",
    payoffZh: "暂缓立刻割肉或断供的压力，同时背上两份生活成本",
    payoffEn: "Delays tough choices at the cost of double living bills",
  },
  "house-s2-o2": {
    defuses: true,
    reasonZh: "保持流动，不被月供绑住",
    reasonEn: "Staying mobile keeps the payment from binding you",
    payoffZh: "继续轻装上阵随时可换城求高薪，月度现金流宽松",
    payoffEn: "Keeps geographic mobility for higher pay and lighter bills",
  },
  "house-s2-o3": {
    defuses: true,
    reasonZh: "不背月供，波动传导不过来",
    reasonEn: "No mortgage, so an income dip does not transmit",
    payoffZh: "遇到降薪只需降级租房立刻止血，不会被银行月供逼死",
    payoffEn: "Lets rent flex down fast during pay cuts without debt shock",
  },

  // 第 2B 站 · 雷：租住总像客人，随时被房东一通电话清零
  "house-s2b-o1": {
    defuses: true,
    reasonZh: "主动谈长租约并避开短租房源，收房搬家概率大降",
    reasonEn: "Locking steady long leases slashes surprise notice risks",
    payoffZh: "签下多年长租锁定租金与不乱收房条款，住得更踏实",
    payoffEn: "Stabilizes address and rent level through longer lease terms",
  },
  "house-s2b-o2": {
    defuses: false,
    reasonZh: "换来通勤便利，并未降低房东突然收房冲击",
    reasonEn: "Better commutes still leave lease termination open",
    payoffZh: "换来每天贴近公司的通勤休息时间，搬家预备仍需保留",
    payoffEn: "Wins daily commute sleep time while keeping moving plans ready",
  },
  "house-s2b-o3": {
    defuses: false,
    reasonZh: "守住租金支出弹性，未固定长期租住稳定性",
    reasonEn: "Flexible downsizing protects cash rather than lease stability",
    payoffZh: "把每月固定居住开销压在低位，留出更多资金蓄水",
    payoffEn: "Compresses fixed rent bills to grow liquid savings faster",
  },

  // 第 3 站 · 雷：房子变不成现钱，急用只能折价
  "house-s3-o1": {
    defuses: false,
    reasonZh: "买房就把流动性锁死了",
    reasonEn: "Buying locks the liquidity away",
    payoffZh: "拿到产权归属和子女落户便利，置换成了极低流动性",
    payoffEn: "Gains ownership and local access by locking liquid assets",
  },
  "house-s3-o2": {
    defuses: true,
    reasonZh: "仍在租住，随时能走，不必折价卖房",
    reasonEn: "Still renting means you can leave instead of selling at a discount",
    payoffZh: "急需用钱时不至于被折价急抛，随时能切回轻资产应对",
    payoffEn: "Preserves instant cash options without fire-sale house losses",
  },
  "house-s3-o3": {
    defuses: false,
    reasonZh: "安排的是租住体验，不是应急变现",
    reasonEn: "It arranges the rental, not a way to raise cash",
    payoffZh: "租住里活出接近自住的舒坦体验，同时守住可调头资金",
    payoffEn: "Enjoys comfortable living space without trapping capital",
  },

  // 第 3B 站 · 雷：还按收入最风光那年去算三十年账单
  "house-s3b-o1": {
    defuses: true,
    reasonZh: "直接用降薪与暂失业口径做压测，剔除风光年份幻觉",
    reasonEn: "Stress-testing income drops cuts peak-year optimism cleanly",
    payoffZh: "用最坏降薪口径测穿承受线，签合同前先排除断供雷",
    payoffEn: "Verifies worst-case pay tolerance before signing any mortgage",
  },
  "house-s3b-o2": {
    defuses: true,
    reasonZh: "拿租售比与收入比重核房子合理价，防止高杠杆接盘",
    reasonEn: "Checking rent and income ratios prevents over-leveraged buys",
    payoffZh: "拿租售比衡量背债的真代价，挡住情绪溢价和高位接盘",
    payoffEn: "Filters overpriced listings using grounded rent-income yardsticks",
  },
  "house-s3b-o3": {
    defuses: false,
    reasonZh: "明确不赌增值是对的，仍缺收入下跌时的偿债压测",
    reasonEn: "Dropping resale bets helps mindset without testing income dips",
    payoffZh: "摆脱跟风赌涨跌的焦虑，把重心放回真实居住需求上",
    payoffEn: "Drops resale speculation anxiety while living demands still need buffer",
  },

  // 第 4 站 · 雷：隔音通勤伤神，想卖又缺接盘
  "house-s4-o1": {
    defuses: true,
    reasonZh: "低比例首付与严控月供比例留出换居余地，不被死资产锁死通勤",
    reasonEn: "Keeping half cash and low notes preserves freedom to move near work",
    payoffZh: "保留一半流动性，遇远通勤或换工作时还有外租周转的从容",
    payoffEn: "Leaves enough cash and low leverage to rent near distant jobs",
  },
  "house-s4-o2": {
    defuses: true,
    reasonZh: "入住前夜查隔音与电梯物业记录，直接拦掉日后脱手难的硬伤盘",
    reasonEn: "Auditing sound insulation & HOA upkeep blocks illiquid unit flaws",
    payoffZh: "过滤掉隔音差与物业扯皮小区，守住自住舒适感与二手流通底线",
    payoffEn: "Filters out poorly built towers that scare away future buyers",
  },
  "house-s4-o3": {
    defuses: false,
    reasonZh: "量力心境减少焦虑，但未直接解决已有住房的通勤与物业硬件卡点",
    reasonEn: "Keeping perspective calms worry without fixing commute or wall noise",
    payoffZh: "不被固定面子套牢，按现实承受度随时动态调配住处与日常开销",
    payoffEn: "Keeps emotional distance so budget stays flexible despite quirks",
  },

  // 第 4B 站 · 雷：利息难抵房租，落户入学仍受限
  "house-s4b-o1": {
    defuses: true,
    reasonZh: "严格卡进经济兜得住的小宅解决上学落户，既破僵局又不透支现金流",
    reasonEn: "Buying an affordable shelter clears school gates without debt overload",
    payoffZh: "在不压垮日常周转的边界内补上户籍学位保障，兼顾安稳与呼吸感",
    payoffEn: "Unlocks school and residency eligibility inside safe monthly limits",
  },
  "house-s4b-o2": {
    defuses: true,
    reasonZh: "把租与买放回人生与家庭条件变化里动态重算，不在错位时点硬签约",
    reasonEn: "Re-pricing buy vs rent by family stage prevents rushed locked contracts",
    payoffZh: "依最新工作地与家庭阶段按需重看，避免拿早年恐惧定终身长约",
    payoffEn: "Keeps housing tied to current family reality instead of stale scripts",
  },
  "house-s4b-o3": {
    defuses: false,
    reasonZh: "守住只看自家账本的原则，具体到落户学区刚需还需单独算清方案",
    reasonEn: "Staying ledger-minded protects cash without solving local school access",
    payoffZh: "隔开网上的非黑即白嗓音，围绕真实家庭现金流定步调更省心",
    payoffEn: "Tunes out extreme slogans and aligns decisions to real paychecks",
  },
};

/** 取一条标注；没有就是 undefined（= 未评估，不计入计数）。 */
export function coverageNoteOf(optionId: string): CoverageNote | undefined {
  return COVERAGE_NOTES[optionId];
}
