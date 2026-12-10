const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");

const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;

Module._resolveFilename = function (id, parent, ...args) {
  return resolve.call(this, id.startsWith("@/") ? path.join(root, id.slice(2)) : id, parent, ...args);
};

for (const ext of [".ts", ".tsx"]) {
  require.extensions[ext] = (mod, file) =>
    mod._compile(
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      }).outputText,
      file,
    );
}
require.extensions[".css"] = (mod) => {
  mod.exports = {};
};

const {
  TOUR_STORAGE_KEYS,
  HOME_FLOATING_STEPS,
  XRAY_OUTER_STEPS,
  XRAY_DRAWER_STEPS,
  PRE_MORTEM_ENTRY_GUIDE_COPY,
  PRE_MORTEM_JOURNEY_STEPS,
  PRE_MORTEM_SUMMARY_STEPS,
  hasSeenTour,
  markTourSeen,
} = require(path.join(root, "components/xray/tour-configs.ts"));

function countEnWords(text) {
  return text
    .replace(/[&★·→…—–“”"']/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const BANNED_ZH = [/知乎原文/, /查看全文/, /全文/, /原文/, /屏蔽广告/, /广告回答/, /广告/, /肯定适合/, /最强建议/, /你选错了/];
const BANNED_EN = [/\bfull text\b/i, /\bverbatim post\b/i, /\badvertisement\b/i, /\bads\b/i, /\bbest answer\b/i];

function checkStepCopy(groupName, step) {
  const titlePairs = [
    { label: `${groupName}.${step.id}.title`, zh: step.title.zh, en: step.title.en },
    ...(step.mobileTitle
      ? [{ label: `${groupName}.${step.id}.mobileTitle`, zh: step.mobileTitle.zh, en: step.mobileTitle.en }]
      : []),
  ];
  for (const item of titlePairs) {
    assert.ok(item.zh.length > 0 && item.zh.length <= 16, `${item.label}.zh 超出 16 字上限: "${item.zh}" (${item.zh.length})`);
    assert.ok(countEnWords(item.en) > 0 && countEnWords(item.en) <= 6, `${item.label}.en 超出 6 词上限: "${item.en}"`);
    for (const re of BANNED_ZH) assert.ok(!re.test(item.zh), `${item.label}.zh 命中禁词 ${re}: "${item.zh}"`);
    for (const re of BANNED_EN) assert.ok(!re.test(item.en), `${item.label}.en 命中禁词 ${re}: "${item.en}"`);
  }

  const bodyPairs = [
    { label: `${groupName}.${step.id}.body`, zh: step.body.zh, en: step.body.en },
    ...(step.mobileBody
      ? [{ label: `${groupName}.${step.id}.mobileBody`, zh: step.mobileBody.zh, en: step.mobileBody.en }]
      : []),
  ];
  for (const item of bodyPairs) {
    assert.ok(item.zh.length > 0 && item.zh.length <= 48, `${item.label}.zh 超出 48 字上限: "${item.zh}" (${item.zh.length})`);
    assert.ok(countEnWords(item.en) > 0 && countEnWords(item.en) <= 22, `${item.label}.en 超出 22 词上限: "${item.en}"`);
    for (const re of BANNED_ZH) assert.ok(!re.test(item.zh), `${item.label}.zh 命中禁词 ${re}: "${item.zh}"`);
    for (const re of BANNED_EN) assert.ok(!re.test(item.en), `${item.label}.en 命中禁词 ${re}: "${item.en}"`);
  }
}

// 1. 独立存储 Key 去重与数量校验
const keys = Object.values(TOUR_STORAGE_KEYS);
assert.equal(keys.length, 5, "应配置 5 个引导记忆 Key");
assert.equal(new Set(keys).size, 5, "5 个引导记忆 Key 必须互相独立无重复");

// 2. 存储三级降级与相互隔离测试
function createMemoryStorage(shouldThrow = false) {
  const map = new Map();
  return {
    getItem(k) {
      if (shouldThrow) throw new Error("restricted");
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (shouldThrow) throw new Error("restricted");
      map.set(k, String(v));
    },
  };
}

global.window = {
  localStorage: createMemoryStorage(false),
  sessionStorage: createMemoryStorage(false),
};

assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.homeFloat), false);
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.xrayDrawer), false);
markTourSeen(TOUR_STORAGE_KEYS.homeFloat);
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.homeFloat), true, "写入 homeFloat 后应读为已读");
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.xrayDrawer), false, "5 个引导 Key 应彼此完全隔离");

// 模拟隐私模式：localStorage 抛错，降级到 sessionStorage
global.window = {
  localStorage: createMemoryStorage(true),
  sessionStorage: createMemoryStorage(false),
};
markTourSeen(TOUR_STORAGE_KEYS.journey);
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.journey), true, "localStorage 不可用时应降级到 sessionStorage");
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.summary), false, "未写过的 summary 不应误判已读");

// 模拟存储彻底禁用：仍通过模块内存兜底不抛异常
global.window = {
  localStorage: createMemoryStorage(true),
  sessionStorage: createMemoryStorage(true),
};
markTourSeen(TOUR_STORAGE_KEYS.summary);
assert.equal(hasSeenTour(TOUR_STORAGE_KEYS.summary), true, "storage 全抛错时内存兜底仍应生效");

// 3. 步数、动态选择器、字数上限与红线禁词检查
assert.equal(HOME_FLOATING_STEPS.length, 2);
assert.equal(XRAY_OUTER_STEPS.length, 6);
assert.deepEqual(
  XRAY_OUTER_STEPS.map((s) => s.id),
  ["conditions", "filters", "supplement", "board", "card", "distribution"],
  "建议筛选外层引导须包含来源过滤与问题内个人信息补充，并将分布与★最贴近放在最后一步",
);
assert.equal(XRAY_DRAWER_STEPS.length, 3);
assert.equal(PRE_MORTEM_JOURNEY_STEPS.length, 4);
assert.deepEqual(
  PRE_MORTEM_JOURNEY_STEPS.map((s) => s.id),
  ["risk", "evidence", "choices", "supplement"],
  "推演时间线引导须去掉余地筹码步、拆出风险与过来人实证两步，并补充顶栏个人信息补充步骤",
);
assert.equal(PRE_MORTEM_SUMMARY_STEPS.length, 3);

for (const s of HOME_FLOATING_STEPS) checkStepCopy("homeFloat", s);
for (const s of XRAY_OUTER_STEPS) checkStepCopy("xrayOuter", s);
for (const s of XRAY_DRAWER_STEPS) checkStepCopy("xrayDrawer", s);
for (const s of PRE_MORTEM_JOURNEY_STEPS) checkStepCopy("journey", s);
for (const s of PRE_MORTEM_SUMMARY_STEPS) checkStepCopy("summary", s);

for (const re of BANNED_ZH) {
  assert.ok(!re.test(PRE_MORTEM_ENTRY_GUIDE_COPY.subline.zh), `入口副文案命中禁词 ${re}`);
  assert.ok(!re.test(PRE_MORTEM_ENTRY_GUIDE_COPY.rotatingPrompt.zh), `入口轮换提示命中禁词 ${re}`);
}

// 4. 跨视口选择器校验（手机端隐藏桌面过滤步骤，避免空框）
const desktopFilters = XRAY_OUTER_STEPS.find((s) => s.id === "filters").resolveSelectors({
  isMobile: false,
  viewMode: "chart",
});
const mobileFilters = XRAY_OUTER_STEPS.find((s) => s.id === "filters").resolveSelectors({
  isMobile: true,
  viewMode: "chart",
});
assert.deepEqual(desktopFilters, ['[data-tour="filters"]']);
assert.deepEqual(mobileFilters, []);

const tableBoard = XRAY_OUTER_STEPS.find((s) => s.id === "board").resolveSelectors({
  isMobile: false,
  viewMode: "table",
});
assert.deepEqual(tableBoard, ['[data-tour="table"]']);

// 5. DOM 锚点与业务边界静态一致性检查
function readRel(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

const homeHero = readRel("components/xray/HomeHeroSearch.tsx");
const homeDemo = readRel("components/xray/HomeXRayDemo.tsx");
const homePage = readRel("app/page.tsx");
assert.ok(homeHero.includes('data-home-tour="search"'), "HomeHeroSearch 须挂载 search 锚点");
assert.ok(homeDemo.includes('data-home-tour="demo"'), "HomeXRayDemo 须挂载 demo 锚点");
assert.ok(homePage.includes("<HomeFloatingGuide"), "首页须接入非遮罩轻量浮标");

const boardTsx = readRel("components/xray/ForceFieldBoard.tsx");
assert.ok(boardTsx.includes('data-tour="filters"'), "ForceFieldBoard 须挂载 filters 锚点");
assert.ok(boardTsx.includes('data-tour="supplement"'), "ForceFieldBoard 须挂载问题内个人信息补充 supplement 锚点");
assert.ok(boardTsx.includes('data-tour="distribution"'), "ForceFieldBoard 须挂载 distribution 锚点");

const drawerTsx = readRel("components/xray/NodeDetailDrawer.tsx");
assert.ok(drawerTsx.includes('data-xray-detail-drawer="true"'), "NodeDetailDrawer 须标注内部 dialog 白名单属性");
assert.ok(drawerTsx.includes('data-drawer-tour="summary"'), "NodeDetailDrawer 须挂载 summary 锚点");
assert.ok(drawerTsx.includes('data-drawer-tour="fact-bench"'), "NodeDetailDrawer 须挂载 fact-bench 锚点");
assert.ok(drawerTsx.includes('data-drawer-tour="comments"'), "NodeDetailDrawer 须挂载 comments 锚点");
assert.ok(drawerTsx.includes("怎么读") && drawerTsx.includes("How to read"), "NodeDetailDrawer 须保留「怎么读」重看入口");
assert.ok(drawerTsx.includes('placement="left"'), "NodeDetailDrawer 内部提示框须默认放在高亮区左侧");

const startTsx = readRel("components/pre-mortem/RoadCheckupStart.tsx");
assert.ok(startTsx.includes("PRE_MORTEM_ENTRY_GUIDE_COPY"), "RoadCheckupStart 须显示入口静默副文案与引导 placeholder");
assert.ok(startTsx.includes("ordered.find"), "RoadCheckupStart 空白提交仍需落回真实旗舰示例，不改变业务行为");
assert.ok(
  startTsx.includes("（已保存补充）") && startTsx.includes("(Supplement saved)") && !startTsx.includes("已保存在本地的问题记忆"),
  "RoadCheckupStart 须移除下方补充面板并在示例标题后加灰色小字（已保存补充）",
);

const checkupTsx = readRel("components/pre-mortem/DecisionCheckup.tsx");
assert.ok(!checkupTsx.includes("SpotlightTour"), "盘点四问阶段不得接入聚光导览");
assert.ok(checkupTsx.includes("renderImportedMemoryBar"), "盘点四问顶部记忆条须使用极简共享渲染");
assert.ok(checkupTsx.includes("PersonalSupplementDrawer"), "盘点四问内部须提供个人信息与链接补充入口");

const topbarTsx = readRel("components/pre-mortem/RehearsalTopbar.tsx");
assert.ok(topbarTsx.includes("data-journey-tour"), "RehearsalTopbar 须支持透传 data-journey-tour 锚点");

const journeyTsx = readRel("components/pre-mortem/DecisionJourney.tsx");
assert.ok(!journeyTsx.includes('data-journey-tour="chips"'), "DecisionJourney 不再高亮余地筹码步骤");
assert.ok(journeyTsx.includes('data-journey-tour="risk"'), "DecisionJourney 须挂载风险说明锚点");
assert.ok(journeyTsx.includes('data-journey-tour="evidence"'), "DecisionJourney 须挂载别人怎么说实证锚点");
assert.ok(
  journeyTsx.includes('data-journey-tour={station.allowCustomInput !== false ? "choices" : undefined}'),
  "DecisionJourney 只读站须省略自定义输入引导锚点",
);
assert.ok(journeyTsx.includes('supplementTourId={state.phase !== "closing" && state.phase !== "handoff" ? "supplement" : undefined}'), "DecisionJourney 须为顶栏补充入口挂载 supplement 引导锚点");

const summaryTsx = readRel("components/pre-mortem/JourneySummary.tsx");
const flowTsx = readRel("components/pre-mortem/TimelineFlowchart.tsx");
assert.ok(summaryTsx.includes('data-summary-tour="cockpit"'), "JourneySummary 须挂载驾驶舱锚点");
assert.ok(flowTsx.includes('data-summary-tour="flowchart"'), "TimelineFlowchart 须挂载分支图谱锚点");
assert.ok(summaryTsx.includes('data-summary-tour="breakdown"'), "JourneySummary 须挂载逐站拆解锚点");

const favoritesTsx = readRel("components/ZhihuFavorites.tsx");
assert.ok(!favoritesTsx.includes("SpotlightTour") && !favoritesTsx.includes("XRayTour"), "我的知乎收藏夹本期明确不加入新手指引");

console.log("PASS onboarding tours and guardrails checks");
