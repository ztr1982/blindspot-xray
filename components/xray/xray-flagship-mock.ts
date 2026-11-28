import {
  AI_CODING_DATA,
  AI_CODING_DATA_EN,
  AI_CODING_FACT_BENCH,
  AI_CODING_FACT_BENCH_EN,
} from "./presets/ai-coding";
import {
  CITY_TIER_DATA,
  CITY_TIER_DATA_EN,
  CITY_TIER_FACT_BENCH,
  CITY_TIER_FACT_BENCH_EN,
} from "./presets/city-tier";
import {
  STAY_UP_LATE_DATA,
  STAY_UP_LATE_DATA_EN,
  STAY_UP_LATE_FACT_BENCH,
  STAY_UP_LATE_FACT_BENCH_EN,
} from "./presets/stay-up-late";
import type {
  FactBenchExternalSource,
  FactBenchResult,
  HomeCaseCardMeta,
  Locale,
  XRaySandboxData,
} from "./xray-types";

export const FLAGSHIP_KAOYAN_DATA: XRaySandboxData = {
  id: "kaoyan_2026",
  questionId: "kaoyan_2026",
  title: "毕业后，考研还是直接工作？",
  questionUrl:
    "https://www.zhihu.com/search?type=content&q=%E6%AF%95%E4%B8%9A%E5%90%8E%EF%BC%8C%E8%80%83%E7%A0%94%E8%BF%98%E6%98%AF%E7%9B%B4%E6%8E%A5%E5%B7%A5%E4%BD%9C%EF%BC%9F",
  updatedAt: "2026-11-26",
  sampleLabel: "8 条知乎公开回答摘要 · 9 个观点",
  questionMode: "binary",
  stances: [
    { id: "kaoyan", label: "偏考研", tone: "positive" },
    { id: "work", label: "偏工作", tone: "caution" },
    { id: "depends", label: "看情况", tone: "neutral" },
  ],
  sliders: [
    {
      id: "axis_0",
      kind: "range",
      label: "考研目标明确度",
      shortLabel: "考研目标",
      levels: ["完全没想清", "有点想法", "方向较明确", "导师都找好了"],
      defaultLevel: 1,
    },
    {
      id: "axis_1",
      kind: "range",
      label: "目标岗位学历门槛",
      shortLabel: "学历门槛",
      levels: ["本科就够", "门槛不高", "部分要求硕士", "硬性硕士起步"],
      defaultLevel: 1,
    },
    {
      id: "axis_2",
      kind: "range",
      label: "当前能拿到的offer水平",
      shortLabel: "offer水平",
      levels: ["基本没有", "勉强及格", "还不错", "很满意"],
      defaultLevel: 1,
    },
    {
      id: "axis_3",
      kind: "choice",
      label: "考研的主要目的",
      shortLabel: "考研目的",
      levels: ["冲学历门槛", "纯科研兴趣", "逃避就业", "跟风观望"],
      defaultLevel: 0,
      defaultChoices: [],
    },
  ],
  nodes: [
  {
    "id": "answer_2098674131663337283",
    "sourceTitle": "本科毕业,把精力放在找工作上面还是考研呢?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "NPDP 产品经理资格证持证人",
    "editTime": 1793142904,
    "stanceId": "kaoyan",
    "shortClaim": "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研",
    "keyPoints": [
      "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研。",
      "总之，一切以有利于考试为前提，不管最后的结果，不要给自己留遗憾，让自己对得起那么多个在图书馆熬夜刷题的日子。"
    ],
    "summary": "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研。\n如果宿舍的干扰太多，有人可能已经拿到offer了，夜夜笙歌，影响到你的备考，你可以考虑暂时搬出去，或者和人换个宿舍。\n总之，一切以有利于考试为前提，不管最后的结果，不要给自己留遗憾，让自己对得起那么多个在图书馆熬夜刷题的日子。\n如果你的考研是迷茫的，本身意向也不是很强烈，或者备考也是三心二意，已经意料到结果不会很好。\n那么建议你可以考虑及时止损了。\n秋招、特别是校招，可以说是越早越好，如果校招没有拿下，等你去社会上，去人才市场找，难道又不是一个量级了。\n会准备考研的同学，一般成绩都不会太差，也就是说在校招的过程你还是可能会有一些优势的。\n当然， 这不是说你就完全放弃考研，而是说你可以抽出一部分精力放在找工作上。\n有人觉得，这样既要又要，可能两边都不讨好，两边都准备不充分。\n这就需要你自己去评估，哪个对你更重要，哪个对你更容易实现了。",
    "url": "https://www.zhihu.com/question/2098301848532825157/answer/2098674131663337283?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "侃大山",
    "voteupCount": 63,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "这个大概是大二大三的时候就应该考虑到问题吧。"
      },
      {
        "stance": "精选评论",
        "snippet": "今年的可能来不及了，先走秋招吧。"
      },
      {
        "stance": "精选评论",
        "snippet": "确实，这个时候考虑要不要考研有点太晚了，还是先找工作吧"
      }
    ],
    "effortScore": 80,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "有明确的方向和目标，甚至导师都找好了"
      }
    ]
  },
  {
    "id": "answer_2098674131663337283_case2",
    "sourceTitle": "本科毕业,把精力放在找工作上面还是考研呢?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "NPDP 产品经理资格证持证人",
    "editTime": 1793142904,
    "stanceId": "work",
    "shortClaim": "本来没计划考研、只是本科找工作难临时起意，个人建议越早就业越好，毕业生越来越多而岗位受AI冲击减少",
    "keyPoints": [
      "其实这不是什么好的决定，如果能就业，我个人还是建议你越早越好，至少在接下来的几年，每年的毕业生越来越多，但是岗位受到AI的冲击，是越来越少。",
      "当下还是尽快去找工作，但是将考研作为一条后路。",
      "然后，给自己设定一个止损期，如果到明年三四月还是没有拿到offer，并且拿到的机会依然非常渺茫，那就要考虑精力的重心要转移了。"
    ],
    "summary": "case2：你一开始没有准备考研\n另一种情况，则是你可能本来没有计划要考研，但是基于当下的就业形势，发现本科找工作太难了。\n三五小伙伴相约，要么考研吧，让子弹飞一会儿，晚一点再就业。\n其实这不是什么好的决定，如果能就业，我个人还是建议你越早越好，至少在接下来的几年，每年的毕业生越来越多，但是岗位受到AI的冲击，是越来越少。\n可以说一步慢、步步慢，你研究生毕业之后，你不知道三年之后是不是更难。\n而且，你这种临时起意的考研，不管是自己想的，还是其他人亲朋好友建议的，我觉得都有点晚了。\n今年的研究生入学考试，你大概率是来不及了。\n如果你优秀到可以裸考，随随便便就能过，那么相信你的能力也不会在秋招中拿不到offer。\n不要小看考研的难度和压力，如果真的有意向，你可以备考明年的。\n当下还是尽快去找工作，但是将考研作为一条后路。\n可以有一个优先级和侧重点。\n当下，还是全心投入在找工作上，但是可以偶尔了解一下考研的信息，刚好这一届你的同学们考研，你可以打听到一些资讯，\n当然，他们可能也有人要明年二战的，你完全可以加入他们。\n然后，给自己设定一个止损期，如果到明年三四月还是没有拿到offer，并且拿到的机会依然非常渺茫，那就要考虑精力的重心要转移了。\n三四月份备考理论上已经有点晚了，不能再往后拖了。",
    "url": "https://www.zhihu.com/question/2098301848532825157/answer/2098674131663337283?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "侃大山",
    "voteupCount": 63,
    "selectedComments": [],
    "effortScore": 44,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "你可能本来没有计划要考研，但是基于当下的就业形势，发现本科找工作太难了"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "你这种临时起意的考研，不管是自己想的，还是其他人亲朋好友建议的，我觉得都有点晚了"
      }
    ]
  },
  {
    "id": "answer_2101209289151070468",
    "sourceTitle": "马上毕业了,考研重要还是找工作重要?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "法律职业资格证持证人",
    "editTime": 1793747333,
    "stanceId": "kaoyan",
    "shortClaim": "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
    "keyPoints": [
      "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛。",
      "在这种情况下，考研显然比找工作重要，你需要静下心来认真准备考研，不要三心二意，想着边学习边找工作，最后两边都落空。",
      "与此同时，你也必须清醒地知道，读研与马上工作相比 ，需要支付更多的时间成本和金钱，但你换来的只是一个机会，能不能获得你所青睐的工作，还是一个未知数。"
    ],
    "summary": "后来几次关键的提拔机会，Z也得益于年龄优势 —— 像他这样一毕业就进体制的年轻干部，本就不多。那个时候，F很羡慕Z，觉得自己的硕士白读了。\n当然，F的硕士学历其实也没有白费。她后来考上了博士，再后来辞去体制内工作，去高校当了老师，每天读书搞研究，过上了另外一种生活。这次，Z又开始羡慕起F来。\nF和Z毕业时，就走了两条不同的路，Z选择了先工作，F选择了先考研。\n要说哪条路更好，说实话，都挺好，但或许也都有遗憾。\n所以，不要纠结于“考研”和“找工作”哪个更重要，而是问问自己内心：\n考研，是为了获得更好的就业筹码，还是单纯逃避就业压力？如果落榜，能不能承受随之而来的经济负担与心理落差？\n直接工作，是已经想清楚了职业发展路径，还是不想承受备考的辛苦？能不能接纳本科起步相对不高的现实？\n如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛。\n本科就算能勉强进去，也很难接触核心业务，发展空间和待遇都不会太理想。\n在这种情况下，考研显然比找工作重要，你需要静下心来认真准备考研，不要三心二意，想着边学习边找工作，最后两边都落空。\n与此同时，你也必须清醒地知道，读研与马上工作相比 ，需要支付更多的时间成本和金钱，但你换来的只是一个机会，能不能获得你所青睐的工作，还是一个未知数。",
    "url": "https://www.zhihu.com/question/2098518930415473125/answer/2101209289151070468?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "一头想飞的猪",
    "voteupCount": 64,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "这个真的看个人选择啊。选择了就不要后悔。"
      },
      {
        "stance": "精选评论",
        "snippet": "有的人考研是为了躲避就业，可能不是真想读个研究生，所以到时候又会有很多问题了。"
      }
    ],
    "effortScore": 76,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "考研，是为了获得更好的就业筹码，还是单纯逃避就业压力？"
      }
    ]
  },
  {
    "id": "answer_2480625928",
    "sourceTitle": "毕业后是找工作还是继续考研?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "考研话题下的优秀答主",
    "editTime": 1758904572,
    "stanceId": "kaoyan",
    "shortClaim": "如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益",
    "keyPoints": [
      "能进入一些有学历门槛有要求的岗位，在很多行业领域里，研究生和本科生的起点和定位就是不一样的，即使是同一个岗位，可能公司和领导眼中对你的期待也是不同的，就像在公务员里，硕士学历相对本科学历确实有更多的升职机会。",
      "如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益，读研带来的专业、理论和视野方面的提升都会很大",
      "如果你想从事的是“技术性不强而且人数众多”的专业，比如销售、市场相关的工作，那么直接工作或许是最好的选择。"
    ],
    "summary": "2. 能进入一些有学历门槛有要求的岗位，在很多行业领域里，研究生和本科生的起点和定位就是不一样的，即使是同一个岗位，可能公司和领导眼中对你的期待也是不同的，就像在公务员里，硕士学历相对本科学历确实有更多的升职机会。\n3. 因为你的选择少了，所以反而会加专注。一个人的成长与发展，时间通常都会很长，至少也是十年的时间。如果我们把职业生涯拉长到三十年去看，对于任何一个方向，在二十多岁的年华中，都只是刚刚开始，多三年少三年差别不大，你所能到达的高度，最终取决于你的专注程度。\n其实一个人的成长与发展，时间通常都会很长，至少也是三五十年的时间，如果我们把职业生涯拉长到三十年去看，那么开始的两三年带来的差异其实有点微乎其微。而且读研也不仅仅是多了一个学历而已，读研阶段对许多知识的学习、实践体系的锻炼以及其他事物的见闻，对个人的思维方式提升也是有帮助的。\n而到底要不要考研，归根结底还是要看你的专业是什么，以及你未来想从事的行业与对自己的定位，要具体问题具体分析。虽然大多数人的论点一直是“考研真香”，但我们不能忽略一个问题：那就是研究生与本科之间固然存在差距，但不同专业/行业的区别可能更大。\n如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益，读研带来的专业、理论和视野方面的提升都会很大，相信已经处在行业中的同学们能够最直观地感受到行业对于学历的需求。其次，如果身处互联网运营、市场等技术性不强但竞争人数众多的热门行业，那么硕士文凭也可能是突出重围、向上进阶的敲门砖。\n如果你想从事的是“技术性不强而且人数众多”的专业，比如销售、市场相关的工作，那么直接工作或许是最好的选择。\n因为去读研不仅会错失一些机会，还可能会因为学校教授与市场的脱节，从而导致所学的东西在毕业后可能用不上，那时候就真的得不偿失了，真的知识多了一个学位而已。",
    "url": "https://www.zhihu.com/question/532126074/answer/2480625928?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "严徒",
    "voteupCount": 76,
    "selectedComments": [],
    "effortScore": 72,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "能进入一些有学历门槛有要求的岗位，在很多行业领域里，研究生和本科生的起点和定位就是不一样的"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益"
      }
    ]
  },
  {
    "id": "answer_1977741970",
    "sourceTitle": "大学毕业直接考研,和工作几年之后再考研有什么区别?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1754998676,
    "stanceId": "work",
    "shortClaim": "如果您认为自己有能力在工作几年之后依然能够考上研究生的话，那么一定要先工作再考研",
    "keyPoints": [
      "先说结论：如果您认为自己有能力在工作几年之后依然能够考上研究生的话，那么一定要先工作再考研。",
      "知道学习这些知识对于未来应该会有某种作用，但是不知道到底有什么实际的作用，目前之所以这么努力最直接的原因就是为了考试成绩，这种迷茫所带来的是时间和教育资源的浪费"
    ],
    "summary": "先说结论：如果您认为自己有能力在工作几年之后依然能够考上研究生的话，那么一定要先工作再考研。\n我是五院四系法学本科毕业的，虽然这个专业和学校都是我自己选择的，但是说实话，完全不知道学这些有什么用，我相信不少人在大学时期就和我有一样的困惑了，知道学习这些知识对于未来应该会有某种作用，但是不知道到底有什么实际的作用，目前之所以这么努力最直接的原因就是为了考试成绩，这种迷茫所带来的是时间和教育资源的浪费，而造成这种现象的原因就要提到高考之前的应试教育了。\n由于我国的国情原因，我国的的教育资源，主要是放在大学阶段，而小学到高中阶段其实就是走的产品标准化路线——用最小的成本去获得最大的效益。\n把孩子的个性抹杀，并告诉他们，只有考试好，才有好未来，但是实际上这种逻辑仅仅适用于高考前，我们可以看到高考前对于学生的评价思维也是线性的，孩子的上升路径也是线性的。\n但是一旦上了大学，由于绝大多数父母没有能力认识到大学和高考之前的教育是完全两个概念，而且学生本人也形成了思维固化，最终导致学生依然以这种线性思维去过大学生活，很多学生得了空心病，找不到学习的意义感，最终只能终日在寝室里打游戏，混文凭，殊不知大学录取通知书仅仅是一张健身卡，想要让自己获得足够的成长，必须要像在健身房里挥汗如雨一样地去锻炼自己才可以，而且这种锻炼是多方面的，如果还是以线性思维去对待大学提供的多维立体的资源供给，最终导致的就是把大学当成高四去读，这无疑对于国家教育资源和和个人的时间造成了巨大的浪费。",
    "url": "https://www.zhihu.com/question/322820610/answer/1977741970?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "蓝海商学院",
    "voteupCount": 89,
    "selectedComments": [],
    "effortScore": 46,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "完全不知道学这些有什么用，我相信不少人在大学时期就和我有一样的困惑了"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          2,
          3
        ],
        "minLevel": 0,
        "evidence": "目前之所以这么努力最直接的原因就是为了考试成绩，这种迷茫所带来的是时间和教育资源的浪费"
      }
    ]
  },
  {
    "id": "answer_2102327885138749393",
    "sourceTitle": "马上毕业了,考研重要还是找工作重要?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "法律职业资格证持证人",
    "editTime": 1794014027,
    "stanceId": "work",
    "shortClaim": "有些专业，经验远比一纸学历值钱",
    "keyPoints": [
      "读研只是延后就业，不是躲开就业。",
      "有些专业，经验远比一纸学历值钱。像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快。",
      "如果能拿到一份还不错的 offer，踏踏实实沉淀，几年下来，未必比读完研的同学差。"
    ],
    "summary": "但还有很大一部分人，选择考研只是在逃避。 不知道自己能做什么，害怕面试、害怕进入社会，看着室友都在备考，干脆跟着一起报名。说白了，就是用考研推迟两、三年面对就业。这种状态其实很危险。备考的时候很容易松懈，上岸概率本就不高；一旦最后落榜，秋招黄金时间也过去了，两手空空，焦虑只会翻倍。读研只是延后就业，不是躲开就业。\n再说说直接工作这条路。 有些专业，经验远比一纸学历值钱。像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快。如果能拿到一份还不错的 offer，踏踏实实沉淀，几年下来，未必比读完研的同学差。而且工作之后，如果后面发现学历不够用，还有非全日制研究生这条路可以补。\n但直接工作也不是一劳永逸。 不少同学仓促签了一份工作，只是为了有个着落，岗位没有成长性，自己也不喜欢。干半年就想跑路，反复跳槽，反而浪费了最宝贵的应届生身份。还有一些行业，越往上走学历限制越明显，本科起步，后续晋升会遇到天花板，这点也要提前想清楚。\n身边也有不少人尝试双线并行：一边参加秋招投简历，一边准备考研。\n这个方案看起来是保底神器，进可读研退可上班。\n可它的代价很少有人提前说清楚。\n备考本身就需要高度专注，面试、笔试、跑宣讲会又会持续打乱节奏。",
    "url": "https://www.zhihu.com/question/2098518930415473125/answer/2102327885138749393?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "不严肃的导员",
    "voteupCount": 9,
    "selectedComments": [],
    "effortScore": 42,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "如果能拿到一份还不错的 offer，踏踏实实沉淀，几年下来，未必比读完研的同学差"
      }
    ]
  },
  {
    "id": "answer_2060350543772623189",
    "sourceTitle": "对于应届毕业生来说,考研和直接就业哪个是更好的选择?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "注册公用设备工程师资格证持证人",
    "editTime": 1784005849,
    "stanceId": "work",
    "shortClaim": "但进入新兴产业运营、销售等更看重作品和经验的岗位，无需进行应用科学研究，有机会就直接选择就业",
    "keyPoints": [
      "家庭如果不能支撑毕业生考研，那没啥说的，直接就业。",
      "但进入新兴产业运营、销售等更看重作品和经验的岗位，无需进行应用科学研究，有机会就直接选择就业，三年工作经历带来的薪资涨幅，高于读研后的起薪",
      "如果毕业进入的是新兴产业，并且希望进入研发（比如说算法、高校、研究所）岗位，直接考研，否则连敲门砖都不具备。"
    ],
    "summary": "家庭如果不能支撑毕业生考研，那没啥说的，直接就业。\n家庭资源如果能支撑毕业生本科就业，并且还能把路打通，直接就业。\n如果是建筑行业或房地产行业，根据我个人的经验，绝大部分研究生学历属于大材小用，本科生足够，甚至专科入行也没问题，真的需要研究生的，还是少量的科研院所。\n对于传统制造业，十五五规划要求升级，以前传统制造业因为卷，效率基本达到了极限，现在还想升级的话，大概两方面，一是通过AI赋能，一是通过科技突破升级；如果希望进入这两个岗位，读研将来的路会更宽，毕竟都牵涉到研发性质。\n如果毕业进入的是新兴产业，并且希望进入研发（比如说算法、高校、研究所）岗位，直接考研，否则连敲门砖都不具备。\n加快新一代信息技术、新能源、新材料、智能网联新能源汽车、机器人、生物医药、高端装备、航空航天等战略性新兴产业发展，因地制宜建设各具特色、优势互补的战略性新兴产业集群，着力打造一批成长潜力大、技术含量高、渗透领域广的新兴支柱产业。\n但进入新兴产业运营、销售等更看重作品和经验的岗位，无需进行应用科学研究，有机会就直接选择就业，三年工作经历带来的薪资涨幅，高于读研后的起薪；并且占住坑位，本科同学读完研后，可能都得跟着自己混。\n这个无论是房地产行业，还是其他制造业或者连锁企业，都有先例的；我有一些同事，本科同时毕业，有的直接就业，有的读研，后面读研的在挺长一段时间，都无法追上本科同学，因为坑位被人占领了，而研究生所学，在工作中的用处并不大。\n我一个同事的女儿，意大利本科平面设计留学，回国后赶上了好时机，直接就业，并且坑位还挺好；而她工作三年后，哪怕名校研究生毕业，也得排队，很多连入门的机会都没有。\n对于前瞻未来产业：\n瞄准引领未来发展重点领域，构建未来产业全链条培育体系，推动量子科技、生物制造、氢能和核聚变能、脑机接口、具身智能、第六代移动通信等成为新的经济增长点。\n因为现在还处于突破和培育阶段，主要还是集中在研发领域，工程应用暂时规模有限，尽量选择考研，考研不耽误事，并且将来进入研发的机会更多。\n从十五五规划开始，国家鼓励人才的方向已经变了，以前是赚钱，谁赚钱快，谁解决的就业多，谁是英雄；以后，大概率是谁科技研发突破谁是英雄，谁能突破欧美封锁的科技卡点谁是英雄，谁高附加值产业发展越快谁是英雄，谁创造的人均GDP（人均收入）越高谁是英雄。",
    "url": "https://www.zhihu.com/question/2059956984875693773/answer/2060350543772623189?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "明朝扁舟",
    "voteupCount": 9,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "看家庭经济条件，看自己的专业需求"
      },
      {
        "stance": "精选评论",
        "snippet": "更加自己家庭实力及市场需求考虑吧！"
      }
    ],
    "effortScore": 36,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "绝大部分研究生学历属于大材小用，本科生足够，甚至专科入行也没问题"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "有机会就直接选择就业，三年工作经历带来的薪资涨幅，高于读研后的起薪"
      }
    ]
  },
  {
    "id": "answer_2099952513378271898",
    "sourceTitle": "马上毕业了,考研重要还是找工作重要?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1793447946,
    "stanceId": "depends",
    "shortClaim": "选哪条路都可以，前提是——选之前想好了，选了就走到底，不拿另一条路当退路",
    "keyPoints": [
      "选择比徘徊好，但选择不能随机。选哪条路都可以，前提是——选之前想好了，选了就走到底，不拿另一条路当退路。",
      "真正想考研的，大三就起来了。单词背了，专业课过了，真题刷穿了，方向早定了，心无旁骛。",
      "到大四秋招过半还在\"考研还是就业\"两头晃的，别骗自己了。你不是选方向，你是用\"考研\"这层壳，挡住求职市场第一次可能的拒绝。"
    ],
    "summary": "・多数人听过这个成语，也知道它浅层的意思：岔路多，羊容易丢。\n・深一层：找羊的人面对无数岔路，不知道往哪走，迷茫、焦虑。\n・甚至还有一层告诫的意思：少往有岔道的路上走，免得走错了路。\n但我详细翻了典故出处才发现——我们只学了上半句，没学下半句。\n《列子·说符》：大道以多歧亡羊，学者以多方丧生。\n前半句\"歧路亡羊\"人人都会用，后半句\"多方丧生\"几乎没人听过。\n完整的典故应该是这样的：\n有岔路的大道上，容易走丢羊（代表目标）。\n想的太多的人，结果往往一事无成，所有的想法都一场空。\n当我们走到分叉路口的时候，多数人能想到的最\"积极\"的做法是：先选一条路走，走不通再换另一条。\n听起来比站在原地强——起码在行动嘛。\n但这个方法，看似有效，实则最坑。\n因为\"走不通再换\"这五个字，它让你在选的那一刻就没打算负责。\n你不是经过深思熟虑后选定了这条路，你是抱着\"先试试、不行再说\"的心态迈的腿。\n一旦遇到挫折——投了几次没回音、面了两轮被pass——你马上心安理得地告诉自己：这条路不行，换一条吧。\n于是你从求职换到考研，从考研换到考公，从考公又换回求职。\n每换一次，你都有充足的理由：\"我试过了，不适合。\"\n但真相是，你哪条路都没真正走到底过。\n选择比徘徊好，但选择不能随机。选哪条路都可以，前提是——选之前想好了，选了就走到底，不拿另一条路当退路。\n放到现在，每年秋招季，我都看见一群\"现代版追羊人\"。\n表面上，纠结考研还是找工作？\n可你扒开看——考研的门票，他没拿。单词没背几页，真题没刷一套，大三没准备，大四秋招过半还在\"我要不要考研\"之间反复横跳。\n工作的offer，他也没拿。简历投了不到十家，面试挂了两次就关了招聘app，再也不打开。\n手里既没有鱼，也没有熊掌，却在岔路口很认真地问：\"我到底该舍谁取谁？\"\n这不是选择。这是用\"我还在思考人生方向\"的姿势，掩盖\"我根本没敢下场\"。\n真正想考研的，大三就起来了。单词背了，专业课过了，真题刷穿了，方向早定了，心无旁骛。\n到大四秋招过半还在\"考研还是就业\"两头晃的，别骗自己了。你不是选方向，你是用\"考研\"这层壳，挡住求职市场第一次可能的拒绝。\n投几次没回音，面两轮被pass，就缩回书桌前说\"那我先考个研\"。",
    "url": "https://www.zhihu.com/question/2098518930415473125/answer/2099952513378271898?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "Arci",
    "voteupCount": 294,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "太扎心了，好多人站在岔路口直接搭起帐篷，一年年耗过去，最后才发现自己连第一步都没真正迈出去。选一条路沉下心走到底，比在路口反复横跳有用一万倍。"
      },
      {
        "stance": "精选评论",
        "snippet": "其实未来是很难预测的，没有人知道这条路通往哪里，计划往往赶不上变化。路更多时候不是算出来的，而是走出来的。遇到问题、解决问题、总结经验、带着这些经验继续上路。可能，在自己能力范围之内做到最好，对于个人来说，应该算是最优解吧[思考]"
      },
      {
        "stance": "精选评论",
        "snippet": "硬币的两面，以结果定原因，失败了怎么都是错的。\n多次跳槽转行，最后成功，就是多面手/百宝全书，抓住机遇，机会留给有准备的人，能力强的人做什么都能成，失败了就是你口中的岐路亡羊。\n专攻一点，成功了，就是你说的都对，符合你主张的预期，失败了，就是固执死板，不见棺材不落泪，不撞南墙不回头，非要在一棵树上吊死。\n人就是一张嘴两层皮，翻过来翻过去都能说，文人有笔如刀，放大了这点。"
      }
    ],
    "commentNuanceIndices": [1, 2],
    "effortScore": 60,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "真正想考研的，大三就起来了。单词背了，专业课过了，真题刷穿了，方向早定了，心无旁骛"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "你不是选方向，你是用\"考研\"这层壳，挡住求职市场第一次可能的拒绝"
      }
    ]
  },
  {
    "id": "answer_2103097272439522343",
    "sourceTitle": "马上毕业了,考研重要还是找工作重要?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1794197463,
    "stanceId": "depends",
    "shortClaim": "读研意味着未来几年继续遵循学术的逻辑，工作则意味着直接进入商业的逻辑",
    "keyPoints": [
      "考研or工作，本质上是这两种思维方式的抉择，",
      "读研意味着未来几年继续遵循学术的逻辑，工作则意味着直接进入商业的逻辑，",
      "在不了解具体情况（专业、成绩、市场份额）的前提下，给建议并没有意义，只能把两种逻辑解释清楚，题主得根据自身情况做出选择。"
    ],
    "summary": "特点是，不关心市场动向，不涉及重大利益，人际关系相对纯粹，只求扩展人类知识边界。\n商业的目标则是盈利，像芯片，一种新产品能够被客户接受，完成推广，根本原因就是节省成本，\n新产品抢占市场，是创造性破坏的过程，买卖双方都能赚钱，才能推进。\n你的新点子层出不穷，写了一大堆论文，如果不能实现成果转化，不能落地为可以盈利的产品，仍然不符合商业的逻辑。\n换言之，商业是从1到100的工作。\n我们往往以为，从0到1意味着创新，是更加困难、更值得骄傲的工作，\n其实在现实世界里，从1到100，才是更加复杂、更加困难的工作，\n因为你需要协调成百上千的人力资源，需要平衡参与方的利益，需要通过制度设计，构建一套庞大的协作体系，\n一旦涉及到人，复杂程度指数上升。\n开发一款芯片，并不追求前人所未见，而是要求符合市场需求、产品可靠性过关，要求成本符合预期，\n批量生产需要成百上千人合作，所涉利益太大，争斗在所难免，\n特点是，追逐市场动向，涉及重大利益，人际关系相对残酷。\n考研or工作，本质上是这两种思维方式的抉择，\n读研意味着未来几年继续遵循学术的逻辑，工作则意味着直接进入商业的逻辑，\n在不了解具体情况（专业、成绩、市场份额）的前提下，给建议并没有意义，只能把两种逻辑解释清楚，题主得根据自身情况做出选择。",
    "url": "https://www.zhihu.com/question/2098518930415473125/answer/2103097272439522343?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "晏北",
    "voteupCount": 96,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "赞同晏北老师的观点，尽早了解商业运营规则对个人发展更好"
      },
      {
        "stance": "精选评论",
        "snippet": "何必说的这么绝对，大部分人还是能建立终身学习制度，将这两种逻辑并行"
      },
      {
        "stance": "精选评论",
        "snippet": "没有度量标准怎么比较？是靠感觉吗？"
      }
    ],
    "commentNuanceIndices": [1],
    "effortScore": 55,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "不关心市场动向，不涉及重大利益，人际关系相对纯粹，只求扩展人类知识边界"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "如果不能实现成果转化，不能落地为可以盈利的产品，仍然不符合商业的逻辑"
      }
    ]
  }
],
  xrayHooks: [],
  blindSpots: [
    {
      id: "missing_axis_0",
      missingCount: 5,
      totalCount: 8,
      title: "考研目标明确度还需要更多说明",
      detail: "多数摘要未展开目标明确度门槛，不代表原回答未讨论。",
      followUpTemplate:
        "关于「毕业后，考研还是直接工作？」，能否进一步说明「考研目标明确度」会怎样影响选择？希望补充具体适用条件和可核验的依据。",
      creatorPromptTemplate:
        "围绕「毕业后，考研还是直接工作？」补充「考研目标明确度」这一角度：请区分不同现实条件，引用可核验的资料，并注明经验的适用范围。",
    },
    {
      id: "missing_axis_2",
      missingCount: 5,
      totalCount: 8,
      title: "当前能拿到的offer水平还需要更多说明",
      detail: "多数摘要未细说 offer 门槛，不代表原回答未讨论。",
      followUpTemplate:
        "关于「毕业后，考研还是直接工作？」，能否进一步说明「当前能拿到的offer水平」会怎样影响选择？希望补充具体适用条件和可核验的依据。",
      creatorPromptTemplate:
        "围绕「毕业后，考研还是直接工作？」补充「当前能拿到的offer水平」这一角度：请区分不同现实条件，引用可核验的资料，并注明经验的适用范围。",
    },
    {
      id: "missing_axis_1",
      missingCount: 3,
      totalCount: 8,
      title: "目标岗位学历门槛还需要更多说明",
      detail: "部分摘要未细拆细分岗位的学历门槛，不代表原回答未讨论。",
      followUpTemplate:
        "关于「毕业后，考研还是直接工作？」，能否进一步说明「目标岗位学历门槛」会怎样影响选择？希望补充具体适用条件和可核验的依据。",
      creatorPromptTemplate:
        "围绕「毕业后，考研还是直接工作？」补充「目标岗位学历门槛」这一角度：请区分不同现实条件，引用可核验的资料，并注明经验的适用范围。",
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
    targetHref: "/xray/city_tier_2026",
    ready: true,
  },
  {
    id: "prompt_ai_tool",
    text: "小团队该选哪套 AI 编程工具？",
    targetHref: "/xray/ai_coding_2026",
    ready: true,
  },
  {
    id: "prompt_health",
    text: "长期熬夜有什么补救方法？",
    targetHref: "/xray/stay_up_late_2026",
    ready: true,
  },
];

export const HOME_FLAGSHIP_CARD = {
  id: "kaoyan_2026",
  title: "毕业后，考研还是直接工作？",
  hookLine: "考研与直接就业的知乎建议各说各话，调一下你的真实情况看哪条真适合你",
  ctaLabel: "立即试试 →",
  targetHref: "/xray/kaoyan_2026",
};

export const HOME_PREVIEW_PILLS = [
  {
    id: "city_tier_choice",
    label: "留一线还是回老家",
    targetHref: "/xray/city_tier_2026",
  },
  {
    id: "ai_coding_stack",
    label: "AI 编程工具怎么选",
    targetHref: "/xray/ai_coding_2026",
  },
  {
    id: "health_supplement",
    label: "长期熬夜怎么补救",
    targetHref: "/xray/stay_up_late_2026",
  },
];

export const HOME_CASE_CARDS: HomeCaseCardMeta[] = [
  {
    id: "kaoyan_2026",
    category: "升学",
    title: "毕业后，考研还是直接工作？",
    subtitle: "考研与直接就业的知乎建议各说各话，调一下你的真实情况看哪条真适合你",
    sampleNote: "立即试试",
    ready: true,
    targetHref: "/xray/kaoyan_2026",
    sliderPreview: [],
    circuitBreakerCount: 0,
  },
];

export function isPresetSandboxId(id: string): boolean {
  return (
    id === FLAGSHIP_KAOYAN_DATA.id ||
    id === CITY_TIER_DATA.id ||
    id === AI_CODING_DATA.id ||
    id === STAY_UP_LATE_DATA.id
  );
}

export function getXRaySandboxById(id: string): XRaySandboxData | null {
  if (id === FLAGSHIP_KAOYAN_DATA.id) return FLAGSHIP_KAOYAN_DATA;
  if (id === CITY_TIER_DATA.id) return CITY_TIER_DATA;
  if (id === AI_CODING_DATA.id) return AI_CODING_DATA;
  if (id === STAY_UP_LATE_DATA.id) return STAY_UP_LATE_DATA;
  return null;
}

const EN_DISPLAY_CLAIMS: Record<string, string> = {
  "answer_2098674131663337283": "If you already have a clear grad school target—even an advisor lined up—go all-in on the exam.",
  "answer_2098674131663337283_case2": "If you had no prior grad-school plan and are only reacting to a tough job market, enter recruiting early as graduate supply rises.",
  "answer_2101209289151070468": "For research, academia, top tech, or central agencies, a Master's is a hard entry requirement.",
  "answer_2480625928": "In specialized fields like data analysis or law, a Master's degree elevates your starting tier and career trajectory.",
  "answer_1977741970": "If you are unsure why you study and can still pass the exam later, work first before pursuing grad school.",
  "answer_2102327885138749393": "In hands-on roles like dev, design, and ops, entering early to build projects and networks beats a degree.",
  "answer_2060350543772623189": "For practical or non-R&D roles—or when family budget is tight—work early to lock in experience and salary growth.",
  "answer_2099952513378271898": "Either path works if you commit early and go all-in—never use grad school to dodge job rejections.",
  "answer_2103097272439522343": "Grad school follows academic discovery (0→1), while working enters commercial execution (1→100)—pick by fit."
};

export const FLAGSHIP_KAOYAN_DATA_EN: XRaySandboxData = {
  ...FLAGSHIP_KAOYAN_DATA,
  questionMode: "binary",
  title: "Grad school or work right after graduation?",
  sampleLabel: "8 public Zhihu answer summaries · 9 viewpoints",
  stances: [
    { id: "kaoyan", label: "Leans Grad School", tone: "positive" },
    { id: "work", label: "Leans Working", tone: "caution" },
    { id: "depends", label: "It Depends", tone: "neutral" },
  ],
  sliders: [
    {
      id: "axis_0",
      kind: "range",
      label: "Grad School Goal Clarity",
      shortLabel: "Goal Clarity",
      levels: ["Unclear", "Some idea", "Clear target", "Advisor lined up"],
      defaultLevel: 1,
    },
    {
      id: "axis_1",
      kind: "range",
      label: "Target Role Degree Bar",
      shortLabel: "Degree Bar",
      levels: ["Bachelor suffices", "Low bar", "Some prefer Master's", "Master's required"],
      defaultLevel: 1,
    },
    {
      id: "axis_2",
      kind: "range",
      label: "Current Job Offer Level",
      shortLabel: "Offer Level",
      levels: ["No offers yet", "Passable", "Solid offer", "Great offer"],
      defaultLevel: 1,
    },
    {
      id: "axis_3",
      kind: "choice",
      label: "Main Reason for Grad School",
      shortLabel: "Main Goal",
      levels: ["Meet degree bar", "Pure research", "Delay job hunt", "Following peers"],
      defaultLevel: 0,
      defaultChoices: [],
    },
  ],
  nodes: FLAGSHIP_KAOYAN_DATA.nodes.map((node) => ({
    ...node,
    displayClaim: EN_DISPLAY_CLAIMS[node.id] ?? node.shortClaim,
  })),
  blindSpots: [
    {
      id: "missing_axis_0",
      missingCount: 5,
      totalCount: 8,
      title: "Grad School Goal Clarity needs more context",
      detail:
        "Most summaries omit goal-clarity conditions; original answers may still discuss them.",
      followUpTemplate:
        "On 'Grad school or work right after graduation?', how does having a clear target vs. still exploring change the trade-off? Looking for specific conditions and real examples.",
      creatorPromptTemplate:
        "Writing prompt: address the gap on 'Grad School Goal Clarity' for grad school vs. work—compare concrete timelines and verifiable outcomes for clear vs. undecided applicants.",
    },
    {
      id: "missing_axis_2",
      missingCount: 5,
      totalCount: 8,
      title: "Current Job Offer Level needs more context",
      detail:
        "Most summaries omit concrete offer benchmarks; original answers may still discuss them.",
      followUpTemplate:
        "On 'Grad school or work right after graduation?', how good does an entry-level offer need to be before working directly beats spending 3 years on a Master's?",
      creatorPromptTemplate:
        "Writing prompt: break down how concrete job offer quality (pay, growth, company tier) shifts the grad school vs. work decision.",
    },
    {
      id: "missing_axis_1",
      missingCount: 3,
      totalCount: 8,
      title: "Target Role Degree Bar needs more context",
      detail:
        "Some summaries omit specific role degree cutoffs; original answers may still discuss them.",
      followUpTemplate:
        "On 'Grad school or work right after graduation?', which specific roles actually enforce a hard Master's cutoff versus hiring Bachelor's grads?",
      creatorPromptTemplate:
        "Writing prompt: map concrete degree bars across sectors (R&D, SOEs, tech, ops) for grad school vs. working directly.",
    },
  ],
};

export const HOME_FLOATING_PROMPTS_EN: HomeFloatingPrompt[] = [
  {
    id: "prompt_kaoyan",
    text: "Grad school or work right after graduation?",
    targetHref: "/xray/kaoyan_2026",
    ready: true,
  },
  {
    id: "prompt_city",
    text: "Stay in a Tier-1 city or return to my hometown?",
    targetHref: "/xray/city_tier_2026",
    ready: true,
  },
  {
    id: "prompt_ai_tool",
    text: "Which AI coding tools should a small team pick?",
    targetHref: "/xray/ai_coding_2026",
    ready: true,
  },
  {
    id: "prompt_health",
    text: "How to recover from staying up late frequently?",
    targetHref: "/xray/stay_up_late_2026",
    ready: true,
  },
];

export const HOME_FLAGSHIP_CARD_EN = {
  id: "kaoyan_2026",
  title: "Grad school or work right after graduation?",
  hookLine:
    "Conflicting Zhihu advice on grad school vs. working—adjust your real situation to see what actually fits.",
  ctaLabel: "Try it now →",
  targetHref: "/xray/kaoyan_2026",
};

export const HOME_PREVIEW_PILLS_EN = [
  {
    id: "city_tier_choice",
    label: "Tier-1 city vs. hometown",
    targetHref: "/xray/city_tier_2026",
  },
  {
    id: "ai_coding_stack",
    label: "Picking AI coding tools",
    targetHref: "/xray/ai_coding_2026",
  },
  {
    id: "health_supplement",
    label: "Late-night recovery tips",
    targetHref: "/xray/stay_up_late_2026",
  },
];

const FLAGSHIP_KAOYAN_ALIASES: ReadonlyArray<string> = [
  "毕业后考研还是直接工作",
  "毕业后考研还是找工作",
  "考研还是直接工作",
  "毕业后是考研还是直接工作",
  "毕业后是考研还是找工作",
  "毕业后是去考研还是去工作",
  "毕业后去考研还是去工作",
  "毕业后去考研还是直接工作",
  "毕业后考研还是工作",
  "本科毕业考研还是直接工作",
  "本科毕业是去考研还是去工作",
  "大学毕业考研还是工作",
  "大学毕业是考研还是工作",
  "本科毕业考研还是工作",
  "本科毕业考研还是找工作",
  "毕业考研还是工作",
  "毕业考研还是就业",
  "先考研还是先工作",
  "大四考研还是工作",
  "读研还是直接工作",
  "考研还是就业",
  "gradschoolorworkrightaftergraduation",
  "kaoyan2026",
];

const FLAGSHIP_KAOYAN_GENERIC_REGEX =
  /^(?:(?:大学生?|本科生?|应届生?|大三大四|大四|马上|今年)?(?:毕业以?后?)?(?:到底|究竟|应该|该)?(?:是)?(?:去|先|选择)?)(?:考研|读研|考研究生)(?:好还是|还是|或者|or)(?:去|直接|先|选择)?(?:工作|找工作|就业|上班)(?:好|更好|更值|更合适|重要)?$/;

const CITY_TIER_ALIASES: ReadonlyArray<string> = [
  "普通家庭该留一线还是回老家",
  "留一线还是回老家",
  "留在一线还是回老家",
  "留在大城市还是回老家",
  "留北上广还是回老家",
  "留一线还是回二线",
  "stayinatier1cityorreturntomyhometown",
  "tier1cityvshometown",
  "citytier2026",
];

const CITY_TIER_GENERIC_REGEX =
  /^(?:(?:普通家庭|普通人|应届生?|大学生?|本科生?|毕业以?后?)?(?:到底|究竟|应该|该)?(?:是)?)(?:留(?:在)?|去|选)(?:一线(?:城市)?|大城市|北上广深?)(?:打拼|发展|工作)?(?:好还是|还是|或者|or)(?:回(?:到)?)(?:老家|家乡|小城(?:市)?|二三?线(?:城市)?|三四线(?:城市)?)(?:发展|工作)?(?:好|更好|更划算|更明智|更合适)?$/;

const AI_CODING_ALIASES: ReadonlyArray<string> = [
  "小团队该选哪套ai编程工具",
  "ai编程工具怎么选",
  "ai编程工具选哪个",
  "ai编程工具推荐",
  "claudecodecursortrae究竟谁最强",
  "cursor和claudecode怎么选",
  "claudecode和cursor怎么选",
  "whichaicodingtoolsshouldasmallteampick",
  "pickingaicodingtools",
  "aicoding2026",
];

const AI_CODING_GENERIC_REGEX =
  /^(?:(?:小团队|初创团队|开发团队|个人(?:开发者)?|程序员)?(?:到底|究竟|应该|该)?)(?:选哪(?:套|个|款)|怎么选(?:择|搭配)?|如何选(?:择|搭配)?|推荐哪(?:套|个|款))?ai(?:编程|代码|写代码|开发)(?:工具|助手|ide)(?:怎么选(?:择|搭配)?|如何选(?:择|搭配)?|选哪(?:套|个|款)|哪个好|哪套好|推荐|对比|横评)?$/;

const STAY_UP_LATE_ALIASES: ReadonlyArray<string> = [
  "长期熬夜有什么补救方法",
  "长期熬夜怎么补救",
  "经常熬夜怎么补救",
  "熬夜有什么补救方法",
  "熬夜怎么补救",
  "熬夜以后如何补救",
  "熬夜通宵后如何快速恢复",
  "熬夜之后怎么恢复最快",
  "熬夜补觉有用吗",
  "howtorecoverfromstayinguplatefrequently",
  "latenightrecoverytips",
  "stayuplate2026",
];

const STAY_UP_LATE_GENERIC_REGEX =
  /^(?:(?:长期|经常|连续|偶尔|通宵|经常加班)?熬夜(?:以?后|之?后)?)(?:有(?:什么|哪些))?(?:补救(?:方法|措施|办法)?|怎么补救|如何补救|怎么恢复(?:最快)?|如何(?:快速)?恢复|能补回来吗|补觉有用吗)$/;

function normalizePresetMatchKey(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s,.;:!?'"`~@#$%^&*()\-_=+[\]{}\\|/<>，。！？；：、（）【】《》“”‘’—…·]+/g, "");
}

/**
 * 判断用户输入的问题文本或链接是否与任意预置精排题同题；
 * 命中则返回对应的预置沙盘路由（含具体城市/团队规模/病症限定词走实时检索，绝不误截）。
 */
export function matchPresetSandboxRoute(rawQuery: string): string | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    // keep raw string if not URI-encoded
  }

  const presetUrls: ReadonlyArray<{ route: string; data: XRaySandboxData }> = [
    { route: "/xray/kaoyan_2026", data: FLAGSHIP_KAOYAN_DATA },
    { route: "/xray/city_tier_2026", data: CITY_TIER_DATA },
    { route: "/xray/ai_coding_2026", data: AI_CODING_DATA },
    { route: "/xray/stay_up_late_2026", data: STAY_UP_LATE_DATA },
  ];

  for (let i = 0; i < presetUrls.length; i++) {
    const preset = presetUrls[i];
    if (
      trimmed === preset.data.questionUrl ||
      decoded === preset.data.questionUrl ||
      decoded.indexOf("question/" + preset.data.questionId) !== -1
    ) {
      return preset.route;
    }
  }

  const normalized = normalizePresetMatchKey(decoded);
  if (!normalized) return null;

  const matchers: ReadonlyArray<{
    route: string;
    aliases: ReadonlyArray<string>;
    regex: RegExp;
  }> = [
    {
      route: "/xray/kaoyan_2026",
      aliases: FLAGSHIP_KAOYAN_ALIASES,
      regex: FLAGSHIP_KAOYAN_GENERIC_REGEX,
    },
    {
      route: "/xray/city_tier_2026",
      aliases: CITY_TIER_ALIASES,
      regex: CITY_TIER_GENERIC_REGEX,
    },
    {
      route: "/xray/ai_coding_2026",
      aliases: AI_CODING_ALIASES,
      regex: AI_CODING_GENERIC_REGEX,
    },
    {
      route: "/xray/stay_up_late_2026",
      aliases: STAY_UP_LATE_ALIASES,
      regex: STAY_UP_LATE_GENERIC_REGEX,
    },
  ];

  for (let m = 0; m < matchers.length; m++) {
    const entry = matchers[m];
    for (let i = 0; i < entry.aliases.length; i++) {
      if (normalized === entry.aliases[i]) {
        return entry.route;
      }
    }
    if (entry.regex.test(normalized)) {
      return entry.route;
    }
  }

  return null;
}

export function getLocalizedPresetData(
  id: string,
  locale: Locale,
): XRaySandboxData | null {
  if (id === FLAGSHIP_KAOYAN_DATA.id) {
    return locale === "en" ? FLAGSHIP_KAOYAN_DATA_EN : FLAGSHIP_KAOYAN_DATA;
  }
  if (id === CITY_TIER_DATA.id) {
    return locale === "en" ? CITY_TIER_DATA_EN : CITY_TIER_DATA;
  }
  if (id === AI_CODING_DATA.id) {
    return locale === "en" ? AI_CODING_DATA_EN : AI_CODING_DATA;
  }
  if (id === STAY_UP_LATE_DATA.id) {
    return locale === "en" ? STAY_UP_LATE_DATA_EN : STAY_UP_LATE_DATA;
  }
  return null;
}

export function getLocalizedFlagshipData(locale: Locale): XRaySandboxData {
  return locale === "en" ? FLAGSHIP_KAOYAN_DATA_EN : FLAGSHIP_KAOYAN_DATA;
}

const FLAGSHIP_EXTERNAL_SOURCES: FactBenchExternalSource[] = [
  {
    "id": "ext_moe_2025_bulletin",
    "title": "2025年毕业硕士生首次超过100万人,博士生首次突破10万人_澎湃号·媒体_澎湃新闻-The Paper",
    "summary": "人。\n全国普通、职业本专科共有毕业生1105.10万人。其中,普通本科毕业生523.06万人,职业本科毕业生8.68万人,高职(专科)毕业生573.36万人。\n全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。\n全国共招收成人本专科308.25万人,在校生805.90万人,毕业生431.18万人。招收网络教育本专科148.30万人,在校生542.35万人,毕业生184.84万人。全国高等教育自学考试学历教育报考454.42万人次,取得毕业证书43.35万人。\n全国共有高等教育专任教师222.36万人。其中,普通本科学校143.18万人,本科层次职业学校7.49万人,高职(专科)学校70.35万人,成人高等学校1.35万人。普通本科学校生师比16.96:1,本科层次职业学校生师比16.24:1,高职(专科)学校生师比18.46:1。\n普通、职业高校校舍建筑面积130840.15万平方米,生均占地面积5",
    "url": "https://www.thepaper.cn/newsDetail_forward_33536368",
    "host": "www.thepaper.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1783424760,
    "publishedLabel": "2026-07"
  },
  {
    "id": "ext_cnr_xueshuo_2026",
    "title": "知名高校停招学硕≠全面取消学硕_央广网",
    "summary": "任王战军认为,随着社会发展、科技进步,如今高等教育普及化提升、毛入学率不断提高,社会对专业型人才的需求远大于学术型人才。“从宏观上讲,可以遵循‘二八定律’”,即社会需求的学术型人才与专业型人才分别占总数的20%和80%。\n他解释:“这并非某个学科专业的‘学硕’全都取消了,只是集中在部分国内一流高校的部分学科专业。”因为这些高校对学术型人才的需求通过博士研究生直博、硕博连读等形式能够满足。\n在王战军看来,取消学硕并不意味着学术退出路径的“窄化”。“基本上,每个高校的直博、硕博连读政策都有完善的分流机制。学生如果不想继续‘做学术’,想退出读博、或去就业,都可以向学院提出申请。”他说。\n北京大学教育学院长聘副教授、博士生导师沈文钦提到,近年来不少头部研究型大学都有“缩减学硕扩招专硕”的趋势,尤其是数学、物理、化学、生物等基础学科专业学硕缩减趋势明显,更多转为直博生培养。随着博士生规模的迅速扩张,一些原来要求硕士学位的岗位转而要求博士学位,对学硕的需求自然也相应变少。\n另一方面,部分高校仍然存在对学硕的需求。“对于‘985’等双一流高校,博士生数量充足,可以满足学校科研的需求,对学硕的需求自然较",
    "url": "https://edu.cnr.cn/talk/20260720/t20260720_527719359.shtml",
    "host": "edu.cnr.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1784510092,
    "publishedLabel": "2026-07"
  },
  {
    "id": "ext_chinanews_2027_grads",
    "title": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "summary": "中新社 北京11月19日电 (记者 曾玥)记者19日从中国教育部获悉,2027届全国普通高校毕业生规模预计1299万人。\n当日,中央教育工作领导小组秘书组、教育部、人力资源和社会保障部、工业和信息化部、国务院国资委在北京联合召开2027届全国普通高校毕业生就业创业工作会议。会议强调,要全力确保2027届高校毕业生就业总体稳定。\n会议指出,2027届全国普通高校毕业生规模预计1299万人,要强化部门协同、央地联动,以钉钉子精神落实党中央稳就业决策部署。一是用好政策“先手棋”,健全政策支持体系促就业,用足用好现行政策,支持出台增量政策,优化招录时序安排。二是拿出拓岗“关键招”,挖潜更多岗位资源促就业,支持重点区域提升就业承载力,助力重点产业更多吸纳就业,拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗,促进中小企业就业吸纳,支持鼓励创业带动就业。三是抓实服务“着力点”,推动服务提质升级促就业,有力有效开展就业公共服务进校园,深化校地人才供需精准对接行动,创新推进人工智能赋能就业,强化就业资源薄弱校倾斜支持。四是强化帮困“兜底策”,做实做细暖心帮扶促就业,落实困难群体毕业生结对帮扶,持续做好离校未就业毕业生服务攻坚。五是紧盯产业“风向标”,加快推进产教融合促就业,深化招生培养就业联动联审改革,持续推动校企共建“微专业”,多管齐下提升青年求职竞争力。\n会议要求,要加强组织领导,狠抓责任落实。完善工作机制,发挥中央教育工作领导小组高校毕业生就业工作专项小组机制作用,各有关部门共同研究破解就业工作重点难点问题。要狠抓督促指导,各地各高校守好就业安全底线,做好宣传引导,营造良好氛围,确保2027届高校毕业生就业各项部署要求落到实处。(完)",
    "url": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "host": "www.chinanews.com.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1795092871,
    "publishedLabel": "2026-11"
  },
  {
    "id": "ext_thepaper_2027_kaoyan",
    "title": "2027年考研报名人数为347万_澎湃号·媒体_澎湃新闻-The Paper",
    "summary": "2027年全国硕士研究生招生考试将于2026年12月19日至20日举行。记者从教育部获悉,2027年全国硕士研究生招生考试报名人数为347万。\n近日,教育部会同国家教育统一考试工作部际联席会议各成员单位,召开2027年全国硕士研究生招生考试安全工作视频会议,全面动员部署考试安全工作,要求各地各有关部门准确把握研考安全工作面临的形势,以更高标准、更实举措全力实现“平安研考”目标。\n各地各有关部门要紧把重点关口,把牢命题价值导向关和科学质量关,抓好试题试卷全方位风险排查和全流程闭环管理,全力确保命题安全。要紧盯关键环节,加强考场安防体系建设,加强考生入场检查和考试全程巡查,全力维护组考秩序。要紧抓协同治理,联合开展专项行动,严密防范、严厉打击考试舞弊行为,全力清朗涉考环境。要紧贴考生需求,加强政策宣传解读,积极提供合理考试便利,全力提升服务质效。",
    "url": "https://www.thepaper.cn/newsDetail_forward_34467295",
    "host": "www.thepaper.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1794552780,
    "publishedLabel": "2026-11"
  }
];

export const FLAGSHIP_KAOYAN_FACT_BENCH: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: FLAGSHIP_EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2098674131663337283": {
    "nodeId": "answer_2098674131663337283",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研",
    "comparisonNote": "备考专注度与学习环境调整属于个人备考执行策略，不对应宏观公开统计指标。",
    "followUpPrompt": "确定专心考研并已联系目标方向或导师后，冲刺阶段具体应如何稳住备考节奏？"
  },
  "answer_2098674131663337283_case2": {
    "nodeId": "answer_2098674131663337283_case2",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "本来没计划考研、只是本科找工作难临时起意，个人建议越早就业越好，毕业生越来越多而岗位受AI冲击减少",
    "externalSourceId": "ext_moe_2025_bulletin",
    "externalQuote": "全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。",
    "comparisonNote": "教育部《2025年全国教育事业发展统计公报》显示研招达 143.85 万、年毕业硕士首破 105 万，佐证“目标不笃定则越早切入秋招越主动”。",
    "followUpPrompt": "结合近两年硕士毕业人数突破百万的数据，如果考研目标不够笃定，秋招保底具体该怎么安排？"
  },
  "answer_2480625928": {
    "nodeId": "answer_2480625928",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益",
    "externalSourceId": "ext_moe_2025_bulletin",
    "externalQuote": "全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。",
    "comparisonNote": "2025 年全国毕业硕士生首次破百万、在学规模达 429.95 万人，评估硕士起点的学历溢价时需同步计入近年供给扩容变化。",
    "followUpPrompt": "在学研究生规模超过 429 万、年毕业硕士超百万的背景下，哪些专业的硕士学历溢价依然明显？"
  },
  "answer_2101209289151070468": {
    "nodeId": "answer_2101209289151070468",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
    "externalSourceId": "ext_cnr_xueshuo_2026",
    "externalQuote": "近年来不少头部研究型大学都有“缩减学硕扩招专硕”的趋势,尤其是数学、物理、化学、生物等基础学科专业学硕缩减趋势明显,更多转为直博生培养。随着博士生规模的迅速扩张,一些原来要求硕士学位的岗位转而要求博士学位",
    "comparisonNote": "央广网报道多所头部高校近年缩减基础学科学硕转为直博，部分原硕士门槛岗位已上移至博士，冲科研与高校路线前需核对最新门槛。",
    "followUpPrompt": "在部分头部高校缩减学硕、岗位门槛上移至博士的背景下，高校与科研路线具体应如何核对目标门槛？"
  },
  "answer_2103097272439522343": {
    "nodeId": "answer_2103097272439522343",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "读研意味着未来几年继续遵循学术的逻辑，工作则意味着直接进入商业的逻辑",
    "externalSourceId": "ext_cnr_xueshuo_2026",
    "externalQuote": "社会需求的学术型人才与专业型人才分别占总数的20%和80%",
    "comparisonNote": "研究生教育研究专家指出社会对学术型与专业型人才需求呈二八结构，佐证其“学术逻辑与商业逻辑分化”的判断。",
    "followUpPrompt": "面对社会对学术型与专业型人才的二八需求结构，应届生如何先判断自己更适配哪一类规则？"
  },
  "answer_2060350543772623189": {
    "nodeId": "answer_2060350543772623189",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "但进入新兴产业运营、销售等更看重作品和经验的岗位，无需进行应用科学研究，有机会就直接选择就业",
    "externalSourceId": "ext_chinanews_2027_grads",
    "externalQuote": "拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗,促进中小企业就业吸纳",
    "comparisonNote": "教育部等五部门部署 2027 届 1299 万毕业生就业工作，明确拓展先进制造业与国企稳岗扩岗，佐证其区分研发升级与实务经验岗位的建议。",
    "followUpPrompt": "在政策重点拓展先进制造业与国企稳岗扩岗的环境下，哪些岗位应届本科直接入行性价比更高？"
  },
  "answer_2099952513378271898": {
    "nodeId": "answer_2099952513378271898",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "选哪条路都可以，前提是——选之前想好了，选了就走到底，不拿另一条路当退路",
    "externalSourceId": "ext_thepaper_2027_kaoyan",
    "externalQuote": "2027年全国硕士研究生招生考试将于2026年12月19日至20日举行。记者从教育部获悉,2027年全国硕士研究生招生考试报名人数为347万。",
    "comparisonNote": "教育部最新公布 2027 研考报名 347 万，较前几年热潮明显降温趋稳，佐证盲目跟风“拿考研当退路”的选择正在回归理性。",
    "followUpPrompt": "在 2027 研考报名规模回落至 347 万的趋势下，大四学生该如何定下不拿另一条路当退路的止损线？"
  },
  "answer_1977741970": {
    "nodeId": "answer_1977741970",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "如果您认为自己有能力在工作几年之后依然能够考上研究生的话，那么一定要先工作再考研",
    "comparisonNote": "工作后再考研的个人适应度偏个体经验，站外公开统计暂未覆盖。",
    "followUpPrompt": "工作几年后再回头备考，心理预期与时间成本管理具体会遇到哪些现实挑战？"
  },
  "answer_2102327885138749393": {
    "nodeId": "answer_2102327885138749393",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "有些专业，经验远比一纸学历值钱",
    "comparisonNote": "开发、设计、运营等细分岗位经验与学历权重因企业而异，站外公开统计暂未覆盖具体岗位线。",
    "followUpPrompt": "在开发、设计、运营岗位上工作两三年后，后续晋升是否还会遇到学历门槛？"
  }
},
  nodeAlerts: {
  "answer_2098674131663337283_case2": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "本来没计划考研、只是本科找工作难临时起意，个人建议越早就业越好，毕业生越来越多而岗位受AI冲击减少",
    "warningReason": "教育部《2025年全国教育事业发展统计公报》显示研招达 143.85 万、年毕业硕士首破 105 万，佐证“目标不笃定则越早切入秋招越主动”。",
    "sourceTitle": "2025年毕业硕士生首次超过100万人,博士生首次突破10万人_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_33536368",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2480625928": {
    "kind": "context_shift",
    "badgeText": "⚠ 站外有冲突/更新",
    "zhihuClaimSnippet": "如果你处于专业性比较强的行业，比如数据分析、法律等，那么硕士文凭对你的职业发展会有比较大的裨益",
    "warningReason": "2025 年全国毕业硕士生首次破百万、在学规模达 429.95 万人，评估硕士起点的学历溢价时需同步计入近年供给扩容变化。",
    "sourceTitle": "2025年毕业硕士生首次超过100万人,博士生首次突破10万人_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_33536368",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2101209289151070468": {
    "kind": "context_shift",
    "badgeText": "⚠ 站外有冲突/更新",
    "zhihuClaimSnippet": "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
    "warningReason": "央广网报道多所头部高校近年缩减基础学科学硕转为直博，部分原硕士门槛岗位已上移至博士，冲科研与高校路线前需核对最新门槛。",
    "sourceTitle": "知名高校停招学硕≠全面取消学硕_央广网",
    "sourceHost": "edu.cnr.cn",
    "sourceUrl": "https://edu.cnr.cn/talk/20260720/t20260720_527719359.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2103097272439522343": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "读研意味着未来几年继续遵循学术的逻辑，工作则意味着直接进入商业的逻辑",
    "warningReason": "研究生教育研究专家指出社会对学术型与专业型人才需求呈二八结构，佐证其“学术逻辑与商业逻辑分化”的判断。",
    "sourceTitle": "知名高校停招学硕≠全面取消学硕_央广网",
    "sourceHost": "edu.cnr.cn",
    "sourceUrl": "https://edu.cnr.cn/talk/20260720/t20260720_527719359.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2060350543772623189": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "但进入新兴产业运营、销售等更看重作品和经验的岗位，无需进行应用科学研究，有机会就直接选择就业",
    "warningReason": "教育部等五部门部署 2027 届 1299 万毕业生就业工作，明确拓展先进制造业与国企稳岗扩岗，佐证其区分研发升级与实务经验岗位的建议。",
    "sourceTitle": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "sourceHost": "www.chinanews.com.cn",
    "sourceUrl": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2099952513378271898": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "选哪条路都可以，前提是——选之前想好了，选了就走到底，不拿另一条路当退路",
    "warningReason": "教育部最新公布 2027 研考报名 347 万，较前几年热潮明显降温趋稳，佐证盲目跟风“拿考研当退路”的选择正在回归理性。",
    "sourceTitle": "2027年考研报名人数为347万_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_34467295",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-26T20:10:00.000Z",
};

export const FLAGSHIP_KAOYAN_FACT_BENCH_EN: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: FLAGSHIP_EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2098674131663337283": {
    "nodeId": "answer_2098674131663337283",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "If you already have a clear grad school target—even an advisor lined up—go all-in on the exam.",
    "comparisonNote": "Exam prep focus and dorm-environment choices reflect personal execution rather than macro statistics.",
    "followUpPrompt": "Once your grad school target and advisor are set, how should you stabilize your final-stretch prep routine?"
  },
  "answer_2098674131663337283_case2": {
    "nodeId": "answer_2098674131663337283_case2",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "If you had no prior grad-school plan and are only reacting to a tough job market, enter recruiting early as graduate supply rises.",
    "externalSourceId": "ext_moe_2025_bulletin",
    "externalQuote": "全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。",
    "comparisonNote": "MOE's 2025 Statistical Bulletin reports 1.4385M grad admissions and 1.0536M Master's graduates, backing early fall recruiting if your target isn't firm.",
    "followUpPrompt": "With Master's graduates surpassing 1.05M annually, how should undecided students balance fall recruiting with exam prep?"
  },
  "answer_2480625928": {
    "nodeId": "answer_2480625928",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "In specialized fields like data analysis or law, a Master's degree elevates your starting tier and career trajectory.",
    "externalSourceId": "ext_moe_2025_bulletin",
    "externalQuote": "全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。",
    "comparisonNote": "With 2025 Master's graduates passing 1.05M and total enrollment at 4.2995M, weighing degree ROI requires accounting for expanded graduate supply.",
    "followUpPrompt": "With 4.2995M enrolled grad students and 1.05M annual Master's grads, which fields still see a clear degree premium?"
  },
  "answer_2101209289151070468": {
    "nodeId": "answer_2101209289151070468",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "For research, academia, top tech, or central agencies, a Master's is a hard entry requirement.",
    "externalSourceId": "ext_cnr_xueshuo_2026",
    "externalQuote": "近年来不少头部研究型大学都有“缩减学硕扩招专硕”的趋势,尤其是数学、物理、化学、生物等基础学科专业学硕缩减趋势明显,更多转为直博生培养。随着博士生规模的迅速扩张,一些原来要求硕士学位的岗位转而要求博士学位",
    "comparisonNote": "CNR reports top universities shifting basic-science academic Master's quotas to direct-PhD tracks, raising some former Master's bars to PhD.",
    "followUpPrompt": "As top universities shift quotas toward direct-PhD tracks, how should applicants verify current degree bars for research and faculty roles?"
  },
  "answer_2103097272439522343": {
    "nodeId": "answer_2103097272439522343",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Grad school follows academic discovery (0→1), while working enters commercial execution (1→100)—pick by fit.",
    "externalSourceId": "ext_cnr_xueshuo_2026",
    "externalQuote": "社会需求的学术型人才与专业型人才分别占总数的20%和80%",
    "comparisonNote": "Education researchers note a 20/80 split in demand between academic and professional tracks, supporting the split between academic and commercial paths.",
    "followUpPrompt": "Given the 20/80 split between academic and applied demand, how can fresh grads gauge which rulebook fits them better?"
  },
  "answer_2060350543772623189": {
    "nodeId": "answer_2060350543772623189",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "For practical or non-R&D roles—or when family budget is tight—work early to lock in experience and salary growth.",
    "externalSourceId": "ext_chinanews_2027_grads",
    "externalQuote": "拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗,促进中小企业就业吸纳",
    "comparisonNote": "Five ministries projecting 12.99M 2027 graduates highlight advanced manufacturing and SOE hiring, supporting separating R&D from hands-on roles.",
    "followUpPrompt": "With policy expanding advanced manufacturing and SOE jobs for 12.99M 2027 grads, which roles favor entering directly with a Bachelor's?"
  },
  "answer_2099952513378271898": {
    "nodeId": "answer_2099952513378271898",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Either path works if you commit early and go all-in—never use grad school to dodge job rejections.",
    "externalSourceId": "ext_thepaper_2027_kaoyan",
    "externalQuote": "2027年全国硕士研究生招生考试将于2026年12月19日至20日举行。记者从教育部获悉,2027年全国硕士研究生招生考试报名人数为347万。",
    "comparisonNote": "MOE reports 3.47M applicants for the 2027 grad exam—cooling from peak frenzy—supporting the case against treating grad school as a blind fallback.",
    "followUpPrompt": "With 2027 exam sign-ups cooling to 3.47M, how can seniors set a clear commitment rule instead of hedging both paths?"
  },
  "answer_1977741970": {
    "nodeId": "answer_1977741970",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "If you are unsure why you study and can still pass the exam later, work first before pursuing grad school.",
    "comparisonNote": "Re-adjusting to grad exam prep after working reflects individual experience not covered by public macro statistics.",
    "followUpPrompt": "After working a few years first, what practical challenges come with returning for the graduate entrance exam?"
  },
  "answer_2102327885138749393": {
    "nodeId": "answer_2102327885138749393",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "In hands-on roles like dev, design, and ops, entering early to build projects and networks beats a degree.",
    "comparisonNote": "Weight placed on hands-on projects vs. degrees in dev, design, and ops varies by company and isn't captured in macro statistics.",
    "followUpPrompt": "After 2–3 years in dev, design, or ops, does a Bachelor's degree still hit a promotion ceiling later on?"
  }
},
  nodeAlerts: {
  "answer_2098674131663337283_case2": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "If you had no prior grad-school plan and are only reacting to a tough job market, enter recruiting early as graduate supply rises.",
    "warningReason": "MOE's 2025 Statistical Bulletin reports 1.4385M grad admissions and 1.0536M Master's graduates, backing early fall recruiting if your target isn't firm.",
    "sourceTitle": "2025年毕业硕士生首次超过100万人,博士生首次突破10万人_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_33536368",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2480625928": {
    "kind": "context_shift",
    "badgeText": "⚠ External conflict / update",
    "zhihuClaimSnippet": "In specialized fields like data analysis or law, a Master's degree elevates your starting tier and career trajectory.",
    "warningReason": "With 2025 Master's graduates passing 1.05M and total enrollment at 4.2995M, weighing degree ROI requires accounting for expanded graduate supply.",
    "sourceTitle": "2025年毕业硕士生首次超过100万人,博士生首次突破10万人_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_33536368",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2101209289151070468": {
    "kind": "context_shift",
    "badgeText": "⚠ External conflict / update",
    "zhihuClaimSnippet": "For research, academia, top tech, or central agencies, a Master's is a hard entry requirement.",
    "warningReason": "CNR reports top universities shifting basic-science academic Master's quotas to direct-PhD tracks, raising some former Master's bars to PhD.",
    "sourceTitle": "知名高校停招学硕≠全面取消学硕_央广网",
    "sourceHost": "edu.cnr.cn",
    "sourceUrl": "https://edu.cnr.cn/talk/20260720/t20260720_527719359.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2103097272439522343": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Grad school follows academic discovery (0→1), while working enters commercial execution (1→100)—pick by fit.",
    "warningReason": "Education researchers note a 20/80 split in demand between academic and professional tracks, supporting the split between academic and commercial paths.",
    "sourceTitle": "知名高校停招学硕≠全面取消学硕_央广网",
    "sourceHost": "edu.cnr.cn",
    "sourceUrl": "https://edu.cnr.cn/talk/20260720/t20260720_527719359.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2060350543772623189": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "For practical or non-R&D roles—or when family budget is tight—work early to lock in experience and salary growth.",
    "warningReason": "Five ministries projecting 12.99M 2027 graduates highlight advanced manufacturing and SOE hiring, supporting separating R&D from hands-on roles.",
    "sourceTitle": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "sourceHost": "www.chinanews.com.cn",
    "sourceUrl": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2099952513378271898": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Either path works if you commit early and go all-in—never use grad school to dodge job rejections.",
    "warningReason": "MOE reports 3.47M applicants for the 2027 grad exam—cooling from peak frenzy—supporting the case against treating grad school as a blind fallback.",
    "sourceTitle": "2027年考研报名人数为347万_澎湃号·媒体_澎湃新闻-The Paper",
    "sourceHost": "www.thepaper.cn",
    "sourceUrl": "https://www.thepaper.cn/newsDetail_forward_34467295",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-26T20:10:00.000Z",
};

export function getPresetFactBench(
  id: string,
  locale: Locale,
): FactBenchResult | null {
  if (id === FLAGSHIP_KAOYAN_DATA.id) {
    return locale === "en" ? FLAGSHIP_KAOYAN_FACT_BENCH_EN : FLAGSHIP_KAOYAN_FACT_BENCH;
  }
  if (id === CITY_TIER_DATA.id) {
    return locale === "en" ? CITY_TIER_FACT_BENCH_EN : CITY_TIER_FACT_BENCH;
  }
  if (id === AI_CODING_DATA.id) {
    return locale === "en" ? AI_CODING_FACT_BENCH_EN : AI_CODING_FACT_BENCH;
  }
  if (id === STAY_UP_LATE_DATA.id) {
    return locale === "en" ? STAY_UP_LATE_FACT_BENCH_EN : STAY_UP_LATE_FACT_BENCH;
  }
  return null;
}

export function getFlagshipFallbackFactBench(locale: Locale): FactBenchResult {
  return locale === "en" ? FLAGSHIP_KAOYAN_FACT_BENCH_EN : FLAGSHIP_KAOYAN_FACT_BENCH;
}
