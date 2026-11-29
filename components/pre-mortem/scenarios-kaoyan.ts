import type { PreMortemScenarioContent } from "./pre-mortem-types";

/**
 * 事前验尸实验室 · 考研剧本
 * 证据全部取自 FLAGSHIP_KAOYAN_DATA（知乎公开回答摘要）与 FLAGSHIP_KAOYAN_FACT_BENCH（站外来源）。
 * quote / externalQuote 均为对应 summary 的逐字连续子串，渲染前由运行时再校验一次。
 */
export const KAOYAN_CONTENT: PreMortemScenarioContent = {
  id: "kaoyan_2026",
  milestones: [
    {
      index: 1,
      timeLabel: { zh: "起步 1–8 月", en: "Months 1–8: starting out" },
      collapseChain: {
        zh: "没想清为什么考，就把「每天坐进图书馆」当成进度条，八个月后只剩一摞翻旧的书。",
        en: "With no clear reason, “showing up at the library every day” becomes the progress bar — eight months later all you own is a stack of worn-out books.",
      },
      optimism: {
        zh: "把八个月全押上，换一个更高的起点，怎么算都值。",
        en: "Bet eight months for a higher starting line — by any math it pays off.",
      },
      risks: [
        {
          id: "k1-r1",
          label: {
            zh: "把坐进图书馆当成复习进度",
            en: "Mistaking library hours for progress",
          },
          severity: 3,
          rationale: {
            zh: "时长替不掉产出，没人给你出卷，前三个月越坐越安心，差距要到后期才现形。",
            en: "Hours don't replace output, and nobody grades you: the first three months feel fine, and the gap only surfaces too late.",
          },
          dimension: "discipline",
        },
        {
          id: "k1-r2",
          label: {
            zh: "脱产复习，开销全压在父母身上",
            en: "Studying full-time on your parents' tab",
          },
          severity: 2,
          rationale: {
            zh: "房租、生活费、资料费都从家里出，账上只剩一句「考上就好了」。",
            en: "Rent, food, and prep materials all come from home, and the only line in the ledger is “it'll be worth it once I get in.”",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2099952513378271898",
        quote:
          "你不是选方向，你是用\"考研\"这层壳，挡住求职市场第一次可能的拒绝。",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2102327885138749393",
        quote: "一旦最后落榜，秋招黄金时间也过去了，两手空空，焦虑只会翻倍。",
      },
    },
    {
      index: 2,
      timeLabel: { zh: "强化到初试 9–12 月", en: "Sept–Dec: the final sprint" },
      collapseChain: {
        zh: "进度一落后，先删掉的是睡眠和运动，不是那两门永远补不完的课；状态一垮，就只剩硬扛。",
        en: "When the schedule slips, sleep and exercise get cut first — not the two subjects you will never finish; once your state crashes, all that's left is grinding.",
      },
      optimism: {
        zh: "再咬牙四个月，把分数顶上去，这一年就翻篇了。",
        en: "Grit your teeth for four more months, push the score up, and this year is behind you.",
      },
      risks: [
        {
          id: "k2-r1",
          label: {
            zh: "用熬夜补进度，白天靠咖啡续命",
            en: "Patching the schedule with all-nighters",
          },
          severity: 3,
          rationale: {
            zh: "睡眠一砍，记忆和正确率一起掉，第二天只能再用更晚的夜去还。",
            en: "Cut sleep and memory and accuracy drop together, so the next night gets even later to pay it back.",
          },
          dimension: "discipline",
        },
        {
          id: "k2-r2",
          label: { zh: "把初试当成唯一出口", en: "Treating the exam as the only exit" },
          severity: 2,
          rationale: {
            zh: "秋招没投，简历没改，分数差一点时，手里没有能接住自己的东西。",
            en: "No fall applications, no updated resume — if the score lands a little short, nothing catches you.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2098674131663337283_case2",
        quote:
          "给自己设定一个止损期，如果到明年三四月还是没有拿到offer，并且拿到的机会依然非常渺茫，那就要考虑精力的重心要转移了。",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2060350543772623189",
        quote: "三年工作经历带来的薪资涨幅，高于读研后的起薪",
      },
    },
    {
      index: 3,
      timeLabel: { zh: "放榜与结算 2–4 月", en: "Feb–Apr: results and reckoning" },
      collapseChain: {
        zh: "结果出来那天才发现，真正的分岔口不是上不上岸，而是这个春天还追不追得上已经开走的招聘季。",
        en: "On results day you realize the real fork isn't passing or failing — it's whether this spring can still catch a hiring season that already left.",
      },
      optimism: {
        zh: "分数一出来，一切就都有答案了，再撑一下就到头。",
        en: "Once the score is out, every question gets an answer — just hold on a little longer.",
      },
      risks: [
        {
          id: "k3-r1",
          label: { zh: "落榜后才知道没有第二方案", en: "Finding out there was no plan B" },
          severity: 3,
          rationale: {
            zh: "二战、调剂、工作三条路都是此刻才想起，每条都要再押一年或直接降档。",
            en: "Retake, transfer, or work — all three occur to you only now, each costing another year or a downgrade.",
          },
          dimension: "stake",
        },
        {
          id: "k3-r2",
          label: { zh: "二战的第二年，钱和心气一起见底", en: "A second attempt drains savings and morale" },
          severity: 2,
          rationale: {
            zh: "同届已经在攒第二年工资，你还要向家里要下一年的生活费。",
            en: "Classmates are saving a second year of salary; you're asking home for next year's living costs.",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2101209289151070468",
        quote:
          "读研与马上工作相比 ，需要支付更多的时间成本和金钱，但你换来的只是一个机会，能不能获得你所青睐的工作，还是一个未知数。",
      },
      costEvidence: {
        kind: "external",
        externalSourceId: "ext_cnr_xueshuo_2026",
        externalQuote:
          "随着博士生规模的迅速扩张,一些原来要求硕士学位的岗位转而要求博士学位",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "如果这一年没有一分钱进账，你的钱能撑多久？",
        en: "If this year brings in no income at all, how long can your money last?",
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
        zh: "上一次你连续三个月做同一件事，是什么时候？",
        en: "When did you last keep one thing going for three straight months?",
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
        zh: "这次如果不成，你最输不起的是什么？",
        en: "If this attempt falls through, what can you least afford to lose?",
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
