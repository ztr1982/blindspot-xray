import type { PreMortemScenarioContent } from "./pre-mortem-types";

/**
 * 事前验尸实验室 · 一线/老家剧本
 * 证据全部取自 CITY_TIER_DATA（知乎公开回答摘要）与 CITY_TIER_FACT_BENCH（站外来源）。
 * quote / externalQuote 均为对应 summary 的逐字连续子串，渲染前由运行时再校验一次。
 */
export const CITY_TIER_CONTENT: PreMortemScenarioContent = {
  id: "city_tier_2026",
  milestones: [
    {
      index: 1,
      timeLabel: { zh: "第 1 个春节", en: "The first Spring Festival back" },
      collapseChain: {
        zh: "年夜饭桌上，家里算的是你一年存了几个钱，你算的是履历和可能性——两套账第一次对不上。",
        en: "At the reunion dinner your family counts what you saved this year; you count resume value and possibilities — the two ledgers fail to match for the first time.",
      },
      optimism: {
        zh: "先在一线把履历做厚，苦两年，日子自然就顺了。",
        en: "Build a thick resume in the Tier-1 city first — two hard years and life smooths out.",
      },
      risks: [
        {
          id: "c1-r1",
          label: { zh: "房租和路费先把现金流吃干净", en: "Rent and trips home eat the cash first" },
          severity: 3,
          rationale: {
            zh: "月薪看着还行，扣掉房租、通勤和两趟回家，年底没留下能当退路的钱。",
            en: "The salary looks okay, but after rent, commute, and two trips home, nothing is left as a fallback.",
          },
          dimension: "fund",
        },
        {
          id: "c1-r2",
          label: { zh: "把父母的期待先记在账上", en: "Borrowing against your parents' expectations" },
          severity: 2,
          rationale: {
            zh: "每次都说再干两年就回，家里的年纪和身体不按你的计划走。",
            en: "Every year it's “two more years,” and age and health back home don't follow your plan.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2054871612281861025",
        quote: "综合算下来，吃住行方面，一线成本是三四线的三倍左右，月入一万，月底剩不了什么钱",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2012103331338798308",
        quote:
          "有位从广州回长沙的群友算过一笔账：广州租房5000+/月，长沙买房月供2000；孩子幼儿园广州1800/月，长沙1100/月。收入降了，但可支配收入反而多了。",
      },
    },
    {
      index: 2,
      timeLabel: { zh: "第 1–2 年结算", en: "Years 1–2: the first accounting" },
      collapseChain: {
        zh: "第二年涨薪两千，房租涨了一千五，通勤还是单程一小时——账面赢了，落袋没赢。",
        en: "A 2,000 raise, a 1,500 rent hike, the same one-hour commute — you win on paper, not in your pocket.",
      },
      optimism: {
        zh: "熬过适应期就顺了，第三年一定不一样。",
        en: "Once you get past the adjustment period it clicks; year three will be different.",
      },
      risks: [
        {
          id: "c2-r1",
          label: { zh: "两年里没有一件事坚持过三个月", en: "Nothing lasted three months in two years" },
          severity: 3,
          rationale: {
            zh: "下班只剩刷手机，说好的证书、副业、健身一次没开始，简历还是毕业那版。",
            en: "Evenings are just scrolling; the certificate, side project, and gym never started, and the resume is still the graduation draft.",
          },
          dimension: "discipline",
        },
        {
          id: "c2-r2",
          label: { zh: "拿「大不了回老家」当心理保险", en: "“I can always go home” as emotional insurance" },
          severity: 2,
          rationale: {
            zh: "从没算过老家的岗位、门槛和薪资，这句话只是止痛药，不是方案。",
            en: "You never checked hometown jobs, hiring bars, or pay; the phrase numbs the pain but isn't a plan.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_1976249604749144873",
        quote: "小地方好的单位没关系很难进，基本上都需要靠关系才能谋个好点的工作。",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2016940448736911835",
        quote: "家庭完全无法提供支持的： 一线城市的房价确实对普通家庭不太友好。",
      },
    },
    {
      index: 3,
      timeLabel: { zh: "第 5 年路径锁定", en: "Year 5: the path locks in" },
      collapseChain: {
        zh: "到第五年，月供和体检报告一起把你按住，而能回去的对口岗位早已不在原地。",
        en: "By year five, a mortgage payment and a health report pin you down together, while the hometown roles worth returning to are long gone.",
      },
      optimism: {
        zh: "第五年要么买房落定，要么带着一线履历回去降维。",
        en: "By year five you'll either own a home or return home with Tier-1 credentials and coast.",
      },
      risks: [
        {
          id: "c3-r1",
          label: { zh: "月供把选择钉在岗位上", en: "The mortgage nails you to the job" },
          severity: 3,
          rationale: {
            zh: "不敢换行业，不敢休息，也不敢生病，任何一次停顿都可能断供。",
            en: "No industry switch, no break, no illness — any pause risks missing a payment.",
          },
          dimension: "fund",
        },
        {
          id: "c3-r2",
          label: { zh: "第五年，技能停在入职第一年", en: "By year five, skills frozen at year one" },
          severity: 2,
          rationale: {
            zh: "行业换了三轮，你的技能栈还停在入职那年，跳不动也回不去。",
            en: "The industry has cycled three times; your skill stack is stuck at onboarding — you can't jump and can't go back.",
          },
          dimension: "discipline",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2019540255070532576",
        quote: "他还是不能离职——一千多万的房贷，不管你病或没病，它都在。",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "article_87476878",
        commentIndex: 0,
        quote: "大城市不需要4050岁的打工人，趁早想清楚。",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "如果这一年一分钱没攒下，你手里还剩多少退路？",
        en: "If this year leaves you with zero savings, how much of a fallback do you have?",
      },
      options: [
        {
          id: "fund_tight",
          label: { zh: "只够撑到关键时点", en: "Just enough to reach the key checkpoint" },
          selfFactor: 1.15,
        },
        {
          id: "fund_year",
          label: { zh: "能撑一年", en: "About a year" },
          selfFactor: 1.0,
        },
        {
          id: "fund_family",
          label: { zh: "家里全托底", en: "Family covers everything" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "fund_year",
    },
    {
      dimension: "discipline",
      prompt: {
        zh: "过去两年，你有过连续半年坚持一件事的记录吗？",
        en: "In the past two years, have you stuck with one thing for six months straight?",
      },
      options: [
        {
          id: "discipline_none",
          label: { zh: "从来没有过", en: "Never" },
          selfFactor: 1.15,
        },
        {
          id: "discipline_short",
          label: { zh: "有过一两个月", en: "One or two months at most" },
          selfFactor: 1.0,
        },
        {
          id: "discipline_long",
          label: { zh: "有过半年以上", en: "Six months or more" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "discipline_short",
    },
    {
      dimension: "stake",
      prompt: {
        zh: "这个选择里，你最输不起的是什么？",
        en: "In this decision, what can you least afford to lose?",
      },
      options: [
        {
          id: "stake_window",
          label: { zh: "错过窗口期", en: "Missing the window" },
          selfFactor: 1.15,
        },
        {
          id: "stake_family",
          label: { zh: "家里的期待", en: "Your family's expectations" },
          selfFactor: 1.0,
        },
        {
          id: "stake_retry",
          label: { zh: "再来一次的时间", en: "The time to start over" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "stake_family",
    },
  ],
};
