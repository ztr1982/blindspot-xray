// Deterministic offline AI reliability regressions: no real upstream, .env loading, or paid calls.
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
for (const ext of [".ts", ".tsx"]) {
  require.extensions[ext] = (mod, filename) => {
    mod._compile(
      ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      }).outputText,
      filename,
    );
  };
}
require.extensions[".css"] = (mod) => {
  mod.exports = {};
};

const { parseModelJson, repairJsonText } = require("../lib/llm-json.ts");
const {
  completeModelJson,
  completeModelText,
  createModelRun,
  ModelCallError,
  ModelSchemaError,
  modelEndpoint,
  streamModelText,
} = require("../lib/llm-transport.ts");
const { AI_DEADLINES } = require("../lib/llm-deadlines.ts");
const policy = require("../lib/xray-server-policy.ts");
const intent = require("../lib/xray-question-intent.ts");
const factBench = require("../lib/xray-fact-bench.ts");
const zhihu = require("../lib/zhihu.ts");
const preMortemLive = require("../lib/pre-mortem-live.ts");
const preMortemClient = require("../components/pre-mortem/pre-mortem-live.ts");
const journeyLive = require("../lib/decision-journey-live.ts");
const { NextRequest } = require("next/server");
const kanshanRoute = require("../app/api/xray/estimate-condition/route.ts");
const conclusionRoute = require("../app/api/conclusion/route.ts");
const situationRoute = require("../app/api/analyze-situation/route.ts");
const supplementRoute = require("../app/api/supplement-analysis/route.ts");

function streamFromChunks(chunks) {
  const encode = new TextEncoder();
  let idx = 0;
  return new ReadableStream({
    pull(controller) {
      if (idx >= chunks.length) {
        controller.close();
        return;
      }
      controller.enqueue(encode.encode(chunks[idx++]));
    },
  });
}

(async () => {
  const savedEnv = { ...process.env };
  const origFetch = global.fetch;
  const origWarn = console.warn;
  const origGlobalSearch = zhihu.searchGlobalAuthoritative;

  process.env.NODE_ENV = "development";
  for (const k of ["VERCEL", "VERCEL_ENV", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "LLM_FALLBACK_MODEL", "LLM_FALLBACK_BASE_URL", "LLM_FALLBACK_API_KEY"]) {
    delete process.env[k];
  }
  process.env.LLM_API_KEY = "synthetic-primary-key";
  process.env.LLM_BASE_URL = "https://primary.llm.invalid/v1";
  process.env.LLM_MODEL = "synthetic-model";
  process.env.DAILY_LIVE_LIMIT = "200";
  process.env.DAILY_MODEL_CALL_LIMIT = "200";
  process.env.IP_RATE_LIMIT = "1000";

  const logs = [];
  console.warn = (...args) => {
    logs.push(args.map((a) => String(a)).join(" "));
  };

  try {
    // 1) llm-json: quotes/braces preservation, comments, trailing commas, fences, truncation rejection
    {
      const quotedLiteral = '{"quote":"他写到：{别硬撑,}"/*注释*/, // 行内注释\n"arr":[1,2,],}';
      const repaired = repairJsonText(quotedLiteral);
      const parsed = JSON.parse(repaired);
      assert.equal(parsed.quote, "他写到：{别硬撑,}", "verbatim quotes and ',}' inside strings must never be altered");
      assert.deepEqual(parsed.arr, [1, 2]);

      const fenced = '说明文字：\n```json\n{"ok":true,"quote":"引文含\\"转义\\"与{花括号}"}\n```\n结束。';
      assert.deepEqual(parseModelJson(fenced), { ok: true, quote: '引文含"转义"与{花括号}' });
      assert.deepEqual(parseModelJson('前缀 [1, /* x */ 2,] 后缀'), [1, 2]);
      assert.throws(() => parseModelJson('{"a": "truncated'));
      assert.throws(() => parseModelJson('{"a": 1 /* unterminated'));
      assert.throws(() => parseModelJson("x".repeat(200), 100), /too large/);
      console.log("PASS 1: llm-json quotes/escapes/comments/fences/truncation");
    }

    // 2) modelEndpoint & unknown model options
    {
      assert.equal(modelEndpoint("https://example.com/v1"), "https://example.com/v1/chat/completions");
      assert.equal(modelEndpoint("https://example.com/v1/"), "https://example.com/v1/chat/completions");
      assert.equal(modelEndpoint("https://example.com/v1/chat/completions"), "https://example.com/v1/chat/completions");
      assert.equal(modelEndpoint("https://example.com/v1/chat/completions/"), "https://example.com/v1/chat/completions");
      assert.throws(() => modelEndpoint("https://user:pass@example.com/v1"), ModelCallError);
      assert.throws(() => modelEndpoint("not-a-url"), ModelCallError);
      console.log("PASS 2: modelEndpoint normalization and validation");
    }

    // 3) llm-transport: 503->200, Retry-After 429->200, 401/402/403 non-retryable, aborted non-retryable, fallback isolation
    {
      let calls = 0;
      global.fetch = async () => {
        calls++;
        if (calls === 1) return new Response("busy", { status: 503 });
        return Response.json({ choices: [{ message: { content: '{"ok":1}' } }] });
      };
      const res503 = await completeModelJson({
        run: createModelRun("test.503", 10000),
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 200,
      });
      assert.deepEqual(res503, { ok: 1 });
      assert.equal(calls, 2);

      calls = 0;
      global.fetch = async () => {
        calls++;
        if (calls === 1) return new Response("rate", { status: 429, headers: { "Retry-After": "1" } });
        return Response.json({ choices: [{ message: { content: '{"ok":429}' } }] });
      };
      const res429 = await completeModelJson({
        run: createModelRun("test.429", 10000),
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 200,
      });
      assert.deepEqual(res429, { ok: 429 });
      assert.equal(calls, 2);

      for (const badStatus of [401, 402, 403]) {
        calls = 0;
        global.fetch = async () => {
          calls++;
          return new Response("denied", { status: badStatus });
        };
        await assert.rejects(
          completeModelJson({ run: createModelRun("test." + badStatus, 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 100 }),
          (e) => e instanceof ModelCallError && e.status === badStatus,
        );
        assert.equal(calls, 1, `HTTP ${badStatus} must not retry`);
      }

      calls = 0;
      const ac = new AbortController();
      ac.abort();
      global.fetch = async () => { calls++; return Response.json({}); };
      await assert.rejects(
        completeModelText({ run: createModelRun("test.aborted", 10000, ac.signal), messages: [{ role: "user", content: "hi" }], maxTokens: 100 }),
        (e) => e instanceof ModelCallError && e.code === "MODEL_ABORTED",
      );
      assert.equal(calls, 0);

      // Network + schema retry together never exceed maxAttempts=2
      calls = 0;
      global.fetch = async () => {
        calls++;
        if (calls === 1) throw new Error("socket reset");
        return Response.json({ choices: [{ message: { content: "not json" } }] });
      };
      await assert.rejects(
        completeModelJson({ run: createModelRun("test.cap2", 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 100 }),
        ModelCallError,
      );
      assert.equal(calls, 2, "network + schema retry combined must not exceed 2 real attempts");

      // Cross-origin fallback without separate key NEVER sends primary key to foreign origin
      process.env.LLM_FALLBACK_MODEL = "fallback-model";
      process.env.LLM_FALLBACK_BASE_URL = "https://foreign.llm.invalid/v1";
      delete process.env.LLM_FALLBACK_API_KEY;
      const seenReq = [];
      global.fetch = async (url, init) => {
        seenReq.push({ url: String(url), auth: init.headers.Authorization, body: JSON.parse(init.body) });
        if (seenReq.length === 1) return new Response("err", { status: 503 });
        return Response.json({ choices: [{ message: { content: '{"safe":true}' } }] });
      };
      await completeModelJson({ run: createModelRun("test.cross-origin", 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 100 });
      assert.equal(seenReq.length, 2);
      assert.equal(seenReq[1].url, "https://primary.llm.invalid/v1/chat/completions", "cross-origin fallback without dedicated key must fall back to primary origin");
      assert.equal(seenReq[1].auth, "Bearer synthetic-primary-key");
      assert.equal(seenReq[1].body.thinking, undefined, "non-DeepSeek model must not inject supplier params");

      // With dedicated fallback API key, cross-origin switches cleanly on attempt 2
      process.env.LLM_FALLBACK_API_KEY = "synthetic-foreign-key";
      seenReq.length = 0;
      await completeModelJson({ run: createModelRun("test.cross-origin-keyed", 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 100 });
      assert.equal(seenReq[1].url, "https://foreign.llm.invalid/v1/chat/completions");
      assert.equal(seenReq[1].auth, "Bearer synthetic-foreign-key");
      delete process.env.LLM_FALLBACK_MODEL;
      delete process.env.LLM_FALLBACK_BASE_URL;
      delete process.env.LLM_FALLBACK_API_KEY;
      console.log("PASS 3: llm-transport retries, status rules, abort, cap=2, fallback isolation");
    }

    // 4) SSE framing without header, split chunks, EOF tail without newline, [DONE], empty delta + message, length truncation, partial stream no replay
    {
      const chunk1Full = "data: " + JSON.stringify({ choices: [{ delta: {}, message: { content: '{"v":"ok"' } }] }) + "\n";
      const splitAt = 2;
      global.fetch = async () =>
        new Response(
          streamFromChunks([
            chunk1Full.slice(0, splitAt),
            chunk1Full.slice(splitAt),
            "data: " + JSON.stringify({ choices: [{ delta: { content: ',"fin":true}' } }] }), // NO trailing newline -> EOF flush!
          ]),
          { status: 200, headers: { "content-type": "application/octet-stream" } }, // omitted text/event-stream!
        );
      const runSse = createModelRun("test.sse", 10000);
      const rawSse = await completeModelText({ run: runSse, messages: [{ role: "user", content: "hi" }], maxTokens: 200, stream: true });
      assert.deepEqual(parseModelJson(rawSse), { v: "ok", fin: true });

      // Partial stream emitted=true fails mid-stream -> must NOT replay from attempt 2
      let partialCalls = 0;
      let yieldedChunks = [];
      global.fetch = async () => {
        partialCalls++;
        let step = 0;
        return new Response(
          new ReadableStream({
            pull(c) {
              if (step++ === 0) {
                c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"{\\"part\\":1"}}]}\n'));
              } else {
                c.error(new Error("mid-stream disconnect"));
              }
            },
          }),
          { status: 200, headers: { "content-type": "text/event-stream" } },
        );
      };
      await assert.rejects(
        (async () => {
          for await (const chunk of streamModelText({ run: createModelRun("test.partial", 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 200, stream: true })) {
            yieldedChunks.push(chunk);
          }
        })(),
      );
      assert.ok(yieldedChunks.length > 0, "consumer must observe yielded partial delta first");
      assert.equal(partialCalls, 1, "partial stream already emitted tokens must not replay");

      // finish_reason=length truncated JSON records MODEL_OUTPUT_TRUNCATED
      const truncRun = createModelRun("test.trunc", 10000);
      global.fetch = async () =>
        new Response(
          streamFromChunks([
            'data: {"choices":[{"delta":{"content":"{\\"incomplete\\":true"},"finish_reason":"length"}]}\n',
            'data: [DONE]\n',
          ]),
          { status: 200, headers: { "content-type": "text/event-stream" } },
        );
      await assert.rejects(
        completeModelJson({ run: truncRun, messages: [{ role: "user", content: "hi" }], maxTokens: 200, stream: true }),
        (e) => e instanceof ModelCallError && e.code === "MODEL_OUTPUT_TRUNCATED",
      );
      console.log("PASS 4: SSE missing media-type, chunk split, EOF tail, DONE, empty delta+message, no partial replay, length truncation");
    }

    // 5) ServerPolicyError NEVER retries and daily model budget counts retries
    {
      const savedModelLimit = process.env.DAILY_MODEL_CALL_LIMIT;
      const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
      const budgetKey = "model-budget:" + day;
      const store = globalThis.prismStore;
      const usedBefore = store && store.get(budgetKey) ? Number(store.get(budgetKey).value || 0) : 0;
      process.env.DAILY_MODEL_CALL_LIMIT = String(usedBefore + 1);
      let calls = 0;
      global.fetch = async () => {
        calls++;
        return new Response("busy", { status: 503 });
      };
      await assert.rejects(
        completeModelJson({ run: createModelRun("test.budget", 10000), messages: [{ role: "user", content: "hi" }], maxTokens: 100 }),
        (e) => e instanceof policy.ServerPolicyError && e.code === "MODEL_DAILY_LIMIT",
      );
      assert.equal(calls, 1, "exhausted model budget stops retry without second fetch");
      process.env.DAILY_MODEL_CALL_LIMIT = savedModelLimit;
      console.log("PASS 5: ServerPolicyError never retried and retries count against budget");
    }

    // 6) Domain wiring + negative cache: xray-question-intent
    {
      let calls = 0;
      const q = "猫经常半夜叫是什么原因";
      global.fetch = async () => {
        calls++;
        return new Response("err", { status: 503 });
      };
      const fallback = await intent.prepareXRayQuestion(q, "zh");
      assert.deepEqual(fallback, { kind: "decision", query: q });
      assert.equal(calls, 2, "intent classifier must retry transient 503 once via shared run");

      // Next request after upstream recovers MUST NOT hit stale 30-min cache!
      calls = 0;
      global.fetch = async () => {
        calls++;
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                isDecision: false,
                reason: "转为具体应对做法",
                keywords: ["半夜"],
                question: "猫咪半夜总叫该如何解决",
              }),
            },
          }],
        });
      };
      const recovered = await intent.prepareXRayQuestion(q, "zh");
      assert.equal(recovered.kind, "suggestion");
      assert.equal(calls, 1, "transient classifier fallback must NOT be cached across requests");
      console.log("PASS 6: xray-question-intent transient retry & negative-cache bypass");
    }

    // 7) Domain wiring + negative cache: xray-fact-bench sources_only never cached
    {
      zhihu.searchGlobalAuthoritative = async () => [
        {
          id: "ext_1",
          title: "权威资料",
          summary: "2026年官方通告显示相关标准保持一致，建议结合真实场景核对。",
          url: "https://www.moe.gov.cn/2026.html",
          host: "www.moe.gov.cn",
          sourceCategory: "official",
          authorityLevel: 5,
          editTime: 1770000000,
          publishedLabel: "2026-02",
        },
      ];
      let llmCalls = 0;
      global.fetch = async () => {
        llmCalls++;
        return new Response("err", { status: 503 });
      };
      const nodes = [{ id: "n1", shortClaim: "相关标准保持一致" }];
      const first = await factBench.runFactBench({ question: "负缓存防冻结测试题目", locale: "zh", nodes });
      assert.equal(first.status, "sources_only");
      assert.equal(llmCalls, 2);

      llmCalls = 0;
      global.fetch = async () => {
        llmCalls++;
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                nodeChecks: [{
                  nodeId: "n1",
                  verdictType: "corroborated",
                  externalSourceId: "ext_1",
                  externalQuote: "2026年官方通告显示相关标准保持一致，建议结合真实场景核对。",
                  comparisonNote: "官方资料与该回答结论一致。",
                  followUpPrompt: "这项标准适用哪些前提？",
                }],
              }),
            },
          }],
        });
      };
      const second = await factBench.runFactBench({ question: "负缓存防冻结测试题目", locale: "zh", nodes });
      assert.equal(second.status, "ready");
      assert.equal(llmCalls, 1, "sources_only transient failure must not poison 30-min fact-bench cache");
      console.log("PASS 7: xray-fact-bench recovery & sources_only non-caching");
    }

    // 8) Kanshan estimate-condition transient 503 recovery
    {
      let kCalls = 0;
      global.fetch = async () => {
        kCalls++;
        if (kCalls === 1) return new Response("err", { status: 503 });
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                uncertain: true,
                explanation: "你可以先说明想了解哪个具体行业方向，便于缩小对应要求范围？",
                quickReplies: ["想了解具体企业招聘要求", "还没确定目标岗位"],
              }),
            },
          }],
        });
      };
      const req = new NextRequest("http://localhost:3010/api/xray/estimate-condition", {
        method: "POST",
        headers: {
          origin: "http://localhost:3010",
          host: "localhost:3010",
          "content-type": "application/json",
          cookie: "vp_personal_context=" + "a".repeat(64),
        },
        body: JSON.stringify({
          question: "恢复测试：专业与就业",
          sliderLabel: "学历门槛",
          sliderKind: "range",
          levels: ["本科就够", "门槛不高", "部分要求硕士", "硬性硕士起步"],
          userInput: "我是应用化学专业，不太确定能做什么工作",
          locale: "zh",
        }),
      });
      const resp = await kanshanRoute.POST(req);
      assert.equal(resp.status, 200);
      const body = await resp.json();
      assert.equal(body.data.uncertain, true);
      assert.equal(kCalls, 2);
      console.log("PASS 8: estimate-condition recovers transient 503 via unified transport");
    }

    // 9) Pre-mortem deadlines alignment + checkup repair + honest origin='local' + journey 0-station complete-stream repair
    {
      assert.equal(preMortemClient.CHECKUP_TIMEOUT_MS, AI_DEADLINES.checkupClient);
      assert.equal(AI_DEADLINES.checkupClient, 40000);
      assert.equal(AI_DEADLINES.checkupServer, 30000);

      let cCalls = 0;
      global.fetch = async () => {
        cCalls++;
        return Response.json({
          choices: [{ message: { content: JSON.stringify({ questions: [{ axis: "bad", prompt: "不完整", options: [] }], closers: {}, branches: [] }) } }],
        });
      };
      const degradedCheckup = await preMortemLive.generateCheckupQuestions({
        decision: "要不要转行做自由职业",
        locale: "zh",
        family: "resource",
        sessionId: "sess-core-rep",
      });
      assert.equal(cCalls, 2, "broken core checkup triggers 1 schema-repair retry inside same ModelRun");
      assert.equal(degradedCheckup.origin, "local", "all-core-replaced fallback must NOT pretend origin='model'");
      assert.equal(degradedCheckup.repaired, true);

      const abroadDecision = "大学生要不要留学？";
      cCalls = 0;
      const abroadFallback = await preMortemLive.generateCheckupQuestions({
        decision: abroadDecision, locale: "zh", family: "resource", sessionId: "abroad-repair",
      });
      assert.equal(cCalls, 2, "留学题结构修复仍遵守原有两次调用上限");
      assert.equal(abroadFallback.origin, "local");
      assert.match(abroadFallback.questions[0].prompt, /留学.*费用/);
      assert.match(abroadFallback.questions[1].prompt, /目标项目.*申请/);
      cCalls = 0;
      global.fetch = async (_url, init) => {
        cCalls++;
        const sent = JSON.parse(init.body);
        const question = sent.messages.find(m => m.role === "user");
        assert.equal(JSON.parse(question.content).decision, abroadDecision, "发送模型的用户题目不可截成残句");
        assert.match(sent.messages[0].content, /分类仅供路由/);
        return Response.json({ choices: [{ message: { content: JSON.stringify({
          questions: abroadFallback.questions.map(q => ({ ...q,
            prompt: q.axis === "readiness" ? "你对留学项目的语言与申请条件核对到哪一步？" : q.prompt,
          })),
          closers: abroadFallback.closers,
          voices: abroadFallback.voices,
          branches: abroadFallback.branchChoices,
        }) } }] });
      };
      const abroadModel = await preMortemLive.generateCheckupQuestions({
        decision: abroadDecision, locale: "zh", family: "resource", sessionId: "abroad-model",
      });
      assert.equal(cCalls, 1, "合法留学模型题包必须一次保留，不增加模板替换或重试");
      assert.equal(abroadModel.origin, "model");
      assert.equal(abroadModel.questions[1].prompt, "你对留学项目的语言与申请条件核对到哪一步？");

      // A transport failure and a browser timeout use precisely the same local material.
      const { buildLiveCheckupFallback } = require("../components/pre-mortem/checkup-tailor.ts");
      const decisions = ["高考考差了要不要复读", "两所大学如何择校", "要不要读博", "要不要报名雅思培训班", "毕业第一份工作怎么选", "要不要搬出去独居", "要不要生孩子", "要不要照顾老人", "考公、考研还是找工作", "新颖的自由选择"];
      for (const locale of ["zh", "en"]) {
        for (const decision of decisions) {
          let calls = 0;
          global.fetch = async () => { calls++; return Response.json({ error: "synthetic" }, { status: 401 }); };
          const result = await preMortemLive.generateCheckupQuestions({ decision, locale, family: "general", sessionId: "parity" });
          const expected = buildLiveCheckupFallback(decision, locale, "parity");
          assert.equal(calls, 1, "鉴权失败不盲目重试");
          assert.equal(result.origin, "local");
          assert.equal(result.family, expected.family);
          assert.deepEqual(result.questions, expected.questions);
          assert.deepEqual(result.closers, expected.closers);
          assert.deepEqual(result.branchChoices, expected.branchChoices);
          assert.deepEqual(result.voices, expected.voices);
        }
      }
      for (const [decision, domain] of [["高考考差了要不要复读", "exam_retry"], ["要不要报名雅思培训班", "training_course"]]) {
        let calls = 0;
        const material = buildLiveCheckupFallback(decision, "zh", "model-normal");
        global.fetch = async (_url, init) => {
          calls++;
          const sent = JSON.parse(init.body), user = JSON.parse(sent.messages.find(m => m.role === "user").content);
          assert.equal(user.decision, decision);
          assert.equal(user.topicHints.domain, domain);
          return Response.json({ choices: [{ message: { content: JSON.stringify({ questions: material.questions, closers: material.closers, voices: material.voices, branches: material.branchChoices }) } }] });
        };
        const result = await preMortemLive.generateCheckupQuestions({ decision, locale: "zh", family: "general", sessionId: "model-normal" });
        assert.equal(result.origin, "model");
        assert.equal(calls, 1, "新增场景不应增加额外分类调用或强制替换正常生成");
        assert.deepEqual(result.questions.map(q => q.prompt), material.questions.map(q => q.prompt));
      }

      // Journey stream returning complete text with 0 valid stations retries once inside shared ModelRun and recovers
      const qQuote = "先拿周末接小单测试市场真实反馈，比直接裸辞稳妥得多。";
      const qQuote2 = "留出半年以上应急储备再离开原岗位，不容易在三个月后陷入焦虑。";
      const qQuote3 = "白天保留固定进账的同时摸清行业真门槛，谈判底气完全不同。";
      const cat = {
        "answer:s1": {
          sourceId: "answer:s1",
          url: "https://www.zhihu.com/question/1/answer/1",
          authorName: "测试答主",
          voteupCount: 10,
          summary: `${qQuote}${qQuote2}${qQuote3}`,
          comments: [],
        },
      };
      const validStation = {
        id: "live-a-s1",
        timeLabel: "起步 1-2 月",
        situation: "没有提前摸底直接断薪，存款消耗往往快过回音速度。",
        risk: { label: "没摸底先断掉退路" },
        evidence: [{ sourceId: "answer:s1", quote: qQuote }],
        options: [
          { id: "o1", label: "先用周末试接小单", sourceId: "answer:s1", quote: qQuote, defuses: true, reason: "低成本试错", payoff: "保留现有底盘的同时验证需求", branchText: "头几周辛苦些，却把直接断流的风险挡在门外。", chipDelta: { window: 1 } },
          { id: "o2", label: "攒够半年储备再辞", sourceId: "answer:s1", quote: qQuote2, defuses: true, reason: "先建现金垫层", payoff: "谈下家或空窗期心态更有余地", branchText: "手头留足垫层后，不至于急着随便接盘。", chipDelta: { runway: 1 } },
          { id: "o3", label: "先在职摸清门槛", sourceId: "answer:s1", quote: qQuote3, defuses: true, reason: "不丢议价筹码", payoff: "保住进账同时看清真实行情", branchText: "带着在职底气去谈，不容易被压价。", chipDelta: { window: 1 } },
        ],
      };
      const validStation2 = { ...validStation, id: "live-a-s2", timeLabel: "推进第 3 月" };
      let jCalls = 0;
      global.fetch = async () => {
        jCalls++;
        if (jCalls === 1) {
          // Stream ends cleanly [DONE] but yields 0 valid stations (unquoted bad station)
          return new Response(
            streamFromChunks(['data: {"choices":[{"delta":{"content":"{\\"id\\":\\"bad\\",\\"timeLabel\\":\\"x\\",\\"situation\\":\\"bad\\",\\"risk\\":{\\"label\\":\\"bad\\"},\\"evidence\\":[],\\"options\\":[]}"}}]}\ndata: [DONE]\n']),
            { status: 200, headers: { "content-type": "text/event-stream" } },
          );
        }
        return new Response(
          streamFromChunks([
            `data: {"choices":[{"delta":{"content":${JSON.stringify(JSON.stringify(validStation) + "\n")}}}]}\n`,
            `data: {"choices":[{"delta":{"content":${JSON.stringify(JSON.stringify(validStation2) + "\n")}}}]}\n`,
            "data: [DONE]\n",
          ]),
          { status: 200, headers: { "content-type": "text/event-stream" } },
        );
      };
      const events = [];
      for await (const ev of journeyLive.generateJourneyEvents({
        request: {
          mode: "journey",
          schemaVersion: 1,
          sessionId: "sess-rel",
          requestId: "req-rel",
          decision: "要不要转行做自由职业",
          contentLocale: "zh",
          family: "resource",
          q1: { prompt: "储备", option: "一般", optionId: "o1", index: 1, polarity: "mid" },
          q2: { prompt: "现状", option: "还在考虑", optionId: "o1", index: 1, polarity: "mid" },
        },
        catalog: cat,
        modelSources: [{ sourceId: "answer:s1", text: cat["answer:s1"].summary }],
        candidates: [{ sourceId: "answer:s1", url: cat["answer:s1"].url, summary: cat["answer:s1"].summary, authorName: "测试答主", voteupCount: 10, comments: [], questionId: "1" }],
        stoppedBy: null,
        signal: new AbortController().signal,
        deadline: Date.now() + 20000,
        degradations: [],
      })) {
        events.push(ev);
      }
      const ready = events.find((e) => e.type === "ready");
      assert.ok(ready && ready.bundle.stations.length >= 2, "complete stream with 0 valid stations recovers cleanly");
      assert.equal(jCalls, 2);

      // evaluateCustomMoveLive recovers from transient 503 via unified ModelRun
      let customCalls = 0;
      global.fetch = async () => {
        customCalls++;
        if (customCalls === 1) return new Response("err", { status: 503 });
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                customLabel: "先接周末小单测试",
                sourceId: "answer:s1",
                quote: qQuote,
                defuses: true,
                reason: "低成本验证真实反馈",
                payoff: "守住原有底盘的同时看清真伪需求",
                branchText: "头两周辛苦些，却把直接断流风险挡在门外。",
                chipDelta: { window: 1 },
                nextStationId: "live-a-s2",
              }),
            },
          }],
        });
      };
      const customEval = await journeyLive.evaluateCustomMoveLive({
        decision: "要不要转行做自由职业",
        family: "resource",
        contentLocale: "zh",
        stationTimeLabel: "起步期",
        stationSituation: "直接裸辞断薪",
        stationRisk: "现金消耗过快",
        customText: "先在周末接小单试水",
        currentChips: { runway: "tight", window: "tight", stamina: "wide" },
        availableNextStations: [{ id: "live-a-s2", timeLabel: "推进期", situation: "进账波动" }],
        clientCatalog: cat,
        signal: new AbortController().signal,
      });
      assert.equal(customCalls, 2);
      assert.equal(customEval.source.quote, qQuote);
      assert.equal(customEval.chipDelta.window, 1);

      // generateNextLiveStation recovers from transient 503 via unified ModelRun
      let stepCalls = 0;
      global.fetch = async () => {
        stepCalls++;
        if (stepCalls === 1) return new Response("err", { status: 503 });
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify(validStation2),
            },
          }],
        });
      };
      const dynStation = await journeyLive.generateNextLiveStation({
        decision: "要不要转行做自由职业",
        family: "resource",
        contentLocale: "zh",
        stepIndex: 2,
        priorVisits: [{ stationId: "live-a-s1", timeLabel: "起步", choiceLabel: "试水" }],
        lastChoiceLabel: "先用周末试接小单",
        currentChips: { runway: "tight", window: "wide", stamina: "wide" },
        flags: [],
        clientCatalog: cat,
        signal: new AbortController().signal,
      });
      assert.equal(stepCalls, 2);
      assert.ok(dynStation && dynStation.id === "live-a-s2");

      // Frontend DecisionJourney & XRaySandbox alignment contracts
      const djSrc = fs.readFileSync(path.join(root, "components/pre-mortem/DecisionJourney.tsx"), "utf8");
      assert.ok(djSrc.includes("AI_DEADLINES.liveStepClient"), "DecisionJourney must coordinate timeout via AI_DEADLINES.liveStepClient");
      const sandboxSrc = fs.readFileSync(path.join(root, "components/xray/XRaySandbox.tsx"), "utf8");
      assert.ok(sandboxSrc.includes('json.data.status !== "sources_only"'), "XRaySandbox client cache must skip transient sources_only");

      // Exercise the actual custom-submit callback without a browser or invented source data.
      {
        const vm = require("node:vm"), file = path.join(root, "components/pre-mortem/DecisionJourney.tsx");
        const source = fs.readFileSync(file, "utf8"), tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
        let callback;
        function find(node) {
          if (ts.isVariableDeclaration(node) && node.name.getText(tree) === "handleSubmitCustom") callback = node.initializer.arguments[0];
          ts.forEachChild(node, find);
        }
        find(tree); assert.ok(callback);
        for (const locale of ["zh", "en"]) {
          const errors = [], actions = [], busy = [], draft = "先核对条件再改变计划";
          const submit = vm.runInNewContext(ts.transpileModule(`(${callback.getText(tree)})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, {
            stateRef: { current: { phase: "await_choice", chips: {}, flags: [] } }, station: { id: "custom-test", mode: "choice" },
            customText: draft, customSubmitting: false, uiLocale: locale, locale, firstPart: {}, activeBundleRef: { current: {} },
            onEvaluateCustomMove: async () => { throw new Error("synthetic-network"); },
            setCustomError: value => errors.push(value), setCustomSubmitting: value => busy.push(value), dispatch: value => actions.push(value),
            maybeScheduleLiveNextStep: () => { throw new Error("failed evaluation must not start continuation"); }, identity: () => ({}),
          });
          await submit({ preventDefault() {} });
          assert.equal(actions.length, 0, "请求失败不能给自定义打算挂上无关摘要并推进");
          assert.match(errors.at(-1), locale === "zh" ? /内容已保留/ : /text is saved/);
          assert.deepEqual(busy, [true, false]);
        }
      }
      // Run the real prefetch hook with minimal hook state and synthetic SSE boundaries.
      {
        const load = Module._load;
        let values;
        const fakeReact = {
          useCallback: fn => fn, useEffect() {}, useRef: value => ({ current: value }),
          useState: value => { const i = values.length; values.push(value); return [value, next => { values[i] = typeof next === "function" ? next(values[i]) : next; }]; },
        };
        Module._load = function(id, ...args) { return id === "react" ? fakeReact : load.call(this, id, ...args); };
        let useJourneyPrefetch;
        try { ({ useJourneyPrefetch } = require("../components/pre-mortem/useJourneyPrefetch.ts")); }
        finally { Module._load = load; }
        const engine = require("../components/pre-mortem/journey-engine.ts"), authored = require("../components/pre-mortem/journey-content.ts");
        const fixture = engine.materializeFlagshipJourney("kaoyan_2026", "zh", { sessionId: "keep-partial" }, authored.JOURNEY_SOURCE_CATALOG).value;
        for (const mode of ["late-error", "oversized-tail", "no-usable-content"]) {
          values = [];
          global.fetch = async (_url, init) => {
            const req = JSON.parse(init.body);
            const event = (data, seq) => `data: ${JSON.stringify({ schemaVersion: 1, sessionId: req.sessionId, requestId: req.requestId, contentLocale: "zh", seq, ...data })}\n\n`;
            const bundle = { ...fixture, sourceCatalog: undefined, quality: "partial", origin: "live", sessionId: req.sessionId, requestId: req.requestId };
            const prefix = mode === "no-usable-content" ? "" : event({ type: "fallback_ready", bundle }, 1);
            const tail = mode === "oversized-tail" ? `data: ${"x".repeat(require("../components/pre-mortem/journey-schema.ts").JOURNEY_CONSTANTS.MAX_EVENT_BYTES + 1)}\n\n` : event({ type: "error", code: "NETWORK" }, 2);
            return new Response(prefix + tail, { headers: { "content-type": "text/event-stream" } });
          };
          const hook = useJourneyPrefetch();
          try {
            const answer = { prompt: "目前情况", optionId: "o1", option: "暂未核对", index: 0, polarity: "low" };
            hook.start({ sessionId: "keep-partial", decision: "考研还是工作", family: "resource", contentLocale: "zh", q1: answer, q2: answer, chosenBranch: "a" });
            hook.requestContinue({ sessionId: "keep-partial", chosenBranch: "a" });
            for (let i = 0; i < 60 && !["ready", "error", "insufficient"].includes(values[0]); i++) await new Promise(setImmediate);
            if (mode === "no-usable-content") {
              assert.equal(values[0], "error"); assert.equal(values[3], null);
            } else {
              assert.equal(values[0], "ready", mode + " must keep a validated bundle");
              assert.ok(values[3]?.stations.length > 0, "继续请求应锁定已核验内容");
              assert.equal(values[3].quality, "partial", "保留不等于伪装为完整生成");
            }
          } finally { hook.cancel(); }
        }
      }

      console.log("PASS 9: checkup repair/honest origin + journey 0-station / custom / next-step recovery & UI timer/cache alignment");
    }

    // 10) Legacy routes propagate ServerPolicyError instead of swallowing to local fallback 200, and mark fallback header on real LLM failure
    {
      const savedAnalysisLimit = process.env.DAILY_LIVE_LIMIT;
      const postLegacy = (handler, bodyObj, ipTag) =>
        handler.POST(
          new NextRequest("http://localhost:3010/api/test", {
            method: "POST",
            headers: {
              origin: "http://localhost:3010",
              host: "localhost:3010",
              "content-type": "application/json",
              "x-forwarded-for": ipTag,
            },
            body: JSON.stringify(bodyObj),
          }),
        );

      const situationBody = {
        questionTitle: "测试决定",
        questionType: "decision",
        dimensionId: "budget",
        dimensionName: "预算",
        userText: "手里有半年储备，暂时不想大额借贷",
        options: [{ value: "mid", label: "中等缓冲" }],
        cards: [{ id: "c1", claim: "先攒够储备", summary: "先存钱再走更稳妥。", tags: [] }],
      };
      const conclusionBody = {
        questionTitle: "测试决定",
        questionType: "decision",
        selectedConditions: [{ dimName: "预算", label: "中等缓冲" }],
        matched: [{ claim: "先存钱", matchedPoints: ["有缓冲"], summary: "先存钱" }],
        conflicted: [],
        blindSpots: ["时间投入"],
      };
      const supplementBody = {
        questionTitle: "测试决定",
        questionType: "decision",
        cardClaim: "先存钱",
        cardSummary: "先存钱再做下一步。",
        cardTags: [],
        targetDimensions: [{ dimId: "time", dimName: "时间", userCondition: "每周10小时" }],
        allUserConditions: [],
      };

      // Exhausted model budget inside LLM call must surface ServerPolicyError 429 (NOT 200 fallback!)
      const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
      const budgetKey = "model-budget:" + day;
      const store = globalThis.prismStore;
      if (store) {
        store.set(budgetKey, { value: JSON.stringify(50), expiresAt: Date.now() + 60_000 });
      }
      process.env.DAILY_MODEL_CALL_LIMIT = "10";
      for (const [label, mod, bodyObj] of [
        ["conclusion", conclusionRoute, conclusionBody],
        ["analyze-situation", situationRoute, situationBody],
        ["supplement-analysis", supplementRoute, supplementBody],
      ]) {
        const res = await postLegacy(mod, bodyObj, "10.0.0.1");
        assert.equal(res.status, 429, `${label} must return explicit 429 when model daily budget is exhausted`);
      }

      // Transient 503 exhaustion with budget available falls back to 200 + explicit X-AI-Fallback-Reason header
      process.env.DAILY_MODEL_CALL_LIMIT = "200";
      global.fetch = async () => new Response("down", { status: 503 });
      for (const [label, mod, bodyObj] of [
        ["conclusion", conclusionRoute, conclusionBody],
        ["analyze-situation", situationRoute, situationBody],
        ["supplement-analysis", supplementRoute, supplementBody],
      ]) {
        const res = await postLegacy(mod, bodyObj, "10.0.0.2");
        assert.equal(res.status, 200, `${label} degrades smoothly to local fallback after retry exhaustion`);
        assert.ok(res.headers.get("X-AI-Fallback-Reason"), `${label} exposes non-breaking X-AI-Fallback-Reason header`);
      }
      process.env.DAILY_LIVE_LIMIT = savedAnalysisLimit;
      console.log("PASS 10: legacy routes surface ServerPolicyError 429 and annotate fallback reason");
    }

    // Security sanity check on diagnostics: never print API keys or secret strings in logs
    assert.ok(
      logs.every((line) => !line.includes("synthetic-primary-key") && !line.includes("synthetic-foreign-key")),
      "diagnostic logs must never leak API credentials",
    );
    console.log("PASS all 10 AI reliability test groups (offline synthetic doubles; no real upstream called).");
  } finally {
    console.warn = origWarn;
    global.fetch = origFetch;
    zhihu.searchGlobalAuthoritative = origGlobalSearch;
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
