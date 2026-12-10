// Offline tests for unfinished Pre-Mortem history, square filter toggles, and Personal Supplement + Public Link Extract.
// Zero real network calls or .env credentials allowed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (id, parent, ...rest) {
  return resolve.call(
    this,
    id.startsWith("@/") ? path.join(root, id.slice(2)) : id,
    parent,
    ...rest,
  );
};
for (const ext of [".ts", ".tsx"]) {
  require.extensions[ext] = (mod, file) =>
    mod._compile(
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      }).outputText,
      file,
    );
}
require.extensions[".css"] = (mod) => {
  mod.exports = {};
};

function makeStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return Array.from(map.keys())[i] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

const savedWindow = global.window;
const savedFetch = global.fetch;
const savedEnv = { ...process.env };

(async () => {
  try {
    global.window = {
      localStorage: makeStorage(),
      sessionStorage: makeStorage(),
      dispatchEvent() {},
      addEventListener() {},
      removeEventListener() {},
    };

    const archive = require("../components/xray/xray-archive-store.ts");
    const memStore = require("../components/xray/local-memory-store.ts");
    const linkLib = require("../lib/public-link-extract.ts");
    const bridge = require("../components/pre-mortem/rehearsal-bridge.ts");
    const { NextRequest } = require("next/server");

    // 1. Unfinished Pre-Mortem history saving & clean single-entry upgrade (checkup -> journey -> closing)
    archive.clearXRayArchives();
    const sid = "sess-resume-001";
    const fakePack = {
      sessionId: sid,
      decision: "毕业后读研还是直接去大厂",
      family: "resource",
      source: "live",
      flagshipId: null,
      locale: "zh",
      questions: [
        {
          id: "q1",
          axis: "runway",
          prompt: "家里目前能托住生活费吗",
          options: [
            { id: "opt-0-0", label: "不太行", polarity: "low" },
            { id: "opt-0-1", label: "勉强半年", polarity: "mid" },
          ],
        },
        {
          id: "q2",
          axis: "goal",
          prompt: "手头目前有保底工作了吗",
          options: [
            { id: "opt-1-0", label: "暂无", polarity: "low" },
            { id: "opt-1-1", label: "有一个一般 offer", polarity: "mid" },
          ],
        },
      ],
      voices: null,
      closers: { "low-low": "测试收束" },
      branchChoices: [
        { id: "a", label: "试试去读研" },
        { id: "b", label: "试试先去大厂" },
      ],
      repaired: false,
      notes: [],
    };

    // Save after Q1 only
    archive.upsertPreMortemProgressArchive({
      sessionId: sid,
      stage: "checkup",
      decision: fakePack.decision,
      flagshipId: null,
      entryMode: "live",
      locale: "zh",
      pack: fakePack,
      checkupAnswers: [1, null],
    });
    let saved = archive.findPreMortemArchiveById(`pm:${sid}`);
    assert.ok(saved, "Q1作答后应写入未完成推演记录");
    assert.equal(saved.verdictLabel, "推演中 · 开场第 1/2 问");
    assert.equal(saved.preMortemSnapshot.stage, "checkup");
    assert.deepEqual(saved.preMortemSnapshot.checkupAnswers, [1, null]);

    // Update to all answered (待选路线)
    archive.upsertPreMortemProgressArchive({
      sessionId: sid,
      stage: "checkup",
      decision: fakePack.decision,
      flagshipId: null,
      entryMode: "live",
      locale: "zh",
      pack: fakePack,
      checkupAnswers: [1, 0],
    });
    saved = archive.findPreMortemArchiveById(`pm:${sid}`);
    assert.equal(saved.verdictLabel, "推演中 · 待选路线");

    // Advance into Stage 2 (journey) -> updates SAME archive id without duplicating
    const fakeBundle = {
      schemaVersion: 1,
      id: "bundle-1",
      sessionId: sid,
      origin: "live",
      contentLocale: "zh",
      decision: fakePack.decision,
      entryStationId: "st-1",
      stations: [
        {
          id: "st-1",
          mode: "choice",
          timeLabel: "第 1 个月",
          situation: "场景1",
          risk: { label: "风险1", tone: "danger" },
          evidence: [],
          prompt: "选什么",
          options: [{ id: "o1", label: "先止损", source: { sourceId: "s1", authorName: null, voteupCount: null, url: "https://www.zhihu.com/question/1/answer/1", quote: "测试摘要" }, defuses: true, reason: { zh: "理由", en: "reason" }, payoff: { zh: "收益", en: "payoff" } }],
        },
        {
          id: "st-2",
          mode: "choice",
          timeLabel: "第 3 个月",
          situation: "场景2",
          risk: { label: "风险2", tone: "danger" },
          evidence: [],
          prompt: "下一步",
          options: [{ id: "o2", label: "再核对", source: { sourceId: "s1", authorName: null, voteupCount: null, url: "https://www.zhihu.com/question/1/answer/1", quote: "测试摘要" }, defuses: true, reason: { zh: "理由", en: "reason" }, payoff: { zh: "收益", en: "payoff" } }],
        },
      ],
    };
    const fakeFirstPart = {
      sessionId: sid,
      decision: fakePack.decision,
      family: "resource",
      source: "live",
      locale: "zh",
      answers: [1, 0],
      selections: [
        { prompt: "家里目前能托住生活费吗", option: "勉强半年", polarity: "mid" },
        { prompt: "手头目前有保底工作了吗", option: "暂无", polarity: "low" },
      ],
      chosenBranch: "b",
      chosenBranchLabel: "试试先去大厂",
      branchChoices: fakePack.branchChoices,
    };
    archive.upsertPreMortemProgressArchive({
      sessionId: sid,
      stage: "journey",
      decision: fakePack.decision,
      flagshipId: null,
      entryMode: "live",
      locale: "zh",
      pack: fakePack,
      firstPart: fakeFirstPart,
      bundle: fakeBundle,
      journeyProgress: {
        visits: [],
        chips: { runway: "tight", window: "wide", stamina: "wide" },
        flags: ["chosen_branch_b"],
        currentStationId: "st-1",
        seenStationIds: ["st-1"],
        choiceDrafts: {},
      },
    });
    assert.equal(archive.readXRayArchives().length, 1, "同会话推进不应重复新增历史卡片");
    saved = archive.findPreMortemArchiveById(`pm:${sid}`);
    assert.equal(saved.verdictLabel, "推演中 · 第 1/2 站");
    assert.equal(saved.preMortemSnapshot.stage, "journey");
    assert.equal(saved.preMortemSnapshot.journeyProgress.currentStationId, "st-1");

    // Verify dual-branch DAG (8 stations total across 2 paths, expectedDepth=4) shows 第 1/4 站 rather than 1/8
    archive.upsertPreMortemProgressArchive({
      sessionId: `${sid}-dag`,
      stage: "journey",
      decision: fakePack.decision,
      flagshipId: "kaoyan_2026",
      entryMode: "example",
      locale: "zh",
      pack: fakePack,
      firstPart: fakeFirstPart,
      bundle: {
        ...fakeBundle,
        topology: "dag",
        expectedDepth: 4,
        stations: [
          ...fakeBundle.stations,
          ...fakeBundle.stations.map((s, i) => ({ ...s, id: `extra-${i}` })),
          ...fakeBundle.stations.map((s, i) => ({ ...s, id: `extra2-${i}` })),
          ...fakeBundle.stations.map((s, i) => ({ ...s, id: `extra3-${i}` })),
        ],
      },
      journeyProgress: {
        visits: [],
        chips: { runway: "tight", window: "wide", stamina: "wide" },
        flags: ["chosen_branch_b"],
        currentStationId: "st-1",
        seenStationIds: ["st-1"],
        choiceDrafts: {},
      },
    });
    assert.equal(archive.findPreMortemArchiveById(`pm:${sid}-dag`).verdictLabel, "推演中 · 第 1/4 站");
    archive.clearXRayArchives();
    console.log("PASS 1: unfinished Pre-Mortem saves across checkup and journey without duplicating archive entries");

    // 2. Square filter toggle UI & onboarding copy check
    const boardSrc = fs.readFileSync(path.join(root, "components/xray/ForceFieldBoard.tsx"), "utf8");
    assert.ok(boardSrc.includes("xr-filter-box") && boardSrc.includes("点击上方方块可开关"));
    const tourSrc = fs.readFileSync(path.join(root, "components/xray/tour-configs.ts"), "utf8");
    assert.ok(tourSrc.includes("点击方块可开关推广与旧答过滤") && tourSrc.includes("取消过滤可看被隐藏的回答"));
    console.log("PASS 2: filter buttons use square checkboxes and tour step explicitly explains toggling ON/OFF");

    // 3. Public link extractor SSRF & policy guards (no real upstream)
    for (const bad of [
      "http://127.0.0.1/admin",
      "http://localhost:3010/api/xray/analyze",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.5/secret",
      "http://192.168.1.1/",
      "http://198.18.0.1/",
      "http://[::1]/",
      "file:///etc/passwd",
      "https://example.com:8080/nonstandard",
      "https://www.zhihu.com/question/12345/answer/67890",
    ]) {
      await assert.rejects(
        linkLib.assertSafePublicUrl(bad, { skipDnsLookup: true }),
        (e) => e instanceof linkLib.PublicLinkExtractError,
        `Should reject unsafe/disallowed URL: ${bad}`,
      );
    }

    // Redirect hop to private IP must also be rejected
    await assert.rejects(
      linkLib.extractPublicLinkDigest("https://public.example/post", {
        skipDnsLookup: true,
        fetcher: async () => new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8080/internal" } }),
      }),
      (e) => e.code === "DISALLOWED_IP" || e.code === "DISALLOWED_PORT",
    );

    // Anti-bot / captcha page must fail cleanly without bypassing
    await assert.rejects(
      linkLib.extractPublicLinkDigest("https://mp.weixin.qq.com/s/fake-gated", {
        skipDnsLookup: true,
        fetcher: async () => new Response("<html><title>验证</title><body>环境异常 请完成安全验证 wappoc_appmsgcaptcha</body></html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      }),
      (e) => e.code === "LINK_GATED",
    );

    // Valid WeChat-like HTML extracts clean title & #js_content body digest
    const extracted = await linkLib.extractPublicLinkDigest("https://mp.weixin.qq.com/s/sample", {
      skipDnsLookup: true,
      fetcher: async () =>
        new Response(
          `<html><head><meta property="og:title" content="深圳大学医疗科创班（湘班）报名启动" /></head>
           <body><div id="noise">ignored nav</div><div id="js_content"><p>联合深圳科创学院设立，注重医工融合与真实项目实训。</p><p>大一入班后实行弹性退出与导师双选机制。</p></div><script>evil()</script></body></html>`,
          { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
        ),
    });
    assert.equal(extracted.title, "深圳大学医疗科创班（湘班）报名启动");
    assert.ok(extracted.snippet.includes("医工融合与真实项目实训"));
    assert.ok(!extracted.snippet.includes("evil()"));
    console.log("PASS 3: public link extractor enforces SSRF/Zhihu blocks, refuses captcha bypass, and cleanly extracts HTML body");

    // 4. Local supplement moves inside each specific question + modal (removed from landing bars) & persists links
    const homeHeroSrc = fs.readFileSync(path.join(root, "components/xray/HomeHeroSearch.tsx"), "utf8");
    const roadStartSrc = fs.readFileSync(path.join(root, "components/pre-mortem/RoadCheckupStart.tsx"), "utf8");
    const modalSrc = fs.readFileSync(path.join(root, "components/xray/LocalMemoryModal.tsx"), "utf8");
    const boardSrcFull = fs.readFileSync(path.join(root, "components/xray/ForceFieldBoard.tsx"), "utf8");
    const checkupSrcFull = fs.readFileSync(path.join(root, "components/pre-mortem/DecisionCheckup.tsx"), "utf8");
    const journeySrcFull = fs.readFileSync(path.join(root, "components/pre-mortem/DecisionJourney.tsx"), "utf8");
    assert.ok(!homeHeroSrc.includes("PersonalSupplementDrawer"), "HomeHeroSearch must not render inline PersonalSupplementDrawer");
    assert.ok(!roadStartSrc.includes("PersonalSupplementDrawer"), "RoadCheckupStart must not render inline PersonalSupplementDrawer");
    assert.ok(boardSrcFull.includes("PersonalSupplementDrawer"), "ForceFieldBoard must embed PersonalSupplementDrawer inside specific X-Ray questions");
    assert.ok(checkupSrcFull.includes("PersonalSupplementDrawer") && checkupSrcFull.includes("PersonalSupplementPanel"), "DecisionCheckup must embed PersonalSupplementDrawer & topbar PersonalSupplementPanel");
    assert.ok(journeySrcFull.includes("PersonalSupplementPanel"), "DecisionJourney must expose topbar PersonalSupplementPanel");
    assert.ok(!journeySrcFull.includes("jr-hud"), "DecisionJourney topbar must not render .jr-hud margin chips");
    assert.ok(modalSrc.includes("PersonalLinkAttachments") && modalSrc.includes("添加新问题"), "LocalMemoryModal must keep link extractor and allow adding custom question topics");

    const draft = memStore.saveDraftSupplementForQuestion({
      question: "大学新开了一个特色的创新班级，我要不要参加",
      noteText: "",
      links: [extracted],
    });
    assert.ok(draft && draft.links.length === 1);
    const loadedDraft = memStore.readQuestionSupplementDraft({
      query: "大学新开了一个特色的创新班级，我要不要参加",
    });
    assert.equal(loadedDraft.links.length, 1);
    assert.equal(loadedDraft.noteText, "");
    const loadedPayload = memStore.readSupplementPayloadForQuestion({
      query: "大学新开了一个特色的创新班级，我要不要参加",
    });
    assert.equal(loadedPayload.links.length, 1);
    assert.ok(loadedPayload.signature.length > 0);
    // Untouched empty draft blur should not clear existing empty/uncreated topics
    assert.equal(memStore.saveQuestionSupplementDraft({ query: "未填写的新问题", noteText: "", links: [] }), null);
    const rCtx = memStore.loadTopicMemoryForRehearsal({
      decision: "大学新开了一个特色的创新班级，我要不要参加",
      pickedId: null,
      locale: "zh",
    });
    assert.ok(rCtx && rCtx.statements.length === 1);
    const formattedPrompt = bridge.formatXRayContextForPrompt(rCtx);
    assert.ok(formattedPrompt.includes("深圳大学医疗科创班") && formattedPrompt.length <= 1200);
    console.log("PASS 4: personal supplement lives inside each question & modal cleanly, preserves drafts, and feeds Rehearsal context");

    // 5. Security boundary on extract-link route + cache bypass on analyzeXRayQuestion when supplement is supplied
    const extractRoute = require("../app/api/personal-context/extract-link/route.ts");
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const denied = await extractRoute.POST(
      new NextRequest("http://localhost:3010/api/personal-context/extract-link", {
        method: "POST",
        headers: { origin: "https://evil.example", host: "localhost:3010", "content-type": "application/json" },
        body: JSON.stringify({ url: "https://example.com" }),
      }),
    );
    assert.equal(denied.status, 403, "extract-link route must reject cross-origin requests");

    // Verify analyzeXRayQuestion skips sharedCached when personalSupplement/externalLinks present
    const policy = require("../lib/xray-server-policy.ts");
    const liveMod = require("../lib/xray-live.ts");
    const zhihu = require("../lib/zhihu.ts");
    const origSharedCached = policy.sharedCached;
    const origSearchZhihu = zhihu.getZhihuSearchPage;
    let sharedCacheCalls = 0;
    let modelUserPayload = null;
    process.env.LLM_API_KEY = "synthetic-test-only";
    process.env.LLM_BASE_URL = "https://model.verify.invalid/v1";
    process.env.LLM_MODEL = "synthetic-model";
    policy.sharedCached = async () => {
      sharedCacheCalls++;
      throw new Error("should not call sharedCached when supplement provided");
    };
    zhihu.getZhihuSearchPage = async () => ({ items: [] });
    global.fetch = async (url, options) => {
      if (String(url).includes("model.verify.invalid")) {
        modelUserPayload = JSON.parse(options.body);
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                summary: "结合你补充的科创班培养方案，先核对学分替代、导师制和退出机制。",
                questions: ["你能承受多大跨学科课业工作量？"],
                checks: ["核对教务处保研与推免学分认定规则"],
              }),
            },
          }],
        });
      }
      throw new Error("unexpected fetch: " + url);
    };
    const res = await liveMod.analyzeXRayQuestion("大学新开了一个特色的创新班级，我要不要参加", "zh", Date.now() + 20000, undefined, {
      supplement: { noteText: "我是大一医工方向", externalLinks: [extracted] },
    });
    assert.equal(sharedCacheCalls, 0, "personalized X-Ray run must bypass shared public cache");
    assert.ok(res.exploration);
    const userMsgStr = JSON.stringify(modelUserPayload.messages);
    assert.ok(userMsgStr.includes("深圳大学医疗科创班"), "model must receive attached external link digest");
    policy.sharedCached = origSharedCached;
    zhihu.getZhihuSearchPage = origSearchZhihu;
    console.log("PASS 5: extract-link enforces origin guard and X-Ray AI ingests external links without polluting shared cache");
  } finally {
    global.window = savedWindow;
    global.fetch = savedFetch;
    for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
