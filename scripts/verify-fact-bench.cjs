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
      Title: "消费种草社区值得买不应入选",
      ContentText: "这是一段足够长的消费种草社区长文评测摘要内容，权威等级即使标三也应当被严格拦截。",
      Url: "https://post.smzdm.com/p/a12345678/",
      EditTime: 1741000000,
      AuthorityLevel: "3",
    },
    {
      Title: "商业教培网站新东方不应入选",
      ContentText: "这是一段足够长的商业教培机构宣传资料摘要，权威等级即使标三也应当被域名黑名单拦下。",
      Url: "https://kaoyan.xdf.cn/202509/14947447.html",
      EditTime: 1741000000,
      AuthorityLevel: "3",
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

  assert.equal(zhihu.classifyAuthoritativeHost("post.smzdm.com"), null);
  assert.equal(zhihu.classifyAuthoritativeHost("kaoyan.xdf.cn"), null);
  assert.equal(zhihu.classifyAuthoritativeHost("news.qq.com"), null);
  assert.equal(zhihu.classifyAuthoritativeHost("www.moe.gov.cn"), "official");
  assert.equal(zhihu.classifyAuthoritativeHost("www.kepuchina.cn"), "official");
  assert.equal(zhihu.classifyAuthoritativeHost("www.nies.edu.cn"), "academic");
  assert.equal(zhihu.classifyAuthoritativeHost("dxy.cn"), "academic");
  assert.equal(zhihu.classifyAuthoritativeHost("www.pumch.cn"), "academic");
  assert.equal(zhihu.classifyAuthoritativeHost("arxiv.org"), "academic");
  assert.equal(zhihu.classifyAuthoritativeHost("docs.python.org"), "docs");
  assert.equal(zhihu.classifyAuthoritativeHost("trae.ai"), "docs");
  assert.equal(zhihu.classifyAuthoritativeHost("github.com"), "docs");
  assert.equal(zhihu.classifyAuthoritativeHost("docs.example-sdk.dev"), "docs");
  assert.equal(zhihu.classifyAuthoritativeHost("www.nfnews.com"), "media");

  const whitelistCheck = zhihu.filterGlobalAuthoritativeItems([
    {
      Title: "arXiv Benchmark Paper",
      ContentText: "Empirical evaluation across reasoning benchmarks demonstrates significant variance under strict constraints.",
      Url: "https://arxiv.org/abs/2501.00001",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "Python Standard Library Documentation",
      ContentText: "Official Python reference documentation detailing concurrency primitives, timeouts, and process management.",
      Url: "https://docs.python.org/3/library/asyncio.html",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "Trae IDE Official Docs",
      ContentText: "Trae provides AI-assisted code completion, chat, and builder workflows for developers.",
      Url: "https://trae.ai/docs/overview",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "科普中国睡眠科普",
      ContentText: "科普中国提醒长期睡眠不足会显著影响昼夜节律，规律作息比事后长时间补觉更稳妥。",
      Url: "https://www.kepuchina.cn/article/sleep-guide",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
    {
      Title: "我国年毕业硕士生人数首次超过100万人",
      ContentText: "教育部发布全国教育事业发展统计公报显示，2025 年毕业硕士生首次突破一百万人大关。",
      Url: "https://www.nfnews.com/content/96qKYddryM.html",
      EditTime: 1741000000,
      AuthorityLevel: "4",
    },
  ], 10);
  assert.equal(whitelistCheck.length, 5);
  assert.equal(whitelistCheck.find((x) => x.host === "arxiv.org").sourceCategory, "academic");
  assert.equal(whitelistCheck.find((x) => x.host === "docs.python.org").sourceCategory, "docs");
  assert.equal(whitelistCheck.find((x) => x.host === "trae.ai").sourceCategory, "docs");
  assert.equal(whitelistCheck.find((x) => x.host === "www.kepuchina.cn").sourceCategory, "official");
  assert.equal(whitelistCheck.find((x) => x.host === "www.nfnews.com").sourceCategory, "media");

  const filtered = zhihu.filterGlobalAuthoritativeItems(mixedItems, 10);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].host, "www.moe.gov.cn");
  assert.equal(filtered[0].sourceCategory, "official");
  assert.equal(filtered[0].authorityLevel, 4);
  assert.equal(filtered[0].title, "教育部 2025 年高校毕业生就业与考研招录公开统计");
  assert.ok(typeof filtered[0].publishedLabel === "string" && /^\d{4}-\d{2}$/.test(filtered[0].publishedLabel));

  // 2) 非法或缺失 EditTime 严格返回 null，绝不伪造年份
  assert.equal(zhihu.parseZhihuTimestamp("invalid"), null);
  assert.equal(zhihu.parseZhihuTimestamp(0), null);
  assert.equal(filtered[1].host, "www.nies.edu.cn");
  assert.equal(filtered[1].sourceCategory, "academic");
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
    let capturedLlmNodes = null;
    zhihu.searchGlobalAuthoritative = async () => {
      searchCalls++;
      await new Promise((r) => setTimeout(r, 15));
      return filtered;
    };
    global.fetch = async (_url, init) => {
      llmCalls++;
      capturedLlmNodes = JSON.parse(JSON.parse(init.body).messages[1].content).nodes;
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
    assert.equal(r1.nodeBenchById.n1.verdictType, "corroborated");
    assert.ok(filtered[0].summary.includes(r1.nodeBenchById.n1.externalQuote));
    assert.equal(r1.nodeBenchById.n2.verdictType, "no_hard_evidence");
    assert.equal(r1.nodeBenchById.n2.externalSourceId, undefined);
    assert.equal(r1.nodeBenchById.n3.verdictType, "no_hard_evidence");
    assert.equal(r1.nodeBenchById.fabricated_node, undefined);

    // 编造引文不能覆盖已经核验的佐证；时间只取真实来源元数据
    assert.equal(r1.nodeAlerts.n1.kind, "corroborated");
    assert.equal(r1.nodeAlerts.n1.sourceUrl, filtered[0].url);
    assert.equal(r1.nodeAlerts.n1.publishedYear, filtered[0].publishedLabel.slice(0, 4));
    assert.equal(r1.nodeAlerts.n2, undefined);

    // Same IDs with changed claims must not hit another payload's cached evidence.
    await factBench.runFactBench({ ...reqPayload, nodes: baseNodes.map((n) => ({...n, shortClaim: n.shortClaim + "（更新条件）"})) });
    assert.equal(llmCalls, 2);
    // 4b) 三路实体词并行检索 + summarySnippet 透传校验
    const entityNodes = [
      {
        id: "t1",
        shortClaim: "Trae 在国内环境开箱即用，个人开发配合 Cursor 很顺手",
        keyPoints: ["Trae 国内直连稳定，Cursor 补全体验强"],
        summarySnippet: "横向对比 Trae、Cursor、MarsCode 与 Dify 的免费额度与日常开发体验。",
      },
      {
        id: "t2",
        shortClaim: "Dify 与 MarsCode 适合低成本搭建工作流",
        summarySnippet: "MarsCode 和 Dify 组合能覆盖小团队自动化脚本与原型开发。",
      },
    ];
    const entityQuery = factBench.deriveEntityQuery("个人开发用哪款AI编程工具？", entityNodes);
    assert.ok(entityQuery && entityQuery.includes("Trae") && entityQuery.includes("Cursor"));
    searchCalls = 0;
    await factBench.runFactBench({
      question: "个人开发用哪款AI编程工具？",
      locale: "zh",
      nodes: entityNodes,
    });
    assert.equal(searchCalls, 3); // 原有 2 路 + 第 3 路实体检索
    assert.ok(Array.isArray(capturedLlmNodes) && capturedLlmNodes[0].summarySnippet.includes("横向对比"));

    // Fabricated quotes cannot create an external evidence badge.
    global.fetch = async () => new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({
      nodeChecks:[{nodeId:"n2",verdictType:"context_shift",externalSourceId:filtered[1].id,externalQuote:"编造的引文不属于任何来源",comparisonNote:"不得成为佐证"}]
    })}}]}));
    const rejectedQuote = await factBench.runFactBench({...reqPayload, question: "对账时不接受模型编造的引文"});
    assert.equal(rejectedQuote.nodeBenchById.n2.verdictType, "no_hard_evidence");
    assert.equal(rejectedQuote.nodeAlerts.n2, undefined);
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
        const cat = zhihu.classifyAuthoritativeHost(s.host);
        assert.ok(cat, "flagship source must pass authoritative host whitelist: " + s.host);
        assert.equal(s.sourceCategory, cat);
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
