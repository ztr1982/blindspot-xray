// Offline: exercise the actual classifier, route, client and entry handlers. No paid calls.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (id, parent, ...rest) {
  return resolve.call(this, id.startsWith("@/") ? path.join(root, id.slice(2)) : id, parent, ...rest);
};
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, file);
require.extensions[".css"] = (mod) => { mod.exports = {}; };

const { InputFitClient } = require("../components/pre-mortem/input-fit-client.ts");
const { readInputFit, inputFitCopy } = require("../components/pre-mortem/checkup-input-fit.ts");
const { classifyCheckupInput } = require("../lib/checkup-input-fit.ts");
const policy = require("../lib/xray-server-policy.ts");
const guard = require("../lib/api-guard.ts");
const { NextRequest } = require("next/server");
const route = require("../app/api/xray/pre-mortem/route.ts");
const { AI_DEADLINES } = require("../lib/llm-deadlines.ts");
const flush = async () => { for (let i = 0; i < 24; i++) await Promise.resolve(); };
const fitResponse = (classification) => Response.json({ kind: "input_fit", classification });
const envelope = (text) => Response.json({ choices: [{ message: { content: text } }] });
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

async function clock(test) {
  const old = [Date.now, global.setTimeout, global.clearTimeout];
  let now = 100000, id = 0;
  const timers = new Map();
  Date.now = () => now;
  global.setTimeout = (fn, ms) => { timers.set(++id, { fn, at: now + ms }); return id; };
  global.clearTimeout = (id) => timers.delete(id);
  try {
    await test(async (ms) => {
      now += ms;
      for (const [id, timer] of timers) if (timer.at <= now) { timers.delete(id); timer.fn(); }
      await flush();
    });
  } finally { [Date.now, global.setTimeout, global.clearTimeout] = old; }
}

// Minimal hook host, so event tests run the real JSX handlers without a browser or copied logic.
function entryHost(props) {
  const realReact = require("react");
  const values = [], cleanups = [], deps = [];
  let index = 0, effects = [], tree;
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useState(init) { const i = index++; if (!(i in values)) values[i] = typeof init === "function" ? init() : init; return [values[i], (v) => { values[i] = typeof v === "function" ? v(values[i]) : v; }]; },
    useRef(init) { const i = index++; return values[i] ??= { current: init }; },
    useMemo(fn, next) { const i = index++; if (!same(deps[i], next)) { values[i] = fn(); deps[i] = next; } return values[i]; },
    useCallback(fn, next) { return react.useMemo(() => fn, next); },
    useEffect(fn, next) { const i = index++; if (!same(deps[i], next)) { deps[i] = next; effects.push(() => { cleanups[i]?.(); cleanups[i] = fn(); }); } },
  };
  react.useLayoutEffect = react.useEffect;
  const load = Module._load;
  Module._load = function (id, parent, ...rest) { return id === "react" ? { ...realReact, ...react } : load.call(this, id, parent, ...rest); };
  const file = require.resolve("../components/pre-mortem/RoadCheckupStart.tsx");
  delete require.cache[file];
  let Entry;
  try { Entry = require(file).RoadCheckupStart; } finally { Module._load = load; }
  const host = {
    render(next = {}) { props = { ...props, ...next }; index = 0; effects = []; tree = Entry(props); for (const effect of effects) effect(); return tree; },
    all(type) {
      const out = [];
      function walk(node) { if (!node || typeof node !== "object") return; if (Array.isArray(node)) return node.forEach(walk); if (node.type === type) out.push(node); walk(node.props?.children); }
      walk(tree); return out;
    },
    unmount() { cleanups.forEach((fn) => fn?.()); },
  };
  host.render();
  return host;
}

(async () => {
  const saved = { fetch: global.fetch, warn: console.warn, budget: policy.consumeModelBudget, guard: guard.guardJsonPost,
    rate: guard.enforceIpRateLimit, env: { ...process.env }, window: global.window };
  console.warn = () => {};
  process.env.LLM_API_KEY = "synthetic-test-key";
  process.env.LLM_BASE_URL = "https://model.invalid/v1";
  process.env.LLM_MODEL = "synthetic-test-model";
  let budget = 0, calls = 0;
  policy.consumeModelBudget = async () => { budget++; };
  try {
    assert.equal(AI_DEADLINES.inputFitServer, 2500);
    assert.equal(AI_DEADLINES.inputFitClient, 3000);
    for (const bad of [null, {}, [], true, "garbage", "INVALID", "unknown"]) assert.equal(readInputFit(bad), "unknown");
    for (const kind of ["advice", "topic", "invalid", "unsupported"]) {
      assert.ok(inputFitCopy(kind, true)); assert.ok(inputFitCopy(kind, false));
    }

    // Actual shared transport: extraction/repair, strict enum, one attempt and one budget debit.
    for (const [output, expected] of [
      ['prefix ```json\n{"classification":"advice",}\n``` suffix', "advice"],
      ['{"classification":"decision"}', "decision"], ['{"classification":"topic"}', "topic"],
      ['{"classification":"invalid"}', "invalid"], ['{"classification":"unsupported"}', "unsupported"],
      ['{"classification":"made_up"}', "unknown"], ['{"classification":null}', "unknown"], ["broken JSON", "unknown"],
    ]) {
      const before = budget; calls = 0;
      global.fetch = async (_url, options) => {
        calls++; const body = JSON.parse(options.body);
        assert.equal(body.response_format, undefined);
        const user = body.messages.filter((m) => m.role === "user");
        assert.equal(user.length, 1);
        assert.deepEqual(JSON.parse(user[0].content), { decision: "如何识别提示词注入", locale: "zh" });
        assert.match(body.messages[0].content, /C\+\+/); assert.match(body.messages[0].content, /985/);
        return envelope(output);
      };
      assert.equal(await classifyCheckupInput("如何识别提示词注入", "zh", Date.now() + 2500, new AbortController().signal), expected);
      assert.equal(calls, 1); assert.equal(budget - before, 1);
    }
    for (const status of [401, 429, 503]) {
      calls = 0;
      global.fetch = async () => { calls++; return new Response(null, { status }); };
      assert.equal(await classifyCheckupInput("我准备搬家", "zh", Date.now() + 2500, new AbortController().signal), "unknown");
      assert.equal(calls, 1, "advisory classification must not retry");
    }
    const aborted = new AbortController(); aborted.abort(); calls = 0;
    global.fetch = async () => { calls++; throw new Error("must not fetch"); };
    assert.equal(await classifyCheckupInput("留学", "zh", Date.now() + 2500, aborted.signal), "unknown");
    assert.equal(await classifyCheckupInput("留学", "zh", Date.now() - 1, new AbortController().signal), "unknown");
    assert.equal(calls, 0);

    // Deadline includes asynchronous budget/guards; no model call starts after expiry/cancellation.
    await clock(async (tick) => {
      const blockedBudget = deferred();
      policy.consumeModelBudget = () => blockedBudget.promise;
      const pending = classifyCheckupInput("准备辞职回家开店", "zh", Date.now() + 2500, new AbortController().signal);
      await tick(2500); assert.equal(await pending, "unknown");
      blockedBudget.resolve(); await flush(); assert.equal(calls, 0);
      policy.consumeModelBudget = async () => { budget++; };
      const blockedGuard = deferred();
      guard.guardJsonPost = () => blockedGuard.promise;
      guard.enforceIpRateLimit = async () => {};
      const response = route.POST(new NextRequest("http://localhost/api/xray/pre-mortem", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "input_fit", decision: "留学", locale: "zh" }),
      }));
      await tick(2501); blockedGuard.resolve();
      assert.deepEqual(await (await response).json(), { kind: "input_fit", classification: "unknown" });
      assert.equal(calls, 0);
    });
    // Existing ingress errors remain explicit at the route; only advisory clients fail open.
    guard.guardJsonPost = async () => { throw new policy.ServerPolicyError("INVALID_ORIGIN", 403, "safe test"); };
    assert.equal((await route.POST(new NextRequest("http://localhost/api/xray/pre-mortem", { method: "POST" }))).status, 403);

    await clock(async (tick) => {
      const client = new InputFitClient(); calls = 0;
      global.fetch = async (_url, options) => { calls++; assert.deepEqual(JSON.parse(options.body), { mode: "input_fit", decision: "AI", locale: "zh" }); return fitResponse("topic"); };
      assert.equal(await client.check("AI", "zh"), "topic");
      assert.equal(await client.check("AI", "zh"), "topic"); assert.equal(calls, 1);
      const cached = client.check("AI", "zh"); client.cancel();
      assert.equal(await cached, null, "even a cached response must respect cancellation");
      global.fetch = async () => { calls++; return fitResponse("topic"); };
      await client.check("AI", "en"); assert.equal(calls, 2, "language must be part of the cache key");
      await tick(300001); await client.check("AI", "zh"); assert.equal(calls, 3, "cache expires in five minutes");
      for (const response of [new Response(null, { status: 403 }), new Response(null, { status: 429 }), new Response(null, { status: 503 }), Response.json({ classification: "invalid" }), fitResponse("bad"), new Response("broken")]) {
        let attempts = 0; global.fetch = async () => { attempts++; return response.clone(); };
        assert.equal(await client.check("another input", "zh"), "unknown");
        assert.equal(await client.check("another input", "zh"), "unknown"); assert.equal(attempts, 2, "failure must not be cached");
      }
      const slow = deferred(); let passedSignal;
      global.fetch = (_url, options) => { passedSignal = options.signal; return slow.promise; };
      const pending = client.check("slow", "zh");
      await tick(2999); assert.equal(client.pending, true);
      await tick(1); assert.equal(await pending, "unknown"); assert.equal(passedSignal.aborted, true);
      slow.resolve(fitResponse("invalid")); await flush();
      global.fetch = async () => fitResponse("decision");
      assert.equal(await client.check("slow", "zh"), "decision", "late result cannot poison cache");
      const stale = deferred(); global.fetch = () => stale.promise;
      const old = client.check("old", "zh"); client.cancel();
      assert.equal(await old, null); stale.resolve(fitResponse("invalid")); await flush();
    });

    // Real entry event handlers: soft redirect, overrides, invalid/unsupported, IME, duplicates and edits.
    global.window = {
      matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
      clearTimeout, setTimeout, clearInterval() {}, setInterval: () => 0,
      sessionStorage: { getItem: () => "1", setItem() {} },
    };
    let submitted = 0, picked = 0;
    const props = {
      isEn: false, shell: { entryTitle: "做决定之前，先看会崩在哪一步", entryStart: "开始", entryExamples: "例子" },
      decision: "考研英语的课听谁的好", onDecisionChange() {}, onFreeSubmit: () => submitted++, onPick: () => picked++,
      examples: [{ id: "kaoyan_2026", title: "毕业后考研还是工作" }], hint: null, onDismissHint() {},
    };
    let host;
    const submit = () => host.all("form")[0].props.onSubmit({ preventDefault() {} });
    const input = () => host.all("input")[0];
    const text = (node) => typeof node === "string" ? node : Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : "";
    const button = (label) => host.all("button").find((b) => text(b) === label);
    for (const kind of ["advice", "topic", "invalid", "unsupported", "decision", "unknown"]) {
      calls = 0; submitted = 0;
      global.fetch = async () => { calls++; return fitResponse(kind); };
      host = entryHost(props);
      input().props.onCompositionStart(); await submit(); assert.equal(calls, 0);
      input().props.onCompositionEnd();
      const first = submit(), duplicate = submit(); await Promise.all([first, duplicate]); host.render();
      assert.equal(calls, 1);
      if (kind === "decision" || kind === "unknown") assert.equal(submitted, 1);
      else {
        assert.equal(submitted, 0);
        assert.equal(input().props.value, props.decision, "retain the user's words");
        if (kind === "advice") {
          assert.equal(host.all("a")[0].props.href, "/xray/search?q=" + encodeURIComponent(props.decision));
          button("仍要推演").props.onClick(); assert.equal(submitted, 1); assert.equal(calls, 1);
        } else if (kind === "topic") { button("直接推演").props.onClick(); assert.equal(submitted, 1); assert.equal(calls, 1); }
        else assert.equal(host.all("a").length, 0);
      }
      host.unmount();
    }
    for (const action of ["edit", "locale", "example", "unmount"]) {
      const slow = deferred(); submitted = 0; picked = 0;
      global.fetch = () => slow.promise; host = entryHost(props);
      const pending = submit(); host.render();
      if (action === "edit") { input().props.onChange({ target: { value: "准备留学" } }); host.render({ decision: "准备留学" }); }
      if (action === "locale") host.render({ isEn: true });
      if (action === "example") host.all("button").find((b) => b.props["data-road-card"]).props.onClick();
      if (action === "unmount") host.unmount();
      slow.resolve(fitResponse("decision")); await pending; await flush();
      assert.equal(submitted, 0, `${action}: old response must not submit`);
      assert.equal(picked, action === "example" ? 1 : 0);
      host.unmount();
    }
    console.log("PASS input fit: strict output, one-call budget, deadlines/guards, fail-open, page cache, cancel/stale responses, actual entry/IME/override handlers");
  } finally {
    global.fetch = saved.fetch; console.warn = saved.warn; policy.consumeModelBudget = saved.budget;
    guard.guardJsonPost = saved.guard; guard.enforceIpRateLimit = saved.rate;
    global.window = saved.window;
    for (const key of Object.keys(process.env)) if (!(key in saved.env)) delete process.env[key];
    Object.assign(process.env, saved.env);
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
