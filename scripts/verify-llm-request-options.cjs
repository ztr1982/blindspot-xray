const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText, filename);
const { structuredModelOptions } = require("../lib/llm-request-options.ts");
for (const base of [
  "https://api.deepseek.com",
  "https://api.deepseek.com/v1",
  "https://api.deepseek.com/v1/",
  "https://api.deepseek.com/chat/completions",
  "https://api.deepseek.com/chat/completions/",
  "https://api.deepseek.com/v1/chat/completions",
  "https://api.deepseek.com/v1/chat/completions/",
]) {
  for (const model of ["deepseek-flash", "deepseek-v4-pro"]) {
    assert.deepEqual(structuredModelOptions(base,model), {thinking:{type:"disabled"}});
  }
}
for (const base of ["https://model.example/v1", "https://api.deepseek.com.example/v1", "http://api.deepseek.com", "https://api.deepseek.com:8443", "https://api.deepseek.com/anthropic", "not-a-url"]) {
  assert.deepEqual(structuredModelOptions(base,"deepseek-flash"), {});
}
assert.deepEqual(structuredModelOptions("https://api.deepseek.com","unknown-model"), {});
assert.deepEqual(structuredModelOptions("https://developer.zhihu.com/api/v1","deepseek-flash"), {});
console.log("PASS: official DeepSeek non-thinking extraction; other providers, models and API formats unchanged.");
