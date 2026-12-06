// Offline contract tests: sparse material is usable, citations remain literal, no paid calls.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (id, parent, ...args) {
  return resolve.call(this, id.startsWith("@/") ? path.join(root, id.slice(2)) : id, parent, ...args);
};
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, filename);

const live = require("../lib/xray-live.ts");
const sources = require("../lib/xray-sources.ts");
const zhihu = require("../lib/zhihu.ts");
const journey = require("../lib/decision-journey-live.ts");
const engine = require("../components/pre-mortem/journey-engine.ts");
const schema = require("../components/pre-mortem/journey-schema.ts");
const exploration = require("../lib/ai-exploration.ts");
const policy = require("../lib/xray-server-policy.ts");
const { readXRayStream } = require("../lib/xray-stream.ts");
const prism = require("../lib/prism-live.ts");
const analyzer = require("../lib/analyzer.ts");
const plan = require("../lib/pre-mortem-live.ts");
const response = value => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(value) } }] }));
const evidence = "每周至少投入五小时";
const answers = Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, summary: `${evidence}，先参加组会了解研究内容，再决定是否长期投入；不要忽略基础课程。`,
  url: `https://www.zhihu.com/question/98765432/answer/${98765001 + i}`, authorName: null, voteupCount: null, selectedComments: [] }));
const axis = { label: "每周科研时间", levels: ["不足两小时", "两到五小时", "五到十小时", "十小时以上"] };
const rawFor = pool => ({ sliders: [axis], nodes: pool.map(a => ({ id: a.id, shortClaim: evidence, authorName: "invented", voteupCount: 999,
  requirements: [{ sliderIndex: 0, allowedLevels: [2, 3], evidence }] })) });
const aiContent = { summary: "可以先用一次低成本试验核对关键条件。", questions: ["如果每周时间有限，能否先尝试短期参与？", "你希望通过这次选择得到什么？"], checks: ["先核实目标的实际要求。", "约定复盘和停止条件。"] };

(async () => {
  const savedEnv = { ...process.env }, fetch = global.fetch, collect = sources.collectXRaySources, getAnswers = zhihu.getZhihuAnswers,
    search = zhihu.searchZhihuSummaries, consume = policy.consumeModelBudget;
  try {
    process.env.NODE_ENV = "test";
    for (const key of ["VERCEL", "VERCEL_ENV", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "LLM_FALLBACK_MODEL"]) delete process.env[key];
    process.env.LLM_API_KEY = "offline-test"; process.env.LLM_BASE_URL = "https://model.invalid/v1"; process.env.LLM_MODEL = "offline";
    let pool = [], calls = 0;
    sources.collectXRaySources = async () => pool;
    global.fetch = async () => { calls++; return response(pool.length ? rawFor(pool) : aiContent); };
    for (const count of [1, 2, 6]) {
      pool = answers.slice(0, count);
      const built = await live.analyzeXRayQuestion(`稀疏材料科研测试${count}`);
      assert.equal(built.nodes.length, count); assert.equal(built.sliders.length, 1);
      assert.ok(!built.exploration);
      assert.ok(built.nodes.every(n => n.authorName === null && n.voteupCount === null && n.summary.includes(n.requirements[0].evidence)));
    }
    assert.equal(calls, 3, "no enrichment rerun is required for an already usable result");
    pool = [];
    const zero = await live.analyzeXRayQuestion("零摘要也能探索科研选择");
    assert.equal(zero.exploration.origin, "model"); assert.deepEqual(zero.nodes, []); assert.deepEqual(zero.sliders, []);
    await live.analyzeXRayQuestion("零摘要也能探索科研选择");
    assert.equal(calls, 5, "source-less exploration must not become a long-lived negative cache");
    const events = [];
    await readXRayStream(new Response(`event: done\ndata: ${JSON.stringify({ type: "done", data: zero })}\n\n`).body, event => events.push(event));
    assert.equal(events[0].type, "done"); assert.equal(events[0].data.exploration.origin, "model");

    const localDamage = rawFor(answers.slice(0, 1));
    localDamage.sliders = [{ label: "坏轴", levels: [] }, axis];
    localDamage.nodes[0].requirements[0].sliderIndex = 1;
    localDamage.nodes.push({ id: "fabricated-source", requirements: [{ sliderIndex: 1, allowedLevels: [2], evidence }] });
    const retained = live.buildXRaySandbox("一个好轴保留", answers, localDamage);
    assert.equal(retained.nodes.length, 1); assert.equal(retained.sliders[0].id, "axis_1", "raw slider indices must survive local removal");
    localDamage.nodes[0].requirements[0].evidence = "不存在的逐字依据";
    assert.throws(() => live.buildXRaySandbox("不能以放宽为由造引文", answers, localDamage), /evidence-backed/);
    pool = answers.slice(0, 1); calls = 0;
    global.fetch = async (_url, options) => { calls++; return response(JSON.parse(options.body).messages[0].content.includes("JSON {summary") ? aiContent : { sliders: [axis], nodes: [] }); };
    const readonly = await live.analyzeXRayQuestion("有摘要但无法提取条件仍可读");
    assert.equal(readonly.availableSources[0].summary, pool[0].summary); assert.equal(readonly.exploration.origin, "model");
    assert.equal(calls, 3, "try structural recovery once, then use the separate exploration lane");

    global.fetch = async () => response(aiContent);
    zhihu.getZhihuAnswers = async () => ({ title: "零摘要旧入口测试", answers: [] });
    const oldEntry = await prism.getOrAnalyzePrism("9876543210987654", { knownTitle: "零摘要旧入口测试" });
    assert.equal(oldEntry.answerCount, 0); assert.equal(oldEntry.exploration.origin, "model");
    const dimensions = Object.fromEntries(["time", "budget", "education", "location", "family", "risk", "resource", "info"].map(id => [id, []]));
    const partial = analyzer.buildPrismFixture({ questionId: "test", title: "旧卡片局部成功", updatedAt: "2026-12-06", dimensionOptions: dimensions }, answers,
      { cards: [{ id: answers[0].id, tags: [] }] });
    assert.equal(partial.cards.length, 6, "one analyzed item must not discard the remaining real summaries");

    const ctx = { request: { mode: "journey", schemaVersion: 1, requestId: "request", sessionId: "session", contentLocale: "zh", decision: "科研还是先打基础", family: "resource",
      q1: { prompt: "可用时间", option: "尚未确认", index: 0, polarity: "mid" }, q2: { prompt: "目标", option: "探索", index: 0, polarity: "mid" } },
      catalog: {}, modelSources: [], candidates: [], stoppedBy: "search-empty", deadline: Date.now() + 15000, signal: new AbortController().signal, degradations: [] };
    const journeyEvents = [];
    for await (const event of journey.generateJourneyEvents(ctx)) journeyEvents.push(event);
    const bundle = journeyEvents.find(e => e.type === "ready").bundle;
    assert.ok(bundle.stations.length > 0 && bundle.stations.length <= 4);
    assert.ok(bundle.stations.every(s => s.mode === "reading" && !s.observedBehavior && !s.evidence.length && s.opening.includes("不是知乎摘要")));
    assert.deepEqual(bundle.sourceCatalog, {}); assert.equal(bundle.expectedDepth, bundle.stations.length);
    const parsedBundle = schema.validateJourneyBundle(bundle, { sessionId: bundle.sessionId, requestId: bundle.requestId, contentLocale: bundle.contentLocale, origin: "live" });
    assert.equal(parsedBundle.report.ok, true, JSON.stringify(parsedBundle.report));
    const single = { ...bundle, stations: [{ ...bundle.stations[0], nextStationId: null }], expectedDepth: 1 };
    let state = { ...engine.initialJourneyState(single, true), phase: "await_read" };
    state = engine.journeyReducer(state, { type: "ACK_READ", sessionId: state.sessionId, journeyId: state.journeyId, stationId: single.stations[0].id, phaseToken: state.phaseToken }, single);
    assert.equal(state.phase, "handoff"); assert.equal(state.visits[0].kind, "reading");
    const coverage = engine.buildCoverage(single, state.visits);
    assert.equal(coverage.counted, 0); assert.equal(coverage.readingCount, 1, "AI-only reading must never score a supported decision");

    zhihu.searchZhihuSummaries = async () => [];
    const emptyPlan = await plan.planPreMortem("零摘要里程碑探索测试", "zh");
    assert.ok(emptyPlan.title.startsWith("AI 情境探索")); assert.equal(emptyPlan.sourceCount, 0);
    assert.ok(emptyPlan.milestones.every(m => m.evidence === null && m.costEvidence.url === null));

    const shortened = exploration.parseExploration({ questions: ["先核对目标要求？", "全文"], checks: ["联系相关机构确认。"] });
    assert.equal(shortened.questions.length, 2, "repair generated wording locally instead of dropping useful model content");
    assert.equal(shortened.questions[1], "摘要");
    const guided = await exploration.generateExploration({ question: "deadline", locale: "en", deadline: Date.now() - 1 });
    assert.equal(guided.origin, "guided"); assert.ok(guided.questions.length > 0);
    policy.consumeModelBudget = async () => { throw new policy.ServerPolicyError("MODEL_DAILY_LIMIT", 429, "offline limit"); };
    await assert.rejects(exploration.generateExploration({ question: "预算仍有效", locale: "zh" }), e => e.code === "MODEL_DAILY_LIMIT");
    policy.consumeModelBudget = consume;

    const React = require("react"), { renderToStaticMarkup } = require("react-dom/server");
    const { ExplorationPanel } = require("../components/xray/ExplorationPanel.tsx");
    const html = renderToStaticMarkup(React.createElement(ExplorationPanel, { question: "测试选择", exploration: { ...aiContent, origin: "model" }, sources: retained.availableSources || [] }));
    assert.ok(html.includes("不是知乎摘要")); assert.ok(html.includes("/pre-mortem?from=sandbox"));
    assert.ok(html.includes("var(--xr-ink"));
    console.log("PASS generous generation: 0/1/2/6 summaries; local axis repair; literal citations; readable source retention; legacy partials; AI reading completion without scores; no negative cache; honest guided origin; budget protection; accessible result rendering");
  } finally {
    global.fetch = fetch; sources.collectXRaySources = collect; zhihu.getZhihuAnswers = getAnswers; zhihu.searchZhihuSummaries = search; policy.consumeModelBudget = consume;
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
