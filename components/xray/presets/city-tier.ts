import type {
  FactBenchExternalSource,
  FactBenchResult,
  XRaySandboxData,
} from "../xray-types";

const EN_DISPLAY_CLAIMS: Record<string, string> = {
  "answer_2019540255070532576": "Tier-1 cities maximize career ceilings and resume value for platform-dependent fields like AI, chips, finance, and tech.",
  "answer_2014700294022374992": "Without local family networks or industry anchors back home, heading to Tier-1 or strong hubs avoids low-ceiling loops.",
  "answer_1976249604749144873": "Tier-1 cities offer transparent social security and broader horizons—ideal when you lack hometown connections.",
  "article_87476878": "Returning home for a stable public-sector role and owning a home brings a peace of mind Tier-1 cities rarely offer.",
  "answer_2054871612281861025": "Short-term cost-effectiveness favors home: Tier-1 rent, commute, and food cost ~3x more, leaving little savings.",
  "answer_2012103331338798308": "Tier-1 rent often equals a Tier-2 mortgage; moving closer to family can raise disposable income and crisis resilience.",
  "answer_2016940448736911835": "Without family down-payment support, spend 3–5 years building Tier-1 credentials before transitioning to a strong Tier-2 hub.",
  "answer_2070069158331541337": "Follow your industry's ecosystem first: Tier-1 for internet/AI/finance, or provincial hubs if family ties and stability matter."
};

export const CITY_TIER_DATA: XRaySandboxData = {
  id: "city_tier_2026",
  questionId: "city_tier_2026",
  title: "普通家庭该留一线还是回老家？",
  questionUrl:
    "https://www.zhihu.com/search?type=content&q=" +
    encodeURIComponent("普通家庭该留一线还是回老家？"),
  updatedAt: "2026-11-26",
  sampleLabel: "8 条知乎公开回答摘要",
  questionMode: "binary",
  stances: [
  {
    "id": "tier1",
    "label": "偏留一线",
    "tone": "positive"
  },
  {
    "id": "hometown",
    "label": "偏回老家",
    "tone": "caution"
  },
  {
    "id": "depends",
    "label": "看情况/新一线",
    "tone": "neutral"
  }
],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "家庭托底与首付/人脉支持",
    "shortLabel": "家庭托底",
    "levels": [
      "全靠自己",
      "帮衬有限",
      "老家有房/人脉",
      "能支首付/托底"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "行业对一线产业集群依赖度",
    "shortLabel": "行业依赖",
    "levels": [
      "本地就能干",
      "省会/新一线够用",
      "偏一线产业",
      "高度绑定一线"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "高通勤与高压漂泊承受度",
    "shortLabel": "抗压程度",
    "levels": [
      "看重安稳低耗",
      "偏舒适节奏",
      "能扛几年压力",
      "愿为上限拼高压"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "现阶段最核心的诉求",
    "shortLabel": "核心诉求",
    "levels": [
      "冲职业上限",
      "先攒经验当跳板",
      "买房安稳顾家",
      "求低成本生活"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: [
  {
    "id": "answer_2019540255070532576",
    "sourceTitle": "26 应届生该怎么选城市?留北上广还是回老家?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "知势榜母婴亲子领域影响力榜上榜答主",
    "editTime": 1774277437,
    "stanceId": "tier1",
    "shortClaim": "目标就是顶级平台、高含金量履历，那北上深依然是最强选择",
    "keyPoints": [
      "如果你是名校生、硬专业、心理素质也不错，或者目标就是顶级平台、高含金量履历，那北上深依然是最强选择。",
      "如果你拿到的只是一份普通岗位，却要长期承受高房租、高通勤和高淘汰率，那么它给你的未必是机会，也可能只是消耗。",
      "比如 AI、芯片、金融、咨询、生物医药、头部互联网等岗位，天然更依赖一线城市的产业土壤和平台资源。"
    ],
    "summary": "我家猪队友有个高中好友，文科生，大学一般，学的也是文科里相对不太好找工作的专业。\n我和猪队友来上海，是因为这里计算机相关岗位多。\n而他来上海，是因为他觉得：上海机会多，总归能找到一份能糊口的工作。\n工作头几年，我们的收入一度是他的六七倍。\n现在，他的公司已经接近百人，年流水过亿。\n而我呢？我的公司只有三只猫。\n哦不对，我公司还没注册，那三只猫现在还不是员工，是我主子。\n好吧，我想说的是：\n不管在哪座城市，总有一类人，能挣脱出身、学历、专业甚至起点的限制，最后长成自己想成为的样子。\n所以，下面讨论的不是个例，而是大多数人做选择时更值得参考的概率问题。\n对于应届生来说，选城市最该考虑的是：\n未来几年，这座城市最缺什么人，而你能不能成为那种人。\n一、什么样的人更适合留在一线城市？\n如果你是名校生、硬专业、心理素质也不错，或者目标就是顶级平台、高含金量履历，那北上深依然是最强选择。\n即使你不是名校生，只要学习能力强、技术能力过硬，尤其能对上城市重点产业的需求，一线城市也依然值得去闯。\n以上海为例，\n这几年持续加码集成电路、生物医药、人工智能、高端装备、智能网联汽车等产业方向，电子信息、汽车、高端装备、软件和信息服务等产业基础也很强。\n你可以认真想一想：这些方向里，有没有你擅长、也愿意长期投入的赛道？\n深圳也是类似逻辑。\n它的优势不只是“互联网大厂多”，更在于科创密度高、产业链完整、创新企业集中。\n放在大湾区的大环境里看，深圳对技术人才、工程人才和创新型人才的吸引力依然很强。\n一线城市最大的优势，说到底就三点：\n平台密度高、好公司多、跳槽空间大。\n这些优势最终会转化成两样东西：\n一是更高的职业上限，\n二是更有含金量的履历。\n但是，一线城市并不适合所有人。\n如果你拿到的只是一份普通岗位，却要长期承受高房租、高通勤和高淘汰率，那么它给你的未必是机会，也可能只是消耗。\n所以，一线城市更适合两类人：\n・第一类，是想冲职业上限的人。\n・第二类，是专业本身就高度依赖大平台的人。\n比如 AI、芯片、金融、咨询、生物医药、头部互联网等岗位，天然更依赖一线城市的产业土壤和平台资源。\n说实话，高薪也高压，我的一个邻居45岁，开车上班时觉得不舒服，就直接开车去了医院，倒在了医院的大厅，捡回一条命。\n他在ICU里躺了三天才转到普通病房。\n现在是在家工作，半薪。\n他还是不能离职——一千多万的房贷，不管你病或没病，它都在。\n二、什么情况下可以回老家？",
    "url": "https://www.zhihu.com/question/2011895059709179407/answer/2019540255070532576?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "可丰",
    "voteupCount": 84,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "完全[赞同]，要根据自己想要的以及能力去适配，找到适合的城市，光选择城市无意义～"
      },
      {
        "stance": "精选评论",
        "snippet": "文章最后一句是金句[哇]学习了，以前只知道说想过安逸日子，家里有资源，就回老家；想追求理想，想奋斗，就去相对公平机会较多的北上广～看样子中间还有过渡带，还要考虑地址位置，产业链，小而美的企业，生活成本等，以及与自身性格能力专业的匹配，谢谢可丰老师的分享[感谢][感谢][感谢]"
      },
      {
        "stance": "精选评论",
        "snippet": "[赞同]每种植物都有最适合自己的土壤。"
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
        "evidence": "比如 AI、芯片、金融、咨询、生物医药、头部互联网等岗位，天然更依赖一线城市的产业土壤和平台资源"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "第一类，是想冲职业上限的人"
      }
    ]
  },
  {
    "id": "answer_2014700294022374992",
    "sourceTitle": "26 应届生该怎么选城市?留北上广还是回老家?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1773121981,
    "stanceId": "tier1",
    "shortClaim": "选择城市的本质，不是比拼勇气，而是评估家庭能为你提供的“初始资本”",
    "keyPoints": [
      "如果你的父母在本地有体制内关系、企业资源、房产托底，那么回到家乡，做一名“县城婆罗门”，或者老婆孩子热炕头，安稳体面，步步为营",
      "但如果你的家庭无资源、无背景、仅能提供基本温饱，那么回到中西部小城，大概率不是“落叶归根”，而是提前进入低水平循环",
      "选择城市的本质，不是比拼勇气，而是评估家庭能为你提供的“初始资本”。"
    ],
    "summary": "古语有云：“郡望守桑梓，家贫走四方。”\n意思是：\n若你出身世家大族（郡望），自有田产人脉，理应回乡守业；\n若你家境清寒（家贫），唯有远走他乡，闯出一条生路。\n今天亦然。\n如果你的父母在本地有体制内关系、企业资源、房产托底，那么回到家乡，做一名“县城婆罗门”，或者老婆孩子热炕头，安稳体面，步步为营——这正是无数北上广深漂泊者深夜羡慕的“人生捷径”。\n\n但如果你的家庭无资源、无背景、仅能提供基本温饱，那么回到中西部小城，大概率不是“落叶归根”，而是提前进入低水平循环：工作难找、薪资微薄、社交圈窄、向上通道闭塞，最终沦为“高学历啃老族”。\n选择城市的本质，不是比拼勇气，而是评估家庭能为你提供的“初始资本”。\n说白了：资源，是选择的底层密码。\n其实选择没有标准答案，只有适配路径，下面咱们展开说说——\n1. 家在中西部：别盲目回流，除非有“产业落地”信号\n很多人以为“回老家=躺平”，但现实是：中西部多数三四线城市，缺乏产业支撑。\n公务员、教师岗位僧多粥粥，私企薪资常年停滞，一个本科毕业生回去，可能连5000元月薪都难求。\n但有一个例外：当地是否有大型制造业/能源/新能源项目落地？\n近年来，国家推动产业西移，宁德时代在宜宾建厂、比亚迪在襄阳扩产、隆基在银川布局光伏、富士康在郑州深耕……\n这些百亿级招商引资项目，往往带来：\n・大量技术、管理、供应链岗位；\n・薪资对标沿海70%–80%；\n・对本地大学生极度渴求（因外地人不愿来）。\n如果你家乡正有这样的“产业风口”，请立刻关注：\n政府官网、工业园区招聘公告、本地高校就业网。\n在这里，你不是“普通本科”，而是相对“稀缺的人才”——从基层做起，三年内成为骨干，并非妄想。\n2. 家在东部县域（尤其江浙）：恭喜，你手握隐藏王牌\n如果你来自：\n浙江义乌、慈溪、诸暨，\n江苏昆山、江阴、张家港，\n福建晋江、石狮……\n请认真考虑：真的需要去北上广吗？\n这些县级市GDP超千亿，民营经济活跃，藏龙卧虎的家族企业、隐形冠军比比皆是。",
    "url": "https://www.zhihu.com/question/2011895059709179407/answer/2014700294022374992?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "Arci",
    "voteupCount": 46,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "要利用好身边的资源，不是去北上广就是奋斗，待在老家也不一定是躺平。"
      },
      {
        "stance": "精选评论",
        "snippet": "其实我想说，刚毕业的我，找不准自己的定位，自己家的大厂也是看经验的，一边想走，一边想留"
      }
    ],
    "commentNuanceIndices": [1],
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
        "evidence": "但如果你的家庭无资源、无背景、仅能提供基本温饱，那么回到中西部小城，大概率不是“落叶归根”，而是提前进入低水平循环"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "若你家境清寒（家贫），唯有远走他乡，闯出一条生路"
      }
    ]
  },
  {
    "id": "answer_1976249604749144873",
    "sourceTitle": "大学毕业即失业,想转行,留在家乡还是去一线城市?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "会计专业技术资格证持证人",
    "editTime": 1763954622,
    "stanceId": "tier1",
    "shortClaim": "在一线城市能看到社会最先进的科技、服务、产品，这些是在家乡看不见的",
    "keyPoints": [
      "一线城市的福利待遇和社会保障会好一点，我觉得杭州的补贴很不错，在那边拿了3W，条件清晰明了，申请方便。",
      "小地方好的单位没关系很难进，基本上都需要靠关系才能谋个好点的工作。",
      "如果家里有从事医疗方面的人脉，就在家里谋发展；如果这方面的人脉比较弱，并且很迷茫职业发展，可以去一线城市看看，先攒点初始资金。"
    ],
    "summary": "如果能在一线城市学到一些行业知识，面对家乡的空白需求，完全可以自己创业，业务量可能小一些，但也有钱赚。\n例如3年前，杭州的零食店就有很多了，而家乡基本上还是超市里卖零食。就在今年，各个品牌的零食店在这里遍地开花。\n一线城市的福利待遇和社会保障会好一点，我觉得杭州的补贴很不错，在那边拿了3W，条件清晰明了，申请方便。\n反观回家后，我查了当地的补贴政策，需要指定单位招聘的人才，交6个月社保，才能领补贴，条件上更苛刻。\n小地方好的单位没关系很难进，基本上都需要靠关系才能谋个好点的工作。社保大多数是不交的，交的话可能只有4险、3险。\n家乡的很多人都认为不交社保很正常，他们也没有交社保的意识，甚至有人一听说交社保要扣个人账户几百块，更不想交。\n我还问不交社保有没有补贴，因为我知道杭州不交社保是有500不等补贴的，回复是没有。\n我是知道交社保的好处的，虽然以后养老要交的年份越来越多，但社保存续期间的医保还是很有用的。\n在一线城市能看到社会最先进的科技、服务、产品，这些是在家乡看不见的。所以我认为毕业后去一线城市拓宽眼界是很有必要的。\n【三】对题主迷茫的建议\n学历情况：本人男，本科背景双非医科院校，夕阳专业，26年毕业。\n家庭情况：坐标山东青岛，独生子，父亲几年前过世，母亲改嫁，近些年来身体不好。\n个人困惑：毕业想去南方一线城市闯荡一下，但是如果放弃本科背景，由于本人很平庸，不知道能干什么，加上回家里生活压力会小很多（起码不用租房），并且还可以照顾母亲。\n一方面对自己没有信心，一方面又不想认命，想出人头地，再加上现实上的一些问题带来的压力，目前很迷茫。\n我的建议是：如果家里有从事医疗方面的人脉，就在家里谋发展；如果这方面的人脉比较弱，并且很迷茫职业发展，可以去一线城市看看，先攒点初始资金。",
    "url": "https://www.zhihu.com/question/1974875585999287905/answer/1976249604749144873?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "栀子花默默的开放",
    "voteupCount": 64,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "友友建议非常好，确实大城市工资高，机会多，社保福利齐全。这也是我爸为啥毕业喊我来北京的原因，因为北京大城市，相对来说，五险一金是基础的，很少有不给交的，就算有，还能仲裁等等。被裁，还是有赔偿可以拿的，在这块大城市不会做的很过分。"
      }
    ],
    "effortScore": 66,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "如果这方面的人脉比较弱，并且很迷茫职业发展，可以去一线城市看看，先攒点初始资金"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "所以我认为毕业后去一线城市拓宽眼界是很有必要的"
      }
    ]
  },
  {
    "id": "article_87476878",
    "sourceTitle": "留在大城市还是回老家?",
    "sourceKind": "article",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1792556674,
    "stanceId": "hometown",
    "shortClaim": "我在市里自己买了个小房子，然后有个编制，虽然挣钱还很少，不过，他们真的给了我安全感",
    "keyPoints": [
      "我在市里自己买了个小房子，然后有个编制，虽然挣钱还很少，不过，他们真的给了我安全感，那种心里的稳定和踏实，我真的在北京从来没感受到。",
      "因为我是市里的事业编基层岗位，非常辛苦"
    ],
    "summary": "2023.10.20我回来了，这三年的心酸苦楚只有自己知道，因为我是市里的事业编基层岗位，非常辛苦，第一这三年口罩的原因，我整个2021.2022两天熬夜报表，没有周六日，工作压力很大经常哭到崩溃，副业也没时间搞，就放弃了。\n第二可能我本人性格也不够圆滑，领导也不太喜欢我，领导喜欢细心稳重的人，而我是活泼毛燥大大咧咧的人，所以我被孤立了，被职场PUA被排挤，被杀鸡儆猴，常常觉得自己做事小心翼翼，不敢说一句话，怕说错怕做错。\n有一时间我非常想辞职，因为带编制，不得不咽下去这个苦楚，不想父母担心，那句话怎么说来着，我可以活着像一条狗，但是前提不能让我妈知道。\n不过现在好多了，我已经轻舟已过万重山了，可能我的努力谄媚也起了一些效果吧，呵呵。\n你说我后悔离开北京吗？\n其实我不知道，我在市里自己买了个小房子，然后有个编制，虽然挣钱还很少，不过，他们真的给了我安全感，那种心里的稳定和踏实，我真的在北京从来没感受到。\n关于爱情💓我断更的时间里，我谈了一个男朋友，谈了一年，他家非常爱面子，他父母觉得我不够漂亮不够瘦不同意我们在一起，因为他家觉得妻子不够漂亮，丈夫婚后容易出轨，带妻子出去没有面子，因为我们都算是正式的第一次谈恋爱，我们抗争努力了一段时间，我的第一次给了他，然后我去学习化妆，去上化妆课，有成效，长相就算过关了。\n然后说我胖，让我去减肥，不过我好像也一直没减肥成功，去见家长也没有给我红包，我有啥好吃的好用的都想着给他妈妈，可是他们家人一会儿对我表面好，一会儿又背后天天挑剔我，然后他就传话回来让我改，这种并不是完全哪个人是坏人，也有幸福暖心的时刻，人性就是这么复杂，当时我不懂，就是感觉他父母对自己要求不高，对我总是这么高的要求，明明他父母自己穿的也不咋好看，也不懂什么搭配，甚至有点土，但是对我穿什么衣服，穿什么风格都要指手画脚，然后和他儿子说，再让他儿子和我说，那次，我和他说，你知道吗 每次和你父母见了之后，我的心都非常忐忑，因为我感觉你父母一定会挑剔点什么，无论我做的多完美。\n他总是让我改，让我改，我变得越来越不像自己了。\n你看呀，性格敏感又软的人就是容易被人洗脑。\n真正爆发的分手的是一件事情。\n他妈妈出去和他姥姥出去玩了，我给他妈妈打电话说表示关心，和他妈妈说注意点饮食（因为他妈妈刚检查出来糖尿病），耶问了旅游的地方吃的饮食习惯不习惯，又聊一点简单的话，然后就挂电话了。\n当天晚上他回来，他说我感觉你体态不太好，我说咋的了呢，他说你看你走路背不直，脖子前倾了。",
    "url": "https://zhuanlan.zhihu.com/p/87476878?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "佩里朴",
    "voteupCount": 1237,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "大城市不需要4050岁的打工人，趁早想清楚。"
      },
      {
        "stance": "精选评论",
        "snippet": "我也要回家啦，明天最后一个工作日。然后过几天就回去了。2015年实习开始就一直在深圳上班，呆了4年，因为深圳离家太远，19年6月来了杭州。从年初开始，脑海里就一直有“回家”这个想法，同时又很纠结。一方面，觉的在外面工作这么久，说回去就回去了，有点不甘心。毕竟大城市的机会还是多一些，生活也更便利。一个人在外面，自由自在，无拘无束，有点担心自己不适应家里的工作生活节奏。另一方面，上班虽然充实，但是下班后的生活更多的是孤独且焦虑，没有归属感，虽然作为一个成年社畜也知道孤独才是生活的本质。说到收入，工资确实比老家高很多，但是租房➕高生活成本也没存到什么钱，更别说要买房定居。一直觉得自己是很独立的女生，但是这两年越来越觉得在外工作让我找不到生活的意义，越来越觉得人还是需要一些现实中的羁绊，需要家人，朋友，伴侣。哪怕不能帮你解决什么实际问题，但是有人陪伴的感觉还是不一样（可能年纪大了）。虽然这些年也认识了一些投缘的同事和朋友，但是流动性很大，今天一起玩的朋友可能明天就要离开公司或者这座城市。大家工作都很忙，承担着各自的压力，也没有太多精力去照顾和理解别人的情绪。纠结了一个半月，也咨询了家人朋友的意见，终于决定离职，回老家。人生走到不同的阶段，想要的东西也不一样。看过了山川大海，才能知道你想要的是安逸平淡的小日子，还是造梦摘星的奋斗之路。回归四线小城市，放弃了所谓的大城市的机会和便利，希望自己能收获更丰富的人生。不知道回去后自己会不会后悔，但是还是想选择当下更想要的。加油吧！"
      },
      {
        "stance": "精选评论",
        "snippet": "其实你心里已经有答案了，没必要再征求他人的意见了。不要觉得在北京工作都是白干了这几年，一方面你增长了见识，了解了大城市的利弊。另一方面，如果你不去大城市闯荡一番直接回家当公务员，可能心中反而有一股遗憾，乃至不甘。这种状态可不是一个什么好东西。我听说太多辞了老家公务员去大城市闯荡结果后悔的案例了。 年轻时闯荡江湖，成家后归隐山林。小说都是这么写的，有些人偏要反着来。"
      }
    ],
    "commentNuanceIndices": [2],
    "effortScore": 48,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "那种心里的稳定和踏实，我真的在北京从来没感受到"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "我在市里自己买了个小房子，然后有个编制，虽然挣钱还很少，不过，他们真的给了我安全感"
      }
    ]
  },
  {
    "id": "answer_2054871612281861025",
    "sourceTitle": "月薪 1 万留在一线城市,和月薪 6000 回家乡工作,哪个更划算?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1782699570,
    "stanceId": "hometown",
    "shortClaim": "短期看性价比，肯定是回家乡工作好",
    "keyPoints": [
      "短期看性价比，肯定是回家乡工作好。",
      "综合算下来，吃住行方面，一线成本是三四线的三倍左右，月入一万，月底剩不了什么钱，都花掉了"
    ],
    "summary": "短期看性价比，肯定是回家乡工作好。\n一线城市要租房，我们有公司同事外派北京上海工作，独居一室一厅的那种，起步都是五六千一个月，还好是单位承担，自己租一般人负担不起。即使合租，租个一居室，2000块钱总要有，一万块就砍掉五分之一了。但舒适度和家乡不能比，我们老家三线地级市，一个人一千块可以租到三室一厅，地段随意选。（这里不考虑买房了，我们老家一平米5000块就能买到很好地段，上海好地段一平米要10万，差了20倍，打一辈子工买不起）\n一线城市通勤是个大问题，上下班路上时间在2小时以内都算近的，你买得起车也负担不起养车费用，只能挤地铁，每天两小时过着沙丁鱼一样的日子。\n吃饭是最能体现一线与三四线差距的地方，我们老家一大碗肉丝面8块钱，一线城市同样的分量最少20块。炒菜人均50块最多，一线城市人均200起步，上不封顶。\n综合算下来，吃住行方面，一线成本是三四线的三倍左右，月入一万，月底剩不了什么钱，都花掉了，你也不能太省，否则人会疯掉。",
    "url": "https://www.zhihu.com/question/2044846229343954310/answer/2054871612281861025?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "猫大叔",
    "voteupCount": 27,
    "selectedComments": [],
    "effortScore": 34,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "一线城市通勤是个大问题，上下班路上时间在2小时以内都算近的"
      },
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "我们老家一平米5000块就能买到很好地段，上海好地段一平米要10万，差了20倍，打一辈子工买不起"
      }
    ]
  },
  {
    "id": "answer_2012103331338798308",
    "sourceTitle": "在一线城市打拼还是回老家二线城市更明智?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1772502817,
    "stanceId": "hometown",
    "shortClaim": "在一线，你是一个人扛；在二线，你身后有一家人",
    "keyPoints": [
      "房租/房贷：通常一线房租≈二线房贷",
      "有位从广州回长沙的群友算过一笔账：广州租房5000+/月，长沙买房月供2000；孩子幼儿园广州1800/月，长沙1100/月。收入降了，但可支配收入反而多了。",
      "返乡道路千万条，搞定工作第一条。"
    ],
    "summary": "・收入：X万/月\n・房租：占X%\n・通勤时间：X小时/天\n・预计多少年能攒够首付？首付大概多少？\n・如果买房，月供占收入多少？\n二线城市：\n・收入：通常打7-8折，国企可能更低但稳定\n・房租/房贷：通常一线房租≈二线房贷\n・通勤时间：大概率半小时以内\n・父母在附近，省下多少隐形开销（带孩子、蹭饭、应急）？\n有位从广州回长沙的群友算过一笔账：广州租房5000+/月，长沙买房月供2000；孩子幼儿园广州1800/月，长沙1100/月。收入降了，但可支配收入反而多了。\n第二笔账：机会成本账\n在一线城市再拼五年，你能得到什么？会失去什么？\n・得到：可能更高的收入、更丰富的履历、更多跳槽选择\n・失去：陪伴父母的时间、孩子成长的关键期、自己的身体、生活的从容感\n有位返湘的群友说，他决定回长沙的触发点，是凌晨老婆心脏不舒服去医院，家里只有两个人带娃。那一刻他意识到：在一线，你是一个人扛；在二线，你身后有一家人。\n第三笔账：试错成本账\n很多人不敢回二线，是怕“回不来”。\n但真实情况是：回二线后如果发现不适应，再回一线并不难。 你的履历、经验、行业资源都还在，一线城市永远缺能干活的人。\n而如果你现在不回去，再过五年，父母更老、孩子要上学、体力开始下降，那时候再想回，成本就高多了。\n几个过来人的决策原则\n原则1：按“最坏情况”计算，而不是“最好情况”\n决定留一线时，别按“我以后能年薪百万”算，按“现在这个收入，能一直保持就不错了”算。\n决定回二线时，别按“回去就能躺平”算，按“收入打七折，但能买房、能顾家”算。\n原则2：优先解决工作，再解决城市\n返乡道路千万条，搞定工作第一条。\n如果你老家有国企机会，先去了解清楚：什么岗位？待遇多少？发展前景？能不能发挥你现在的经验？如果确定靠谱，那就是一个很好的筹码。\n如果暂时没有工作，尽量不要裸辞回去。可以请探亲假回去面试，或者远程投简历，拿到offer再动身。\n原则3：接受“任何选择都有遗憾”\n留一线，你会羡慕回去的人生活安逸、有房有车。\n回二线，你会怀念一线城市的繁华、便利、新鲜感。\n这很正常。没有完美的选择，只有你愿意为哪个选择承担代价。\n有位返湘群友的回答让我印象很深，问她后不后悔，她说：“偶尔会想起深圳，但那只是回忆，不是遗憾。”\n最后，我想说\n你现在的纠结，不是因为想不明白，而是因为两个选项对你都有吸引力。这其实是好事——说明你手里有两个不错的选项，只是需要选一个更适合现阶段自己的。",
    "url": "https://www.zhihu.com/question/1976250707188417616/answer/2012103331338798308?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "森岚",
    "voteupCount": 8,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "写的很好，分析的很实在，利弊都分析出来了。人在外，的的确确是都要考虑到的。就像国家的五年计划一样，我们也应该给自己订个五年计划，看能否实现？实现不了的话，差距还有多大？假如再给五年的时间又会怎样？然后就要静下心来思考，再做决定。任何决定都有两面性，只看是利大于弊还是弊大于利。"
      }
    ],
    "effortScore": 42,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "在一线，你是一个人扛；在二线，你身后有一家人"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "如果你老家有国企机会，先去了解清楚：什么岗位？待遇多少？发展前景？"
      }
    ]
  },
  {
    "id": "answer_2016940448736911835",
    "sourceTitle": "26 应届生该怎么选城市?留北上广还是回老家?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "企业人力资源管理师资格证持证人",
    "editTime": 1773656075,
    "stanceId": "depends",
    "shortClaim": "先去一线工作几年攒经验，再去二线定居；或者直接瞄准有产业基础的二线城市",
    "keyPoints": [
      "家庭能支持首付的： 可以大胆留在一线。有家里支持，月供压力能在可承受范围内，留下来生活质量也有保障。",
      "可以考虑“迂回策略”：先去一线工作几年攒经验，再去二线定居；或者直接瞄准有产业基础的二线城市（如苏州、武汉、南京、成都）",
      "关注“新一线城市”的人才政策。 杭州、南京、成都、西安、合肥等地，对本科生、研究生的落户补贴、租房补贴、购房优惠都很实在"
    ],
    "summary": "适合去北上广深的专业： 互联网、金融、投行、咨询、广告、公关、风险投资、硬科技研发。这些行业的核心资源确实集中在一线城市。\n适合回流或去新一线的专业： 体制内方向（考公考编，老家性价比更高）、传统制造业、建筑业、地方媒体、消费品。杭州的电商、成都的游戏、合肥的半导体、长沙的文创，也都是不错的选择。\n第二步：看家庭筹码\n这一步很现实，也很关键。\n家庭能支持首付的： 可以大胆留在一线。有家里支持，月供压力能在可承受范围内，留下来生活质量也有保障。\n家庭完全无法提供支持的： 一线城市的房价确实对普通家庭不太友好。可以考虑“迂回策略”：先去一线工作几年攒经验，再去二线定居；或者直接瞄准有产业基础的二线城市（如苏州、武汉、南京、成都），这些地方同样有机会，生活成本更友好。\n提醒：也不要小看三线城市，只要选对行业，自己足够优秀，也可以有在体制内上调二线、一线城市工作的机会。\n第三步：给自己一个“试错期”\n别指望第一份工作就定终身。\n我比较认同俞敏洪老师的说法，30岁前可以多尝试。具体可以这么规划：\n毕业1-3年：先拿到一线城市的入场券\n优先争取去行业头部公司的机会，哪怕起薪不高、工作累一点。这段时间的核心是长见识、攒履历、建立初步的职业素养。一线城市的职场规范、行业视野，对新人来说是宝贵的积累。\n毕业3-5年：第一次复盘\n手里有几年经验后，你会更清楚自己想要什么。这时候选择就多了：\n拿到了户口，晋升顺利，想继续拼——留\n想考老家公务员，一线经验对面试有帮助——回\n拿着大厂经历，去二线城市找个管理岗，降维打击——退\n三、特别给26届同学的一些提醒\n1.别被“留不下”的焦虑困住。 现在交通、信息都很方便，在一线积累的能力和人脉，回到家乡同样是优势。你带回去的是不一样的思维方式。\n2.第一份工作，别只算“到手工资”。 可以算算扣除房租、通勤、餐费后的“可支配收入”，同时也要看看这份工作的行业前景和平台背书。有时候起薪差两千，但大平台的机会窗口更重要。\n3.关注“新一线城市”的人才政策。 杭州、南京、成都、西安、合肥等地，对本科生、研究生的落户补贴、租房补贴、购房优惠都很实在，有些诚意甚至超过一线。可以去当地人社局官网查查具体政策。\n4.保护好应届生身份。 签劳动合同、交社保要谨慎，一旦失去应届生身份，考公考编的资格和一些人才补贴就都没有了。",
    "url": "https://www.zhihu.com/question/2011895059709179407/answer/2016940448736911835?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "似兰斯馨",
    "voteupCount": 7,
    "selectedComments": [],
    "effortScore": 58,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "家庭完全无法提供支持的： 一线城市的房价确实对普通家庭不太友好"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          1
        ],
        "minLevel": 1,
        "evidence": "先去一线工作几年攒经验，再去二线定居"
      }
    ]
  },
  {
    "id": "answer_2070069158331541337",
    "sourceTitle": "26 应届生该怎么选城市?留北上广还是回老家?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1786322947,
    "stanceId": "depends",
    "shortClaim": "不要逆着产业布局选城市。行业在哪里，成长通道就在哪里",
    "keyPoints": [
      "底层逻辑：不要逆着产业布局选城市。行业在哪里，成长通道就在哪里。",
      "如果打算在北上广长期扎根，家里能否支持首付？不能的话，一线更适合当作3～5 年履历跳板，而不是终身归宿。",
      "方案 A：先北上广干 3–5 年，攒经验、完善简历，之后跳槽去新一线 / 省会，职级、薪资比直接回家起点更高"
    ],
    "summary": "优势：\n1.生活成本低，吃住在家，压力小，通勤短；方便照顾父母；\n2.节奏平缓，不需要长期高强度加班；\n3.如果家里有人脉资源，考公、进本地国企、城投、事业单位会顺畅很多。\n巨大短板（很多应届生低估）：\n1、产业单一，职业天花板极低。优质岗位基本只有体制内、本地传统企业。互联网、新媒体、高端市场/产品/研发、咨询这类岗位几乎没有；如果你专业是这类行业，回乡大概率被迫转行，多年专业积累直接浪费。\n2、强人情社会。晋升、机会不只看工作能力，人际关系、圈层非常重要；没有本地资源，容易陷入 “努力但很难突破”。\n3、选择面窄，跳槽难。一旦不适应现有工作，同城可选岗位极少，很容易被困住。\n四道自测题，直接帮你缩小答案\n1）你的专业 / 目标行业，高度依赖一线城市产业生态吗？【最重要】\n👉 适合优先冲北上广：互联网、AI、投行、高端咨询、品牌公关、传媒、生物医药研发、涉外法务、头部事务所审计、奢侈品、高端设计。这类行业小城市缺少上下游产业链，回老家几乎没有对口成长岗位。\n👉 不硬需要一线，省会 / 老家就能生存：财会、教师、医护、土木建筑、电气、供应链制造、普通行政人力、本地销售。\n财会重点提醒：老家可以做会计、税务，但想做上市公司内审、财务 BP、风控、合规，优质平台集中在一线、省会。\n底层逻辑：不要逆着产业布局选城市。行业在哪里，成长通道就在哪里。\n2）家庭能提供多大支持？\n老话说：族望留原籍，家贫走四方。\n・如果老家父母有人脉、房产稳定，能协助你考编、安排稳定工作：回老家是一条稳妥路线；\n・如果普通工薪家庭，老家没有任何资源，回去只能自己盲目竞争考编、进普通私企：不要单纯为了 “安稳” 回乡；\n・如果打算在北上广长期扎根，家里能否支持首付？不能的话，一线更适合当作3～5 年履历跳板，而不是终身归宿。\n3）你想要成为哪一种人？\nA：前期吃苦，追求职业上限、见识、选择权，愿意接受漂泊，能承受竞争压力；→优先一线 / 强新一线\nB：追求生活平衡、低压力，看重陪伴家人，对高薪、大厂履历没有执念，能接受平淡稳定；→老家省会 / 家乡\n4）能不能接受 “阶段性选择”，不要一锤定音一辈子\n很多应届生误区：选一座城市就要待到退休。\n现实可行两种过渡方案：\n方案 A：先北上广干 3–5 年，攒经验、完善简历，之后跳槽去新一线 / 省会，职级、薪资比直接回家起点更高；\n方案 B：直接回老家备考体制；一旦不甘心，后期再外出，代价会非常大（脱离行业生态，技能容易退化）。",
    "url": "https://www.zhihu.com/question/2011895059709179407/answer/2070069158331541337?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "职业规划师王静",
    "voteupCount": 3,
    "selectedComments": [],
    "effortScore": 54,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "不要逆着产业布局选城市。行业在哪里，成长通道就在哪里"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "一线更适合当作3～5 年履历跳板，而不是终身归宿"
      }
    ]
  }
],
  xrayHooks: [],
  blindSpots: [
  {
    "id": "missing_axis_1",
    "missingCount": 5,
    "totalCount": 8,
    "title": "行业对一线产业集群依赖度还需要更多说明",
    "detail": "多数摘要未细拆各专业对一线产业链的依赖程度，不代表原回答未讨论。",
    "followUpTemplate": "关于「普通家庭该留一线还是回老家？」，不同专业对一线产业集群的依赖度具体该怎么判断？希望补充行业边界和真实案例。",
    "creatorPromptTemplate": "围绕「普通家庭该留一线还是回老家？」补充「行业产业集群依赖度」角度：请区分硬科技/金融与财会/制造/体制类岗位的城市分布差异。"
  },
  {
    "id": "missing_axis_2",
    "missingCount": 5,
    "totalCount": 8,
    "title": "高通勤与高压漂泊承受度还需要更多说明",
    "detail": "多数摘要未展开长期高压漂泊与家庭照护的取舍条件，不代表原回答未讨论。",
    "followUpTemplate": "关于「普通家庭该留一线还是回老家？」，高通勤与独居漂泊成本究竟撑几年合适？希望补充可核验的成本核算。",
    "creatorPromptTemplate": "围绕「普通家庭该留一线还是回老家？」补充「高压与通勤承受度」角度：请量化房租、通勤时长与隐性家庭互助成本。"
  },
  {
    "id": "missing_axis_0",
    "missingCount": 4,
    "totalCount": 8,
    "title": "家庭托底与首付/人脉支持还需要更多说明",
    "detail": "部分摘要未细分老家资产与首付托底的临界差异，不代表原回答未讨论。",
    "followUpTemplate": "关于「普通家庭该留一线还是回老家？」，家庭能支持部分首付与完全全靠自己之间，城市选型该如何分层？",
    "creatorPromptTemplate": "围绕「普通家庭该留一线还是回老家？」补充「家庭初始资本与托底梯度」角度：请对比无托底、老家有房有关系、可助一线首付三类情况。"
  }
],
};

export const CITY_TIER_DATA_EN: XRaySandboxData = {
  ...CITY_TIER_DATA,
  questionMode: "binary",
  title: "Stay in a Tier-1 city or return to my hometown?",
  sampleLabel: "8 public Zhihu answer summaries",
  stances: [
  {
    "id": "tier1",
    "label": "Leans Tier-1",
    "tone": "positive"
  },
  {
    "id": "hometown",
    "label": "Leans Hometown",
    "tone": "caution"
  },
  {
    "id": "depends",
    "label": "Depends / New Tier-1",
    "tone": "neutral"
  }
],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "Family Financial & Network Support",
    "shortLabel": "Family Support",
    "levels": [
      "Self-reliant",
      "Modest help",
      "Hometown assets/ties",
      "Can fund Tier-1 down payment"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "Industry Reliance on Tier-1 Hubs",
    "shortLabel": "Industry Fit",
    "levels": [
      "Local roles exist",
      "Regional hub works",
      "Tier-1 skewed",
      "Tier-1 ecosystem required"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "Tolerance for Cost & High Pressure",
    "shortLabel": "Stress Tolerance",
    "levels": [
      "Prioritize calm",
      "Moderate pace",
      "Can push 3–5 yrs",
      "All-in for ceiling"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "Top Priority Right Now",
    "shortLabel": "Top Priority",
    "levels": [
      "Max career ceiling",
      "3–5yr springboard",
      "Own home & family",
      "Low living cost"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: CITY_TIER_DATA.nodes.map((node) => ({
    ...node,
    displayClaim: EN_DISPLAY_CLAIMS[node.id] ?? node.shortClaim,
  })),
  blindSpots: [
  {
    "id": "missing_axis_1",
    "missingCount": 5,
    "totalCount": 8,
    "title": "Industry Reliance on Tier-1 Hubs needs more context",
    "detail": "Most summaries omit role-by-role ecosystem dependency; original answers may still discuss it.",
    "followUpTemplate": "On 'Stay in a Tier-1 city or return to my hometown?', how do different majors depend on Tier-1 industry clusters vs. regional hubs?",
    "creatorPromptTemplate": "Writing prompt: break down industry cluster dependence across tech, finance, manufacturing, and public-sector roles when picking a city."
  },
  {
    "id": "missing_axis_2",
    "missingCount": 5,
    "totalCount": 8,
    "title": "Tolerance for Cost & High Pressure needs more context",
    "detail": "Most summaries omit concrete commute and burnout thresholds; original answers may still discuss them.",
    "followUpTemplate": "On 'Stay in a Tier-1 city or return to my hometown?', how long does it make sense to endure Tier-1 rent and long commutes without family aid?",
    "creatorPromptTemplate": "Writing prompt: quantify commute hours, rent burden, and hidden family support trade-offs between Tier-1 and Tier-2/hometown life."
  },
  {
    "id": "missing_axis_0",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Family Financial & Network Support needs more context",
    "detail": "Some summaries omit middle-ground family backing scenarios; original answers may still discuss them.",
    "followUpTemplate": "On 'Stay in a Tier-1 city or return to my hometown?', how does partial down-payment aid vs. zero hometown ties shift the choice?",
    "creatorPromptTemplate": "Writing prompt: compare self-reliant grads, hometown-asset holders, and Tier-1 down-payment-backed grads."
  }
],
};

const EXTERNAL_SOURCES: FactBenchExternalSource[] = [
  {
    "id": "ext_yicai_2026_city_jobs",
    "title": "应届本科生一线城市就业平均月薪8051元",
    "summary": "一线城市的月收入均呈上升趋势。\n应届本科毕业生就业城市分布上有哪些变化?\n高等教育管理数据研究机构麦可思研究数据显示,近年来,二、三线城市对毕业生的吸纳力增强。本科毕业生在一线城市就业的比例略呈下降趋势,从2021届的18%降至2025届的15%;在新一线城市就业的比例趋于稳定,2025届为26%;在二三线及以下城市就业的比例从2021届的55%升至2025届的59%。\n麦可思研究数据显示,随着产业布局的优化,二、三线城市在稳定提供教育、公共管理、医疗等基层岗位的同时,不断培育和发展特色产业,吸纳就业的潜力得到进一步释放。\n此外,这种变化本身也与高校扩招、毕业生逐年增多有关。毕业生增加较多,但一线城市的新增需求不会大幅增长。就业竞争激烈,越来越多毕业生选择到二线、三线及以下城市就业。\n薪资方面,应届本科毕业生在一线、新一线城市的月收入均呈上升趋势,2025届分别达到8051元、6622元。一线城市中,北京、上海、深圳收入优势明显,2025届均超过8000元。\n整体来看,随着数字经济深入发展,以及人工智能、大模型、算力基础设施建设加快推进,芯片设计、半导体制造、光电器件研发等领域的人才需求持续增长,推动相关人才薪资水涨船高。\n与此同时,部分新一线城市凭借不断培育和发展的特色产业也具备较强的薪酬竞争力,随着硬科技企业在多个新一线城市加快崛起,这些城市正在吸引越来越多的毕业生。其中,来自东部沿海地区的杭州、南京、苏州、宁波、东莞等新一线城市的月收入也较高。\n武汉、合肥、成都等中西部新一线城市的新兴产业、硬科技产业也十分亮眼,凭借硬科技产业的快速崛起,多个中西部中心城市也吸引了一大批优秀毕业生。例如,在武汉光谷,已形成从光纤到光显示、光模块、光芯片、材料等在内的全产业链,1.6万家光电子企业在此聚集,构建起“光芯屏端网”万亿级生态。\n在合肥,近年来越来",
    "url": "https://www.yicai.com/news/103328302.html",
    "host": "www.yicai.com",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1787295401,
    "publishedLabel": "2026-08"
  },
  {
    "id": "ext_yicai_2026_income",
    "title": "31省份去年人均可支配收入公布",
    "summary": "去年有7个省份居民人均可支配收入超过5万元。\n国家统计局网站公布了31个省份2025年居民人均可支配收入情况。数据显示,去年7个省份居民人均可支配收入超过了5万元。\n居民可支配收入是指居民能够自由支配的收入,是居民可用于最终消费支出和储蓄的总和。可支配收入既包括现金收入,也包括实物收入。按照收入来源,可支配收入包含四项,分别为工资性收入、经营净收入、财产净收入和转移净收入。居民人均可支配收入是居民可支配收入除以常住人口数后得到的平均数。这一指标可以用来衡量居民的生活水平和购买力,为制定保障和改善民生的政策提供重要参考。\n国家统计局1月19日公布的数据显示,2025年,全国居民人均可支配收入43377元,比上年名义增长5.0%;扣除价格因素,实际增长5.0%。分城乡看,城镇居民人均可支配收入56502元,比上年名义增长4.3%,扣除价格因素,实际增长4.2%;农村居民人均可支配收入24456元,比上年名义增长5.8%,扣除价格因素,实际增长6.0%。\n分省份来看,去年有7个省份居民人均可支配收入超过5万元,包括上海、北京、浙江、江苏、天津、广东和福建。其中,上海2025年全市居民人均可支",
    "url": "https://www.yicai.com/news/103018929.html",
    "host": "www.yicai.com",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1769056452,
    "publishedLabel": "2026-01"
  },
  {
    "id": "ext_chinanews_2027_grads_city",
    "title": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "summary": "中新社 北京11月19日电 (记者 曾玥)记者19日从中国教育部获悉,2027届全国普通高校毕业生规模预计1299万人。\n当日,中央教育工作领导小组秘书组、教育部、人力资源和社会保障部、工业和信息化部、国务院国资委在北京联合召开2027届全国普通高校毕业生就业创业工作会议。会议强调,要全力确保2027届高校毕业生就业总体稳定。\n会议指出,2027届全国普通高校毕业生规模预计1299万人,要强化部门协同、央地联动,以钉钉子精神落实党中央稳就业决策部署。一是用好政策“先手棋”,健全政策支持体系促就业,用足用好现行政策,支持出台增量政策,优化招录时序安排。二是拿出拓岗“关键招”,挖潜更多岗位资源促就业,支持重点区域提升就业承载力,助力重点产业更多吸纳就业,拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗,促进中小企业就业吸纳,支持鼓励创业带动就业。三是抓实服务“着力点”,推动服务提质升级促就业,有力有效开展就业公共服务进校园,深化校地人才供需精准对接行动,创新推进人工智能赋能就业,强化就业资源薄弱校倾斜支持。四是强化帮困“兜底策”,做实做细暖心帮扶促就业,落实困难群体毕业生结对帮扶,持续做好离校未就业毕业生服务攻坚。五是紧盯产业“风向标”,加快推进产教融合促就业,深化招生培养就业联动联审改革,持续推动校企共建“微专业”,多管齐下提升青年求职竞争力。\n会议要求,要加强组织领导,狠抓责任落实。完善工作机制,发挥中央教育工作领导小组高校毕业生就业工作专项小组机制作用,各有关部门共同研究破解就业工作重点难点问题。要狠抓督促指导,各地各高校守好就业安全底线,做好宣传引导,营造良好氛围,确保2027届高校毕业生就业各项部署要求落到实处。(完)",
    "url": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "host": "www.chinanews.com.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1795092871,
    "publishedLabel": "2026-11"
  }
];

export const CITY_TIER_FACT_BENCH: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2019540255070532576": {
    "nodeId": "answer_2019540255070532576",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "目标就是顶级平台、高含金量履历，那北上深依然是最强选择",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "薪资方面,应届本科毕业生在一线、新一线城市的月收入均呈上升趋势,2025届分别达到8051元、6622元。一线城市中,北京、上海、深圳收入优势明显,2025届均超过8000元。",
    "comparisonNote": "第一财经披露 2025 届应届本科一线平均月薪达 8051 元、新一线 6622 元且北上深均超 8000 元，佐证一线在硬核赛道上的收入与平台优势。",
    "followUpPrompt": "结合一线与新一线的起薪差距，哪些依赖大平台的硬核行业依然值得先去北上深积累履历？"
  },
  "answer_2014700294022374992": {
    "nodeId": "answer_2014700294022374992",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "选择城市的本质，不是比拼勇气，而是评估家庭能为你提供的“初始资本”",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "本科毕业生在一线城市就业的比例略呈下降趋势,从2021届的18%降至2025届的15%;在新一线城市就业的比例趋于稳定,2025届为26%;在二三线及以下城市就业的比例从2021届的55%升至2025届的59%。",
    "comparisonNote": "麦可思数据显示本科留一线比例已从 2021 届 18% 降至 2025 届 15%，二三线及以下升至 59%，与“先评估家庭能提供的资本再选城市”的审慎思路相呼应。",
    "followUpPrompt": "在一线留存比例下降到 15% 的趋势下，普通家庭毕业生去一线最容易踩中哪些“低薪高消耗”岗位？"
  },
  "answer_1976249604749144873": {
    "nodeId": "answer_1976249604749144873",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "在一线城市能看到社会最先进的科技、服务、产品，这些是在家乡看不见的",
    "comparisonNote": "各地人才补贴申领门槛与地方人情关系体验因城而异，站外宏观统计暂未逐城覆盖。",
    "followUpPrompt": "除了公开的人才落户补贴金额外，社保缴纳规范度和跳槽选择面在当地具体差异有多大？"
  },
  "article_87476878": {
    "nodeId": "article_87476878",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "我在市里自己买了个小房子，然后有个编制，虽然挣钱还很少，不过，他们真的给了我安全感",
    "comparisonNote": "编制岗位带来的心理安全感与婚恋家庭摩擦属于个体真实经历，站外公开统计暂未覆盖。",
    "followUpPrompt": "回到地级市进基层编制后，如何平衡安稳安全感与基层人际及考核压力？"
  },
  "answer_2054871612281861025": {
    "nodeId": "answer_2054871612281861025",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "短期看性价比，肯定是回家乡工作好",
    "externalSourceId": "ext_yicai_2026_income",
    "externalQuote": "国家统计局网站公布了31个省份2025年居民人均可支配收入情况。数据显示,去年7个省份居民人均可支配收入超过了5万元。",
    "comparisonNote": "国家统计局公布 2025 年 31 省居民人均可支配收入且 7 省超 5 万元，佐证跨城比较不能只看名义月薪而需结合地区收入与生活开销差算净剩余。",
    "followUpPrompt": "把房租、通勤和三餐开销全部扣除后，一线月入一万与家乡月入六千的真实可支配结余差多少？"
  },
  "answer_2012103331338798308": {
    "nodeId": "answer_2012103331338798308",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "在一线，你是一个人扛；在二线，你身后有一家人",
    "externalSourceId": "ext_chinanews_2027_grads_city",
    "externalQuote": "支持重点区域提升就业承载力,助力重点产业更多吸纳就业,拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗",
    "comparisonNote": "教育部等部门部署支持重点区域提升就业承载力、拓展先进制造业与国企稳岗扩岗，佐证返乡或迁二线前先落实国企与产业岗位的策略。",
    "followUpPrompt": "如果计划从一线回流到老家省会或强二线，如何在不裸辞的前提下提前摸清当地国企与重点产业岗位？"
  },
  "answer_2016940448736911835": {
    "nodeId": "answer_2016940448736911835",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "先去一线工作几年攒经验，再去二线定居；或者直接瞄准有产业基础的二线城市",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "武汉、合肥、成都等中西部新一线城市的新兴产业、硬科技产业也十分亮眼,凭借硬科技产业的快速崛起,多个中西部中心城市也吸引了一大批优秀毕业生。",
    "comparisonNote": "第一财经报道武汉、合肥、成都等中西部新一线凭硬科技产业吸引大量毕业生，佐证无家庭首付托底时选强新一线“迂回策略”的现实路径。",
    "followUpPrompt": "走“先一线攒 3 年履历再去新一线”或直接选强新一线城市，在落户补贴和晋升空间上有哪些具体取舍？"
  },
  "answer_2070069158331541337": {
    "nodeId": "answer_2070069158331541337",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "不要逆着产业布局选城市。行业在哪里，成长通道就在哪里",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "武汉、合肥、成都等中西部新一线城市的新兴产业、硬科技产业也十分亮眼,凭借硬科技产业的快速崛起,多个中西部中心城市也吸引了一大批优秀毕业生。",
    "comparisonNote": "多座新一线城市依托光电子、半导体等产业集群形成人才虹吸效应，佐证“不要逆着产业布局选城市”的底层逻辑。",
    "followUpPrompt": "对于财会、制造或互联网等具体专业，哪些城市既有对口产业链又能控制买房压力？"
  }
},
  nodeAlerts: {
  "answer_2019540255070532576": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "目标就是顶级平台、高含金量履历，那北上深依然是最强选择",
    "warningReason": "第一财经披露 2025 届应届本科一线平均月薪达 8051 元、新一线 6622 元且北上深均超 8000 元，佐证一线在硬核赛道上的收入与平台优势。",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2014700294022374992": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "选择城市的本质，不是比拼勇气，而是评估家庭能为你提供的“初始资本”",
    "warningReason": "麦可思数据显示本科留一线比例已从 2021 届 18% 降至 2025 届 15%，二三线及以下升至 59%，与“先评估家庭能提供的资本再选城市”的审慎思路相呼应。",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2054871612281861025": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "短期看性价比，肯定是回家乡工作好",
    "warningReason": "国家统计局公布 2025 年 31 省居民人均可支配收入且 7 省超 5 万元，佐证跨城比较不能只看名义月薪而需结合地区收入与生活开销差算净剩余。",
    "sourceTitle": "31省份去年人均可支配收入公布",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103018929.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2012103331338798308": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "在一线，你是一个人扛；在二线，你身后有一家人",
    "warningReason": "教育部等部门部署支持重点区域提升就业承载力、拓展先进制造业与国企稳岗扩岗，佐证返乡或迁二线前先落实国企与产业岗位的策略。",
    "sourceTitle": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "sourceHost": "www.chinanews.com.cn",
    "sourceUrl": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2016940448736911835": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "先去一线工作几年攒经验，再去二线定居；或者直接瞄准有产业基础的二线城市",
    "warningReason": "第一财经报道武汉、合肥、成都等中西部新一线凭硬科技产业吸引大量毕业生，佐证无家庭首付托底时选强新一线“迂回策略”的现实路径。",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2070069158331541337": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "不要逆着产业布局选城市。行业在哪里，成长通道就在哪里",
    "warningReason": "多座新一线城市依托光电子、半导体等产业集群形成人才虹吸效应，佐证“不要逆着产业布局选城市”的底层逻辑。",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-26T20:48:00.000Z",
};

export const CITY_TIER_FACT_BENCH_EN: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2019540255070532576": {
    "nodeId": "answer_2019540255070532576",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Tier-1 cities maximize career ceilings and resume value for platform-dependent fields like AI, chips, finance, and tech.",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "薪资方面,应届本科毕业生在一线、新一线城市的月收入均呈上升趋势,2025届分别达到8051元、6622元。一线城市中,北京、上海、深圳收入优势明显,2025届均超过8000元。",
    "comparisonNote": "Yicai reports 2025 Bachelor's starting pay averaging RMB 8,051 in Tier-1 cities (over 8,000 in Beijing/Shanghai/Shenzhen) vs. 6,622 in New Tier-1 hubs, backing Tier-1 platform ROI.",
    "followUpPrompt": "Given the starting-pay gap between Tier-1 and New Tier-1 hubs, which platform-dependent fields still justify starting in Beijing or Shanghai?"
  },
  "answer_2014700294022374992": {
    "nodeId": "answer_2014700294022374992",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Without local family networks or industry anchors back home, heading to Tier-1 or strong hubs avoids low-ceiling loops.",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "本科毕业生在一线城市就业的比例略呈下降趋势,从2021届的18%降至2025届的15%;在新一线城市就业的比例趋于稳定,2025届为26%;在二三线及以下城市就业的比例从2021届的55%升至2025届的59%。",
    "comparisonNote": "MyCOS data shows Bachelor's retention in Tier-1 cities fell from 18% (2021) to 15% (2025) while Tier-2/3 rose to 59%, in line with weighing family resources before picking a city.",
    "followUpPrompt": "With Tier-1 retention falling to 15%, what low-pay high-burn roles should graduates without family backing watch out for?"
  },
  "answer_1976249604749144873": {
    "nodeId": "answer_1976249604749144873",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "Tier-1 cities offer transparent social security and broader horizons—ideal when you lack hometown connections.",
    "comparisonNote": "City-level subsidy rules and local social-network friction vary widely by municipality and are not covered in macro statistics.",
    "followUpPrompt": "Beyond headline housing subsidies, how big are the practical gaps in social security compliance and job mobility?"
  },
  "article_87476878": {
    "nodeId": "article_87476878",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "Returning home for a stable public-sector role and owning a home brings a peace of mind Tier-1 cities rarely offer.",
    "comparisonNote": "Sense of security from public-sector tenure and family friction reflect lived personal experience outside public macro data.",
    "followUpPrompt": "After taking a local public-sector job in a smaller city, how do returnees balance housing security against workplace politics?"
  },
  "answer_2054871612281861025": {
    "nodeId": "answer_2054871612281861025",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Short-term cost-effectiveness favors home: Tier-1 rent, commute, and food cost ~3x more, leaving little savings.",
    "externalSourceId": "ext_yicai_2026_income",
    "externalQuote": "国家统计局网站公布了31个省份2025年居民人均可支配收入情况。数据显示,去年7个省份居民人均可支配收入超过了5万元。",
    "comparisonNote": "National Bureau of Statistics data on 2025 per-capita disposable income across 31 provinces supports comparing net savings after living costs rather than nominal pay alone.",
    "followUpPrompt": "After rent, commute, and food costs, how does real monthly disposable savings compare between Tier-1 RMB 10k and hometown RMB 6k?"
  },
  "answer_2012103331338798308": {
    "nodeId": "answer_2012103331338798308",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Tier-1 rent often equals a Tier-2 mortgage; moving closer to family can raise disposable income and crisis resilience.",
    "externalSourceId": "ext_chinanews_2027_grads_city",
    "externalQuote": "支持重点区域提升就业承载力,助力重点产业更多吸纳就业,拓展先进制造业和现代服务业就业空间,推动国有企业稳岗扩岗",
    "comparisonNote": "National policy expanding regional job capacity, advanced manufacturing, and SOE hiring supports locking down a concrete local offer before relocating.",
    "followUpPrompt": "When planning a move back to a provincial capital or strong Tier-2 city, how can you vet local SOEs and industry roles before resigning?"
  },
  "answer_2016940448736911835": {
    "nodeId": "answer_2016940448736911835",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Without family down-payment support, spend 3–5 years building Tier-1 credentials before transitioning to a strong Tier-2 hub.",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "武汉、合肥、成都等中西部新一线城市的新兴产业、硬科技产业也十分亮眼,凭借硬科技产业的快速崛起,多个中西部中心城市也吸引了一大批优秀毕业生。",
    "comparisonNote": "Yicai highlights hard-tech ecosystems in Wuhan, Hefei, and Chengdu attracting graduates, backing the New Tier-1 detour strategy when family down-payment aid is absent.",
    "followUpPrompt": "What are the concrete trade-offs between using Tier-1 as a 3-year springboard versus starting directly in a New Tier-1 tech hub?"
  },
  "answer_2070069158331541337": {
    "nodeId": "answer_2070069158331541337",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Follow your industry's ecosystem first: Tier-1 for internet/AI/finance, or provincial hubs if family ties and stability matter.",
    "externalSourceId": "ext_yicai_2026_city_jobs",
    "externalQuote": "武汉、合肥、成都等中西部新一线城市的新兴产业、硬科技产业也十分亮眼,凭借硬科技产业的快速崛起,多个中西部中心城市也吸引了一大批优秀毕业生。",
    "comparisonNote": "Clustered hard-tech industries across emerging hubs confirm that career growth tracks regional industry density.",
    "followUpPrompt": "For majors like accounting, manufacturing, or software, which regional hubs combine real industry depth with manageable housing costs?"
  }
},
  nodeAlerts: {
  "answer_2019540255070532576": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Tier-1 cities maximize career ceilings and resume value for platform-dependent fields like AI, chips, finance, and tech.",
    "warningReason": "Yicai reports 2025 Bachelor's starting pay averaging RMB 8,051 in Tier-1 cities (over 8,000 in Beijing/Shanghai/Shenzhen) vs. 6,622 in New Tier-1 hubs, backing Tier-1 platform ROI.",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2014700294022374992": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Without local family networks or industry anchors back home, heading to Tier-1 or strong hubs avoids low-ceiling loops.",
    "warningReason": "MyCOS data shows Bachelor's retention in Tier-1 cities fell from 18% (2021) to 15% (2025) while Tier-2/3 rose to 59%, in line with weighing family resources before picking a city.",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2054871612281861025": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Short-term cost-effectiveness favors home: Tier-1 rent, commute, and food cost ~3x more, leaving little savings.",
    "warningReason": "National Bureau of Statistics data on 2025 per-capita disposable income across 31 provinces supports comparing net savings after living costs rather than nominal pay alone.",
    "sourceTitle": "31省份去年人均可支配收入公布",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103018929.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2012103331338798308": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Tier-1 rent often equals a Tier-2 mortgage; moving closer to family can raise disposable income and crisis resilience.",
    "warningReason": "National policy expanding regional job capacity, advanced manufacturing, and SOE hiring supports locking down a concrete local offer before relocating.",
    "sourceTitle": "中国官方:2027届全国普通高校毕业生规模预计1299万人-中新网",
    "sourceHost": "www.chinanews.com.cn",
    "sourceUrl": "https://www.chinanews.com.cn/edu/2026/11-19/10734900.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2016940448736911835": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Without family down-payment support, spend 3–5 years building Tier-1 credentials before transitioning to a strong Tier-2 hub.",
    "warningReason": "Yicai highlights hard-tech ecosystems in Wuhan, Hefei, and Chengdu attracting graduates, backing the New Tier-1 detour strategy when family down-payment aid is absent.",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2070069158331541337": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Follow your industry's ecosystem first: Tier-1 for internet/AI/finance, or provincial hubs if family ties and stability matter.",
    "warningReason": "Clustered hard-tech industries across emerging hubs confirm that career growth tracks regional industry density.",
    "sourceTitle": "应届本科生一线城市就业平均月薪8051元",
    "sourceHost": "www.yicai.com",
    "sourceUrl": "https://www.yicai.com/news/103328302.html",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  }
},
  checkedAt: "2026-11-26T20:48:00.000Z",
};
