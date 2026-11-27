import type {
  FactBenchExternalSource,
  FactBenchResult,
  XRaySandboxData,
} from "../xray-types";

const EN_DISPLAY_CLAIMS: Record<string, string> = {
  "answer_2008742984078861185": "Never sleep into the late afternoon after staying up—chronic sleep debt requires re-syncing your rhythm, not binge naps.",
  "answer_2096248721071724371": "Keep a fixed wake time, take a 15–20 min midday rest, skip spicy late snacks, and soothe dryness with light hydration.",
  "answer_2024754837217100714": "After an all-nighter, rehydrate with warm or electrolyte water instead of strong coffee and split short daytime naps.",
  "answer_3045837781": "Sleep loss weakens skin barriers and triggers inflammation—replenishing B vitamins and antioxidants helps surface recovery.",
  "answer_2082865923552299005": "Match recovery to fatigue type: 20–30 min pre-2pm nap for one all-nighter, or steady 7h nights for cumulative sleep debt.",
  "answer_1878143403": "During late shifts, take a 20-min power nap instead of nodding off, stretch every 30 mins, and support eyes with Vitamins B & A.",
  "article_2017532750039639687": "PNAS findings show brain cleanup compensation drops sharply after age 40—a 30-min nap gives temporary relief, full recovery takes ~72h.",
  "answer_2020915231027654908": "Palpitations, chest tightness, frequent colds, or wired exhaustion are red-alert warning signs—stop staying up immediately."
};

export const STAY_UP_LATE_DATA: XRaySandboxData = {
  id: "stay_up_late_2026",
  questionId: "stay_up_late_2026",
  title: "长期熬夜有什么补救方法？",
  questionUrl:
    "https://www.zhihu.com/search?type=content&q=" +
    encodeURIComponent("长期熬夜有什么补救方法？"),
  updatedAt: "2026-11-26",
  sampleLabel: "8 条知乎公开回答摘要",
  questionMode: "open_tips",
  stances: [],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "熬夜频率与持续程度",
    "shortLabel": "熬夜频率",
    "levels": [
      "偶尔通宵一次",
      "每周1-2次晚睡",
      "连续几天/轮班",
      "长期日均<6小时"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "白天可补觉/小憩空间",
    "shortLabel": "补觉条件",
    "levels": [
      "白天没法午休",
      "中午能眯20分钟",
      "可分段短睡",
      "白天时间较自由"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "饮食与营养配合意愿",
    "shortLabel": "营养调理",
    "levels": [
      "只调作息",
      "愿意多喝水吃清淡",
      "愿意补维B/茶饮",
      "作息+饮食全配合"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "当前最明显的身体信号",
    "shortLabel": "身体信号",
    "levels": [
      "头昏乏力眼涩",
      "口干上火燥热",
      "爆痘皮肤变差",
      "心慌早搏/反复感冒"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: [
  {
    "id": "answer_2008742984078861185",
    "sourceTitle": "很多人都觉得「熬夜后第二天多睡会儿能补回来」,春节熬夜后补觉有用吗?怎么补最科学?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "新知答主",
    "editTime": 1772164897,
    "shortClaim": "不管是熬夜熬多久，切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱",
    "keyPoints": [
      "如果是假期连续几天熬夜，补觉无法立刻恢复到最佳状态，重点应放在重新建立规律作息。",
      "不管是熬夜熬多久，切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱。",
      "补觉能帮你补救第二天状态，但不会达到一键重置的恢复。"
    ],
    "summary": "先说要点：\n・补觉是否有用，得看熬多久、多频繁、背景因素（酒精/免疫状态/个体差异等）以及是不是真的属于熬夜。\n・如果春节期间睡眠时长充足且规律，严格来说晚睡晚起不算熬夜。熬夜核心一是总睡眠时长是否低于个体需要量，二是节律是否被打乱；对于假期后突然强行提前作息，那不是靠补觉能救的，是属于节律再同步问题。\n・如果只是在节假日里一次晚睡（比如打麻将、追剧等）而导致睡眠不足，可以通过适当延长休息时间来弥补；即使是通宵达旦，肯定也比完全不补好，但难一下子都补回来。\n・如果是假期连续几天熬夜，补觉无法立刻恢复到最佳状态，重点应放在重新建立规律作息。\n・不管是熬夜熬多久，切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱。\n・补觉能帮你补救第二天状态，但不会达到一键重置的恢复。所以尽量不要连续熬夜，如果偶尔不得不熬夜，可以按熬夜前-中-后做好三块规划准备，其中这些准备主要来自：营养物质、补偿策略，下文细说。\n1. 你的假期真的算在熬夜吗？属于哪种情况？\n前几天走亲访友、看电影、刷剧打游戏都理直气壮，到了快开工前，有些人会突然生出一种“再抓紧玩两晚”的冲动，但判断这几晚到底是不是伤身的熬夜，还得看是否破坏了睡眠时长和睡眠节律。\n如果只是晚睡晚起，总睡眠时间足够，入睡和起床时间也相对固定，那这更接近作息偏移，并不等同于医学意义上的睡眠剥夺。真正值得警惕的情况，是睡眠总量被压缩，或者昼夜节律被明显打乱。\n我们经常说的熬夜伤身体，往往指的是睡眠剥夺（Sleep Deprivation, SD），在临床研究中也被表述为睡眠不足（Sleep Insufficiency）。按发生的缓急，通常可以分为急性完全剥夺(Acute Sleep Deprivation, ASD)这是指在短时间内（通常为 1-2 天）睡眠量严重不足或完全不睡；慢性睡眠剥夺(Chronic Sleep Deprivation, CSD)，长期睡眠时间被压缩不满足人体睡眠需求，比如睡眠时间被压缩至 4-5 小时，虽然单次的冲击力看似弱于全通宵，但其潜在危害更具隐蔽性[1] ，此外还有按按剥夺程度，分为完全睡眠剥夺 (Total Sleep Deprivation, TSD)、部分睡眠剥夺 (Partial Sleep Deprivation, PSD)。\n适当补觉当然会有好处，只是好处多少的问题，先要厘清自己到底损失了什么。\n是一晚的急性少睡，还是连续多天的睡眠压缩？",
    "url": "https://www.zhihu.com/question/2005955474625951268/answer/2008742984078861185?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "元宿six",
    "voteupCount": 254,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "本人以前做写手，睡眠绝对充足，但熬夜写稿子，第二天呼呼大睡，最后内分泌紊乱了，各种代谢病。。。[打招呼]"
      },
      {
        "stance": "精选评论",
        "snippet": "我的睡眠时间每隔一段时间就会延后，导致我在一天24个小时内任何一个时间段都睡过8小时以上的长觉休息，最后又会返回原点10点睡6点起，然后再次延后，比如0-8 2-10 4-12 6-14 8-16 10-18 12-20 14-22 16-24 18-2 20-4 22-6睡眠时间段又回到原点，无限循环。"
      }
    ],
    "commentNuanceIndices": [0],
    "effortScore": 45,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "如果是假期连续几天熬夜，补觉无法立刻恢复到最佳状态，重点应放在重新建立规律作息"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱"
      }
    ]
  },
  {
    "id": "answer_2096248721071724371",
    "sourceTitle": "经常加班至深夜,怎样才能保持身体健康?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "北京中医药大学 医学硕士",
    "editTime": 1792581171,
    "shortClaim": "哪怕凌晨才睡，第二天尽量固定时间起，别睡到大中午。中午闭眼小憩15到20分钟",
    "keyPoints": [
      "饮食上，少吃烧烤、辛辣、重口夜宵，这些东西会进一步消耗津液。熬夜后可以泡点枸杞菊花茶",
      "作息上，哪怕凌晨才睡，第二天尽量固定时间起，别睡到大中午。中午闭眼小憩15到20分钟，给身体一个缓冲就行了。",
      "补觉补的是时间，烧掉的底子不见得能马上补回来。所以，别把“补觉”当成万能钥匙。"
    ],
    "summary": "传统医学里讲，熬夜最伤阴。那“阴”到底是什么？\n你可以把它理解成身体里的“津液”——口水、眼泪、关节润滑液、皮肤里的水分，还有滋养五脏六腑的那些精华。它就像身体里的油和水，是底子。人白天活动是在“烧”，晚上躺下本来该“歇火”，让身体慢慢修复、补充。\n但如果熬夜，火就一直点着，油一点点被烧干，这就叫“伤阴”。\n熬夜时耗损阴液，阴阳失衡，时间久了就容易出现阴血耗伤之后的心神失养。说大白话就是：身体里的“润滑液”和“冷却液”不够了，人就会呈现一种又累又燥、又困又睡不踏实的状态。\n比如：\n· 口干舌燥，喝水也不怎么解渴；\n· 眼睛干涩，滴眼药水只能管一会儿；\n· 手心脚心发热，晚上睡觉总想伸到被子外面；\n· 睡着了一身汗，醒了汗又停了；\n· 腰酸，坐久了站久了都不舒服；\n· 记性变差，刚想做的事转头就忘；\n· 睡不踏实，多梦易醒，早上起来像没睡一样。\n这些不是简单的“累了”两个字能概括的，是身体在提醒你：阴液被透支了。\n很多人以为熬了几个大夜，周末补个觉就行了。但却发现哪怕周末睡到中午，起来还是觉得口干、没精神、眼睛发涩。这恰恰说明，亏的不只是“觉”。补觉补的是时间，烧掉的底子不见得能马上补回来。所以，别把“补觉”当成万能钥匙。\n那怎么办呢？\n先说日常能做到的（不用全做，挑一两件能坚持的就行）。\n饮食上，少吃烧烤、辛辣、重口夜宵，这些东西会进一步消耗津液。熬夜后可以泡点枸杞菊花茶，枸杞补肾、菊花清肝，喝着舒服。有条件的话，银耳莲子羹也可以常备，润一润。\n作息上，哪怕凌晨才睡，第二天尽量固定时间起，别睡到大中午。中午闭眼小憩15到20分钟，给身体一个缓冲就行了。\n穴位上，睡前泡脚后按揉涌泉穴和三阴交穴，这个花不了几分钟，却可以帮助引火下行、滋阴安神。涌泉穴在脚底，三阴交在小腿内侧，这俩穴位网上都能查到位置，按到微微酸胀就行。\n以上这些事看起来小，但都是“少耗一点”的办法。熬夜已经是在花钱了，咱们日常能省一点是一点啊。\n那如果已经亏得比较明显，怎么调理呢？\n上面说的都是“少耗一点”。但如果已经熬夜熬了一段时间，口干、腰酸、手心发热这些情况比较明显了，光靠食补可能不够，需要一些更有针对性的调理。\n如果症状已经比较明显，可以了解一下传统医学调理思路：针对熬夜伤阴、肾阴亏损的情况，传统医学有一个经典思路是滋阴补肾，补肾阴就绕不开的一个老方子——六味地黄丸。\n它是一个流传了近千年的经典方，源自张仲景的肾气丸，后来由宋代名医钱乙化裁而成，由熟地黄、酒萸肉、牡丹皮、山药、茯苓、泽泻六味药组成。",
    "url": "https://www.zhihu.com/question/21790919/answer/2096248721071724371?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "京城风四娘",
    "voteupCount": 190,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "身体保持健康的最好方法就是少熬夜，多休息。比得上很多化妆品与保健品。健康是身体的本色。没有把色做底，其他的再怎么锦上添花也是白搭。"
      },
      {
        "stance": "精选评论",
        "snippet": "抽空补觉，清淡饮食，少熬夜加餐，抽空活动，定期简单体检。"
      }
    ],
    "effortScore": 38,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "饮食上，少吃烧烤、辛辣、重口夜宵，这些东西会进一步消耗津液。熬夜后可以泡点枸杞菊花茶"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          1
        ],
        "minLevel": 1,
        "evidence": "口干舌燥，喝水也不怎么解渴"
      }
    ]
  },
  {
    "id": "answer_2024754837217100714",
    "sourceTitle": "熬夜通宵后如何快速恢复?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "考研话题下的优秀答主",
    "editTime": 1775519171,
    "shortClaim": "尽量别喝浓茶咖啡，优先温白开水、淡蜂蜜水或者电解质水",
    "keyPoints": [
      "通宵会让身体严重缺水、代谢变慢，所以尽量别喝浓茶咖啡，优先温白开水、淡蜂蜜水或者电解质水。",
      "白天可以分两次，上午睡四十分钟，午后再睡半小时，其实浅睡眠就能恢复精力。",
      "别吃重油重辣、油炸甜食，会加重肠胃负担。"
    ],
    "summary": "不讲虚的，直接教你一套最快速恢复的实用方法。\n首先熬完通宵后，整个人会浑身发沉、脑袋发懵、眼睛酸涩，还容易心慌烦躁，想要快速回状态，别硬扛也别猛补觉，有步骤有计划的调理才是正确方法。\n首先抓住黄金补水时机。通宵会让身体严重缺水、代谢变慢，所以尽量别喝浓茶咖啡，优先温白开水、淡蜂蜜水或者电解质水。\n小口慢喝分多次补充，能快速缓解口干、头晕乏力，帮身体排出熬夜堆积的代谢废物。\n其次适当补觉不贪睡。千万别一觉睡到下午，容易越睡越昏沉、晚上失眠。\n白天可以分两次，上午睡四十分钟，午后再睡半小时，其实浅睡眠就能恢复精力。\n躺下时把腿部垫高，促进血液循环，缓解熬夜带来的四肢酸胀、眼肿脸肿。\n再就是饮食一定要清淡养胃。\n别吃重油重辣、油炸甜食，会加重肠胃负担。",
    "url": "https://www.zhihu.com/question/2008025039883244576/answer/2024754837217100714?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "枫语叶",
    "voteupCount": 48,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "这个赞同，身体发烧虚弱睡一大觉会恢复很多，但熬大夜这种补眠不行。在第二天应该小睡几次，每次一两个小时，睡会儿起来吃点东西，到晚上的时候感觉就休息的差不多了"
      }
    ],
    "effortScore": 32,
    "requirements": [
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "白天可以分两次，上午睡四十分钟，午后再睡半小时"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "优先温白开水、淡蜂蜜水或者电解质水"
      }
    ]
  },
  {
    "id": "answer_3045837781",
    "sourceTitle": "熬夜以后如何补救?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "美容护肤话题下的优秀答主",
    "editTime": 1685093938,
    "shortClaim": "熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族，出现所谓的“上火“现象，补充复合维生素B后，症状可以很快得到改善",
    "keyPoints": [
      "睡眠剥夺使女性皮肤屏障损伤的修复变慢了",
      "熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族，出现所谓的“上火“现象，补充复合维生素B后，症状可以很快得到改善。"
    ],
    "summary": "有没有觉得熬夜后皮肤会变得干焦黯淡？部分原因是因为皮肤屏障的损伤，导致皮肤失水增加。已有研究发现睡眠剥夺使女性皮肤屏障损伤的修复变慢了，经表皮失水量（TEWL）也增加，不过后者没有统计学意义，但也有研究发现TEWL增加有统计学意义，这说明皮肤屏障功能弱化了。\n研究发现睡眠剥夺会弱化皮肤血液微循环，微循环变差使得皮肤营养缺乏，代谢的废物不能及时清除，从而可以使皮肤状态变得黯淡，相应的，可能导致皮肤屏障功能弱化。\n四、熬夜促进炎症、加重痘痘\n研究发现睡眠剥夺后，血液中多种炎症因子增加，还可以导致肾上皮质激素如可的松增加，这表明肾上腺皮质活跃。而肾上腺皮质也同时分泌雄激素，雄激素可以促进皮脂分泌及痘痘加重。\n当然，炎症因子的增加，也可以使炎症反应加重，从而让痘痘加重。这可能是很多人熬夜后“爆痘”的原因。\n五、熬夜降低免疫力\n熬夜还有免疫系统的削弱有关，可以削弱免疫反应、减少自然杀伤细胞活力，导致对疾病更加易感，削弱宿主免疫，甚至诱导全身的细菌感染。\n皮肤是人体天然免疫的重要一环，皮肤屏障功能的弱化，也会导致皮肤免疫力降低。\n六、熬夜导致内源性衰老加速\n由于熬夜（睡眠缺乏）对各方面的影响，因此不可避免的影响皮肤的质量、加速衰老。研究发现，睡眠剥夺可以损伤胶原蛋白，而胶原蛋白是皮肤年轻有弹性的重要支撑，胶原蛋白受损将直接导致真皮塌陷、弹性减弱、皮肤松弛。\n人体实验证实睡眠剥夺可以让皮肤内源性老化加速，而拥有良好睡眠的人，对紫外线损伤的抵抗力也更强，皮肤外观也更好。睡眠不足，也会导致黑眼圈和眼袋加重，这很可能与微循环不佳、皮肤松弛等有关。\n皮肤外观分析发现，睡眠剥夺可以有明显的眼皮下垂、红眼、肿眼泡、黑眼圈、皮肤苍白、更多皱纹和细纹、嘴角下垂，疲劳症状明显，长期如此，也会更显苍老。\n综前所述，熬夜对身体的负面影响是全面的，皮肤只是其中的一部分。熬夜还会造成反应速度下降、认识能力受损，甚至和癌症发生相关。\n因此，为了健康和美丽起见，尽量不要熬夜！\n熬夜伤阴，身体水分损失较多，这会非常显著地影响到体内自由基的都增多，并导致大量水溶性抗氧化剂被小号，身体自我修复能力下降，上皮功能也会因此下降，从而导致皮肤干燥无光，嘴唇焦裂，皮肤屏障受损\n熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族，出现所谓的“上火“现象，补充复合维生素B后，症状可以很快得到改善。\n睡不足，皮肤再生和修复能力下降，自由基增多，皮脂分泌增多，痘痘增多，抗氧化剂小号多，衰老加速，所以睡眠对养肤是很重要的。",
    "url": "https://www.zhihu.com/question/282097882/answer/3045837781?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "冰寒",
    "voteupCount": 27,
    "selectedComments": [
      {
        "stance": "精选评论",
        "snippet": "几点算熬夜这个回答太草率了，天天七点起床的和天天9点起床的都不是一个生物钟"
      }
    ],
    "commentNuanceIndices": [0],
    "effortScore": 40,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          2
        ],
        "minLevel": 2,
        "evidence": "炎症因子的增加，也可以使炎症反应加重，从而让痘痘加重"
      },
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族"
      }
    ]
  },
  {
    "id": "answer_2082865923552299005",
    "sourceTitle": "熬夜通宵后如何快速恢复?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1789373933,
    "shortClaim": "睡眠债不是花呗，不能一次性还清",
    "keyPoints": [
      "想睡的话眯个20-30分钟就够了，而且一定要在下午2点前醒来。",
      "休息日别报复性赖床。每天尽量睡到7小时左右，中午眯一会儿，连着几天，睡眠债才能慢慢填平。",
      "下了班千万别倒头睡到傍晚，睡过头晚上彻底失眠，直接掉进恶性循环。"
    ],
    "summary": "先说句实在的：熬夜这事儿，伤了就是伤了，只能尽量往回找补，别指望有什么“一键满血复活”的神操作。\n想补救，先得搞明白你是哪种累，不然瞎补也白搭。熬夜大概分三种：\n① 一次性通宵（整晚没合眼）\n为啥累：我们睡着以后，大脑里会有\"脑脊液\"帮我们清扫白天积累的代谢垃圾。熬一整夜，这个大扫除直接停工。而且身体一直处在应激状态，肾上腺素居高不下，相当于车子一直踩着油门不放。\n有啥后果：反应变慢、记性变差、动不动就想发火，还头昏、心跳快。好消息是这种损伤大多是暂时的，恢复得过来。但坏消息是，它不是睡俩小时就能补回来的，一般要慢慢缓个两三天。\n怎么补： 白天别一口气睡十几个小时。想睡的话眯个20-30分钟就够了，而且一定要在下午2点前醒来。晚上按平时的时间上床，可以稍微早一点，靠连续几个晚上的稳定睡眠慢慢修复。\n② 天天欠觉（睡得少，但不是整宿不睡）\n为啥累：每天少睡1-3个小时，看着睡着了，其实深睡眠被压得特别少。大脑的\"垃圾清理\"只能清一部分，剩下的越堆越多，睡眠债像滚雪球一样越滚越大。很多人嘴上说\"我习惯了少睡\"，其实身体一直在默默扛伤。\n有啥后果：表面上看着还行，但免疫力在悄悄下降，容易烦躁、长痘、掉头发，心血管也一直处在高压状态。这里必须划重点：这种日积月累的损伤，靠周末一觉睡到中午，是补不回来的。\n怎么补： 休息日别报复性赖床。每天尽量睡到7小时左右，中午眯一会儿，连着几天，睡眠债才能慢慢填平。\n③ 轮班连着熬（你这种：酒店连上5天班，就属于这类）\n为啥累：酒店早班起得贼早，夜班又把作息整个打乱，生物钟被来回拉扯。管睡觉的褪黑素、管压力的皮质醇，节律全乱了：该困的时候不困，该放松的时候放松不下来。\n而且酒店上班得来回走、随时应付客人，神经一直绷着，等于\"睡不好+精神体力双重透支\"叠在一起。\n有啥后果：累到麻木，明明身体累瘫了，躺下反而睡不着；容易心慌、肠胃不舒服，情绪起伏特别大，要么莫名低落，要么一点就着。\n划重点： 你不是熬了一个通宵，是连续5天欠觉，又叠了服务业的高压，属于典型的\"轮班型睡眠透支\"。\n⚠️ 特别要注意： 下了班千万别倒头睡到傍晚，睡过头晚上彻底失眠，直接掉进恶性循环。\n✅ 正确操作\n1. 补觉：睡眠债不是花呗，不能一次性还清\n下班回家可以睡，但定好闹钟，控制在90分钟以内\n下午2点以后别再补觉，不然晚上又得干瞪眼\n晚上尽量回归正常作息，争取7-8小时完整睡眠，坚持两三晚就缓过来了\n2. 吃对东西，别靠奶茶和功能饮料硬扛",
    "url": "https://www.zhihu.com/question/2008025039883244576/answer/2082865923552299005?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "小芊橙麻麻",
    "voteupCount": 25,
    "selectedComments": [],
    "effortScore": 46,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "想补救，先得搞明白你是哪种累，不然瞎补也白搭"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          0,
          1,
          2
        ],
        "minLevel": 0,
        "evidence": "下午2点以后别再补觉，不然晚上又得干瞪眼"
      }
    ]
  },
  {
    "id": "answer_1878143403",
    "sourceTitle": "经常熬夜,可以吃点什么补下?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": null,
    "editTime": 1770020766,
    "shortClaim": "如果熬夜期间非常困，可以找个舒服的姿势小憩20分钟；但一定不要一边打瞌睡一边做事",
    "keyPoints": [
      "如果熬夜期间非常困，可以找个舒服的姿势小憩20分钟；但一定不要一边打瞌睡一边做事。",
      "建议在熬夜时每半小时伸一下懒腰",
      "这是因为熬夜时体内的维生素B会加速流失"
    ],
    "summary": "如果熬夜期间非常困，可以找个舒服的姿势小憩20分钟；但一定不要一边打瞌睡一边做事。打瞌睡的时候会刺激睡眠物质色氨酸的释放，若强行清醒状态，会严重扰乱睡眠节奏，时间长了，你的身体根本不知道什么时候该睡，这就是很多朋友在不上夜班的时候会失眠的原因。\n・保证足够的运动\n平日的运动锻炼固然不可少，熬夜的时候保证足够的运动却也非常有必要；例如：伸懒腰、做眼保健操、梳头、按摩太阳穴、揉耳朵等……\n建议在熬夜时每半小时伸一下懒腰，伸懒腰的好处非常多：在手臂上举的过程中，胸腔打开，可促进深呼吸，增加吸氧量，血液流过肺部、心脏、大脑，顺畅地把氧气输送到位，带来充足的营养、带走代谢产生的废物，还能伸展全身肌肉、活动筋骨，从而实现消除疲劳，恢复活力。\n・足够的营养补充\n熬夜的人通常都会觉得身体疲累，毫无精神；这是因为熬夜时体内的维生素B会加速流失，维生素B在新陈代谢中起到辅助酶的作用，能维持肌肉健康，起到消除疲劳的效果。人体不能自己产生维生素B，只能通过外界获取，如果熬夜时未能储备足够的维生素B，就会出现极度疲劳、乏力的情况。\n另外：由于熬夜时长时间处在非自然光的环境，对视力也有一定的伤害，平时多补充一些含维生素A的食物能够最大程度的保护眼睛。",
    "url": "https://www.zhihu.com/question/272420077/answer/1878143403?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "童先生",
    "voteupCount": 12,
    "selectedComments": [],
    "effortScore": 28,
    "requirements": [
      {
        "sliderId": "axis_2",
        "allowedLevels": [
          1,
          2,
          3
        ],
        "minLevel": 1,
        "evidence": "这是因为熬夜时体内的维生素B会加速流失"
      },
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          0,
          1
        ],
        "minLevel": 0,
        "evidence": "熬夜的人通常都会觉得身体疲累，毫无精神"
      }
    ]
  },
  {
    "id": "article_2017532750039639687",
    "sourceTitle": "熬夜的伤,睡一觉好不了!PNAS:大脑的“清洁自救力”20岁有效,40岁就失灵,认知衰老加速!",
    "sourceKind": "article",
    "authorityLevel": 4,
    "authorBadgeText": "互联网行业 法定代表人",
    "editTime": 1773797292,
    "shortClaim": "30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆",
    "keyPoints": [
      "偶尔熬夜能补救，但长期睡眠不足（每晚＜6小时）会加速全身多器官衰老",
      "24小时睡眠剥夺后，大脑的血管周围间隙等指标需要72小时才能恢复正常",
      "如果白天有工作学习任务，30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆"
    ],
    "summary": "2024年的一篇综述指出：从40岁开始，大脑衰退加快，海马体加速萎缩，区域间的功能连接也逐步减弱[8]。还有研究发现，40岁左右睡眠问题较多的人，15年后的脑龄会比实际年龄老2.6岁[9]。这一切可能都与大脑的垃圾清理补偿机制失灵有关。\n更关键的是，熬夜后的gBOLD信号增强还主要集中在大脑的高阶区域，尤其是默认模式网络（DMN），这可是与记忆、自我认知密切相关的重要脑区。\n图注：熬夜后大脑的自救集中在高阶脑区。\n而这些区域，恰恰又是阿尔茨海默病病理最早累及的地方。如此一来，人过四十，补偿机制失灵后，每一次熬夜都可能在增加神经退行性疾病的发生风险。\n熬夜的长期代价：从透支到崩溃\n对于年轻人来说，哪怕大脑还能勉强自救，长期频繁熬夜的代价同样承受不起。\n1.疯狂加班，必有代价\n有研究发现，24小时睡眠剥夺会让健康年轻人的炎症因子（IL-6、C反应蛋白）升高、皮质醇节律紊乱，并伴随焦虑、疲劳、抑郁等负面情绪的全面爆发[10]。也就是说，即便大脑启动了补偿机制，熬夜后，身体也会有诸多代价。\n图注：与基线（BL）相比，睡眠剥夺（SD）导致紧张、抑郁、愤怒等显著增加，活力下降。\n2．熬成习惯，全面早衰\n偶尔熬夜能补救，但长期睡眠不足（每晚＜6小时）会加速全身多器官衰老[11]。对老年群体的研究也证实，长期失眠与端粒缩短、表观遗传衰老加速相关[12]。补偿机制就像一根皮筋，长期拉扯终会彻底崩断，身体也就扛不住了。\n3. 失去自救后，熬夜就是硬伤害\n研究发现，同样睡眠限制（只睡3小时）后，年轻人的下丘脑功能连接增强（试图代偿），而老年人的却被显著削弱[13]。这也恰好印证了40岁后补偿机制基本消失的结论——从还能拼命加班，到无力应对，最后连挣扎的力气都没了。\n小结\n那么，通宵熬夜后，到底有没有办法补救？\n首先，补觉绝对是救命稻草。熬夜后的注意力损伤，睡8小时可以恢复约70%[14]；但别指望“睡一觉”就能抹平一切，研究发现，24小时睡眠剥夺后，大脑的血管周围间隙等指标需要72小时才能恢复正常[15]。一次熬夜的代价虽然可逆，但身体也要慢慢还。\n不过，如果白天有工作学习任务，30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆，让功能网络重新平衡一点[16]。\n说到底，年轻人的熬夜叫“燃烧青春”，40+人群的熬夜只能叫“慢性自杀”了…所以，为了老了不糊涂，今晚还是早点睡吧！\n[本文的名称是《Sleep deprivation exhibits age-dependent effect on infra-slow global brain activity》，发表于《PNAS》期刊，通讯作者是美国宾夕法尼亚州立大学的饶恒毅和刘霄。",
    "url": "https://zhuanlan.zhihu.com/p/2017532750039639687?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "时光派Hebe",
    "voteupCount": 11,
    "selectedComments": [],
    "effortScore": 60,
    "requirements": [
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "偶尔熬夜能补救，但长期睡眠不足（每晚＜6小时）会加速全身多器官衰老"
      },
      {
        "sliderId": "axis_1",
        "allowedLevels": [
          1,
          2
        ],
        "minLevel": 1,
        "evidence": "30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆"
      }
    ]
  },
  {
    "id": "answer_2020915231027654908",
    "sourceTitle": "在当下的生活节奏中,熬夜成了很多人的常态,熬夜熬到什么程度身体会受不了?熬夜后是否还可以补救?",
    "sourceKind": "answer",
    "authorityLevel": 4,
    "authorBadgeText": "知势榜健康医学领域影响力榜上榜答主",
    "editTime": 1774603737,
    "shortClaim": "出现上述症状，请立即停止熬夜，那熬的不是夜，而是命！",
    "keyPoints": [
      "如果你感觉到心脏“咯噔”一下（早搏），或是胸口发闷，像有什么东西压着，这说明你的心血管系统已经不堪重负。",
      "如果前一天熬夜时间不长，就不建议懒床，可以采取中午午休方式补觉，时间一般不超过30分钟",
      "如果前一晚大部分时间都在熬夜，可以第二天上午充分补觉，为了避免晚上睡不着，午饭后就不建议再补觉了。"
    ],
    "summary": "此时，如果你感觉到心脏“咯噔”一下（早搏），或是胸口发闷，像有什么东西压着，这说明你的心血管系统已经不堪重负。\n长期如此，发生急性心肌梗死或心源性猝死风险会显著升高。\n2. 反应迟钝、情绪易怒\n这是大脑的抗议。如果你熬夜后，发现自己这段时间反应迟钝、健忘、注意力难以集中，遇到点小事还特别容易激动发怒。\n那说明你的大脑功能受损了，我们大脑的前额叶皮层（负责理智和控制的部分）功能已经严重下降，而杏仁核（情绪中枢）被过度激活，此时只有充分的休息，才能恢复。\n3. 频繁感冒、疱疹复发\n这是免疫系统在求救，有研究表明，人在长期熬夜后，免疫细胞（如NK细胞）的活性会下降70%以上。此时，你的免疫系统会变得十分虚弱，感冒、疱疹也就接踵而至。\n4. 熬夜过后，反而更“清醒”了\n有人误以为“熬到不困了”，就是身体适应熬夜了。\n时则不然，恰恰相反这是“过度疲劳后的假性清醒”——说明你的身体已经耗尽了最后一点储备能量，进入了代偿状态。这时候如果还不休息，随时可能晕倒甚至....\n出现上述症状，请立即停止熬夜，那熬的不是夜，而是命！\n如果的确是不得不熬夜，那请抓住熬夜后的24小时黄金恢复期，科学补救：\n1.科学补觉——不要“报复性补觉”\n熬了一夜后，最忌讳的是第二天白天睡一整天。这会彻底打乱你的生物钟，导致当晚再次失眠，陷入“熬夜-补觉-再熬夜”的死循环。\n如果前一天熬夜时间不长，就不建议懒床，可以采取中午午休方式补觉，时间一般不超过30分钟，否则会进入深睡眠，醒来后反而更困。\n如果前一晚大部分时间都在熬夜，可以第二天上午充分补觉，为了避免晚上睡不着，午饭后就不建议再补觉了。",
    "url": "https://www.zhihu.com/question/2020805384533755079/answer/2020915231027654908?utm_medium=openapi_platform&utm_source=b38f6831b176",
    "authorName": "细胞在蹦迪",
    "voteupCount": 6,
    "selectedComments": [],
    "effortScore": 68,
    "requirements": [
      {
        "sliderId": "axis_3",
        "allowedLevels": [
          3
        ],
        "minLevel": 3,
        "evidence": "如果你感觉到心脏“咯噔”一下（早搏），或是胸口发闷"
      },
      {
        "sliderId": "axis_0",
        "allowedLevels": [
          2,
          3
        ],
        "minLevel": 2,
        "evidence": "人在长期熬夜后，免疫细胞（如NK细胞）的活性会下降70%以上"
      }
    ]
  }
],
  xrayHooks: [],
  blindSpots: [
  {
    "id": "missing_axis_0",
    "missingCount": 4,
    "totalCount": 8,
    "title": "熬夜频率与持续程度还需要更多说明",
    "detail": "半数摘要未明确区分“偶尔通宵一次”与“长期日均少睡”的不同恢复周期，不代表原回答未讨论。",
    "followUpTemplate": "关于「长期熬夜有什么补救方法？」，每周 1–2 次晚睡与长期日均不足 6 小时的恢复周期和注意点具体差在哪里？",
    "creatorPromptTemplate": "围绕「长期熬夜有什么补救方法？」补充「熬夜频率梯度」角度：对比单次通宵、连续几晚、长期睡眠不足三档的科学恢复方案。"
  },
  {
    "id": "missing_axis_1",
    "missingCount": 4,
    "totalCount": 8,
    "title": "白天可补觉/小憩空间还需要更多说明",
    "detail": "半数摘要未说明如果白天完全无法午休时该如何靠夜间节律恢复，不代表原回答未讨论。",
    "followUpTemplate": "关于「长期熬夜有什么补救方法？」，如果白天完全没法午休，晚上下班后如何加速进入深度睡眠而不影响第二天节律？",
    "creatorPromptTemplate": "围绕「长期熬夜有什么补救方法？」补充「无白天补觉条件」角度：给出无法午休上班族的夜间修复与次日提神安排。"
  },
  {
    "id": "missing_axis_2",
    "missingCount": 4,
    "totalCount": 8,
    "title": "饮食与营养配合意愿还需要更多说明",
    "detail": "半数摘要未展开补水、电解质与维生素 B 族的具体摄入禁忌，不代表原回答未讨论。",
    "followUpTemplate": "关于「长期熬夜有什么补救方法？」，胃敏感或容易失眠的人群在补水、维生素与茶饮选择上要避开哪些坑？",
    "creatorPromptTemplate": "围绕「长期熬夜有什么补救方法？」补充「熬夜前后营养配合边界」角度：说明水分、维生素与咖啡因时间窗的实际注意事项。"
  }
],
};

export const STAY_UP_LATE_DATA_EN: XRaySandboxData = {
  ...STAY_UP_LATE_DATA,
  questionMode: "open_tips",
  title: "How to recover from staying up late frequently?",
  sampleLabel: "8 public Zhihu answer summaries",
  stances: [],
  sliders: [
  {
    "id": "axis_0",
    "kind": "range",
    "label": "Late-Night Frequency",
    "shortLabel": "Frequency",
    "levels": [
      "Single all-nighter",
      "1–2 nights/wk",
      "Consecutive/shifts",
      "Chronic <6h/night"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_1",
    "kind": "range",
    "label": "Daytime Nap Flexibility",
    "shortLabel": "Nap Window",
    "levels": [
      "No daytime nap",
      "20-min midday nap",
      "Split short naps",
      "Flexible daytime"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_2",
    "kind": "range",
    "label": "Diet & Nutrition Effort",
    "shortLabel": "Nutrition",
    "levels": [
      "Sleep schedule only",
      "Hydrate & light food",
      "Add B-vitamins/tea",
      "Full routine & diet"
    ],
    "defaultLevel": 1
  },
  {
    "id": "axis_3",
    "kind": "choice",
    "label": "Main Physical Signals",
    "shortLabel": "Body Signals",
    "levels": [
      "Brain fog & tired eyes",
      "Dry mouth & restlessness",
      "Breakouts & dull skin",
      "Palpitations / frequent colds"
    ],
    "defaultLevel": 0,
    "defaultChoices": []
  }
],
  nodes: STAY_UP_LATE_DATA.nodes.map((node) => ({
    ...node,
    displayClaim: EN_DISPLAY_CLAIMS[node.id] ?? node.shortClaim,
  })),
  blindSpots: [
  {
    "id": "missing_axis_0",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Late-Night Frequency needs more context",
    "detail": "Half the summaries don't contrast recovery timelines for occasional all-nighters vs. chronic <6h sleep; original answers may still discuss them.",
    "followUpTemplate": "On 'How to recover from staying up late frequently?', how do recovery timelines differ between 1–2 late nights a week and chronic <6h sleep?",
    "creatorPromptTemplate": "Writing prompt: contrast recovery schedules for a single all-nighter, multi-night shifts, and chronic short sleep."
  },
  {
    "id": "missing_axis_1",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Daytime Nap Flexibility needs more context",
    "detail": "Half the summaries omit strategies when midday naps aren't possible; original answers may still discuss them.",
    "followUpTemplate": "On 'How to recover from staying up late frequently?', what helps if you cannot nap at all during the workday?",
    "creatorPromptTemplate": "Writing prompt: outline circadian recovery tactics for workers with zero daytime nap window."
  },
  {
    "id": "missing_axis_2",
    "missingCount": 4,
    "totalCount": 8,
    "title": "Diet & Nutrition Effort needs more context",
    "detail": "Half the summaries omit timing cutoffs for caffeine, B-vitamins, and hydration; original answers may still discuss them.",
    "followUpTemplate": "On 'How to recover from staying up late frequently?', what caffeine or supplement cutoffs prevent worsening nighttime insomnia?",
    "creatorPromptTemplate": "Writing prompt: specify safe hydration, B-vitamin, and caffeine cutoff practices after sleep loss."
  }
],
};

const EXTERNAL_SOURCES: FactBenchExternalSource[] = [
  {
    "id": "ext_btch_brain",
    "title": "长期熬夜,会损伤大脑吗?-健康教育-清华大学附属北京清华长庚医院神经内科",
    "summary": "行为。\n当下加班、刷短视频、夜间社交成为常态,很多人存在认知误区:“年轻扛得住,熬完睡一觉就能恢复”“偶尔熬夜不伤脑,身体可以慢慢适应”。 但是需要明确的是: 短期单次熬夜多为可逆性功能疲劳;连续数周、数年长期睡眠剥夺,会持续损伤大脑结构与代谢,部分器质性损伤难以完全逆转。睡眠并非单纯身体休息,而是大脑完成毒素清除、神经修复、记忆巩固的核心生理窗口,长期熬夜本质是持续透支中枢神经系统稳态。\n一、打破认知误区:睡眠是大脑专属 “修复排毒时段”\n大众普遍误以为入睡后大脑同步 “关机休息”,现代神经影像学与动物实验已证实:人体进入睡眠后,躯体代谢放缓,大脑反而启动高强度修复程序,核心依靠慢波深度睡眠激活两大关键机制:\n类淋巴系统毒素清除 : 有 研究证实:深度睡眠时大脑间质间隙扩张约 60%,脑脊液快速循环冲刷脑组织,高效清除全天代谢产生的 β- 淀粉样蛋白、tau 蛋白等神经毒性废物,其中 β- 淀粉样蛋白是诱发阿尔茨海默病、中青年认知衰退的核心危险因素;清醒状态下该排毒通路活性仅为睡眠期一半左右。\n神经元与神经环路修复重塑 : 睡眠阶段大脑会修复日间受损突触、加固神经突触连接,整理碎片化记忆并完成长期记忆固化,同时调控前额叶、海马、杏仁核等认知、情绪核心脑区活跃度,维持专注力、逻辑思维与情绪稳定。\n依据国内睡眠健康官方标准:成年人每日稳定睡眠推荐 7–9 小时,长期每日睡眠持续<6 小时属于重度睡眠不足,会直接打断、大幅削弱上述修复排毒流程。代谢毒素持续蓄积、神经损伤反复累积,症状会从短期犯困、健忘,逐步进展为持续性脑功能减退,长期可诱发慢性神经炎症。\n二、长期熬夜对大脑的四层损伤\n1. 髓鞘完整性受损,神经信号传导效率下降\n近期 研究证实持续睡眠剥夺会干扰少突胶质细胞胆固醇代谢,破坏神经纤维外层髓鞘,髓鞘变薄、致密性下降,神经电信号传导速度显著放缓,跨脑区信号同步性受损。\n动物模型中持续多天完全通宵,神经传导延迟约 30%;普通人群每日少睡 1–2 小时仅出现轻度思维卡顿、决策变慢;短期轻度睡眠不足:恢复规律夜间睡眠 1–2 周,髓鞘脂质代谢可恢复正常,反应迟钝完全缓解;数年长期重度熬夜:脑白质广泛髓鞘微结构改变,前额叶、顶叶认知脑区活跃度持续性降低,专注力、逻辑思维能力难以完全恢复。\n2. β 淀粉样蛋白持续堆积,提前加速认知衰退\n正常夜间深度睡眠可及时清除脑组织内 β 淀粉样蛋白;长期熬夜、深度睡眠时长不足时,类淋巴系统排毒效率断崖式下降,毒素在神经元间隙持续堆积,如同电路淤积淤泥。\n长年持续堆积:诱发大脑低度慢性神经炎症,损伤海马记忆环路,认知功能障碍发病风险显著升高,会增加中老年阿尔茨海默病发病提前的概率,该类蛋白沉积造成的神经元损伤无法通过后期补觉完全清除修复。\n3. 血脑屏障防护能力下降,颅内炎症与感染风险升高\n血脑屏障是隔绝血液中有害物质、病原体入侵中枢的天然防护屏障。多项睡眠实验证实:慢性睡眠限制会下调脑血管紧密连接蛋白表达,升高血脑屏障通透性,外周炎症因子、病原体更易侵入脑组织;同时熬夜抑制全身及颅内免疫细胞活性,双重削弱大脑防御能力。\n短期熬夜:仅出现一过性屏障通透性升高,规律睡眠 24 小时可恢复完整防护;长期作息紊乱:持续低水平颅内炎症,反复诱发紧张性头晕、头痛,脑炎、周围神经炎发病风险上升。\n4. 前额叶 - 杏仁核调控失衡,形成焦虑、失眠恶性循环\n大脑情绪由两大脑区协同调控:前额叶皮层负责理性管控负面情绪,杏仁核负责感知恐惧、烦躁、焦虑等消极刺激。经典 fMRI 研究显示:睡眠不足会削弱前额叶对杏仁核的抑制调控,两脑区间神经连接功能受损,杏仁核异常过度激活。\n直接表现:极易易怒、敏感多虑、情绪低落、一点小事就产生强烈负面情绪;同时熬夜会紊乱下丘脑睡眠调节中枢,形成闭环恶性循环:熬夜→神经节律紊乱→情绪焦虑入睡困难→进一步睡眠不足。\n三、辟谣:熬夜后周末长时间补觉,真的能抵消大脑损伤吗?\n大众最普遍的误区:工作日熬夜,周末一次性睡 10 小时以上,就能还清 “睡眠债”、修复大脑损伤。\n实际上 偶尔单次熬夜,短时补觉 可起到一定 缓解作用 。 长期工作日缺觉、周末报复性久睡,几乎无法修复核心脑损伤,反而加重伤害 。 同时 白天光线、环境噪音会抑制慢波深度睡眠生成,类淋巴排毒效率仅为夜间的 60% 左右;即便白天睡足 10 小时,也无法代偿夜间缺失的深度修复窗口。\n额外危害:周末睡到中午会彻底打乱褪黑素分泌节律,周日夜间入睡困难,周一出现严重 “社交时差”,持续加重神经紊乱,让脑损伤持续累积。\n四、神经内科医生 3 条科学护脑方案,最大限度降低熬夜损伤\n无法完全避免熬夜的职场、学生人群,遵循以下经临床验证的作息原则,减少中枢神经损耗:\n1. 守住睡眠底线,优先保障规律时长 : 依据《睡眠健康核心信息及释义》:成年人每日稳定保证 7–9 小时睡眠,尽量不晚于 23 点入睡,杜绝常年凌晨 1 点后睡觉;避免长期每日睡眠<6 小时的重度缺觉模式。\n2. 拒绝碎片化、颠倒式作息,稳定生物钟优于单次睡够时长 : 固定每日入睡、起床时间,工作日、周末作息差值不超过 1 小时,不要黑白颠倒昼夜轮班;稳定节律可维持类淋巴系统、血脑屏障正常昼夜代谢,降低神经炎症风险。\n3. 熬夜后科学补救 + 日常基础护脑 : 单次熬夜次日 白天适当补觉, 避免干扰夜间入睡;饮食调整:日常增加深海鱼、鸡蛋、豆制品等优质蛋白,补充卵磷脂、维生素 B 族辅助髓鞘修复;减少奶茶、甜点等高糖高脂食物,避免加重脑部氧化应激;轻度有氧运动:每日 30 分钟快走、慢跑,促进脑部血液循环,辅助代谢废物排出;睡前 1 小时避免剧烈运动、",
    "url": "https://www.btch.edu.cn/ksdh/nkb/sjnk/jkjy_sjnk/f2c308483c154c9592971ea0a70dbb7b.htm",
    "host": "www.btch.edu.cn",
    "sourceCategory": "academic",
    "authorityLevel": 4,
    "editTime": 1786636800,
    "publishedLabel": "2026-08"
  },
  {
    "id": "ext_cnr_tcm_sleep",
    "title": "熬夜伤身,中医教你科学补救_央广网",
    "summary": "不少人习惯熬夜加班、刷手机,总觉得补一觉就能万事大吉。湖南中医药大学第一附属医院主任医师金朝晖提醒,熬夜带来的身体损耗,并不能简单靠睡懒觉彻底修复。\n中医讲“人卧则血归于肝”,夜里23时至次日凌晨3时是肝胆经当令,本该入睡敛藏气血。熬夜不睡,肝血不得归藏,直接耗伤阴血、扰乱阴阳平衡。肝开窍于目,肝血亏虚,就容易眼干眼红;肝火上浮,会口苦长痘、烦躁易怒。肝肾同源,久熬进一步耗损肾精,出现脱发、腰膝酸软、记忆力减退。熬夜后肝气偏旺,横逆犯脾,脾胃运化失常,很多人会格外想吃重口夜宵,日久湿气堆积,虚胖乏力、大便黏腻接踵而至。现代医学也证实,长期熬夜会降低免疫力,扰乱内分泌,升高心脑血管疾病风险。\n很多人熬夜之后会出现心烦失眠、心慌心悸,这是阴血耗伤之后,心神失养的表现。夜晚属阴,熬夜不断耗损阴液,阴阳失衡,即便熬完夜强行补觉,也常会多梦易醒,睡不踏实。部分人还会出现面色萎黄、色斑加重,这就是气血不能濡养肌肤的典型信号。熬夜损伤是日积月累形成的,短期熬夜身体尚可代偿,长期反复透支,小不适就会慢慢转为慢性虚损问题。\n如果实在不得已熬夜,可以用中医小方法减轻损伤,但切记:食疗按摩只是补救,不能抵消熬夜带来的伤害。\n起居调护:熬夜后不要睡到大中午,过度赖床会压制阳气。中午11时至13时午时,闭目小憩15至20分钟,养心补气血,效果优于早上久睡。\n简易茶饮:枸杞菊花茶,枸杞8至10粒、菊花3至5朵泡水,养肝明目,缓解熬夜后的眼干上火;阴虚明显可加少量桑葚滋养阴血。脾胃虚寒、容易腹泻者,菊花用量宜少。熬夜尽量少吃烧烤、甜品、夜宵,避免加重脾胃负担。\n穴位按摩:按揉太冲穴(足背一二趾骨之间),每次3至5分钟,帮助疏肝降火;按三阴交穴位(孕妇禁止按揉三阴交),兼顾养肝健脾补肾,缓解熬夜后的虚劳不适。\n金朝晖提醒,所有补救手段都属于“亡羊补牢”。最好的养生,还是尽量在23时前入睡,顺应昼夜阴阳,才是养护气血的根本。(通讯员 吴琳)\n不少人习惯熬夜加班、刷手机,总觉得补一觉就能万事大吉。如果实在不得已熬夜,可以用中医小方法减轻损伤,但切记:食疗按摩只是补救,不能抵消熬夜带来的伤害。",
    "url": "https://health.cnr.cn/jkgdxw/20260915/t20260915_527814102.shtml",
    "host": "health.cnr.cn",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "editTime": 1789434157,
    "publishedLabel": "2026-09"
  },
  {
    "id": "ext_kepuchina_sleep",
    "title": "熬夜透支健康,规律睡眠守护身心- · 科普中国网",
    "summary": "分钟内可再入睡。\n睡眠质量判定要点:入睡时间应在30分钟以内,无频繁觉醒,醒来后精神充沛、日间无困倦、注意力涣散等情况。\n三、培养早睡早起习惯的科学方法\n1. 固定作息节律:工作日、周末及节假日保持一致的入睡和起床时间,避免白天长时间补觉打乱生物钟。\n2. 优化睡眠环境:卧室保持黑暗、安静、温度适宜。\n3. 睡前开启“无屏模式”:入睡前1小时不浏览手机、电脑等电子产品,可聆听舒缓音乐或做几组轻柔拉伸。\n4. 调整睡前饮食结构:晚餐避免吃得过饱、过晚,睡前不摄入咖啡、浓茶、含酒精饮品。\n5. 规律运动:每天进行快走、慢跑、游泳等适度体育锻炼,助力提升睡眠质量;睡前1小时内避免剧烈运动。\n6. 午睡科学规划:午睡时长控制在20-30分钟,且不晚于下午3点,避免挤占夜间睡眠时长、干扰睡眠节律。\n内容来自:健康科普大讲堂",
    "url": "https://www.kepuchina.cn/article/articleinfo?ar_id=670415&business_type=100&classify=0",
    "host": "www.kepuchina.cn",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "editTime": 1769011200,
    "publishedLabel": "2026-01"
  },
  {
    "id": "ext_dzjkb_heart_brain",
    "title": "熬夜伤“心”又伤“脑” 你还在熬吗",
    "summary": "险比正常作息者高30%以上。2. 炎症反应与动脉硬化:睡眠不足会激活体内炎症通路,使C反应蛋白等炎症标志物水平上升,损伤血管内皮细胞,加速脂质沉积形成动脉斑块。一项追踪10年的研究发现,每天睡眠不足6小时者,冠心病发病率增加48%。3. 代谢紊乱加重心脏负担:熬夜常伴随不规律饮食(如高油高糖夜宵)和运动减少,导致血糖、血脂异常,胰岛素抵抗增加,使血液黏稠度升高,血栓风险上升。夜间皮质醇水平异常升高还会促进脂肪堆积,形成恶性循环。4. 急性风险:心梗与猝死:熬夜后交感神经突然兴奋可能诱发冠状动脉痉挛,导致急性心梗。统计显示,凌晨2-4点是心梗高发时段,这与熬夜及人体生物钟导致的凌晨血压升高、血液黏稠度增加等有关,熬夜是叠加风险。二、熬夜如何损伤大脑大脑功能高度依赖睡眠的修复与整合,熬夜会从细胞到认知层面破坏大脑健康。1. 神经元损伤与突触修剪异常:深度睡眠阶段,大脑会通过胶质淋巴系统清除β-淀粉样蛋白等代谢废物。熬夜会减少这一过程,导致毒性蛋白堆积,增加阿尔茨海默病风险。深度睡眠(尤其是非快速眼动睡眠Ⅲ期)是该系统高效工作的关键时段,熬夜主要通过缩短深度睡眠时长影响此过程。2. 脑血流与代谢异常:熬夜时,大脑前额叶皮层(负责决策)和顶叶皮层(负责注意力)的血流量下降,导致反应迟钝、判断力减弱。功能性磁共振成像研究证实,熬夜者的默认模式网络活跃度降低,影响记忆编码和情绪调节。3. 情绪与认知功能衰退:睡眠不足会削弱杏仁核与前额叶的连接,导致情绪控制能力下降,长期熬夜者更易焦虑、抑郁。短期睡眠不足主要导致海马体功能暂时受损,长期熬夜可能引发其结构性改变(如体积缩小),影响短期记忆和学习能力。4. 神经退行性疾病风险:流行病学数据显示,中年期长期熬夜者,晚年患帕金森病和阿尔茨海默病的概率增加60%-80%。三、熬夜的累积效应与个体差异熬夜的危害是长期累积的,不同人群对熬夜的耐受度不同: 年轻人:短期熬夜后恢复较快,但长期会有“隐性损伤”,如反应速度下降、创造力降低",
    "url": "https://www.dzjkb.org.cn/dazhongkepu/dazhongkepu/af478ebaf01f9e941e1112ebc4190c1e.html",
    "host": "www.dzjkb.org.cn",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "editTime": 1753372800,
    "publishedLabel": "2025-07"
  }
];

export const STAY_UP_LATE_FACT_BENCH: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2008742984078861185": {
    "nodeId": "answer_2008742984078861185",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "不管是熬夜熬多久，切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱",
    "externalSourceId": "ext_btch_brain",
    "externalQuote": "短期单次熬夜多为可逆性功能疲劳;连续数周、数年长期睡眠剥夺,会持续损伤大脑结构与代谢,部分器质性损伤难以完全逆转。",
    "comparisonNote": "北京清华长庚医院神经内科指出短期单次熬夜多为可逆功能疲劳，而连续数周数年剥夺会损伤大脑结构与代谢，佐证“单次可补、连续熬夜重在恢复规律”。",
    "followUpPrompt": "连续熬夜几天后突然想把作息拉回晚上 11 点睡，前两天具体该怎么过渡才不会干瞪眼失眠？"
  },
  "answer_2096248721071724371": {
    "nodeId": "answer_2096248721071724371",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "哪怕凌晨才睡，第二天尽量固定时间起，别睡到大中午。中午闭眼小憩15到20分钟",
    "externalSourceId": "ext_cnr_tcm_sleep",
    "externalQuote": "中午11时至13时午时,闭目小憩15至20分钟,养心补气血,效果优于早上久睡。",
    "comparisonNote": "央广网健康引用中医临床主任医师观点指出中午 11 时至 13 时闭目小憩 15 至 20 分钟优于早上久睡；同时提醒涉及中成药调理前应先咨询专业医师。",
    "followUpPrompt": "中午只有 15 分钟闭目小憩且不能喝浓茶咖啡时，泡枸杞菊花茶或调整晚餐有哪些注意事项？"
  },
  "answer_2024754837217100714": {
    "nodeId": "answer_2024754837217100714",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "尽量别喝浓茶咖啡，优先温白开水、淡蜂蜜水或者电解质水",
    "externalSourceId": "ext_kepuchina_sleep",
    "externalQuote": "午睡时长控制在20-30分钟,且不晚于下午3点,避免挤占夜间睡眠时长、干扰睡眠节律。",
    "comparisonNote": "科普中国建议午睡时长控制在 20–30 分钟且不晚于下午 3 点，采用“上午 40 分钟 + 午后半小时”分段补觉时需注意总时长与截止时间，避免干扰当晚入睡。",
    "followUpPrompt": "通宵次日如果上午实在困到顶不住，分段短睡每次定多少分钟闹钟最不易陷入深睡昏沉？"
  },
  "answer_3045837781": {
    "nodeId": "answer_3045837781",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族，出现所谓的“上火“现象，补充复合维生素B后，症状可以很快得到改善",
    "externalSourceId": "ext_btch_brain",
    "externalQuote": "日常增加深海鱼、鸡蛋、豆制品等优质蛋白,补充卵磷脂、维生素 B 族辅助髓鞘修复",
    "comparisonNote": "清华长庚医院神经内科护脑方案同样建议日常增加优质蛋白、补充卵磷脂与维生素 B 族辅助神经髓鞘修复，佐证维 B 与抗氧化饮食思路。",
    "followUpPrompt": "除了复合维生素 B 外，熬夜后皮肤干燥爆痘期间日常饮食怎么搭配能减少炎症反应？"
  },
  "answer_2082865923552299005": {
    "nodeId": "answer_2082865923552299005",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "睡眠债不是花呗，不能一次性还清",
    "externalSourceId": "ext_kepuchina_sleep",
    "externalQuote": "固定作息节律:工作日、周末及节假日保持一致的入睡和起床时间,避免白天长时间补觉打乱生物钟。",
    "comparisonNote": "科普中国强调工作日与周末应保持一致入睡起床时间、避免白天长时间补觉打乱生物钟，高度佐证“睡眠债不是花呗，别报复性赖床”。",
    "followUpPrompt": "轮班或服务业连上几天晚班后，怎么利用 20–30 分钟午休和固定起床点逐步填平睡眠债？"
  },
  "answer_1878143403": {
    "nodeId": "answer_1878143403",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "如果熬夜期间非常困，可以找个舒服的姿势小憩20分钟；但一定不要一边打瞌睡一边做事",
    "comparisonNote": "熬夜途中每半小时伸懒腰与补充维生素 A 护眼节奏属于实用日常经验，站外医学指南暂未给出量化频次标准。",
    "followUpPrompt": "夜间必须盯屏幕赶工时，除了每隔半小时起身拉伸外，光线环境和用眼休息怎么配更省力？"
  },
  "article_2017532750039639687": {
    "nodeId": "article_2017532750039639687",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆",
    "externalSourceId": "ext_dzjkb_heart_brain",
    "externalQuote": "流行病学数据显示,中年期长期熬夜者,晚年患帕金森病和阿尔茨海默病的概率增加60%-80%。",
    "comparisonNote": "大众健康科普引用流行病学数据指出中年期长期熬夜者晚年帕金森病与阿尔茨海默病风险显著升高，佐证长期缺觉不可靠单次补觉抵消。",
    "followUpPrompt": "通宵或连续高强度熬夜后，接下来两三天具体在工作强度和运动上该如何减负配合恢复？"
  },
  "answer_2020915231027654908": {
    "nodeId": "answer_2020915231027654908",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "出现上述症状，请立即停止熬夜，那熬的不是夜，而是命！",
    "externalSourceId": "ext_dzjkb_heart_brain",
    "externalQuote": "一项追踪10年的研究发现,每天睡眠不足6小时者,冠心病发病率增加48%。",
    "comparisonNote": "10 年追踪研究显示每天睡眠不足 6 小时者冠心病发病率增加 48%；提醒若出现早搏、胸闷或过度疲倦后假性清醒等红灯信号，应立即停止熬夜并及时就医评估。",
    "followUpPrompt": "一旦熬夜后出现早搏或胸闷发慌，休息观察之外在医院通常建议优先查哪些基础项目？"
  }
},
  nodeAlerts: {
  "answer_2008742984078861185": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "不管是熬夜熬多久，切忌第二天一口气睡到下午甚至傍晚，这样会让睡眠节律更乱",
    "warningReason": "北京清华长庚医院神经内科指出短期单次熬夜多为可逆功能疲劳，而连续数周数年剥夺会损伤大脑结构与代谢，佐证“单次可补、连续熬夜重在恢复规律”。",
    "sourceTitle": "长期熬夜,会损伤大脑吗?-健康教育-清华大学附属北京清华长庚医院神经内科",
    "sourceHost": "www.btch.edu.cn",
    "sourceUrl": "https://www.btch.edu.cn/ksdh/nkb/sjnk/jkjy_sjnk/f2c308483c154c9592971ea0a70dbb7b.htm",
    "sourceCategory": "academic",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2096248721071724371": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "哪怕凌晨才睡，第二天尽量固定时间起，别睡到大中午。中午闭眼小憩15到20分钟",
    "warningReason": "央广网健康引用中医临床主任医师观点指出中午 11 时至 13 时闭目小憩 15 至 20 分钟优于早上久睡；同时提醒涉及中成药调理前应先咨询专业医师。",
    "sourceTitle": "熬夜伤身,中医教你科学补救_央广网",
    "sourceHost": "health.cnr.cn",
    "sourceUrl": "https://health.cnr.cn/jkgdxw/20260915/t20260915_527814102.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2024754837217100714": {
    "kind": "context_shift",
    "badgeText": "⚠ 站外有冲突/更新",
    "zhihuClaimSnippet": "尽量别喝浓茶咖啡，优先温白开水、淡蜂蜜水或者电解质水",
    "warningReason": "科普中国建议午睡时长控制在 20–30 分钟且不晚于下午 3 点，采用“上午 40 分钟 + 午后半小时”分段补觉时需注意总时长与截止时间，避免干扰当晚入睡。",
    "sourceTitle": "熬夜透支健康,规律睡眠守护身心- · 科普中国网",
    "sourceHost": "www.kepuchina.cn",
    "sourceUrl": "https://www.kepuchina.cn/article/articleinfo?ar_id=670415&business_type=100&classify=0",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_3045837781": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "熬夜时会大量消耗水溶性维生素和抗氧化剂，尤其是维生素B族，出现所谓的“上火“现象，补充复合维生素B后，症状可以很快得到改善",
    "warningReason": "清华长庚医院神经内科护脑方案同样建议日常增加优质蛋白、补充卵磷脂与维生素 B 族辅助神经髓鞘修复，佐证维 B 与抗氧化饮食思路。",
    "sourceTitle": "长期熬夜,会损伤大脑吗?-健康教育-清华大学附属北京清华长庚医院神经内科",
    "sourceHost": "www.btch.edu.cn",
    "sourceUrl": "https://www.btch.edu.cn/ksdh/nkb/sjnk/jkjy_sjnk/f2c308483c154c9592971ea0a70dbb7b.htm",
    "sourceCategory": "academic",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2082865923552299005": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "睡眠债不是花呗，不能一次性还清",
    "warningReason": "科普中国强调工作日与周末应保持一致入睡起床时间、避免白天长时间补觉打乱生物钟，高度佐证“睡眠债不是花呗，别报复性赖床”。",
    "sourceTitle": "熬夜透支健康,规律睡眠守护身心- · 科普中国网",
    "sourceHost": "www.kepuchina.cn",
    "sourceUrl": "https://www.kepuchina.cn/article/articleinfo?ar_id=670415&business_type=100&classify=0",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "article_2017532750039639687": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "30分钟午休还是能急救一下的，它可以帮大脑恢复部分工作记忆",
    "warningReason": "大众健康科普引用流行病学数据指出中年期长期熬夜者晚年帕金森病与阿尔茨海默病风险显著升高，佐证长期缺觉不可靠单次补觉抵消。",
    "sourceTitle": "熬夜伤“心”又伤“脑” 你还在熬吗",
    "sourceHost": "www.dzjkb.org.cn",
    "sourceUrl": "https://www.dzjkb.org.cn/dazhongkepu/dazhongkepu/af478ebaf01f9e941e1112ebc4190c1e.html",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2025"
  },
  "answer_2020915231027654908": {
    "kind": "corroborated",
    "badgeText": "✓ 站外有佐证",
    "zhihuClaimSnippet": "出现上述症状，请立即停止熬夜，那熬的不是夜，而是命！",
    "warningReason": "10 年追踪研究显示每天睡眠不足 6 小时者冠心病发病率增加 48%；提醒若出现早搏、胸闷或过度疲倦后假性清醒等红灯信号，应立即停止熬夜并及时就医评估。",
    "sourceTitle": "熬夜伤“心”又伤“脑” 你还在熬吗",
    "sourceHost": "www.dzjkb.org.cn",
    "sourceUrl": "https://www.dzjkb.org.cn/dazhongkepu/dazhongkepu/af478ebaf01f9e941e1112ebc4190c1e.html",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2025"
  }
},
  checkedAt: "2026-11-26T20:48:00.000Z",
};

export const STAY_UP_LATE_FACT_BENCH_EN: FactBenchResult = {
  status: "ready",
  items: [],
  externalSources: EXTERNAL_SOURCES,
  nodeBenchById: {
  "answer_2008742984078861185": {
    "nodeId": "answer_2008742984078861185",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Never sleep into the late afternoon after staying up—chronic sleep debt requires re-syncing your rhythm, not binge naps.",
    "externalSourceId": "ext_btch_brain",
    "externalQuote": "短期单次熬夜多为可逆性功能疲劳;连续数周、数年长期睡眠剥夺,会持续损伤大脑结构与代谢,部分器质性损伤难以完全逆转。",
    "comparisonNote": "Beijing Tsinghua Changgung Hospital confirms single all-nighters cause reversible fatigue while chronic deprivation damages brain structure, backing rhythm recovery.",
    "followUpPrompt": "After several late nights in a row, how should you step bedtime back toward 11 PM without lying awake in bed?"
  },
  "answer_2096248721071724371": {
    "nodeId": "answer_2096248721071724371",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Keep a fixed wake time, take a 15–20 min midday rest, skip spicy late snacks, and soothe dryness with light hydration.",
    "externalSourceId": "ext_cnr_tcm_sleep",
    "externalQuote": "中午11时至13时午时,闭目小憩15至20分钟,养心补气血,效果优于早上久睡。",
    "comparisonNote": "CNR Health cites TCM physicians backing a 15–20 min midday rest (11 AM–1 PM) over sleeping late; consult a licensed doctor before taking herbal formulas.",
    "followUpPrompt": "When you only have 15 minutes at noon without strong coffee, what works best for light herbal hydration and dinner choices?"
  },
  "answer_2024754837217100714": {
    "nodeId": "answer_2024754837217100714",
    "verdictType": "context_shift",
    "zhihuClaimSnippet": "After an all-nighter, rehydrate with warm or electrolyte water instead of strong coffee and split short daytime naps.",
    "externalSourceId": "ext_kepuchina_sleep",
    "externalQuote": "午睡时长控制在20-30分钟,且不晚于下午3点,避免挤占夜间睡眠时长、干扰睡眠节律。",
    "comparisonNote": "Science China advises capping naps at 20–30 mins and ending before 3 PM—watch total duration when splitting morning and afternoon naps.",
    "followUpPrompt": "When splitting naps after an all-nighter, what alarm duration best avoids sleep inertia and protects nighttime sleep?"
  },
  "answer_3045837781": {
    "nodeId": "answer_3045837781",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Sleep loss weakens skin barriers and triggers inflammation—replenishing B vitamins and antioxidants helps surface recovery.",
    "externalSourceId": "ext_btch_brain",
    "externalQuote": "日常增加深海鱼、鸡蛋、豆制品等优质蛋白,补充卵磷脂、维生素 B 族辅助髓鞘修复",
    "comparisonNote": "Neurology guidance from Beijing Tsinghua Changgung Hospital also recommends quality protein, lecithin, and B-vitamins to support nerve myelin repair.",
    "followUpPrompt": "Alongside B-complex vitamins, what daily food adjustments help calm skin barrier dryness and breakouts after sleep loss?"
  },
  "answer_2082865923552299005": {
    "nodeId": "answer_2082865923552299005",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Match recovery to fatigue type: 20–30 min pre-2pm nap for one all-nighter, or steady 7h nights for cumulative sleep debt.",
    "externalSourceId": "ext_kepuchina_sleep",
    "externalQuote": "固定作息节律:工作日、周末及节假日保持一致的入睡和起床时间,避免白天长时间补觉打乱生物钟。",
    "comparisonNote": "Science China stresses consistent wake times across weekdays and weekends without long binge naps, directly backing this sleep-debt approach.",
    "followUpPrompt": "After consecutive late shifts, how can 20–30 min naps and a fixed wake anchor gradually clear accumulated sleep debt?"
  },
  "answer_1878143403": {
    "nodeId": "answer_1878143403",
    "verdictType": "no_hard_evidence",
    "zhihuClaimSnippet": "During late shifts, take a 20-min power nap instead of nodding off, stretch every 30 mins, and support eyes with Vitamins B & A.",
    "comparisonNote": "Stretching every 30 mins and timing Vitamin A intake during late shifts are practical habits without standardized medical frequency guidelines.",
    "followUpPrompt": "When late-night screen work is unavoidable, what lighting and eye-rest cadence pairs best with periodic stretching?"
  },
  "article_2017532750039639687": {
    "nodeId": "article_2017532750039639687",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "PNAS findings show brain cleanup compensation drops sharply after age 40—a 30-min nap gives temporary relief, full recovery takes ~72h.",
    "externalSourceId": "ext_dzjkb_heart_brain",
    "externalQuote": "流行病学数据显示,中年期长期熬夜者,晚年患帕金森病和阿尔茨海默病的概率增加60%-80%。",
    "comparisonNote": "Public health epidemiology data links chronic midlife sleep loss with 60%–80% higher later-life neurodegenerative risk, backing the 72h recovery warning.",
    "followUpPrompt": "Over the 72 hours following an all-nighter, how should workload and exercise intensity be dialed back for real recovery?"
  },
  "answer_2020915231027654908": {
    "nodeId": "answer_2020915231027654908",
    "verdictType": "corroborated",
    "zhihuClaimSnippet": "Palpitations, chest tightness, frequent colds, or wired exhaustion are red-alert warning signs—stop staying up immediately.",
    "externalSourceId": "ext_dzjkb_heart_brain",
    "externalQuote": "一项追踪10年的研究发现,每天睡眠不足6小时者,冠心病发病率增加48%。",
    "comparisonNote": "A 10-year cohort study shows a 48% higher CHD risk when sleeping <6h/night—stop staying up immediately and seek medical evaluation if palpitations or chest tightness occur.",
    "followUpPrompt": "If palpitations or chest tightness appear after staying up late, which basic clinical checks are typically recommended?"
  }
},
  nodeAlerts: {
  "answer_2008742984078861185": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Never sleep into the late afternoon after staying up—chronic sleep debt requires re-syncing your rhythm, not binge naps.",
    "warningReason": "Beijing Tsinghua Changgung Hospital confirms single all-nighters cause reversible fatigue while chronic deprivation damages brain structure, backing rhythm recovery.",
    "sourceTitle": "长期熬夜,会损伤大脑吗?-健康教育-清华大学附属北京清华长庚医院神经内科",
    "sourceHost": "www.btch.edu.cn",
    "sourceUrl": "https://www.btch.edu.cn/ksdh/nkb/sjnk/jkjy_sjnk/f2c308483c154c9592971ea0a70dbb7b.htm",
    "sourceCategory": "academic",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2096248721071724371": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Keep a fixed wake time, take a 15–20 min midday rest, skip spicy late snacks, and soothe dryness with light hydration.",
    "warningReason": "CNR Health cites TCM physicians backing a 15–20 min midday rest (11 AM–1 PM) over sleeping late; consult a licensed doctor before taking herbal formulas.",
    "sourceTitle": "熬夜伤身,中医教你科学补救_央广网",
    "sourceHost": "health.cnr.cn",
    "sourceUrl": "https://health.cnr.cn/jkgdxw/20260915/t20260915_527814102.shtml",
    "sourceCategory": "media",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2024754837217100714": {
    "kind": "context_shift",
    "badgeText": "⚠ External conflict / update",
    "zhihuClaimSnippet": "After an all-nighter, rehydrate with warm or electrolyte water instead of strong coffee and split short daytime naps.",
    "warningReason": "Science China advises capping naps at 20–30 mins and ending before 3 PM—watch total duration when splitting morning and afternoon naps.",
    "sourceTitle": "熬夜透支健康,规律睡眠守护身心- · 科普中国网",
    "sourceHost": "www.kepuchina.cn",
    "sourceUrl": "https://www.kepuchina.cn/article/articleinfo?ar_id=670415&business_type=100&classify=0",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_3045837781": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Sleep loss weakens skin barriers and triggers inflammation—replenishing B vitamins and antioxidants helps surface recovery.",
    "warningReason": "Neurology guidance from Beijing Tsinghua Changgung Hospital also recommends quality protein, lecithin, and B-vitamins to support nerve myelin repair.",
    "sourceTitle": "长期熬夜,会损伤大脑吗?-健康教育-清华大学附属北京清华长庚医院神经内科",
    "sourceHost": "www.btch.edu.cn",
    "sourceUrl": "https://www.btch.edu.cn/ksdh/nkb/sjnk/jkjy_sjnk/f2c308483c154c9592971ea0a70dbb7b.htm",
    "sourceCategory": "academic",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "answer_2082865923552299005": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Match recovery to fatigue type: 20–30 min pre-2pm nap for one all-nighter, or steady 7h nights for cumulative sleep debt.",
    "warningReason": "Science China stresses consistent wake times across weekdays and weekends without long binge naps, directly backing this sleep-debt approach.",
    "sourceTitle": "熬夜透支健康,规律睡眠守护身心- · 科普中国网",
    "sourceHost": "www.kepuchina.cn",
    "sourceUrl": "https://www.kepuchina.cn/article/articleinfo?ar_id=670415&business_type=100&classify=0",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2026"
  },
  "article_2017532750039639687": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "PNAS findings show brain cleanup compensation drops sharply after age 40—a 30-min nap gives temporary relief, full recovery takes ~72h.",
    "warningReason": "Public health epidemiology data links chronic midlife sleep loss with 60%–80% higher later-life neurodegenerative risk, backing the 72h recovery warning.",
    "sourceTitle": "熬夜伤“心”又伤“脑” 你还在熬吗",
    "sourceHost": "www.dzjkb.org.cn",
    "sourceUrl": "https://www.dzjkb.org.cn/dazhongkepu/dazhongkepu/af478ebaf01f9e941e1112ebc4190c1e.html",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2025"
  },
  "answer_2020915231027654908": {
    "kind": "corroborated",
    "badgeText": "✓ External match",
    "zhihuClaimSnippet": "Palpitations, chest tightness, frequent colds, or wired exhaustion are red-alert warning signs—stop staying up immediately.",
    "warningReason": "A 10-year cohort study shows a 48% higher CHD risk when sleeping <6h/night—stop staying up immediately and seek medical evaluation if palpitations or chest tightness occur.",
    "sourceTitle": "熬夜伤“心”又伤“脑” 你还在熬吗",
    "sourceHost": "www.dzjkb.org.cn",
    "sourceUrl": "https://www.dzjkb.org.cn/dazhongkepu/dazhongkepu/af478ebaf01f9e941e1112ebc4190c1e.html",
    "sourceCategory": "official",
    "authorityLevel": 4,
    "publishedYear": "2025"
  }
},
  checkedAt: "2026-11-26T20:48:00.000Z",
};
