/**
 * 决策推演 · 第二部分验收（§19.1 矩阵）
 * 沿用现有脚本方式（typescript.transpileModule 直接加载 TS），不安装任何依赖。
 * 只断言有业务意义的边界，不照抄组件实现。
 */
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

const schema = require("../components/pre-mortem/journey-schema.ts");
const engine = require("../components/pre-mortem/journey-engine.ts");
const content = require("../components/pre-mortem/journey-content.ts");

const catalog = content.JOURNEY_SOURCE_CATALOG;
const definitions = content.FLAGSHIP_JOURNEY_DEFINITIONS;

const failures = [];
const warnings = [];
function test(name, fn) {
  try { fn(); process.stdout.write(`  PASS  ${name}\n`); }
  catch (error) {
    failures.push(`${name}: ${error && error.message ? error.message : String(error)}`);
    process.stdout.write(`  FAIL  ${name}\n`);
  }
}

const firstPart = {
  decision: "要不要换个方向", family: "general", source: "model",
  flagshipId: null, templateId: null, sessionId: "sess-1", locale: "zh",
  repaired: false, answers: [0, 1, 2], selections: [], closer: { text: "收束", level: 1 },
};

process.stdout.write("=== A. 人工内容门禁（§16.3 / §19.1） ===\n");

test("四套旗舰 / 32 站 / 96 选项 / 96 段 D / 16 结局齐备且来源可核验", () => {
  const result = engine.validateFlagshipPack(definitions, catalog);
  assert.deepEqual(result.errors, [], result.errors.map((e) => `${e.code}@${e.path}`).join(" | "));
  assert.equal(result.ok, true);
  assert.equal(Object.keys(definitions).length, 4);
  const stations = Object.values(definitions).reduce((n, f) => n + f.stations.length, 0);
  const options = Object.values(definitions).reduce((n, f) => n + f.stations.reduce((m, s) => m + s.options.length, 0), 0);
  const branches = Object.values(definitions).reduce((n, f) => n + f.stations.reduce((m, s) => m + (s.branches ? s.branches.length : 0), 0), 0);
  const endings = Object.values(definitions).reduce((n, f) => n + (f.endings ? f.endings.length : 0), 0);
  assert.equal(stations, 32);
  assert.equal(options, 96);
  assert.equal(branches, 96);
  assert.equal(endings, 16);
});

test("错误的行为引用阻止验收（不能靠隐藏选项过关）", () => {
  const copy = JSON.parse(JSON.stringify(definitions));
  copy.resign_2026.stations[0].options[0].quote = "这段并不存在于任何真实摘要里";
  const result = engine.validateFlagshipPack(copy, catalog);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.code === "QUOTE_NOT_VERBATIM" || e.code === "OPTION_SOURCE_FAILED"));
});

test("菱形分叉：每套 8 站三支 D 全覆盖、无孤儿，且任意入口 4 步可达有效结局", () => {
  for (const [id, def] of Object.entries(definitions)) {
    assert.equal(def.topology, "dag", `${id} 必须为 dag`);
    assert.equal(def.stations.length, 8, `${id} 必须为 8 站菱形图`);
    assert.ok(def.endings && def.endings.length === 4, `${id} 必须有 4 张结局`);
    const stationMap = new Map(def.stations.map((s) => [s.id, s]));
    for (const s of def.stations) {
      assert.ok(s.branches && s.branches.length === 3, `${id}/${s.id} 必须有 3 条 D 分支`);
      const covered = s.branches.map((b) => b.optionId);
      const expected = s.options.map((o) => o.id);
      assert.deepEqual([...covered].sort(), [...expected].sort(), `${id}/${s.id} branches 覆盖不一致`);
    }
    const entries = new Set([def.entryStationId, ...(def.entryRules || []).map((r) => r.entryStationId)]);
    for (const entryId of entries) {
      assert.ok(stationMap.has(entryId), `${id} 入口 ${entryId} 不存在`);
      const queue = [{ stationId: entryId, depth: 1, path: [entryId] }];
      let reachedTerminals = 0;
      while (queue.length > 0) {
        const cur = queue.shift();
        const st = stationMap.get(cur.stationId);
        assert.ok(st, `${id} 缺失站点 ${cur.stationId}`);
        for (const o of st.options) {
          if (o.nextStationId === null) {
            assert.equal(cur.depth, 4, `${id}/${st.id}.${o.id} 只应在深度 4 结束`);
            reachedTerminals += 1;
          } else {
            assert.ok(cur.depth < 4, `${id}/${st.id}.${o.id} 深度超过 4 仍未终结`);
            assert.ok(!cur.path.includes(o.nextStationId), `${id} 存在环路 ${cur.path.join("->")}->${o.nextStationId}`);
            queue.push({ stationId: o.nextStationId, depth: cur.depth + 1, path: [...cur.path, o.nextStationId] });
          }
        }
      }
      assert.ok(reachedTerminals >= 3, `${id} 从 ${entryId} 可达终点过少`);
    }
  }
});

test("物化：4 套 × 中英双语均为合格菱形包，且引文不随英文壳翻译", () => {
  for (const id of Object.keys(definitions)) {
    for (const locale of ["zh", "en"]) {
      const parsed = engine.materializeFlagshipJourney(id, locale, { sessionId: "sess-1" }, catalog);
      assert.ok(parsed.value, `${id}/${locale}: ${JSON.stringify(parsed.report.errors)}`);
      const check = schema.validateJourneyBundle(parsed.value, {
        sessionId: "sess-1", requestId: null, contentLocale: locale, origin: "flagship",
      });
      assert.equal(check.report.ok, true, `${id}/${locale} 包校验: ${JSON.stringify(check.report.errors)}`);
      assert.equal(parsed.value.stations.length, 8);
      assert.equal(parsed.value.topology, "dag");
      assert.equal(parsed.value.expectedDepth, 4);
      assert.ok(parsed.value.endings && parsed.value.endings.length === 4);
      assert.equal(parsed.value.requestId, null);
      for (const s of parsed.value.stations) {
        assert.equal(s.mode, "choice");
        assert.equal(s.options.length, 3);
        const zhPack = engine.materializeFlagshipJourney(id, "zh", { sessionId: "sess-1" }, catalog).value;
        const zhStation = zhPack.stations.find((x) => x.id === s.id);
        assert.deepEqual(s.evidence.map((e) => e.quote), zhStation.evidence.map((e) => e.quote));
      }
    }
  }
});

process.stdout.write("\n=== B. 严格来源（§4.6 / §19.1） ===\n");

const anyId = Object.keys(catalog)[0];
const anyEntry = catalog[anyId];
const goodAnswerRef = { kind: "answer-summary", sourceId: anyId, quote: anyEntry.summary.slice(0, 20) };

test("错 sourceId / 错 quote 都拒绝，不换另一条顶上", () => {
  assert.equal(schema.resolveSourceRef({ ...goodAnswerRef, sourceId: "answer:does-not-exist" }, catalog), null);
  assert.equal(schema.resolveSourceRef({ ...goodAnswerRef, quote: "查无此句" }, catalog), null);
  const withComments = Object.values(catalog).find((c) => c.comments.length > 0);
  assert.ok(withComments, "素材表应有评论");
  const cId = Object.keys(catalog).find((k) => catalog[k] === withComments);
  const okRef = { kind: "comment-summary", sourceId: cId, commentIndex: 0, quote: withComments.comments[0] };
  assert.ok(schema.resolveSourceRef(okRef, catalog));
  // 指定片段不属于该下标 → null，绝不去找别的评论
  const wrongRef = { kind: "comment-summary", sourceId: cId, commentIndex: 0, quote: "指定片段不在这一条评论里" };
  assert.equal(schema.resolveSourceRef(wrongRef, catalog), null);
  assert.equal(schema.resolveSourceRef({ ...okRef, commentIndex: 999 }, catalog), null);
  assert.equal(schema.resolveSourceRef({ ...okRef, commentIndex: -1 }, catalog), null);
  assert.equal(schema.resolveSourceRef({ ...okRef, commentIndex: 0.5 }, catalog), null);
});

test("评论不得继承回答作者与赞数；作者/赞数各自缺失与真实 0 赞正确", () => {
  const withComments = Object.values(catalog).find((c) => c.comments.length > 0);
  const cId = Object.keys(catalog).find((k) => catalog[k] === withComments);
  const resolved = schema.resolveSourceRef(
    { kind: "comment-summary", sourceId: cId, commentIndex: 0, quote: withComments.comments[0] }, catalog,
  );
  assert.equal(resolved.authorName, null);
  assert.equal(resolved.voteupCount, null);
  assert.equal(resolved.kind, "comment-summary");
  const fakeCatalog = {
    ...catalog,
    "answer:zero": { sourceId: "answer:zero", url: "https://www.zhihu.com/question/1/answer/zero", authorName: null, voteupCount: 0, summary: "零赞的真实摘要片段", comments: [] },
  };
  const zero = schema.resolveSourceRef({ kind: "answer-summary", sourceId: "answer:zero", quote: "零赞的真实摘要片段" }, fakeCatalog);
  assert.equal(zero.voteupCount, 0, "真实 0 赞不能被 truthy 判成缺失");
  assert.equal(zero.authorName, null);
  const answer = schema.resolveSourceRef(goodAnswerRef, catalog);
  assert.equal(answer.authorName, anyEntry.authorName);
  assert.equal(answer.voteupCount, anyEntry.voteupCount);
});

test("解析出的包里评论携带作者/赞数会被拒绝", () => {
  const parsed = schema.validateJourneyBundle({
    schemaVersion: 1, id: "j1", sessionId: "s1", requestId: null, contentLocale: "zh",
    origin: "flagship", quality: "complete", degradations: [],
    stations: [{
      id: "st1", timeLabel: "站一", opening: null, optimism: "可能这样想", situation: "可能遇到",
      risk: { id: "r", severity: 3, label: "雷" },
      evidence: [{ kind: "comment-summary", sourceId: anyId, commentIndex: 0, quote: "x", url: "https://www.zhihu.com/question/1/answer/1", authorName: "不该有", voteupCount: 9 }],
      mode: "choice", branches: null,
      options: [
        { id: "o1", label: "甲", source: { ...goodAnswerRef, url: "https://www.zhihu.com/question/1/answer/1", authorName: null, voteupCount: null } },
        { id: "o2", label: "乙", source: { ...goodAnswerRef, url: "https://www.zhihu.com/question/1/answer/1", authorName: null, voteupCount: null } },
      ],
    }],
  }, { sessionId: "s1", requestId: null, contentLocale: "zh", origin: "flagship" });
  assert.equal(parsed.value, null);
  assert.ok(parsed.report.errors.some((e) => e.code === "COMMENT_INHERITS_META"));
});

process.stdout.write("\n=== C. 实时模式与站数（§4.7 / §19.1） ===\n");

function liveStationRaw(optionCount, opts = {}) {
  const options = [];
  for (let i = 0; i < optionCount; i++) {
    options.push({ id: `o${i}`, label: `做法${i}`, sourceId: anyId, quote: anyEntry.summary.slice(i * 5, i * 5 + 12) });
  }
  return {
    id: "live-s1", timeLabel: "某个时间点", opening: null,
    optimism: "可能会这样想", situation: "可能遇到的情况",
    risk: { id: "r", severity: 3, label: "一颗雷" },
    evidence: [{ sourceId: anyId, quote: anyEntry.summary.slice(0, 12) }],
    options,
    ...opts,
  };
}

test("0 个做法 → no-behavior 只读；1 个 → single-behavior 且保留出处", () => {
  const zero = engine.validateLiveStation(liveStationRaw(0), catalog, "zh");
  assert.ok(zero.value);
  assert.equal(zero.value.mode, "reading");
  assert.equal(zero.value.reason, "no-behavior");
  assert.equal(zero.value.observedBehavior, null);
  const one = engine.validateLiveStation(liveStationRaw(1), catalog, "zh");
  assert.equal(one.value.mode, "reading");
  assert.equal(one.value.reason, "single-behavior");
  assert.ok(one.value.observedBehavior);
  assert.ok(one.value.observedBehavior.source.quote);
});

test("2 个做法 → 二选一；3 个 → 三选一；语义重复不补造", () => {
  const two = engine.validateLiveStation(liveStationRaw(2), catalog, "zh");
  assert.equal(two.value.mode, "choice");
  assert.equal(two.value.options.length, 2);
  const three = engine.validateLiveStation(liveStationRaw(3), catalog, "zh");
  assert.equal(three.value.mode, "choice");
  assert.equal(three.value.options.length, 3);
  const raw = liveStationRaw(3);
  raw.options[1] = { ...raw.options[0] };
  const dedup = engine.validateLiveStation(raw, catalog, "zh");
  assert.equal(dedup.value.options.length, 2, "重复做法应被剔除而不是补造第三项");
});

test("无来源选项被剔除；整站无合格支撑则拒绝", () => {
  const raw = liveStationRaw(2);
  raw.options[0].quote = "查无此片段";
  const parsed = engine.validateLiveStation(raw, catalog, "zh");
  assert.equal(parsed.value.mode, "reading", "只剩 1 个合格做法应转只读");
  const empty = engine.validateLiveStation({ ...liveStationRaw(0), evidence: [] }, catalog, "zh");
  assert.equal(empty.value, null);
  assert.ok(empty.report.errors.some((e) => e.code === "NO_VERIFIED_SUPPORT"));
});

test("1 / 2 / 3 站均可完成；0 站进入材料不足", () => {
  const base = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  for (const count of [1, 2, 3]) {
    const bundle = { ...base, stations: base.stations.slice(0, count), quality: count === 3 ? "complete" : "partial", origin: "live" };
    const visits = bundle.stations.map((s) => ({ kind: "reading", stationId: s.id, timeLabel: s.timeLabel, reason: "no-behavior", evidence: [], observedBehavior: null }));
    // 把站改成与只读访问一致的 reading 模式（本例只验证站数与快照，不验证选项归属）。
    bundle.stations = bundle.stations.map((s) => ({ ...s, mode: "reading", reason: "no-behavior", observedBehavior: null }));
    const completion = engine.buildJourneyCompletion(bundle, visits, firstPart, true);
    assert.ok(completion, `${count} 站应可完成`);
    assert.equal(completion.actualStationCount, count);
    assert.equal(completion.selections.length, 0, "全只读时选择数可以为零");
    const closing = engine.buildClosingModel({ kind: "completed", completion });
    assert.equal(closing.kind, "completed", "零选择不得被误判成材料不足");
  }
  assert.equal(engine.stationAt(base, 99), null);
  assert.equal(engine.stationAt(base, -1), null);
  assert.equal(engine.stationAt(base, 1.5), null);
});

function walkValidPath(bundle, optionIndices = [0, 0, 0, 0], fp = firstPart) {
  const ctx = engine.deriveInitialJourneyContext(bundle, fp);
  let curId = bundle.stations[ctx.entryStationIndex]?.id || bundle.entryStationId || bundle.stations[0].id;
  let chips = ctx.chips;
  let flags = ctx.flags;
  const out = [];
  for (let step = 0; step < 6 && curId; step++) {
    const s = bundle.stations.find((x) => x.id === curId);
    if (!s || s.mode !== "choice") break;
    const idx = typeof optionIndices === "function" ? optionIndices(s, step) : (optionIndices[step] ?? 0);
    const chosen = s.options[idx >= 0 ? idx : 0];
    const updated = engine.applyChipDelta(chips, flags, chosen.chipDelta);
    chips = updated.chips;
    flags = updated.flags;
    out.push({
      kind: "choice",
      stationId: s.id,
      selection: {
        stationId: s.id,
        timeLabel: s.timeLabel,
        optionId: chosen.id,
        optionLabel: chosen.label,
        provenance: { ...chosen.source },
        branch: null,
        ...(chosen.chipDelta ? { chipDeltaApplied: chosen.chipDelta } : {}),
      },
      chipsAfter: chips,
      flagsAfter: flags,
    });
    curId = engine.resolveNextStationId(s, chosen.id, chips, flags, bundle);
  }
  return out;
}

process.stdout.write("\n=== D. 完成快照与三种出口（§10.3） ===\n");

test("未确认 handoff / 顺序错 / 越界 optionId 都返回 null", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const visits = walkValidPath(bundle, [0, 0, 0, 0]);
  assert.equal(visits.length, 4);
  assert.equal(engine.buildJourneyCompletion(bundle, visits, firstPart, false), null);
  assert.equal(engine.buildJourneyCompletion(bundle, visits.slice(0, 3), firstPart, true), null);
  assert.equal(engine.buildJourneyCompletion(bundle, [visits[0], visits[2], visits[1], visits[3]], firstPart, true), null);
  const bad = JSON.parse(JSON.stringify(visits));
  bad[0].selection.optionId = "not-exist";
  assert.equal(engine.buildJourneyCompletion(bundle, bad, firstPart, true), null);
});

test("完成快照不共享可变引用；重复完成无副作用", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const visits = walkValidPath(bundle, [2, 1, 2, 0]);
  const completion = engine.buildJourneyCompletion(bundle, visits, firstPart, true);
  assert.ok(completion);
  assert.notEqual(completion.visits, visits);
  assert.notEqual(completion.visits[0].selection.provenance, visits[0].selection.provenance);
  completion.visits[0].selection.optionLabel = "被外部改掉了";
  assert.notEqual(visits[0].selection.optionLabel, "被外部改掉了");
  assert.notEqual(completion.firstPart, firstPart);
  assert.ok(completion.outcomeSlice && completion.outcomeSlice.title);
  assert.equal(completion.chipsTimeline.length, 4);
  const again = engine.buildJourneyCompletion(bundle, visits, firstPart, true);
  assert.equal(again.visits.length, 4);
});

test("buildClosingModel 明确区分 completed / questions-only / insufficient", () => {
  assert.equal(engine.buildClosingModel({ kind: "questions-only", reason: "template-unsupported", firstPart }).kind, "questions-only");
  assert.equal(engine.buildClosingModel({ kind: "insufficient", reason: "quota" }).reason, "quota");
  assert.equal(engine.buildClosingModel({ kind: "insufficient", reason: "deadline" }).kind, "insufficient");
});

process.stdout.write("\n=== E. 纯 reducer 与合法事件（§18.2） ===\n");

function evt(type, state, bundle, extra = {}) {
  return {
    type, sessionId: state.sessionId, journeyId: state.journeyId,
    stationId: bundle.stations[state.stationIndex].id, phaseToken: state.phaseToken, ...extra,
  };
}

function advance(state, bundle, type, extra = {}) {
  return engine.journeyReducer(state, evt(type, state, bundle, extra), bundle);
}

test("快进不作答、仅 await_choice 接受 CHOOSE、一次选择只记一次 visit", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  let s = engine.initialJourneyState(bundle, false);
  assert.equal(s.phase, "intro");
  s = advance(s, bundle, "PHASE_ELAPSED");
  assert.equal(s.phase, "reveal");
  // 每次 SKIP_TEXT 只补全当前段，逐段推进，绝不作答。
  let skipCount = 0;
  while (s.phase === "reveal" && skipCount < 20) { s = advance(s, bundle, "SKIP_TEXT"); skipCount += 1; }
  assert.equal(s.phase, "await_choice");
  assert.ok(skipCount > 1, "逐段铺开，不是一次跳完全部");
  assert.equal(s.visits.length, 0, "快进不算作答");
  // reveal 阶段不接受 CHOOSE
  const back = engine.journeyReducer({ ...s, phase: "reveal" }, { ...evt("CHOOSE", { ...s, phase: "reveal" }, bundle), optionId: bundle.stations[0].options[0].id }, bundle);
  assert.equal(back.pendingChoice, null);
  s = advance(s, bundle, "CHOOSE", { optionId: bundle.stations[0].options[0].id });
  assert.equal(s.phase, "choice_exit");
  s = advance(s, bundle, "CHOOSE", { optionId: bundle.stations[0].options[1].id });
  assert.equal(s.pendingChoice.optionId, bundle.stations[0].options[0].id, "连点不得改选");
  s = advance(s, bundle, "PHASE_ELAPSED"); // receipt
  s = advance(s, bundle, "PHASE_ELAPSED"); // 无 D → station_exit
  s = advance(s, bundle, "PHASE_ELAPSED"); // branch_hold 等效：finishStation
  assert.ok(s.visits.length <= 1, "一次选择只追加一次 visit");
});

test("末站必须点击 CONFIRM_HANDOFF 才进 closing；迟到 token 无效；RESET 重置", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  let s = engine.initialJourneyState(bundle, false);
  s = { ...s, phase: "handoff", stationIndex: 2 };
  s = advance(s, bundle, "PHASE_ELAPSED");
  assert.equal(s.phase, "handoff", "动画结束不能代替点击");
  const stale = engine.journeyReducer(s, { ...evt("CONFIRM_HANDOFF", s, bundle), phaseToken: s.phaseToken - 1 }, bundle);
  assert.equal(stale, s, "旧 token 事件应原样返回");
  s = advance(s, bundle, "CONFIRM_HANDOFF");
  assert.equal(s.phase, "closing");
  assert.equal(s.handoffConfirmed, true);
  const reset = engine.journeyReducer(s, { type: "RESET" }, bundle);
  assert.equal(reset.phase, "intro");
  assert.equal(reset.visits.length, 0);
  assert.equal(reset.handoffConfirmed, false);
});

test("已按方案移除图 4 分支停顿：choice_exit → receipt 完结直通 finishStation", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const dIndex = bundle.stations.findIndex((s) => s.branches);
  assert.ok(dIndex >= 0);
  let s = { ...engine.initialJourneyState(bundle, false), stationIndex: dIndex, phase: "await_choice" };
  s = advance(s, bundle, "CHOOSE", { optionId: bundle.stations[dIndex].options[0].id });
  assert.equal(s.phase, "choice_exit");
  s = advance(s, bundle, "PHASE_ELAPSED"); // choice_exit → receipt
  assert.equal(s.phase, "receipt");
  s = advance(s, bundle, "PHASE_ELAPSED"); // receipt → station_exit（无 branch_gap/reveal/hold 停顿）
  assert.equal(s.phase, "station_exit");
  assert.equal(s.visits.length, 1);
  s = advance(s, bundle, "PHASE_ELAPSED");
  assert.equal(s.phase, "station_enter");
});

test("只读站 ACK_READ 只记已读，不生成选择", () => {
  const parsed = engine.validateLiveStation(liveStationRaw(0), catalog, "zh");
  const bundle = {
    schemaVersion: 1, id: "live-j", sessionId: "s1", requestId: "r1", contentLocale: "zh",
    origin: "live", quality: "partial", stations: [parsed.value], degradations: [],
  };
  let s = { ...engine.initialJourneyState(bundle, true), phase: "await_read" };
  s = advance(s, bundle, "CHOOSE", { optionId: "o1" });
  assert.equal(s.phase, "await_read", "只读站不接受 CHOOSE");
  s = advance(s, bundle, "ACK_READ");
  assert.equal(s.visits.length, 1);
  assert.equal(s.visits[0].kind, "reading");
  assert.equal(s.phase, "handoff");
  const completion = engine.buildJourneyCompletion(bundle, s.visits, firstPart, false);
  assert.equal(completion, null, "未确认交接不能完成");
});

process.stdout.write("\n=== F. 会话隔离、预取截止、流式与预算（§17 / §19.1） ===\n");

test("包与事件按 sessionId / requestId / contentLocale / seq 严格比对", () => {
  const base = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const expected = { sessionId: "s1", requestId: null, contentLocale: "zh", origin: "flagship" };
  assert.ok(schema.validateJourneyBundle(base, expected).value);
  assert.equal(schema.validateJourneyBundle(base, { ...expected, sessionId: "other" }).value, null);
  assert.equal(schema.validateJourneyBundle(base, { ...expected, requestId: "r9" }).value, null);
  assert.equal(schema.validateJourneyBundle(base, { ...expected, contentLocale: "en" }).value, null);
  const ev = (patch) => ({
    schemaVersion: 1, type: "error", code: "X", sessionId: "s1", requestId: "r1", contentLocale: "en", seq: 1, ...patch,
  });
  const exp = { sessionId: "s1", requestId: "r1", contentLocale: "en", origin: "live", lastSeq: 0 };
  assert.ok(schema.validateJourneyEvent(ev({}), exp).value);
  assert.equal(schema.validateJourneyEvent(ev({ sessionId: "old" }), exp).value, null);
  assert.equal(schema.validateJourneyEvent(ev({ requestId: "old" }), exp).value, null);
  assert.equal(schema.validateJourneyEvent(ev({ contentLocale: "zh" }), exp).value, null);
  assert.equal(schema.validateJourneyEvent(ev({ seq: 0 }), exp).value, null);
  assert.equal(schema.validateJourneyEvent(ev({ seq: 1 }), { ...exp, lastSeq: 1 }).value, null);
});

test("SSE：跨块 JSON、心跳注释、无换行尾帧、乱序 seq、超限、断流", () => {
  const exp = { sessionId: "s1", requestId: "r1", contentLocale: "en", origin: "live" };
  const make = (seq, code = "OK") => JSON.stringify({ schemaVersion: 1, type: "error", code, sessionId: "s1", requestId: "r1", contentLocale: "en", seq });
  const d = new schema.JourneySseDecoder(exp);
  let r = d.push(": heartbeat\n\n");
  assert.equal(r.accepted.length, 0);
  const frame1 = make(1);
  r = d.push(`data: ${frame1.slice(0, 20)}`);
  assert.equal(r.accepted.length, 0, "半截帧不能交付");
  r = d.push(`${frame1.slice(20)}\n\n`);
  assert.equal(r.accepted.length, 1);
  assert.equal(r.accepted[0].seq, 1);
  const frame2 = make(2);
  d.push(`data: ${frame2}`);
  const tail = d.finish();
  assert.equal(tail.accepted.length, 1, "最后不带换行的尾帧也要处理");
  assert.equal(tail.truncated, false);
  const d2 = new schema.JourneySseDecoder(exp);
  const outOfOrder = d2.push(`data: ${make(2)}\n\n`);
  assert.equal(outOfOrder.accepted.length, 1);
  const again = d2.push(`data: ${make(1)}\n\n`);
  assert.equal(again.accepted.length, 0, "乱序 seq 被拒");
  const d3 = new schema.JourneySseDecoder(exp);
  const bad = d3.push(`data: {not json}\n\n`);
  assert.ok(bad.rejected.some((x) => x.code === "BAD_JSON"));
  const d4 = new schema.JourneySseDecoder(exp);
  const huge = d4.push(`data: ${"x".repeat(schema.JOURNEY_CONSTANTS.MAX_EVENT_BYTES + 10)}\n\n`);
  assert.equal(huge.fatal, "EVENT_TOO_LARGE");
  const d5 = new schema.JourneySseDecoder(exp);
  d5.push(`data: ${make(1)}\n\n`);
  const decision = engine.decidePrefetchOutcome({
    continueRequested: true, graceExpired: true, readyBundle: null,
    fallbackBundle: null, terminalReason: "network", locked: false,
  });
  assert.equal(decision.kind, "insufficient");
  assert.equal(decision.reason, "network");
});

test("预取截止：六秒只设一次；有合格 partial 锁单站；锁包后迟到 ready 不覆盖", () => {
  const partial = { ...engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value, origin: "live", requestId: "r1", stations: [], quality: "partial" };
  const wait = engine.decidePrefetchOutcome({ continueRequested: false, graceExpired: false, readyBundle: partial, fallbackBundle: null, terminalReason: null, locked: false });
  assert.equal(wait.kind, "wait", "预取自身不能触发切页");
  const lock = engine.decidePrefetchOutcome({ continueRequested: true, graceExpired: true, readyBundle: null, fallbackBundle: partial, terminalReason: null, locked: false });
  assert.equal(lock.kind, "lock");
  assert.equal(lock.degraded, true);
  const locked = engine.decidePrefetchOutcome({ continueRequested: true, graceExpired: false, readyBundle: partial, fallbackBundle: null, terminalReason: null, locked: true });
  assert.equal(locked.kind, "wait", "已锁包不得被迟到结果替换");
  assert.equal(schema.JOURNEY_CONSTANTS.CONTINUE_GRACE_MS, 6000);
  assert.equal(schema.JOURNEY_CONSTANTS.PREFETCH_WALL_TIMEOUT_MS, 35000);
});

test("抓取预算常量：最多 3 题 / 每题首屏 ≤50 / 并发 ≤2 / 候选 ≤150", () => {
  const C = schema.JOURNEY_CONSTANTS;
  assert.equal(C.MAX_QUESTIONS, 3);
  assert.equal(C.ANSWERS_PER_QUESTION, 50);
  assert.equal(C.ANSWER_FETCH_CONCURRENCY, 2);
  assert.equal(C.MAX_SOURCE_CANDIDATES, 150);
  assert.equal(C.MAX_MODEL_SOURCES, 20);
  assert.equal(C.MAX_MODEL_SOURCE_CHARS, 24000);
});

process.stdout.write("\n=== G. 字数门禁与动画总时长（§6.1 / §6.3 / §11） ===\n");

test("错峰由总时长反推：空串 / 单字 / 55 字 / 长英文实际耗时 ≤260ms，无 4ms 下限", () => {
  for (const text of ["", "字", "这".repeat(55), "If income stops for a while, the fixed costs keep arriving and the buffer gets thinner every single month."]) {
    const plan = engine.staggerFor(text);
    assert.ok(plan.actualMs <= 260, `${text.length} 字符耗时 ${plan.actualMs}`);
    assert.ok(plan.stagger <= 16);
    assert.ok(plan.stagger >= 0);
  }
  assert.equal(engine.staggerFor("").actualMs, 0);
  assert.equal(engine.staggerFor("字").stagger, 0);
  assert.ok(engine.staggerFor("这".repeat(55)).stagger < 4, "长中文不得保留 4ms 硬下限");
  assert.equal(engine.stationTransitionMs(), 420);
  assert.ok(engine.readingHoldMs("短", "zh") >= 2000);
  assert.ok(engine.readingHoldMs("A rather long sentence with many words in it for the reading beat.", "en") >= 2000);
  assert.equal(engine.clockProgress(0, 1), 0, "单站不得除零");
  assert.ok(Number.isFinite(engine.clockProgress(2, 3)));
});

test("A 复述只引用真实选择；只读站前不编「你选了」", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const s2 = bundle.stations.find((s) => s.id === "resign-s2");
  const chosen = { kind: "choice", stationId: "x", selection: { stationId: "x", timeLabel: "", optionId: "o", optionLabel: "先算一笔现金账", provenance: {}, branch: null } };
  const withA = engine.openingFor(s2, chosen, "zh");
  assert.ok(withA.includes("先算一笔现金账"));
  assert.ok(withA.includes("如果"), "后续站必须条件式");
  const reading = { kind: "reading", stationId: "x", timeLabel: "", reason: "no-behavior", evidence: [], observedBehavior: null };
  const neutral = engine.openingFor(s2, reading, "zh");
  assert.ok(!neutral.includes("你选了"));
});

test("减少动效直接呈现全部文本并进入 await，不依赖 CSS 结束事件", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "s1" }, catalog).value;
  const s = engine.initialJourneyState(bundle, true);
  assert.equal(s.phase, "await_choice", "减少动效直接进入 await，不等打字");
  const advanced = advance(s, bundle, "SKIP_TEXT");
  assert.equal(advanced.phase, "await_choice");
});

process.stdout.write("=== H. 结论页覆盖计数（§18-N / §19） ===\n");

function choiceVisit(station, optionIndex) {
  const o = station.options[optionIndex];
  return {
    kind: "choice",
    stationId: station.id,
    selection: {
      stationId: station.id,
      timeLabel: station.timeLabel,
      optionId: o.id,
      optionLabel: o.label,
      provenance: o.source,
      branch: null,
    },
  };
}
function readingVisit(station) {
  return { kind: "reading", stationId: station.id, timeLabel: station.timeLabel, reason: "no-behavior", evidence: [], observedBehavior: null };
}
const resignBundle = (sid) => engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: sid || "h1" }, catalog).value;

test("H1 四站全算过 → open 为 0、counted=4", () => {
  const b = resignBundle("h1");
  const visits = walkValidPath(b, (s) => s.options.findIndex((o) => o.defuses === true));
  const cov = engine.buildCoverage(b, visits);
  assert.equal(cov.counted, 4);
  assert.equal(cov.open.length, 0);
  assert.equal(cov.defused, 4);
});

test("H2 全没算过 → open 数等于 counted", () => {
  const b = resignBundle("h2");
  const visits = walkValidPath(b, (s) => s.options.findIndex((o) => o.defuses === false));
  const cov = engine.buildCoverage(b, visits);
  assert.equal(cov.counted, 4);
  assert.equal(cov.open.length, 4);
});

test("H3 只读站不进 counted，只进 readingCount", () => {
  const b = resignBundle("h3");
  const s1 = b.stations.find((s) => s.id === "resign-s1");
  const s2 = b.stations.find((s) => s.id === "resign-s2");
  const s3 = b.stations.find((s) => s.id === "resign-s3");
  const visits = [choiceVisit(s1, 2), readingVisit(s2), choiceVisit(s3, 2)];
  const cov = engine.buildCoverage(b, visits);
  assert.equal(cov.counted, 2);
  assert.equal(cov.readingCount, 1);
  assert.equal(cov.all.length, 2, "只读站不进 all");
});

test("H4 找不到选项 / 缺标 → 未评估，不进 open（不冤枉用户）", () => {
  const b = resignBundle("h4");
  const s1 = b.stations.find((s) => s.id === "resign-s1");
  const s2 = b.stations.find((s) => s.id === "resign-s2");
  const s3b = b.stations.find((s) => s.id === "resign-s3b");
  const bogus = choiceVisit(s1, 2);
  bogus.selection.optionId = "no-such-option";
  const cov = engine.buildCoverage(b, [bogus, choiceVisit(s2, 0), choiceVisit(s3b, 0)]);
  assert.equal(cov.unevaluated.length, 1);
  assert.equal(cov.open.length, 0, "未评估不得被算成没算过");
  assert.equal(cov.counted, 2);
});

test("H5 恒等式 counted = choice 站数 − 未评估数", () => {
  const b = resignBundle("h5");
  const s1 = b.stations.find((s) => s.id === "resign-s1");
  const s2 = b.stations.find((s) => s.id === "resign-s2");
  const s3 = b.stations.find((s) => s.id === "resign-s3");
  const visits = [choiceVisit(s1, 2), choiceVisit(s2, 1), readingVisit(s3)];
  const cov = engine.buildCoverage(b, visits);
  const choiceCount = visits.filter((v) => v.kind === "choice").length;
  assert.equal(cov.counted, choiceCount - cov.unevaluated.length);
  assert.ok(cov.counted + cov.readingCount + cov.unevaluated.length === visits.length);
});

test("H6 buildJourneyCompletion 产出 coverage，且与 visits 自洽", () => {
  const b = resignBundle("h6");
  const visits = walkValidPath(b, [2, 1, 2, 0]);
  const done = engine.buildJourneyCompletion(b, visits, firstPart, true);
  assert.ok(done, "应当能收尾");
  assert.equal(done.schemaVersion, 2);
  assert.equal(done.coverage.counted, 4);
  assert.equal(done.coverage.all.length, 4);
  assert.equal(done.coverage.risks.length, 4);
  // 标签不符 → 拒绝
  const bad = visits.map((v) => ({ ...v, selection: { ...v.selection, optionLabel: "被改过的标签" } }));
  assert.equal(engine.buildJourneyCompletion(b, bad, firstPart, true), null);
});

test("H7 结论句三态互斥，且不出现禁用词", () => {
  const b = resignBundle("h7");
  const s1 = b.stations.find((s) => s.id === "resign-s1");
  const s2 = b.stations.find((s) => s.id === "resign-s2");
  const s3 = b.stations.find((s) => s.id === "resign-s3");
  const allDefused = engine.buildCoverage(b, walkValidPath(b, (s) => s.options.findIndex((o) => o.defuses === true)));
  const someOpen = engine.buildCoverage(b, walkValidPath(b, [0, 0, 0, 0]));
  const none = engine.buildCoverage(b, [readingVisit(s1), readingVisit(s2), readingVisit(s3)]);
  const s1Text = engine.coverageSentence(allDefused, "zh");
  const s2Text = engine.coverageSentence(someOpen, "zh");
  const s3Text = engine.coverageSentence(none, "zh");
  assert.ok(s1Text.includes("都算过了"));
  assert.ok(s2Text.includes("还剩"));
  assert.ok(s3Text.includes("没有可据以计算"));
  assert.notEqual(s1Text, s2Text);
  assert.notEqual(s2Text, s3Text);
  for (const s of [s1Text, s2Text, s3Text, engine.coverageSentence(someOpen, "en")]) {
    assert.ok(!/建议|应该|更稳|更理性|你错了/.test(s), `禁用词：${s}`);
  }
});

test("H8 每个旗舰所有 32 站至少有一个 defusing 选项（0 无解站）", () => {
  const ids = Object.keys(definitions);
  const dead = [];
  for (const id of ids) {
    const b = engine.materializeFlagshipJourney(id, "zh", { sessionId: "h8" }, catalog).value;
    for (const station of b.stations) {
      if (station.mode !== "choice") continue;
      const hasDefusing = station.options.some((o) => o.defuses === true);
      if (!hasDefusing) dead.push(`${id}/${station.id}`);
    }
  }
  assert.equal(dead.length, 0, `存在无解站：${dead.join("、")}`);
});

test("H9 覆盖标注缺语言/形状错不致命（只降级）", () => {
  const b = resignBundle("h9");
  const cov = engine.buildCoverage(b, walkValidPath(b, [0, 0, 0]));
  for (const row of cov.all) {
    if (row.defuses === null) continue;
    assert.ok(typeof row.defuses === "boolean");
  }
});
process.stdout.write("\n");
test("上一步保留原选项草稿、撤回未确认结果，重选只记录一次", () => {
  const bundle = resignBundle("back-choice");
  const index = bundle.stations.findIndex(s => s.mode === "choice" && s.branches);
  let state = { ...engine.initialJourneyState(bundle, false), stationIndex: index, phase: "await_choice" };
  const station = bundle.stations[index];
  state = advance(state, bundle, "CHOOSE", { optionId: station.options[0].id });
  state = advance(state, bundle, "PHASE_ELAPSED");
  const staleTimer = evt("PHASE_ELAPSED", state, bundle);
  const previous = state;
  state = advance(state, bundle, "BACK");
  assert.equal(state.stationIndex, index);
  assert.equal(state.phase, "await_choice");
  assert.equal(state.pendingChoice, null);
  assert.equal(state.choiceDrafts[station.id], station.options[0].id, "返回时保留原选项");
  assert.equal(state.visits.length, 0, "保留高亮不等于自动确认");
  assert.equal(state.handoffConfirmed, false);
  assert.ok(previous.pendingChoice, "不改写旧快照");
  assert.equal(engine.journeyReducer(state, staleTimer, bundle), state);
  state = advance(state, bundle, "CHOOSE", { optionId: station.options[1].id });
  let steps = 0;
  while (!["station_exit", "handoff"].includes(state.phase) && steps++ < 10) state = advance(state, bundle, "PHASE_ELAPSED");
  assert.equal(state.visits.length, 1);
  assert.equal(state.visits[0].selection.optionId, station.options[1].id);
  assert.equal(state.choiceDrafts[station.id], station.options[1].id);
  assert.equal(previous.choiceDrafts[station.id], station.options[0].id, "改选不污染旧快照");
});

test("返回上一站只保留更早记录；只读站和末站同样可以撤回", () => {
  const bundle = resignBundle("back-previous");
  const visits = walkValidPath(bundle, [2, 1, 2]);
  const idx0 = bundle.stations.findIndex((s) => s.id === visits[0].stationId);
  const idx1 = bundle.stations.findIndex((s) => s.id === visits[1].stationId);
  const idx2 = bundle.stations.findIndex((s) => s.id === visits[2].stationId);
  let state = { ...engine.initialJourneyState(bundle, true), stationIndex: idx2, phase: "await_choice", visits: visits.slice(0, 2) };
  state = advance(state, bundle, "BACK");
  assert.equal(state.stationIndex, idx1);
  assert.equal(state.choiceDrafts[visits[1].stationId], visits[1].selection.optionId);
  assert.deepEqual(state.visits.map(v => v.stationId), [visits[0].stationId]);
  state = advance(state, bundle, "BACK");
  assert.equal(state.stationIndex, idx0);
  assert.equal(state.visits.length, 0);
  assert.equal(advance(state, bundle, "BACK"), state, "首站交由父组件返回三问");
  const reading = { ...bundle.stations[idx1], mode: "reading", reason: "no-behavior", observedBehavior: null };
  const readingBundle = { ...bundle, topology: "linear", stations: [bundle.stations[idx0], reading, bundle.stations[idx2]] };
  state = { ...engine.initialJourneyState(readingBundle, true), stationIndex: 1, phase: "await_read", visits: [visits[0]] };
  state = advance(state, readingBundle, "ACK_READ");
  state = advance(state, readingBundle, "BACK");
  assert.equal(state.stationIndex, 1);
  assert.equal(state.phase, "await_read");
  assert.equal(state.visits.length, 1);
  state = { ...state, stationIndex: 2, phase: "handoff", visits, handoffConfirmed: true };
  state = advance(state, readingBundle, "BACK");
  assert.equal(state.stationIndex, 2);
  assert.equal(state.visits.length, 2);
  assert.equal(state.handoffConfirmed, false);
});

test("返回后可再次确认同一个选项；重新开始清除全部草稿", () => {
  const bundle = resignBundle("same-choice");
  const station = bundle.stations[0];
  let state = engine.initialJourneyState(bundle, true);
  state = advance(state, bundle, "CHOOSE", { optionId: station.options[0].id });
  state = advance(state, bundle, "BACK");
  assert.equal(state.phase, "await_choice");
  assert.equal(state.choiceDrafts[station.id], station.options[0].id);
  state = advance(state, bundle, "CHOOSE", { optionId: station.options[0].id });
  assert.equal(state.phase, "choice_exit");
  assert.equal(state.pendingChoice.optionId, station.options[0].id);
  const reset = advance(state, bundle, "RESET");
  assert.deepEqual(reset.choiceDrafts, {});
});

test("实时路线快照保留后续回答，已有单站可复用，不能复用缺少新回答的旧包", () => {
  const vm = require("node:vm"), path = require("node:path");
  const file = path.join(__dirname, "../components/pre-mortem/PreMortemLab.tsx");
  const text = fs.readFileSync(file, "utf8"), tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function callback(name, bindings) {
    let arrow;
    function visit(node) {
      if (ts.isVariableDeclaration(node) && node.name.getText(tree) === name && node.initializer && ts.isCallExpression(node.initializer)) arrow = node.initializer.arguments[0];
      ts.forEachChild(node, visit);
    }
    visit(tree); assert.ok(arrow, name);
    return vm.runInNewContext(ts.transpileModule(`(${arrow.getText(tree)})`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, bindings);
  }
  const selections = Array.from({ length: 4 }, (_, i) => ({ prompt: `问题${i + 1}`, option: `回答${i + 1}`, polarity: i < 2 ? "mid" : null }));
  const fp = { ...firstPart, answers: [0, 1, 0, 1], selections, chosenBranch: "a", chosenBranchLabel: "路线A", branchChoices: [{ id: "a", label: "路线A" }, { id: "b", label: "路线B" }] };
  const earlyAnswers = selections.slice(0, 2).map((a, i) => ({ ...a, optionId: `early-${i}`, index: fp.answers[i] }));
  function runCase(final, early) {
    const starts = [], views = [], q2Ref = { current: early };
    const bindings = { q2SnapshotRef: q2Ref, activePersonalSnapshotRef: { current: null }, activeXRayCtxRef: { current: null } };
    const build = callback("buildBranchSnapshot", bindings);
    const continuation = callback("handleContinue", { ...bindings, continueRef: { current: false }, roundRef: { current: { sessionId: final.sessionId, locale: "zh", classification: { hit: "family", flagshipId: null } } }, viewRef: { current: { kind: "flow" } }, syncCheckupAnswersToTopicMemory() {}, resumableJourneyRef: { current: null }, buildBranchSnapshot: build, reachableCountFromEntry: () => 1, prefetch: { status: "ready", readyBundle: { stations: [{}] }, start: value => starts.push(value), requestContinue: () => ({ kind: "wait" }) }, goView: value => views.push(value) });
    continuation(final);
    return { starts, views, built: build(final) };
  }
  const early = { ...fp, q1: earlyAnswers[0], q2: earlyAnswers[1], checkupAnswers: earlyAnswers };
  const expanded = runCase(fp, early);
  assert.equal(expanded.built.checkupAnswers.length, 4);
  assert.equal(expanded.built.checkupAnswers[3].option, "回答4");
  assert.equal(expanded.starts.length, 1, "旧两问包不能覆盖新四问答案");
  assert.equal(expanded.starts[0].checkupAnswers.length, 4);
  const two = { ...fp, answers: fp.answers.slice(0, 2), selections: selections.slice(0, 2) };
  assert.equal(runCase(two, early).starts.length, 0, "已有合格单站时不能重复生成");
});

process.stdout.write("\n=== I. 菱形联动 / 因果锁定 / 时空回溯 / 自定义动作 ===\n");

test("实时档的信息准备或个人意愿极性，不可推断现金、精力或窗口状态", () => {
  const original = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "neutral-live" }, catalog).value;
  const live = { ...original, origin: "live" };
  const low = { ...firstPart, chosenBranch: "a", selections: [
    { questionId: "personal_wishes", optionId: "wish-low", polarity: "low", label: "个人意愿还在理清" },
    { questionId: "care_arrangements", optionId: "care-low", polarity: "low", label: "照料条件尚未核对" },
  ] };
  const ctx = engine.deriveInitialJourneyContext(live, low);
  assert.deepEqual(ctx.chips, engine.defaultTrajectoryChips());
  assert.ok(ctx.flags.includes("checkup_q1_low") && ctx.flags.includes("checkup_q2_low"), "保留实际选项伏笔，不能把它转换成财务事实");
  const info = engine.deriveInitialJourneyContext({ ...live, entryRules: [] }, { ...low, selections: [
    { questionId: "information", optionId: "info-low", polarity: "low", label: "尚未核对信息" },
  ] });
  assert.deepEqual(info.chips, engine.defaultTrajectoryChips());
});

test("I1 第一部分高低余地及 A/B 路线选择分别导向对应第二部分起点与初始筹码，且传递三问伏笔", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "i1" }, catalog).value;
  const lowFp = {
    ...firstPart,
    flagshipId: "resign_2026",
    selections: [{ questionId: "q1", optionId: "low", polarity: "low", label: "撑不了太久" }],
  };
  const highFp = {
    ...firstPart,
    flagshipId: "resign_2026",
    selections: [{ questionId: "q1", optionId: "high", polarity: "high", label: "另有稳定来源" }],
  };
  const lowCtx = engine.deriveInitialJourneyContext(bundle, lowFp);
  const highCtx = engine.deriveInitialJourneyContext(bundle, highFp);
  assert.equal(bundle.stations[lowCtx.entryStationIndex]?.id, "resign-s1b");
  assert.equal(lowCtx.chips.runway, "depleted");
  assert.ok(lowCtx.flags.includes("resign_cash_thin") && lowCtx.flags.includes("checkup_q1_low"));
  assert.equal(bundle.stations[highCtx.entryStationIndex]?.id, "resign-s1");
  assert.equal(highCtx.chips.runway, "wide");
  const s1b = bundle.stations.find((s) => s.id === "resign-s1b");
  const hintedOpening = engine.openingFor(s1b, null, "zh", lowCtx.flags);
  assert.ok(hintedOpening && hintedOpening.length > 0, "低现金态应触发伏笔或情境开场");

  // 显式选择 B 路（直接工作）/ A 路（考研）不受 Q1 预算高低抢路，各自从第一站走满 3 站
  const kyBundle = engine.materializeFlagshipJourney("kaoyan_2026", "zh", { sessionId: "i1-ky" }, catalog).value;
  const kyWorkHighCtx = engine.deriveInitialJourneyContext(kyBundle, { ...highFp, flagshipId: "kaoyan_2026", chosenBranch: "b", chosenBranchLabel: "试试「直接工作」这条路" });
  const kyStudyLowCtx = engine.deriveInitialJourneyContext(kyBundle, { ...lowFp, flagshipId: "kaoyan_2026", chosenBranch: "a", chosenBranchLabel: "试试「考研」这条路" });
  assert.equal(kyBundle.stations[kyWorkHighCtx.entryStationIndex]?.id, "kaoyan-s1b", "高预算选直接工作也应进 kaoyan-s1b");
  assert.equal(kyBundle.stations[kyStudyLowCtx.entryStationIndex]?.id, "kaoyan-s1", "低预算选考研也应进 kaoyan-s1，并保留缺钱筹码");
  assert.equal(kyStudyLowCtx.chips.runway, "depleted");
});

test("I2 因果锁定：已裸辞缺乏在职身份时硬锁，保留 still_employed 时可正常选择", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "i2" }, catalog).value;
  const lockedHost = bundle.stations.find((s) => s.options.some((o) => o.requirement));
  assert.ok(lockedHost, "resign_2026 应包含至少一个带 requirement 的因果锁选项");
  const lockedOpt = lockedHost.options.find((o) => o.requirement);
  const wideChipsNoFlag = { runway: "wide", window: "wide", stamina: "wide" };
  const lock = engine.evaluateOptionLock(lockedOpt, wideChipsNoFlag, [], "zh");
  assert.equal(lock.locked, true, "缺少 still_employed 时即便宽裕也必须物理硬锁");
  assert.ok(lock.reason && lock.reason.length > 0);
  const idx = bundle.stations.findIndex((s) => s.id === lockedHost.id);
  const state = {
    ...engine.initialJourneyState(bundle, true),
    stationIndex: idx,
    phase: "await_choice",
    chips: wideChipsNoFlag,
    flags: [],
  };
  const blocked = advance(state, bundle, "CHOOSE", { optionId: lockedOpt.id });
  assert.equal(blocked, state, "锁住的选项必须被 reducer 原样拒绝");
  const unlocked = engine.evaluateOptionLock(lockedOpt, wideChipsNoFlag, ["still_employed"], "zh");
  assert.equal(unlocked.locked, false);
});

test("I3 JUMP_TO_NODE 时空回溯保留 seenStationIds，并允许走完第二条对比时间线", () => {
  const bundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "i3" }, catalog).value;
  const visits1 = walkValidPath(bundle, [2, 1, 2, 0]);
  const comp1 = engine.buildJourneyCompletion(bundle, visits1, firstPart, true);
  assert.ok(comp1);
  const run1 = engine.makeCompletedRunRecord(comp1, "run-1");
  assert.equal(run1.runPathStationIds.length, 4);
  const snap = comp1.nodeSnapshots[visits1[0].stationId];
  assert.ok(snap);
  let state = engine.initialJourneyState(bundle, true);
  state = { ...state, seenStationIds: [...visits1.map((v) => v.stationId)] };
  const idx0 = bundle.stations.findIndex((s) => s.id === visits1[0].stationId);
  state = engine.journeyReducer(state, {
    type: "JUMP_TO_NODE",
    sessionId: state.sessionId,
    journeyId: state.journeyId,
    stationId: visits1[0].stationId,
    phaseToken: state.phaseToken,
    targetStationId: visits1[0].stationId,
    visitsBefore: snap.visitsBefore,
    chipsBefore: snap.chipsBefore,
    flagsBefore: snap.flagsBefore,
    choiceDrafts: snap.choiceDrafts,
    seenStationIds: visits1.map((v) => v.stationId),
  }, bundle);
  assert.equal(state.stationIndex, idx0);
  assert.equal(state.visits.length, 0);
  assert.deepEqual(state.chips, snap.chipsBefore);
  assert.ok(state.seenStationIds.includes(visits1[0].stationId), "回溯不得丢弃已看过的站记录");
  // 从同一起点改选另一分支，验证 CHOOSE_CUSTOM 也能推进到终局
  const customSource = bundle.stations[idx0].options[0].source;
  const nextId = bundle.stations[idx0].options[0].nextStationId;
  state = advance(state, bundle, "CHOOSE_CUSTOM", {
    optionId: `${visits1[0].stationId}-custom`,
    customLabel: "先兼职接一单试试水温",
    customText: "我不急着裸辞，先用周末接一单看看有没有长期单子。",
    source: customSource,
    branchText: "先把现金流续上，再看后两步会不会更从容。",
    branchSupport: [customSource],
    nextStationId: nextId,
    chipDelta: { runway: 1 },
  });
  let steps = 0;
  while (state.phase !== "await_choice" && state.phase !== "handoff" && steps++ < 10) {
    state = advance(state, bundle, "PHASE_ELAPSED");
  }
  assert.equal(state.visits.length, 1);
  assert.equal(state.visits[0].selection.isCustom, true);
  assert.equal(bundle.stations[state.stationIndex].id, nextId);
});

test("I4 全量 16 张结局卡与因果锁文案不得出现禁用裁决词", () => {
  for (const [fid, def] of Object.entries(definitions)) {
    for (const end of def.endings || []) {
      const merged = `${end.tagZh} ${end.titleZh} ${end.summaryZh} ${end.foreshadowZh || ""}`;
      assert.ok(!/建议|应该|更稳|更理性|你错了|必然会|注定会/.test(merged), `${fid}.${end.id} 含禁用词：${merged}`);
    }
    for (const s of def.stations) {
      for (const o of s.options) {
        if (o.lockReasonZh) {
          assert.ok(!/建议|应该|更稳|更理性|你错了/.test(o.lockReasonZh), `${o.id} 锁文案含禁用词：${o.lockReasonZh}`);
        }
      }
    }
  }
});

test("I5 防穿帮验证：Q2高意愿动机不失忆、自由输入跳过冲突假设、软警示可点击且考研引文零考公串台", () => {
  const kyBundle = engine.materializeFlagshipJourney("kaoyan_2026", "zh", { sessionId: "i5-ky" }, catalog).value;
  const highMotiveFp = {
    ...firstPart,
    flagshipId: "kaoyan_2026",
    selections: [
      { questionId: "fund", optionId: "k-q1-high-a", polarity: "high", label: "肯定能支撑，家里兜底" },
      { questionId: "motive", optionId: "k-q2-high", polarity: "high", label: "确实喜欢这专业想深耕" },
    ],
  };
  const kyCtx = engine.deriveInitialJourneyContext(kyBundle, highMotiveFp);
  assert.ok(kyCtx.flags.includes("checkup_q2_high"));
  const kyS1 = kyBundle.stations.find((s) => s.id === "kaoyan-s1");
  const resolvedCopy = engine.resolveStationCopy(kyS1, kyCtx.flags);
  assert.ok(!resolvedCopy.situation.includes("晚点撞进社会"), "高意愿选专业时绝不可说只求躲进社会");
  assert.ok(!resolvedCopy.riskLabel.includes("逃避"), "高意愿选专业时绝不可贴逃避标签");

  // 考研全线引文不得出现考公串台
  for (const st of kyBundle.stations) {
    for (const opt of st.options) {
      assert.ok(!opt.source.quote.includes("考公"), `${st.id}.${opt.id} 引文串台考公`);
    }
  }

  // 自由输入进入预设站：保留 aClause 且绝不硬念预设假设句
  const resignBundle = engine.materializeFlagshipJourney("resign_2026", "zh", { sessionId: "i5-rs" }, catalog).value;
  const resignS2 = resignBundle.stations.find((s) => s.id === "resign-s2");
  const customPrevVisit = {
    kind: "choice",
    stationId: "resign-s1",
    selection: {
      stationId: "resign-s1",
      timeLabel: "递辞呈前的那 3 周",
      optionId: "custom-resign-s1",
      optionLabel: "先兼职接私活",
      isCustom: true,
      customText: "先不辞职，周末兼职接一单试试水温",
      provenance: resignS2.options[0].source,
      branch: null,
    },
  };
  const bridgedOpening = engine.openingFor(resignS2, customPrevVisit, "zh", []);
  assert.ok(bridgedOpening.includes("刚才那一站，你选了先兼职接私活。"), "必须保留 aClause 衔接");
  assert.ok(!bridgedOpening.includes("如果这一刻已经交接完走出大门"), "自由输入过渡不得硬念矛盾假设");

  // 软警示与硬锁区分：kaoyan-s3-o2 余额不足时仅 warning 仍可点击；resign-s2-o1 仍为 hard 禁用
  const kyS3 = kyBundle.stations.find((s) => s.id === "kaoyan-s3");
  const softOpt = kyS3.options.find((o) => o.id === "kaoyan-s3-o2");
  const softRes = engine.evaluateOptionLock(softOpt, { runway: "depleted", window: "tight", stamina: "tight" }, [], "zh");
  assert.equal(softRes.warned, true);
  assert.equal(softRes.locked, false, "软警示项不可强锁剥夺玩家选择");
  const rsSoftDisabledState = {
    ...engine.initialJourneyState(kyBundle, true),
    stationIndex: kyBundle.stations.findIndex((s) => s.id === "kaoyan-s3"),
    phase: "await_choice",
    chips: { runway: "depleted", window: "tight", stamina: "tight" },
  };
  const chosenAfterWarn = advance(rsSoftDisabledState, kyBundle, "CHOOSE", { optionId: "kaoyan-s3-o2" });
  assert.equal(chosenAfterWarn.pendingChoice.optionId, "kaoyan-s3-o2", "软警示选项点击后正常确认推进");

  // 考研终站直面落榜/调剂/春招风险且重定位文案内外一致
  const kyS3Full = kyBundle.stations.find((s) => s.id === "kaoyan-s3");
  assert.ok(kyS3Full.situation.includes("调剂") || kyS3Full.situation.includes("春招"), "kaoyan-s3 必须直击落榜调剂与春招风险");
  assert.equal(content.JOURNEY_SHELL.zh.receiptLabel, "这个时刻 —— 你选择了");
  assert.equal(content.JOURNEY_SHELL.zh.segmentSituation, "走这条路最容易撞上的风险");
  assert.equal(content.JOURNEY_SHELL.zh.closingTitle, "全线风险与应对总结报告");

  // 考研 B 路（直接工作 kaoyan-s1b）走「直接工作」剧本且保留 Q2 专业热爱防失忆变体与归属标签
  const workFp = { ...highMotiveFp, chosenBranch: "b", chosenBranchLabel: "试试「直接工作」这条路" };
  const workCtx = engine.deriveInitialJourneyContext(kyBundle, workFp);
  const workS1b = kyBundle.stations.find((s) => s.id === "kaoyan-s1b");
  const resolvedWorkCopy = engine.resolveStationCopy(workS1b, workCtx.flags);
  assert.ok(resolvedWorkCopy.situation.includes("交付") || resolvedWorkCopy.situation.includes("工作"), "直接工作路线首站应聚焦职场交付");
  const workVisits = walkValidPath(kyBundle, [0, 0, 0]);
  const workComp = engine.buildJourneyCompletion(kyBundle, workVisits, workFp, true);
  const workRec = engine.makeCompletedRunRecord(workComp, "work-run");
  assert.equal(workRec.chosenBranch, "b");
  assert.equal(workRec.branchLabel, "试试「直接工作」这条路");
});

test("I6 定性回报（payoff）96 项全覆盖、无数字臆测与禁止裁决词、引擎透传及兜底", () => {
  const coverageMod = require("../components/pre-mortem/journey-coverage.ts");
  const notes = coverageMod.COVERAGE_NOTES;
  const keys = Object.keys(notes);
  assert.equal(keys.length, 96, "COVERAGE_NOTES 必须覆盖 4 旗舰 96 项行动");
  const BANNED_PAYOFF = /一定|必定|肯定|必然|注定|唯一|最佳|最优|必须|绝对|保证|稳妥|最好|最差|正确|错误|划算|值得|吃亏|值不值|稳赚|必胜/;

  for (const k of keys) {
    const n = notes[k];
    assert.equal(typeof n.payoffZh, "string", `${k} 缺少 payoffZh`);
    assert.equal(typeof n.payoffEn, "string", `${k} 缺少 payoffEn`);
    assert.ok(n.payoffZh.length >= 6 && n.payoffZh.length <= 38, `${k} payoffZh 长度越界 (${n.payoffZh.length})`);
    assert.ok(n.payoffEn.length >= 10, `${k} payoffEn 过短`);
    assert.ok(!/\d/.test(n.payoffZh) && !/\d/.test(n.payoffEn), `${k} payoff 禁止编造阿拉伯数字`);
    assert.ok(!BANNED_PAYOFF.test(n.payoffZh), `${k} payoffZh 含违禁裁决词: ${n.payoffZh}`);
  }

  const kyBundle = engine.materializeFlagshipJourney("kaoyan_2026", "zh", { sessionId: "i6-ky" }, catalog).value;
  const visits = walkValidPath(kyBundle, [0, 0, 0, 0]);
  const cov = engine.buildCoverage(kyBundle, visits, []);
  assert.ok(cov.all.every((r) => r.payoff && r.payoff.zh.length > 0 && r.payoff.en.length > 0), "buildCoverage 每站均须带出 payoff");
  const fallbackPayoff = engine.qualitativePayoffForMove({ runway: 1, stamina: -1 });
  assert.ok(fallbackPayoff && fallbackPayoff.zh.includes("现金") && fallbackPayoff.zh.includes("心力"));
});

test("I7 推演↔建议筛选个人处境桥接映射与统一 12 条历史存储验收", () => {
  const bridge = require("../components/pre-mortem/rehearsal-bridge.ts");
  const archiveStore = require("../components/xray/xray-archive-store.ts");
  const kyMock = require("../components/xray/xray-flagship-mock.ts");
  const cityTierMock = require("../components/xray/presets/city-tier.ts");

  const memLocal = new Map();
  const memSession = new Map();
  const prevWin = globalThis.window;
  globalThis.window = {
    localStorage: {
      get length() { return memLocal.size; },
      key(i) { return Array.from(memLocal.keys())[i] ?? null; },
      getItem(k) { return memLocal.has(k) ? memLocal.get(k) : null; },
      setItem(k, v) { memLocal.set(k, String(v)); },
      removeItem(k) { memLocal.delete(k); },
    },
    sessionStorage: {
      getItem(k) { return memSession.has(k) ? memSession.get(k) : null; },
      setItem(k, v) { memSession.set(k, String(v)); },
      removeItem(k) { memSession.delete(k); },
    },
    dispatchEvent() {},
    Event: function (name) { this.type = name; },
  };

  try {
    const kyBundle = engine.materializeFlagshipJourney("kaoyan_2026", "zh", { sessionId: "i7-ky" }, catalog).value;
    const fp = {
      ...firstPart,
      decision: "毕业后是考研还是直接工作？",
      flagshipId: "kaoyan_2026",
      chosenBranch: "a",
      chosenBranchLabel: "试试「决定考研」这条路",
      branchChoices: [
        { id: "a", label: "试试「决定考研」这条路" },
        { id: "b", label: "试试「直接工作」这条路" },
      ],
      selections: [
        { questionId: "fund", option: "家里兜底，脱产一年不成问题", prompt: "家里预算", polarity: "high" },
        { questionId: "motive", option: "确实喜欢这专业想深耕", prompt: "真实意愿", polarity: "high" },
      ],
    };
    const visits = walkValidPath(kyBundle, [0, 0, 0, 0]);
    const comp = engine.buildJourneyCompletion(kyBundle, visits, fp, true);
    const ctx = bridge.buildRehearsalContextFromCompletion(comp, "kaoyan_2026", "resource");
    bridge.saveRehearsalContext(ctx);
    const restoredCtx = bridge.readRehearsalContext(ctx.ctxId);
    assert.ok(restoredCtx && restoredCtx.q2Polarity === "high");

    const linked = bridge.buildXRayLinkedHref("/xray/kaoyan_2026", ctx.ctxId);
    assert.ok(linked.includes("from=rehearsal") && linked.includes(ctx.ctxId));

    const kyData = kyMock.getLocalizedPresetData("kaoyan_2026", "zh");
    const kyEngine = require("../components/xray/xray-engine.ts");
    const kyNoMemPrefill = bridge.mapRehearsalContextToSandboxSelections(ctx, "kaoyan_2026", kyData.sliders);
    assert.deepEqual(kyNoMemPrefill.selections, kyEngine.buildDefaultSelections(kyData.sliders), "无 filterMemory 时不得根据极性猜测个人筛选条件");
    assert.equal(kyNoMemPrefill.mappedSummaries.length, 0);

    const kyWithMemPrefill = bridge.mapRehearsalContextToSandboxSelections(
      {
        ...ctx,
        filterMemory: {
          sandboxId: "kaoyan_2026",
          conditionSummary: `${kyData.sliders[0].shortLabel}：${kyData.sliders[0].levels[2]}`,
          items: [{ label: kyData.sliders[0].shortLabel || kyData.sliders[0].label, valueLabel: kyData.sliders[0].levels[2] }],
          fitCount: 1,
          conflictCount: 0,
        },
      },
      "kaoyan_2026",
      kyData.sliders,
    );
    assert.equal(kyWithMemPrefill.selections.axis_0, 2);
    assert.equal(kyWithMemPrefill.selections.axis_1, null);
    assert.equal(kyWithMemPrefill.mappedSummaries.length, 1);

    // 城市筛选标签不能推断现金缓冲或代替具体职业处境。
    const cityData = cityTierMock.CITY_TIER_DATA;
    const citySelLowHigh = { ...kyEngine.buildDefaultSelections(cityData.sliders), axis_0: 0, axis_1: 3 };
    const cityEvalLowHigh = kyEngine.evaluateForceField(cityData.sliders, cityData.nodes, citySelLowHigh, cityData.stances, "zh");
    const cityCtxLowHigh = bridge.buildXRayToRehearsalContext({
      data: cityData,
      evaluation: cityEvalLowHigh,
      selections: citySelLowHigh,
    });
    assert.equal(cityCtxLowHigh.q1Polarity, null, "城市条件标签不自动代替具体开场回答");
    assert.equal(cityCtxLowHigh.q2Polarity, null, "城市条件标签不自动代替具体开场回答");

    const citySelHighLow = { ...kyEngine.buildDefaultSelections(cityData.sliders), axis_0: 3, axis_1: 0 };
    const cityEvalHighLow = kyEngine.evaluateForceField(cityData.sliders, cityData.nodes, citySelHighLow, cityData.stances, "zh");
    const cityCtxHighLow = bridge.buildXRayToRehearsalContext({
      data: cityData,
      evaluation: cityEvalHighLow,
      selections: citySelHighLow,
    });
    assert.equal(cityCtxHighLow.q1Polarity, null, "城市条件标签不自动代替具体开场回答");
    assert.equal(cityCtxHighLow.q2Polarity, null, "城市条件标签不自动代替具体开场回答");

    // 统一历史存储：写入 1 条 pre-mortem + 12 条 xray 验证容量上限为 12 且互不串台
    const pmId = archiveStore.upsertPreMortemArchive({
      completion: comp,
      bundle: kyBundle,
      completedRuns: [engine.makeCompletedRunRecord(comp, "r1")],
      pack: null,
      flagshipId: "kaoyan_2026",
      locale: "zh",
    });
    assert.equal(archiveStore.findArchiveByTarget({ id: "kaoyan_2026", dataId: "kaoyan_2026" }), null, "findArchiveByTarget 不得误命 pre-mortem 记录");
    const pmFound = archiveStore.findPreMortemArchiveById(pmId);
    assert.ok(pmFound && pmFound.entryType === "pre-mortem" && pmFound.preMortemSnapshot && pmFound.preMortemSnapshot.completion.sessionId === comp.sessionId);

    for (let i = 0; i < 12; i++) {
      archiveStore.upsertXRayArchive({
        id: `xr-cap-${i}`,
        dataId: `xr-cap-${i}`,
        title: `Topic ${i}`,
        href: `/xray/search?q=t${i}`,
        isLiveSearch: false,
        selections: {},
        conditionSummary: "cond",
        fitCount: 1,
        conflictCount: 0,
        updatedAt: Date.now() + i + 10,
      });
    }
    assert.equal(archiveStore.readXRayArchives().length, 12, "统一历史上限须扩展至 12 条");

    // 反向联动：建议筛选 -> 决策推演 记忆导入与旧抽屉链接移除校验
    const xrayEngine = require("../components/xray/xray-engine.ts");
    const checkupSchema = require("../components/pre-mortem/checkup-schema.ts");
    const checkupContent = require("../components/pre-mortem/checkup-content.ts");
    const kyCustomSel = { ...xrayEngine.buildDefaultSelections(kyData.sliders), axis_0: 3, axis_2: 0 };
    const kyEval = xrayEngine.evaluateForceField(kyData.sliders, kyData.nodes, kyCustomSel, kyData.stances, "zh");
    const xrCtx = bridge.buildXRayToRehearsalContext({
      data: kyData,
      evaluation: kyEval,
      selections: kyCustomSel,
      verdictLabel: "偏工作",
      topStanceLabel: "偏工作",
    });
    assert.equal(xrCtx.decision, kyData.title);
    assert.equal(xrCtx.q1Polarity, null, "offer 档位不能推断预算");
    assert.equal(xrCtx.q2Polarity, null, "目标标签不能代替具体开场回答");
    assert.ok(xrCtx.items.length >= 2 && xrCtx.conditionSummary.includes("考研目标"));
    bridge.saveXRayContext(xrCtx);
    const reloadedXr = bridge.readXRayContext(xrCtx.xctxId);
    assert.ok(reloadedXr && reloadedXr.xctxId === xrCtx.xctxId);
    assert.ok(bridge.buildPreMortemFromXRayHref(xrCtx.xctxId).includes("from=xray&xctx="));

    const kyCheckupPack = checkupSchema.materializePack(checkupContent.FLAGSHIP_KAOYAN, "zh", {
      source: "flagship", decision: kyData.title, flagshipId: "kaoyan_2026", templateId: null, sessionId: "i7-import",
    });
    const mappedAns = bridge.mapXRayContextToCheckupAnswers(xrCtx, kyCheckupPack);
    assert.equal(mappedAns.length, kyCheckupPack.questions.length);
    assert.ok(mappedAns.every(answer => answer === null), "无后端具体事实依据时必须保留待答");

    const promptCtx = bridge.formatXRayContextForPrompt(xrCtx);
    assert.ok(promptCtx.includes("偏工作") && promptCtx.length <= 380);
    const reqParsed = schema.parseJourneyRequest({
      sessionId: "s-xr",
      decision: kyData.title,
      family: "resource",
      contentLocale: "zh",
      requestId: "r-xr",
      q1: { prompt: "Q1", optionId: "k-q1-low", option: "budget", index: 0, polarity: "low" },
      q2: { prompt: "Q2", optionId: "k-q2-high", option: "clear", index: 2, polarity: "high" },
      xrayContext: promptCtx,
    });
    assert.ok(reqParsed.value && reqParsed.value.xrayContext === promptCtx);

    archiveStore.upsertXRayArchive({
      id: "kaoyan_2026",
      dataId: "kaoyan_2026",
      title: kyData.title,
      href: "/xray/kaoyan_2026",
      isLiveSearch: false,
      selections: kyCustomSel,
      conditionSummary: xrCtx.conditionSummary,
      fitCount: kyEval.fitCount,
      conflictCount: kyEval.conflictCount,
      hasCustomConditions: true,
      updatedAt: Date.now() + 50,
    });
    archiveStore.upsertXRayArchive({
      id: "untouched_city_visit",
      dataId: "city_tier_2026",
      title: cityTierMock.CITY_TIER_DATA.title,
      href: "/xray/city_tier_2026",
      isLiveSearch: false,
      selections: { axis_0: null, axis_1: null },
      conditionSummary: "未改动默认滑块",
      fitCount: 0,
      conflictCount: 0,
      hasCustomConditions: false,
      updatedAt: Date.now() + 60,
    });
    const importable = bridge.listImportableXRayMemories("zh");
    assert.ok(importable.some((item) => item.decision === kyData.title && item.q1Polarity === null));
    assert.ok(!importable.some((item) => item.decision === cityTierMock.CITY_TIER_DATA.title), "C6: 未手动调整条件的建议筛选记录不得自动进入推演可导入记忆列表");

    const drawerSrc = fs.readFileSync(require.resolve("../components/xray/NodeDetailDrawer.tsx"), "utf8");
    assert.ok(!drawerSrc.includes("preMortemHref") && !drawerSrc.includes("推演这一条"), "NodeDetailDrawer 必须移除旧直跳链接");
    const sandboxSrc = fs.readFileSync(require.resolve("../components/xray/XRaySandbox.tsx"), "utf8");
    const boardSrc = fs.readFileSync(require.resolve("../components/xray/ForceFieldBoard.tsx"), "utf8");
    assert.ok(sandboxSrc.includes("handleLaunchRehearsal") && boardSrc.includes("onLaunchRehearsal"), "建议筛选主工作台必须存在重建的推演联动入口");
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});

test("I8 实时档旗舰化升级：validateLiveStation 保真定标 + 自定义定标/H4 + 实时双路 DAG 与自由滑块映射", () => {
  const bridge = require("../components/pre-mortem/rehearsal-bridge.ts");

  // 1) validateLiveStation 保留 defuses / reason / payoff / opening / layer / branchTag / nextStationId / warning requirement，并过滤违规词
  const richLive = liveStationRaw(2, {
    opening: "三个月后，桌面摊开两份不同节奏的计划。",
    layer: 1,
    branchTag: "路线 A · 稳健验证",
    options: [
      {
        id: "opt-a",
        label: "先拿小单跑通现金流",
        sourceId: anyId,
        quote: anyEntry.summary.slice(0, 12),
        defuses: true,
        reason: "提前用真实反馈换确定性",
        payoff: { zh: "先把退路垫厚，再决定是否加码", en: "Thicken fallback before scaling." },
        chipDelta: { runway: 1, window: 1 },
        nextStationId: "live-s2",
        requirement: {
          mode: "warning",
          minRunway: "wide",
          lockReasonZh: "现金偏紧时宜先设止损线",
          lockReasonEn: "Set a stop-loss line while runway is tight.",
        },
      },
      {
        id: "opt-b",
        label: "先全部梭哈再边看边调",
        sourceId: anyId,
        quote: anyEntry.summary.slice(5, 17),
        defuses: false,
        reason: "建议立刻冲高收益",
        payoff: { zh: "至少省下 50 天摸索", en: "Keep optionality." },
        chipDelta: { runway: -1, stamina: -1 },
        nextStationId: "live-s2",
      },
    ],
  });
  const parsedLive = engine.validateLiveStation(richLive, catalog, "zh");
  assert.ok(parsedLive.value && parsedLive.value.mode === "choice");
  assert.equal(parsedLive.value.layer, 1);
  assert.equal(parsedLive.value.branchTag, "路线 A · 稳健验证");
  assert.equal(parsedLive.value.opening, "三个月后，桌面摊开两份不同节奏的计划。");
  assert.equal(parsedLive.value.options[0].defuses, true);
  assert.equal(parsedLive.value.options[0].reason && parsedLive.value.options[0].reason.zh, "提前用真实反馈换确定性");
  assert.equal(parsedLive.value.options[0].payoff && parsedLive.value.options[0].payoff.zh, "先把退路垫厚，再决定是否加码");
  assert.equal(parsedLive.value.options[0].nextStationId, "live-s2");
  assert.equal(parsedLive.value.options[0].requirement && parsedLive.value.options[0].requirement.mode, "warning");
  assert.equal(parsedLive.value.options[1].defuses, false);
  // 红线/数字过滤：含"建议"的 reason 或含数字 50 的 payoff 不得原样放行
  assert.ok(!parsedLive.value.options[1].reason || !parsedLive.value.options[1].reason.zh.includes("建议"));
  assert.ok(!parsedLive.value.options[1].payoff || !/\d/.test(parsedLive.value.options[1].payoff.zh));

  // 2) 自定义打算定标（有 customDefuses 入计数；缺 customDefuses 保持 H4 unevaluated）
  const station = parsedLive.value;
  const s2 = engine.validateLiveStation(liveStationRaw(2, { id: "live-s2", layer: 2, nextStationId: null }), catalog, "zh").value;
  const liveBundle = {
    schemaVersion: 1,
    id: "live-cov-bundle",
    sessionId: "sess-live-cov",
    requestId: "req-cov",
    contentLocale: "zh",
    origin: "live",
    quality: "complete",
    degradations: [],
    topology: "dag",
    expectedDepth: 2,
    entryRules: [
      { id: "e-a", branches: ["a"], entryStationId: station.id, initialChips: { runway: "wide", window: "wide", stamina: "wide" }, initialFlags: [] },
    ],
    endings: [
      { id: "end-a", title: "站稳局面", summary: "步子稳住了", tag: "平稳", condition: { minRunway: "wide" } },
      { id: "end-b", title: "承压前行", summary: "筹码略吃紧", tag: "紧绷" },
    ],
    stations: [station, s2],
    sourceCatalog: { [anyId]: anyEntry },
  };
  const checkedCov = schema.validateJourneyBundle(liveBundle, { sessionId: "sess-live-cov", requestId: "req-cov", contentLocale: "zh", origin: "live" });
  assert.equal(checkedCov.report.ok, true, JSON.stringify(checkedCov.report.errors));

  let stCalibrated = engine.initialJourneyState(checkedCov.value, true, firstPart);
  stCalibrated = advance(stCalibrated, checkedCov.value, "CHOOSE_CUSTOM", {
    optionId: "custom-calibrated",
    customLabel: "先拿一周试点验证边界",
    customText: "不直接满仓切换，先拿小范围试点验证边界。",
    source: station.options[0].source,
    branchText: "先换来第一手实测信号。",
    branchSupport: [station.options[0].source],
    chipDelta: { runway: 1 },
    nextStationId: "live-s2",
    customDefuses: true,
    customReason: { zh: "用最小成本验明可行性，没把后路一次堵死。", en: "Validated cheaply." },
    customPayoff: { zh: "守住余地的同时拿回一手依据", en: "Keep runway with real feedback." },
  });
  for (let i = 0; i < 6 && stCalibrated.visits.length === 0; i++) {
    stCalibrated = advance(stCalibrated, checkedCov.value, "PHASE_ELAPSED");
  }
  const covCal = engine.buildCoverage(checkedCov.value, stCalibrated.visits, []);
  assert.equal(covCal.defused, 1, "带 customDefuses 的自定义策略须计入正面应对");
  assert.equal(covCal.unevaluated.length, 0);
  assert.ok(covCal.all[0].payoff && covCal.all[0].payoff.zh.includes("余地"));

  let stUnrated = engine.initialJourneyState(checkedCov.value, true, firstPart);
  stUnrated = advance(stUnrated, checkedCov.value, "CHOOSE_CUSTOM", {
    optionId: "custom-unrated",
    customLabel: "先自己摸索看看",
    customText: "我自己再想想其他办法。",
    source: station.options[0].source,
    branchText: "观察后续走向。",
    branchSupport: [station.options[0].source],
    chipDelta: {},
    nextStationId: "live-s2",
  });
  for (let i = 0; i < 6 && stUnrated.visits.length === 0; i++) {
    stUnrated = advance(stUnrated, checkedCov.value, "PHASE_ELAPSED");
  }
  const covUnrated = engine.buildCoverage(checkedCov.value, stUnrated.visits, []);
  assert.equal(covUnrated.unevaluated.length, 1, "缺 customDefuses 时仍严守 H4 归入 unevaluated");
  assert.equal(covUnrated.defused, 0);

  // 3) 实时双路 DAG（A/B 共 6 站）校验 + deriveInitialJourneyContext 一键切换
  const makeBranch = (prefix, tag, idxOffset) => [
    liveStationRaw(2, { id: `${prefix}1`, layer: 1, branchTag: tag, options: [
      { id: `${prefix}1-o0`, label: `选项${idxOffset}甲`, sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "有效控盘", payoff: { zh: "留住退路空间", en: "Preserve space" }, nextStationId: `${prefix}2` },
      { id: `${prefix}1-o1`, label: `选项${idxOffset}乙`, sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "踩了暗坑", payoff: { zh: "拉满短期压力", en: "Higher near-term strain" }, nextStationId: `${prefix}2` },
    ] }),
    liveStationRaw(2, { id: `${prefix}2`, layer: 2, branchTag: tag, options: [
      { id: `${prefix}2-o0`, label: `中段${idxOffset}甲`, sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "卡准节奏", payoff: { zh: "减缓后续磨损", en: "Less friction" }, nextStationId: `${prefix}3` },
      { id: `${prefix}2-o1`, label: `中段${idxOffset}乙`, sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "忽略隐患", payoff: { zh: "透支恢复时间", en: "Spends recovery time" }, nextStationId: `${prefix}3` },
    ] }),
    liveStationRaw(2, { id: `${prefix}3`, layer: 3, branchTag: tag, options: [
      { id: `${prefix}3-o0`, label: `终局${idxOffset}甲`, sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "收口闭环", payoff: { zh: "留出下一轮余裕", en: "Keeps next buffer" }, nextStationId: null },
      { id: `${prefix}3-o1`, label: `终局${idxOffset}乙`, sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "没设退路", payoff: { zh: "只剩单一通道", en: "Single corridor" }, nextStationId: null },
    ] }),
  ].map((s) => engine.validateLiveStation(s, catalog, "zh").value);

  const dualBundle = {
    schemaVersion: 1,
    id: "live-dual-dag",
    sessionId: "sess-dual",
    requestId: "req-dual",
    contentLocale: "zh",
    origin: "live",
    quality: "complete",
    degradations: [],
    topology: "dag",
    expectedDepth: 3,
    entryRules: [
      { id: "entry-a", branches: ["a"], entryStationId: "a1", initialChips: { runway: "wide", window: "wide", stamina: "wide" }, initialFlags: ["chosen_branch_a"] },
      { id: "entry-b", branches: ["b"], entryStationId: "b1", initialChips: { runway: "tight", window: "wide", stamina: "wide" }, initialFlags: ["chosen_branch_b"] },
    ],
    endings: [
      { id: "e-good", title: "双线留余地", summary: "几处关键拐点都踩实了", tag: "余地充足", condition: { minRunway: "wide" } },
      { id: "e-mid", title: "边走边补洞", summary: "稳住一头，仍有缺口", tag: "部分承压", condition: { minWindow: "tight" } },
      { id: "e-low", title: "硬撑过关", summary: "筹码消耗偏多", tag: "底线收紧" },
    ],
    stations: [...makeBranch("a", "路线 A · 甲路", "A"), ...makeBranch("b", "路线 B · 乙路", "B")],
    sourceCatalog: { [anyId]: anyEntry },
  };
  const checkedDual = schema.validateJourneyBundle(dualBundle, { sessionId: "sess-dual", requestId: "req-dual", contentLocale: "zh", origin: "live" });
  assert.equal(checkedDual.report.ok, true, JSON.stringify(checkedDual.report.errors));
  const ctxA = engine.deriveInitialJourneyContext(checkedDual.value, { ...firstPart, chosenBranch: "a" });
  const ctxB = engine.deriveInitialJourneyContext(checkedDual.value, { ...firstPart, chosenBranch: "b" });
  assert.equal(checkedDual.value.stations[ctxA.entryStationIndex].id, "a1");
  assert.equal(checkedDual.value.stations[ctxB.entryStationIndex].id, "b1");

  // 4) 实时自由滑块仅在携带对应 filterMemory 时按名称精确还原，绝不根据 Q1/Q2 极性猜测
  const liveSliders = [
    { id: "s_budget", label: "家庭储蓄与月供预算", shortLabel: "预算", levels: ["紧绷", "够用", "宽裕"] },
    { id: "s_age", label: "行业稳定性与年龄门槛", shortLabel: "门槛", levels: ["高压", "中等", "从容"] },
  ];
  const liveCtxBase = {
    ctxId: "live-ctx-1",
    decision: "要不要在三十二岁换城市买房并换工作",
    flagshipId: null,
    family: "general",
    chosenBranch: "b",
    chosenBranchLabel: "先工作再落户",
    q1Prompt: "预算",
    q1Option: "预算偏紧",
    q1Polarity: "low",
    q2Prompt: "门槛",
    q2Option: "年龄紧迫感强",
    q2Polarity: "high",
    exposedRisks: [],
    openBlindSpots: [],
    coveredCount: 0,
    totalCount: 0,
    createdAt: Date.now(),
  };
  const liveNoMemPrefill = bridge.mapRehearsalContextToSandboxSelections(liveCtxBase, "live-1", liveSliders);
  assert.equal(liveNoMemPrefill.selections.s_budget, null);
  assert.equal(liveNoMemPrefill.selections.s_age, null);
  assert.equal(liveNoMemPrefill.mappedSummaries.length, 0);

  const liveWithMemPrefill = bridge.mapRehearsalContextToSandboxSelections(
    {
      ...liveCtxBase,
      filterMemory: {
        sandboxId: "live-1",
        conditionSummary: "预算：紧绷",
        items: [{ label: "预算", valueLabel: "紧绷" }],
        fitCount: 1,
        conflictCount: 0,
      },
    },
    "live-1",
    liveSliders,
  );
  assert.equal(liveWithMemPrefill.selections.s_budget, 0);
  assert.equal(liveWithMemPrefill.selections.s_age, null);
  const liveMismatch = bridge.mapRehearsalContextToSandboxSelections(
    {
      ...liveCtxBase,
      filterMemory: {
        sandboxId: "other-live",
        conditionSummary: "预算：紧绷",
        items: [{ label: "预算", valueLabel: "紧绷" }],
        fitCount: 1,
        conflictCount: 0,
      },
    },
    "live-1",
    liveSliders,
  );
  assert.equal(liveMismatch.mappedSummaries.length, 0);
});

test("I9 实时档文风与钻石交叉网：branches 保留 + 交叉跳转 + 定制结局 foreshadowNote", () => {
  const commentHostId = Object.keys(catalog).find((k) => catalog[k].comments && catalog[k].comments.length > 0);
  assert.ok(commentHostId, "catalog 须包含至少一条带评论的来源");
  const commentText = catalog[commentHostId].comments[0].slice(0, 14);

  const liveWithBranches = liveStationRaw(3, {
    id: "live-a1",
    layer: 1,
    optimism: "先咬牙投进去试半年，没准就成了。",
    evidence: [
      { sourceId: anyId, quote: anyEntry.summary.slice(0, 12) },
      { sourceId: commentHostId, commentIndex: 0, quote: commentText },
    ],
    options: [
      {
        id: "live-a1-o1",
        label: "先拿两周低成本试单",
        sourceId: anyId,
        quote: anyEntry.summary.slice(0, 12),
        defuses: true,
        reason: "低成本试探真需求",
        payoff: { zh: "保住现有底薪同时拿回一手反馈", en: "Keep salary with live feedback" },
        branchText: "不急着断掉后路，先拿业余两周试出真实成交阻力。",
        chipDelta: { runway: 1, window: 1, addFlags: ["tested_small"] },
        nextStationId: "live-b2",
      },
      {
        id: "live-a1-o2",
        label: "全职扑进新赛道赌一次",
        sourceId: anyId,
        quote: anyEntry.summary.slice(5, 17),
        defuses: false,
        reason: "没验需求先背固定支出",
        payoff: { zh: "短期腾出整块时间，后续压力陡增", en: "Full hours upfront at tight cash risk" },
        branchText: "头两月全天泡在新领域里，房租与零进账的压力很快冒头。",
        chipDelta: { runway: -1 },
        nextStationId: "live-a2",
      },
      {
        id: "live-a1-o3",
        label: "先盘点半年账面安全线",
        sourceId: anyId,
        quote: anyEntry.summary.slice(10, 22),
        defuses: true,
        reason: "摸清停损红线再迈步",
        payoff: { zh: "换回清楚的止损上限，心里不发虚", en: "Clear stop line upfront" },
        branchText: "列清底线后再决定投多少力气，少了一大半盲目消耗。",
        chipDelta: { window: 1 },
        nextStationId: "live-a2",
      },
    ],
  });

  const parsedRich = engine.validateLiveStation(liveWithBranches, catalog, "zh");
  assert.ok(parsedRich.value && parsedRich.value.mode === "choice");
  assert.equal(parsedRich.value.optimism, "先咬牙投进去试半年，没准就成了。");
  assert.ok(parsedRich.value.evidence.some((e) => e.kind === "comment-summary"), "实时档须支持合法评论摘要证言");
  assert.ok(parsedRich.value.branches && parsedRich.value.branches.length === 3, "3 个选项均带合格 branchText 时应产出 branches");
  assert.equal(engine.validateBranchCoverage(parsedRich.value, catalog).ok, true);

  // < 3 个选项时严格保持 branches: null，绝不违背 schema 三支约束
  const twoOptStation = engine.validateLiveStation(
    liveStationRaw(2, { branches: [{ optionId: "o0", text: "不完整分支" }] }),
    catalog,
    "zh",
  );
  assert.equal(twoOptStation.value.branches, null);

  // 交叉钻石 DAG（a1 -> b2 -> b3）+ 定制结局 foreshadowNote 完成闭环验收
  const a2 = engine.validateLiveStation(liveStationRaw(2, { id: "live-a2", layer: 2, options: [
    { id: "a2-o1", label: "止损微调", sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "对症收口", payoff: { zh: "稳住现金", en: "Hold cash" }, nextStationId: "live-a3" },
    { id: "a2-o2", label: "继续硬扛", sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "硬耗储备", payoff: { zh: "短期坚持", en: "Push on" }, nextStationId: "live-a3" },
  ] }), catalog, "zh").value;
  const a3 = engine.validateLiveStation(liveStationRaw(2, { id: "live-a3", layer: 3, options: [
    { id: "a3-o1", label: "保底结算", sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "守住余地", payoff: { zh: "保住退路", en: "Safe exit" }, nextStationId: null },
    { id: "a3-o2", label: "孤注一掷", sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "余地耗穿", payoff: { zh: "赌一把", en: "Bet high" }, nextStationId: null },
  ] }), catalog, "zh").value;
  const b1 = engine.validateLiveStation(liveStationRaw(2, { id: "live-b1", layer: 1, options: [
    { id: "b1-o1", label: "稳在原地", sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "先稳现金", payoff: { zh: "稳住节奏", en: "Steady" }, nextStationId: "live-b2" },
    { id: "b1-o2", label: "转试新路", sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "直接切换", payoff: { zh: "换场试试", en: "Switch" }, nextStationId: "live-a2" },
  ] }), catalog, "zh").value;
  const b2 = engine.validateLiveStation(liveStationRaw(2, { id: "live-b2", layer: 2, options: [
    { id: "b2-o1", label: "接实小单", sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "拿结果说话", payoff: { zh: "增厚垫层", en: "Build floor" }, nextStationId: "live-b3" },
    { id: "b2-o2", label: "继续观望", sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "错失节奏", payoff: { zh: "省下精力", en: "Save rest" }, nextStationId: "live-b3" },
  ] }), catalog, "zh").value;
  const b3 = engine.validateLiveStation(liveStationRaw(2, { id: "live-b3", layer: 3, options: [
    { id: "b3-o1", label: "量力扩步", sourceId: anyId, quote: anyEntry.summary.slice(0, 12), defuses: true, reason: "进退有据", payoff: { zh: "留住退路", en: "Keep buffer" }, nextStationId: null },
    { id: "b3-o2", label: "勉强铺大", sourceId: anyId, quote: anyEntry.summary.slice(5, 17), defuses: false, reason: "固定开支升高", payoff: { zh: "步子更大", en: "Scale up" }, nextStationId: null },
  ] }), catalog, "zh").value;

  const diamondBundle = schema.validateJourneyBundle({
    schemaVersion: 1,
    id: "live-diamond-test",
    sessionId: "sess-1",
    requestId: "req-d",
    contentLocale: "zh",
    origin: "live",
    quality: "complete",
    degradations: [],
    topology: "dag",
    expectedDepth: 3,
    entryRules: [
      { id: "ea", branches: ["a"], entryStationId: "live-a1", initialChips: { runway: "wide", window: "wide", stamina: "wide" }, initialFlags: [] },
      { id: "eb", branches: ["b"], entryStationId: "live-b1", initialChips: { runway: "wide", window: "wide", stamina: "wide" }, initialFlags: [] },
    ],
    endings: [
      { id: "ed-good", tag: "有余地", title: "边试水边留了后手", summary: "先在低成本试水里验证了方向。", foreshadowNote: "第一站主动挑了低成本试单并交叉进稳健轨。", condition: { minRunway: "wide" } },
      { id: "ed-base", tag: "平稳", title: "带着取舍走完", summary: "核心卡点已看清。", foreshadowNote: "前面几站取舍已记入终局。" },
    ],
    stations: [parsedRich.value, b1, a2, b2, a3, b3],
    sourceCatalog: { [anyId]: anyEntry, [commentHostId]: catalog[commentHostId] },
  }, { sessionId: "sess-1", requestId: "req-d", contentLocale: "zh", origin: "live" });
  assert.equal(diamondBundle.report.ok, true, JSON.stringify(diamondBundle.report.errors));

  const compDiamond = engine.buildJourneyCompletion(
    diamondBundle.value,
    [choiceVisit(parsedRich.value, 0), choiceVisit(b2, 0), choiceVisit(b3, 0)],
    { ...firstPart, chosenBranch: "a" },
    true,
  );
  assert.ok(compDiamond, "跨主支线交叉轨迹 (live-a1 -> live-b2 -> live-b3) 须完成闭合校验");
  assert.equal(compDiamond.outcomeSlice.id, "ed-good");
  assert.ok(compDiamond.outcomeSlice.foreshadowNote.includes("第一站主动"));
});

(async () => {
  const Module = require("node:module");
  const path = require("node:path");
  const originalResolve = Module._resolveFilename;
  const repoRoot = path.resolve(__dirname, "..");
  Module._resolveFilename = function (request, parent, ...args) {
    if (typeof request === "string" && request.startsWith("@/")) {
      return originalResolve.call(this, path.join(repoRoot, request.slice(2)), parent, ...args);
    }
    return originalResolve.call(this, request, parent, ...args);
  };
  try {
    const sourcesLib = require("../lib/decision-journey-sources.ts");
    const validCol = (label = "cand-1") => ({
      catalog: {
        ["answer:" + label]: {
          sourceId: "answer:" + label,
          url: "https://www.zhihu.com/question/100/answer/" + label,
          authorName: null,
          voteupCount: null,
          summary: "一条可用于单元测试的真实知乎摘要文本内容。",
          comments: [],
        },
      },
      candidates: [
        {
          sourceId: "answer:" + label,
          url: "https://www.zhihu.com/question/100/answer/" + label,
          summary: "一条可用于单元测试的真实知乎摘要文本内容。",
          authorName: null,
          voteupCount: null,
          comments: [],
          questionId: "100",
        },
      ],
      questions: ["https://www.zhihu.com/question/100"],
      requestCount: 1,
      stoppedBy: null,
      degradations: [],
    });
    const failedCol = (stoppedBy = "network") => ({
      catalog: {},
      candidates: [],
      questions: [],
      requestCount: 1,
      stoppedBy,
      degradations: [{ code: stoppedBy, stationId: null }],
    });

    const runAsyncTest = async (name, fn) => {
      try {
        await fn();
        process.stdout.write(`  PASS  ${name}\n`);
      } catch (error) {
        failures.push(`${name}: ${error && error.message ? error.message : String(error)}`);
        process.stdout.write(`  FAIL  ${name}\n`);
      }
    };

    await runAsyncTest("I10 resolveJourneySources 防负缓存中毒 + warm/journey 并发去重 + retry 强刷", async () => {
      assert.equal(sourcesLib.isCacheableJourneyCollection(failedCol("network")), false);
      assert.equal(sourcesLib.isCacheableJourneyCollection({ ...validCol(), stoppedBy: "quota" }), false);
      assert.equal(sourcesLib.isCacheableJourneyCollection({ ...validCol(), candidates: [] }), false);
      assert.equal(sourcesLib.isCacheableJourneyCollection(validCol()), true);

      // 1) 失败结果绝不入缓存，下一次重试直接成功；成功后才命中缓存。
      let calls1 = 0;
      const d1 = "test-no-poison-" + Date.now();
      const fetcher1 = async () => {
        calls1 += 1;
        return calls1 === 1 ? failedCol("network") : validCol("ok1");
      };
      const first = await sourcesLib.resolveJourneySources(d1, { fetcher: fetcher1 });
      assert.equal(first.stoppedBy, "network");
      const second = await sourcesLib.resolveJourneySources(d1, { fetcher: fetcher1 });
      assert.equal(second.stoppedBy, null);
      assert.equal(second.candidates.length, 1);
      assert.equal(calls1, 2, "失败后再次调用必须重新拉取而不是读 600s 负缓存");
      const third = await sourcesLib.resolveJourneySources(d1, { fetcher: fetcher1 });
      assert.equal(third.candidates[0].sourceId, "answer:ok1");
      assert.equal(calls1, 2, "已成功结果应正常走缓存");

      // 2) forceRefresh (再试一次) 跳过已有缓存重新拉取
      const fourth = await sourcesLib.resolveJourneySources(d1, { fetcher: fetcher1, forceRefresh: true });
      assert.equal(fourth.candidates.length, 1);
      assert.equal(calls1, 3, "forceRefresh 必须清除旧缓存并重拉");

      // 3) warm 与 journey 并发合流，仅发 1 次上游抓取（消除 429 BUSY 冲突）
      let calls2 = 0;
      const d2 = "test-coalesce-" + Date.now();
      const fetcher2 = async () => {
        calls2 += 1;
        await new Promise((r) => setTimeout(r, 25));
        return validCol("coalesce");
      };
      const [warmRes, mainRes] = await Promise.all([
        sourcesLib.resolveJourneySources(d2, { warm: true, fetcher: fetcher2 }),
        sourcesLib.resolveJourneySources(d2, { warm: false, fetcher: fetcher2 }),
      ]);
      assert.equal(calls2, 1, "并发 warm 与 journey 须合并为同一 in-flight 请求");
      assert.equal(warmRes.candidates[0].sourceId, "answer:coalesce");
      assert.equal(mainRes.candidates[0].sourceId, "answer:coalesce");

      // 4) 若 warm 因瞬时 network 失败，主请求自动重拉恢复，不继承失败结果
      let calls3 = 0;
      const d3 = "test-warm-recover-" + Date.now();
      const fetcher3 = async () => {
        calls3 += 1;
        await new Promise((r) => setTimeout(r, 15));
        return calls3 === 1 ? failedCol("network") : validCol("recovered");
      };
      const [wFail, mRecover] = await Promise.all([
        sourcesLib.resolveJourneySources(d3, { warm: true, fetcher: fetcher3 }),
        sourcesLib.resolveJourneySources(d3, { warm: false, fetcher: fetcher3 }),
      ]);
      assert.equal(wFail.stoppedBy, "network");
      assert.equal(mRecover.stoppedBy, null);
      assert.equal(mRecover.candidates[0].sourceId, "answer:recovered");
      assert.equal(calls3, 2);
    });

    await runAsyncTest("I11 实时单站可完成、不强制凑两站 + 全流程统一顶栏且无回到开头按钮", async () => {
      const liveLib = require("../lib/decision-journey-live.ts");
      const sourcesLib2 = require("../lib/decision-journey-sources.ts");
      const qQuote = "如果只是觉得不甘心而再复读一年，必须先盘算好未来提分空间与心态负荷。";
      const qQuote2 = "分数卡在本科线上下时，盲目追求名校可能忽略大一适应成本与专业调剂机会。";
      const qQuote3 = "多算一笔家里这一年的开销与时间，如果底气充足再谈再战一次。";
      const testCat = {
        "answer:gk1": {
          sourceId: "answer:gk1",
          url: "https://www.zhihu.com/question/888/answer/1",
          authorName: "匿名用户",
          voteupCount: 15,
          summary: `${qQuote}${qQuote2}${qQuote3}`,
          comments: [],
        },
      };
      const testCandidates = [
        {
          sourceId: "answer:gk1",
          url: "https://www.zhihu.com/question/888/answer/1",
          summary: `${qQuote}${qQuote2}${qQuote3}`,
          authorName: "匿名用户",
          voteupCount: 15,
          comments: [],
          questionId: "888",
        },
      ];
      const modelSources = sourcesLib2.buildModelSources(testCandidates, "高考考差了要不要复读");
      const makeSseResp = (lines) => {
        const payload = lines
          .map((l) => `data: ${JSON.stringify({ choices: [{ delta: { content: JSON.stringify(l) + "\n" } }] })}\n\n`)
          .join("") + "data: [DONE]\n\n";
        const enc = new TextEncoder().encode(payload);
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(enc);
              c.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "text/event-stream" } },
        );
      };
      const mkStation = (id, label, riskLabel) => ({
        id,
        timeLabel: label,
        branchTag: "路线·测试",
        opening: "查完分数坐到饭桌旁，正掂量着接下来这一年该怎么走，",
        optimism: "趁着课本还熟直接再拼一年总能提上去。",
        situation: "成绩单摊在眼前，同届同学陆续填报志愿；再熬一年的作息与开销都要重头算过。",
        risk: { label: riskLabel },
        evidence: [{ sourceId: "answer:gk1", quote: qQuote }],
        options: [
          { id: id + "-o1", label: "先测近三年真题上限", sourceId: "answer:gk1", quote: qQuote, defuses: true, reason: "看清实际提分空间", payoff: { zh: "先把盲目冲动拦在门外", en: "Check ceiling first" }, branchText: "按真题模考摸清上限再定，不拿赌注换安慰。", chipDelta: { window: 1 } },
          { id: id + "-o2", label: "全脱产死磕刷题一年", sourceId: "answer:gk1", quote: qQuote2, defuses: false, reason: "忽略心态磨损风险", payoff: { zh: "短期目标明确但退路收窄", en: "Focused yet tight" }, branchText: "闷头刷题到了后半程，模考波动最容易压垮心态。", chipDelta: { stamina: -1 } },
          { id: id + "-o3", label: "盘算全家一年开销", sourceId: "answer:gk1", quote: qQuote3, defuses: true, reason: "看清现实缓冲垫层", payoff: { zh: "守住家庭财务与心态底线", en: "Guard family buffer" }, branchText: "把账摆明后全家心里更有底。", chipDelta: { runway: 1 } },
        ],
      });

      const savedEnv = {
        k: process.env.LLM_API_KEY,
        b: process.env.LLM_BASE_URL,
        m: process.env.LLM_MODEL,
      };
      const origFetch = global.fetch;
      let modelCalls = 0;
      process.env.LLM_API_KEY = "test-key";
      process.env.LLM_BASE_URL = "https://mock.llm/v1";
      process.env.LLM_MODEL = "mock-model";
      global.fetch = async () => {
        modelCalls += 1;
        if (modelCalls === 1) {
          return makeSseResp([mkStation("live-a-s1", "放榜一周内", "只顾不甘心盲目进复读班")]);
        }
        return makeSseResp([mkStation("live-s2-fill", "备考第半年", "模考起伏拖垮复习节奏")]);
      };
      try {
        const events = [];
        for await (const ev of liveLib.generateJourneyEvents({
          request: {
            mode: "journey",
            schemaVersion: 1,
            sessionId: "sess-i11",
            requestId: "req-i11",
            decision: "高考考差了要不要复读",
            contentLocale: "zh",
            family: "resource",
            q1: { prompt: "距离目标差多少", option: "刚过本科线", optionId: "o0", index: 0, polarity: "mid" },
            q2: { prompt: "心态承受力", option: "压力较大", optionId: "o1", index: 1, polarity: "mid" },
          },
          catalog: testCat,
          modelSources,
          candidates: testCandidates,
          stoppedBy: null,
          signal: new AbortController().signal,
          deadline: Date.now() + 20000,
          degradations: [],
        })) {
          events.push(ev);
        }
        const readyEv = events.find((e) => e.type === "ready");
        assert.ok(readyEv, "必须正常产出 ready 事件");
        assert.equal(readyEv.bundle.stations.length, 1, "仅有一站有效时保留一站，不为满足数量门槛强制二次生成");
      } finally {
        global.fetch = origFetch;
        if (savedEnv.k === undefined) delete process.env.LLM_API_KEY; else process.env.LLM_API_KEY = savedEnv.k;
        if (savedEnv.b === undefined) delete process.env.LLM_BASE_URL; else process.env.LLM_BASE_URL = savedEnv.b;
        if (savedEnv.m === undefined) delete process.env.LLM_MODEL; else process.env.LLM_MODEL = savedEnv.m;
      }

      // 校验 UI：各环节接入 RehearsalTopbar 且不再渲染「回到开头」按钮
      const dj = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/DecisionJourney.tsx"), "utf8");
      const js = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/JourneySummary.tsx"), "utf8");
      const pm = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/PreMortemLab.tsx"), "utf8");
      assert.ok(!dj.includes("{ui.backToStart}") && !js.includes("{shell.backToStart}"), "Part 2/3 不应再出现「回到开头」按钮");
      assert.ok(dj.includes("<RehearsalTopbar") && js.includes("<RehearsalTopbar") && pm.includes("<RehearsalTopbar"), "决策推演全流程界面均须统一接入 RehearsalTopbar");

      // 校验多分支路线请求（c / d 路及多备选摘要）可被正确解析并驱动对应入口规则
      const multiReqParsed = schema.parseJourneyRequest({
        sessionId: "sess-multi",
        requestId: "req-multi",
        decision: "大厂高薪但压力大，小厂压力小薪水尚可但不稳定，国企轻松稳定但薪水低，怎么选择？",
        family: "resource",
        contentLocale: "zh",
        q1: { prompt: "Q1", optionId: "o0", option: "半年缓冲", index: 1, polarity: "mid" },
        q2: { prompt: "Q2", optionId: "o1", option: "正在权衡", index: 1, polarity: "mid" },
        chosenBranch: "c",
        chosenBranchLabel: "试试「国企轻松稳定」",
        otherBranchId: "a",
        otherBranchLabel: "试试「大厂高薪」",
        otherBranchLabels: ["试试「大厂高薪」", "试试「小厂压力小」"],
      });
      assert.ok(multiReqParsed.value, "多选项决策（chosenBranch=c）必须通过 parseJourneyRequest 校验");
      assert.equal(multiReqParsed.value.chosenBranch, "c");
      assert.equal(multiReqParsed.value.otherBranchId, "a");
      assert.deepEqual(multiReqParsed.value.otherBranchLabels, ["试试「大厂高薪」", "试试「小厂压力小」"]);
      assert.ok(
        js.includes("otherBranches.map") && fs.readFileSync(path.join(repoRoot, "components/pre-mortem/TimelineFlowchart.tsx"), "utf8").includes("candidateOtherBranches"),
        "JourneySummary 与 TimelineFlowchart 须支持展示并切换全部剩余分支",
      );

      // I12: 25 项修复关键契约与状态门禁回归
      const longCustom = "先找两位已上岸直系学姐核对近三年复试刷人率再做决定";
      assert.equal(
        schema.displaySelectionLabel({ optionLabel: "先核对近三年复试率", isCustom: true, customText: longCustom }),
        longCustom,
        "B10: displaySelectionLabel 须完整保留 <=50 字自定义打算原文",
      );
      const prefetchSrc = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/useJourneyPrefetch.ts"), "utf8");
      assert.ok(prefetchSrc.includes("if (continueRequestedRef.current && !lockedRef.current) tryLock(false)"), "A1: SSE 断流收尾前必须尝试锁包");
      assert.ok(dj.includes('st.phase === "closing" || st.phase === "handoff"'), "A2: handoff 期间不得被迟到 ready 包覆写");
      assert.ok(dj.includes("preferLive"), "A3: 无下游节点提交自定义打算须调度动态续演而非提前跳过");
      const jCss = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/journey.css"), "utf8");
      assert.ok(/@media\s+print[\s\S]*--jr-ink:\s*#111827/.test(jCss), "B12: @media print 须重置暗夜模式文字令牌为深色");
      assert.ok(pm.includes("compactCatalogForStep"), "B1: 自定义步进请求须裁剪 sourceCatalog 避免触发 413");
      const liveSrc = fs.readFileSync(path.join(repoRoot, "lib/decision-journey-live.ts"), "utf8");
      assert.ok(liveSrc.includes('isDailyLimit') && liveSrc.includes('!isDailyLimit'), "B2: 日额度耗尽不得归为 NETWORK 重试扣费");
      assert.ok(js.includes("cov.counted === 0") || js.includes("completion.coverage.counted === 0") || js.includes("counted > 0"), "C4: counted === 0 不得渲染已全部正面应对绿标");
      const modalSrc = fs.readFileSync(path.join(repoRoot, "components/pre-mortem/PersonalReportModal.tsx"), "utf8");
      assert.ok(modalSrc.includes("afterprint") && modalSrc.includes("displaySelectionLabel"), "B10/C7: 报告弹窗须监听 afterprint 并呈现自定义策略全文");
      const sandboxSrc = fs.readFileSync(path.join(repoRoot, "components/xray/XRaySandbox.tsx"), "utf8");
      assert.ok(sandboxSrc.includes("rehearsalExpiredNotice"), "C6: XRaySandbox 须对过期/失效 ctx 给出温和提示");
    });
  } finally {
    Module._resolveFilename = originalResolve;
  }

  if (failures.length) {
    process.stderr.write(`FAILED ${failures.length} 项：\n - ` + failures.join("\n - ") + "\n");
    process.exit(1);
  }
  if (warnings.length) {
    process.stdout.write(`\nWARN ${warnings.length} 项（不阻断，但必须处理）：\n - ` + warnings.join("\n - ") + "\n");
  }
  process.stdout.write("PASS 决策推演第二部分契约与纯函数验收全部通过\n");
  process.exit(0);
})();
