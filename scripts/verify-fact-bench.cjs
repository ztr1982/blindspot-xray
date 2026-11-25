const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

require.extensions[".ts"] = (mod, filename) => {
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename,
  );
};

const zhihu = require("../lib/zhihu.ts");
const factBench = require("../lib/xray-fact-bench.ts");
const {
  FLAGSHIP_KAOYAN_DATA,
  FLAGSHIP_KAOYAN_FACT_BENCH,
  FLAGSHIP_KAOYAN_FACT_BENCH_EN,
} = require("../components/xray/xray-flagship-mock.ts");

const baseNodes = [
  {
    id: "n1",
    shortClaim: "早点工作积攒经验更值钱",
    keyPoints: ["有些专业，经验远比一纸学历值钱。"],
    authorName: "答主甲",
    voteupCount: 42,
    editTime: 1740000000,
  },
  {
    id: "n2",
    shortClaim: "科研和体制内核心岗硬卡硕士门槛",
    keyPoints: ["学历就是一道硬门槛。"],
    authorName: "答主乙",
    voteupCount: 64,
    editTime: 1740100000,
  },
  {
    id: "n3",
    shortClaim: "备考需要内心认可而不是纠结犹豫",
    authorName: "答主丙",
    voteupCount: 18,
  },
];

(async () => {
  // 1) 过滤规则：zhihu.com / zhuanlan.zhihu.com / http:// / 黑名单域名 / AuthorityLevel < 3
  const mixedItems = [
    {
      Title: "知乎站内文章不应入选",
      ContentText: "这是一段足够长的知乎站内文章摘要，长度超过二十四个字用于测试站内自循环过滤。",
      Url: "https://zhuanlan.zhihu.com/p/123456",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "知乎主站问题不应入选",
      ContentText: "这是一段足够长的知乎主站回答摘要，长度超过二十四个字用于测试站内自循环过滤。",
      Url: "https://www.zhihu.com/question/123/answer/456",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "非 HTTPS 链接不应入选",
      ContentText: "这是一段足够长的明文 HTTP 摘要内容，长度超过二十四个字用于测试协议硬过滤。",
      Url: "http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/202501/t20250101.html",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "低质黑名单百家号不应入选",
      ContentText: "这是一段足够长的自媒体聚合站点摘要内容，长度超过二十四个字用于测试域名黑名单。",
      Url: "https://baijiahao.baidu.com/s?id=123456789",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "低权威 L2 来源不应入选",
      ContentText: "这是一段足够长的普通外部页面摘要内容，长度超过二十四个字但权威等级仅有二。",
      Url: "https://example.org/blog/post-1",
      EditTime: 1741000000,
      AuthorityLevel: "2",
    },
    {
      Title: "<em>教育部</em> 2025 年高校毕业生就业与考研招录公开统计",
      ContentText: "教育部公开数据显示，2025 年全国硕士研究生报名人数较上年有所回落，部分实务类岗位更看重项目履历与实习经历。",
      Url: "https://www.moe.gov.cn/jyb_xwfb/s5147/202503/t20250301_1.html?utm_source=test",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "缺时间戳的高权威研究综述",
      ContentText: "中国教育科学研究院研究表明，研发与核心技术岗的学历门槛与行业周期密切相关，需区分专业门类判断。",
      Url: "https://www.nies.edu.cn/research/report-2025.html",
      EditTime: "not-a-timestamp",
      AuthorityLevel: "3",
    },
  ];

  const filtered = zhihu.filterGlobalAuthoritativeItems(mixedItems, 10);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].host, "www.moe.gov.cn");
  assert.equal(filtered[0].authorityLevel, 4);
  assert.equal(filtered[0].title, "教育部 2025 年高校毕业生就业与考研招录公开统计");
  assert.ok(typeof filtered[0].publishedLabel === "string" && /^\d{4}-\d{2}$/.test(filtered[0].publishedLabel));

  // 2) 非法或缺失 EditTime 严格返回 null，绝不伪造年份
  assert.equal(zhihu.parseZhihuTimestamp("invalid"), null);
  assert.equal(zhihu.parseZhihuTimestamp(0), null);
  assert.equal(filtered[1].host, "www.nies.edu.cn");
  assert.equal(filtered[1].editTime, null);
  assert.equal(filtered[1].publishedLabel, null);

  const originalSearch = zhihu.searchGlobalAuthoritative;
  const originalFetch = global.fetch;
  const savedEnv = {
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_BASE_URL: process.env.LLM_BASE_URL,
    LLM_MODEL: process.env.LLM_MODEL,
  };

  try {
    // 3) 0 命中短路门禁：0 次调用 LLM
    let fetchCalls = 0;
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_BASE_URL = "https://llm.example/v1";
    process.env.LLM_MODEL = "test-model";
    zhihu.searchGlobalAuthoritative = async () => [];
    global.fetch = async () => {
      fetchCalls++;
      throw new Error("LLM should not be called when external sources = 0");
    };

    const emptyRes = await factBench.runFactBench({
      question: "毫无站外权威数据的极小众测试问题",
      locale: "zh",
      nodes: baseNodes,
    });
    assert.equal(emptyRes.status, "no_authoritative_sources");
    assert.deepEqual(emptyRes.nodeBenchById, {});
    assert.equal(fetchCalls, 0);

    // 4) 全链路逐卡全覆盖（含漏卡自动补 no_hard_evidence）、防编造、context_shift 优先级、缓存与并发去重
    let searchCalls = 0;
    let llmCalls = 0;
    zhihu.searchGlobalAuthoritative = async () => {
      searchCalls++;
      await new Promise((r) => setTimeout(r, 15));
      return filtered;
    };
    global.fetch = async () => {
      llmCalls++;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  nodeChecks: [
                    {
                      nodeId: "n1",
                      verdictType: "corroborated",
                      externalSourceId: filtered[0].id,
                      externalQuote: "2025 年全国硕士研究生报名人数较上年有所回落，部分实务类岗位更看重项目履历与实习经历。",
                      comparisonNote: "官方公开统计同样提到部分实务岗位看重项目与实习履历。",
                      followUpPrompt: "请问具体哪些实务岗位最看重本科阶段的项目履历？",
                      sourceUrl: "https://evil.example/fake",
                      publishedYear: "1999",
                    },
                    {
                      nodeId: "n1",
                      verdictType: "context_shift",
                      externalSourceId: filtered[1].id,
                      externalQuote: "模型自己编造的一段不存在的引文内容，应当被服务端强制回退替换。",
                      comparisonNote: "最新研究提醒需区分专业门类与当前行业招聘周期。",
                      followUpPrompt: "这波行业周期变化下，哪些专业依然卡死硕士学历？",
                    },
                    {
                      nodeId: "n2",
                      verdictType: "corroborated",
                      externalSourceId: "ext_nonexistent",
                      externalQuote: "无效引文",
                      comparisonNote: "引用不存在源应自动降级。",
                      followUpPrompt: "可补充更多来源吗？",
                    },
                    {
                      nodeId: "fabricated_node",
                      verdictType: "corroborated",
                      externalSourceId: filtered[0].id,
                      externalQuote: "不应入选",
                      comparisonNote: "不存在的节点",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      );
    };

    const reqPayload = {
      question: "毕业后考研还是直接工作？",
      locale: "zh",
      nodes: baseNodes,
    };
    const [r1, r2] = await Promise.all([
      factBench.runFactBench(reqPayload),
      factBench.runFactBench(reqPayload),
    ]);
    assert.equal(r1.status, "ready");
    assert.equal(r2.status, "ready");
    assert.equal(llmCalls, 1);
    assert.equal(searchCalls, 2); // 并发去重：仅触发 1 轮双路并行

    // 命中 30 分钟缓存
    const r3 = await factBench.runFactBench(reqPayload);
    assert.equal(r3.checkedAt, r1.checkedAt);
    assert.equal(llmCalls, 1);

    // 逐卡 100% 覆盖（包含未在模型返回中的 n3）
    assert.equal(Object.keys(r1.nodeBenchById).length, 3);
    assert.equal(r1.nodeBenchById.n1.verdictType, "context_shift");
    assert.ok(filtered[1].summary.includes(r1.nodeBenchById.n1.externalQuote));
    assert.equal(r1.nodeBenchById.n2.verdictType, "no_hard_evidence");
    assert.equal(r1.nodeBenchById.n2.externalSourceId, undefined);
    assert.equal(r1.nodeBenchById.n3.verdictType, "no_hard_evidence");
    assert.equal(r1.nodeBenchById.fabricated_node, undefined);

    // nodeAlerts 优先级：n1 必须保留 context_shift，且无时间戳时绝不伪造年份
    assert.equal(r1.nodeAlerts.n1.kind, "context_shift");
    assert.equal(r1.nodeAlerts.n1.sourceUrl, filtered[1].url);
    assert.equal(r1.nodeAlerts.n1.publishedYear, "");
    assert.equal(r1.nodeAlerts.n2, undefined);

    // 5) LLM 未配置或失败时优雅降级为 sources_only
    delete process.env.LLM_API_KEY;
    const degradedRes = await factBench.runFactBench({
      question: "未配置模型时是否能展示高权威站外摘要",
      locale: "zh",
      nodes: baseNodes,
    });
    assert.equal(degradedRes.status, "sources_only");
    assert.deepEqual(degradedRes.nodeBenchById, {});
    assert.equal(degradedRes.externalSources.length, 2);

    // 6) 旗舰示范题离线真实兜底数据逐字核验
    for (const bench of [FLAGSHIP_KAOYAN_FACT_BENCH, FLAGSHIP_KAOYAN_FACT_BENCH_EN]) {
      const sourceMap = Object.fromEntries(bench.externalSources.map((s) => [s.id, s]));
      for (const s of bench.externalSources) {
        const u = new URL(s.url);
        assert.equal(u.protocol, "https:");
        assert.ok(!u.hostname.endsWith("zhihu.com"));
        assert.ok(s.authorityLevel >= 3);
      }
      for (const n of FLAGSHIP_KAOYAN_DATA.nodes) {
        const entry = bench.nodeBenchById[n.id];
        assert.ok(entry, "missing flagship nodeBenchById for " + n.id);
        if (entry.verdictType !== "no_hard_evidence") {
          const src = sourceMap[entry.externalSourceId];
          assert.ok(src, "missing source for " + n.id);
          assert.ok(src.summary.includes(entry.externalQuote), "quote not verbatim for " + n.id);
        }
      }
    }

    console.log("PASS: global_search strict filtering, null EditTime honesty, 0-hit LLM short-circuit, per-node full coverage, flagship offline verbatim fallback, cache & dedupe, and sources_only fallback.");
  } finally {
    zhihu.searchGlobalAuthoritative = originalSearch;
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
