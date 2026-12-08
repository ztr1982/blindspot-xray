const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"), {
  compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,filename);
const {NextRequest} = require("next/server");
const store = require("../lib/prism-store.ts");
const policy = require("../lib/xray-server-policy.ts");
const guard = require("../lib/api-guard.ts");
const {isHostedRuntime} = require("../lib/cloud-runtime.ts");
const env = {...process.env}, originalFetch = global.fetch;
const remote = new Map();
let writes = 0, modelCalls = 0;
global.fetch = async (_url, options) => {
  assert.equal(options.headers.Authorization, "Bearer test-only");
  const c=JSON.parse(options.body); let value;
  if(c[0]==="GET") value=remote.get(c[1])??null;
  else if(c[0]==="SET") {value=c.includes("NX")&&remote.has(c[1])?null:"OK"; if(value) remote.set(c[1],c[2]);}
  else if(c[0]==="EVAL" && c[1].includes("INCR")) {
    assert.ok(c[1].includes("EXPIRE") && Number(c[4])>0,"expiry must be atomic with increment");
    value=Number(remote.get(c[3])||0)+1;remote.set(c[3],String(value));writes++;
  } else if(c[0]==="EVAL") {
    value=remote.get(c[3])===c[4]?Number(remote.delete(c[3])):0;
  } else throw Error("Unexpected store command "+c[0]);
  return new Response(JSON.stringify({result:value}));
};
(async()=>{
  try{
    process.env.NODE_ENV="production";
    process.env.UPSTASH_REDIS_REST_URL="https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN="test-only";
    process.env.DAILY_MODEL_CALL_LIMIT="80";
    assert.ok(isHostedRuntime());
    const results=await Promise.all(Array.from({length:100},()=>store.reserveWindow("concurrent",7,600)));
    assert.equal(results.filter(Boolean).length,7);
    assert.ok(await store.acquireStoredLock("ownership","first",30));
    await store.releaseStoredLock("ownership","wrong");
    assert.equal(await store.acquireStoredLock("ownership","second",30),false);
    await store.releaseStoredLock("ownership","first");
    assert.ok(await store.acquireStoredLock("ownership","second",30));
    const identity={locale:"zh",query:"跨实例缓存验证"};
    const generate=async()=>{modelCalls++;await new Promise(r=>setTimeout(r,20));return {source:"checked"};};
    const first=policy.sharedCached("test",identity,generate);
    await new Promise(r=>setTimeout(r,5));
    await assert.rejects(policy.sharedCached("test",identity,generate),e=>e.code==="BUSY");
    await first;
    assert.deepEqual(await policy.sharedCached("test",identity,generate),{source:"checked"});
    assert.equal(modelCalls,1);
    await policy.sharedCached("test",{...identity,locale:"en"},generate);
    assert.equal(modelCalls,2,"languages must not share results");
    await policy.sharedCached("test",identity,generate,{force:true});
    assert.equal(modelCalls,3,"refresh still runs through the guarded cache");
    process.env.DAILY_MODEL_CALL_LIMIT="2";
    await policy.consumeModelBudget();await policy.consumeModelBudget();
    await assert.rejects(policy.consumeModelBudget(), e=>e.code==="MODEL_DAILY_LIMIT");
    delete process.env.DAILY_MODEL_CALL_LIMIT;
    delete process.env.DAILY_SOURCE_READ_LIMIT;
    const budgetDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
    remote.set("vp:model-budget:" + budgetDay, "59");
    await policy.consumeModelBudget();
    await assert.rejects(policy.consumeModelBudget(), e => e.code === "MODEL_DAILY_LIMIT");
    remote.set("vp:source-budget:" + budgetDay, "149");
    await policy.consumeSourceReadBudget();
    await assert.rejects(policy.consumeSourceReadBudget(), e => e.code === "SOURCE_DAILY_LIMIT");
    const req=(origin="https://xray.example",extra={})=>new NextRequest("https://xray.example/api/xray/analyze",{
      method:"POST",headers:{host:"xray.example",origin,"content-type":"application/json",...extra},body:"{}"});
    process.env.NEXT_PUBLIC_APP_URL="https://xray.example";
    assert.throws(()=>guard.assertSameOrigin(req("https://evil.example")),e=>e.status===403);
    assert.throws(()=>guard.assertSameOrigin(req("null")),e=>e.status===403);
    const noOrigin=req();noOrigin.headers.delete("origin");
    assert.throws(()=>guard.assertSameOrigin(noOrigin),e=>e.status===403);
    process.env.IP_RATE_LIMIT="2";
    delete process.env.VERCEL;delete process.env.TRUSTED_IP_HEADER;
    await guard.guardJsonPost(req(undefined,{"x-forwarded-for":"1.1.1.1"}));
    await guard.guardJsonPost(req(undefined,{"x-forwarded-for":"2.2.2.2"}));
    await assert.rejects(guard.guardJsonPost(req(undefined,{"x-forwarded-for":"3.3.3.3"})),e=>e.code==="IP_RATE_LIMIT");
    const before=writes;
    await assert.rejects(guard.guardJsonPost(req("https://evil.example")),e=>e.status===403);
    assert.equal(writes,before,"cross-origin attempts must not consume a model/budget");
    process.env.IP_RATE_LIMIT="100";
    const oversized=req(undefined,{"content-length":"65537"});
    await assert.rejects(guard.guardJsonPost(oversized),e=>e.code==="REQUEST_TOO_LARGE");
    assert.equal(writes,before+1,"oversized requests must count toward IP protection without spending paid budgets");
    await guard.enforceIpRateLimit(req(), "warm");
    assert.ok(Array.from(remote.keys()).some((k)=>k.includes("warm:")), "warm bucket must use separate warm: key prefix");
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    let generated=false;
    await assert.rejects(policy.sharedCached("missing",{},async()=>{generated=true;return 1;}),e=>e.code==="SHARED_STORE_UNAVAILABLE");
    assert.equal(generated,false,"cloud missing Redis must not fall back to unbounded generation");
    process.env.NODE_ENV="development";process.env.DEPLOYMENT_TARGET="cloud";
    assert.ok(isHostedRuntime(),"non-Vercel cloud must also require shared state");
    delete process.env.DEPLOYMENT_TARGET;
    assert.equal(isHostedRuntime(),false);
    process.env.NODE_ENV="production";process.env.UPSTASH_REDIS_REST_TOKEN="test-only";
    global.fetch=async()=>{throw Error("store offline");};
    await assert.rejects(policy.sharedCached("offline",{},async()=>{throw Error("must not generate");}),e=>e.status===503);
    // Exercise the public route boundary, including all four legacy POST handlers.
    process.env.NODE_ENV="development";delete process.env.DEPLOYMENT_TARGET;delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;process.env.IP_RATE_LIMIT="100";
    const Module=require("node:module"),path=require("node:path"),originalResolve=Module._resolveFilename;
    Module._resolveFilename=function(id,parent,...args){return originalResolve.call(this,id.startsWith("@/")?path.join(__dirname,"..",id.slice(2)):id,parent,...args)};
    try {
      const routes=["xray/analyze","xray/fact-bench","analyze","analyze-situation","conclusion","supplement-analysis","search-questions","auth/zhihu/login","auth/zhihu/logout"];
      for(const name of routes) {
        const route=require("../app/api/"+name+"/route.ts");
        const denied=await route.POST(req("https://evil.example"));
        assert.equal(denied.status,403,name+" must reject cross-origin POSTs");
        const body=await denied.json();assert.equal(body.error,"INVALID_ORIGIN");
      }
      const analyzer=require("../lib/analyzer.ts");
      process.env.LLM_API_KEY="test-only";process.env.LLM_BASE_URL="https://model.example/v1";process.env.LLM_MODEL="test-model";
      process.env.DAILY_MODEL_CALL_LIMIT="1";
      await policy.consumeModelBudget();
      let bypassCalls=0;global.fetch=async()=>{bypassCalls++;throw Error("upstream must not be called");};
      await assert.rejects(analyzer.analyzeLiveQuestion({questionId:"test",knownTitle:"测试旧模型预算",updatedAt:"2026-11-26",answers:[]}), e=>e.code==="MODEL_DAILY_LIMIT");
      assert.equal(bypassCalls,0,"legacy analyzer must enforce model quota before any upstream call");
      const live=require("../lib/xray-live.ts");
      const intent=require("../lib/xray-question-intent.ts");
      const oldPrepare=intent.prepareXRayQuestion,oldAnalyze=live.analyzeXRayQuestion;
      try {
        let called=0;
        intent.prepareXRayQuestion=async()=>{called++;return {kind:"decision",query:"我应该选择哪一双足球鞋"}};
        live.analyzeXRayQuestion=async()=>{throw new policy.ServerPolicyError("MODEL_DAILY_LIMIT",429,"budget")};
        const route=require("../app/api/xray/analyze/route.ts");
        const result=await route.POST(new NextRequest("https://xray.example/api/xray/analyze",{
          method:"POST",headers:{host:"xray.example",origin:"https://xray.example","content-type":"application/json"},
          body:JSON.stringify({query:"我应该选择哪一双足球鞋"})}));
        assert.equal(result.status,429,"budget exhaustion must not be mislabeled as evidence failure");
        assert.equal((await result.json()).error,"MODEL_DAILY_LIMIT");assert.equal(called,1);
      }finally {intent.prepareXRayQuestion=oldPrepare;live.analyzeXRayQuestion=oldAnalyze;}
    }finally {Module._resolveFilename=originalResolve;}
    console.log("PASS: atomic shared counters, concurrency lock ownership, cache/locale isolation, model/source budgets, strict Origin, spoofed-IP resistance, non-Vercel detection, Redis fail-closed.");
  }finally{
    global.fetch=originalFetch;
    for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];
    Object.assign(process.env,env);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
