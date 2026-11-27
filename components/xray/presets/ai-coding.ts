import type {
  FactBenchExternalSource,
  FactBenchResult,
  XRaySandboxData,
} from "../xray-types";

const EN_DISPLAY_CLAIMS: Record<string, string> = {
  "answer_1988198978869819382": "Use Cursor for 90% of daily feature coding and call in Claude Code for repo-wide refactors and tests.",
  "answer_2052718681436823853": "OpenCode avoids vendor lock-in and $500 Cursor bills by routing tasks across DeepSeek, GLM, and Qwen at ~$10/mo.",
  "answer_2006346807849026789": "Claude Code leads top-tier autonomous coding thanks to deep model-and-shell integration when海外 access is available.",
  "article_1997265112491398234": "Claude Code excels at large complex systems with Skills/MCP, while Cursor offers a gentler VS Code entry point.",
  "answer_2091539553907750302": "Pick by workflow: Cursor shines if you inspect every line interactively; Claude Code shines for delegating whole tasks.",
  "article_2059313915301991562": "Domestic free tiers like Trae, MarsCode, and self-hosted CodeGeeX cover low-budget or data-sensitive teams cleanly.",
  "answer_2072134927068542294": "Keep at most 1 main IDE + 1 Agent, and use a second model to review diffs for security and concurrency bugs.",
  "article_2055209352345212829": "For mainland networks without proxy hassle, Trae is the most pragmatic choice; Cursor leads stability at $20+/mo."
};

export const AI_CODING_DATA: XRaySandboxData = {
  id: "ai_coding_2026",
  questionId: "ai_coding_2026",
  title: "小团队该选哪套 AI 编程工具？",
  questionUrl:
    "https://www.zhihu.com/search?type=content&q=" +
    encodeURIComponent("小团队该选哪套 AI 编程工具？"),
  updatedAt: "2026-11-26",
  sampleLabel: "8 条知乎公开回答摘要",
  questionMode: "multi_option",
  stances: [
  {
    "id": "claude_code",
    "label": "偏 Claude Code",
    "tone": "positive"
  },
  {
    "id": "cursor",
    "label": "偏 Cursor",
    "tone": "neutral"
  },
  {
    "id": "hybrid",
    "label": "双工具组合",
    "tone": "positive"
  },
  {
    "id": "trae",
    "label": "Trae / 国内免费",
    "tone": "caution"
  },
  {
    "id": "opencode",
    "label": "OpenCode 多模型",
    "tone": "neutral"
  }
],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "每人每月工具预算",
    "shortLabel": "月度预算",
    "levels": [
      "尽量免费/0元",
      "百元内/$10档",
      "$20-60档",
      "预算充足/$100+"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "网络环境与海外模型可用性",
    "shortLabel": "网络条件",
    "levels": [
      "仅国内直连/合规",
      "国内为主少折腾",
      "有稳定海外通道",
      "可直用海外旗舰"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "代码库体量与任务复杂度",
    "shortLabel": "工程复杂度",
    "levels": [
      "小项目/日常写代码",
      "中型业务模块",
      "跨文件重构/补测试",
      "大型复杂系统"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "团队偏好的协作方式",
    "shortLabel": "协作方式",
    "levels": [
      "IDE内盯每行代码",
      "终端派活只验结果",
      "双模型互审工作流",
      "开源自由切国产模型"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: [
  {
    "id": "answer_1988198978869819382",
    "sourceTitle": "Claude Code、Cursor、TRAE,究竟谁最强?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "互联网行业 从业人员",
    "editTime": 1773368920,
    "stanceId": "hybrid",
    "shortClaim": "平时写代码90%的时间在Cursor里。新功能开发、bug修复、小范围重构，Tab补全加Composer基本够用",
    "keyPoints": [
      "所以用Claude Code有个原则：任务要具体，边界要清晰。",
      "遇到大活的时候上Claude Code。",
      "两个配合用，效率比单用一个高很多。"
    ],
    "summary": "它不是IDE插件，是个命令行工具。装好之后在终端里跑，给它下任务，它自己读代码、改代码、跑命令。\n听起来很美好，实际用起来有点像养了个不太听话的实习生。\n有一次我让它”把这个函数的返回值从数组改成对象”，它改完我一看，好家伙，顺手把调用这个函数的十几个地方也”优化”了一遍。虽然逻辑没错，但跟我原来的风格完全不一样。测试倒是过了，code review的时候同事问我是不是换人了。\n所以用Claude Code有个原则：任务要具体，边界要清晰。\n别说”优化一下这个模块”，要说”把src/utils/date.js里的formatDate函数改成支持时区参数，其他文件不要动”。越具体它越不容易跑飞。\n但它真正厉害的地方是复杂推理。\n比如我有个老项目，几万行代码，想加TypeScript。让Cursor做这个事，它只能一个文件一个文件加，而且类型推断经常错。\nClaude Code不一样。我跟它说”分析这个项目的数据流，给主要的函数加上TypeScript类型定义”，它会先花几分钟读代码，理解模块之间的关系，然后给出一个整体的类型方案。虽然还是要人工review，但起码方向是对的。\n还有就是批量操作。”把项目里所有console.log删掉，但保留console.error”这种任务，Cursor要一个个文件点，Claude Code一句话搞定。\n缺点是贵。按token算钱，复杂任务跑一次可能要几块钱。让它反复尝试的话，一天下来几十块不是问题。\n说个实际的工作流。\n平时写代码90%的时间在Cursor里。新功能开发、bug修复、小范围重构，Tab补全加Composer基本够用。\n遇到大活的时候上Claude Code。比如：\n・老项目技术栈升级\n・生成测试用例（它能根据代码逻辑自己想edge case）\n・分析不熟悉的代码库（让它画调用关系图）\n・批量格式化或重构\n两个配合用，效率比单用一个高很多。\n几个用好这些工具的心得：\n写好prompt是核心技能。同样的功能，prompt写得好能省一半时间。多给上下文，说清楚约束条件，指定代码风格。这些工具不是魔法，你给的信息越多，它出来的东西越靠谱。\n别无脑接受生成的代码。Tab补全的时候多看一眼再按，Composer改完一定要diff看一遍。我见过有人AI写的代码直接提交，结果埋了个隐藏bug，线上炸了才发现。\n该用的时候用，不该用的时候关掉。\n有些复杂逻辑，自己想清楚再写比让AI猜效率高。",
    "url": "https://www.zhihu.com/question/1946791222762014096/answer/1988198978869819382?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "花宝宝",
    "voteupCount": 487,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "trae可不只是代码补全，你可以直接让他给你写个项目"
      },
      {
        "stance": "精选评论",
        "snippet": "我现在连提示词都懒得写，和Gemini探讨需求+业务+技术方案，Gemini给我生成Claude的提示词，我拿着粘到Cursor里让执行，项目从一个灵感开始到上线，全程一行代码没敲过。我就负责提供思路和最终测试，至于代码写成啥样无球所谓了，能用就行[大笑]"
      }
    ],
    "commentNuanceIndices": [0],
    "effortScore": 66,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "比如我有个老项目，几万行代码，想加TypeScript"
      },
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "缺点是贵。按token算钱，复杂任务跑一次可能要几块钱"
      }
    ]
  },
  {
    "id": "answer_2052718681436823853",
    "sourceTitle": "您正在使用Claude Code、OpenCode、Cursor还是Trae?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1782439878,
    "stanceId": "opencode",
    "shortClaim": "你不需要依赖某个特定模型生态，哪个模型好用就用哪个",
    "keyPoints": [
      "OC 从设计上就是面向所有模型的，而 CC 原生只认 A 社。随着国产模型越来越强（glm、deepseek、qwen），这个优势越来越明显——你不需要依赖某个特定模型生态，哪个模型好用就用哪个。",
      "成本方面，opencode-go 订阅一个月 10 刀（一直薅那个 5 刀，实际付出不多），配合 deepseek-v4 用，花不了多少钱。"
    ],
    "summary": "四款都试过，现在主力是 OpenCode，日常开发全在上面跑。\nCursor\n最早用 Cursor，最初是因为 tab 的体验比 Github Copliot 好很多入的坑，后来公司有 $500 的套餐额度，配合 opus 写代码体验很不错。问题是贵，无脑 opus 的话套餐根本不经吸，我目测公司早晚会因为预算砍掉它。后来也确实是这样，额度越收越紧。\n早期阶段顺便试了 Trae，当时跟 Cursor 差距挺明显的，用了没多久就放弃了。\nClaude Code\nCC 出来的时候跟风折腾过一段时间。因为政策原因没办法直接用 A 社的模型，走的是 CC Router 接国内的模型来跑。\n能跑，但始终隔了一层，体验不太好。而且 CC 不开源，生态封闭，模型绑定 Anthropic，可玩性有限。而且多模型 Agent Team 是未来的趋势，不管社区吹的多神，我直接给它弃了。\nOpenCode\n换到 OC 之后就再没折腾过换工具的事了。\nOC 从设计上就是面向所有模型的，而 CC 原生只认 A 社。随着国产模型越来越强（glm、deepseek、qwen），这个优势越来越明显——你不需要依赖某个特定模型生态，哪个模型好用就用哪个。\n社区 plugin 把体验短板补齐了。官方本体只提供最核心的 agent 能力，我现在必装的是 oh-my-opencode-slim（不像原版那样 vibe-coding 费 token 且不可控），配合 magic-context 做上下文管理，用起来没什么不适感。\n成本方面，opencode-go 订阅一个月 10 刀（一直薅那个 5 刀，实际付出不多），配合 deepseek-v4 用，花不了多少钱。公司虽然还有 Cursor 额度，但我已经很少切回去用了。\n当前主力搭配大概这样：\n・编排层：opencode-go（编排层 glm 5.2 + ds v4-pro 执行层 ds-v4-flash ）\n・多模态：opencode-go (kimi / mimo)\n・插件：oh-my-opencode-slim + magic-context\n・月费：10 刀订阅 + 少量 api key 调用（ds 为主）",
    "url": "https://www.zhihu.com/question/2034225175873450729/answer/2052718681436823853?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "吴浩亮",
    "voteupCount": 466,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "我也是这么玩的，不过是gpt➕国模[赞同]"
      }
    ],
    "effortScore": 72,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "成本方面，opencode-go 订阅一个月 10 刀"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          3
        ],
        "minLevel": 3,
        "evidence": "你不需要依赖某个特定模型生态，哪个模型好用就用哪个"
      }
    ]
  },
  {
    "id": "answer_2006346807849026789",
    "sourceTitle": "Claude Code、Cursor、TRAE,究竟谁最强?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1771130355,
    "stanceId": "claude_code",
    "shortClaim": "Claude Code 能力强是由于其大模型和Claude Code 功能都非常强",
    "keyPoints": [
      "这都不用比，Claude code 最强，目前没有对手",
      "与Claude code这种直接调用shell工具的理念相比，要逊色不少。"
    ],
    "summary": "这都不用比，Claude code 最强，目前没有对手，与之接近的有Google 的gemini-cli 和GPT的 Codex; 这是超一梯队；\n再下来是Cursor，copilot，codebuddy（海外版） 这些是一梯队；\nTrae(海外版）…属于二梯队，前面的都用不了的可以用这个\nCodeBuddy(国内版）、Trae(国内版）…第三梯队，我从来不用\nClaude Code 能力强是由于其大模型和Claude Code 功能都非常强，切两个配合的天衣无缝！\nGemini cli 的强大是模型能力比Claude 强，但Agent 能力要弱于Claude code, 并且其重心也不再gemini-cli; GPT 的Codex就是针对Claude Code 的竞品，但推出时间较晚，还有待打磨。\nCursor 是最早的AI开发工具，产生了很多好的理念，但与Claude code这种直接调用shell工具的理念相比，要逊色不少。",
    "url": "https://www.zhihu.com/question/1946791222762014096/answer/2006346807849026789?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "李超",
    "voteupCount": 95,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "也不知道答主在犟什么，评论区都说 Gemini 不行了…… CC 现在唯一的对手就是 codex，而 codex 有个杀手锏：便宜。"
      },
      {
        "stance": "精选评论",
        "snippet": "说实话，我有时候觉得国内gemini 3.0也不太行。代码还是用claude的模型效果最好。不过最近kimi 2.5和glm 5.0效果也还行，进步挺大的，就是上下文长度我觉得还是不太够"
      }
    ],
    "commentNuanceIndices": [0, 1],
    "effortScore": 78,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "Trae(海外版）…属于二梯队，前面的都用不了的可以用这个"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          1
        ],
        "minLevel": 1,
        "evidence": "与Claude code这种直接调用shell工具的理念相比"
      }
    ]
  },
  {
    "id": "article_1997265112491398234",
    "sourceTitle": "Claude Code、Cursor、Trae、OpenCode怎么选?",
    "sourceKind": "article",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1768965173,
    "stanceId": "claude_code",
    "shortClaim": "Claude Code的好处在于上下文能力强，支持超大的上下文窗口，适合开发复杂的系统",
    "keyPoints": [
      "Claude Code的好处在于上下文能力强，支持超大的上下文窗口，适合开发复杂的系统，比如大型的软件、web应用等",
      "另外Claude Code对于智能体、Skills、MCP的支持比较好，而且本身是终端直接执行，所以对于各种工具的调用、配置更加流畅稳定",
      "Cursor则是比较均衡的、适合普通人用的顶尖AI编程工具"
    ],
    "summary": "现在最好用的无非是国外的Claude Code、Cursor，以及国内刚刚起步的Trae，但Trae无法调用Claude模型，比如号称最强AI编程的Claude Opus，所以相比Claude Code、Cursor体验还略逊一筹。\nClaude Code的好处在于上下文能力强，支持超大的上下文窗口，适合开发复杂的系统，比如大型的软件、web应用等，像Anthropic的Cowork就几乎全部是Claude Code开发的，更神奇的是Claude Code本身有80%的代码是其自己写的。\n另外Claude Code对于智能体、Skills、MCP的支持比较好，而且本身是终端直接执行，所以对于各种工具的调用、配置更加流畅稳定，在所有的AI编程工具里独占鳌头。\nCursor则是比较均衡的、适合普通人用的顶尖AI编程工具，应该是市占第二高的AI编程工具，GitHub Copilot是第一，Midjourney的开发环境就是Cursor。\nCursorNB的地方在于支持GPT、Claude双模型引擎，而且Cursor是基于Vscode的IDE，所以使用门槛低，对大多数人更友好。",
    "url": "https://zhuanlan.zhihu.com/p/1997265112491398234?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "朱卫军",
    "voteupCount": 65,
    "selectedComments": [],
    "effortScore": 74,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "适合开发复杂的系统，比如大型的软件、web应用等"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "但Trae无法调用Claude模型，比如号称最强AI编程的Claude Opus"
      }
    ]
  },
  {
    "id": "answer_2091539553907750302",
    "sourceTitle": "Claude Code、Cursor、TRAE,究竟谁最强?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "开源项目《ai-guide》 作者",
    "editTime": 1791441888,
    "stanceId": "cursor",
    "shortClaim": "一类人想盯着 AI 改的每一行代码，另一类人想把活整个交出去，最后只验收结果",
    "keyPoints": [
      "我把钱和票投给了两家，是因为「谁最强」和「你该用谁」其实是两个问题。",
      "一类人想盯着 AI 改的每一行代码，另一类人想把活整个交出去，最后只验收结果。",
      "想盯着代码就用 Cursor"
    ],
    "summary": "我在 Cursor 上光是一个月的超额用量就花了 1275 刀，可要问这三个工具谁最强，我投 Claude Code。\n我把钱和票投给了两家，是因为「谁最强」和「你该用谁」其实是两个问题。\n这是我去年 11 月的 Cursor 账单，这笔钱全是套餐额度用完以后按量付的。\n先别按 IDE 和 Agent 分\n这个问题是去年 9 月提的，当时最流行的答案是把三个工具分成两类。Cursor 和 TRAE 是 IDE，你写代码的时候 AI 在旁边帮忙；Claude Code 是 Agent，你把任务交给它，它自己干完再叫你。\n一年前这么分没毛病，可这一年里，这条线已经被三家自己抹掉了。\nCursor 今年 4 月发布了 Cursor 3，新增了一个专门给 Agent 用的 Agents Window。你可以在里面同时运行好几个 Agent，这些 Agent 放在本地、云端还是远程服务器上都行，想看代码的时候随时切换回 IDE。\n这是 Cursor 3 发布时官方放出的 Agents Window 截图，整个界面里已经看不到代码编辑器了。\nClaude Code 那边出了桌面版和 VS Code 扩展，官方文档直接写着「No terminal required」，不会命令行的人也能在图形界面里查看代码改动，同时开好几个会话。TRAE 先是把 SOLO 模式单独做成了一个 App，今年 6 月又把它升级成了 TRAE Work，你在电脑、网页、手机上都能给 AI 派活，IDE 里的 SOLO 模式也还保留着。\n所以现在这三个工具，每一个都既能让你盯着代码改，又能让你把活整个交出去。\n真正分成两类的，其实是用工具的人。\n一类人想盯着 AI 改的每一行代码，另一类人想把活整个交出去，最后只验收结果。 三家虽然两头都能做，各自最拿手的那一头还是不一样，所以先想清楚自己是哪一类人，工具也就跟着选出来了。\n题主在问题里列了四个维度，理解能力、代码质量、生成速度和使用费用。前两个主要看背后的模型，Cursor 里同样能选 Claude Opus 5.5。同一个模型放进不同的工具，差别就出在工具自己的工程能力上，比如 AI 能不能自己规划和拆分任务、运行测试，连续干几个小时也不跑偏。后两个维度三家差得更多，得放到每个工具里分别说。\n想盯着代码就用 Cursor\n我自己大部分时候属于前一类人，这也是那 1275 美元都花在 Cursor 上的原因。",
    "url": "https://www.zhihu.com/question/1946791222762014096/answer/2091539553907750302?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "程序员鱼皮",
    "voteupCount": 20,
    "selectedComments": [],
    "effortScore": 52,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "想盯着代码就用 Cursor"
      },
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "我在 Cursor 上光是一个月的超额用量就花了 1275 刀"
      }
    ]
  },
  {
    "id": "article_2059313915301991562",
    "sourceTitle": "2026年AI Agent编程工具终极横评:20+ 款国内外产品全维度深度对比",
    "sourceKind": "article",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1783758766,
    "stanceId": "trae",
    "shortClaim": "说实话，这个额度对个人开发者来说相当够用了",
    "keyPoints": [
      "Trae 完全免费（国内） 补全 5000 次/月，高级模型 1000 次",
      "CodeGeeX 个人免费 基础补全+问答免费，可自托管",
      "能自己部署，对数据安全有要求的朋友会喜欢。"
    ],
    "summary": "二、免费额度与价格体系：聊聊谁更慷慨\n2.1 免费额度，谁最慷慨？\n工具 免费档类型 免费额度详情 我的评价\nTrae 完全免费（国内） 补全 5000 次/月，高级模型 1000 次 ⭐⭐⭐⭐⭐ 说实话，这个额度对个人开发者来说相当够用了。\nMarsCode 免费云端IDE 浏览器即用，完全免费 ⭐⭐⭐⭐⭐ 开箱即用，不用折腾环境，这点很加分。\nCodeGeeX 个人免费 基础补全+问答免费，可自托管 ⭐⭐⭐⭐⭐ 能自己部署，对数据安全有要求的朋友会喜欢。\n文心快码 个人免费 基础功能个人免费 ⭐⭐⭐⭐\nCodeBuddy 个人永久免费 核心功能无阉割，等保三级 ⭐⭐⭐⭐\nQoder CN 个人免费 Qwen3.7-Max 日 200 次免费 ⭐⭐⭐⭐\nWorkBuddy 免费体验版 500 Credits/月（新用户 +5000） ⭐⭐⭐⭐\nCoze（扣子） 完全免费 Bot创建+豆包模型调用免费 ⭐⭐⭐⭐⭐\nDify 开源免费 自托管完全免费，云端社区版免费 ⭐⭐⭐⭐\nGitHub Copilot 学生/有限免费 基础补全不限；Chat/Agent耗点 ⭐⭐⭐\nCursor 有限额度 慢速补全 2000 次/月，快速较少 ⭐⭐⭐\nWindsurf 免费增值 核心功能免费，日/周双配额 ⭐⭐⭐\nCodex 有限试用 ChatGPT Plus含基础额度 ⭐⭐\nDevin 有限免费信用 有限每日/周配额 ⭐⭐\nClaude Code 无免费CLI Pro $20起 ⭐\nTeleAgent 免费下载 桌面版免费安装，数据本地处理 ⭐⭐⭐⭐⭐\n2.2 价格这块，咱们来盘一盘\n工具 入门门槛 Pro/高级版 企业方案 重度使用月费预估\nGitHub Copilot $10/月 $39/月(Pro+) $39/席/月 $40-200+\nCursor $10/月(Hobby) $20/月 $40/席/月 $60-150+\nTrae 免费 免费 ¥199/席/月 59-0元\nWindsurf $20/月 $200/月(Max) $40/席/月 $30-80\nClaude Code $20/月(Pro) $100-200/月 $25-125/席/月 $100-300+\nCodex 含ChatGPT Plus 含ChatGPT Pro 定制 $30-80\nDevin $20/月 $200/月(Max) 定制 $50-200+\nWorkBuddy 免费 ¥99/月(连续¥70) ¥198/人/月 ¥0-200+\nTeleAgent 免费下载 - 企业定制 0元\nQoder CN 免费 ¥59/月 定制 59-0元\n文心快码 免费 ¥199/月 定制 0元\nCodeGeeX 免费 团队付费 定制 0元\nMarsCode 免费 - - 0元\nCoze（扣子） 免费 Pro ¥99/月 定制 0-99元\nDify 开源免费 云端$59/月起 企业定制 0-500+元",
    "url": "https://zhuanlan.zhihu.com/p/2059313915301991562?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "jaccen",
    "voteupCount": 15,
    "selectedComments": [],
    "effortScore": 30,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "说实话，这个额度对个人开发者来说相当够用了"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "Trae 完全免费（国内）"
      }
    ]
  },
  {
    "id": "answer_2072134927068542294",
    "sourceTitle": "Cursor/Codex/Trae/Qoder/Claude等,怎么选择搭配?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1786815465,
    "stanceId": "hybrid",
    "shortClaim": "1个主力工具 + 1个Agent，已经够绝大多数人用了",
    "keyPoints": [
      "让一个AI检查另一个AI。",
      "你真正要搭的是一套工作流。",
      "1个主力工具 + 1个Agent，已经够绝大多数人用了。"
    ],
    "summary": "Codex = 异步Coding Agent\nClaude = 复杂代码分析/第二意见\n这样我知道每一笔钱买的是什么。\n如果两个工具80%的工作都一样，就应该考虑砍一个。\n而且别低估“第二个AI”的价值\n这个倒是我挺推荐的。\n不是让两个AI一起写。\n而是：\n让一个AI检查另一个AI。\n比如Codex重构了一个核心模块。\n不要直接合并。\n可以让Claude：\nReview这个Diff，重点检查并发、安全、异常处理以及有没有改变现有行为。\n\n或者反过来。\nClaude Code写的。\n让Codex Review。\n这种用法我觉得比：\n“同时让五个AI写代码”\n靠谱得多。\n因为不同模型经常能发现对方忽略的问题。\n有点像现实开发里面：\n程序员A写。\n程序员B Review。\n还有一点：模型和工具其实应该分开看\n这是现在AI编程越来越容易混淆的地方。\n很多人问：\nCursor强还是Claude强？\n这其实就不完全是一个维度。\nCursor、Trae、Qoder更多是：\n工作环境/产品形态。\nGPT-5.6、Claude这些更多是：\n大脑。\nCodex、Claude Code则又更接近：\n大脑 + Agent执行系统。\n所以未来我们选择AI编程工具，很可能越来越像组电脑：\nIDE是工作台。\n模型是CPU。\nAgent是员工。\nMCP、Skills、工具调用是外设。\n你真正要搭的是一套工作流。\n而不是选出一个“天下第一AI”。\n如果让我给一个特别简单的选择表\n你的情况 我会优先考虑\n日常主力写代码 Cursor\n想把完整开发任务交给AI Codex\n喜欢Terminal、Agent式开发 Claude Code\n新手、Vibe Coding Trae\n重视大型代码库理解 Qoder\n已经有ChatGPT Plus/Pro 先把Codex用明白\n已经订阅Claude且重度编程 优先把Claude Code吃透\n正式项目 最多保留1个主力IDE + 1个Agent\n最后这一条我觉得最重要。\n1个主力工具 + 1个Agent，已经够绝大多数人用了。\n最后说说我现在怎么看这场AI编程工具大战\n以前我们讨论：\n“程序员应该用VS Code还是JetBrains？”\n现在已经变成：\n“Cursor、Codex、Claude Code、Trae、Qoder怎么搭？”\n再过一两年，可能这个问题都会显得奇怪。\n因为真正的发展方向已经越来越明显：\n人负责目标、架构和判断，AI负责越来越多具体执行。",
    "url": "https://www.zhihu.com/question/2037997045148070344/answer/2072134927068542294?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "擦去欲念的橡皮",
    "voteupCount": 7,
    "selectedComments": [],
    "effortScore": 62,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          2
        ],
        "minLevel": 2,
        "evidence": "让一个AI检查另一个AI"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "Review这个Diff，重点检查并发、安全、异常处理以及有没有改变现有行为"
      }
    ]
  },
  {
    "id": "article_2055209352345212829",
    "sourceTitle": "2024-2025 AI编程工具深度评测:Cursor vs Copilot vs Trae,到底该怎么选?",
    "sourceKind": "article",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1782780119,
    "stanceId": "trae",
    "shortClaim": "字节跳动出的 Trae 让很多国内开发者\"终于不用翻墙写代码了\"",
    "keyPoints": [
      "有 GitHub 学生包 → 直接用 Copilot Agent，性价比无敌。",
      "日常主力开发、追求省心 → 上 Cursor，贵但确实稳。",
      "国内网络环境、不想折腾连接 → Trae 是最务实的選擇。"
    ],
    "summary": "正文：过去两年，AI编程工具从一个\"锦上添花\"的辅助功能，变成了很多开发者的刚需。\nCursor、GitHub Copilot、Trae 这三款工具各有拥趸，网上的对比文章也不少，但大多数要么是厂商软文，要么是纯用户体验。\n我花了三个月时间，用三个工具分别完成了一个完整的中型项目（一个包含前后端、数据库、部署的团队协作工具），来聊聊真实体感。---## 一、先说结论**有 GitHub 学生包 → 直接用 Copilot Agent，性价比无敌。\n****日常主力开发、追求省心 → 上 Cursor，贵但确实稳。\n****国内网络环境、不想折腾连接 → Trae 是最务实的選擇。\n**没耐心的看到这里就够了。\n想了解具体差异的，接着往下看。---## 二、Copilot Agent 模式——性价比之王GitHub Copilot 推出 Agent 模式后，很多人的第一反应是\"补齐了最后一块短板\"。\n确实，相比之前只能做行级补全，Agent 模式可以让你在对话中让它完成多步操作：写代码、创建文件、装依赖、跑测试，一气呵成。\n**优势：**- 按使用量计费（Copilot Pro $10/月），一次复杂任务可能只消耗 $0.12-0.5- 深度集成 VS Code，快捷键无缝衔接- Sonnet 4.6 加持后，代码质量有明显提升**不足：**- Agent 模式下偶尔会\"跑偏\"，一个简单需求绕了半天- 上下文窗口管理不够透明，有时候你都不知道它记没记住前面的约定- 多文件重构时的稳定性和 Cursor 的 Composer 模式比还有差距---## 三、Cursor——目前最稳的选择Cursor 的 Composer + Agent 模式是我用过三款里面最\"稳\"的。\n这不是情怀问题，而是几项关键能力确实有差距：1. **Tab 补全准确率**：高于 Copilot 一个级别。\nCopilot 的补全经常给我一些\"看起来很对但逻辑有 bug\"的代码，Cursor 这种问题明显少。\n2. **跨文件重构**：它能理解项目结构。\n改一个接口签名，关联的调用方、测试文件、文档注释它会一并修改。\n3. **Agent 模式的可控性**：每次操作前会列一个计划让你确认，不像 Copilot 经常闷头就改。\n**缺点：** $20/月起步，对学生党不算友好。\n它基于 VS Code 但又不完全兼容——有些 VS Code 插件在 Cursor 里跑不起来。---## 四、Trae——最大的价值在国内字节跳动出的 Trae 让很多国内开发者\"终于不用翻墙写代码了\"。",
    "url": "https://zhuanlan.zhihu.com/p/2055209352345212829?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "蒋寻",
    "voteupCount": 1,
    "selectedComments": [],
    "effortScore": 36,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "国内网络环境、不想折腾连接 → Trae 是最务实的選擇"
      },
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "$20/月起步，对学生党不算友好"
      }
    ]
  }
],
  xrayHooks: [],
  blindSpots: [
  {
    "id": "missing_axis_2",
    "missingCount": 5,
    "totalCount": 8,
    "title": "代码库体量与任务复杂度还需要更多说明",
    "detail": "多数摘要未量化不同代码行数量级下的工具失效率，不代表原回答未讨论。",
    "followUpTemplate": "关于「小团队该选哪套 AI 编程工具？」，在 5 万行以上存量代码库里，Cursor、Claude Code 与国产免费版实际误改率差多少？",
    "creatorPromptTemplate": "围绕「小团队该选哪套 AI 编程工具？」补充「代码库体量与复杂度」角度：请对比小原型、中型前后端、大型存量重构三档表现。"
  },
  {
    "id": "missing_axis_1",
    "missingCount": 4,
    "totalCount": 8,
    "title": "网络环境与海外模型可用性还需要更多说明",
    "detail": "半数摘要未细说团队合规报销与跨境稳定性细节，不代表原回答未讨论。",
    "followUpTemplate": "关于「小团队该选哪套 AI 编程工具？」，如果团队要求国内直连、不折腾网络且需企业开票合规，目前最优搭配是什么？",
    "creatorPromptTemplate": "围绕「小团队该选哪套 AI 编程工具？」补充「国内网络与合规可用性」角度：梳理零折腾直连方案与海外旗舰通道方案差异。"
  },
  {
    "id": "missing_axis_3",
    "missingCount": 4,
    "totalCount": 8,
    "title": "团队偏好的协作方式还需要更多说明",
    "detail": "半数摘要未明确多人代码规范与 Review 分工，不代表原回答未讨论。",
    "followUpTemplate": "关于「小团队该选哪套 AI 编程工具？」，3–10 人小团队怎么把双模型互审或规则文件落地到日常 PR 审查？",
    "creatorPromptTemplate": "围绕「小团队该选哪套 AI 编程工具？」补充「团队协作与 Review 规范」角度：给出 IDE 派与终端 Agent 派共存时的工程约束建议。"
  }
],
};

export const AI_CODING_DATA_EN: XRaySandboxData = {
  ...AI_CODING_DATA,
  questionMode: "multi_option",
  title: "Which AI coding tools should a small team pick?",
  sampleLabel: "8 public Zhihu answer summaries",
  stances: [
  {
    "id": "claude_code",
    "label": "Claude Code",
    "tone": "positive"
  },
  {
    "id": "cursor",
    "label": "Cursor",
    "tone": "neutral"
  },
  {
    "id": "hybrid",
    "label": "Hybrid Stack",
    "tone": "positive"
  },
  {
    "id": "trae",
    "label": "Trae / Domestic Free",
    "tone": "caution"
  },
  {
    "id": "opencode",
    "label": "OpenCode Multi-Model",
    "tone": "neutral"
  }
],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "Monthly Budget per Seat",
    "shortLabel": "Budget",
    "levels": [
      "Free tier",
      "~$10/mo",
      "$20–60/mo",
      "$100+/mo"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "Network & Model Access",
    "shortLabel": "Access",
    "levels": [
      "Domestic only",
      "Prefer domestic",
      "Overseas available",
      "Full global models"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "Codebase & Task Complexity",
    "shortLabel": "Complexity",
    "levels": [
      "Small / daily coding",
      "Medium modules",
      "Repo-wide refactor",
      "Large complex system"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "Preferred Coding Workflow",
    "shortLabel": "Workflow",
    "levels": [
      "Inspect every line in IDE",
      "Delegate in terminal",
      "Dual-AI review flow",
      "Open-source multi-model"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: AI_CODING_DATA.nodes.map((node) => ({
    ...node,
    displayClaim: EN_DISPLAY_CLAIMS[node.id] ?? node.shortClaim,
  })),
  blindSpots: [
  {
    "id": "missing_axis_2",
    "missingCount": 5,
    "totalCount": 8,
    "title": "Codebase & Task Complexity needs more context",
    "detail": "Most summaries omit error rates on 50k+ LOC repos; original answers may still discuss them.",
    "followUpTemplate": "On 'Which AI coding tools should a small team pick?', how do Cursor, Claude Code, and domestic free tools compare on 50k+ LOC refactors?",
    "creatorPromptTemplate": "Writing prompt: benchmark small prototypes, medium modules, and large legacy refactors across AI coding stacks."
  },
  {
    "id": "missing_axis_1",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Network & Model Access needs more context",
    "detail": "Half the summaries omit team billing and compliance setup; original answers may still discuss them.",
    "followUpTemplate": "On 'Which AI coding tools should a small team pick?', what stack works best when domestic direct access and compliant invoicing are mandatory?",
    "creatorPromptTemplate": "Writing prompt: compare zero-proxy domestic compliant setups against overseas flagship model workflows for teams."
  },
  {
    "id": "missing_axis_3",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Preferred Coding Workflow needs more context",
    "detail": "Half the summaries omit multi-person PR review rules; original answers may still discuss them.",
    "followUpTemplate": "On 'Which AI coding tools should a small team pick?', how can a 3–10 person team standardize rules and dual-AI diff reviews?",
    "creatorPromptTemplate": "Writing prompt: outline team conventions when mixing interactive IDE edits with autonomous terminal agents."
  }
],
};

const EXTERNAL_SOURCES: FactBenchExternalSource[] = [
  {
    "id": "ext_tencent_2026_agent_platforms",
    "title": "2026 国内主流 Agent 平台优缺点对比-腾讯云开发者社区-腾讯云",
    "summary": "r MCP 化 :对接 ERP/OA/CRM 开箱即用,企微原生深度集成\n企业级治理 :trace 回放、灰度发布、行为熔断、评测集——AgentOps 最全\n多模型路由 :不绑定单一模型,DeepSeek/Kimi/MiniMax 等第一时间接入\nFDE 认证体系 :企业级交付有认证背书\n缺点 :\n平台较新(2024 年启动),社区生态不如 Dify/扣子成熟\n独立开发者使用门槛比扣子高\n文档覆盖面在快速补齐中\n适合 :企微生态企业、需要对接内部系统、有生产级治理要求\n优点 :\n通义千问模型能力加持,企业级调用量份额领先\n阿里云算力底座,稳定性有保障\nKnowledge Studio (Agentic RAG) 成熟,知识工程能力强\n钉钉生态深度集成\n缺点 :\n模型绑定通义千问,不支持自托管/第三方模型\nAgent 编排偏流程驱动,复杂有状态流程不如 ADP 灵活\n私有化模型层不完整\n缺少灰度发布和 trace 回放等生产级治理\n适合 :阿里云深度用户、钉钉生态、对 RAG 要求高\n优点 :\n豆包模型加持,模型能力第一梯队\n火山引擎云计算底座稳定\n企业 AI 中台定位,适合大型企业内部 AI 统一管理\n扣子/Coze 同源能力复用\n缺点 :\n生态偏火山引擎体系内闭环\nConnector 数量不如 ADP 丰富\n开发者社区活跃度不高\nAgent 编排能力中等\n适合 :火山引擎体系内企业、需要统一 AI 管理的大型组织\n优点 :\n开源免费,私有化部署成本低\n社区活跃,插件生态丰富\n灵活度高,技术团队可深度定制\n支持 Docker/K8s 部署,上手快\n缺点 :\n无企业级权限治理和审计能力\n无灰度发布和版本回滚\n安全合规需自行开发\n无 SLA 保障,出问题靠社区\n运维成本高\n适合 :有技术团队的创业公司、愿意用\"人力换许可费\"的团队\n优点 :\n零代码拖拽,上手门槛最低\n一键发布飞书/微信公众号/小程序\n原型验证快,\"10 分钟出 Bot\"\n免费额度够用\n缺点 :\n无生产级安全治理(无审计、无灰度、无回滚)\n无私有化部署\n绑定豆包模型\n对接企业内部系统能力弱\n无 SLA 保障\n适合 :原型验证、简单对话 Bot、个人开发者、飞书生态\n一句话 :扣子赢在快(原型验证快),Dify 赢在省(开源免费),百炼赢在稳(通义+阿里云),HiAgent 赢在大(企业中台),ADP 赢在全(编排+集成+治理+模型自由度)。确定你最重要的约束,选择就有了。\n本文基于 2026 年 10 月各平台公开信息整理,优缺点会随版本迭代变化,选型前请做 POC 验证。",
    "url": "https://cloud.tencent.com/developer/article/2772715",
    "host": "cloud.tencent.com",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "editTime": 1793354156,
    "publishedLabel": "2026-10"
  },
  {
    "id": "ext_aliyun_lingma_agent",
    "title": "智能体_通义灵码_智能编码助手-阿里云帮助中心",
    "summary": "已上线。当前站点的文档内容可能无法反映产品的最新功能与变化,请访问 docs.qoder.cn 获取最新产品文档。\n智能体模式具备以下核心能力:\n工程级变更: 可根据开发者的任务描述,自主进行任务拆解和工程内多个代码文件修改,同时可通过多次对话进行逐步迭代或快照回滚,与 Qoder CN 协同完成编码任务。\n工程自动感知: 根据开发者的任务描述,可自动感知工程框架、技术栈、所需代码文件、错误信息等工程内信息,无需手动添加工程上下文,任务描述更轻松。\n工具使用: 可自主使用十多种内置编程工具,例如读写文件、代码查询、错误排查等。同时,支持自动感知和使用 MCP 工具。\n终端命令执行: 在执行编码任务时,可以自主决策需要执行的命令,自动完成命令编写并运行终端,大幅提升编码任务的执行效率。\n工程级变更: 可根据开发者的任务描述,自主进行任务拆解和工程内多个代码文件修改,同时可通过多次对话进行逐步迭代或快照回滚,与 Qoder CN 协同完成编码任务。\n工程自动感知: 根据开发者的任务描述,可自动感知工程框架、技术栈、所需代码文件、错误信息等工程内信息,无需手动添加工程上下文,任务描述更轻松。\n工具使用: 可自主使用十多种内置编程工具,例如读写文件、代码查询、错误排查等。同时,支持自动感知和使用 MCP 工具。\n终端命令执行: 在执行编码任务时,可以自主决策需要执行的命令,自动完成命令编写并运行终端,大幅提升编码任务的执行效率。\n规划\n智能体会根据自主意图识别,针对复杂任务自动生成一份方案和规划,您也可以通过 /plan 主动触发生成规划。\n生成的规划方案会展示给你审阅,确认后即可按照规划执行。\n待办事项\n基于你的输入,智能体会生成一份待办事项列表。如果你想添加更多步骤,只需补充你的需求, 会将相应的待办事项添加到计划中。在聊天窗口底部,你可以查看每个任务的进度:\n空心圆圈:任务尚未开始。\n旋转圆圈:任务进行中。\n复选框:任务已完成。\n空心圆圈:任务尚未开始。\n旋转圆圈:任务进行中。\n复选框:任务已完成。\n编程工具使用\nQoder CN 提供了十多种编程工具供智能体自主决策使用,包括文件查找、文件读取、目录读取、工程内语义符号检索、文件修改、错误获取、终端执行等。智能体在使用工具的过程中,无需开发者确认或干预,可进行自主决策和执行。同时,可根据返回结果决策下一步执行计划。\n终端命令执行\n智能体模式可根据当前需求自主决策进行终端命令编写与执行,为保障命令执行的确定性,默认每次执行命令前需要开发者进行确认:\n单击 运行 按钮,智能体会将命令发送到 IDE 的 Terminal 窗口进行运行;\n单击 取消 按钮,将跳过此次命令执行,智能体将根据开发者的反馈继续进行",
    "url": "https://help.aliyun.com/zh/lingma/agent",
    "host": "help.aliyun.com",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "editTime": 1790179200,
    "publishedLabel": "2026-09"
  },
  {
    "id": "ext_tencent_2026_domestic_ide",
    "title": "国产 AI 编程助手大乱斗:CodeBuddy、Qoder CN、文心快码、TRAE 横向评测-腾讯云开发者社区-腾讯云",
    "summary": "等维度分析各自优劣势,为中国开发者提供选型参考。\n一、产品全景概览\n四款产品分别来自腾讯、阿里、百度、字节四大互联网巨头,代表了国产 AI 编程助手的最高水平。它们都提供了插件、IDE、CLI 等多端形态,基于自研大模型构建,面向中国开发者打造全栈 AI 编码解决方案。\n对比维度\n腾讯云 CodeBuddy\n阿里云 Qoder CN\n百度文心快码\n字节 TRAE Code\n所属厂商\n腾讯云\n阿里云\n百度智能云\n字节跳动\n产品形态\n插件 + IDE + CLI 三端全覆盖\n全家桶(IDE+插件+CLI+QoderWork+QoderWake)\n插件 + AI IDE + Zulu 智能体 + Rules/MCP + 企业治理\nIDE + 插件 + SOLO 自主 Agent + TraeWork\n核心模型\n腾讯混元 + DeepSeek + 多模型切换\n通义千问 Qwen-Coder + GLM + Kimi\n文心大模型 5.0 + DeepSeek V4/Kimi K2.6/MiniMax M3/GLM 5.2\nGLM-5.2、Seed-2.1-Turbo、Seed-Code 及多模型切换\n个人版定价\n体验版免费, 标准版 99 元/月, 高级版 199 元/月, 旗舰版 999 元/月\n社区版免费, 专业版 59 元/月, 高级版 169 元/月\n标准版免费(赠¥10额度), 专业版 ¥59/月(含¥55额度), 旗舰版 ¥199/月(含¥199额度)\n免费基础版, 会员 Pro ¥99/月, 会员 Pro+ ¥239/月, 会员 Ultra ¥699/月\n企业版定价\nSaaS 198 元/人/月, 专有云 316 元/人/月\n企业标准版 99 元/席位·月, VPC 版 199 元/席位·月\n企业专业版 150 元/人/月, 旗舰版 358 元/人/月, 专属版 2500 元/人/年\n企业团队版 149 元/席/月(1 席起), 企业旗舰版 259 元/席/月(3 席起)\nAgent 能力\nCraft 智能体 + Sub Agent\nQuest 2.0 + Expert 专家团\nZulu Multi-Agent矩阵 + Spec驱动 + Mission多任务\nSOLO 自主 Agent + Builder 模式\n设计稿转代码\n内置 Figma\n不支持\nFigma2Code(点选元素指令式修改)\nMCP+Figma AI Bridge(需配置MCP服务后调用)\nPRD 生成\n自然语言生成\n不支持\nSpec 模式白盒化交付\n不支持\n中文优化\n优秀(混元+DeepSeek)\n最优(通义千问原生)\n最优(文心5.0+多款SOTA免费试用)\n优秀(GLM-5.2+Seed深度优化)\n安全合规\n等保三级/ISO 42001\n等保三级/ISO 42001\n等保三级/ISO 42001/数据不出境\n代码不上云/模型不训练用户\n二、优惠活动与特色计费策略\n四款产品在 2026 年均推出了多种优惠活动,以下是对比:\n优惠维度\nCodeBuddy\nQoder CN\n文心快码\nTRAE Code\n订阅折扣\n连续包月 7 折,连续包年在年付 7 折基础上再享 8 折(相当于 5.6 折)\n部分版本支持季付/年付优惠;新用户首月特惠\n专业版¥59/月(¥168/季)、旗舰版¥199/月(¥597/季)\n连续包月首月特惠(Pro ¥59)\n积分/额度赠送\n限时加赠积分(标准版实得4000、高级版9000、旗舰版50000)\n社区版含2周Pro试用+300 Credits\n标准版赠¥10模型额度;旗舰版限时500k tokens/h不限量(至2026.12.31)\n升级到新版计费模式用户一次性赠送2000通用+2000 Work专属积分\n模型免费体验\nHy3 大模型限时免费至 2026.8.31\n多模型自由切换(GLM/DeepSeek/Kimi)\n文心5.0 + DeepSeek V4/Kimi K2.6/MiniMax M3/GLM 5.2 多款SOTA免费试用\nSeed-2.1-Turbo 和 Seed-Code 模型付费用户享 2.5 倍用量\n企业版优惠\n限时·双倍 Credits 活动(7.1-9.30,实得约4000 Credits/账号/月)\n企业版Teams/VPC Credits跨端共享\n企业旗舰版¥3998/人/年(原价¥4296/年,约9.3折)\n企业版内置模型套餐内调用享 5 折优惠\n积分有效期\n赠送部分自到账日起 6 个月内有效\n月度限制,当月有效\n独立请求包永久有效\n通用积分31天,Work专属积分31天\nCodeBuddy — 积分互通 + 灵活加量: 同一腾讯云账号下,CodeBuddy 与 WorkBuddy 积分互通共享。付费会员可购买个人加量包(1000 Credits 50 元起),月积分即将用完时即买即用。企业版提供多档加量包(2,000~200,000 Credits,100~9,200 元)。\nQoder CN — 全家桶 Credits 共享: 自 2026 年 6 月 20 日起,个人版订阅的 Credits 可在 Desktop、JetBrains 插件、QoderWork、CLI、Mobile 间共享。企业版 Teams/VPC 的 Credits 可在 QoderWork CN 与 Qoder CLI CN 间共享,避免额度浪费。\n文心快码 — Auto-Free 兜底 + 独立请求包: 高级模型额度用完后自动切换免费模式(专业版 150k tokens/h,旗舰版限时 500k tokens/h),永不中断。同时提供独立智能体请求包(18元/个、33元/个、150元/个),永久有效,按需购买。\nTRAE Code — 双轨积分 + 按量叠加: 通用积分(适用于 TraeCode + TraeWork)+ Work 专属积分(仅 TraeWork)双轨制。免费用户每月登录赠送 500 通用积分,付费会员按档位赠送 4000~40000 通用积分。增购积分每 1000 积分 50 元,可选 1000~20000 积分档位,有效期 31 天。企业版采用三合一计费体系(席位费预付费 + 超出按量后付费 + 加",
    "url": "https://cloud.tencent.com/developer/article/2726398",
    "host": "cloud.tencent.com",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "editTime": 1786695304,
    "publishedLabel": "2026-08"
  },
  {
    "id": "ext_tencent_2026_ai_coding_eval",
    "title": "2026年AI编程工具全方位实测:四款主流助手谁更强?开发效率实测最高提升超80% - 腾讯云开发者社区-腾讯云",
    "summary": "前用户基数最大的AI编程工具,这也意味着它的改进迭代将受益于最多的真实使用反馈,优化速度不容小觑。\n【四、如何选择?三条判断原则】\n按任务复杂度选择核心工具。 如果你的日常工作包含大量跨文件重构、架构级分析、多模块联动修改,Claude Code目前是唯一能稳定处理这类任务的选项;如果核心需求是\"编写新功能、日常补全、代码Review\",Cursor或Copilot加上一个轻量订阅就已经足够,没必要为重型工具支付额外的认知成本。\n按团队规模和合规要求选择IDE生态。 个人开发者或小团队:Cursor的体验更流畅,值得$20/月;企业级场景,特别是已经在使用GitHub Enterprise的组织:Copilot的GitHub Actions集成和安全扫描能直接复用现有权限和流程,迁移成本几乎为零。\n不要只订阅一个,可以组合使用。 在实际操作中,越来越多的开发者选择\"Claude Code处理复杂任务 + Copilot或Cursor日常补全\"的组合。两者面向的工作颗粒度不同,费用叠加也在可接受范围。MCP(Model Context Protocol)和A2A(Agent2Agent)两个开放协议在2026年的普及,也让不同工具之间的上下文共享越来越顺畅,",
    "url": "https://cloud.tencent.com/developer/news/4119325",
    "host": "cloud.tencent.com",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "editTime": 1781999437,
    "publishedLabel": "2026-06"
  }
];

export const AI_CODING_FACT_BENCH: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_1988198978869819382": {
    "nodeId": "answer_1988198978869819382",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "平时写代码90%的时间在Cursor里。新功能开发、bug修复、小范围重构，Tab补全加Composer基本够用",
    "externalSourceId": "ext_tencent_2026_ai_coding_eval",
    "externalQuote": "在实际操作中,越来越多的开发者选择\"Claude Code处理复杂任务 + Copilot或Cursor日常补全\"的组合。两者面向的工作颗粒度不同,费用叠加也在可接受范围。",
    "comparisonNote": "腾讯云 2026 年 6 月实测同样指出，越来越多开发者采用 Claude Code 处理复杂任务 + Cursor/Copilot 负责日常补全的双工具组合。",
    "followUpPrompt": "按“日常 Cursor + 大型重构 Claude Code”双工具协作时，团队每月人均大概要预留多少预算？"
  },
  "answer_2052718681436823853": {
    "nodeId": "answer_2052718681436823853",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "你不需要依赖某个特定模型生态，哪个模型好用就用哪个",
    "externalSourceId": "ext_tencent_2026_agent_platforms",
    "externalQuote": "多模型路由 :不绑定单一模型,DeepSeek/Kimi/MiniMax 等第一时间接入",
    "comparisonNote": "腾讯云 2026 年 10 月对比指出，主流方案已强调不绑定单一模型、第一时间接入 DeepSeek/Kimi/MiniMax 等多模型路由，佐证其降本思路。",
    "followUpPrompt": "小团队采用 OpenCode 接入 DeepSeek、GLM 或 Qwen 等国产模型时，在复杂重构稳定性上与海外旗舰有多大差距？"
  },
  "answer_2006346807849026789": {
    "nodeId": "answer_2006346807849026789",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "Claude Code 能力强是由于其大模型和Claude Code 功能都非常强",
    "externalSourceId": "ext_tencent_2026_domestic_ide",
    "externalQuote": "它们都提供了插件、IDE、CLI 等多端形态,基于自研大模型构建,面向中国开发者打造全栈 AI 编码解决方案。",
    "comparisonNote": "腾讯云 2026 年 8 月横向评测显示，四款国产主流工具已补齐插件、IDE、CLI 多端形态与自主 Agent 能力，评估“国内版落后多代”时需按近期版本复测。",
    "followUpPrompt": "对比 2026 下半年最新国产 Agent CLI 与 Claude Code 终端能力，当前主要差距还集中在模型推理还是工程集成？"
  },
  "article_1997265112491398234": {
    "nodeId": "article_1997265112491398234",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Claude Code的好处在于上下文能力强，支持超大的上下文窗口，适合开发复杂的系统",
    "externalSourceId": "ext_aliyun_lingma_agent",
    "externalQuote": "可根据开发者的任务描述,自主进行任务拆解和工程内多个代码文件修改,同时可通过多次对话进行逐步迭代或快照回滚",
    "comparisonNote": "阿里云 2026 年 9 月智能体文档确认端到端编码 Agent 具备任务拆解、多文件修改与快照回滚能力，佐证复杂工程更依赖强上下文 Agent。",
    "followUpPrompt": "大型复杂项目引入终端 Agent 后，怎么通过分支隔离和快照回滚降低误改风险？"
  },
  "answer_2091539553907750302": {
    "nodeId": "answer_2091539553907750302",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "一类人想盯着 AI 改的每一行代码，另一类人想把活整个交出去，最后只验收结果",
    "externalSourceId": "ext_tencent_2026_ai_coding_eval",
    "externalQuote": "如果你的日常工作包含大量跨文件重构、架构级分析、多模块联动修改,Claude Code目前是唯一能稳定处理这类任务的选项;如果核心需求是\"编写新功能、日常补全、代码Review\",Cursor或Copilot加上一个轻量订阅就已经足够",
    "comparisonNote": "腾讯云 2026 年 6 月实测同样建议按任务分工：跨文件重构交由 Claude Code，日常编写与 Review 用 Cursor/Copilot 即可。",
    "followUpPrompt": "如果团队里既有习惯盯每行 diff 的老手，又有倾向全权派活的成员，Cursor 与 Agent 扩展如何统一规范？"
  },
  "article_2059313915301991562": {
    "nodeId": "article_2059313915301991562",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "说实话，这个额度对个人开发者来说相当够用了",
    "externalSourceId": "ext_tencent_2026_domestic_ide",
    "externalQuote": "TRAE Code — 双轨积分 + 按量叠加: 通用积分(适用于 TraeCode + TraeWork)+ Work 专属积分(仅 TraeWork)双轨制。免费用户每月登录赠送 500 通用积分,付费会员按档位赠送 4000~40000 通用积分。",
    "comparisonNote": "腾讯云 2026 年 8 月评测显示，TRAE Code 已升级为通用积分 + Work 专属积分双轨制（免费每月赠 500 通用积分），原“完全免费额度”规则已有更新。",
    "followUpPrompt": "TRAE 调整为双轨积分制后，免费用户每月 500 通用积分在实际项目开发中大概几天会用完？"
  },
  "answer_2072134927068542294": {
    "nodeId": "answer_2072134927068542294",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "1个主力工具 + 1个Agent，已经够绝大多数人用了",
    "comparisonNote": "“1 主力 + 1 Agent”双模型互审工作流属于一线工程经验总结，站外公开文档暂未给出统一量化效率数据。",
    "followUpPrompt": "让第二个模型专门做 Diff 并发与安全复核时，最值得固定写进 Review 提示词的检查项有哪些？"
  },
  "article_2055209352345212829": {
    "nodeId": "article_2055209352345212829",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "字节跳动出的 Trae 让很多国内开发者\"终于不用翻墙写代码了\"",
    "comparisonNote": "三款工具在中型全栈项目中的主观稳定体感属于个人实测观察，站外公开文档暂未做同项目横向打分。",
    "followUpPrompt": "在中型前后端协作项目里，Cursor 的跨文件重构能力相比 $10 档工具具体省下多少返工时间？"
  }
},
  nodeAlerts: {
  "answer_1988198978869819382": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "平时写代码90%的时间在Cursor里。新功能开发、bug修复、小范围重构，Tab补全加Composer基本够用",
    "warningReason": "腾讯云 2026 年 6 月实测同样指出，越来越多开发者采用 Claude Code 处理复杂任务 + Cursor/Copilot 负责日常补全的双工具组合。",
    "sourceTitle": "2026年AI编程工具全方位实测:四款主流助手谁更强?开发效率实测最高提升超80% - 腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/news/4119325",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "answer_2052718681436823853": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "你不需要依赖某个特定模型生态，哪个模型好用就用哪个",
    "warningReason": "腾讯云 2026 年 10 月对比指出，主流方案已强调不绑定单一模型、第一时间接入 DeepSeek/Kimi/MiniMax 等多模型路由，佐证其降本思路。",
    "sourceTitle": "2026 国内主流 Agent 平台优缺点对比-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2772715",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "answer_2006346807849026789": {
    "kind": "context_shift",
    "badgeText": "⚠ 站外提示变化",
    "zhihuClaimSnippet": "Claude Code 能力强是由于其大模型和Claude Code 功能都非常强",
    "warningReason": "腾讯云 2026 年 8 月横向评测显示，四款国产主流工具已补齐插件、IDE、CLI 多端形态与自主 Agent 能力，评估“国内版落后多代”时需按近期版本复测。",
    "sourceTitle": "国产 AI 编程助手大乱斗:CodeBuddy、Qoder CN、文心快码、TRAE 横向评测-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2726398",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "article_1997265112491398234": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "Claude Code的好处在于上下文能力强，支持超大的上下文窗口，适合开发复杂的系统",
    "warningReason": "阿里云 2026 年 9 月智能体文档确认端到端编码 Agent 具备任务拆解、多文件修改与快照回滚能力，佐证复杂工程更依赖强上下文 Agent。",
    "sourceTitle": "智能体_通义灵码_智能编码助手-阿里云帮助中心",
    "sourceHost": "help.aliyun.com",
    "sourceUrl": "https://help.aliyun.com/zh/lingma/agent",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2091539553907750302": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "一类人想盯着 AI 改的每一行代码，另一类人想把活整个交出去，最后只验收结果",
    "warningReason": "腾讯云 2026 年 6 月实测同样建议按任务分工：跨文件重构交由 Claude Code，日常编写与 Review 用 Cursor/Copilot 即可。",
    "sourceTitle": "2026年AI编程工具全方位实测:四款主流助手谁更强?开发效率实测最高提升超80% - 腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/news/4119325",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "article_2059313915301991562": {
    "kind": "context_shift",
    "badgeText": "⚠ 站外提示变化",
    "zhihuClaimSnippet": "说实话，这个额度对个人开发者来说相当够用了",
    "warningReason": "腾讯云 2026 年 8 月评测显示，TRAE Code 已升级为通用积分 + Work 专属积分双轨制（免费每月赠 500 通用积分），原“完全免费额度”规则已有更新。",
    "sourceTitle": "国产 AI 编程助手大乱斗:CodeBuddy、Qoder CN、文心快码、TRAE 横向评测-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2726398",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-27T13:30:00.000Z",
};

export const AI_CODING_FACT_BENCH_EN: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_1988198978869819382": {
    "nodeId": "answer_1988198978869819382",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Use Cursor for 90% of daily feature coding and call in Claude Code for repo-wide refactors and tests.",
    "externalSourceId": "ext_tencent_2026_ai_coding_eval",
    "externalQuote": "在实际操作中,越来越多的开发者选择\"Claude Code处理复杂任务 + Copilot或Cursor日常补全\"的组合。两者面向的工作颗粒度不同,费用叠加也在可接受范围。",
    "comparisonNote": "Tencent Cloud's June 2026 benchmark also notes developers pairing Claude Code for complex tasks with Cursor or Copilot for daily coding.",
    "followUpPrompt": "When pairing Cursor for daily work with Claude Code for large refactors, what realistic monthly budget per seat should a small team expect?"
  },
  "answer_2052718681436823853": {
    "nodeId": "answer_2052718681436823853",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "OpenCode avoids vendor lock-in and $500 Cursor bills by routing tasks across DeepSeek, GLM, and Qwen at ~$10/mo.",
    "externalSourceId": "ext_tencent_2026_agent_platforms",
    "externalQuote": "多模型路由 :不绑定单一模型,DeepSeek/Kimi/MiniMax 等第一时间接入",
    "comparisonNote": "Tencent Cloud's Oct 2026 comparison highlights multi-model routing (DeepSeek/Kimi/MiniMax) without vendor lock-in, backing this cost-control approach.",
    "followUpPrompt": "When routing DeepSeek, GLM, or Qwen through OpenCode, how does complex refactor reliability compare with overseas flagship models?"
  },
  "answer_2006346807849026789": {
    "nodeId": "answer_2006346807849026789",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "Claude Code leads top-tier autonomous coding thanks to deep model-and-shell integration when海外 access is available.",
    "externalSourceId": "ext_tencent_2026_domestic_ide",
    "externalQuote": "它们都提供了插件、IDE、CLI 等多端形态,基于自研大模型构建,面向中国开发者打造全栈 AI 编码解决方案。",
    "comparisonNote": "Tencent Cloud's Aug 2026 review shows major domestic tools now cover IDE, plugin, and CLI agent modes—recheck current versions before assuming a multi-tier gap.",
    "followUpPrompt": "Comparing late-2026 domestic coding agents and CLIs against Claude Code, is the remaining gap mainly base model reasoning or shell integration?"
  },
  "article_1997265112491398234": {
    "nodeId": "article_1997265112491398234",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Claude Code excels at large complex systems with Skills/MCP, while Cursor offers a gentler VS Code entry point.",
    "externalSourceId": "ext_aliyun_lingma_agent",
    "externalQuote": "可根据开发者的任务描述,自主进行任务拆解和工程内多个代码文件修改,同时可通过多次对话进行逐步迭代或快照回滚",
    "comparisonNote": "Alibaba Cloud's Sep 2026 docs confirm autonomous task breakdown, multi-file edits, and snapshot rollback, supporting agent tools for complex repos.",
    "followUpPrompt": "When running autonomous multi-file coding agents on larger repos, how should teams use branches or snapshots to prevent regressions?"
  },
  "answer_2091539553907750302": {
    "nodeId": "answer_2091539553907750302",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Pick by workflow: Cursor shines if you inspect every line interactively; Claude Code shines for delegating whole tasks.",
    "externalSourceId": "ext_tencent_2026_ai_coding_eval",
    "externalQuote": "如果你的日常工作包含大量跨文件重构、架构级分析、多模块联动修改,Claude Code目前是唯一能稳定处理这类任务的选项;如果核心需求是\"编写新功能、日常补全、代码Review\",Cursor或Copilot加上一个轻量订阅就已经足够",
    "comparisonNote": "Tencent Cloud's June 2026 evaluation similarly splits by workflow: Claude Code for multi-file refactors, Cursor or Copilot for daily features and reviews.",
    "followUpPrompt": "If a team mixes engineers who inspect every diff with those who delegate tasks, how should we standardize Cursor and Agent workflows?"
  },
  "article_2059313915301991562": {
    "nodeId": "article_2059313915301991562",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "Domestic free tiers like Trae, MarsCode, and self-hosted CodeGeeX cover low-budget or data-sensitive teams cleanly.",
    "externalSourceId": "ext_tencent_2026_domestic_ide",
    "externalQuote": "TRAE Code — 双轨积分 + 按量叠加: 通用积分(适用于 TraeCode + TraeWork)+ Work 专属积分(仅 TraeWork)双轨制。免费用户每月登录赠送 500 通用积分,付费会员按档位赠送 4000~40000 通用积分。",
    "comparisonNote": "Tencent Cloud's Aug 2026 review shows TRAE Code moved to a dual-credit model (500 free monthly credits), updating the earlier free-quota assumptions.",
    "followUpPrompt": "Under TRAE's updated dual-credit pricing with 500 free monthly credits, how quickly do small teams hit the free cap?"
  },
  "answer_2072134927068542294": {
    "nodeId": "answer_2072134927068542294",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "Keep at most 1 main IDE + 1 Agent, and use a second model to review diffs for security and concurrency bugs.",
    "comparisonNote": "Pairing 1 main IDE with 1 reviewing Agent is practical engineering advice without standardized third-party benchmark metrics.",
    "followUpPrompt": "When assigning a second model to review diffs for concurrency and security, which checklist rules give the highest signal?"
  },
  "article_2055209352345212829": {
    "nodeId": "article_2055209352345212829",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "For mainland networks without proxy hassle, Trae is the most pragmatic choice; Cursor leads stability at $20+/mo.",
    "comparisonNote": "Perceived stability across Cursor, Copilot, and Trae on a medium project reflects personal hands-on testing rather than official benchmarks.",
    "followUpPrompt": "In a medium full-stack project, how much rework does Cursor's multi-file refactoring save compared with $10/mo alternatives?"
  }
},
  nodeAlerts: {
  "answer_1988198978869819382": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Use Cursor for 90% of daily feature coding and call in Claude Code for repo-wide refactors and tests.",
    "warningReason": "Tencent Cloud's June 2026 benchmark also notes developers pairing Claude Code for complex tasks with Cursor or Copilot for daily coding.",
    "sourceTitle": "2026年AI编程工具全方位实测:四款主流助手谁更强?开发效率实测最高提升超80% - 腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/news/4119325",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "answer_2052718681436823853": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "OpenCode avoids vendor lock-in and $500 Cursor bills by routing tasks across DeepSeek, GLM, and Qwen at ~$10/mo.",
    "warningReason": "Tencent Cloud's Oct 2026 comparison highlights multi-model routing (DeepSeek/Kimi/MiniMax) without vendor lock-in, backing this cost-control approach.",
    "sourceTitle": "2026 国内主流 Agent 平台优缺点对比-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2772715",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "answer_2006346807849026789": {
    "kind": "context_shift",
    "badgeText": "⚠ External update",
    "zhihuClaimSnippet": "Claude Code leads top-tier autonomous coding thanks to deep model-and-shell integration when海外 access is available.",
    "warningReason": "Tencent Cloud's Aug 2026 review shows major domestic tools now cover IDE, plugin, and CLI agent modes—recheck current versions before assuming a multi-tier gap.",
    "sourceTitle": "国产 AI 编程助手大乱斗:CodeBuddy、Qoder CN、文心快码、TRAE 横向评测-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2726398",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "article_1997265112491398234": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Claude Code excels at large complex systems with Skills/MCP, while Cursor offers a gentler VS Code entry point.",
    "warningReason": "Alibaba Cloud's Sep 2026 docs confirm autonomous task breakdown, multi-file edits, and snapshot rollback, supporting agent tools for complex repos.",
    "sourceTitle": "智能体_通义灵码_智能编码助手-阿里云帮助中心",
    "sourceHost": "help.aliyun.com",
    "sourceUrl": "https://help.aliyun.com/zh/lingma/agent",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2091539553907750302": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Pick by workflow: Cursor shines if you inspect every line interactively; Claude Code shines for delegating whole tasks.",
    "warningReason": "Tencent Cloud's June 2026 evaluation similarly splits by workflow: Claude Code for multi-file refactors, Cursor or Copilot for daily features and reviews.",
    "sourceTitle": "2026年AI编程工具全方位实测:四款主流助手谁更强?开发效率实测最高提升超80% - 腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/news/4119325",
    "sourceCategory": "docs",
    "authorityLevel": 3,
    "publishedYear": "2026"
  },
  "article_2059313915301991562": {
    "kind": "context_shift",
    "badgeText": "⚠ External update",
    "zhihuClaimSnippet": "Domestic free tiers like Trae, MarsCode, and self-hosted CodeGeeX cover low-budget or data-sensitive teams cleanly.",
    "warningReason": "Tencent Cloud's Aug 2026 review shows TRAE Code moved to a dual-credit model (500 free monthly credits), updating the earlier free-quota assumptions.",
    "sourceTitle": "国产 AI 编程助手大乱斗:CodeBuddy、Qoder CN、文心快码、TRAE 横向评测-腾讯云开发者社区-腾讯云",
    "sourceHost": "cloud.tencent.com",
    "sourceUrl": "https://cloud.tencent.com/developer/article/2726398",
    "sourceCategory": "docs",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-27T13:30:00.000Z",
};
