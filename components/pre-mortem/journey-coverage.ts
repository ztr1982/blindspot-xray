/**
 * 覆盖判定表（结论页 §4「算过 / 没算过」的唯一数据源）。
 *
 * 为什么单独成表、不写进 journey-content.ts：
 *  - 那是 113KB、正在被另一个 Agent 编辑的内容文件，塞标注必冲突；
 *  - 36 条判定需要被**逐条审阅**，独立文件才好过。
 *
 * 判定口径（严格，见方案书 §4.2）：
 *  defuses = true  仅当这个做法**直接针对该站那颗 severity=3 的雷**做了准备
 *                  （减少了它发生的概率，或减少了它的后果）
 *  defuses = false 它解决的是别的东西（钱 / 时间 / 面子 / 信息 —— 没碰这颗雷）
 *
 * 标注状态：**DRAFT，待人工审定**。改动只需动这张表。
 */

export interface CoverageNote {
  defuses: boolean;
  reasonZh: string;
  reasonEn: string;
}

export const COVERAGE_NOTES: Readonly<Record<string, CoverageNote>> = {
  /* ── 裸辞 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：以为休息就是恢复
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

  // 第 2 站 · 雷：断掉的收入开始变成压力源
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

  // 第 3 站 · 雷：空窗原因变成面试必答题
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

  /* ── 考研 ───────────────────────────────────────────── */

  // 第 1 站 · 雷：把坐进图书馆当成复习进度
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

  // 第 2 站 · 雷：用熬夜补进度
  "kaoyan-s2-o1": {
    defuses: false,
    reasonZh: "转去找工作，没碰熬夜这件事",
    reasonEn: "It pivots to job hunting and never touches the sleep debt",
  },
  "kaoyan-s2-o2": {
    defuses: false,
    reasonZh: "问的是方向，不是作息",
    reasonEn: "It asks about direction, not about hours",
  },
  "kaoyan-s2-o3": {
    defuses: false,
    reasonZh: "自问的是方向，没动作息和节奏",
    reasonEn: "The self-questions are about direction, not pace",
  },

  // 第 3 站 · 雷：落榜后才知道没有第二方案
  "kaoyan-s3-o1": {
    defuses: true,
    reasonZh: "先有工作，落榜就不是死路",
    reasonEn: "Having a job first keeps a failed exam from being a dead end",
  },
  "kaoyan-s3-o2": {
    defuses: false,
    reasonZh: "补的是经历，不等于有备选路径",
    reasonEn: "Experience is not the same as a fallback path",
  },
  "kaoyan-s3-o3": {
    defuses: false,
    reasonZh: "查的是招聘要求，不是备选路径",
    reasonEn: "It reads job postings, it does not build a fallback",
  },

  /* ── 留一线 / 回老家 ────────────────────────────────── */

  // 第 1 站 · 雷：房租和路费先把现金流吃干净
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

  // 第 2 站 · 雷：两年里没有一件事坚持过三个月
  "city-s2-o1": {
    defuses: false,
    reasonZh: "换城市，不改变能不能坚持",
    reasonEn: "A new city does not change whether you can stay the course",
  },
  "city-s2-o2": {
    defuses: false,
    reasonZh: "吃苦是态度，不是坚持的机制",
    reasonEn: "Enduring is an attitude, not a mechanism for persisting",
  },
  "city-s2-o3": {
    defuses: false,
    reasonZh: "换赛道，同样要面对坚持",
    reasonEn: "A new track still demands the same sticking power",
  },

  // 第 3 站 · 雷：月供把选择钉在岗位上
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

  /* ── 买房 / 继续租 ──────────────────────────────────── */

  // 第 1 站 · 雷：首付掏空之后，应急金归零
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

  // 第 2 站 · 雷：收入一波动，月供立刻变成压力源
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

  // 第 3 站 · 雷：流动性归零，急用钱只能折价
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
};

/** 取一条标注；没有就是 undefined（= 未评估，不计入计数）。 */
export function coverageNoteOf(optionId: string): CoverageNote | undefined {
  return COVERAGE_NOTES[optionId];
}
