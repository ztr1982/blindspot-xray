const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),Module=require("node:module");
const resolve=Module._resolveFilename;
Module._resolveFilename=function(id,parent,...args){return resolve.call(this,id.startsWith("@/")?path.join(__dirname,"..",id.slice(2)):id,parent,...args)};
for(const ext of [".ts",".tsx"])require.extensions[ext]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);
const {readXRayStream,XRayStreamError}=require("../lib/xray-stream.ts");
const encode=new TextEncoder();
const source={id:"s1",title:"公开候选来源",summary:"这里是尚未完成条件核验的公开摘要。",url:"https://www.zhihu.com/question/123/answer/456",authorName:null,voteupCount:null};
const done={type:"done",data:{id:"test",title:"测试问题",nodes:[{id:"n1"}],sliders:[{id:"axis_0"}]}};
const frame=e=>`event: ${e.type}\r\ndata: ${JSON.stringify(e)}\r\n\r\n`;
function stream(text,chunk=3){const bytes=encode.encode(text);let i=0;return new ReadableStream({pull(c){if(i===bytes.length)return c.close();c.enqueue(bytes.slice(i,i+chunk));i=Math.min(i+chunk,bytes.length)}})}
(async()=>{
 const seen=[];const sources={type:"sources",title:"真实问题",sourceCount:1,sources:[source]};
 await readXRayStream(stream(": heartbeat\r\n\r\n"+frame({type:"stage",phase:"searching"})+frame(sources)+frame(done)),e=>seen.push(e));
 assert.deepEqual(seen.map(e=>e.type),["stage","sources","done"]);assert.equal(seen[1].sources[0].summary,source.summary);
 await assert.rejects(readXRayStream(stream(frame({type:"stage",phase:"analyzing"})),()=>{}),err=>err instanceof XRayStreamError&&err.code==="INCOMPLETE_STREAM"&&/complete|ended/i.test(err.message));
 const injected={...sources,sources:[{...source,url:"javascript:alert(1)"}]};
 await assert.rejects(readXRayStream(stream(frame(injected)+frame(done)),()=>{}),err=>err instanceof XRayStreamError&&err.code==="INVALID_DATA"&&/invalid/i.test(err.message));
 await assert.rejects(readXRayStream(stream("data: "+"x".repeat(300000),65536),()=>{}),err=>err instanceof XRayStreamError&&err.code==="PAYLOAD_TOO_LARGE"&&/large/i.test(err.message));

 const tenSources={type:"sources",title:"真实问题",sourceCount:30,sources:Array.from({length:10},(_,i)=>({...source,id:"s"+i}))};
 const tenDone={type:"done",data:{id:"test10",title:"十卡问题",nodes:Array.from({length:10},(_,i)=>({id:"n"+i})),sliders:Array.from({length:4},(_,i)=>({id:"axis_"+i}))}};
 const seenTen=[];
 await readXRayStream(stream(frame(tenSources)+frame(tenDone),64),e=>seenTen.push(e));
 assert.equal(seenTen[0].sourceCount,30);
 assert.equal(seenTen[1].data.nodes.length,10);

 const overSources={...tenSources,sourceCount:31};
 await assert.rejects(readXRayStream(stream(frame(overSources)+frame(tenDone),64),()=>{}),err=>err instanceof XRayStreamError&&err.code==="INVALID_DATA");
 const overNodesDone={type:"done",data:{...tenDone.data,nodes:Array.from({length:11},(_,i)=>({id:"n"+i}))}};
 await assert.rejects(readXRayStream(stream(frame(tenSources)+frame(overNodesDone),64),()=>{}),err=>err instanceof XRayStreamError&&err.code==="INVALID_DATA");

 const {NextRequest}=require("next/server"),guard=require("../lib/api-guard.ts"),live=require("../lib/xray-live.ts"),intent=require("../lib/xray-question-intent.ts");
 const original={guard:guard.guardJsonPost,analyze:live.analyzeXRayQuestion,prepare:intent.prepareXRayQuestion};
 let release,started=false;
 const gate=new Promise(r=>{release=r});
 try {
  guard.guardJsonPost=async req=>{if(req.headers.get("origin")!=="https://xray.example")throw new (require("../lib/xray-server-policy.ts").ServerPolicyError)("INVALID_ORIGIN",403,"denied")};
  intent.prepareXRayQuestion=async()=>({kind:"decision",query:"测试流式问题"});
  live.analyzeXRayQuestion=async(_q,_l,_deadline,notify)=>{started=true;notify?.(sources);await gate;return done.data};
  const {POST}=require("../app/api/xray/analyze/route.ts");
  const req=(origin="https://xray.example",accept="text/event-stream")=>new NextRequest("https://xray.example/api/xray/analyze",{method:"POST",headers:{origin,accept,"content-type":"application/json"},body:JSON.stringify({query:"测试流式问题"})});
  const denied=await POST(req("https://evil.example"));assert.equal(denied.status,403);assert.ok(!denied.headers.get("content-type").includes("event-stream"));assert.equal(started,false);
  const response=await POST(req());assert.ok(response.headers.get("content-type").startsWith("text/event-stream"));
  let sawSources;const observed=new Promise(r=>{sawSources=r});const events=[];
  const reading=readXRayStream(response.body,e=>{events.push(e);if(e.type==="sources")sawSources()});
  await Promise.race([observed,new Promise((_,reject)=>setTimeout(()=>reject(Error("sources were held until model completion")),500))]);
  assert.equal(events.some(e=>e.type==="done"),false);release();await reading;assert.equal(events.at(-1).type,"done");
  const json=await POST(req(undefined,"application/json"));assert.deepEqual((await json.json()).data,done.data);
  const badInput=new NextRequest("https://xray.example/api/xray/analyze",{method:"POST",headers:{origin:"https://xray.example",accept:"text/event-stream","content-type":"application/json"},body:JSON.stringify({query:""})});
  assert.equal((await POST(badInput)).status,400,"invalid input must fail before stream headers are sent");
  intent.prepareXRayQuestion=async()=>({kind:"suggestion",query:"Python为什么运行慢",reason:"比较优化做法",question:"Python运行慢该如何优化"});
  const suggestionEvents=[];await readXRayStream((await POST(req())).body,e=>suggestionEvents.push(e));assert.equal(suggestionEvents.at(-1).type,"suggestion");
  intent.prepareXRayQuestion=async()=>({kind:"decision",query:"测试流式问题"});
  let finishCancelled;const cancellationGate=new Promise(r=>{finishCancelled=r});
  live.analyzeXRayQuestion=async(_q,_l,_d,notify)=>{await cancellationGate;notify?.(sources);return done.data};
  const cancelled=(await POST(req())).body.getReader();await cancelled.read();await cancelled.cancel();finishCancelled();
  await new Promise(r=>setTimeout(r,10));
  live.analyzeXRayQuestion=async()=>{throw Error("private upstream details must not appear")};
  const errorEvents=[];await readXRayStream((await POST(req())).body,e=>errorEvents.push(e));assert.equal(errorEvents.at(-1).type,"error");assert.ok(!JSON.stringify(errorEvents).includes("private upstream"));
 }finally {release();guard.guardJsonPost=original.guard;live.analyzeXRayQuestion=original.analyze;intent.prepareXRayQuestion=original.prepare;}
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server"),{XRayLoadingSandbox}=require("../components/xray/XRayLoadingSandbox.tsx");
 const markup=renderToStaticMarkup(React.createElement(XRayLoadingSandbox,{query:"新问题",phase:"searching",elapsed:0,sources:[],isEn:false}));
 assert.ok(markup.includes("data-testid=\"xray-loading-board\""));assert.ok(markup.includes("新问题"));assert.ok(!markup.includes("0 条适合"));
 const previews=renderToStaticMarkup(React.createElement(XRayLoadingSandbox,{query:"新问题",phase:"analyzing",elapsed:3,sources:[source],isEn:false}));
 assert.ok(previews.includes(source.title)&&previews.includes(source.url)&&previews.includes("尚未完成条件核验"));
 console.log("PASS: immediate shell, early real sources, split UTF-8/SSE, safe links, bounded frames, complete/error semantics, pre-stream guards and JSON compatibility.");
})().catch(e=>{console.error(e);process.exitCode=1});
