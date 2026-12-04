/**
 * 覆盖判定表（结论页 §4「算过 / 没算过」的唯一数据源）。
 *
 * 覆盖范围：4 大旗舰钻石分叉网共 24 站 × 3 选项 = 72 条标注。
 * 判定口径：
 *  defuses = true  仅当这个做法**直接针对该站那颗 severity=3 的雷**做了准备
 *                  （减少了它发生的概率，或减少了它的后果）
 *  defuses = false 它解决的是别的东西（钱 / 时间 / 面子 / 信息 —— 没碰这颗雷）
 */

export interface CoverageNote {
  defuses: boolean;
  reasonZh: string;
  reasonEn: string;
}

export const COVERAGE_NOTES: Readonly<Record<string, CoverageNote>> = {
  /* ── 裸辞 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：把逃离当成恢复的开始
  "resign-s1-o1": {
    defuses: false,
    reasonZh: "算的是钱，没回答歇下来会不会恢复",
    reasonEn: "It budgets money, not whether rest restores you",
  },
  "resign-s1-o2": {
    defuses: false,
    reasonZh: "马上找下家，绕开了休息这一关",
    reasonEn: "It jumps straight to the next job, skipping the rest question",
  },
  "resign-s1-o3": {
    defuses: true,
    reasonZh: "真的拿假期去试了休息够不够",
    reasonEn: "It actually tests whether rest is enough",
  },

  // 第 1B 站（路线 B · 在职骑驴找马）· 雷：双线熬干精力还怕走漏风声
  "resign-s1b-o1": {
    defuses: true,
    reasonZh: "用还在进账的心态稳住筛机会节奏，不靠透支焦虑死拼",
    reasonEn: "Pacing search on steady pay prevents burnout-driven panic",
  },
  "resign-s1b-o2": {
    defuses: false,
    reasonZh: "提前退出双线虽少消耗，却立刻裸露断薪风险",
    reasonEn: "Quitting mid-search stops fatigue while exposing zero pay",
  },
  "resign-s1b-o3": {
    defuses: true,
    reasonZh: "划清离职存款门槛线，熬双线有明确停点不盲目消耗",
    reasonEn: "Setting a cash exit line stops aimless dual-track burnout",
  },

  // 第 2 站 · 雷：没了月薪兜底，寂静会咬人
  "resign-s2-o1": {
    defuses: true,
    reasonZh: "收入不断，压力源不出现",
    reasonEn: "Income never stops, so the pressure never appears",
  },
  "resign-s2-o2": {
    defuses: false,
    reasonZh: "收入直接归零，没有任何对策",
    reasonEn: "Income drops to zero with no countermeasure",
  },
  "resign-s2-o3": {
    defuses: true,
    reasonZh: "用期限压住钱耗尽后的慌乱",
    reasonEn: "A deadline keeps panic from arriving with an empty account",
  },

  // 第 2B 站 · 雷：双线拉扯先消耗精力与风声
  "resign-s2b-o1": {
    defuses: true,
    reasonZh: "按节奏背调筛选，不靠熬干自己硬冲",
    reasonEn: "Controlled screening keeps burnout from rushing an exit",
  },
  "resign-s2b-o2": {
    defuses: true,
    reasonZh: "留住凭证和退路，防走漏风声被动",
    reasonEn: "Keeping records protects leverage if word leaks internally",
  },
  "resign-s2b-o3": {
    defuses: false,
    reasonZh: "直接离场避开了双线，却放开了新风险",
    reasonEn: "Walking out stops double shifts while trading off steady pay",
  },

  // 第 3 站 · 雷：越往后熬，越难挺直腰谈薪
  "resign-s3-o1": {
    defuses: false,
    reasonZh: "管的是社保，不是怎么答这道题",
    reasonEn: "It handles insurance, not the answer to that question",
  },
  "resign-s3-o2": {
    defuses: false,
    reasonZh: "换了 offer，没回答空窗怎么解释",
    reasonEn: "A different offer still leaves the gap unexplained",
  },
  "resign-s3-o3": {
    defuses: true,
    reasonZh: "正面回答那道必答题",
    reasonEn: "It answers the question head-on",
  },

  // 第 3B 站 · 雷：扛着倦意签字，容易急着妥协
  "resign-s3b-o1": {
    defuses: true,
    reasonZh: "拿在职收入当底气，不为疲惫急着让步",
    reasonEn: "Anchoring terms in payroll keeps fatigue from caving on pay",
  },
  "resign-s3b-o2": {
    defuses: false,
    reasonZh: "管的是入职前休息，不是条款谈判底线",
    reasonEn: "It schedules pre-start rest, not contract negotiation floor",
  },
  "resign-s3b-o3": {
    defuses: true,
    reasonZh: "卡严到岗衔接期限，不在急切里失被动",
    reasonEn: "Locking notice timelines prevents messy rushed handovers",
  },

  /* ── 考研 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：用坐满图书馆逃避真问题
  "kaoyan-s1-o1": {
    defuses: false,
    reasonZh: "跟风报名，不管进度真假",
    reasonEn: "Signing up with the crowd says nothing about real progress",
  },
  "kaoyan-s1-o2": {
    defuses: false,
    reasonZh: "换了赛道，没解决假进度",
    reasonEn: "A different track leaves the fake-progress problem alone",
  },
  "kaoyan-s1-o3": {
    defuses: true,
    reasonZh: "时间被压紧，只剩真的那部分做得了",
    reasonEn: "Squeezed hours leave room only for work that counts",
  },

  // 第 1B 站（路线 B · 直接工作）· 雷：海投碰壁后急着随便签份保底
  "kaoyan-s1b-o1": {
    defuses: false,
    reasonZh: "先入实务岗积累项目，仍未提前核清行业对文凭硬门槛",
    reasonEn: "Landing a role early does not check hidden promotion barriers",
  },
  "kaoyan-s1b-o2": {
    defuses: true,
    reasonZh: "按真实招聘条件查清含金量与门槛，不盲急随便乱签",
    reasonEn: "Auditing real postings stops panic-signing dead-end offers",
  },
  "kaoyan-s1b-o3": {
    defuses: true,
    reasonZh: "先落一纸秋招保底再进退从容，不被初期拒信吓慌",
    reasonEn: "Securing one fallback removes rejection panic when deciding",
  },

  // 第 2 站 · 雷：靠熬夜换安慰，丢掉双线节奏（修复 H8）
  "kaoyan-s2-o1": {
    defuses: true,
    reasonZh: "保留求职简历投递节奏，不再单靠熬夜硬顶",
    reasonEn: "Keeping job applications moving avoids relying on late-night prep alone",
  },
  "kaoyan-s2-o2": {
    defuses: false,
    reasonZh: "问的是方向，不是作息和双线",
    reasonEn: "It asks about direction, not sleep or timeline pace",
  },
  "kaoyan-s2-o3": {
    defuses: false,
    reasonZh: "自问的是方向，没动作息和节奏",
    reasonEn: "The self-questions are about direction, not pace",
  },

  // 第 2B 站 · 雷：进了商业节奏后，难再捡回书本
  "kaoyan-s2b-o1": {
    defuses: false,
    reasonZh: "顺着职场跑，并未维持考研复习节奏",
    reasonEn: "Focusing solely on work drops textbook prep",
  },
  "kaoyan-s2b-o2": {
    defuses: true,
    reasonZh: "转为在职路径，绕开了脱产重捡书本的难点",
    reasonEn: "Targeting part-time tracks bridges work without quitting",
  },
  "kaoyan-s2b-o3": {
    defuses: true,
    reasonZh: "按行业真门槛决定学不学，消掉无效焦虑",
    reasonEn: "Checking department promotion rules settles study doubts cleanly",
  },

  // 第 3 站 · 雷：落榜撞上调剂冷门与春招收尾
  "kaoyan-s3-o1": {
    defuses: true,
    reasonZh: "趁调剂窗口挑专业认可度尚可的学校，免掉再耗一年的空转风险",
    reasonEn: "Accepting a workable transfer seat avoids dragging out another costly retake year",
  },
  "kaoyan-s3-o2": {
    defuses: true,
    reasonZh: "三月立刻把战线切回春招投递，正面对冲考研失利后错过校招的风险",
    reasonEn: "Pivoting directly into late spring hiring counters missed fall campus windows",
  },
  "kaoyan-s3-o3": {
    defuses: false,
    reasonZh: "先挣工资缓住经济断流，不过下班后再准备二战的时间精力门槛依然严峻",
    reasonEn: "Earning regular pay eases cash stress, while studying nights for a retake stays draining",
  },

  // 第 3B 站 · 雷：把重返校园当成职场累了的避风港
  "kaoyan-s3b-o1": {
    defuses: true,
    reasonZh: "核准非它不可才去考，不为逃避疲劳读书",
    reasonEn: "Studying only when truly needed avoids escaping fatigue",
  },
  "kaoyan-s3b-o2": {
    defuses: false,
    reasonZh: "直接留下工作，绕过了重返校园动机自检",
    reasonEn: "Staying at work bypasses checking campus motives",
  },
  "kaoyan-s3b-o3": {
    defuses: true,
    reasonZh: "工作内补足能力，无需脱产买避风港",
    reasonEn: "Learning inside work fulfills curiosity without quitting",
  },

  /* ── 留一线 / 回老家 ────────────────────────────────── */

  // 第 1 站 · 雷：现金还没捂热，先被房租路费抽空
  "city-s1-o1": {
    defuses: false,
    reasonZh: "留在一线本身就在烧现金流",
    reasonEn: "Staying in the big city is what burns the cash",
  },
  "city-s1-o2": {
    defuses: true,
    reasonZh: "记了结余，才看得见被吃掉多少",
    reasonEn: "Tracking the surplus makes the drain visible",
  },
  "city-s1-o3": {
    defuses: true,
    reasonZh: "先查清回家能拿多少补贴",
    reasonEn: "It checks the subsidies before deciding",
  },

  // 第 1B 站（路线 B · 回老家发展）· 雷：图省心回了家才发现无门路可走
  "city-s1b-o1": {
    defuses: false,
    reasonZh: "改赴高密度城能攒样本，但尚未先试测家乡真实适配",
    reasonEn: "Switching back to big hubs skips testing hometown openings",
  },
  "city-s1b-o2": {
    defuses: true,
    reasonZh: "先借两周试住实测本地岗、开销与人情门路，不盲退",
    reasonEn: "Two-week live testing exposes real local fit before committing",
  },
  "city-s1b-o3": {
    defuses: false,
    reasonZh: "靠父母关系兜底安顿，并未解决无独立退路卡位",
    reasonEn: "Relying on family ties leaves independent mobility thin",
  },

  // 第 2 站 · 雷：两年晃过去，哪一边都没扎下根（修复 H8）
  "city-s2-o1": {
    defuses: true,
    reasonZh: "挑产业有承接的新一线落脚，不再两头悬空",
    reasonEn: "Anchoring in a strong Tier-2 stops endless drifting between ends",
  },
  "city-s2-o2": {
    defuses: false,
    reasonZh: "吃苦是态度，不是坚持扎根的机制",
    reasonEn: "Enduring is an attitude, not a rooting mechanism",
  },
  "city-s2-o3": {
    defuses: false,
    reasonZh: "换赛道回家，仍要面对当地适应性",
    reasonEn: "A hometown shift still faces local fit tests",
  },

  // 第 2B 站 · 雷：脱离大市后，同城转身几乎无路
  "city-s2b-o1": {
    defuses: true,
    reasonZh: "挑竞争性工业产业链立足，不靠单一单位兜底",
    reasonEn: "Industrial supply chains preserve merit-based switches",
  },
  "city-s2b-o2": {
    defuses: true,
    reasonZh: "借一线认知在本地填空白自营，不卡死在单个岗位",
    reasonEn: "Bringing hub know-how avoids single-employer lock-in",
  },
  "city-s2b-o3": {
    defuses: false,
    reasonZh: "图稳进单一盘子，反而最怕后面无法同城转身",
    reasonEn: "One rigid local post cuts future sideways exits",
  },

  // 第 3 站 · 雷：固定账单落下，退路成本猛涨
  "city-s3-o1": {
    defuses: false,
    reasonZh: "买房把月供钉得更死",
    reasonEn: "Buying nails the monthly payment down harder",
  },
  "city-s3-o2": {
    defuses: true,
    reasonZh: "不背月供，选择就不会被钉住",
    reasonEn: "No mortgage means the choice stays movable",
  },
  "city-s3-o3": {
    defuses: false,
    reasonZh: "问的是社保，不是月供",
    reasonEn: "It asks about insurance, not the mortgage",
  },

  // 第 3B 站 · 雷：没人脉时留在县域，大事小事都费劲
  "city-s3b-o1": {
    defuses: true,
    reasonZh: "挪去明面规则较清的省会，医疗上学不必处处求人",
    reasonEn: "Provincial hubs provide rules-based public services",
  },
  "city-s3b-o2": {
    defuses: false,
    reasonZh: "图舒适留在县域，办事依旧绕不开熟人关系网",
    reasonEn: "Quiet town comfort leaves favor-dependent hurdles untouched",
  },
  "city-s3b-o3": {
    defuses: true,
    reasonZh: "保留阶段切换自由，不在没有关系时把自己钉死",
    reasonEn: "Treating the move as a stage keeps exit ability intact",
  },

  /* ── 买房 / 继续租 ──────────────────────────────────── */

  // 第 1 站 · 雷：首付落袋那一刻，救急钱归零
  "house-s1-o1": {
    defuses: false,
    reasonZh: "管的是月供，不是首付后的应急金",
    reasonEn: "It sizes the payment, not the emergency fund",
  },
  "house-s1-o2": {
    defuses: false,
    reasonZh: "借来的首付让应急金更薄",
    reasonEn: "Borrowed down payment leaves the buffer thinner",
  },
  "house-s1-o3": {
    defuses: true,
    reasonZh: "不掏首付，应急金还在",
    reasonEn: "No down payment, so the buffer survives",
  },

  // 第 1B 站（路线 B · 先租房留现金）· 雷：钱虽在手却未设租约与上车阈值
  "house-s1b-o1": {
    defuses: true,
    reasonZh: "明确留足十二个月必要开支才考虑买，有清晰上车门槛",
    reasonEn: "Requiring 12 months of living reserves sets clear buy-in rules",
  },
  "house-s1b-o2": {
    defuses: false,
    reasonZh: "被催促打破规则直接填光家底，失去现金安全线",
    reasonEn: "Giving in to pressure breaks liquidity protection completely",
  },
  "house-s1b-o3": {
    defuses: true,
    reasonZh: "守住现金流动性优先原则，不被短期情绪带偏节奏",
    reasonEn: "Anchoring around household liquidity keeps options disciplined",
  },

  // 第 2 站 · 雷：收入一晃动，月供立刻掐住呼吸
  "house-s2-o1": {
    defuses: false,
    reasonZh: "双份支出，收入波动更要命",
    reasonEn: "Paying both makes a dip in income worse",
  },
  "house-s2-o2": {
    defuses: true,
    reasonZh: "保持流动，不被月供绑住",
    reasonEn: "Staying mobile keeps the payment from binding you",
  },
  "house-s2-o3": {
    defuses: true,
    reasonZh: "不背月供，波动传导不过来",
    reasonEn: "No mortgage, so an income dip does not transmit",
  },

  // 第 2B 站 · 雷：租住总像客人，随时被房东一通电话清零
  "house-s2b-o1": {
    defuses: true,
    reasonZh: "主动谈长租约并避开短租房源，收房搬家概率大降",
    reasonEn: "Locking steady long leases slashes surprise notice risks",
  },
  "house-s2b-o2": {
    defuses: false,
    reasonZh: "换来通勤便利，并未降低房东突然收房冲击",
    reasonEn: "Better commutes still leave lease termination open",
  },
  "house-s2b-o3": {
    defuses: false,
    reasonZh: "守住租金支出弹性，未固定长期租住稳定性",
    reasonEn: "Flexible downsizing protects cash rather than lease stability",
  },

  // 第 3 站 · 雷：房子变不成现钱，急用只能折价
  "house-s3-o1": {
    defuses: false,
    reasonZh: "买房就把流动性锁死了",
    reasonEn: "Buying locks the liquidity away",
  },
  "house-s3-o2": {
    defuses: true,
    reasonZh: "仍在租住，随时能走，不必折价卖房",
    reasonEn: "Still renting means you can leave instead of selling at a discount",
  },
  "house-s3-o3": {
    defuses: false,
    reasonZh: "安排的是租住体验，不是应急变现",
    reasonEn: "It arranges the rental, not a way to raise cash",
  },

  // 第 3B 站 · 雷：还按收入最风光那年去算三十年账单
  "house-s3b-o1": {
    defuses: true,
    reasonZh: "直接用降薪与暂失业口径做压测，剔除风光年份幻觉",
    reasonEn: "Stress-testing income drops cuts peak-year optimism cleanly",
  },
  "house-s3b-o2": {
    defuses: true,
    reasonZh: "拿租售比与收入比重核房子合理价，防止高杠杆接盘",
    reasonEn: "Checking rent and income ratios prevents over-leveraged buys",
  },
  "house-s3b-o3": {
    defuses: false,
    reasonZh: "明确不赌增值是对的，仍缺收入下跌时的偿债压测",
    reasonEn: "Dropping resale bets helps mindset without testing income dips",
  },
};

/** 取一条标注；没有就是 undefined（= 未评估，不计入计数）。 */
export function coverageNoteOf(optionId: string): CoverageNote | undefined {
  return COVERAGE_NOTES[optionId];
}
