import type { PreMortemScenarioContent } from "./pre-mortem-types";

/**
 * 裸辞还是边上班边找（自带数据集剧本，数据见 pre-mortem-datasets.ts 的 RESIGN_DATASET）。
 * 所有 quote 均为对应节点 summary / selectedComments 的逐字连续片段。
 */
export const RESIGN_CONTENT: PreMortemScenarioContent = {
  id: "resign_2026",
  milestones: [
    {
      index: 1,
      timeLabel: { zh: "递辞呈前的那 3 周", en: "The 3 weeks before you resign" },
      collapseChain: {
        zh: "嘴上说是休息，实际是把烂环境换成了不确定：一边算存款能撑几个月，一边偷偷刷招聘软件。",
        en: "You call it a break, but you trade a bad environment for uncertainty — counting savings while quietly refreshing job boards.",
      },
      optimism: {
        zh: "离开烂环境，状态自然就回来了。",
        en: "Once I leave that place, my energy will come back.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "以为休息就是恢复，结果作息先垮", en: "Rest turns into a collapsed routine" },
          severity: 3,
          rationale: {
            zh: "没有上班的外部节律，作息和判断力是最先失控的东西。",
            en: "Without the outside rhythm of work, sleep and judgement slip first.",
          },
          dimension: "discipline",
        },
        {
          id: "r2",
          label: { zh: "没算清能撑几个月就递了辞呈", en: "You resign before counting the runway" },
          severity: 2,
          rationale: {
            zh: "社保要自己缴、房租照付，缓冲比想象中薄。",
            en: "You pay social insurance and rent yourself; the buffer is thinner than it looks.",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2101826424936187653",
        quote: "裸辞一时爽，求职愁断肠",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2110001391955620435",
        quote: "也有人摔得很疼，陷入更长时间的焦虑",
      },
    },
    {
      index: 2,
      timeLabel: { zh: "空窗第 2–3 个月", en: "Month 2–3 of the gap" },
      collapseChain: {
        zh: "简历投出去石沉大海、面试完没有下文，你开始从「歇一歇」变成「是不是我不行了」。",
        en: "Applications go silent, interviews end in nothing — “taking a break” turns into “maybe I'm not good enough”.",
      },
      optimism: {
        zh: "以我的履历，两个月肯定能找到更好的。",
        en: "With my track record, two months is plenty.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "断掉的收入开始变成压力源", en: "The missing salary becomes the pressure" },
          severity: 3,
          rationale: {
            zh: "每月固定支出不变，进来的钱变成零，焦虑是复利。",
            en: "Fixed costs stay, income hits zero, and the anxiety compounds.",
          },
          dimension: "fund",
        },
        {
          id: "r2",
          label: { zh: "越等越不肯降价接", en: "The longer you wait, the less you accept" },
          severity: 2,
          rationale: {
            zh: "沉没的空窗会让你拒绝本该考虑的 offer。",
            en: "Sunk time makes you reject offers you should consider.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2109969246348484942",
        quote: "不但会面临超长的待业期，可能新的工作收入还不如现在这份",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_2109969246348484942",
        commentIndex: 2,
        quote: "这个大环境下千万别冲动辞职",
      },
    },
    {
      index: 3,
      timeLabel: { zh: "第 6 个月：社保与简历", en: "Month 6: contributions and the résumé" },
      collapseChain: {
        zh: "空窗半年后，面试官开始盯住这段空白；你越急着解释，越讲不清当初为什么走。",
        en: "Six months in, interviewers fix on the gap; the harder you explain it, the less convincing it sounds.",
      },
      optimism: {
        zh: "空窗期就当给自己充个电。",
        en: "Think of the gap as recharging.",
      },
      risks: [
        {
          id: "r1",
          label: { zh: "空窗原因变成面试必答题", en: "The gap becomes the interview question" },
          severity: 3,
          rationale: {
            zh: "空窗拉到一两年，回归难度会再上一个台阶。",
            en: "Stretch the gap to a year or two and re-entry gets harder again.",
          },
          dimension: "stake",
        },
        {
          id: "r2",
          label: { zh: "说好的学习计划停在第一天", en: "The study plan dies on day one" },
          severity: 2,
          rationale: {
            zh: "没有截止日期的自我提升，等于没有。",
            en: "Self-improvement without a deadline is no plan at all.",
          },
          dimension: "discipline",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2101826424936187653",
        quote: "如果空窗期拉到一两年，再重新回归职场，很多面试官会重点纠结你的空窗原因",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_2109944462872940840",
        commentIndex: 2,
        quote: "我上有老下有小不敢辞",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "如果半年没有一分钱进账，你的存款能撑到第几个月？",
        en: "If no money comes in for six months, which month does your savings run out?",
      },
      options: [
        {
          id: "fund-low",
          label: { zh: "撑不过三个月", en: "Under three months" },
          selfFactor: 1.15,
        },
        {
          id: "fund-mid",
          label: { zh: "能撑半年左右", en: "About six months" },
          selfFactor: 1,
        },
        {
          id: "fund-high",
          label: { zh: "家里能托底", en: "Family can back me up" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "fund-mid",
    },
    {
      dimension: "discipline",
      prompt: {
        zh: "过去一年，你有没有连续三个月按计划早起或学习过？",
        en: "In the past year, did you ever keep a 3-month routine?",
      },
      options: [
        {
          id: "discipline-low",
          label: { zh: "一次都没有", en: "Never" },
          selfFactor: 1.15,
        },
        {
          id: "discipline-mid",
          label: { zh: "断断续续有过", en: "On and off" },
          selfFactor: 1,
        },
        {
          id: "discipline-high",
          label: { zh: "有过且坚持下来了", en: "Yes, and I kept it" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "discipline-mid",
    },
    {
      dimension: "stake",
      prompt: {
        zh: "这件事上，你最输不起的是哪一样？",
        en: "What can you least afford to lose here?",
      },
      options: [
        {
          id: "stake-window",
          label: { zh: "现在的薪资水位", en: "My current salary level" },
          selfFactor: 1.15,
        },
        {
          id: "stake-family",
          label: { zh: "家里人的看法", en: "How my family sees it" },
          selfFactor: 1,
        },
        {
          id: "stake-time",
          label: { zh: "还能重新开始的年头", en: "The years left to restart" },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "stake-window",
    },
  ],
};
