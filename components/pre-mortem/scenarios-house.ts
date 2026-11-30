import type { PreMortemScenarioContent } from "./pre-mortem-types";

/**
 * 掏空六个钱包买房，还是继续租（自带数据集剧本，数据见 pre-mortem-datasets.ts 的 HOUSE_DATASET）。
 * 所有 quote 均为对应节点 summary / selectedComments 的逐字连续片段。
 */
export const HOUSE_CONTENT: PreMortemScenarioContent = {
  id: "house_buy_2026",
  milestones: [
    {
      index: 1,
      timeLabel: { zh: "签约那天", en: "The day you sign" },
      collapseChain: {
        zh: "签完字那一下的确定感，是拿未来三十年现金流换的；很少有人顺着还款表往后看二十年。",
        en: "The certainty at signing is bought with thirty years of cash flow; few read the amortization table to the end.",
      },
      optimism: {
        zh: "有了房，才算在这座城市扎下根。",
        en: "With a place of my own, I finally belong here.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "首付掏空之后，应急金归零", en: "The down payment wipes out your safety net" },
          severity: 3,
          rationale: {
            zh: "六个钱包凑出来的首付，等于把所有人的缓冲一次用光。",
            en: "Six wallets of down payment use up everyone's buffer at once.",
          },
          dimension: "fund",
        },
        {
          id: "r2",
          label: { zh: "把「有套房」和「欠银行」分开算", en: "You count the asset, not the debt" },
          severity: 2,
          rationale: {
            zh: "心理账本只记房子值多少，不记月供占收入多少。",
            en: "The mental ledger records the house's value, not the payment's share of income.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2107830650115977631",
        quote: "前面年份每个月四千出头的月供里，大头都是利息",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2108159020515313410",
        quote: "但是他们老房子的房贷都没还完呢，所以也只能作罢",
      },
    },
    {
      index: 2,
      timeLabel: { zh: "第 1 年月供压测", en: "Year 1: the payment stress test" },
      collapseChain: {
        zh: "月供咬掉工资的一大截后，你开始不敢换工作、不敢生病、不敢跟领导顶嘴。",
        en: "Once the payment eats a big slice, you stop changing jobs, stop getting sick, stop pushing back.",
      },
      optimism: {
        zh: "熬过前两年，收入涨上来就轻松了。",
        en: "Get through two years and the raise will make it easy.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "收入一波动，月供立刻变成压力源", en: "One income dip and the payment turns hostile" },
          severity: 3,
          rationale: {
            zh: "负债能力该按未来收入算，而不是按城市平均。",
            en: "Debt capacity should follow your future income, not the city average.",
          },
          dimension: "fund",
        },
        {
          id: "r2",
          label: { zh: "为了还贷放弃本该做的选择", en: "The loan vetoes the move you should make" },
          severity: 2,
          rationale: {
            zh: "跳槽、转行、换城市，都要先过月供这一关。",
            en: "Switching jobs, fields or cities all have to clear the payment first.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2103581067030615221",
        quote: "买房不是按照城市平均发展水平做决定，是按照自己未来的收入确定负债能力",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_2108159020515313410",
        commentIndex: 2,
        quote: "如果一不工作会容易焦虑如果断供的话房子最后还不可能是你的",
      },
    },
    {
      index: 3,
      timeLabel: { zh: "第 3 年：换工作或断供", en: "Year 3: move jobs or miss payments" },
      collapseChain: {
        zh: "真要用钱时才去问「能不能卖」，才发现挂了半年没人问价，账面那点涨幅落不了袋。",
        en: "Only when you need cash do you ask “can I sell” — six months listed, no takers, the paper gain stays paper.",
      },
      optimism: {
        zh: "真到用钱的时候，卖掉就是了。",
        en: "If I ever need money, I'll just sell it.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "流动性归零，急用钱只能折价", en: "Zero liquidity: fire-sale or nothing" },
          severity: 3,
          rationale: {
            zh: "换手率极低的小区，急售只能大幅让利。",
            en: "In a low-turnover estate, a quick sale means a deep discount.",
          },
          dimension: "stake",
        },
        {
          id: "r2",
          label: { zh: "置换或换城市被首付与贷款卡死", en: "Trading up or moving is blocked by the loan" },
          severity: 2,
          rationale: {
            zh: "旧房卖不掉，新房的首付就凑不出来。",
            en: "If the old place won't sell, the next down payment won't appear.",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2092278944271807370",
        quote: "房产的流动性问题，是绝大多数购房者最容易忽略的隐形风险",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_2092278944271807370",
        commentIndex: 1,
        quote: "房屋折旧五十年之后基本就没什么价值了",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "交完首付之后，你手里还剩几个月的应急钱？",
        en: "After the down payment, how many months of emergency cash are left?",
      },
      options: [
        {
          id: "fund-low",
          label: { zh: "几乎见底", en: "Almost nothing" },
          selfFactor: 1.15,
        },
        {
          id: "fund-mid",
          label: { zh: "还能撑一年", en: "About a year" },
          selfFactor: 1,
        },
        {
          id: "fund-high",
          label: { zh: "家里还能再托一把", en: "Family can still help" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "fund-low",
    },
    {
      dimension: "discipline",
      prompt: {
        zh: "过去一年，你有没有连续三个月按预算花钱？",
        en: "In the past year, did you keep a budget for three months straight?",
      },
      options: [
        {
          id: "discipline-low",
          label: { zh: "没有，基本看心情", en: "No, I spend by mood" },
          selfFactor: 1.15,
        },
        {
          id: "discipline-mid",
          label: { zh: "记账但常超支", en: "I track it, often overspend" },
          selfFactor: 1,
        },
        {
          id: "discipline-high",
          label: { zh: "有，且执行得不错", en: "Yes, and it held" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "discipline-mid",
    },
    {
      dimension: "stake",
      prompt: {
        zh: "这三十年里，你最可能被迫放弃的是什么？",
        en: "Over thirty years, what are you most likely forced to give up?",
      },
      options: [
        {
          id: "stake-window",
          label: { zh: "换城市/换行业的机会", en: "Chances to move city or field" },
          selfFactor: 1.15,
        },
        {
          id: "stake-family",
          label: { zh: "家里的应急能力", en: "The family's ability to respond" },
          selfFactor: 1,
        },
        {
          id: "stake-time",
          label: { zh: "本来能用来试错的几年", en: "The years I could have experimented with" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "stake-window",
    },
  ],
};
