/**
 * 事前验尸实验室 · 剧本内容：长期熬夜有什么补救方法？
 *
 * 证据约束：
 * 1. evidence / costEvidence 的 sourceNodeId 必须存在于 STAY_UP_LATE_DATA.nodes；
 *    externalSourceId 必须存在于 STAY_UP_LATE_FACT_BENCH.externalSources。
 * 2. quote 为对应条目 summary 的连续子串（逐字复制，不改写、不拼接）；
 *    代价侧评论取 selectedComments[commentIndex].snippet 的连续子串；
 *    externalQuote 为站外来源 summary 的连续子串。
 * 3. 我方撰写的文案（optimism / collapseChain / risk）只描述偏离预期的路径；涉及身体状况时只陈述可观察信号，不做诊断也不代替就医。
 */
import type { PreMortemScenarioContent } from "./pre-mortem-types";

export const STAY_UP_LATE_CONTENT: PreMortemScenarioContent = {
  id: "stay_up_late_2026",
  milestones: [
    {
      index: 1,
      timeLabel: {
        zh: "第 1 周",
        en: "Week 1",
      },
      collapseChain: {
        zh: "第一周用周末补觉救急，周日睡到中午，周一躺到一点还没困意，入睡时间从此一晚比一晚晚。",
        en: "Week one leans on a weekend catch-up: sleep till noon on Sunday, still awake at 1 a.m. on Monday, and bedtime drifts later every night after that.",
      },
      optimism: {
        zh: "白天多睡一会儿就能撑过去，第一周身体还扛得住。",
        en: "A longer daytime nap will carry you; week one is well within what the body can absorb.",
      },
      risks: [
        {
          id: "s1-r1",
          label: {
            zh: "报复性补觉，把晚上的睡意一次用光",
            en: "Revenge naps burn through tomorrow night's sleepiness",
          },
          severity: 3,
          rationale: {
            zh: "第一周最容易被「反正周末能补」说服，白天长觉挤掉夜里的深睡，越补越难睡。",
            en: "Week one runs on the thought that the weekend will fix it; long daytime sleep eats the deep sleep you need at night, and each nap makes bedtime harder.",
          },
          dimension: "discipline",
        },
        {
          id: "s1-r2",
          label: {
            zh: "把休息时间当活期账户，先透支再想办法",
            en: "Treating rest like a checking account you can overdraft",
          },
          severity: 2,
          rationale: {
            zh: "手上可支配的休息就那么点，第一周先挪去赶事，后面每一周都在还上一周的账。",
            en: "Discretionary rest is a small fixed pot: week one borrows from it, and every following week repays the last one.",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2024754837217100714",
        quote: "千万别一觉睡到下午，容易越睡越昏沉、晚上失眠。",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_2008742984078861185",
        commentIndex: 0,
        quote: "第二天呼呼大睡，最后内分泌紊乱了",
      },
    },
    {
      index: 2,
      timeLabel: {
        zh: "第 1–3 月体征",
        en: "Months 1–3: physical signals",
      },
      collapseChain: {
        zh: "第一个月只是困，第三个月体检单多了两个箭头，掉发和爆痘一起到，你开始按周算还能熬几次。",
        en: "Month one is just fatigue; by month three the checkup sheet has two new red flags, hair loss and breakouts arrive together, and you start budgeting how many late nights a week you can afford.",
      },
      optimism: {
        zh: "身体自己会给信号，等真有感觉再收手也来得及。",
        en: "The body sends warnings early; there will be time to pull back once you feel it.",
      },
      risks: [
        {
          id: "s2-r1",
          label: {
            zh: "拿「我还扛得住」当指标，红字出现时已成结果",
            en: "Treating 'I can still handle it' as the metric; the red flags arrive as an outcome",
          },
          severity: 3,
          rationale: {
            zh: "体感是最晚到的信号：等到心慌、反复感冒、皮肤变差，已经连续透支了好几个月。",
            en: "Feeling is the last signal to arrive: by the time palpitations, recurring colds, and bad skin show up, months of depletion are already banked.",
          },
          dimension: "stake",
        },
        {
          id: "s2-r2",
          label: {
            zh: "补救方案每周重启一次，从没连过七天",
            en: "The recovery plan restarts every week and never lasts seven days",
          },
          severity: 2,
          rationale: {
            zh: "这月买茶包、下月买维生素、再定早睡闹钟，第三个月还在原地，方案越换越熟练。",
            en: "Tea this month, vitamins next, another early-bed alarm; month three finds you in the same spot, only better at switching plans.",
          },
          dimension: "discipline",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2082865923552299005",
        quote:
          "表面上看着还行，但免疫力在悄悄下降，容易烦躁、长痘、掉头发，心血管也一直处在高压状态。",
      },
      costEvidence: {
        kind: "external",
        externalSourceId: "ext_btch_brain",
        externalQuote:
          "连续数周、数年长期睡眠剥夺,会持续损伤大脑结构与代谢,部分器质性损伤难以完全逆转。",
      },
    },
    {
      index: 3,
      timeLabel: {
        zh: "半年以后",
        en: "Six months in",
      },
      collapseChain: {
        zh: "半年后你不再觉得困，只是记不住刚开的会；补一次觉要缓三天，身体开始按旧账收费。",
        en: "Six months in you stop feeling sleepy, you just cannot recall the meeting you left; one late night now takes three days to recover, and the body starts billing the old account.",
      },
      optimism: {
        zh: "熬过这半年就习惯了，身体会自动适应新的节奏。",
        en: "Ride out six months and you will be used to it; the body adapts to its own rhythm.",
      },
      risks: [
        {
          id: "s3-r1",
          label: {
            zh: "可支配的休息长期为负，想还也腾不出时间",
            en: "Discretionary rest is permanently overdrawn, with no window left to repay it",
          },
          severity: 3,
          rationale: {
            zh: "半年后工作强度没降，休息额度却一直是负数，想恢复也找不到连续三天能早睡的空档。",
            en: "Six months in the workload has not dropped while the rest balance is negative; there is no three-day window to sleep early and recover.",
          },
          dimension: "fund",
        },
        {
          id: "s3-r2",
          label: {
            zh: "认知和情绪先变钝，你还以为最近事多",
            en: "Cognition and mood dull first; you blame a busy season",
          },
          severity: 3,
          rationale: {
            zh: "反应变慢、易怒、记性差都被算在压力头上，半年后回看，全都落在睡不够的那几周。",
            en: "Slower reactions, short temper, bad memory all get filed under stress; looking back over six months, they line up with the weeks you slept least.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "article_2017532750039639687",
        quote: "偶尔熬夜能补救，但长期睡眠不足（每晚＜6小时）会加速全身多器官衰老",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "answer_2020915231027654908",
        quote:
          "如果你感觉到心脏“咯噔”一下（早搏），或是胸口发闷，像有什么东西压着，这说明你的心血管系统已经不堪重负。",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "你手上可支配的休息时间有多少？",
        en: "How much rest time can you actually control?",
      },
      options: [
        {
          id: "s_fund_zero",
          label: {
            zh: "几乎为零，下班后时间不归自己",
            en: "Almost none; evenings are not mine to schedule",
          },
          selfFactor: 1.15,
        },
        {
          id: "s_fund_tight",
          label: {
            zh: "能挤出一点，周末勉强补",
            en: "A little, and the weekend barely covers it",
          },
          selfFactor: 1.0,
        },
        {
          id: "s_fund_ok",
          label: {
            zh: "时间相对可控，能固定早睡",
            en: "Mostly controllable; an early bedtime is feasible",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "s_fund_tight",
    },
    {
      dimension: "discipline",
      prompt: {
        zh: "过去有没有坚持过连续早睡？",
        en: "Have you ever kept an early bedtime for a stretch?",
      },
      options: [
        {
          id: "s_discipline_never",
          label: {
            zh: "从来没有，最多撑三天",
            en: "Never; three days at most",
          },
          selfFactor: 1.15,
        },
        {
          id: "s_discipline_tried",
          label: {
            zh: "试过，但没坚持下来",
            en: "Tried, but never stuck",
          },
          selfFactor: 1.0,
        },
        {
          id: "s_discipline_kept",
          label: {
            zh: "有，连续早睡一个月以上",
            en: "Yes, a month or longer",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "s_discipline_tried",
    },
    {
      dimension: "stake",
      prompt: {
        zh: "在熬夜这件事上，你最输不起的是什么？",
        en: "What can you least afford to lose from staying up late?",
      },
      options: [
        {
          id: "s_stake_checkup",
          label: {
            zh: "体检报告上的红字",
            en: "The red flags on your checkup report",
          },
          selfFactor: 1.15,
        },
        {
          id: "s_stake_family",
          label: {
            zh: "家里人的担心",
            en: "Your family's worry",
          },
          selfFactor: 1.0,
        },
        {
          id: "s_stake_output",
          label: {
            zh: "这个月的产出",
            en: "This month's output",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "s_stake_family",
    },
  ],
};
