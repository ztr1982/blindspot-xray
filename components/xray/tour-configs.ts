export const TOUR_STORAGE_KEYS = {
  homeFloat: "xray_home_float_guide_seen_v1",
  xrayOuter: "xray_tour_seen_v1",
  xrayDrawer: "xray_drawer_tour_seen_v1",
  journey: "xray_journey_tour_seen_v1",
  summary: "xray_summary_tour_seen_v1",
} as const;

/** 三级降级内存标记：localStorage -> sessionStorage -> 模块内存 Set */
const memorySeenKeys = new Set<string>();

export function hasSeenTour(storageKey: string): boolean {
  if (memorySeenKeys.has(storageKey)) return true;
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(storageKey) === "1") {
      memorySeenKeys.add(storageKey);
      return true;
    }
  } catch {
    // 隐私模式或存储受限，继续降级读取
  }
  try {
    if (window.sessionStorage.getItem(storageKey) === "1") {
      memorySeenKeys.add(storageKey);
      return true;
    }
  } catch {
    // 忽略读取异常
  }
  return false;
}

export function markTourSeen(storageKey: string): void {
  memorySeenKeys.add(storageKey);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, "1");
    return;
  } catch {
    // 降级到会话存储
  }
  try {
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    // 仅保留内存标记兜底
  }
}

export interface LocalizedText {
  readonly zh: string;
  readonly en: string;
}

export interface TourTargetContext {
  isMobile: boolean;
  viewMode: string;
}

export interface SpotlightStepConfig {
  readonly id: string;
  readonly resolveSelectors: (ctx: TourTargetContext) => readonly string[];
  readonly title: LocalizedText;
  readonly body: LocalizedText;
  readonly mobileTitle?: LocalizedText;
  readonly mobileBody?: LocalizedText;
  readonly pad?: number;
}

export interface FloatingGuideStepConfig {
  readonly id: string;
  readonly resolveSelectors: (ctx: TourTargetContext) => readonly string[];
  readonly title: LocalizedText;
  readonly body: LocalizedText;
}

export const HOME_FLOATING_STEPS: readonly FloatingGuideStepConfig[] = [
  {
    id: "search",
    resolveSelectors: () => ['[data-home-tour="search"]'],
    title: {
      zh: "先写下你的纠结问题",
      en: "Start with your dilemma",
    },
    body: {
      zh: "输入任意抉择按回车，或直接空白回车体验热门示例。",
      en: "Enter any tough choice, or press Enter directly to preview.",
    },
  },
  {
    id: "demo",
    resolveSelectors: ({ isMobile }) =>
      isMobile ? ['[data-home-tour="demo-first"]', '[data-home-tour="demo"]'] : ['[data-home-tour="demo"]'],
    title: {
      zh: "也可以直接点旗舰示例",
      en: "Or try a flagship demo",
    },
    body: {
      zh: "悬停卡片可先看划重点，点击秒进完整示例沙盘。",
      en: "Hover to preview key conditions, or click to launch instantly.",
    },
  },
];

export const XRAY_OUTER_STEPS: readonly SpotlightStepConfig[] = [
  {
    id: "conditions",
    resolveSelectors: ({ isMobile }) =>
      isMobile ? ['[data-tour="conditions-mobile"]'] : ['[data-tour="conditions"]'],
    title: {
      zh: "先对齐你的真实情况",
      en: "Match your real situation",
    },
    body: {
      zh: "随时改选条件。拿不准时点「不清楚」，可以描述你的情况，也可以跳过这项。",
      en: 'Adjust conditions anytime. Tap "Not sure" to describe your situation or skip that condition.',
    },
    mobileTitle: {
      zh: "先对齐条件与过滤设置",
      en: "Tune conditions & filters",
    },
    mobileBody: {
      zh: "点此改条件或开关过滤；拿不准时点「不清楚」，可问看山 AI 或跳过。",
      en: 'Adjust conditions or toggle filters; tap "Not sure" to ask Kanshan AI or skip.',
    },
  },
  {
    id: "filters",
    resolveSelectors: ({ isMobile }) =>
      isMobile ? [] : ['[data-tour="filters"]'],
    title: {
      zh: "点击方块可开关推广与旧答过滤",
      en: "Click checkboxes to toggle filters",
    },
    body: {
      zh: "默认先滤掉推广和旧答；点击可随时开启/关闭，取消过滤可看被隐藏的回答。",
      en: "Promos and older takes start hidden; click anytime to turn filters on or off.",
    },
  },
  {
    id: "supplement",
    resolveSelectors: () => ['[data-tour="supplement"]'],
    title: {
      zh: "可补充个人情况与参考链接",
      en: "Add personal info & links",
    },
    body: {
      zh: "展开可写约束或贴公开网页/公众号链接供 AI 参考，点左侧栏「i」可跨模块管理。",
      en: 'Expand to add constraints or public article links for AI; tap sidebar "i" to manage.',
    },
  },
  {
    id: "board",
    resolveSelectors: ({ isMobile, viewMode }) =>
      isMobile
        ? ['[data-tour="results-head-mobile"]']
        : viewMode === "table"
          ? ['[data-tour="table"]']
          : ['[data-tour="board"]'],
    title: {
      zh: "哪些能用、哪些冲突一目了然",
      en: "Fits vs. conflicts at a glance",
    },
    body: {
      zh: "契合的回答会亮出，不符的自动压暗并标原因，支持切表格对照。",
      en: "Matching takes stay bright; conflicts dim with reasons. Switch chart/table.",
    },
  },
  {
    id: "card",
    resolveSelectors: ({ isMobile, viewMode }) =>
      !isMobile && viewMode === "table" ? ["[data-tour-row]"] : ["[data-tour-card]"],
    title: {
      zh: "点开卡片核对知乎摘要",
      en: "Open a card to inspect",
    },
    body: {
      zh: "点任意一条查看知乎摘要、逐条对照前提及外部核验依据。",
      en: "Inspect the Zhihu summary, matching prerequisites, and external checks.",
    },
  },
  {
    id: "distribution",
    resolveSelectors: () => ['[data-tour="distribution"]'],
    title: {
      zh: "再看各方分布与★最贴近",
      en: "Check stance split & ★ Closest",
    },
    body: {
      zh: "色条汇总各立场可用来源，★标出最贴近条件且有站外佐证的参考。",
      en: "Bars count usable views per stance; ★ highlights the closest match.",
    },
  },
];

export const XRAY_DRAWER_STEPS: readonly SpotlightStepConfig[] = [
  {
    id: "summary",
    resolveSelectors: () => ['[data-drawer-tour="summary"]'],
    title: {
      zh: "绿标核心、红标冲突前提",
      en: "Green core · Red mismatch",
    },
    body: {
      zh: "绿标是你适合关注的核心，红标代表条件不符，点按或悬停可看原因。",
      en: "Green marks core takeaways; red flags mismatches—tap or hover for why.",
    },
  },
  {
    id: "fact-bench",
    resolveSelectors: () => ['[data-drawer-tour="fact-bench"]'],
    title: {
      zh: "顺手看一眼站外佐证",
      en: "Check external cross-links",
    },
    body: {
      zh: "若有可用站外资料，这里会对比是否支持该摘要或提醒近况变化。",
      en: "When external sources exist, see whether they back up or update it.",
    },
  },
  {
    id: "comments",
    resolveSelectors: () => ['[data-drawer-tour="comments"]'],
    title: {
      zh: "评论区常有过来人补刀",
      en: "Check nuances in comments",
    },
    body: {
      zh: "看看高赞答底下的反例或补充提醒，帮你避开正文没写的坑。",
      en: "Browse selected comments for edge cases or counterpoints missed above.",
    },
  },
];

export const PRE_MORTEM_ENTRY_GUIDE_COPY = {
  subline: {
    zh: "输入决定或点选示例 → 先盘点现状 → 再沿时间线试走风险",
    en: "Enter a choice or pick a demo → Quick checkup → Walk the timeline",
  },
  rotatingPrompt: {
    zh: "例如：输入一个你纠结的决定",
    en: "e.g. Type a tough decision on your mind",
  },
} as const;

export const PRE_MORTEM_JOURNEY_STEPS: readonly SpotlightStepConfig[] = [
  {
    id: "risk",
    resolveSelectors: () => ['[data-journey-tour="risk"]'],
    title: {
      zh: "看清这一步最容易踩的坑",
      en: "Spot the key pitfall here",
    },
    body: {
      zh: "上方先还原真实处境与核心隐患，轻点舞台空白处可跳过慢速显影。",
      en: "See the real scenario and core pitfall. Tap blank space to skip typing.",
    },
  },
  {
    id: "evidence",
    resolveSelectors: () => ['[data-journey-tour="evidence"]'],
    title: {
      zh: "听听走过这条路的人怎么说",
      en: "See what others experienced",
    },
    body: {
      zh: "这里汇集知乎真实过来人的经验与教训，可点卡片右下链接核对来源。",
      en: "Read lived accounts from Zhihu users, with source links to verify details.",
    },
  },
  {
    id: "choices",
    resolveSelectors: () => ['[data-journey-tour="choices"]'],
    title: {
      zh: "除了点预设，也能自己写打算",
      en: "Pick or write your own plan",
    },
    body: {
      zh: "既可选预设应对，也能点底部「写下你的应对打算」让看山 AI 推演。",
      en: "Choose a preset path, or write your own move for Kanshan AI to test.",
    },
  },
  {
    id: "supplement",
    resolveSelectors: () => ['[data-journey-tour="supplement"]'],
    title: {
      zh: "随时补充个人情况与链接",
      en: "Add personal info or links",
    },
    body: {
      zh: "点顶栏此处可填个人约束与公众号等公开链接，点左侧栏「i」可进入全局面板跨筛选复用。",
      en: 'Tap here to add personal context or public links; tap sidebar "i" to reuse across tools.',
    },
  },
];

export const PRE_MORTEM_SUMMARY_STEPS: readonly SpotlightStepConfig[] = [
  {
    id: "cockpit",
    resolveSelectors: () => ['[data-summary-tour="cockpit"]'],
    title: {
      zh: "可换另一条路对比或出报告",
      en: "Compare routes or export report",
    },
    body: {
      zh: "右侧可生成完整报告、一键换走另一大方向，或带条件回建议筛选。",
      en: "Generate your report, switch to another main path, or verify in Filter.",
    },
  },
  {
    id: "flowchart",
    resolveSelectors: () => ['[data-summary-tour="flowchart"]'],
    title: {
      zh: "点开时间线图谱可回溯重选",
      en: "Open tree to rewind any stop",
    },
    body: {
      zh: "此处默认折叠，展开后点任意节点都能直接回到那一步改选应对策略。",
      en: "Collapsed by default—expand and click any node to replay from that fork.",
    },
  },
  {
    id: "breakdown",
    resolveSelectors: () => ['[data-summary-tour="breakdown"]'],
    title: {
      zh: "逐站核对盲区与知乎出处",
      en: "Inspect blind spots & sources",
    },
    body: {
      zh: "往下可查看哪些风险已应对、哪几处仍留盲区，并附知乎摘要出处。",
      en: "Review addressed risks, open blind spots, and Zhihu summary citations below.",
    },
  },
];
