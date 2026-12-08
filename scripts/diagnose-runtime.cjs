// Read-only diagnostics. No model/search/Redis calls; never prints credential values.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const root = path.resolve(option("--root") || process.cwd());
const mode = option("--mode") || (process.env.NODE_ENV === "production" ? "production" : "development");
if (!["development", "production"].includes(mode)) {
  console.error("Use --mode development or --mode production"); process.exit(2);
}
const git = parts => {
  try { return execFileSync("git", parts, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); }
  catch { return null; }
};
const readJson = file => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } };
const hash = value => crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
const endpointId = raw => {
  try { const u = new URL(raw); return hash(u.origin + u.pathname.replace(/\/+$/, "")); } catch { return null; }
};
const envFiles = [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"];
const fileMetadata = envFiles.filter(file => fs.existsSync(path.join(root, file))).map(file => {
  const bytes = fs.readFileSync(path.join(root, file));
  return { file, utf16: bytes[0] === 255 && bytes[1] === 254 || bytes[0] === 254 && bytes[1] === 255,
    utf8BOM: bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 };
});
let envLoader = "next";
try {
  process.env.NODE_ENV = mode; // Only this diagnostic process, never the running app or OS configuration.
  const nextEnv = require(require.resolve("@next/env", { paths: [root] }));
  nextEnv.loadEnvConfig(root, mode === "development", { info() {}, error() {} });
} catch {
  envLoader = "metadata-fallback";
  for (const file of envFiles) {
    try {
      const text = fs.readFileSync(path.join(root, file), "utf8").replace(/^\uFEFF/, "");
      for (const line of text.split(/\r?\n/)) {
        const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
        if (!m || Object.hasOwn(process.env, m[1])) continue;
        process.env[m[1]] = m[2].trim().replace(/^(["'])([\s\S]*)\1$/, "$2");
      }
    } catch { /* Missing optional file. */ }
  }
}
const env = process.env;
const present = key => Boolean(env[key]?.trim());
const keys = ["ZHIHU_ACCESS_SECRET", "LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL", "NEXT_PUBLIC_APP_URL",
  "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"];
const configurationPresent = Object.fromEntries(keys.map(key => [key, present(key)]));
const explicit = present("UPSTASH_REDIS_REST_URL") || present("UPSTASH_REDIS_REST_TOKEN");
const redisConfigured = explicit
  ? present("UPSTASH_REDIS_REST_URL") && present("UPSTASH_REDIS_REST_TOKEN")
  : present("KV_REST_API_URL") && present("KV_REST_API_TOKEN");
const hosted = mode === "production" || env.DEPLOYMENT_TARGET === "cloud" ||
  ["VERCEL", "AWS_LAMBDA_FUNCTION_NAME", "K_SERVICE", "TCB_ENV", "SCF_FUNCTIONNAME", "RENDER", "RAILWAY_ENVIRONMENT", "WEBSITE_INSTANCE_ID", "NETLIFY", "CF_PAGES"].some(present);
const limit = (key, fallback, maximum) => {
  const value = Number(env[key]); return Number.isSafeInteger(value) && value > 0 ? Math.min(value, maximum) : fallback;
};
const liveLimit = limit("DAILY_LIVE_LIMIT", 15, 1000);
const critical = ["package-lock.json", "lib/xray-stream.ts", "lib/xray-live.ts", "lib/prism-store.ts", "lib/cloud-runtime.ts",
  "components/xray/LiveXRaySandbox.tsx", "lib/llm-transport.ts", "lib/ai-exploration.ts"];
const fingerprints = Object.fromEntries(critical.map(file => {
  try { return [file, hash(fs.readFileSync(path.join(root, file)))]; } catch { return [file, null]; }
}));
const versions = Object.fromEntries(["next", "react", "react-dom", "typescript"].map(name => {
  try { return [name, readJson(require.resolve(name + "/package.json", { paths: [root] }))?.version ?? null]; }
  catch { return [name, null]; }
}));
const tracked = git(["ls-files", "-z"])?.split("\0").filter(Boolean) ?? [];
const ignored = git(["ls-files", "--others", "--ignored", "--exclude-standard", "-z", "--", "app", "components", "lib", "scripts", "data", "public"])?.split("\0").filter(Boolean) ?? [];
const notes = [];
if (hosted && !redisConfigured) notes.push("Production/cloud mode requires a complete writable Redis REST pair.");
if (explicit && !redisConfigured) notes.push("Explicit Redis configuration is incomplete; KV credentials will not be mixed in.");
if (!hosted && !redisConfigured) notes.push("Development uses process-local cache and counters; restarting resets them. Cloud shared counters persist.");
if (fileMetadata.some(file => file.utf16)) notes.push("An environment file is UTF-16; save it as UTF-8 without BOM.");
if (!configurationPresent.ZHIHU_ACCESS_SECRET) notes.push("No Zhihu HTTP secret. Development may use a separately installed/authenticated official CLI; a Git clone does not include that login.");
if (!configurationPresent.LLM_API_KEY || !configurationPresent.LLM_BASE_URL || !configurationPresent.LLM_MODEL) notes.push("Model configuration is incomplete.");
if (Number(process.versions.node.split(".")[0]) !== 22) notes.push("Project documentation recommends Node 22 LTS. Compare versions before treating this as the cause.");
notes.push("Browser history may display a saved result without calling the API. HTTP 200 SSE can still end with a business error event.");
notes.push("This is a separate diagnostic process using the selected startup mode, not the environment of an already-running server. Check NEXT_PUBLIC_APP_URL against the address you open.");
let cliInstalled = false;
const cliHome = env.ZHIHU_CLI_HOME || (process.platform === "win32" && env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, "ZhihuCLI") : path.join(os.homedir(), ".local", "share", "zhihu-cli"));
try { cliInstalled = fs.existsSync(path.join(cliHome, "current", process.platform === "win32" ? "zhihu-cli.exe" : "zhihu-cli")); } catch {}
const report = {
  diagnosticVersion: 1, readOnly: true, noUpstreamCalls: true,
  git: { head: git(["rev-parse", "HEAD"]), trackedFiles: tracked.length, ignoredRuntimeFiles: ignored,
    trackedCredentialFileCount: tracked.filter(file => /^\.env/.test(file) && file !== ".env.example").length },
  runtime: { node: process.version, platform: process.platform, mode, hosted, installed: versions, productionBuildPresent: fs.existsSync(path.join(root, ".next", "BUILD_ID")) },
  environment: { loader: envLoader, files: fileMetadata, configurationPresent },
  storage: { mode: redisConfigured ? "shared-redis" : hosted ? "shared-store-missing" : "process-memory", redisEndpointId: redisConfigured ? endpointId(explicit ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL) : null },
  modelEndpointId: present("LLM_BASE_URL") ? endpointId(env.LLM_BASE_URL) : null,
  modelId: present("LLM_MODEL") ? hash(env.LLM_MODEL.trim()) : null,
  budgets: { dailyAnalysis: liveLimit, dailyModelCalls: limit("DAILY_MODEL_CALL_LIMIT", liveLimit * 4, 5000), dailySourceReads: limit("DAILY_SOURCE_READ_LIMIT", liveLimit * 10, 10000), ordinaryPostsPer10Min: limit("IP_RATE_LIMIT", 45, 1000) },
  officialCliInstalled: cliInstalled, fingerprints, notes,
};
console.log(JSON.stringify(report, null, 2));
