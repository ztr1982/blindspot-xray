// Synthetic model transport only: no real service, private credentials or environment files.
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
process.env.NODE_ENV = "development";
for (const key of ["VERCEL", "VERCEL_ENV", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) delete process.env[key];
process.env.IP_RATE_LIMIT = "1000";
process.env.DAILY_MODEL_CALL_LIMIT = "100";
process.env.LLM_API_KEY = "synthetic-test-only";
process.env.LLM_BASE_URL = "https://model.kanshan-test.invalid/v1";
process.env.LLM_MODEL = "synthetic-model";
const helper = require("../lib/kanshan-conversation.ts");
const { NextRequest } = require("next/server");
const route = require("../app/api/xray/estimate-condition/route.ts");
let output = {}, calls = [];
global.fetch = async (url, options) => {
  assert.equal(String(url), "https://model.kanshan-test.invalid/v1/chat/completions", "No real upstream allowed");
  calls.push(JSON.parse(options.body));
  return Response.json({ choices: [{ message: { content: typeof output === "string" ? output : JSON.stringify(output) } }] });
};
const levels = ["本科就够", "门槛不高", "部分要求硕士", "硬性硕士起步"];
const base = { question: "SYNTHETIC: 毕业后如何选择", sliderLabel: "目标岗位学历门槛", sliderKind: "range", levels, userInput: "我是生物医学工程专业的", locale: "zh" };
let sequence = 0;
const request = (body, cookie) => new NextRequest("http://localhost:3010/api/xray/estimate-condition", {
  method: "POST", headers: { origin: "http://localhost:3010", host: "localhost:3010", "content-type": "application/json", cookie: cookie || "vp_personal_context=" + (++sequence).toString(16).padStart(64, "0") }, body: JSON.stringify(body),
});
const user = content => ({ role: "user", content });
const assistant = content => ({ role: "assistant", content });
let count = 0;
async function check(name, run) { await run(); count++; console.log("PASS " + name); }

(async () => {
  await check("long conversations retain opening major and newest correction without mutation", () => {
    const history = [user("SYNTHETIC: 我是生物医学工程专业"), assistant("你倾向哪个工作内容？")];
    for (let i = 0; i < 8; i++) history.push(user("补充 " + i), assistant("追问 " + i));
    const preserved = helper.keepKanshanHistory(history);
    assert.equal(preserved.length, 10); assert.equal(preserved[0], history[0]); assert.equal(preserved.at(-1), history.at(-1));
    assert.equal(history.length, 18);
    const long = Array.from({ length: 8 }, (_, i) => user(("补充" + i).repeat(70)));
    const note = helper.kanshanUserNote(long, "更正：我想先了解测试验证岗位", false);
    assert.ok(note.includes("补充0") && note.endsWith("更正：我想先了解测试验证岗位")); assert.ok(note.length <= 1000);
  });
  await check("reloaded custom conditions retain later details beyond the old 240-character note", () => {
    const archive = require("../components/xray/xray-archive-store.ts");
    const identity = require("../components/xray/xray-data-identity.ts");
    const sliders = [{ id: "synthetic", label: base.sliderLabel, kind: "range", levels, defaultLevel: 1 }];
    const note = "SYNTHETIC background " + "补充内容".repeat(80) + "最新更正：目标岗位写明要求硕士";
    const custom = { label: "用户补充", position: 2, matchedLevels: [2], neighborLevels: [2], explanation: "合成测试", userInput: note };
    const restored = archive.restoreArchiveSelections(sliders, { selections: { synthetic: custom }, selectionSchema: identity.conditionSchemaKey(sliders) });
    assert.equal(restored.synthetic.userInput, note);
  });
  await check("major-only uncertainty gives contextual role shortcuts and round-1 guidance stays full length", async () => {
    output = {
      uncertain: true,
      explanation: "仅知你是生物医学工程专业，常见去向包括医疗器械研发、销售支持或质量注册。实际招聘门槛因岗位而异，你想先从哪一类方向看起？",
      quickReplies: ["我想去研发/技术岗", "我想去销售/市场岗", "我想去质量/注册/售后"],
    };
    const response = await route.POST(request(base)); assert.equal(response.status, 200);
    const { data } = await response.json(); assert.equal(data.uncertain, true);
    assert.deepEqual(data.quickReplies, output.quickReplies);
    assert.ok(data.quickReplies.every(reply => !helper.isLeadingTierReply(reply, levels)));
    assert.equal(data.customLevel, undefined);

    const longExplanation = "可以先按工作内容了解可能的方向，例如器械研发、测试验证与技术支持。这些只是可探索的例子，不能据此认定你已经选择了其中某个岗位，也不能推断具体单位的学历要求；实际要求需要核对对应招聘说明。你更想先了解哪类工作的日常内容？";
    output = { uncertain: true, explanation: longExplanation, quickReplies: ["偏研发方向", "偏工程落地", "我还没定死/还在看"] };
    const detailResp = await route.POST(request({ ...base, userInput: "你看看我这个专业岗位一般是怎么样的", history: [] }));
    const detailData = (await detailResp.json()).data;
    assert.equal(detailData.explanation, longExplanation);
    assert.deepEqual(detailData.quickReplies, output.quickReplies);
    assert.equal(helper.isLeadingTierReply("偏研发", levels), false);
    assert.equal(helper.isLeadingTierReply("偏工程落地", levels), false);
    assert.equal(helper.isLeadingTierReply("我想去研发", levels), false);
    assert.equal(helper.isLeadingTierReply("偏「本科就够」", levels), true);

    const call = calls.at(-1); assert.equal(call.messages.length, 2);
    assert.ok(!call.messages[0].content.includes(base.userInput));
    const payload = JSON.parse(call.messages[1].content);
    assert.equal(payload.userInput, "你看看我这个专业岗位一般是怎么样的");
    assert.ok(call.messages[0].content.includes("招聘说明"));
    assert.equal(call.max_tokens, 640); assert.equal(call.response_format, undefined);
  });
  await check("round-2 replies resolve within 2 turns with half-step placement and no round-0 dead template", async () => {
    const history = [
      user(base.userInput),
      assistant("生物医学工程常见方向偏研发算法还是工程落地开发？"),
    ];
    output = {
      uncertain: false,
      label: "研发区间参考",
      position: 1.5,
      matchedLevels: [1, 2],
      explanation: "研发与工程岗位常在门槛不高与部分要求硕士之间，先为你放半档区间参考。",
    };
    const r2a = await (await route.POST(request({ ...base, history, userInput: "我想去研发，顺便先了解下怎么微调" }))).json();
    assert.equal(r2a.data.uncertain, false);
    assert.equal(r2a.data.customLevel.position, 1.5);
    assert.deepEqual(r2a.data.customLevel.neighborLevels, [1, 2]);
    assert.deepEqual(r2a.data.customLevel.matchedLevels, [1, 2]);
    assert.equal(helper.isKanshanExploration("我想去研发，顺便先了解下怎么微调", true), false);

    // Even if model still tries to output uncertain:true in round 2 ("还拿不准/都看看"), server must enforce placement
    output = { uncertain: true, explanation: "还想再问问你具体看重哪一点？" };
    const r2b = await (await route.POST(request({ ...base, history, userInput: "还拿不准/都看看" }))).json();
    assert.equal(r2b.data.uncertain, false);
    assert.ok([0.5, 1.5, 2.5].includes(r2b.data.customLevel.position));
    assert.equal(r2b.data.customLevel.neighborLevels.length, 2);

    // Multi-turn quick reply sanitization must never inject round-0 template strings
    const multiSanitized = helper.sanitizeKanshanQuickReplies(["偏「本科就够」"], false, levels, base.sliderLabel, true);
    assert.ok(multiSanitized.every(q => !["先了解可能的岗位方向", "我有具体招聘要求", "先解释这项怎么判断"].includes(q)));
  });
  await check("asking to explore roles cannot silently apply a model's guessed tier", async () => {
    output = { uncertain: false, matchedLevels: [3], position: 3, label: "需要硕士", explanation: "只凭专业推测为高学历档位" };
    const response = await route.POST(request({ ...base, userInput: "先了解可能的岗位方向" }));
    const { data } = await response.json(); assert.equal(data.uncertain, true); assert.equal(data.customLevel, undefined);
    assert.ok(!data.explanation.includes("推测为高学历"));
  });
  await check("model-provided leading shortcuts are replaced and valid clarification shortcuts remain", async () => {
    output = { uncertain: true, explanation: "你想先了解工作方向，还是已经有具体招聘要求？", quickReplies: ["偏「本科就够」", "居中「门槛不高/部分要求」", "想先了解工作内容"] };
    const { data } = await (await route.POST(request({ ...base, userInput: "还不知道具体岗位要求" }))).json();
    assert.ok(data.quickReplies.includes("想先了解工作内容"));
    assert.ok(data.quickReplies.every(reply => !helper.isLeadingTierReply(reply, levels)));
    output = { uncertain: true, explanation: "More context is needed", quickReplies: ["Closer to Bachelor", "Middle ground"] };
    const en = await (await route.POST(request({ ...base, locale: "en", sliderLabel: "Target role degree requirement", levels: ["Bachelor", "Low bar", "Some require master", "Master required"], userInput: "Explain possible job directions" }))).json();
    assert.ok(en.data.quickReplies.every(reply => !/closer to|middle ground/i.test(reply)));
    assert.match(en.data.explanation, /job description|listing/);
  });
  await check("real later personal details still place a tier and preserve the opening background", async () => {
    output = { uncertain: false, label: "岗位要求硕士", position: 2, matchedLevels: [2], explanation: "你提供的岗位要求包含硕士条件，可先按这一档对照。" };
    const history = [user(base.userInput), assistant("可以先了解方向"), user("想看测试验证"), assistant("具体岗位要求是什么？"), user("目前还在了解"), assistant("可以对照具体说明")];
    const { data } = await (await route.POST(request({ ...base, history, userInput: "我看到的目标岗位写明要求硕士" }))).json();
    assert.equal(data.uncertain, false); assert.deepEqual(data.customLevel.matchedLevels, [2]);
    assert.ok(data.customLevel.userInput.includes(base.userInput)); assert.ok(data.customLevel.userInput.includes("写明要求硕士"));
    const payload = JSON.parse(calls.at(-1).messages[1].content);
    assert.equal(payload.conversation.length, 6, "the server must not drop earlier turns at the old four-message cap");
  });
  await check("invalid placement remains uncertain, JSON fences/trailing comma parse and cache stays private", async () => {
    output = '```json\n{"uncertain":false,"label":"缺了位置",}\n```';
    assert.equal((await (await route.POST(request(base))).json()).data.uncertain, true);
    output = { uncertain: true, explanation: "想先了解方向，还是对照具体招聘要求？" };
    const cookieA = "vp_personal_context=" + "a".repeat(64), cookieB = "vp_personal_context=" + "b".repeat(64);
    const before = calls.length;
    const first = await route.POST(request(base, cookieA)); assert.equal(first.status, 200); assert.equal(first.headers.get("vary"), "Cookie");
    assert.equal((await route.POST(request(base, cookieA))).status, 200);
    assert.equal((await route.POST(request(base, cookieB))).status, 200);
    assert.equal(calls.length - before, 2, "reuse only within the same anonymous owner");
  });
  await check("bounded longer history fits the request and invalid requests spend no model calls", async () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "合成内容".repeat(55) }));
    const response = await route.POST(request({ ...base, history })); assert.equal(response.status, 200);
    const before = calls.length;
    assert.equal((await route.POST(request({ ...base, userInput: "x".repeat(241) }))).status, 400);
    assert.equal((await route.POST(request({ ...base, history: [user("x".repeat(17000))] }))).status, 413);
    assert.equal(calls.length, before);
  });
  console.log(`PASS ${count} Kanshan regressions; no real upstream used`);
})().catch(error => { console.error(error); process.exitCode = 1; });
