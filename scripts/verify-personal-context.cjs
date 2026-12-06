// Synthetic fixtures only. Real Redis, Zhihu and model requests are forbidden here.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");
const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
Module._resolveFilename = function(id, parent, ...args) {
  return resolve.call(this, id.startsWith("@/") ? path.join(root, id.slice(2)) : id, parent, ...args);
};
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (mod, file) => mod._compile(
  ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText, file);
require.extensions[".css"] = mod => { mod.exports = {}; };
process.env.NODE_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://personal-test.invalid";
process.env.UPSTASH_REDIS_REST_URL = "https://redis.personal-test.invalid";
process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic-only";
process.env.IP_RATE_LIMIT = "1000";
delete process.env.VERCEL;
const remote = new Map();
const modelCalls = [];
global.fetch = async (url, options = {}) => {
  if (String(url) === "https://model.personal-test.invalid/v1/chat/completions") {
    const body = JSON.parse(options.body); modelCalls.push(body);
    return body.stream ? new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } })
      : Response.json({ choices: [{ message: { content: "{}" } }] });
  }
  assert.equal(String(url), process.env.UPSTASH_REDIS_REST_URL, "No real upstream allowed");
  const c = JSON.parse(options.body); let result;
  if (c[0] === "GET") result = remote.get(c[1]) ?? null;
  else if (c[0] === "SET") { result = c.includes("NX") && remote.has(c[1]) ? null : "OK"; if (result) remote.set(c[1], c[2]); }
  else if (c[0] === "DEL") result = Number(remote.delete(c[1]));
  else if (c[0] === "EVAL" && c[1].includes("INCR")) { result = Number(remote.get(c[3]) || 0) + 1; remote.set(c[3], String(result)); }
  else if (c[0] === "EVAL") result = remote.get(c[3]) === c[4] ? Number(remote.delete(c[3])) : 0;
  else throw Error("Unexpected synthetic Redis command");
  return Response.json({ result });
};
const { NextRequest } = require("next/server");
const contract = require("../lib/personal-context-schema.ts");
const reducer = require("../lib/personal-context-reducer.ts");
const store = require("../lib/personal-context-store.ts");
const loader = require("../lib/personal-context-loader.ts");
const mapping = require("../lib/checkup-fact-mapping.ts");
const schema = require("../components/pre-mortem/checkup-schema.ts");
const content = require("../components/pre-mortem/checkup-content.ts");
const bridge = require("../components/pre-mortem/rehearsal-bridge.ts");
const route = require("../app/api/personal-context/route.ts");
const decision = "SYNTHETIC: 考研还是工作";
const input = { scopeId: "synthetic-topic-1", decision, sandboxId: "kaoyan_2026", items: [], statements: [], clearSlots: [], originalQuestion: "SYNTHETIC: 初始问题与个人背景" };
const statement = (text, id = "s1", intent = "actual") => ({ id, sliderId: "axis_2", text, intent });
const pack = schema.materializePack(content.FLAGSHIP_KAOYAN, "zh", { source: "flagship", decision, flagshipId: "kaoyan_2026", templateId: null, sessionId: "synthetic-run" });
const snapshot = r => ({ ...r, snapshotId: "1".repeat(48) });
const make = changes => reducer.reducePersonalContext(null, { ...input, ...changes });
const cookieA = "vp_personal_context=" + "a".repeat(64);
const cookieB = "vp_personal_context=" + "b".repeat(64);
const request = (body, cookie = cookieA, endpoint = "personal-context") => new NextRequest("https://personal-test.invalid/api/" + endpoint, {
  method: "POST", headers: { "content-type": "application/json", origin: "https://personal-test.invalid", host: "personal-test.invalid", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body),
});
const owner = store.personalOwner(request({}));
const ownerB = store.personalOwner(request({}, cookieB));
let count = 0;
async function check(name, run) { await run(); count++; console.log("PASS " + name); }

(async () => {
  await check("offer quality, unspecified intent and empty filters never answer personal questions", () => {
    const r = make({ items: [{ sliderId: "axis_2", label: "offer 满意度", valueLabel: "很满意", intent: "actual" }] });
    assert.ok(mapping.mapPersonalAnswers(snapshot(r), pack).every(v => v === null));
    assert.ok(mapping.mapPersonalAnswers(snapshot(make({ statements: [statement("家里可以稳定兜底生活费", "u", "unknown")] })), pack).every(v => v === null));
    assert.deepEqual(bridge.collectXRayConditionItems([{ id: "x", label: "预算", levels: ["a", "b", "c", "d"], kind: "range" }], { x: null }), []);
    assert.ok(contract.personalScopeKey("topic", "x".repeat(10000)).length < 100);
  });
  await check("specific facts distinguish family support from an actual backup offer", () => {
    assert.equal(mapping.mapPersonalAnswers(snapshot(make({ statements: [statement("家里可以稳定兜底生活费")] })), pack)[0], "k-q1-high-a");
    assert.equal(mapping.mapPersonalAnswers(snapshot(make({ statements: [statement("已拿到保底工作留有退路")] })), pack)[0], "k-q1-high-b");
    assert.equal(mapping.mapPersonalAnswers(snapshot(make({ statements: [statement("家里可以稳定兜底生活费，也已拿到保底工作")] })), pack)[0], null);
    assert.equal(mapping.mapPersonalAnswers(snapshot(make({ statements: [statement("如果家里可以稳定兜底生活费")] })), pack)[0], null);
  });
  await check("multiple submitted turns retain debts and savings; explicit corrections and withdrawal work", () => {
    const first = make({ statements: [statement("我有房贷，存款不多"), statement("我还有每月通勤开销", "s2")] });
    const next = reducer.reducePersonalContext(first, { ...input, statements: [statement("更正：我现在没有房贷", "s3")] });
    assert.ok(next.facts.some(f => f.predicate === "budget.debt" && f.value === "no" && f.status === "self_reported"));
    assert.ok(!next.facts.some(f => f.predicate === "budget.debt" && f.value === "yes" && f.status === "self_reported"));
    assert.equal(next.statements.length, 3);
    const correctedAgain = make({ statements: [statement("我现在有房贷"), statement("更正：我现在没有房贷", "s2")] });
    assert.ok(correctedAgain.facts.some(f => f.predicate === "budget.debt" && f.value === "no" && f.status === "self_reported"));
    assert.ok(!make({ statements: [statement("公司有贷款")] }).facts.some(f => f.predicate === "budget.debt"));
    assert.ok(!make({ statements: [statement("我的存款不够半年，流动资金不充足")] }).facts.some(f => f.predicate === "budget.runway"));
    const conflict = make({ statements: [statement("我有房贷"), statement("我没有房贷", "s2")] });
    assert.ok(conflict.facts.filter(f => f.predicate === "budget.debt").every(f => f.status === "conflicted"));
    const withdrawn = reducer.reducePersonalContext(first, { ...input, clearSlots: ["axis_2"], statements: [statement("新补充", "fresh")] });
    assert.deepEqual(withdrawn.statements.map(s => s.id), ["fresh"]);
    assert.equal(first.statements.length, 2, "previous versions must remain unchanged");
  });
  await check("what-if sliders preserve actual selections and never promote simulated actions", () => {
    const real = make({ items: [{ sliderId: "a", label: "预算", valueLabel: "手头紧", intent: "actual" }] });
    const trial = reducer.reducePersonalContext(real, { ...input, items: [{ sliderId: "a", label: "预算", valueLabel: "充裕", intent: "hypothesis" }] });
    assert.ok(trial.facts.some(f => f.status === "selected" && f.value === "手头紧"));
    assert.ok(trial.facts.some(f => f.status === "hypothesis" && f.value === "充裕"));
    const model = loader.buildPersonalModelContext(snapshot(trial));
    assert.ok(model.facts.some(f => f.value === "手头紧")); assert.ok(model.hypotheses.some(f => f.value === "充裕"));
    assert.equal(model.submittedQuestion.status, "unverified_context");
    assert.ok(!model.facts.some(f => f.value === "充裕"));
  });
  await check("bounded model context keeps recent raw statements and reports omitted facts", () => {
    const many = make({ statements: Array.from({ length: 32 }, (_, i) => statement("SYNTHETIC detail " + i + "x".repeat(200), "s" + i)) });
    const model = loader.buildPersonalModelContext(snapshot(many));
    assert.ok(model.facts.some(f => f.statement.includes("detail 31"))); assert.ok(model.omittedCount > 0);
    assert.ok(JSON.stringify(model).length <= 4000);
    assert.throws(() => contract.parsePersonalInput({ ...input, statements: [statement("x".repeat(1001))] }), contract.PersonalInputError);
  });
  let saved;
  await check("encrypted storage, CAS conflicts, immutable snapshots and owner/topic isolation", async () => {
    const result = await store.capturePersonal(owner, { ...input, statements: [statement("SYNTHETIC_PRIVATE_DETAIL 我有房贷")] }, 0, true);
    saved = result.snapshot;
    const serialized = [...remote.values()].join(" ");
    assert.ok(!serialized.includes("SYNTHETIC_PRIVATE_DETAIL")); assert.ok(!serialized.includes("a".repeat(64)));
    await assert.rejects(store.capturePersonal(owner, input, 0), e => e.status === 409);
    const second = await store.capturePersonal(owner, { ...input, statements: [statement("另一句", "s2")] }, 1, true);
    assert.notEqual(saved.snapshotId, second.snapshot.snapshotId);
    assert.equal((await store.readPersonalSnapshot(owner, saved.snapshotId)).revision, 1);
    await assert.rejects(store.readPersonalSnapshot(ownerB, saved.snapshotId), e => e.status === 404);
    await assert.rejects(store.readPersonalSnapshot(owner, saved.snapshotId, "different topic"), e => e.status === 404);
    assert.equal(await store.readPersonalScope(owner, "different-scope"), null);
    assert.equal(await store.readPersonalScope(ownerB, input.scopeId), null);
    await store.bindPersonalRun(owner, "synthetic-run", saved);
    await assert.rejects(store.bindPersonalRun(owner, "synthetic-run", second.snapshot), e => e.status === 409);
    const fromRun = await loader.loadPersonalContext(request({}), { sessionId: "synthetic-run", decision }, decision);
    assert.equal(fromRun.snapshotId, saved.snapshotId);
    await assert.rejects(loader.loadPersonalContext(request({}, ""), { contextSnapshotId: saved.snapshotId }, decision), e => e.status === 404);
  });
  await check("cookie is HttpOnly, anonymous browsers cannot read another browser and invalid input writes no profile", async () => {
    const read = await route.POST(request({ mode: "read", scopeId: input.scopeId }, ""));
    assert.equal(read.status, 200); const cookie = read.headers.get("set-cookie");
    assert.ok(/HttpOnly/i.test(cookie) && /SameSite=lax/i.test(cookie) && /Secure/i.test(cookie));
    assert.deepEqual(await read.json(), { revision: 0 });
    const before = [...remote.keys()].filter(k => k.includes(":scope:")).length;
    assert.equal((await route.POST(request({ ...input, mode: "snapshot", baseRevision: 2, sessionId: "x".repeat(101) }))).status, 400);
    assert.equal([...remote.keys()].filter(k => k.includes(":scope:")).length, before);
    const badOrigin = request({ mode: "read", scopeId: "x" }); badOrigin.headers.set("origin", "https://other.invalid");
    assert.equal((await route.POST(badOrigin)).status, 403);
  });
  await check("real prompt builders place personal data only in user payloads across four model paths", async () => {
    process.env.LLM_API_KEY = "synthetic-only"; process.env.LLM_MODEL = "synthetic-model";
    process.env.LLM_BASE_URL = "https://model.personal-test.invalid/v1";
    const live = require("../lib/decision-journey-live.ts");
    const questions = require("../lib/pre-mortem-live.ts");
    const personalContext = loader.buildPersonalModelContext(saved);
    const fixture = { sourceId: "answer:999001", url: "https://www.zhihu.com/question/999000/answer/999001", summary: "SYNTHETIC fixture only. Never treated as actual Zhihu content.", authorName: null, voteupCount: null, comments: [] };
    const catalog = { [fixture.sourceId]: fixture };
    const common = { decision, family: "resource", contentLocale: "zh", personalContext, clientCatalog: catalog, signal: new AbortController().signal };
    await questions.generateCheckupQuestions({ ...common, locale: "zh", sessionId: "synthetic-run" });
    await live.evaluateCustomMoveLive({ ...common, stationTimeLabel: "test", stationSituation: "test", stationRisk: "test", customText: "test action", currentChips: { runway: "tight", window: "tight", stamina: "tight" }, availableNextStations: [] });
    await live.generateNextLiveStation({ ...common, stepIndex: 2, priorVisits: [], lastChoiceLabel: "test", currentChips: { runway: "tight", window: "tight", stamina: "tight" }, flags: [] });
    const ans = { prompt: "test", option: "test", optionId: "test", index: 0, polarity: "mid" };
    for await (const _ of live.generateJourneyEvents({ request: { sessionId: "synthetic-run", requestId: "synthetic", decision, family: "resource", contentLocale: "zh", q1: ans, q2: ans, chosenBranch: "a", chosenBranchLabel: "path a", otherBranchId: "b", otherBranchLabel: "path b" },
      personalContext, catalog, modelSources: [{ sourceId: fixture.sourceId, text: fixture.summary }], candidates: [fixture], stoppedBy: null, degradations: [], signal: common.signal, deadline: Date.now() + 1200 })) { /* consume */ }
    assert.ok(modelCalls.length >= 4);
    for (const call of modelCalls) {
      assert.equal(call.messages[0].role, "system");
      assert.ok(!call.messages[0].content.includes("SYNTHETIC_PRIVATE_DETAIL"));
      const user = JSON.parse(call.messages[1].content);
      assert.equal(user.personalSituation.snapshotId, saved.snapshotId);
      assert.ok(JSON.stringify(user.personalSituation).includes("SYNTHETIC_PRIVATE_DETAIL"));
    }
  });
  await check("all four rehearsal modes receive the same locked snapshot before model work", async () => {
    const captured = [];
    const live = require("../lib/decision-journey-live.ts");
    const questions = require("../lib/pre-mortem-live.ts");
    questions.generateCheckupQuestions = async x => { captured.push(x.personalContext); return { kind: "questions" }; };
    live.evaluateCustomMoveLive = async x => { captured.push(x.personalContext); return {}; };
    live.generateNextLiveStation = async x => { captured.push(x.personalContext); return {}; };
    live.generateJourneyEvents = async function*(x) { captured.push(x.personalContext); yield { type: "error", code: "SYNTHETIC_STOP" }; };
    require("../lib/decision-journey-catalog.ts").resolveJourneyCatalog = async () => ({});
    require("../lib/decision-journey-sources.ts").resolveJourneySources = async () => ({ catalog: {}, candidates: [], stoppedBy: null, degradations: [] });
    const api = require("../app/api/xray/pre-mortem/route.ts");
    const ans = { prompt: "synthetic", option: "synthetic", optionId: "synthetic", index: 0, polarity: "mid" };
    for (const mode of ["questions", "journey", "journey_custom_eval", "journey_step"]) {
      const response = await api.POST(request({ mode, decision, sessionId: "synthetic-run", requestId: "synthetic-request", family: "resource", contentLocale: "zh", locale: "zh", q1: ans, q2: ans, customText: "SYNTHETIC simulated resignation", currentChips: {}, sourceCatalog: {} }, cookieA, "xray/pre-mortem"));
      assert.equal(response.status, 200, mode); await response.text();
    }
    assert.equal(captured.length, 4); assert.ok(captured.every(c => c.snapshotId === saved.snapshotId && c.revision === 1));
    assert.equal((await store.readPersonalScope(owner, input.scopeId)).revision, 2, "simulated actions cannot change real information");
  });
  await check("same-owner private estimate reuse never crosses browser credentials", async () => {
    let calls = 0; const load = async () => ({ detail: "SYNTHETIC_PRIVATE_ESTIMATE", call: ++calls });
    assert.equal((await store.cachedPersonalEstimate(owner, { note: "SYNTHETIC_PRIVATE_ESTIMATE" }, load)).call, 1);
    assert.equal((await store.cachedPersonalEstimate(owner, { note: "SYNTHETIC_PRIVATE_ESTIMATE" }, load)).call, 1);
    assert.equal((await store.cachedPersonalEstimate(ownerB, { note: "SYNTHETIC_PRIVATE_ESTIMATE" }, load)).call, 2);
    assert.ok(![...remote.values()].join(" ").includes("SYNTHETIC_PRIVATE_ESTIMATE"));
  });
  await check("clearing revokes old snapshots/runs, immediate recapture works, expired snapshots reject", async () => {
    await store.clearPersonalScope(owner, input.scopeId);
    await assert.rejects(store.readPersonalSnapshot(owner, saved.snapshotId), e => e.status === 404);
    await assert.rejects(loader.loadPersonalContext(request({}), { sessionId: "synthetic-run", decision }, decision), e => e.status === 404);
    const fresh = await store.capturePersonal(owner, input, 0, true);
    assert.ok(await store.readPersonalSnapshot(owner, fresh.snapshot.snapshotId));
    const now = Date.now; Date.now = () => fresh.snapshot.expiresAt + 1;
    try { await assert.rejects(store.readPersonalSnapshot(owner, fresh.snapshot.snapshotId), e => e.status === 404); }
    finally { Date.now = now; }
  });
  await check("imported unknown/partial answers render the missing question; trusted IDs alone may finish", () => {
    const React = require("react"); const { renderToStaticMarkup } = require("react-dom/server");
    const { DecisionCheckup } = require("../components/pre-mortem/DecisionCheckup.tsx");
    const ctx = { xctxId: "synthetic", createdAt: Date.now(), decision, sandboxId: "kaoyan_2026", conditionSummary: "synthetic", items: [], fitCount: 0, conflictCount: 0, blindSpotTitles: [], q1Polarity: "high", q2Polarity: "high" };
    const render = memory => renderToStaticMarkup(React.createElement(DecisionCheckup, { pack, isEn: false, shell: content.CHECKUP_COPY.zh, sandboxHref: null, searchHref: "/xray/search", importedXRayMemory: memory, onReset() {} }));
    assert.match(render(ctx), /data-checkup-state="q[12]_typing"/);
    const partial = { ...ctx, contextSnapshotId: "1".repeat(48), verifiedOptionIds: ["k-q1-high-b", null] };
    assert.match(render(partial), /data-checkup-state="q[12]_typing"/);
    assert.match(render({ ...partial, verifiedOptionIds: ["k-q1-high-b", "k-q2-high"] }), /data-checkup-state="done"/);
    assert.deepEqual(bridge.mapXRayContextToCheckupAnswers(ctx, pack), [null, null]);
  });
  await check("client writes serialize and clearing blocks delayed autosaves until explicit reimport", async () => {
    const originalFetch = global.fetch;
    const client = require("../components/personal-context-client.ts");
    let revision = 0; const modes = [];
    global.fetch = async (url, options) => {
      assert.equal(url, "/api/personal-context"); const body = JSON.parse(options.body); modes.push(body.mode);
      if (body.mode === "read") return Response.json({ revision });
      if (body.mode === "clear") { revision = 0; return Response.json({ ok: true }); }
      assert.equal(body.baseRevision, revision); revision++;
      return Response.json({ revision, snapshotId: "2".repeat(48), prefillOptionIds: [null, null] });
    };
    try {
      const clientInput = { ...input, scopeId: "synthetic-client-queue" };
      await Promise.all([client.capturePersonalInput(clientInput), client.capturePersonalInput(clientInput)]);
      assert.equal(revision, 2);
      await client.clearPersonalInput(clientInput.scopeId);
      const requests = modes.length; await client.capturePersonalInput(clientInput);
      assert.equal(modes.length, requests, "late autosave must not recreate a removed scope");
      const prepared = await client.preparePersonalInput(clientInput, "new-synthetic-run", "kaoyan_2026", "zh");
      assert.equal(prepared.revision, 1);
    } finally { global.fetch = originalFetch; }
  });
  console.log(`PASS ${count} personal-context regressions; no real upstream used`);
})().catch(error => { console.error(error); process.exitCode = 1; });
