const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(id, parent, ...args) {
  return originalResolve.call(this, id.startsWith("@/") ? path.join(__dirname, "..", id.slice(2)) : id, parent, ...args);
};
for (const extension of [".ts", ".tsx"]) {
  require.extensions[extension] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
}
const zhihu = require("../lib/zhihu.ts");
const live = require("../lib/xray-live.ts");
const policy = require("../lib/xray-server-policy.ts");
const store = require("../lib/prism-store.ts");
const engine = require("../components/xray/xray-engine.ts");
const drawer = require("../components/xray/NodeDetailDrawer.tsx");
const { renderToStaticMarkup } = require("react-dom/server");
const React = require("react");
const core = "宽脚需要选择前掌空间充足的鞋款。";
const evidence = ["预算充足时可以试穿后选择合适鞋款。", "常踢人造草时优先选择合适鞋钉。"];
const comments = ["请问哪双鞋适合宽脚？", "我在硬地踢了两年，碎钉比长钉更稳，但雨天草地容易打滑。", "答主说得太好了，受益匪浅！"];
const answers = Array.from({length: 6}, (_, i) => ({
  id: "merged_" + i, url: "https://www.zhihu.com/question/123/answer/" + (900 + i),
  summary: "第" + i + "个测试来源。" + core + evidence[i % 2],
  title: "测试用独立足球鞋摘要" + i, authorName: "接口测试作者" + i,
  voteupCount: i + 30, selectedComments: comments, editTime: 1741000000,
}));
const raw = {
  questionMode: "multi_option",
  stances: [{id:"wide",label:"宽楦鞋款",tone:"option_a"},{id:"turf",label:"碎钉鞋款",tone:"option_b"}],
  sliders: [
    {kind:"range",label:"买鞋预算",shortLabel:"预算",levels:["100元以内","100到300元","300到600元","600元以上"]},
    {kind:"choice",label:"常踢场地",shortLabel:"场地",levels:["硬地","短人草","长人草","天然草"]},
  ],
  nodes: answers.map((a,i)=>({
    id:a.id, stanceId:i%2 ? "turf":"wide", shortClaim:core,
    keyPoints:[core], opinionCommentIndices:[1], effortScore:30,
    requirements:[{sliderIndex:i%2,allowedLevels:i%2 ? [1]:[2,3],evidence:evidence[i%2]}],
  })),
};
(async()=>{
  const savedEnv={...process.env}, originalFetch=global.fetch, originalSearch=zhihu.searchZhihuSummaries;
  try {
    process.env.NODE_ENV="development";
    delete process.env.VERCEL; delete process.env.DEPLOYMENT_TARGET;
    delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN;
    process.env.LLM_API_KEY="test-only";process.env.LLM_BASE_URL="https://model.example/v1";process.env.LLM_MODEL="test-model";
    process.env.DAILY_MODEL_CALL_LIMIT="20";
    const built=live.buildXRaySandbox("我应该选择哪一双足球鞋",answers,raw,undefined,"zh",{strictQuality:true});
    assert.equal(built.sliders.length,2);assert.equal(built.nodes.length,6);
    assert.equal(built.questionMode,"multi_option");
    assert.deepEqual(built.nodes[0].keyPoints,[core]);
    assert.equal(built.nodes[0].editTime,1741000000);
    assert.deepEqual(built.nodes[0].selectedComments,[{stance:"精选评论",snippet:comments[1]}]);
    const evaluate = selections=>engine.evaluateForceField(built.sliders,built.nodes,selections,built.stances);
    const poor=evaluate({axis_0:0,axis_1:[0]});
    const rich=evaluate({axis_0:3,axis_1:[1]});
    assert.equal(poor.fitCount,0);assert.equal(rich.fitCount,6);
    assert.equal(drawer.isMeaningfulZhihuComment(comments[0]),false);
    assert.equal(drawer.isMeaningfulZhihuComment(comments[1]),true);
    assert.equal(drawer.isMeaningfulZhihuComment(comments[2]),false);
    const poorFirst=poor.evaluatedNodes.find(item=>item.node.id===answers[0].id);
    assert.ok(poorFirst);
    const highlighted=drawer.buildHighlightedSummarySegments(answers[0].summary,poorFirst.requirements,{keyPoints:[core],shortClaim:core});
    assert.equal(highlighted.segments.map(s=>s.text).join(""),answers[0].summary);
    assert.ok(highlighted.hasFit && highlighted.hasConflict);
    const rendered=renderToStaticMarkup(React.createElement(drawer.NodeDetailDrawer,{
      evaluatedNode:poorFirst,stances:built.stances,onClose:()=>{},factBenchStatus:"idle",
    }));
    assert.ok(rendered.includes("role=\"dialog\""));
    const lowQuality=structuredClone(raw);
    lowQuality.sliders[0].label="对脚型尺码的掌握程度";
    assert.throws(()=>live.buildXRaySandbox("足球鞋选型",answers,lowQuality,undefined,"zh",{strictQuality:true}),live.XRaySliderQualityError);
    const unused=structuredClone(raw);
    unused.sliders.push({kind:"choice",label:"未绑定的条件",levels:["甲","乙","丙","丁"]});
    assert.equal(live.buildXRaySandbox("足球鞋选型",answers,unused).sliders.length,2);
    assert.equal(zhihu.cleanZhihuSummaryHtml("<p>建议一</p><table><tr><td>宽楦</td><td>宽脚</td></tr></table>"),"建议一\n宽楦 | 宽脚");

    // A genuinely unverifiable result still needs repair, and every repair consumes the shared model budget.
    const unverifiable=structuredClone(raw);
    for(const node of unverifiable.nodes)for(const req of node.requirements)req.evidence="Not contained in any source";
    let modelCalls=0;
    zhihu.searchZhihuSummaries=async()=>answers;
    global.fetch=async(_url,options)=>{
      modelCalls++;
      const prompt=JSON.parse(options.body).messages[0].content;
      if(modelCalls===2)assert.ok(prompt.includes("逐字引文校验"),"integrity repair instruction must reach the model");
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(modelCalls===2 ? raw:unverifiable)}}]}));
    };
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
    const retiredBudgetKey = "budget:" + day;
    await store.writeStored(retiredBudgetKey, 15, 300);
    const first=await live.analyzeXRayQuestion("合并验证：预算充足时足球鞋怎么选择");
    assert.equal(first.nodes.length,6);assert.equal(modelCalls,2);
    assert.equal(await store.readStored(retiredBudgetKey), 15, "new analyses must ignore the retired quota and counter");
    process.env.DAILY_MODEL_CALL_LIMIT="3";
    await assert.rejects(live.analyzeXRayQuestion("合并验证：预算有限时足球鞋怎么选择"),
      e=>e instanceof policy.ServerPolicyError && e.code==="MODEL_DAILY_LIMIT");
    assert.equal(modelCalls,3,"blocked retry must not contact the model");
    assert.equal((await live.analyzeXRayQuestion("合并验证：预算充足时足球鞋怎么选择")).id,first.id);
    assert.equal(modelCalls,3,"cache remains readable after daily model budget exhaustion");

    // Exercise the actual official-HTTP adapter with simulated API results, not a live search.
    zhihu.searchZhihuSummaries=originalSearch;process.env.ZHIHU_ACCESS_SECRET="test-only-secret";
    global.fetch=async(url)=>{
      const parsed=new URL(url);assert.equal(parsed.searchParams.get("Count"),"10");
      assert.equal(parsed.searchParams.get("SortBy"),"VoteUpCount:desc");
      return new Response(JSON.stringify({Code:0,Data:{Items:[{
        Url:answers[0].url,Title:"<b>足球鞋</b> - 知乎",
        ContentText:"<p>宽脚需要选择前掌空间充足的鞋款。</p><p>常踢人造草时优先选择合适鞋钉。</p>",
        AuthorName:"真实接口字段测试",VoteUpCount:123,AuthorityLevel:"4",
      }]}}));
    };
    const sorted=await zhihu.searchZhihuSummaries("足球鞋",{sortBy:"VoteUpCount:desc"});
    assert.equal(sorted.length,1);assert.ok(sorted[0].summary.includes("\n"));
    assert.equal(sorted[0].voteupCount,123);
    console.log("PASS: merged 2–4 condition controls, source metadata, 6-source coverage, comment filtering, drawer rendering/highlights, quality retry with global budget, shared cache, and HTML-preserving sorted HTTP summaries.");
  } finally {
    global.fetch=originalFetch;zhihu.searchZhihuSummaries=originalSearch;Module._resolveFilename=originalResolve;
    for(const key of Object.keys(process.env))if(!(key in savedEnv))delete process.env[key];
    Object.assign(process.env,savedEnv);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
