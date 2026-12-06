const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename);
};
const { buildXRaySandbox, normalizeXRayQuery, parseXRayModelResponse, analyzeXRayQuestion } = require("../lib/xray-live.ts");
const answers = [
  { id: "lab_1", summary: "每周至少投入五小时，并找到愿意带本科生的导师，可以先参加组会再决定。", url: "https://www.zhihu.com/question/123/answer/456", authorName: "接口作者", voteupCount: 12, selectedComments: ["可以先试一个月。"] },
  { id: "lab_2", summary: "先把基础课学扎实，如果数学基础不足就先补课，不要盲目接项目。", url: "https://www.zhihu.com/question/123/answer/457", authorName: null, voteupCount: null, selectedComments: [] },
];
const raw = {
  title: "毕业后考研还是工作",
  sliders: [
    { label: "每周科研时间", shortLabel: "科研时间", levels: ["不足2小时", "2到5小时", "5到10小时", "10小时以上"] },
    { label: "专业基础准备", shortLabel: "专业基础", levels: ["尚未入门", "基础课程中", "基础课扎实", "能独立实践"] },
    { label: "导师带教资源", shortLabel: "带教资源", levels: ["尚未联系", "可旁听组会", "有学长指导", "导师定期指导"] },
    { label: "试错承受能力", shortLabel: "试错空间", levels: ["没有余力", "可以试一月", "可以试一学期", "可持续探索"] },
  ],
  nodes: [
    { id: "lab_1", shortClaim: "每周至少投入五小时", effortScore: 60, authorName: "模型编造作者", voteupCount: 99999, requirements: [{ sliderIndex: 0, minLevel: 2, evidence: "每周至少投入五小时" }] },
    { id: "lab_2", shortClaim: "先把基础课学扎实", effortScore: 20, requirements: [{ sliderIndex: 1, minLevel: 2, evidence: "先把基础课学扎实" }, { sliderIndex: 2, minLevel: 3, evidence: "不存在的摘要依据" }] },
    { id: "made_up", shortClaim: "不存在的回答", requirements: [{ sliderIndex: 0, minLevel: 0, evidence: "每周至少投入五小时" }] },
  ],
};
answers[0].title = "接口原始标题";
answers[0].authorityLevel = 3;
answers[0].authorBadgeText = "接口认证说明";
raw.nodes[0].sourceTitle = "模型编造标题";
raw.nodes[0].authorityLevel = 4;
raw.nodes[0].authorBadgeText = "模型编造认证";
for (let index = 3; index <= 6; index++) {
  const evidence = "需要安排稳定的实践时间";
  answers.push({
    id: "lab_" + index,
    summary: "第" + index + "个独立来源说明：" + evidence + "，并结合基础课程循序渐进地参加实验室活动。",
    url: "https://www.zhihu.com/question/123/answer/" + (455 + index),
    authorName: "接口作者" + index, voteupCount: index, selectedComments: [],
  });
  raw.nodes.push({ id: "lab_" + index, shortClaim: evidence, effortScore: 30, requirements: [{ sliderIndex: 0, minLevel: 1, evidence }] });
}
const lab = buildXRaySandbox("大一应不应该进入实验室", answers, raw);
assert.equal(lab.title, "大一应不应该进入实验室");
assert.equal(lab.nodes.length, 6);
assert.equal(lab.nodes[0].sourceTitle, "接口原始标题");
assert.equal(lab.nodes[0].authorityLevel, 3);
assert.equal(lab.nodes[0].authorBadgeText, "接口认证说明");
assert.equal(lab.nodes[0].authorName, "接口作者");
assert.equal(lab.nodes[0].voteupCount, 12);
assert.equal(lab.nodes[1].authorName, null);
assert.equal(lab.nodes[1].requirements.length, 1);
assert.deepEqual(lab.nodes[0].selectedComments, [{ stance: "精选评论", snippet: "可以先试一个月。" }]);
assert.ok(lab.nodes.every((node) => node.requirements.every((req) => node.summary.includes(req.evidence))));
assert.ok(lab.blindSpots.every((spot) => spot.totalCount === 6 && spot.followUpTemplate.includes(lab.title)));
assert.equal(lab.xrayHooks.length, 0);
assert.ok(lab.questionUrl.includes(encodeURIComponent(lab.title)));
const another = buildXRaySandbox("新生如何选择科研课题", answers, raw);
assert.notEqual(lab.id, another.id);
assert.notEqual(lab.title, another.title);
assert.ok(another.blindSpots.every((spot) => !spot.followUpTemplate.includes(lab.title)));
const duplicateSources = structuredClone(answers);
duplicateSources[5].url = answers[0].url + "?utm_source=duplicate";
assert.equal(buildXRaySandbox(lab.title, duplicateSources, raw).nodes.length, 5, "duplicate URLs stay deduplicated without rejecting the remaining sources");
const noEvidence = structuredClone(raw);
noEvidence.nodes = noEvidence.nodes.map((node) => ({ ...node, requirements: [{ sliderIndex: 0, minLevel: 0, evidence: "编造的引文不应通过" }] }));
assert.throws(() => buildXRaySandbox(lab.title, answers, noEvidence), /evidence-backed/);
assert.throws(() => normalizeXRayQuery(" "), /2–200/);
assert.throws(() => normalizeXRayQuery("问".repeat(201)), /2–200/);
assert.throws(() => normalizeXRayQuery("https://example.com/private"), /知乎问题链接/);
assert.equal(normalizeXRayQuery("  大一  科研  "), "大一 科研");
assert.deepEqual(parseXRayModelResponse("说明\n" + JSON.stringify(raw)), raw);
assert.deepEqual(parseXRayModelResponse('{"sliders":[],}'), { sliders: [] });
const home = fs.readFileSync(path.join(__dirname, "../components/xray/HomeHeroSearch.tsx"), "utf8");
assert.ok(home.includes("/xray/search?q="));
assert.ok(!home.includes('router.push("/xray/kaoyan_2026")'));
(async () => {
  const saved = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  await assert.rejects(analyzeXRayQuestion("还没有配置的新问题"), (error) => error.code === "MODEL_NOT_CONFIGURED");
  if (saved !== undefined) process.env.LLM_API_KEY = saved;
  const zhihu = require("../lib/zhihu.ts");
  const search = zhihu.searchZhihuSummaries;
  const originalFetch = global.fetch;
  const configuration = Object.fromEntries(["LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"].map((key) => [key, process.env[key]]));
  const searched = [], modelQueries = [];
  try {
    process.env.LLM_API_KEY = "test-only-token";
    process.env.LLM_BASE_URL = "https://model.example/v1";
    process.env.LLM_MODEL = "test-model";
    zhihu.searchZhihuSummaries = async (query) => { searched.push(query); return answers; };
    global.fetch = async (_url, options) => {
      const body = JSON.parse(options.body);
      modelQueries.push(JSON.parse(body.messages[1].content).question);
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(raw) } }] }), { status: 200 });
    };
    const firstQuery = "测试同题缓存与重复点击";
    const [first, duplicate] = await Promise.all([analyzeXRayQuestion(firstQuery), analyzeXRayQuestion(firstQuery)]);
    assert.equal(first.id, duplicate.id);
    const secondQuery = "测试另一问题独立生成";
    const second = await analyzeXRayQuestion(secondQuery);
    assert.notEqual(first.id, second.id);
    assert.equal(first.title, firstQuery);
    assert.equal(second.title, secondQuery);
    await analyzeXRayQuestion(firstQuery);
    assert.ok(searched.length >= 2 && searched.length <= 6);
    assert.equal(searched.filter((query) => query === firstQuery).length, 1);
    assert.equal(searched.filter((query) => query === secondQuery).length, 1);
    assert.deepEqual(modelQueries, [firstQuery, secondQuery]);
    await analyzeXRayQuestion(firstQuery, "zh", Date.now() + 150000, undefined, { fresh: true });
    assert.deepEqual(modelQueries, [firstQuery, secondQuery, firstQuery], "fresh must regenerate instead of returning the analysis cache");
    await assert.rejects(analyzeXRayQuestion(firstQuery, "zh", Date.now() + 150000, undefined, { fresh: true }),
      error => error.code === "REANALYZE_COOLDOWN" && error.status === 429);
    assert.equal(modelQueries.length, 3, "cooldown must be explicit without another paid request");

    // Some providers send headers before the body is ready. A body timeout is
    // a transport failure, not a lack of verifiable source material.
    let timedOutCalls = 0;
    global.fetch = async () => {
      timedOutCalls++;
      return { ok: true, headers: new Headers(), json: async () => { throw new DOMException("Body timed out", "AbortError"); } };
    };
    await assert.rejects(analyzeXRayQuestion("测试模型正文读取超时"),
      (error) => error.code === "MODEL_UNAVAILABLE" && error.status === 503);
    assert.equal(timedOutCalls, 1, "a body timeout must not trigger a second paid model call");

    timedOutCalls = 0;
    await assert.rejects(analyzeXRayQuestion("测试生成总时限已经用尽", "zh", Date.now() - 1),
      (error) => error.code === "MODEL_UNAVAILABLE" && error.status === 503);
    assert.equal(timedOutCalls, 0, "an expired request must not start another model call");

    const originalTimeout = AbortSignal.timeout;
    const timeouts = [];
    try {
      AbortSignal.timeout = (milliseconds) => { timeouts.push(milliseconds); return originalTimeout(milliseconds); };
      global.fetch = async () => new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(raw)}}]}));
      await analyzeXRayQuestion("测试慢模型允许完整返回");
      await analyzeXRayQuestion("测试调用方剩余时间约束", "zh", Date.now() + 20000);
      assert.equal(timeouts[0], 120000);
      assert.ok(timeouts[1] > 15000 && timeouts[1] <= 20000);
    } finally { AbortSignal.timeout = originalTimeout; }

    process.env.LLM_BASE_URL = "https://api.deepseek.com";
    process.env.LLM_MODEL = "deepseek-flash";
    let deepseekRequest;
    global.fetch = async (_url, options) => {
      deepseekRequest = JSON.parse(options.body);
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(raw)}}]}));
    };
    await analyzeXRayQuestion("测试DeepSeek非思考结构提取");
    assert.deepEqual(deepseekRequest.thinking, {type:"disabled"});
    const progress=[];
    await analyzeXRayQuestion("测试候选来源先于条件结果返回", "zh", Date.now()+150000, event=>progress.push(event));
    assert.deepEqual(progress.map(e=>e.type==="stage"?e.phase:e.type),["searching","sources","analyzing","verifying"]);
    assert.equal(progress[1].sources[0].url,answers[0].url);
    assert.ok(answers[0].summary.startsWith(progress[1].sources[0].summary));
  } finally {
    zhihu.searchZhihuSummaries = search;
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(configuration)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
  if (process.env.XRAY_TEST_BASE_URL) {
    const base = process.env.XRAY_TEST_BASE_URL;
    for (const [origin, query, status] of [[base, " ", 400], ["https://example.com", " ", 403], [base, "https://example.com/private", 400]]) {
      const response = await fetch(base + "/api/xray/analyze", { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify({ query }) });
      assert.equal(response.status, status);
      assert.ok((await response.json()).error);
    }
  }
  console.log("PASS: query isolation, concurrent request deduplication, per-question cache, source provenance, verbatim evidence, missing metadata, dynamic counts, invalid input, JSON tolerance, honest errors, optional HTTP origin checks.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
