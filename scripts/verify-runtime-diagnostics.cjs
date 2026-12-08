// The portable diagnostic must never reveal even synthetic credential values or contact services.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "prism-runtime-diag-"));
try {
  const secret = "SYNTHETIC_PRIVATE_VALUE_NEVER_PRINT";
  const address = "https://synthetic-redis.invalid/";
  fs.writeFileSync(path.join(temp, ".env.local"), `LLM_API_KEY=${secret}\nLLM_BASE_URL=https://synthetic-model.invalid/v1\nLLM_MODEL=test\nZHIHU_ACCESS_SECRET=${secret}\nUPSTASH_REDIS_REST_URL=${address}\nUPSTASH_REDIS_REST_TOKEN=${secret}\nDAILY_LIVE_LIMIT=25\n`, "utf8");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^(?:LLM_|ZHIHU_|UPSTASH_|KV_|DAILY_|VERCEL|DEPLOYMENT_TARGET|TCB_ENV|SCF_FUNCTIONNAME|AWS_LAMBDA_FUNCTION_NAME|K_SERVICE|RENDER|RAILWAY_|WEBSITE_INSTANCE_ID|NETLIFY|CF_PAGES|IP_RATE_LIMIT)/.test(key)) delete env[key];
  const script = path.join(__dirname, "diagnose-runtime.cjs");
  const output = execFileSync(process.execPath, [script, "--root", temp, "--mode", "production"], { env, encoding: "utf8" });
  assert.ok(!output.includes(secret)); assert.ok(!output.includes(address)); assert.ok(!output.includes("synthetic-model.invalid"));
  const report = JSON.parse(output);
  assert.equal(report.readOnly, true); assert.equal(report.noUpstreamCalls, true);
  assert.equal(report.storage.mode, "shared-redis"); assert.ok(report.storage.redisEndpointId);
  assert.equal(report.environment.configurationPresent.LLM_API_KEY, true);
  assert.ok(!Object.hasOwn(report.budgets, "dailyAnalysis"));
  assert.equal(report.budgets.dailyModelCalls, 60);
  assert.equal(report.budgets.dailySourceReads, 150);
  fs.writeFileSync(path.join(temp, ".env.local"), "LLM_API_KEY=\nDAILY_MODEL_CALL_LIMIT=42\nDAILY_SOURCE_READ_LIMIT=120\n", "utf8");
  const noRedis = JSON.parse(execFileSync(process.execPath, [script, "--root", temp, "--mode", "production"], { env, encoding: "utf8" }));
  assert.equal(noRedis.storage.mode, "shared-store-missing");
  assert.equal(noRedis.budgets.dailyModelCalls, 42);
  assert.equal(noRedis.budgets.dailySourceReads, 120);
  const dev = JSON.parse(execFileSync(process.execPath, [script, "--root", temp, "--mode", "development"], { env, encoding: "utf8" }));
  assert.equal(dev.storage.mode, "process-memory");
  assert.ok(dev.notes.some(note => note.includes("Browser history")));
  console.log("PASS runtime diagnostics: no credential/endpoint disclosure; no upstream calls; safe mode, budget and cache comparison.");
} finally {
  const resolved = path.resolve(temp), prefix = path.join(path.resolve(os.tmpdir()), "prism-runtime-diag-");
  if (!resolved.startsWith(prefix)) throw new Error("Unexpected diagnostic test cleanup path");
  fs.rmSync(resolved, { recursive: true, force: true });
}
