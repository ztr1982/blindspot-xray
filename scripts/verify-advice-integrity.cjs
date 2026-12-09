const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), ts = require("typescript"), Module = require("node:module");
const resolve = Module._resolveFilename, load = Module._load;
const router = { push() {}, replace() {} };
Module._resolveFilename = function(id, parent, ...args) { return resolve.call(this, id.startsWith("@/") ? path.join(__dirname, "..", id.slice(2)) : id, parent, ...args); };
Module._load = function(id, parent, ...args) {
  if (id === "next/navigation") return { useRouter: () => router };
  if (id === "@/components/i18n") return { useLocale: () => ({ locale: "zh" }) };
  return load.call(this, id, parent, ...args);
};
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
}}).outputText, file);
require.extensions[".css"] = mod => { mod.exports = {}; };
const engine = require("../components/xray/xray-engine.ts");
const identity = require("../components/xray/xray-data-identity.ts");
const archive = require("../components/xray/xray-archive-store.ts");
const bridge = require("../components/pre-mortem/rehearsal-bridge.ts");
const data = require("../components/xray/xray-flagship-mock.ts").getXRaySandboxById("kaoyan_2026");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }
(async () => {
  check("skipped prerequisites remain pending and are never counted as met", () => {
    const selections = engine.buildDefaultSelections(data.sliders); selections[data.sliders[0].id] = 0;
    const e = engine.evaluateForceField(data.sliders, data.nodes, selections, data.stances);
    assert.equal(e.fitCount, 0); assert.equal(e.pendingCount, 7); assert.equal(e.conflictCount, 2);
    for (const item of e.evaluatedNodes) {
      assert.ok(item.passedRequirements.every(r => !r.unknown && r.passed));
      assert.ok(item.failedRequirements.every(r => !r.unknown));
    }
    assert.match(engine.buildConditionVerdictSummary(data.sliders, selections, e).headline, /待核对/);
    assert.match(archive.buildArchiveVerdict(e).verdictLabel, /待核对/);
  });
  check("confirmed matches still filter instantly", () => {
    const s = Object.fromEntries(data.sliders.map(slider => [slider.id, slider.kind === "choice" ? [0] : 2]));
    const e = engine.evaluateForceField(data.sliders, data.nodes, s, data.stances);
    assert.equal(e.pendingCount, 0); assert.equal(e.fitCount + e.conflictCount, data.nodes.length);
  });
  check("new definitions cannot reinterpret saved numeric indices", () => {
    const old = [{ id: "axis_0", kind: "range", label: "预算", shortLabel: "预算", levels: ["无", "低", "中", "高"], defaultLevel: 1 }];
    const next = [{ ...old[0], label: "时间", levels: ["无", "一小时", "半天", "全天"] }];
    const saved = { isLiveSearch: true, selections: { axis_0: 3 }, selectionSchema: identity.conditionSchemaKey(old) };
    assert.deepEqual(archive.restoreArchiveSelections(old, saved), { axis_0: 3 });
    assert.deepEqual(archive.restoreArchiveSelections(next, saved), { axis_0: null });
    assert.deepEqual(archive.restoreArchiveSelections(old, { ...saved, selectionSchema: undefined }), { axis_0: null });
    assert.deepEqual(archive.restoreArchiveSelections(next, { ...saved, selectionSchema: undefined, cachedData: { sliders: old } }), { axis_0: null });
  });
  check("fact checks are invalidated by changed evidence even for the same query id", () => {
    const changed = structuredClone(data); changed.nodes[0].summary += "补充材料";
    assert.notEqual(identity.factBenchDataKey(data), identity.factBenchDataKey(changed));
    changed.nodes[0].summary = data.nodes[0].summary; changed.nodes[0].shortClaim += "变化";
    assert.notEqual(identity.factBenchDataKey(data), identity.factBenchDataKey(changed));
  });
  check("source counts deduplicate scenario views and URL tracking parameters", () => {
    assert.equal(identity.independentSourceCount(data.nodes), 8); assert.equal(data.nodes.length, 9);
    const n = data.nodes[0], duplicate = { ...n, id: n.id + "_other", url: n.url + "&other=1" };
    assert.equal(identity.independentSourceCount([n, duplicate]), 1);
    const sliders = data.sliders;
    const selections = Object.fromEntries(sliders.map(slider => [slider.id, slider.kind === "choice" ? [0, 1, 2, 3] : 2]));
    const e = engine.evaluateForceField(sliders, [n, duplicate], selections, data.stances);
    for (const stance of e.stanceSummary) assert.ok(stance.totalCount <= 1);
  });
  check("missing extracted prerequisites are reported without claiming absent discussion", () => {
    const nodes = [{ ...data.nodes[0], requirements: [] }, { ...data.nodes[1], requirements: [] }];
    const c = identity.conditionCoverage(nodes, "axis_0");
    assert.equal(c.totalCount, 1); assert.equal(c.missingCount, 1);
  });
  check("rehearsal polarity never invents personal filter conditions", () => {
    const ctx = { q1Polarity: "low", q2Polarity: "high", chosenBranch: "a" };
    assert.deepEqual(bridge.mapRehearsalContextToSandboxSelections(ctx, data.id, data.sliders).selections, engine.buildDefaultSelections(data.sliders));
    ctx.filterMemory = { sandboxId: data.id, items: [{ label: data.sliders[0].shortLabel, valueLabel: data.sliders[0].levels[2] }] };
    const mapped = bridge.mapRehearsalContextToSandboxSelections(ctx, data.id, data.sliders);
    assert.equal(mapped.selections.axis_0, 2); assert.equal(mapped.selections.axis_1, null);
    ctx.filterMemory.sandboxId = "another-topic";
    assert.equal(bridge.mapRehearsalContextToSandboxSelections(ctx, data.id, data.sliders).mappedSummaries.length, 0);
  });
  check("damaged rehearsal snapshots are removed without losing the history card", () => {
    const coverage = { counted: 0, defused: 0, readingCount: 0, open: [], all: [], unevaluated: [], risks: [] };
    const base = { id: "pm:1", dataId: "test", entryType: "pre-mortem", title: "test", href: "/pre-mortem", isLiveSearch: false, selections: {}, conditionSummary: "", fitCount: 0, conflictCount: 0, updatedAt: 1,
      preMortemSnapshot: { version: 1, decision: "test", completedRuns: [], completion: { schemaVersion: 2, firstPart: { selections: [] }, visits: [], selections: [], coverage } } };
    const previous = global.window;
    try {
      let stored = base;
      global.window = { localStorage: { getItem: () => JSON.stringify([stored]) } };
      assert.ok(archive.readXRayArchives()[0].preMortemSnapshot);
      stored = structuredClone(base); delete stored.preMortemSnapshot.completion.coverage;
      assert.equal(archive.readXRayArchives()[0].preMortemSnapshot, undefined);
      stored = structuredClone(base); stored.preMortemSnapshot.completion.visits = [null];
      assert.equal(archive.readXRayArchives()[0].preMortemSnapshot, undefined);
    } finally { global.window = previous; }
  });
  // Exercise the real normalizer in-memory without changing route exports.
  const file = path.join(__dirname, "../app/api/xray/estimate-condition/route.ts");
  const mod = new Module(file, module); mod.filename = file; mod.paths = Module._nodeModulePaths(path.dirname(file));
  mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8") + "\nexport const validateForAudit = validateEstimatePayload;", { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }}).outputText, file);
  check("round 1 incomplete placement stays uncertain while round 2 enforces safe placement", () => {
    const levels = ["高中", "本科", "硕士", "博士"];
    assert.equal(mod.exports.validateForAudit({ uncertain: true }, "choice", levels, "还是不清楚", "zh", false).uncertain, true);
    assert.equal(mod.exports.validateForAudit({ uncertain: false }, "choice", levels, "还是不清楚", "zh", false).uncertain, true);
    const round2Forced = mod.exports.validateForAudit({ uncertain: true }, "range", levels, "还拿不准", "zh", true, "学历门槛", false);
    assert.equal(round2Forced.uncertain, false);
    assert.equal(round2Forced.customLevel.neighborLevels.length, 2);
    assert.equal(mod.exports.validateForAudit({ uncertain: false, matchedLevels: [2] }, "choice", levels, "我是硕士", "zh", true).customLevel.matchedLevels[0], 2);
  });
  // Request payload regression: run the actual component effect with inert hooks
  // and a local stream. No service, browser or paid API is involved.
  const React = require("react"); const originalHooks = {};
  const effects = [], cleanups = [], requests = [];
  for (const key of ["useState", "useRef", "useEffect", "useCallback", "useTransition"]) originalHooks[key] = React[key];
  const savedWindow = global.window, savedFetch = global.fetch;
  try {
    React.useState = initial => [typeof initial === "function" ? initial() : initial, () => {}];
    React.useRef = value => ({ current: value });
    React.useEffect = fn => { effects.push(fn); };
    React.useCallback = fn => fn;
    React.useTransition = () => [false, fn => fn()];
    global.window = { location: { search: "" }, setTimeout, clearTimeout, setInterval, clearInterval, localStorage: { getItem: () => null } };
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return new Response('event: error\ndata: {"type":"error","error":"INSUFFICIENT_SOURCES","message":"材料不足","status":422}\n\n', { headers: { "Content-Type": "text/event-stream" } });
    };
    require("../components/xray/LiveXRaySandbox.tsx").LiveXRaySandbox({ query: "测试新问题", fresh: true });
    for (const fn of effects) { const cleanup = fn(); if (typeof cleanup === "function") cleanups.push(cleanup); }
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(requests.length, 1); assert.equal(requests[0].fresh, true);
    let stateIndex = 0, navigated = "";
    React.useState = initial => {
      const i = stateIndex++;
      const value = i === 2 ? { kind: "suggestion", query: "原问题", reason: "比较做法", question: "改写后如何选择" } : i === 3 ? true : typeof initial === "function" ? initial() : initial;
      return [value, () => {}];
    };
    global.window.location.search = "?from=rehearsal&ctx=real-ctx&fresh=1";
    router.push = href => { navigated = href; };
    const tree = require("../components/xray/LiveXRaySandbox.tsx").LiveXRaySandbox({ query: "原问题", fresh: true });
    const dialog = tree.props.children.find(child => child && child.props?.onConfirm);
    dialog.props.onConfirm();
    const params = new URL(navigated, "http://localhost").searchParams;
    assert.equal(params.get("ctx"), "real-ctx"); assert.equal(params.get("from"), "rehearsal");
    assert.equal(params.get("q"), "改写后如何选择"); assert.equal(params.get("fresh"), "1");
    checks.push("confirmed rewrites preserve rehearsal context and refresh intent");

    checks.push("fresh=1 reaches the actual analysis request");
  } finally {
    for (const cleanup of cleanups) cleanup();
    Object.assign(React, originalHooks); global.window = savedWindow; global.fetch = savedFetch;
  }
  const { renderToStaticMarkup } = require("react-dom/server");
  check("the home search submits to the results page before client handlers load", () => {
    const { HomeHeroSearch } = require("../components/xray/HomeHeroSearch.tsx");
    const html = renderToStaticMarkup(React.createElement(HomeHeroSearch));
    const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0] ?? "";
    assert.match(form, /<form\b[^>]*\baction="\/xray\/search"/);
    assert.match(form, /<form\b[^>]*\bmethod="get"/);
    assert.match(form, /<input\b[^>]*\bname="q"/);
  });
  check("insufficient material remains readable and the original question is editable", () => {
    const html = renderToStaticMarkup(React.createElement(require("../components/xray/XRayLiveLoading.tsx").XRayLiveLoading, {
      query: "检索得到的题目标题", originalQuery: "原问题", phase: "verifying", elapsed: 5, isEn: false, error: "材料不足",
      sources: [{ id: "real-source", title: "真实摘要标题", summary: "真实摘要内容", url: "https://www.zhihu.com/question/1/answer/2", authorName: null, voteupCount: null }],
    }));
    assert.ok(html.includes("真实摘要内容")); assert.ok(html.includes("暂不生成筛选结论"));
    assert.ok(html.includes("value=\"原问题\"")); assert.ok(html.includes("补充后再检索"));
  });
  check("drawer labels unknown prerequisites honestly and does not mark them as mismatches", () => {
    const e = engine.evaluateForceField(data.sliders, data.nodes, engine.buildDefaultSelections(data.sliders), data.stances);
    const drawer = require("../components/xray/NodeDetailDrawer.tsx");
    const html = renderToStaticMarkup(React.createElement(drawer.NodeDetailDrawer, { evaluatedNode: e.evaluatedNodes[0], stances: data.stances, onClose() {} }));
    assert.ok(html.includes("条件仍待核对")); assert.ok(!html.includes("✓ 符合你的情况"));
    assert.equal(drawer.buildHighlightedSummarySegments(data.nodes[0].summary, e.evaluatedNodes[0].requirements).hasConflict, false);
  });

  const signals = require("../components/xray/xray-source-signals.ts");
  const sourcesMod = require("../lib/xray-sources.ts");
  check("source filters hide promo & older answers while replenishing clean older views when thin", () => {
    const nowSec = Math.floor(Date.UTC(2026, 11, 6) / 1000);
    const monthAgo = (m) => nowSec - m * 31 * 86400;
    const pool = [
      { id: "fresh_1", sourceTitle: "实测经验", summary: "我带团队用了半年，工作流提效很明显。", editTime: monthAgo(1), voteupCount: 120, effortScore: 50 },
      { id: "fresh_2", sourceTitle: "客观对比", summary: "Cursor 和本地工具互补，看团队预算决定。", editTime: monthAgo(2), voteupCount: 90, effortScore: 40 },
      { id: "promo_1", sourceTitle: "限时资料", summary: "强烈推荐这套方法，私信领免费资料包和课程优惠。", editTime: monthAgo(1), voteupCount: 500, effortScore: 30 },
      { id: "promo_negated", sourceTitle: "避坑指南", summary: "千万别私信领免费资料或轻信包过训练营，看真实口碑。", editTime: monthAgo(1), voteupCount: 200, effortScore: 60 },
      { id: "old_best", sourceTitle: "去年长文", summary: "老老实实打基础，别盲目追求新工具。", editTime: monthAgo(8), voteupCount: 800, effortScore: 70 },
      { id: "old_good", sourceTitle: "一年前心得", summary: "重点在代码审查规范而不是换工具。", editTime: monthAgo(10), voteupCount: 300, effortScore: 55 },
      { id: "very_old", sourceTitle: "早期总结", summary: "两年前的工作流已经跟不上了，注意辨别。", editTime: monthAgo(22), voteupCount: 150, effortScore: 45 },
    ];
    const filtered = signals.filterAndReplenishNodes(pool, {
      hidePromo: true,
      hideOlder: true,
      isFastMoving: true,
      referenceNowSec: nowSec,
      minVisibleCount: 5,
    });
    const visibleIds = filtered.visibleNodes.map((n) => n.id);
    assert.ok(!visibleIds.includes("promo_1"), "explicit promo answer must remain hidden");
    assert.ok(visibleIds.includes("promo_negated"), "negated warning about promos must not be misclassified as ad");
    assert.equal(visibleIds.length, 5, "should replenish non-promo older answers to reach minVisibleCount=5");
    assert.ok(visibleIds.includes("old_best") && visibleIds.includes("old_good"), "newest/best older non-promo answers are replenished first");
    assert.ok(!visibleIds.includes("very_old"), "oldest redundant answer remains hidden once 5 views are secured");
    assert.equal(filtered.replenishedPromoIds.length, 0);
    assert.equal(filtered.hiddenPromoCount, 1);
    assert.equal(filtered.hiddenOlderCount, 1);

    const unfiltered = signals.filterAndReplenishNodes(pool, {
      hidePromo: false,
      hideOlder: false,
      isFastMoving: true,
      referenceNowSec: nowSec,
    });
    assert.equal(unfiltered.visibleNodes.length, pool.length);

    const prioritized = sourcesMod.prioritizeCleanFreshSources(
      pool.map((p, idx) => ({ ...p, url: `https://www.zhihu.com/question/1/answer/${100 + idx}`, authorName: null, selectedComments: [] })),
      "2026年 AI编程工具怎么选",
      7,
    );
    const adIdx = prioritized.findIndex((x) => x.id === "promo_1");
    const cleanFreshIdx = prioritized.findIndex((x) => x.id === "fresh_1");
    assert.ok(cleanFreshIdx >= 0 && cleanFreshIdx < adIdx, "prioritizeCleanFreshSources must place clean recent answers ahead of promo candidates");
  });
  console.log("PASS " + checks.length + " advice integrity regressions:\n" + checks.map(s => " - " + s).join("\n"));
})().catch(error => { console.error(error); process.exitCode = 1; });

