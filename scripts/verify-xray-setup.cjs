const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { conditionSetupProgress } = require("../components/xray/xray-condition-setup.ts");
const sliders = [{ id: "budget", kind: "range" }, { id: "goals", kind: "choice" }];
assert.equal(conditionSetupProgress(sliders, { budget: null, goals: [] }, []).ready, false);
assert.equal(conditionSetupProgress(sliders, { budget: 0, goals: [] }, []).completed, 1, "零档也是明确答案");
assert.equal(conditionSetupProgress(sliders, { budget: 0, goals: [0, 3] }, []).ready, true);
assert.equal(conditionSetupProgress(sliders, { budget: 0, goals: [] }, ["goals"]).ready, true);
assert.equal(conditionSetupProgress(sliders, { budget: null, goals: [] }, ["other"]).completed, 0);
for (const value of [-1, 4, NaN, 1.5, [], "0"]) assert.equal(conditionSetupProgress(sliders, { budget: value }, []).completed, 0);
for (const value of [[], [4], [1.5], ["1"], 1]) assert.equal(conditionSetupProgress(sliders, { goals: value }, []).completed, 0);
const custom = { label: "自述", position: 1.5, matchedLevels: [1], neighborLevels: [2], explanation: "用户描述", userInput: "具体情况" };
assert.equal(conditionSetupProgress(sliders, { budget: custom, goals: [2] }, []).ready, true);
const untouched = { budget: null, goals: [] };
assert.equal(conditionSetupProgress(sliders, untouched, ["budget", "goals"]).ready, true);
assert.deepEqual(untouched, { budget: null, goals: [] }, "跳过不能伪造选择");
assert.equal(conditionSetupProgress([], {}, []).ready, true, "无条件时不会卡死");
console.log("PASS 条件先选：未选、零档、多选、自述、跳过及非法值边界");
