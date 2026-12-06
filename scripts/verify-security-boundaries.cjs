// Security regressions use only synthetic data and in-process upstream doubles.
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
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText, file);

process.env.NODE_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://security-test.invalid";
process.env.UPSTASH_REDIS_REST_URL = "https://redis.security-test.invalid";
process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic-test-only";
process.env.DAILY_LIVE_LIMIT = "100";
process.env.DAILY_MODEL_CALL_LIMIT = "100";
process.env.DAILY_SOURCE_READ_LIMIT = "100";
process.env.IP_RATE_LIMIT = "1000";
delete process.env.VERCEL;
delete process.env.TRUSTED_IP_HEADER;
const remote = new Map();
const models = [];
let modelOutput = "";
global.fetch = async (target, options = {}) => {
  if (String(target) === process.env.UPSTASH_REDIS_REST_URL) {
    const c = JSON.parse(options.body);
    let result;
    if (c[0] === "GET") result = remote.get(c[1]) ?? null;
    else if (c[0] === "DEL") result = Number(remote.delete(c[1]));
    else if (c[0] === "SET") {
      result = c.includes("NX") && remote.has(c[1]) ? null : "OK";
      if (result) remote.set(c[1], c[2]);
    } else if (c[0] === "EVAL" && c[1].includes("INCR")) {
      result = Number(remote.get(c[3]) || 0) + 1;
      remote.set(c[3], String(result));
    } else if (c[0] === "EVAL") {
      result = remote.get(c[3]) === c[4] ? Number(remote.delete(c[3])) : 0;
    } else throw Error("Unexpected mock store command");
    return Response.json({ result });
  }
  assert.equal(String(target), "https://model.security-test.invalid/v1/chat/completions", "No real upstream may be contacted");
  const input = JSON.parse(options.body);
  models.push(input);
  if (input.stream) return new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
  return Response.json({ choices: [{ message: { content: modelOutput } }] });
};
const { NextRequest } = require("next/server");
const bodyLib = require("../lib/http-body.ts");
const policy = require("../lib/xray-server-policy.ts");
const catalogLib = require("../lib/decision-journey-catalog.ts");
const sourceLib = require("../lib/decision-journey-sources.ts");
const premortem = require("../app/api/xray/pre-mortem/route.ts");
const legacy = ["conclusion", "analyze-situation", "supplement-analysis"].map(name => require("../app/api/" + name + "/route.ts"));
const request = (route, body) => new NextRequest("https://security-test.invalid/api/" + route, {
  method: "POST", headers: { origin: process.env.NEXT_PUBLIC_APP_URL, "content-type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const counter = prefix => [...remote].filter(([key]) => key.startsWith("vp:" + prefix)).reduce((sum, [, value]) => sum + Number(value), 0);
const enableModel = () => {
  process.env.LLM_API_KEY = "synthetic-test-only";
  process.env.LLM_BASE_URL = "https://model.security-test.invalid/v1";
  process.env.LLM_MODEL = "synthetic-model";
};
const quote = "Synthetic security fixture sentence. This is not actual Zhihu material.";
const sourceId = "answer:900001";
const trustedCatalog = { [sourceId]: {
  sourceId, url: "https://www.zhihu.com/question/900000/answer/900001", summary: quote,
  authorName: "SYNTHETIC_FIXTURE_AUTHOR", voteupCount: 7, comments: [],
} };
const collection = { catalog: trustedCatalog, candidates: [trustedCatalog[sourceId]],
  questions: [], requestCount: 1, stoppedBy: null, degradations: [] };
const checks = [];
async function check(name, fn) { await fn(); checks.push(name); console.log("PASS " + name); }

(async () => {
  await check("invalid JSON and invalid fields never consume shared analysis/model budgets", async () => {
    remote.clear(); models.length = 0; enableModel(); process.env.DAILY_LIVE_LIMIT = "2";
    for (const route of legacy) {
      for (const input of ["{", "{", "{", {}]) assert.equal((await route.POST(request("legacy", input))).status, 400);
    }
    assert.equal(counter("budget:"), 0); assert.equal(models.length, 0);
  });

  await check("normal legacy results and explicit output token caps remain available", async () => {
    remote.clear(); process.env.DAILY_LIVE_LIMIT = "100";
    const payloads = [
      { questionTitle: "Synthetic test decision", selectedConditions: [{ dimName: "时间", label: "先了解再行动" }] },
      { dimensionId: "time", userText: "合成测试处境", cards: [{ id: "audit-card", claim: "合成测试观点", summary: "合成测试摘要" }] },
      { questionTitle: "Synthetic test decision", cardSummary: "用于安全回归的合成测试摘要，不代表任何知乎作者内容。", targetDimensions: [{ dimId: "time", dimName: "时间" }] },
    ];
    const outputs = [
      { conclusion: "这是一段安全回归使用的合成总结，用来验证正常请求仍能得到预期结构，具体选择仍由使用者结合自己的处境判断。" },
      { summary: "合成测试处境", closestOptionValues: [], judgments: [{ cardId: "audit-card", relation: "neutral", reason: "合成测试理由" }] },
      { items: [{ dimId: "time", dimName: "时间", analysis: "这是用于安全回归的合成补充说明，只验证既有数据结构与正常返回行为，不代表任何真实来源。" }] },
    ];
    for (let i = 0; i < legacy.length; i++) {
      modelOutput = JSON.stringify(outputs[i]); const before = models.length;
      const response = await legacy[i].POST(request("legacy", payloads[i]));
      assert.equal(response.status, 200); const data = await response.json(); assert.equal(data.mode, "llm");
      assert.equal(models.length, before + 1);
      assert.ok(Number.isInteger(models.at(-1).max_tokens) && models.at(-1).max_tokens <= 4096);
    }
    assert.equal(counter("budget:"), 3);
  });

  await check("streamed byte limits cancel early and slow reads time out", async () => {
    let produced = 0, cancelled = false;
    const stream = new ReadableStream({ pull(c) { produced++; c.enqueue(new Uint8Array(1024)); }, cancel() { cancelled = true; } });
    await assert.rejects(bodyLib.readBoundedText(stream, 4096), e => e.code === "BODY_TOO_LARGE");
    assert.ok(produced <= 6); assert.equal(cancelled, true);
    assert.equal(await bodyLib.readBoundedText(new Response("多字节 UTF-8").body, 100), "多字节 UTF-8");
    const slow = new ReadableStream({ pull() { return new Promise(() => {}); } });
    await assert.rejects(bodyLib.readBoundedText(slow, 100, 20), e => e.code === "BODY_TIMEOUT");
    remote.clear(); let chunks = 0;
    const oversize = new ReadableStream({ pull(c) { chunks++; c.enqueue(new Uint8Array(1024).fill(32)); } });
    const req = new NextRequest("https://security-test.invalid/api/xray/pre-mortem", {
      method: "POST", headers: { origin: process.env.NEXT_PUBLIC_APP_URL, "content-type": "application/json" }, body: oversize, duplex: "half",
    });
    assert.equal((await premortem.POST(req)).status, 413);
    assert.equal(counter("ingress:"), 1); assert.ok(chunks <= 64); assert.equal(counter("budget:"), 0);
  });

  await check("journey warm/main share a budgeted collection and cache survives a refused refresh", async () => {
    remote.clear(); process.env.DAILY_LIVE_LIMIT = "1";
    let fetches = 0;
    const fetcher = async () => { fetches++; await new Promise(r => setTimeout(r, 10)); return collection; };
    const decision = "Synthetic source collection test";
    await Promise.all([sourceLib.resolveJourneySources(decision, { warm: true, fetcher }), sourceLib.resolveJourneySources(decision, { fetcher })]);
    assert.equal(fetches, 1); assert.equal(counter("budget:"), 1);
    await sourceLib.resolveJourneySources(decision, { fetcher }); assert.equal(fetches, 1);
    await assert.rejects(sourceLib.resolveJourneySources(decision, { fetcher, forceRefresh: true }), e => e.code === "DAILY_LIMIT");
    await sourceLib.resolveJourneySources(decision, { fetcher }); assert.equal(fetches, 1);
    const zhihu = require("../lib/zhihu.ts"); let searches = 0;
    zhihu.getZhihuSearchPage = async () => { searches++; return { items: [] }; };
    assert.equal((await premortem.POST(request("xray/pre-mortem", { mode: "journey_warm", decision: "A different synthetic source query" }))).status, 429);
    assert.equal(searches, 0);
    process.env.DAILY_LIVE_LIMIT = "100";
  });

  await check("separate server module instances coalesce official collection under a shared lease", async () => {
    remote.clear(); let fetches = 0, started;
    const ready = new Promise(resolve => { started = resolve; });
    const fetcher = async () => { fetches++; started(); await new Promise(r => setTimeout(r, 20)); return collection; };
    const decision = "Synthetic distributed cache test";
    const first = sourceLib.resolveJourneySources(decision, { fetcher }); await ready;
    delete require.cache[require.resolve("../lib/decision-journey-sources.ts")];
    const other = require("../lib/decision-journey-sources.ts");
    await Promise.all([first, other.resolveJourneySources(decision, { fetcher })]);
    assert.equal(fetches, 1); assert.equal(counter("budget:"), 1);
  });

  await check("client source text/metadata cannot replace server evidence; presets still work", async () => {
    remote.clear(); const decision = "Synthetic evidence integrity test";
    await catalogLib.rememberJourneyCatalog(decision, trustedCatalog);
    const forged = { [sourceId]: { ...trustedCatalog[sourceId], authorName: "FORGED", voteupCount: 99999, summary: "FORGED" } };
    const resolved = await catalogLib.resolveJourneyCatalog(decision, forged);
    assert.deepEqual(resolved[sourceId], trustedCatalog[sourceId]);
    await assert.rejects(catalogLib.resolveJourneyCatalog("unrelated decision", forged), e => e.code === "SOURCE_CATALOG_UNAVAILABLE");
    const local = require("../components/pre-mortem/journey-content.ts").JOURNEY_SOURCE_CATALOG;
    assert.deepEqual(await catalogLib.resolveJourneyCatalog(decision, undefined), trustedCatalog);
    const flagshipScoped = await catalogLib.resolveJourneyCatalog("毕业后考研还是直接工作", undefined);
    assert.ok(Object.keys(flagshipScoped).length > 0 && Object.keys(flagshipScoped).length < Object.keys(local).length);
    assert.deepEqual(await catalogLib.resolveJourneyCatalog("全新的望远镜选择", undefined), {});
    const custom = { mode: "journey_custom_eval", decision, customText: "Synthetic trial action", sourceCatalog: forged };
    delete process.env.LLM_API_KEY;
    const good = await premortem.POST(request("xray/pre-mortem", custom)); assert.equal(good.status, 200);
    const result = await good.json(); assert.equal(result.source.quote, quote); assert.equal(result.source.voteupCount, 7);
    const bad = await premortem.POST(request("xray/pre-mortem", { ...custom, sourceCatalog: { "answer:unknown": {} } }));
    assert.equal(bad.status, 422);
    enableModel();
  });

  await check("favorites keep account isolation, canonicalize offsets and bound real reads", async () => {
    remote.clear(); process.env.DAILY_SOURCE_READ_LIMIT = "2";
    const oauth = require("../lib/zhihu-oauth.ts");
    const session = { id: "synthetic-session", accessToken: "synthetic-only", expiresAt: Date.now() + 60000, user: { id: "synthetic", name: "Synthetic" } };
    oauth.requireSession = async () => session;
    const zhihu = require("../lib/zhihu.ts"); let calls = 0;
    zhihu.requestZhihuData = async endpoint => { calls++; return endpoint === "user/favlists"
      ? { Items: [{ UrlToken: "123", IsPublic: true, Title: "Synthetic fixture folder" }] }
      : { Items: [], Paging: { IsEnd: true } }; };
    const route = require("../app/api/zhihu/favorites/route.ts");
    const req = offset => new NextRequest("https://security-test.invalid/api/zhihu/favorites?folder=123&offset=" + offset);
    const responses = await Promise.all(["0", "00", "000"].map(offset => route.GET(req(offset))));
    assert.ok(responses.every(r => r.status === 200)); assert.equal(calls, 2);
    assert.equal(counter("source-budget:"), 2); assert.equal(counter("read:"), 3); assert.equal(counter("session-read:"), 3);
    assert.equal((await route.GET(req("1"))).status, 429); assert.equal(calls, 2);
    assert.equal((await route.GET(req("0"))).status, 200);
    const sessionKey = [...remote.keys()].find(k => k.startsWith("vp:session-read:")); remote.set(sessionKey, "60");
    assert.equal((await route.GET(req("0"))).status, 429);
    process.env.DAILY_SOURCE_READ_LIMIT = "100";
  });

  await check("user-selected actions/history remain user data instead of system instructions", async () => {
    remote.clear(); enableModel();
    const live = require("../lib/decision-journey-live.ts");
    const marker = "SYNTHETIC_CLIENT_MARKER";
    await live.generateNextLiveStation({ decision: "Synthetic prompt boundary test", family: "general", contentLocale: "en", stepIndex: 2,
      priorVisits: [{ stationId: "s1", timeLabel: "before", choiceLabel: marker }], lastChoiceLabel: marker,
      currentChips: { runway: "tight", window: "tight", stamina: "tight" }, flags: [], clientCatalog: trustedCatalog, signal: new AbortController().signal });
    const messages = models.at(-1).messages;
    assert.equal(messages[0].role, "system"); assert.ok(!messages[0].content.includes(marker));
    const data = JSON.parse(messages[1].content); assert.equal(data.lastChoice, marker); assert.equal(data.priorVisits[0].choiceLabel, marker);
    assert.equal(data.currentChips.runway, "tight");
    const before = models.length;
    const first = { sessionId: "synthetic-session", requestId: 1, decision: marker, family: "general", contentLocale: "zh",
      chosenBranch: "a", chosenBranchLabel: marker, otherBranchId: "b", otherBranchLabel: marker + "_other",
      q1: { prompt: marker, option: marker, polarity: "mid" }, q2: { prompt: marker, option: marker, polarity: "mid" } };
    for await (const _event of live.generateJourneyEvents({ request: first, catalog: trustedCatalog,
      modelSources: [{ sourceId, text: quote }], candidates: collection.candidates, stoppedBy: null,
      signal: new AbortController().signal, deadline: Date.now() + 3000, degradations: [] })) { /* consume */ }
    assert.ok(models.length > before);
    for (const call of models.slice(before)) {
      assert.ok(!call.messages[0].content.includes(marker));
      const user = JSON.parse(call.messages[1].content);
      assert.equal(user.decision, marker); assert.equal(user.focusPath, marker); assert.equal(user.oppositePath, marker + "_other");
    }
  });
  console.log(`PASS ${checks.length} security boundary regressions; no real upstream used`);
})().catch(error => { console.error(error); process.exitCode = 1; });
