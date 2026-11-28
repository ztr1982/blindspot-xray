/**
 * 事前验尸实验室 · 剧本内容：小团队该选哪套 AI 编程工具？
 *
 * 证据约束：
 * 1. evidence / costEvidence 的 sourceNodeId 必须存在于 AI_CODING_DATA.nodes；
 *    externalSourceId 必须存在于 AI_CODING_FACT_BENCH.externalSources。
 * 2. quote 为对应条目 summary 的连续子串（逐字复制，不改写、不拼接）；
 *    代价侧评论取 selectedComments[commentIndex].snippet 的连续子串；
 *    externalQuote 为站外来源 summary 的连续子串。
 * 3. 我方撰写的文案（optimism / collapseChain / risk）只描述偏离预期的路径，不做选型裁决。
 */
import type { PreMortemScenarioContent } from "./pre-mortem-types";

export const AI_CODING_CONTENT: PreMortemScenarioContent = {
  id: "ai_coding_2026",
  milestones: [
    {
      index: 1,
      timeLabel: {
        zh: "首日蜜月",
        en: "Day-one honeymoon",
      },
      collapseChain: {
        zh: "第一周所有人都在晒提效，第三周合并请求堆起来：同一段逻辑被两套工具各写一遍，没人敢删其中一版。",
        en: "Week one everyone is showing off the speedup; by week three merge requests pile up, one piece of logic exists twice from two different tools, and nobody dares delete either version.",
      },
      optimism: {
        zh: "第一个月就把两个工具都上齐，补全像开了挂，代码量肉眼可见地涨。",
        en: "Get both tools in place in month one: completions feel like a cheat code and the commit graph finally looks alive.",
      },
      risks: [
        {
          id: "ai1-r1",
          label: {
            zh: "蜜月期没人肯写规范，模型输出成了团队标准",
            en: "During the honeymoon nobody writes rules, so the model's output becomes the standard",
          },
          severity: 3,
          rationale: {
            zh: "第一周都在炫技，先写规则文件被当成扫兴；等到第一次合并，全组的命名和抽象已经跟着 AI 走了。",
            en: "Week one is all demos, and writing a rules file feels like a buzzkill; by the first merge, naming and abstractions already follow the model.",
          },
          dimension: "discipline",
        },
        {
          id: "ai1-r2",
          label: {
            zh: "两个工具两套写法，Review 变成替 AI 互相对译",
            en: "Two tools, two dialects: review becomes translating one model for the other",
          },
          severity: 2,
          rationale: {
            zh: "IDE 派和 Agent 派各改一版，同一个模块出现两种抽象，合并的人说不清哪版更像原来的代码。",
            en: "The IDE camp and the agent camp each ship a version; one module ends up with two abstractions and the merger cannot say which is closer to the original.",
          },
          dimension: "stake",
        },
      ],
      evidence: {
        sourceNodeId: "answer_1988198978869819382",
        quote: "听起来很美好，实际用起来有点像养了个不太听话的实习生。",
      },
      costEvidence: {
        kind: "comment",
        sourceNodeId: "answer_1988198978869819382",
        commentIndex: 1,
        quote: "至于代码写成啥样无球所谓了，能用就行",
      },
    },
    {
      index: 2,
      timeLabel: {
        zh: "第 2 月账单与踩坑",
        en: "Month 2: bills and traps",
      },
      collapseChain: {
        zh: "第二个月对账才发现，超额不是一次大任务，是几十次「再试一下」；同一周，第一条被顺手改坏的代码开始漏。",
        en: "The month-two bill is not one big task but dozens of one-more-try reruns; that same week, the first silently rewritten file starts leaking bugs.",
      },
      optimism: {
        zh: "按量付费听起来只花该花的钱，重活才开大模型，账应该比包月更省。",
        en: "Usage-based pricing sounds fair: pay only for what you use, and the bill should undercut flat subscriptions.",
      },
      risks: [
        {
          id: "ai2-r1",
          label: {
            zh: "按量计费没人看，账单跟着团队人数滚起来",
            en: "Nobody watches usage billing, so the bill compounds with headcount",
          },
          severity: 3,
          rationale: {
            zh: "重度成员把 Agent 当免费劳动力反复重跑，超支藏在几十次小任务里，月底才看见总额。",
            en: "Heavy users rerun the agent like free labor; the overrun hides in dozens of small tasks and only surfaces at month end.",
          },
          dimension: "fund",
        },
        {
          id: "ai2-r2",
          label: {
            zh: "AI 顺手改了没让改的文件，测试绿了就合进去",
            en: "The agent rewrote files it was never asked to touch, and green tests waved it through",
          },
          severity: 2,
          rationale: {
            zh: "它把十几个调用点一起改了，风格和原来完全不同，review 只来得及确认测试是否通过。",
            en: "It also refactored a dozen call sites in a completely different style, and review only had time to confirm the tests were green.",
          },
          dimension: "discipline",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2091539553907750302",
        quote: "我在 Cursor 上光是一个月的超额用量就花了 1275 刀",
      },
      costEvidence: {
        kind: "external",
        externalSourceId: "ext_tencent_2026_domestic_ide",
        externalQuote: "SaaS 198 元/人/月, 专有云 316 元/人/月",
      },
    },
    {
      index: 3,
      timeLabel: {
        zh: "第 6 月生态换代",
        en: "Month 6: ecosystem turnover",
      },
      collapseChain: {
        zh: "到了第六个月，界面改版、模型换代、免费额度重算；你们半年前搭好的一整套流程，没人敢动也不想重搭。",
        en: "By month six the UI has been redesigned, the models rotated, and the free tier recalculated; nobody dares touch the six-month-old pipeline, and nobody wants to rebuild it.",
      },
      optimism: {
        zh: "工具会自己越变越强，订阅一下就能跟着升级，团队只需要坐下来用。",
        en: "The tools keep getting stronger on their own; stay subscribed and the upgrades come to you.",
      },
      risks: [
        {
          id: "ai3-r1",
          label: {
            zh: "工作流绑在某一版工具上，一次改版就整段作废",
            en: "The workflow is welded to one tool version, so one redesign retires the whole thing",
          },
          severity: 3,
          rationale: {
            zh: "规则文件、Review 提示词、自动化脚本都长在当下的界面上，升级要重写，不升级就停在旧版本。",
            en: "Rules files, review prompts, and scripts all hang off today's UI: upgrading means rewriting, staying put means freezing.",
          },
          dimension: "stake",
        },
        {
          id: "ai3-r2",
          label: {
            zh: "免费额度说变就变，预算还按上次的口径算",
            en: "Free quotas change without notice while the budget still uses last quarter's math",
          },
          severity: 2,
          rationale: {
            zh: "半年前按免费档算的成本，如今要按积分、席位、模型分档重算，采购流程却还停在旧表上。",
            en: "Costs modelled on a free tier now need credits, seats, and per-model tiers, but procurement still runs off the old sheet.",
          },
          dimension: "fund",
        },
      ],
      evidence: {
        sourceNodeId: "answer_2052718681436823853",
        quote: "CC 不开源，生态封闭，模型绑定 Anthropic，可玩性有限。",
      },
      costEvidence: {
        kind: "low-vote-answer",
        sourceNodeId: "article_2055209352345212829",
        quote: "我花了三个月时间，用三个工具分别完成了一个完整的中型项目",
      },
    },
  ],
  selfChecks: [
    {
      dimension: "fund",
      prompt: {
        zh: "团队每个月给这些工具留了多少预算？",
        en: "How much monthly budget does the team set aside for these tools?",
      },
      options: [
        {
          id: "ai_fund_zero",
          label: {
            zh: "几乎为零，能免费用就免费",
            en: "Almost zero, free tiers only",
          },
          selfFactor: 1.15,
        },
        {
          id: "ai_fund_low",
          label: {
            zh: "人均百元内，能省则省",
            en: "Under ¥100 per seat, save where possible",
          },
          selfFactor: 1.0,
        },
        {
          id: "ai_fund_ample",
          label: {
            zh: "预算充足，缺什么补什么",
            en: "Well funded, buy what is needed",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "ai_fund_low",
    },
    {
      dimension: "discipline",
      prompt: {
        zh: "团队有没有统一的 AI 编码规范？",
        en: "Does the team have shared AI coding conventions?",
      },
      options: [
        {
          id: "ai_discipline_none",
          label: {
            zh: "没有，谁顺手谁说了算",
            en: "None, whoever gets there first decides",
          },
          selfFactor: 1.15,
        },
        {
          id: "ai_discipline_verbal",
          label: {
            zh: "口头上说过，没落到文件",
            en: "Mentioned verbally, never written down",
          },
          selfFactor: 1.0,
        },
        {
          id: "ai_discipline_written",
          label: {
            zh: "有明确规范，写进了仓库",
            en: "Explicit conventions committed to the repo",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "ai_discipline_verbal",
    },
    {
      dimension: "stake",
      prompt: {
        zh: "这次选型里，你最输不起的是什么？",
        en: "What can you least afford to lose in this rollout?",
      },
      options: [
        {
          id: "ai_stake_repo",
          label: {
            zh: "已有的代码库稳定",
            en: "The stability of the existing codebase",
          },
          selfFactor: 1.15,
        },
        {
          id: "ai_stake_trust",
          label: {
            zh: "团队的信任",
            en: "The team's trust",
          },
          selfFactor: 1.0,
        },
        {
          id: "ai_stake_time",
          label: {
            zh: "再多花的时间",
            en: "The extra time spent",
          },
          selfFactor: 0.85,
        },
      ],
      defaultOptionId: "ai_stake_trust",
    },
  ],
};
