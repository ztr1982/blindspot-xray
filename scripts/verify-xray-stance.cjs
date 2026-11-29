// 立场覆盖判定的单元回归：不联网、不调用模型，只验证纯函数 evaluateStanceCoverage。
// 与 scripts/verify-xray-merged.cjs 采用同一套 typescript 转译手法。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (id, parent, ...args) {
  return originalResolve.call(this, id.startsWith("@/") ? path.join(__dirname, "..", id.slice(2)) : id, parent, ...args);
};
for (const extension of [".ts", ".tsx"]) {
  require.extensions[extension] = (mod, filename) => mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
}

const live = require("../lib/xray-live.ts");

const poles = [
  { id: "opt_1", label: "留在一线", tone: "positive" },
  { id: "opt_2", label: "回老家", tone: "caution" },
  { id: "opt_3", label: "看情况/折中", tone: "neutral" },
];

function node(id, stanceId) {
  return {
    id,
    stanceId,
    shortClaim: "测试用逐字观点句",
    summary: "测试用摘要。测试用逐字观点句。",
    url: "https://www.zhihu.com/question/1/answer/" + id,
    authorName: "测试作者",
    voteupCount: 1,
    effortScore: 50,
    requirements: [{ sliderId: "axis_0", allowedLevels: [1, 2], minLevel: 1, evidence: "测试用" }],
    selectedComments: [],
  };
}

function build(stanceIds, options = {}) {
  return {
    id: "query_test",
    questionId: "1",
    title: "测试问题",
    questionUrl: "https://www.zhihu.com/question/1",
    updatedAt: "2026-11-29",
    sampleLabel: "测试",
    questionMode: options.questionMode || "binary",
    stances: options.stances || poles,
    sliders: [],
    nodes: stanceIds.map((stanceId, index) => node("n" + index, stanceId)),
    xrayHooks: [],
    blindSpots: [],
  };
}

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push("[PASS] " + name);
  } catch (error) {
    results.push("[FAIL] " + name + " :: " + (error && error.message));
    process.exitCode = 1;
  }
}

// 1) 两侧均衡：5/5/0，应判定达标且不产生提示
check("balanced 5/5/0 passes without notice", () => {
  const report = live.evaluateStanceCoverage(build([
    "opt_1", "opt_1", "opt_1", "opt_1", "opt_1",
    "opt_2", "opt_2", "opt_2", "opt_2", "opt_2",
  ]));
  assert.equal(report.eligible, true);
  assert.equal(report.ok, true);
  assert.equal(report.notice, null);
  assert.equal(report.neutralCount, 0);
});

// 2) 塌缩成折中：8 折中 / 0 / 2，应判定不达标并点名缺失一侧
check("collapsed 0/2/8 fails and names the missing side", () => {
  const report = live.evaluateStanceCoverage(build([
    "opt_3", "opt_3", "opt_3", "opt_3", "opt_3", "opt_3", "opt_3", "opt_3",
    "opt_2", "opt_2",
  ]));
  assert.equal(report.eligible, true);
  assert.equal(report.ok, false);
  assert.equal(report.missing.length, 1);
  assert.equal(report.missing[0].id, "opt_1");
  assert.ok(report.notice && report.notice.includes("留在一线"), "notice should name the empty side");
  assert.ok(report.neutralShare > 0.4);
});

// 3) 折中超限但两侧都够：应判定不达标，提示折中偏多
check("neutral over 40 percent fails even when both sides have cards", () => {
  const report = live.evaluateStanceCoverage(build([
    "opt_1", "opt_1", "opt_2", "opt_2", "opt_3", "opt_3", "opt_3", "opt_3",
  ]));
  assert.equal(report.eligible, true);
  assert.equal(report.ok, false);
  assert.equal(report.missing.length, 0);
  assert.ok(report.notice && report.notice.length > 0);
});

// 4) 6 源以内（verify-xray-merged 的 mock 池）与多选项题：整条链路必须不介入
check("small pool and multi_option are not eligible", () => {
  const small = live.evaluateStanceCoverage(build([
    "opt_1", "opt_2", "opt_3", "opt_3", "opt_3", "opt_3",
  ]));
  assert.equal(small.eligible, false);
  assert.equal(small.ok, true);
  assert.equal(small.notice, null);

  const multi = live.evaluateStanceCoverage(build([
    "opt_1", "opt_2", "opt_2", "opt_2", "opt_2", "opt_2", "opt_2",
  ], { questionMode: "multi_option" }));
  assert.equal(multi.eligible, false);
  assert.equal(multi.ok, true);
  assert.equal(multi.notice, null);
});

// 5) 英文提示不得为空，且与中文同样点名缺失侧
check("english notice names the empty side", () => {
  const report = live.evaluateStanceCoverage(build([
    "opt_3", "opt_3", "opt_3", "opt_3", "opt_3", "opt_2", "opt_2",
  ]), "en");
  assert.equal(report.ok, false);
  assert.ok(report.notice && /留在一线|Undecided|spectrum/i.test(report.notice));
});

for (const line of results) console.log(line);
const failed = results.filter((line) => line.startsWith("[FAIL]")).length;
console.log("stance coverage checks: " + (results.length - failed) + "/" + results.length + " passed");
if (failed > 0) process.exit(1);
console.log("PASS: stance coverage thresholds, missing-side notice and small-pool guard.");
