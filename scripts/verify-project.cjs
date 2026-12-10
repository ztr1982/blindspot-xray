// Deterministic checks only: no real upstream, .env loading, installs or builds.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const checks = [
  "verify-repository.cjs",
  "verify-advice-integrity.cjs",
  "verify-onboarding-tours.cjs",
  "verify-decision-checkup.cjs",
  "verify-decision-input-fit.cjs",
  "verify-decision-journey.cjs",
  "verify-xray-question-intent.cjs",
  "verify-xray-live.cjs",
  "verify-xray-sources.cjs",
  "verify-xray-setup.cjs",
  "verify-xray-stance.cjs",
  "verify-xray-stream.cjs",
  "verify-xray-merged.cjs",
  "verify-fact-bench.cjs",
  "verify-llm-request-options.cjs",
  "verify-ai-reliability.cjs",
  "verify-generous-generation.cjs",
  "verify-normal-input.cjs",
  "verify-runtime-diagnostics.cjs",
  "verify-backend-guards.cjs",
  "verify-prism-store-env.cjs",
  "verify-security-hardening.cjs",
  "verify-security-boundaries.cjs",
  "verify-personal-context.cjs",
  "verify-local-memory.cjs",
  "verify-kanshan-condition.cjs",
  "verify-new-features.cjs",
  "verify-zhihu-oauth.mjs",
];

for (const [index, file] of checks.entries()) {
  console.log(`\n[${index + 1}/${checks.length}] ${file}`);
  const result = spawnSync(process.execPath, [path.join(__dirname, file)], {
    cwd: root,
    stdio: "inherit",
  });
  if (result.error || result.status !== 0) {
    console.error(`FAIL ${file} (exit ${result.status ?? "unavailable"})`);
    process.exit(result.status && result.status > 0 ? result.status : 1);
  }
}
console.log(`\nPASS ${checks.length} offline checks`);
