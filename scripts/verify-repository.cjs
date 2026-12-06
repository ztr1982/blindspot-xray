// Inspect Git candidates rather than walking ignored local/private directories.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const errors = [];
let candidates;
try {
  candidates = [...new Set(execFileSync("git", [
    "ls-files", "--cached", "--others", "--exclude-standard", "-z",
  ], { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }).split("\0"))]
    .filter(file => file && fs.existsSync(path.join(root, file)));
} catch {
  console.error("FAIL: run this check inside a Git checkout with Git installed.");
  process.exit(1);
}

const forbiddenDirectories = /(^|\/)(?:node_modules|\.next|_research|\.agent-board|\.agents|\.workbuddy|\.vercel|out|build|dist)(?:\/|$)/;
for (const file of candidates) {
  const name = path.posix.basename(file);
  if (forbiddenDirectories.test(file) ||
      (name.startsWith(".env") && file !== ".env.example") ||
      name === "AGENTS.md" || /\.(?:log|tsbuildinfo|zip)$/i.test(name)) {
    errors.push(`Local/generated/private file is a Git candidate: ${file}`);
  }
}

const required = [
  "package.json", "package-lock.json", ".env.example",
  "public/theme-init.js", "public/fonts/mashanzheng-9chars.woff2",
  "public/fonts/mashanzheng-extra-2chars.woff2", "public/fonts/OFL-MaShanZheng.txt",
  "public/kanshan/kanshan-3d.png", "public/kanshan/kanshan-xray-cover.jpg",
  "components/xray/local-memory-store.ts", "components/xray/LocalMemoryModal.tsx",
  "docs/mockPrism.json", "data/fixtures/kaoyan.json",
  "components/xray/xray-flagship-mock.ts",
  ".github/workflows/verify.yml", ".editorconfig", ".gitattributes",
];
for (const file of required) {
  if (!candidates.includes(file)) errors.push(`Required delivery file is missing: ${file}`);
}

// Current maintained docs only; dated archive/baseline documents are historical.
const currentDocs = [
  "README.md", "CONTRIBUTING.md", "docs/README.md", "docs/ARCHITECTURE.md",
  "docs/DECISIONS.md", "docs/DEPLOYMENT.md", "docs/TESTING.md",
  "docs/PERSONAL_CONTEXT.md", "docs/AI_RELIABILITY.md", "docs/archive/README.md",
];
const candidateSet = new Set(candidates);
let linksChecked = 0;
for (const file of currentDocs) {
  if (!candidateSet.has(file)) {
    errors.push(`Current documentation is missing: ${file}`);
    continue;
  }
  const content = fs.readFileSync(path.join(root, file), "utf8");
  if (content.charCodeAt(0) === 0xfeff) errors.push(`UTF-8 BOM in documentation: ${file}`);
  for (const match of content.matchAll(/\]\((<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = match[1].replace(/^<|>$/g, "");
    if (/^(?:https?:|mailto:|#)/i.test(target)) continue;
    if (/^(?:file:|[a-z]:[\\/])/i.test(target)) {
      errors.push(`Machine-specific link in ${file}`);
      continue;
    }
    let local;
    try { local = decodeURIComponent(target.split(/[?#]/)[0]); }
    catch { errors.push(`Invalid link encoding in ${file}`); continue; }
    const resolved = path.resolve(path.dirname(path.join(root, file)), local);
    const relative = path.relative(root, resolved).split(path.sep).join("/");
    const hasCandidate = candidateSet.has(relative) ||
      candidates.some(candidate => candidate.startsWith(relative + "/"));
    if (relative.startsWith("../") || path.isAbsolute(relative) || !hasCandidate) {
      errors.push(`Broken or non-deliverable link in ${file}: ${target}`);
    }
    linksChecked++;
  }
}

if (errors.length) {
  for (const error of errors) console.error(`FAIL: ${error}`);
  process.exitCode = 1;
} else {
  console.log(`PASS repository: ${candidates.length} candidate files, ${linksChecked} local documentation links`);
}
