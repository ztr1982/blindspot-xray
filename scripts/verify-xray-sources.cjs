const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const zhihu = require("../lib/zhihu.ts");
const { xraySourceKey, rankXRaySources, buildXRaySearchQueries, collectXRaySources, MIN_XRAY_SOURCES } = require("../lib/xray-sources.ts");
function source(id, extra = {}) {
  return { id: "s" + id, summary: "独立来源" + id + "提供了不同的实践条件和可逐字核验的摘要依据，请按实际情境核对。", url: "https://www.zhihu.com/question/123/answer/" + id, authorName: "作者" + id, voteupCount: id, selectedComments: [], ...extra };
}
assert.equal(MIN_XRAY_SOURCES, 1);
assert.equal(xraySourceKey(source(1)), "answer:1");
assert.equal(xraySourceKey({ url: "https://www.zhihu.com/answer/1?utm_source=test#x" }), "answer:1");
assert.equal(xraySourceKey({ url: "https://zhuanlan.zhihu.com/p/123?utm_source=test" }), "article:123");
assert.equal(xraySourceKey({ url: "https://example.com/question/123/answer/1" }), null);
const preferred = source(1, { voteupCount: 500, authorityLevel: 4, authorBadgeText: "接口认证信息" });
const duplicate = source(99, { url: "https://www.zhihu.com/answer/1?utm_source=other", summary: preferred.summary, voteupCount: 1 });
const ranked = rankXRaySources([source(2), duplicate, preferred, source(3), source(4)]);
assert.equal(ranked.length, 4);
assert.equal(ranked[0].voteupCount, 500);
assert.equal(new Set(ranked.map(xraySourceKey)).size, ranked.length);
const sameSummary = source(5, { summary: source(2).summary });
assert.equal(rankXRaySources([source(2), sameSummary]).length, 1);
const diverse = rankXRaySources([source(1, { authorName: "同作者", voteupCount: 1000 }), source(2, { authorName: "同作者", voteupCount: 900 }), source(3, { voteupCount: 10 })]);
assert.notEqual(diverse[0].authorName, diverse[1].authorName);
const keywords = buildXRaySearchQueries("长期熬夜有什么补救方法");
assert.ok(keywords.length >= 2 && keywords.length <= 4);
assert.ok(keywords.every((query) => query.includes("熬夜")));
assert.equal(new Set(keywords).size, keywords.length);

(async () => {
  const original = zhihu.searchZhihuSummaries;
  const called = [];
  let active = 0, maximumActive = 0;
  try {
    zhihu.searchZhihuSummaries = async (query) => {
      called.push(query); active++; maximumActive = Math.max(maximumActive, active);
      await Promise.resolve();
      active--;
      const offset = called.length === 1 ? 0 : called.length === 2 ? 2 : 5;
      return Array.from({ length: 3 }, (_, index) => source(offset + index + 1));
    };
    const pool = await collectXRaySources("长期熬夜有什么补救方法");
    assert.ok(pool.length >= 6);
    assert.equal(new Set(pool.map(xraySourceKey)).size, pool.length);
    assert.ok(called.length <= 3);
    assert.equal(maximumActive, 1);
    const callsAfterFirst = called.length;
    await collectXRaySources("长期熬夜有什么补救方法");
    assert.equal(called.length, callsAfterFirst);
    zhihu.searchZhihuSummaries = async () => { throw new Error("upstream unavailable"); };
    const fallback = await collectXRaySources("已有六个来源时补搜失败", Array.from({ length: 6 }, (_, index) => source(index + 1)), { expand: true });
    assert.equal(fallback.length, 6);
    await assert.rejects(collectXRaySources("没有任何可用来源"), /upstream unavailable/);
    let blockedCalls = 0;
    zhihu.searchZhihuSummaries = async () => { blockedCalls++; throw new zhihu.ZhihuRateLimitError("quota exhausted"); };
    await assert.rejects(collectXRaySources("额度耗尽时不再补搜"), zhihu.ZhihuRateLimitError);
    assert.equal(blockedCalls, 1);
  } finally { zhihu.searchZhihuSummaries = original; }
  console.log("PASS: canonical source identity, tracking/short URL deduplication, real quality signals, author diversity, bounded sequential searches, cached snapshots, stop-on-quota behavior, and partial search failure.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
