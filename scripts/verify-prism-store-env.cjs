const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,filename);
const store=require("../lib/prism-store.ts");
const configKeys=["UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN","KV_REST_API_URL","KV_REST_API_TOKEN","KV_REST_API_READ_ONLY_TOKEN","KV_URL","REDIS_URL"];
const savedEnv={...process.env},originalFetch=global.fetch;
(async()=>{
  let calls=0;
  try {
    process.env.NODE_ENV="production";
    for(const key of configKeys)delete process.env[key];
    process.env.KV_REST_API_URL="https://native-test.example";
    process.env.KV_REST_API_TOKEN="native-test-write-token";
    process.env.KV_REST_API_READ_ONLY_TOKEN="must-not-be-used";
    let expectedUrl=process.env.KV_REST_API_URL,expectedToken=process.env.KV_REST_API_TOKEN;
    global.fetch=async(url,options)=>{
      calls++;
      assert.equal(url,expectedUrl);
      assert.equal(options.headers.Authorization,"Bearer "+expectedToken);
      assert.equal(options.method,"POST");
      assert.equal(options.redirect,"error");
      const command=JSON.parse(options.body);
      const result=command[0]==="GET" ? JSON.stringify({saved:true}) : command[0]==="EVAL" ? 1 : "OK";
      return new Response(JSON.stringify({result}));
    };
    assert.equal(store.hasSharedStore(),true,"Vercel-managed KV configuration must be recognized");
    assert.deepEqual(await store.readStored("native"),{saved:true});
    await store.writeStored("native",{saved:true},60);
    assert.equal(await store.reserveWindow("native-budget",1,600),true);
    assert.equal(calls,3,"native credentials must support reads, writes and shared budget");

    process.env.UPSTASH_REDIS_REST_URL="https://explicit-test.example";
    process.env.UPSTASH_REDIS_REST_TOKEN="explicit-test-write-token";
    expectedUrl=process.env.UPSTASH_REDIS_REST_URL;expectedToken=process.env.UPSTASH_REDIS_REST_TOKEN;
    assert.equal(store.hasSharedStore(),true);
    await store.storeCommand(["PING"]);
    assert.equal(calls,4,"explicit complete configuration keeps precedence");

    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    assert.equal(store.hasSharedStore(),false,"partial explicit configuration must not mix credential pairs");
    await assert.rejects(store.reserveWindow("partial-explicit",1,600),/共享存储/);
    assert.equal(calls,4);

    process.env.UPSTASH_REDIS_REST_URL="  ";
    process.env.UPSTASH_REDIS_REST_TOKEN=" ";
    expectedUrl=process.env.KV_REST_API_URL;expectedToken=process.env.KV_REST_API_TOKEN;
    assert.equal(store.hasSharedStore(),true,"blank example values allow managed credentials");
    await store.storeCommand(["PING"]);

    delete process.env.KV_REST_API_TOKEN;
    assert.equal(store.hasSharedStore(),false,"read-only token cannot replace the write token");
    await assert.rejects(store.writeStored("no-write",{},60),/共享存储/);
    for(const key of configKeys)delete process.env[key];
    process.env.REDIS_URL="redis://test.invalid:6379";
    process.env.KV_URL="redis://test.invalid:6379";
    assert.equal(store.hasSharedStore(),false,"raw Redis URLs are not REST credentials");
    await assert.rejects(store.reserveWindow("no-rest",1,600),/共享存储/);
    console.log("PASS: managed Vercel KV REST configuration, existing Upstash precedence, read/write/budget transport, paired credentials, whitespace defaults, read-only rejection and cloud fail-closed.");
  } finally {
    global.fetch=originalFetch;
    for(const key of Object.keys(process.env))if(!(key in savedEnv))delete process.env[key];
    Object.assign(process.env,savedEnv);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
