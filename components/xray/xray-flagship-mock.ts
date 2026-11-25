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
  updatedAt: "2026-11-22",
  sampleLabel: "6 条知乎公开回答摘要",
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
      id: "answer_2098674131663337283",
      sourceTitle: "本科毕业,把精力放在找工作上面还是考研呢?",
      sourceKind: "answer",
      authorityLevel: 4,
      authorBadgeText: "NPDP 产品经理资格证持证人",
      stanceId: "kaoyan",
      shortClaim:
        "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研",
      keyPoints: [
        "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研。",
        "其实这不是什么好的决定，如果能就业，我个人还是建议你越早越好，至少在接下来的几年，每年的毕业生越来越多，但是岗位受到AI的冲击，是越来越少。",
      ],
      summary:
        "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研。\n如果宿舍的干扰太多，有人可能已经拿到offer了，夜夜笙歌，影响到你的备考，你可以考虑暂时搬出去，或者和人换个宿舍。\n总之，一切以有利于考试为前提，不管最后的结果，不要给自己留遗憾，让自己对得起那么多个在图书馆熬夜刷题的日子。\n如果你的考研是迷茫的，本身意向也不是很强烈，或者备考也是三心二意，已经意料到结果不会很好。\n那么建议你可以考虑及时止损了。\n秋招、特别是校招，可以说是越早越好，如果校招没有拿下，等你去社会上，去人才市场找，难道又不是一个量级了。\n会准备考研的同学，一般成绩都不会太差，也就是说在校招的过程你还是可能会有一些优势的。\n当然， 这不是说你就完全放弃考研，而是说你可以抽出一部分精力放在找工作上。\n有人觉得，这样既要又要，可能两边都不讨好，两边都准备不充分。\n这就需要你自己去评估，哪个对你更重要，哪个对你更容易实现了。\ncase2：你一开始没有准备考研\n另一种情况，则是你可能本来没有计划要考研，但是基于当下的就业形势，发现本科找工作太难了。\n三五小伙伴相约，要么考研吧，让子弹飞一会儿，晚一点再就业。\n其实这不是什么好的决定，如果能就业，我个人还是建议你越早越好，至少在接下来的几年，每年的毕业生越来越多，但是岗位受到AI的冲击，是越来越少。\n可以说一步慢、步步慢，你研究生毕业之后，你不知道三年之后是不是更难。\n而且，你这种临时起意的考研，不管是自己想的，还是其他人亲朋好友建议的，我觉得都有点晚了。\n今年的研究生入学考试，你大概率是来不及了。\n如果你优秀到可以裸考，随随便便就能过，那么相信你的能力也不会在秋招中拿不到offer。\n不要小看考研的难度和压力，如果真的有意向，你可以备考明年的。\n当下还是尽快去找工作，但是将考研作为一条后路。\n可以有一个优先级和侧重点。\n当下，还是全心投入在找工作上，但是可以偶尔了解一下考研的信息，刚好这一届你的同学们考研，你可以打听到一些资讯，\n当然，他们可能也有人要明年二战的，你完全可以加入他们。\n然后，给自己设定一个止损期，如果到明年三四月还是没有拿到offer，并且拿到的机会依然非常渺茫，那就要考虑精力的重心要转移了。\n三四月份备考理论上已经有点晚了，不能再往后拖了。",
      url: "https://www.zhihu.com/question/2098301848532825157/answer/2098674131663337283?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "侃大山",
      voteupCount: 63,
      selectedComments: [
        {
          stance: "精选评论",
          snippet: "这个大概是大二大三的时候就应该考虑到问题吧。",
        },
        {
          stance: "精选评论",
          snippet: "今年的可能来不及了，先走秋招吧。",
        },
        {
          stance: "精选评论",
          snippet: "确实，这个时候考虑要不要考研有点太晚了，还是先找工作吧",
        },
      ],
      effortScore: 80,
      requirements: [
        {
          sliderId: "axis_0",
          allowedLevels: [2, 3],
          minLevel: 2,
          evidence: "有明确的方向和目标，甚至导师都找好了",
        },
      ],
    },
    {
      id: "answer_2101209289151070468",
      sourceTitle: "马上毕业了,考研重要还是找工作重要?",
      sourceKind: "answer",
      authorityLevel: 4,
      authorBadgeText: "法律职业资格证持证人",
      stanceId: "kaoyan",
      shortClaim:
        "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
      keyPoints: [
        "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛。",
        "在这种情况下，考研显然比找工作重要，你需要静下心来认真准备考研，不要三心二意，想着边学习边找工作，最后两边都落空。",
      ],
      summary:
        "后来几次关键的提拔机会，Z也得益于年龄优势 —— 像他这样一毕业就进体制的年轻干部，本就不多。那个时候，F很羡慕Z，觉得自己的硕士白读了。\n当然，F的硕士学历其实也没有白费。她后来考上了博士，再后来辞去体制内工作，去高校当了老师，每天读书搞研究，过上了另外一种生活。这次，Z又开始羡慕起F来。\nF和Z毕业时，就走了两条不同的路，Z选择了先工作，F选择了先考研。\n要说哪条路更好，说实话，都挺好，但或许也都有遗憾。\n所以，不要纠结于“考研”和“找工作”哪个更重要，而是问问自己内心：\n考研，是为了获得更好的就业筹码，还是单纯逃避就业压力？如果落榜，能不能承受随之而来的经济负担与心理落差？\n直接工作，是已经想清楚了职业发展路径，还是不想承受备考的辛苦？能不能接纳本科起步相对不高的现实？\n如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛。\n本科就算能勉强进去，也很难接触核心业务，发展空间和待遇都不会太理想。\n在这种情况下，考研显然比找工作重要，你需要静下心来认真准备考研，不要三心二意，想着边学习边找工作，最后两边都落空。\n与此同时，你也必须清醒地知道，读研与马上工作相比 ，需要支付更多的时间成本和金钱，但你换来的只是一个机会，能不能获得你所青睐的工作，还是一个未知数。",
      url: "https://www.zhihu.com/question/2098518930415473125/answer/2101209289151070468?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "一头想飞的猪",
      voteupCount: 64,
      selectedComments: [
        {
          stance: "精选评论",
          snippet: "这个真的看个人选择啊。选择了就不要后悔。",
        },
        {
          stance: "精选评论",
          snippet: "我觉得找工作更重要一点",
        },
        {
          stance: "精选评论",
          snippet: "有的人考研是为了躲避就业，可能不是真想读个研究生，所以到时候又会有很多问题了。",
        },
      ],
      effortScore: 75,
      requirements: [
        {
          sliderId: "axis_1",
          allowedLevels: [2, 3],
          minLevel: 2,
          evidence: "想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
        },
      ],
    },
    {
      id: "answer_2018697470394251240",
      sourceTitle: "纠结是直接工作还是考研,应该如何权衡利弊?",
      sourceKind: "answer",
      authorityLevel: 4,
      authorBadgeText: null,
      stanceId: "kaoyan",
      shortClaim:
        "考研不是权衡利弊，如果你把考研当做权衡利弊的话，实际上也很难考上",
      keyPoints: [
        "考研不是权衡利弊，如果你把考研当做权衡利弊的话，实际上也很难考上。",
        "做这件事情，如果你自己都不认可，那么真的就很难成功。",
      ],
      summary:
        "你在权衡利弊的时候，实际上就不应该选择考研了。我大学毕业直接选择的工作，工作了5年考研的，简单的分享一下我对这个问题的看法。\n1，就你目前的情况来看，你身边应该没有读过研或者说学历比较高的人。\n如果你身边有学历比较高的一些哥哥姐姐或者亲戚的话，他们如果真心的为你好，他们会劝你直接考研。如果周围都是没有读过研的人，他们根本就不知道读研能够带来什么，所以他们给你的认知建议，基本上都是让你赶快工作。\n如果有读的研的或者学历更高的人，他们站的位置不一样，思考角度不一样，给你的建议也会完全不一样。\n我是大学毕业的时候直接工作，为什么？因为在我的整个人生当中，没有任何一个长者或者说学历比较高的人，他很坚定的给我说让我去考研，读研。\n我自己也是工作5年之后才明白这个道理，然后自己奋力的考研读研。这一路都是靠自己摸爬滚打走过来的。\n2，考研不是权衡利弊，如果你把考研当做权衡利弊的话，实际上也很难考上。\n从这个角度来说的话，实际上你内心深处对考研都是很纠结的，而且不是那么认可的。\n做这件事情，如果你自己都不认可，那么真的就很难成功。\n最后即使你走上了考研的这一条路，也可能是因为听了某些人的建议，自己觉得这条路对自己更有意义而去考研。",
      url: "https://www.zhihu.com/question/2018282912475264896/answer/2018697470394251240?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "MY麦子",
      voteupCount: 24,
      selectedComments: [
        {
          stance: "精选评论",
          snippet:
            "这道题最容易踩的坑，是先决定\"我要考研\"或者\"我要工作\"，再回去找理由。顺序反了。先想清楚你想干的那活儿，到底要不要研究生门槛。想进研发搞技术，那读研可能值；想做销售、运营、大部分实务岗，工作经验往往比学历涨得快。很多人纠结考研还是工作，本质不是选路，是怕进社会，考研给了个\"再待几年\"的合法理由。算笔现实的账。考研报名今年又破 500 万，录取率不到两成。你花一年备考、三年读研，出来晚三年入行。这三年要是拿去工作，攒下的经验和人脉，在不少行业比一张文凭值钱。我建议大三大四最划算的一步：先去投一轮秋招，拿一两个 offer 放着。有了保底，你冲不冲考研心态完全不一样——是进攻，不是逃避。真想读的那个，offer 到手了你再决定考不考，也不迟。没有哪条路不后悔，只有哪条路你后来认。（这种\"选 A 还是选 B\"的大决定，我整理成了 WorkBuddy 免费的机会判断三步法，做选择前能拿来对着理一遍。）",
        },
        {
          stance: "精选评论",
          snippet:
            "读研像北极探险需要破冰勇气，工作则是积累小鱼干的过程。看山北漂十年发现，每个选择都能找到属于自己的冰原ZHI——",
        },
      ],
      effortScore: 70,
      requirements: [
        {
          sliderId: "axis_3",
          allowedLevels: [0, 1],
          minLevel: 0,
          evidence: "如果你把考研当做权衡利弊的话，实际上也很难考上",
        },
      ],
    },
    {
      id: "answer_2102327885138749393",
      sourceTitle: "马上毕业了,考研重要还是找工作重要?",
      sourceKind: "answer",
      authorityLevel: 4,
      authorBadgeText: "法律职业资格证持证人",
      stanceId: "work",
      shortClaim: "有些专业，经验远比一纸学历值钱",
      keyPoints: [
        "有些专业，经验远比一纸学历值钱。像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快。",
        "读研只是延后就业，不是躲开就业。",
      ],
      summary:
        "但还有很大一部分人，选择考研只是在逃避。 不知道自己能做什么，害怕面试、害怕进入社会，看着室友都在备考，干脆跟着一起报名。说白了，就是用考研推迟两、三年面对就业。这种状态其实很危险。备考的时候很容易松懈，上岸概率本就不高；一旦最后落榜，秋招黄金时间也过去了，两手空空，焦虑只会翻倍。读研只是延后就业，不是躲开就业。\n再说说直接工作这条路。 有些专业，经验远比一纸学历值钱。像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快。如果能拿到一份还不错的 offer，踏踏实实沉淀，几年下来，未必比读完研的同学差。而且工作之后，如果后面发现学历不够用，还有非全日制研究生这条路可以补。\n但直接工作也不是一劳永逸。 不少同学仓促签了一份工作，只是为了有个着落，岗位没有成长性，自己也不喜欢。干半年就想跑路，反复跳槽，反而浪费了最宝贵的应届生身份。还有一些行业，越往上走学历限制越明显，本科起步，后续晋升会遇到天花板，这点也要提前想清楚。\n身边也有不少人尝试双线并行：一边参加秋招投简历，一边准备考研。\n 这个方案看起来是保底神器，进可读研退可上班。\n可它的代价很少有人提前说清楚。\n备考本身就需要高度专注，面试、笔试、跑宣讲会又会持续打乱节奏。",
      url: "https://www.zhihu.com/question/2098518930415473125/answer/2102327885138749393?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "不严肃的导员",
      voteupCount: 9,
      selectedComments: [
        {
          stance: "精选评论",
          snippet: "很客观[感谢]",
        },
      ],
      effortScore: 45,
      requirements: [
        {
          sliderId: "axis_1",
          allowedLevels: [0, 1],
          minLevel: 0,
          evidence: "像开发、设计、运营这类岗位，早两年入行，攒项目、攒人脉，成长速度很快",
        },
      ],
    },
    {
      id: "answer_2099051873454106318",
      sourceTitle: "本科毕业,把精力放在找工作上面还是考研呢?",
      sourceKind: "answer",
      authorityLevel: 3,
      authorBadgeText: "青岛大学 项目管理工程硕士",
      stanceId: "work",
      shortClaim: "一份满意的好工作，讲究天时地利和人脉",
      keyPoints: [
        "出名要趁早，好工作同样要趁早，你都职场升职加薪了，研究生才来面试，说不定面试能不能通过都得你说了算。",
        "老板并不太关心你是怎么来的，只关心你会做什么。",
      ],
      summary:
        "别告诉我什么志在科研，20郎当岁儿的小年轻们，有几个能耐得住性子耐得住寂寞，再说句扎心窝子的话，你那专业有什么科研价值可言？造飞机造火箭能用得着你？\n什么？真心想要个研究生毕业证？那还不简单，在职双证硕士有的是，985211都有，而且专业还不错，用你考研三分之一的努力就能拿到。\n一份满意的好工作，讲究天时地利和人脉，此岗只应天上有，人间难得几回闻。\n等你三年研究生毕业，黄花菜早凉了。\n出名要趁早，好工作同样要趁早，你都职场升职加薪了，研究生才来面试，说不定面试能不能通过都得你说了算。\n新闻很奇怪，一边是年年骤降的生育率，给补贴也提高不了；一边是浩浩荡荡的高校毕业大军，没工作也得毕业进社会。\n那你说，失业的毕业生干啥去了？我不知道，反正饿不死，因为70/80后的父母比50/60后的父母富裕的多，即便啃老等待择业机会，也不过是多双筷子的事儿。\n✅02 研究生并没有三头六臂：\n郭德纲有句话说得很好，面试的时候面试官是不会问你乘什么交通工具来的。\n其实文凭不过是一张火车票，清华北大是软卧，研究生是高铁，本科是硬卧，专科是硬座，民办的站票，成教的厕所挤着，火车到站，都下车找工作。才发现：\n老板并不太关心你是怎么来的，只关心你会做什么。\n学历并不能决定你的上限。\n同样一份工作，比如用工量大的，什么车间流水线，你放心，这种岗位最喜欢的是技校毕业大专毕业，你研究生毕业他根本不敢录用你。",
      url: "https://www.zhihu.com/question/2098301848532825157/answer/2099051873454106318?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "青梧",
      voteupCount: 10,
      selectedComments: [
        {
          stance: "精选评论",
          snippet: "[尴尬][尴尬][尴尬]考研的热度也在降了",
        },
        {
          stance: "精选评论",
          snippet: "不管怎么选，选定后都得坚持，不能三心二意。",
        },
        {
          stance: "精选评论",
          snippet: "总能分析得那么深刻 [大笑][赞]",
        },
      ],
      effortScore: 40,
      requirements: [
        {
          sliderId: "axis_2",
          allowedLevels: [2, 3],
          minLevel: 2,
          evidence: "一份满意的好工作，讲究天时地利和人脉",
        },
      ],
    },
    {
      id: "answer_2088648357174683244",
      sourceTitle: "当代大学生毕业后是考研还是直接就业呢?",
      sourceKind: "answer",
      authorityLevel: 4,
      authorBadgeText: "浙江中医药大学 药理学硕士",
      stanceId: "depends",
      shortClaim: "关键不是考研和就业哪个更好，而是哪条路更适合你",
      keyPoints: [
        "这个问题没有统一答案，关键不是考研和就业哪个更好，而是哪条路更适合你。",
        "有些单位或者说岗位就是要硕士及以上才能报考，你要是想报，只能读个硕士。",
      ],
      summary:
        "这个问题没有统一答案，关键不是考研和就业哪个更好，而是哪条路更适合你。\n我们实际点，你可以先问自己四个问题：\n1. 我想从事的职业，是否有硬性学历门槛？有些单位或者说岗位就是要硕士及以上才能报考，你要是想报，只能读个硕士。还有些地区的人才引进只针对硕士及以上，你想走这个路，那也需要去读。\n2. 我考研是为了学术、门槛、转行，还是只是逃避就业？如果只是为了混个学历，没什么意思的。要是喜欢学术，那硕士不是终点。为了门槛，如第一条所说，可以的。为了转行，也可以，但大多会非常辛苦，毕竟跨专业了，要有心理准备。\n3. 我能否承担2—3年的时间、金钱和机会成本？时间成本2-3年肯定要的，目前大多数也是3年，至于金钱，若是之后去有人才引进政策的城市工作（一般而言，大城市补贴少，小城市补贴多），金钱损失是可以被削减的。至于机会成本，你可以理解成之前本科生就能上的工作，等你毕业可能要硕士，而且难度还增加，行情谁也无法预料，要有最坏的打算。\n4. 如果现在找工作，我能拿到什么水平的offer？这个是最现实的，举个例子，比如你满意的的工作是100分，你现在接受到的offer可以到70，那我觉得就可以了，尽善尽美不太可能，很多人60分都够不上。\n如果目标职业明确要求硕士，比如高校、科研、医学、部分法学、研发、金融核心岗、部分国企/选调等。",
      url: "https://www.zhihu.com/question/1979256030463542139/answer/2088648357174683244?utm_medium=openapi_platform&utm_source=b38f6831b176",
      authorName: "烛影摇红",
      voteupCount: 1,
      selectedComments: [],
      effortScore: 50,
      requirements: [
        {
          sliderId: "axis_1",
          allowedLevels: [2, 3],
          minLevel: 2,
          evidence: "有些单位或者说岗位就是要硕士及以上才能报考，你要是想报，只能读个硕士",
        },
      ],
    },
  ],
  xrayHooks: [],
  blindSpots: [
    {
      id: "missing_axis_0",
      missingCount: 5,
      totalCount: 6,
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
      totalCount: 6,
      title: "当前能拿到的offer水平还需要更多说明",
      detail: "多数摘要未细说 offer 门槛，不代表原回答未讨论。",
      followUpTemplate:
        "关于「毕业后，考研还是直接工作？」，能否进一步说明「当前能拿到的offer水平」会怎样影响选择？希望补充具体适用条件和可核验的依据。",
      creatorPromptTemplate:
        "围绕「毕业后，考研还是直接工作？」补充「当前能拿到的offer水平」这一角度：请区分不同现实条件，引用可核验的资料，并注明经验的适用范围。",
    },
    {
      id: "missing_axis_3",
      missingCount: 5,
      totalCount: 6,
      title: "考研的主要目的还需要更多说明",
      detail: "多数摘要未对比不同考研动机，不代表原回答未讨论。",
      followUpTemplate:
        "关于「毕业后，考研还是直接工作？」，能否进一步说明「考研的主要目的」会怎样影响选择？希望补充具体适用条件和可核验的依据。",
      creatorPromptTemplate:
        "围绕「毕业后，考研还是直接工作？」补充「考研的主要目的」这一角度：请区分不同现实条件，引用可核验的资料，并注明经验的适用范围。",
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
    targetHref: `/xray/search?q=${encodeURIComponent("普通家庭该留一线还是回老家？")}`,
    ready: true,
  },
  {
    id: "prompt_ai_tool",
    text: "小团队该选哪套 AI 编程工具？",
    targetHref: `/xray/search?q=${encodeURIComponent("小团队该选哪套 AI 编程工具？")}`,
    ready: true,
  },
  {
    id: "prompt_health",
    text: "长期熬夜有什么补救方法？",
    targetHref: `/xray/search?q=${encodeURIComponent("长期熬夜有什么补救方法？")}`,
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
    targetHref: `/xray/search?q=${encodeURIComponent("普通家庭该留一线还是回老家？")}`,
  },
  {
    id: "ai_coding_stack",
    label: "AI 编程工具怎么选",
    targetHref: `/xray/search?q=${encodeURIComponent("小团队该选哪套 AI 编程工具？")}`,
  },
  {
    id: "health_supplement",
    label: "长期熬夜怎么补救",
    targetHref: `/xray/search?q=${encodeURIComponent("长期熬夜有什么补救方法？")}`,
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

export function getXRaySandboxById(id: string): XRaySandboxData | null {
  if (id === FLAGSHIP_KAOYAN_DATA.id) {
    return FLAGSHIP_KAOYAN_DATA;
  }
  return null;
}


const EN_DISPLAY_CLAIMS: Record<string, string> = {
  answer_2098674131663337283:
    "If you already have a clear grad school target—even an advisor lined up—go all-in on the exam.",
  answer_2101209289151070468:
    "For research, academia, top tech, or central agencies, a Master's is a hard entry requirement.",
  answer_2018697470394251240:
    "If you treat grad school purely as a hesitant pros-and-cons hedge, it's very hard to succeed.",
  answer_2102327885138749393:
    "In hands-on fields like dev, design, and ops, two years of experience outweighs a degree.",
  answer_2099051873454106318:
    "A strong job offer depends on timing and network—waiting 3 years may miss the window.",
  answer_2088648357174683244:
    "Neither path is universally better—check degree bars, motivation, cost, and current offers.",
};

export const FLAGSHIP_KAOYAN_DATA_EN: XRaySandboxData = {
  ...FLAGSHIP_KAOYAN_DATA,
  questionMode: "binary",
  title: "Grad school or work right after graduation?",
  sampleLabel: "6 public Zhihu answer summaries",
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
      totalCount: 6,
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
      totalCount: 6,
      title: "Current Job Offer Level needs more context",
      detail:
        "Most summaries omit concrete offer benchmarks; original answers may still discuss them.",
      followUpTemplate:
        "On 'Grad school or work right after graduation?', how good does an entry-level offer need to be before working directly beats spending 3 years on a Master's?",
      creatorPromptTemplate:
        "Writing prompt: break down how concrete job offer quality (pay, growth, company tier) shifts the grad school vs. work decision.",
    },
    {
      id: "missing_axis_3",
      missingCount: 5,
      totalCount: 6,
      title: "Main Reason for Grad School needs more context",
      detail:
        "Most summaries don't contrast grad school motives; original answers may still discuss them.",
      followUpTemplate:
        "On 'Grad school or work right after graduation?', how do outcomes differ between people pursuing a hard degree bar vs. people unsure about entering the job market?",
      creatorPromptTemplate:
        "Writing prompt: compare real outcomes across different grad school motivations—hard degree requirements, research interest, and delaying employment.",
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
    targetHref: `/xray/search?q=${encodeURIComponent("普通家庭该留一线还是回老家？")}`,
    ready: true,
  },
  {
    id: "prompt_ai_tool",
    text: "Which AI coding tools should a small team pick?",
    targetHref: `/xray/search?q=${encodeURIComponent("小团队该选哪套 AI 编程工具？")}`,
    ready: true,
  },
  {
    id: "prompt_health",
    text: "How to recover from staying up late frequently?",
    targetHref: `/xray/search?q=${encodeURIComponent("长期熬夜有什么补救方法？")}`,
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
    targetHref: `/xray/search?q=${encodeURIComponent("普通家庭该留一线还是回老家？")}`,
  },
  {
    id: "ai_coding_stack",
    label: "Picking AI coding tools",
    targetHref: `/xray/search?q=${encodeURIComponent("小团队该选哪套 AI 编程工具？")}`,
  },
  {
    id: "health_supplement",
    label: "Late-night recovery tips",
    targetHref: `/xray/search?q=${encodeURIComponent("长期熬夜有什么补救方法？")}`,
  },
];

const FLAGSHIP_KAOYAN_ALIASES: ReadonlyArray<string> = [
  "毕业后考研还是直接工作",
  "毕业后考研还是找工作",
  "考研还是直接工作",
  "毕业后是考研还是直接工作",
  "毕业后是考研还是找工作",
  "毕业后考研还是工作",
  "本科毕业考研还是直接工作",
  "gradschoolorworkrightaftergraduation",
  "kaoyan2026",
];

function normalizePresetMatchKey(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s,.;:!?'"`~@#$%^&*()\-_=+[\]{}\\|/<>，。！？；：、（）【】《》“”‘’—…·]+/g, "");
}

/**
 * 判断用户输入的问题文本或链接是否与预置旗舰真题同题；
 * 命中则返回对应的预置沙盘路由（确保首页卡片、浮出提交与手动搜索 100% 一致）。
 */
export function matchPresetSandboxRoute(rawQuery: string): string | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  if (trimmed === FLAGSHIP_KAOYAN_DATA.questionUrl) {
    return "/xray/kaoyan_2026";
  }

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    // keep raw string if not URI-encoded
  }

  if (
    decoded === FLAGSHIP_KAOYAN_DATA.questionUrl ||
    decoded.indexOf("question/" + FLAGSHIP_KAOYAN_DATA.questionId) !== -1
  ) {
    return "/xray/kaoyan_2026";
  }

  const normalized = normalizePresetMatchKey(decoded);
  if (!normalized) return null;

  for (let i = 0; i < FLAGSHIP_KAOYAN_ALIASES.length; i++) {
    if (normalized === FLAGSHIP_KAOYAN_ALIASES[i]) {
      return "/xray/kaoyan_2026";
    }
  }
  return null;
}

export function getLocalizedFlagshipData(locale: Locale): XRaySandboxData {
  return locale === "en" ? FLAGSHIP_KAOYAN_DATA_EN : FLAGSHIP_KAOYAN_DATA;
}

const FLAGSHIP_EXTERNAL_SOURCES: FactBenchExternalSource[] = [
  {
    id: "ext_94f1535f4068",
    title: "我国年毕业硕士生人数首次超过100万人_南方+_南方plus",
    summary:
      "7月6日,教育部发布《2025年全国教育事业发展统计公报》。公报显示,2025年全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。在学研究生429.95万人,其中博士生75.36万人,硕士生354.60万人。毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。 《2024年全国教育事业发展统计公报》显示,2024年全国共招收研究生135.68万人。其中,招收博士生17.11万人,硕士生118.57万人。在学研究生409.54万人。其中,在学博士生67.63万人,在学硕士生341.92万人。毕业研究生108.36万人,其中,毕业博士生9.72万人,毕业硕士生98.64万人。",
    url: "https://www.nfnews.com/content/96qKYddryM.html",
    host: "www.nfnews.com",
    authorityLevel: 4,
    editTime: 1783466460,
    publishedLabel: "2026-07",
  },
  {
    id: "ext_8990630ee21b",
    title: "教育部数据:10年间硕士招生规模增长110%_腾讯新闻",
    summary:
      "10月15日,2027年全国硕士研究生招生考试报名正式启动。升学读研,既是青年人提升自我能力、完善职业规划的重要路径,也是我国高层次人才自主培养体系中的关键一环。根据教育部数据,近十年来我国硕士招生、在学、毕业规模均实现翻倍增长,为储备和培育高层次人才、支撑国家战略提供了人才支持。 教育部发布的全国教育事业发展统计公报显示,2016—2025年我国硕士研究生培养规模稳步增长,硕士招生、在学、毕业人数均实现翻倍。具体来看,2016年硕士招生人数为59.0万人,到2025年达到123.7万人,增幅为110%。",
    url: "https://news.qq.com/rain/a/20261019A0BD9600",
    host: "news.qq.com",
    authorityLevel: 3,
    editTime: 1792404180,
    publishedLabel: "2026-10",
  },
  {
    id: "ext_cfa9a8701ad6",
    title: "本科VS研究生,这些行业薪资差15万+!省人社厅数据出炉-新东方网",
    summary:
      "近日,省人社厅发布《2024年高校毕业生薪酬调查报告》,数据显示: 多个行业本科与研究生学历起薪差距超过15万元。这一差距在科技、金融和高端制造业尤为明显 。在半导体芯片设计行业,研究生平均起薪28.5万元,本科生仅11.2万元,差距达17.3万元;人工智能算法领域,研究生起薪32.8万元,本科生13.5万元,差距19.3万元。 报告也指出,学历溢价存在明显的专业和行业差异。对于计算机科学、金融工程、临床医学等知识密集型专业,攻读研究生回报率。但对于更看重经验积累和人际能力的行业,如设计、广告、部分新媒体运营岗位,工作经验的价值可能超过学历提升。",
    url: "https://kaoyan.xdf.cn/202509/14947447.html",
    host: "kaoyan.xdf.cn",
    authorityLevel: 3,
    editTime: 1758166740,
    publishedLabel: "2025-09",
  },
];

export const FLAGSHIP_KAOYAN_FACT_BENCH: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: FLAGSHIP_EXTERNAL_SOURCES,
  nodeBenchById: {
    answer_2098674131663337283: {
      nodeId: "answer_2098674131663337283",
      verdictType: "corroborated",
      zhihuClaimSnippet:
        "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研",
      externalSourceId: "ext_94f1535f4068",
      externalQuote:
        "2025年全国共招收研究生143.85万人,其中博士生20.16万人,硕士生123.68万人。",
      comparisonNote:
        "教育部统计公报显示近年硕博扩招与毕业人数持续走高，若目标不笃定则越早切入秋招越主动。",
      followUpPrompt:
        "结合近两年硕士毕业人数突破百万的数据，如果考研目标不够笃定，秋招保底具体该怎么安排？",
    },
    answer_2101209289151070468: {
      nodeId: "answer_2101209289151070468",
      verdictType: "corroborated",
      zhihuClaimSnippet:
        "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
      externalSourceId: "ext_cfa9a8701ad6",
      externalQuote:
        "多个行业本科与研究生学历起薪差距超过15万元。这一差距在科技、金融和高端制造业尤为明显 。",
      comparisonNote:
        "省人社厅毕业生薪酬调查报告同样指出，芯片、算法等知识密集型岗位硕士学历溢价明显。",
      followUpPrompt:
        "在科技和高端制造之外，哪些细分岗位的学历门槛依然比较刚性？",
    },
    answer_2018697470394251240: {
      nodeId: "answer_2018697470394251240",
      verdictType: "no_hard_evidence",
      zhihuClaimSnippet:
        "考研不是权衡利弊，如果你把考研当做权衡利弊的话，实际上也很难考上",
      comparisonNote:
        "备考内驱力与个人心理认可属于个体经验观察，站外官方统计暂未直接覆盖此类心理动因。",
      followUpPrompt:
        "工作几年后再回头备考，心理状态和实际备考效率具体会遇到哪些挑战？",
    },
    answer_2102327885138749393: {
      nodeId: "answer_2102327885138749393",
      verdictType: "corroborated",
      zhihuClaimSnippet: "有些专业，经验远比一纸学历值钱",
      externalSourceId: "ext_cfa9a8701ad6",
      externalQuote:
        "但对于更看重经验积累和人际能力的行业,如设计、广告、部分新媒体运营岗位,工作经验的价值可能超过学历提升。",
      comparisonNote:
        "人社厅调研结论与该回答一致：设计、运营等实务导向岗位中工作经验回报常高于学历提升。",
      followUpPrompt:
        "在开发、设计、运营岗位上工作两三年后，后续晋升是否还会遇到学历天花板？",
    },
    answer_2099051873454106318: {
      nodeId: "answer_2099051873454106318",
      verdictType: "context_shift",
      zhihuClaimSnippet: "一份满意的好工作，讲究天时地利和人脉",
      externalSourceId: "ext_8990630ee21b",
      externalQuote:
        "具体来看,2016年硕士招生人数为59.0万人,到2025年达到123.7万人,增幅为110%。",
      comparisonNote:
        "近年硕士招生规模十年翻倍且非全日制双证同样需通过全国统考，部分大厂初筛仍看学历门槛。",
      followUpPrompt:
        "现在在职双证硕士也参加全国统考且竞争不低，这类路线对职场人实际门槛如何？",
    },
    answer_2088648357174683244: {
      nodeId: "answer_2088648357174683244",
      verdictType: "context_shift",
      zhihuClaimSnippet: "关键不是考研和就业哪个更好，而是哪条路更适合你",
      externalSourceId: "ext_94f1535f4068",
      externalQuote:
        "毕业研究生116.65万人,其中博士生11.29万人,硕士生105.36万人。",
      comparisonNote:
        "2025 年全国毕业硕士生首次破百万，评估读研 2–3 年机会成本时需同步考虑届时竞争密度。",
      followUpPrompt:
        "在年毕业硕士已超百万的背景下，算 2–3 年机会成本有哪些行业要重点避开？",
    },
  },
  nodeAlerts: {
    answer_2098674131663337283: {
      kind: "corroborated",
      badgeText: "✓ 站外有佐证",
      zhihuClaimSnippet:
        "如果一开始就是准备考研，有明确的方向和目标，甚至导师都找好了，那没什么好说的，肯定是专心考研",
      warningReason:
        "教育部统计公报显示近年硕博扩招与毕业人数持续走高，若目标不笃定则越早切入秋招越主动。",
      sourceTitle: "我国年毕业硕士生人数首次超过100万人_南方+_南方plus",
      sourceHost: "www.nfnews.com",
      sourceUrl: "https://www.nfnews.com/content/96qKYddryM.html",
      authorityLevel: 4,
      publishedYear: "2026",
    },
    answer_2101209289151070468: {
      kind: "corroborated",
      badgeText: "✓ 站外有佐证",
      zhihuClaimSnippet:
        "如果确定要更高的就业起点，想搞科研、进高校、进头部大厂，或是报考中央机关，学历就是一道硬门槛",
      warningReason:
        "省人社厅毕业生薪酬调查报告同样指出，芯片、算法等知识密集型岗位硕士学历溢价明显。",
      sourceTitle: "本科VS研究生,这些行业薪资差15万+!省人社厅数据出炉-新东方网",
      sourceHost: "kaoyan.xdf.cn",
      sourceUrl: "https://kaoyan.xdf.cn/202509/14947447.html",
      authorityLevel: 3,
      publishedYear: "2025",
    },
    answer_2102327885138749393: {
      kind: "corroborated",
      badgeText: "✓ 站外有佐证",
      zhihuClaimSnippet: "有些专业，经验远比一纸学历值钱",
      warningReason:
        "人社厅调研结论与该回答一致：设计、运营等实务导向岗位中工作经验回报常高于学历提升。",
      sourceTitle: "本科VS研究生,这些行业薪资差15万+!省人社厅数据出炉-新东方网",
      sourceHost: "kaoyan.xdf.cn",
      sourceUrl: "https://kaoyan.xdf.cn/202509/14947447.html",
      authorityLevel: 3,
      publishedYear: "2025",
    },
    answer_2099051873454106318: {
      kind: "context_shift",
      badgeText: "⚠ 站外有变化",
      zhihuClaimSnippet: "一份满意的好工作，讲究天时地利和人脉",
      warningReason:
        "近年硕士招生规模十年翻倍且非全日制双证同样需通过全国统考，部分大厂初筛仍看学历门槛。",
      sourceTitle: "教育部数据:10年间硕士招生规模增长110%_腾讯新闻",
      sourceHost: "news.qq.com",
      sourceUrl: "https://news.qq.com/rain/a/20261019A0BD9600",
      authorityLevel: 3,
      publishedYear: "2026",
    },
    answer_2088648357174683244: {
      kind: "context_shift",
      badgeText: "⚠ 站外有变化",
      zhihuClaimSnippet: "关键不是考研和就业哪个更好，而是哪条路更适合你",
      warningReason:
        "2025 年全国毕业硕士生首次破百万，评估读研 2–3 年机会成本时需同步考虑届时竞争密度。",
      sourceTitle: "我国年毕业硕士生人数首次超过100万人_南方+_南方plus",
      sourceHost: "www.nfnews.com",
      sourceUrl: "https://www.nfnews.com/content/96qKYddryM.html",
      authorityLevel: 4,
      publishedYear: "2026",
    },
  },
  checkedAt: "2026-11-25T15:26:00.000Z",
};

export const FLAGSHIP_KAOYAN_FACT_BENCH_EN: FactBenchResult = {
  ...FLAGSHIP_KAOYAN_FACT_BENCH,
  nodeBenchById: {
    answer_2098674131663337283: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2098674131663337283,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2098674131663337283,
      comparisonNote:
        "MOE statistics confirm expanding graduate enrollment and rising competition—entering campus recruiting early helps if your grad target isn't firm.",
      followUpPrompt:
        "With Master's graduates surpassing 1M annually, how should undecided students balance fall recruiting with exam prep?",
    },
    answer_2101209289151070468: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2101209289151070468,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2101209289151070468,
      comparisonNote:
        "Provincial HR salary surveys also highlight substantial starting pay premiums for Master's holders in chips, AI algorithms, and finance.",
      followUpPrompt:
        "Beyond R&D and finance, which specialized tracks still enforce a strict Master's cutoff?",
    },
    answer_2018697470394251240: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2018697470394251240,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2018697470394251240,
      comparisonNote:
        "Intrinsic motivation and mindset reflect personal experience—external public statistics do not directly measure psychological commitment.",
      followUpPrompt:
        "After working a few years first, what practical challenges come with returning for the graduate entrance exam?",
    },
    answer_2102327885138749393: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2102327885138749393,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2102327885138749393,
      comparisonNote:
        "HR survey findings align with this view: in design and operations, hands-on experience often outweighs an extra degree.",
      followUpPrompt:
        "After 2–3 years in dev, design, or ops, does a Bachelor's degree still hit a promotion ceiling later on?",
    },
    answer_2099051873454106318: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2099051873454106318,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2099051873454106318,
      comparisonNote:
        "Master's intake doubled over 10 years and part-time dual-cert programs still require national exams, while some firms screen degrees early.",
      followUpPrompt:
        "Since part-time dual-cert Master's programs also require the national exam now, how realistic is that fallback?",
    },
    answer_2088648357174683244: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeBenchById.answer_2088648357174683244,
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2088648357174683244,
      comparisonNote:
        "With 2025 Master's graduates exceeding 1.05M, weighing 2–3 years of opportunity cost requires factoring in future cohort density.",
      followUpPrompt:
        "Given 1M+ Master's graduates per year, which sectors make a 3-year degree least cost-effective?",
    },
  },
  nodeAlerts: {
    answer_2098674131663337283: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeAlerts.answer_2098674131663337283,
      badgeText: "✓ External match",
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2098674131663337283,
      warningReason:
        "MOE statistics confirm expanding graduate enrollment and rising competition—entering campus recruiting early helps if your grad target isn't firm.",
    },
    answer_2101209289151070468: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeAlerts.answer_2101209289151070468,
      badgeText: "✓ External match",
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2101209289151070468,
      warningReason:
        "Provincial HR salary surveys also highlight substantial starting pay premiums for Master's holders in chips, AI algorithms, and finance.",
    },
    answer_2102327885138749393: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeAlerts.answer_2102327885138749393,
      badgeText: "✓ External match",
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2102327885138749393,
      warningReason:
        "HR survey findings align with this view: in design and operations, hands-on experience often outweighs an extra degree.",
    },
    answer_2099051873454106318: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeAlerts.answer_2099051873454106318,
      badgeText: "⚠ External update",
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2099051873454106318,
      warningReason:
        "Master's intake doubled over 10 years and part-time dual-cert programs still require national exams, while some firms screen degrees early.",
    },
    answer_2088648357174683244: {
      ...FLAGSHIP_KAOYAN_FACT_BENCH.nodeAlerts.answer_2088648357174683244,
      badgeText: "⚠ External update",
      zhihuClaimSnippet: EN_DISPLAY_CLAIMS.answer_2088648357174683244,
      warningReason:
        "With 2025 Master's graduates exceeding 1.05M, weighing 2–3 years of opportunity cost requires factoring in future cohort density.",
    },
  },
};

export function getFlagshipFallbackFactBench(locale: Locale): FactBenchResult {
  return locale === "en" ? FLAGSHIP_KAOYAN_FACT_BENCH_EN : FLAGSHIP_KAOYAN_FACT_BENCH;
}
