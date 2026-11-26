const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename);
};
const { validateQuestionPreparation, prepareXRayQuestion } = require("../lib/xray-question-intent.ts");
const query = "Python为什么运行慢";
const raw = {
  isDecision: false,
  reason: "换成比较具体优化方法的问题。",
  keywords: ["Python"],
  question: "Python程序运行慢该如何优化",
};
const result = validateQuestionPreparation(query, raw);
assert.equal(result.kind, "suggestion");
assert.equal(result.query, query);
assert.equal(result.question, raw.question);
assert.ok(!("questions" in result));
assert.deepEqual(validateQuestionPreparation("大一应不应该进入实验室", { isDecision: true }), { kind: "decision", query: "大一应不应该进入实验室" });
assert.deepEqual(validateQuestionPreparation("长期熬夜有什么补救方法", { isDecision: true }), { kind: "decision", query: "长期熬夜有什么补救方法" });
assert.throws(() => validateQuestionPreparation(query, { ...raw, questions: [raw.question] }), /one action question/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, question: [raw.question] }), /one action question/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, question: "要不要购买新手机？" }), /related action question/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, question: "Python的历史是什么？" }), /related action question/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, question: "Python如何优化" + "方案".repeat(40) }), /related action question/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, keywords: ["完全无关"] }), /Topic keywords/);
assert.throws(() => validateQuestionPreparation(query, { ...raw, keywords: ["??"] }), /Topic keywords/);
assert.throws(() => validateQuestionPreparation(query, { isDecision: "false" }), /question type/);
const health = validateQuestionPreparation("长期熬夜吃补剂有用吗", {
  isDecision: false, keywords: ["熬夜"], question: "长期熬夜有什么补救方法",
});
assert.equal(health.question, "长期熬夜有什么补救方法");

(async () => {
  const saved = Object.fromEntries(["LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"].map((key) => [key, process.env[key]]));
  const originalFetch = global.fetch;
  let calls = 0;
  try {
    delete process.env.LLM_API_KEY;
    await assert.rejects(prepareXRayQuestion("缺少配置时的问题"), (error) => error.code === "MODEL_NOT_CONFIGURED");
    process.env.LLM_API_KEY = "test-only-token";
    process.env.LLM_BASE_URL = "https://model.example/v1";
    process.env.LLM_MODEL = "test-model";
    global.fetch = async () => {
      calls++;
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(raw) } }] }), { status: 200 });
    };
    const [first, duplicate] = await Promise.all([prepareXRayQuestion(query), prepareXRayQuestion(query)]);
    assert.deepEqual(first, duplicate);
    assert.equal(calls, 1);
    assert.equal(first.kind, "suggestion");
    await prepareXRayQuestion(query);
    assert.equal(calls, 1);
    const confirmed = await prepareXRayQuestion(first.question);
    assert.equal(confirmed.kind, "decision");
    assert.equal(confirmed.query, first.question);
    assert.equal(calls, 1);
    global.fetch = async () => {
      calls++;
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"isDecision":true}' } }] }), { status: 200 });
    };
    assert.equal((await prepareXRayQuestion("长期熬夜有什么补救方法")).kind, "decision");
    assert.equal(calls, 1, "action questions must bypass classification");
    global.fetch = async () => { throw new Error("classifier offline"); };
    const shoes = await prepareXRayQuestion("我应该选择哪一双足球鞋");
    assert.equal(shoes.kind, "decision");
    assert.equal(shoes.query, "我应该选择哪一双足球鞋");
    const linked = await prepareXRayQuestion("https://www.zhihu.com/question/123456");
    assert.equal(linked.kind, "decision", "linked retrieval must stay inside budgeted analysis");
    const fallback = await prepareXRayQuestion("宇宙为什么如此辽阔");
    assert.equal(fallback.kind, "decision", "classifier failure must not block analysis");
    assert.equal(fallback.query, "宇宙为什么如此辽阔");
  } finally {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
  console.log("PASS: one concise related rewrite, action-method questions, removed multi-choice format, explicit confirmation, old-cache isolation, concurrency, and configuration errors.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
