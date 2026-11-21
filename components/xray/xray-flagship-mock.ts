import type { HomeCaseCardMeta, XRaySandboxData } from "./xray-types";

export const FLAGSHIP_KAOYAN_DATA: XRaySandboxData = {
  id: "kaoyan_2026",
  questionId: "kaoyan_2026",
  title: "毕业后，考研还是直接工作？",
  questionUrl: "https://www.zhihu.com/question/351477277",
  updatedAt: "2026-11-21",
  sampleLabel: "8 条公开回答摘要",
  stances: [
    { id: "kaoyan", label: "偏考研", tone: "positive" },
    { id: "work", label: "偏直接工作", tone: "caution" },
    { id: "hybrid", label: "先工作再考", tone: "neutral" },
  ],
  sliders: [
    {
      id: "prep_time",
      kind: "range",
      label: "可投入备考周期",
      shortLabel: "备考周期",
      levels: ["3个月内", "半年", "1年脱产", "2年+充裕"],
      defaultLevel: 1,
    },
    {
      id: "cash_buffer",
      kind: "range",
      label: "资金与生活费缓冲",
      shortLabel: "资金缓冲",
      levels: ["急需月薪", "够撑半年", "家人供1-2年", "全程无忧"],
      defaultLevel: 1,
    },
    {
      id: "academic_base",
      kind: "range",
      label: "学历与专业基础",
      shortLabel: "专业基础",
      levels: ["双非跨考", "普通本专业", "211/强基础", "985科班"],
      defaultLevel: 1,
    },
    {
      id: "core_goal",
      kind: "choice",
      label: "当前核心诉求",
      shortLabel: "核心诉求",
      levels: ["冲名校学历门槛", "尽快攒钱工作", "先工作留退路", "看重考公/稳定"],
      defaultLevel: 0,
      defaultChoices: [],
    },
  ],
  nodes: [
    {
      id: "ans_sprint_985",
      stanceId: "kaoyan",
      shortClaim: "脱产冲名校专硕，2年拿证翻身",
      summary:
        "如果本科学校拖后腿，真别急着进小厂打杂。咬牙脱产复习满一年，把数学和专业课刷透，冲个 985 热门专硕，两年后拿着名校硕士文凭重新走秋招，平台和起薪完全是两个世界。前提是家里能安心托底一两年，别一边考一边焦虑下个月房租。",
      url: "https://www.zhihu.com/question/351477277/answer/2891041201",
      authorName: "林屿同学",
      voteupCount: 14820,
      effortScore: 90,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [2, 3],
          evidence: "咬牙脱产复习满一年，把数学和专业课刷透",
        },
        {
          sliderId: "cash_buffer",
          allowedLevels: [2, 3],
          evidence: "前提是家里能安心托底一两年，别一边考一边焦虑下个月房租",
        },
        {
          sliderId: "academic_base",
          allowedLevels: [2, 3],
          evidence: "把数学和专业课刷透，冲个 985 热门专硕",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [0],
          evidence: "冲个 985 热门专硕，拿着名校硕士文凭重新走秋招",
        },
      ],
      selectedComments: [
        {
          stance: "高赞追问",
          snippet: "现在好多 985 专硕都改成 3 年制且推免占一半了，2 年拿证是不是几年前的数据？",
        },
        {
          stance: "现实补充",
          snippet: "去年双非跨考脱产一年没过线，今年回春招连应届门槛都被卡。",
        },
      ],
      circuitBreaker: {
        badgeText: "⚠ 信息有更新 · 学制与推免变化",
        zhihuClaimSnippet: "冲个 985 热门专硕，两年后拿着名校硕士文凭重新走秋招",
        warningReason:
          "2025–2026 学年多所头部高校（含多所 985 经管/计算机/电子信息院系）已将专硕学制统一由 2 年调整为 3 年，且部分强势学科推免占比超 50%，统考竞争烈度与时间成本显著高于原回答假设。",
        sourceTitle: "2025-2026 全国硕士研究生招生简章学制与推免比例公开汇总",
        sourceHost: "yz.chsi.com.cn",
        sourceUrl: "https://yz.chsi.com.cn/",
        authorityLevel: 5,
        publishedYear: "2025-2026",
      },
    },
    {
      id: "ans_work_then_kaoyan",
      stanceId: "hybrid",
      shortClaim: "先工作两年攒钱，随时回炉考研",
      summary:
        "没必要毕业那一刻把所有筹码全押上。手里缺生活费缓冲的同学，先找份对口工作干一两年，攒出三五万缓冲，真正看清行业里硕士学历到底值多少钱，再决定要不要脱产考全日制也不迟。就算中途不考，至少工龄和现金流已经握在手里了。",
      url: "https://www.zhihu.com/question/351477277/answer/3012984512",
      authorName: "陈默的职场笔记",
      voteupCount: 9360,
      effortScore: 46,
      requirements: [
        {
          sliderId: "cash_buffer",
          allowedLevels: [0, 1],
          evidence: "手里缺生活费缓冲的同学，先找份对口工作干一两年，攒出三五万缓冲",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [1, 2],
          evidence: "先拿到工龄和现金流，再决定要不要脱产考全日制也不迟",
        },
      ],
      selectedComments: [
        {
          stance: "高赞反驳",
          snippet: "工作两年后再回来考全日制，丢掉应届生身份参加社招其实很难转赛道。",
        },
        {
          stance: "赞同声音",
          snippet: "对于家里急等用钱的人，先拿到稳定现金流确实比盲考踏实得多。",
        },
      ],
      circuitBreaker: {
        badgeText: "⚠ 信息有更新 · 应届身份与择业期",
        zhihuClaimSnippet: "先找份对口工作干一两年，再决定要不要脱产考全日制也不迟",
        warningReason:
          "据人社部高校毕业生就业政策与近年校招实证，缴纳社保满 1 年以上将失去多数国央企与头部校招管培岗的应届资格；工作后再脱产读研，毕业面临年龄门槛与工龄断档的双重折价。",
        sourceTitle: "高校毕业生择业期与应届身份认定及就业服务政策指引",
        sourceHost: "mohrss.gov.cn",
        sourceUrl: "https://www.mohrss.gov.cn/",
        authorityLevel: 4,
        publishedYear: "2025",
      },
    },
    {
      id: "ans_autumn_offer_first",
      stanceId: "work",
      shortClaim: "秋招先抓保底 offer，拒做裸考赌徒",
      summary:
        "备考时间不到半年又没把握的同学，先去秋招投满一百份简历拿到真实报价，再拿这份月薪去对比读研三年的学费和机会成本。手里有保底签字权心态才稳；如果本科就能进目标赛道，根本没必要为了逃避求职再花三年去考。",
      url: "https://www.zhihu.com/question/351477277/answer/3128840091",
      authorName: "秋招复盘官",
      voteupCount: 6420,
      effortScore: 26,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [0, 1],
          evidence: "备考时间不到半年又没把握的同学，先去秋招投满一百份简历",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [1, 2],
          evidence: "手里有保底签字权心态才稳，本科就能进目标赛道不必盲考",
        },
      ],
      selectedComments: [
        {
          stance: "实操反馈",
          snippet: "按这个思路先拿了保底三方，最后半学期备考压力小了一大半。",
        },
      ],
    },
    {
      id: "ans_same_major_steady",
      stanceId: "kaoyan",
      shortClaim: "本专业稳考211，用1年博高性价比",
      summary:
        "跨考 985 容易当炮灰，但如果你是本专业且不挑顶级名校，集中火力脱产备考满一年，考一所专业评估 B+ 以上的 211 性价比最高。专业课有底子不用从零啃书，既能跨过很多大厂和选调的硕士门槛，又不必拉长战线到二战。",
      url: "https://www.zhihu.com/question/351477277/answer/3190425178",
      authorName: null,
      voteupCount: null,
      effortScore: 60,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [2, 3],
          evidence: "集中火力脱产备考满一年，考一所 B+ 以上的 211",
        },
        {
          sliderId: "academic_base",
          allowedLevels: [1, 2, 3],
          evidence: "如果你是本专业，专业课有底子不用从零啃书",
        },
        {
          sliderId: "cash_buffer",
          allowedLevels: [1, 2, 3],
          evidence: "不必拉长战线到二战，半年以上缓冲可控",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [0, 3],
          evidence: "既能跨过很多大厂和选调的硕士门槛",
        },
      ],
      selectedComments: [
        {
          stance: "补充提醒",
          snippet: "选校信息差很关键，部分 211 热门工科复试线这两年也不低。",
        },
      ],
    },
    {
      id: "ans_two_year_research",
      stanceId: "kaoyan",
      shortClaim: "瞄准科研/体制门槛，留足两年战线",
      summary:
        "如果你盯的是高校教职、三甲医院、央企研究院或核心算法岗，硕士不是加分项而是入场券。这类路线不能抱着侥幸突击三个月，要做好一战摸底、二战冲刺的两年心理准备，且家里经济能兜底不催你立刻寄钱回家。",
      url: "https://www.zhihu.com/question/351477277/answer/2955102833",
      authorName: "沈知行",
      voteupCount: 4180,
      effortScore: 84,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [3],
          evidence: "要做好一战摸底、二战冲刺的两年心理准备",
        },
        {
          sliderId: "cash_buffer",
          allowedLevels: [2, 3],
          evidence: "家里经济能兜底不催你立刻寄钱回家",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [0, 3],
          evidence: "如果你盯的是高校教职、三甲医院、央企研究院或核心算法岗",
        },
      ],
      selectedComments: [
        {
          stance: "同路人共鸣",
          snippet: "算法岗现在本科简历根本过不了初筛，目标明确的话早做两年规划确实更稳。",
        },
      ],
    },
    {
      id: "ans_skill_over_degree",
      stanceId: "work",
      shortClaim: "技能驱动型岗位，直接入行攒项目",
      summary:
        "急着赚钱自立或者备考时间只剩几个月的话，别盲目耗在学硕里。前端、产品运营、新媒体、销售和中小厂业务开发这类岗位，企业更看重你手里跑通的项目与作品集。大四直接去实习转正，三年工龄加实战履历在市场上的溢价往往超过普通硕士。",
      url: "https://www.zhihu.com/question/351477277/answer/3254109921",
      authorName: "周屿",
      voteupCount: 2890,
      effortScore: 22,
      requirements: [
        {
          sliderId: "cash_buffer",
          allowedLevels: [0, 1],
          evidence: "急着赚钱自立的话，大四直接去实习转正",
        },
        {
          sliderId: "prep_time",
          allowedLevels: [0, 1],
          evidence: "备考时间只剩几个月的话，别盲目耗在学硕里",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [1],
          evidence: "尽早拿到实战履历与市场溢价",
        },
      ],
      selectedComments: [
        {
          stance: "理性追问",
          snippet: "但如果后面想转大厂或考公，本科学历后期会不会遇到天花板？",
        },
      ],
    },
    {
      id: "ans_cross_major_gamble",
      stanceId: "kaoyan",
      shortClaim: "借跨考彻底换赛道，脱产重开一次",
      summary:
        "天坑专业本科就业面太窄，不想一辈子待在车间或工地，跨考计算机/法硕/金融几乎是成本最低的一次合法重开机会。但别被经验贴忽悠成三个月速成，零基础跨考至少脱产一年以上，并且要接受一战失利后空窗一年的代价。",
      url: "https://www.zhihu.com/question/351477277/answer/3088192240",
      authorName: null,
      voteupCount: null,
      effortScore: 93,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [2, 3],
          evidence: "零基础跨考至少脱产一年以上",
        },
        {
          sliderId: "cash_buffer",
          allowedLevels: [1, 2, 3],
          evidence: "零基础跨考至少脱产一年以上",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [0],
          evidence: "跨考计算机/法硕/金融几乎是成本最低的一次合法重开机会",
        },
      ],
      selectedComments: [
        {
          stance: "过来人提醒",
          snippet: "408 专业课跨考真的不能低估，第一年没过线心态特别考验家庭支持。",
        },
      ],
    },
    {
      id: "ans_civil_plus_kaoyan",
      stanceId: "hybrid",
      shortClaim: "考公考研双线并行，三个月先测水位",
      summary:
        "如果既不想彻底放弃编内机会，又对考研心里没底，不妨用毕业前最后三个月把省考行测和考研英语政治先过一轮真题。拿一次真实模考分数测出自己的应试水位，再决定下半年重仓哪一条，总比空想内耗强。",
      url: "https://www.zhihu.com/question/351477277/answer/3311092408",
      authorName: "陆远",
      voteupCount: 740,
      effortScore: 36,
      requirements: [
        {
          sliderId: "prep_time",
          allowedLevels: [0, 1, 2],
          evidence: "用毕业前最后三个月把行测和考研公共课先过一轮真题",
        },
        {
          sliderId: "academic_base",
          allowedLevels: [1, 2, 3],
          evidence: "拿一次真实模考分数测出自己的应试水位",
        },
        {
          sliderId: "core_goal",
          allowedLevels: [2, 3],
          evidence: "既不想彻底放弃编内机会，又对考研心里没底",
        },
      ],
      selectedComments: [
        {
          stance: "质疑声音",
          snippet: "两条线同时准备容易两边都只学到皮毛，必须设一个严格的截止评估日。",
        },
      ],
    },
  ],
  xrayHooks: [
    {
      id: "hook_985_sprint",
      nodeId: "ans_sprint_985",
      baitQuote:
        "「别急着进小厂打杂！脱产冲个 985 热门专硕，两年拿证重新走秋招，平台和起薪完全是两个世界。」",
      revealBadge: "原回答 14,820 赞 · 附 1 条外部最新信息提醒",
      hiddenBets: [
        {
          id: "bet_985_time",
          label: "我撑不起脱产备考 1 年（目前最多挤出 3 个月内）",
          sliderId: "prep_time",
          triggerLevel: 0,
          collapseReason:
            "该高赞回答以「脱产复习满 1 年」为前提，3 个月内备考周期直接触发条件不符。",
        },
        {
          id: "bet_985_cash",
          label: "家里无法供我 1–2 年生活费（毕业后急需月薪养活自己）",
          sliderId: "cash_buffer",
          triggerLevel: 0,
          collapseReason:
            "该建议隐含「家人托底 1–2 年」的资金前提，急需月薪时无法照抄此路线。",
        },
        {
          id: "bet_985_base",
          label: "我是双非跨考，没有数学与目标专业课强基础",
          sliderId: "academic_base",
          triggerLevel: 0,
          collapseReason:
            "该路线默认具备「211/强基础」起跑线，双非零基础跨考风险显著放大。",
        },
      ],
    },
    {
      id: "hook_two_year_research",
      nodeId: "ans_two_year_research",
      baitQuote:
        "「核心岗硕士就是硬入场券！稳住心态做好一战摸底、二战冲刺的两年规划，上岸一步到位。」",
      revealBadge: "原回答 4,180 赞 · 长周期高投入路线",
      hiddenBets: [
        {
          id: "bet_research_time",
          label: "我耗不起 2 年+ 战线（最多只能投入半年试一次）",
          sliderId: "prep_time",
          triggerLevel: 1,
          collapseReason:
            "该回答建立在「2 年+ 充裕周期」之上，半年周期不足以覆盖两战方案。",
        },
        {
          id: "bet_research_goal",
          label: "我当下更想尽快攒钱工作，并不是奔着科研或体制门槛去的",
          sliderId: "core_goal",
          triggerLevel: 1,
          collapseReason:
            "该路线只适用于奔着「名校门槛 / 体制科研」的诉求，与尽快工作不匹配。",
        },
        {
          id: "bet_research_cash",
          label: "我手里资金最多够撑半年，经不起两年无收入",
          sliderId: "cash_buffer",
          triggerLevel: 1,
          collapseReason:
            "两年战线依赖「家人供 1–2 年」资金缓冲，半年缓冲会中途断粮。",
        },
      ],
    },
    {
      id: "hook_cross_major",
      nodeId: "ans_cross_major_gamble",
      baitQuote:
        "「天坑专业别认命！跨考计算机或法硕，是普通人成本最低的一次合法重开机会。」",
      revealBadge: "知乎回答 · 高风险跨界重开路线",
      hiddenBets: [
        {
          id: "bet_cross_time",
          label: "我没法脱产一年以上啃跨考专业课（只有半年时间）",
          sliderId: "prep_time",
          triggerLevel: 1,
          collapseReason:
            "该回答明确要求「至少脱产一年以上」，半年冲刺无法承接跨考工作量。",
        },
        {
          id: "bet_cross_goal",
          label: "我目前主要诉求是先工作留退路，而不是赌跨考换赛道",
          sliderId: "core_goal",
          triggerLevel: 2,
          collapseReason:
            "该建议针对「冲名校/换赛道」诉求，与先工作留退路方向不同。",
        },
        {
          id: "bet_cross_cash",
          label: "毕业即断生活费，急需立刻有工资入账",
          sliderId: "cash_buffer",
          triggerLevel: 0,
          collapseReason:
            "跨考脱产期间无稳定现金流，与「急需月薪」现实前提直接冲突。",
        },
      ],
    },
  ],
  blindSpots: [
    {
      id: "bs_inservice_energy",
      missingCount: 8,
      totalCount: 8,
      title: "在职备考的日常精力分配与通勤损耗",
      detail:
        "本批 8 条公开回答摘要全部在“全职脱产”与“彻底放弃考研”之间二选一，无一篇量化讨论在职加班、通勤后每日 2 小时碎片化备考的可行性与真实上岸周期。",
      followUpTemplate:
        "【破盲追问】翻完这批回答发现大家几乎都在聊脱产 vs 直接工作，想向过来人请教：如果毕业先入职保现金流，每天下班通勤后只剩 2 小时左右，在职备考一年半的真实可持续性如何？最容易崩在哪一科？",
      creatorPromptTemplate:
        "【知乎补白选题】原问题高赞回答中 8/8 未覆盖「在职备考精力与通勤损耗」象限。可围绕：1) 朝九晚七/大小周两类作息的真实每日有效学习时长；2) 在职一战 vs 二战的科目取舍；3) 与脱产备考的真实心理落差，撰写实证复盘。",
    },
    {
      id: "bs_parttime_recognition",
      missingCount: 7,
      totalCount: 8,
      title: "非全日制硕士在地方国企与体制内的真实认可度",
      detail:
        "仅 1 条周边评论提及学历门槛，但 7/8 篇回答摘要未区分全日制与非全日制在地方国企定级、落户积分、事业单位招聘中的真实待遇差异。",
      followUpTemplate:
        "【破盲追问】看到大家都在强调名校全日制专硕，但 7/8 篇回答没提到非全日制路径：请问在地方国企、银行或事业单位里，双证非全日制硕士在晋升定级和落户上的真实含金量到底差多少？",
      creatorPromptTemplate:
        "【知乎补白选题】原问题 7/8 高赞未触及「非全日制双证在地方国企/体制内的真实认可度」。建议用真实招聘简章与入职定级案例拆解：哪些岗位明确要求全日制，哪些岗位双证非全即可同等待遇。",
    },
    {
      id: "bs_mental_stoploss",
      missingCount: 8,
      totalCount: 8,
      title: "备考中段心态崩盘与家庭施压的退出止损线",
      detail:
        "8/8 篇回答均按“坚持到底”的理想状态推演，无人给出 9–10 月模考未达线或家庭经济突发变动时，如何无缝切换回秋招/春招的止损时间节点。",
      followUpTemplate:
        "【破盲追问】如果决定先冲一次考研，但到 10 月真题模考离目标线还差 30 分以上，或者家里临时需要工作补贴，有没有过来人分享一下「备考中途切换回秋招/春招」的止损时间线和简历写法？",
      creatorPromptTemplate:
        "【知乎补白选题】全池 8/8 回答缺失「考研中段止损与转回秋招/春招的操作清单」。可重点写清：9 月预报名、10 月模考评估、11 月秋招补录三个关键止损检查点。",
    },
  ],
};

export interface HomeFloatingPrompt {
  id: string;
  text: string;
  targetHref: string;
  ready: boolean;
}

export const HOME_FLOATING_PROMPTS: HomeFloatingPrompt[] = [
  {
    id: "prompt_kaoyan",
    text: "毕业后，考研还是直接工作？",
    targetHref: "/xray/kaoyan_2026",
    ready: true,
  },
  {
    id: "prompt_city",
    text: "普通家庭该留一线还是回老家？",
    targetHref: "/xray/kaoyan_2026",
    ready: false,
  },
  {
    id: "prompt_ai_tool",
    text: "小团队该选哪套 AI 编程工具？",
    targetHref: "/xray/kaoyan_2026",
    ready: false,
  },
  {
    id: "prompt_health",
    text: "长期熬夜吃补剂真有用吗？",
    targetHref: "/xray/kaoyan_2026",
    ready: false,
  },
];

export const HOME_FLAGSHIP_CARD = {
  id: "kaoyan_2026",
  title: "毕业后，考研还是直接工作？",
  hookLine: "1.4 万赞的脱产考研攻略，到底适不适合现在的你？",
  ctaLabel: "立即试试 →",
  targetHref: "/xray/kaoyan_2026",
};

export const HOME_PREVIEW_PILLS = [
  {
    id: "city_tier_choice",
    label: "留一线还是回老家",
    targetHref: "/xray/kaoyan_2026",
  },
  {
    id: "ai_coding_stack",
    label: "AI 编程工具怎么选",
    targetHref: "/xray/kaoyan_2026",
  },
  {
    id: "health_supplement",
    label: "熬夜掉发吃补剂有用吗",
    targetHref: "/xray/kaoyan_2026",
  },
];

export const HOME_CASE_CARDS: HomeCaseCardMeta[] = [
  {
    id: "kaoyan_2026",
    category: "升学",
    title: "毕业后，考研还是直接工作？",
    subtitle: "1.4 万赞的脱产考研攻略，到底适不适合现在的你？",
    sampleNote: "立即试试",
    ready: true,
    targetHref: "/xray/kaoyan_2026",
    sliderPreview: [],
    circuitBreakerCount: 2,
  },
];

export function getXRaySandboxById(id: string): XRaySandboxData | null {
  if (id === FLAGSHIP_KAOYAN_DATA.id) {
    return FLAGSHIP_KAOYAN_DATA;
  }
  return null;
}
