/**
 * 决策推演第一期 · 人工内容构建/提交前校验 + 运行时兜底回归
 *
 * A 表：四套旗舰 + 两套 family + 四套专用模板，中英双语逐句校验（失败阻止上线）。
 * B 表：模型响应的运行时校验/修复、收束三级兜底、Q3 留白、回声回执档、分类与 src 白名单。
 *
 * 退出码 0 = 全部通过；非 0 = 有断言失败（输出具体失败项）。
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

const schema = require("../components/pre-mortem/checkup-schema.ts");
const content = require("../components/pre-mortem/checkup-content.ts");
const classify = require("../components/pre-mortem/checkup-classify.ts");
const scenarios = require("../components/pre-mortem/pre-mortem-scenarios.ts");

const failures = [];
function check(name, fn) {
  try {
    fn();
    process.stdout.write(`  PASS  ${name}\n`);
  } catch (error) {
    failures.push(`${name}: ${error && error.message ? error.message : String(error)}`);
    process.stdout.write(`  FAIL  ${name}\n`);
  }
}

process.stdout.write("=== A 表：人工本地内容（构建/提交前） ===\n");

const definitions = content.allLocalDefinitions();
for (const [name, def] of Object.entries(definitions)) {
  check(`人工内容逐句审定 ${name}`, () => {
    const errors = schema.validateLocalDefinition(def, name);
    assert.deepEqual(errors, [], errors.join(" | "));
  });
}

check("四套旗舰 ID 与 SCENARIO_ORDER 完全一致", () => {
  assert.deepEqual(
    Object.keys(content.FLAGSHIP_DEFINITIONS).sort(),
    [...scenarios.SCENARIO_ORDER].sort(),
  );
});

check("模板 ID 全部在白名单内，且不含主站 AI 工具 / 熬夜题", () => {
  for (const id of Object.keys(content.TEMPLATE_DEFINITIONS)) {
    assert.ok(content.isSupportedTemplateId(id), `未登记模板 ${id}`);
  }
  assert.equal(content.isSupportedTemplateId("ai_coding_2026"), false);
  assert.equal(content.isSupportedTemplateId("stay_up_late_2026"), false);
  assert.equal(content.isSupportedTemplateId("../evil"), false);
});

check("绝不存在独立回声键（echoKey / echoes 映射）", () => {
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  for (const file of ["checkup-schema.ts", "checkup-content.ts"]) {
    const source = strip(fs.readFileSync(require.resolve(`../components/pre-mortem/${file}`), "utf8"));
    assert.ok(!/\bechoKey\b/.test(source), `${file} 出现 echoKey`);
    assert.ok(!/\bechoes\s*[:=]/.test(source), `${file} 出现 echoes 映射`);
  }
});

check("核心极性与回声规则：Q1/Q2 覆盖高低极性，Q3+ 极性为 null，肯定选项静默置 null", () => {
  for (const [name, def] of Object.entries(definitions)) {
    assert.ok(def.questions.length >= 2 && def.questions.length <= 4, `${name} 题数越界`);
    let hasSilentOption = false;
    let hasEchoOption = false;
    def.questions.forEach((question, qi) => {
      assert.ok(question.options.length >= 2 && question.options.length <= 4, `${name} Q${qi + 1} 选项数越界`);
      if (qi < 2) {
        const polarities = new Set(question.options.map((o) => o.polarity));
        assert.ok(polarities.has("low"), `${name} Q${qi + 1} 缺少 low`);
        assert.ok(polarities.has("high"), `${name} Q${qi + 1} 缺少 high`);
        if (question.options.length >= 3) assert.ok(polarities.has("mid"), `${name} Q${qi + 1} 缺少 mid`);
      } else {
        for (const o of question.options) {
          assert.equal(o.polarity, null, `${name} Q${qi + 1} polarity 必须为 null`);
        }
      }
      for (const o of question.options) {
        if (o.echo === null) {
          hasSilentOption = true;
          continue;
        }
        hasEchoOption = true;
        for (const loc of ["zh", "en"]) {
          const echoText = o.echo[loc].trim();
          assert.equal(
            schema.stripEchoOptionPrefix(echoText, o.label[loc], loc),
            echoText,
            `${name}[${loc}] Q${qi + 1} 不得重复选项原文开头`,
          );
        }
      }
    });
    assert.ok(hasSilentOption, `${name} 需保留肯定答案无回声选项 (echo: null)`);
    assert.ok(hasEchoOption, `${name} 需保留迟疑选项的镜像回声`);
  }
});

process.stdout.write("\n=== B 表：运行时校验、本地修复与兜底 ===\n");

const base = schema.materializePack(content.RESOURCE_PACK, "zh", {
  source: "fallback", decision: "我打算换一条路", flagshipId: null, templateId: null, sessionId: "s1",
});

function validPayload(overrides = {}) {
  return {
    questions: base.questions.map((q) => ({
      axis: q.axis,
      prompt: q.prompt,
      options: q.options.map((o) => ({
        label: o.label,
        echo: o.echo,
        polarity: o.polarity,
      })),
    })),
    closers: { ...base.closers },
    ...overrides,
  };
}

function validThreeQPayload(overrides = {}) {
  const payload = validPayload(overrides);
  payload.questions.push({
    axis: "exit",
    prompt: "眼下还有哪些客观边界或退路条件需要一并写清？",
    options: [
      { label: "暂无退路先硬扛", echo: "缺退路的状态先记清，后面对照转弯成本。", polarity: null },
      { label: "留了可切换方案", echo: "备选退路记下了，后面会对照切换窗口。", polarity: null },
      { label: "随时可回原轨道", echo: null, polarity: null },
    ],
  });
  return payload;
}

check("合格响应：零替换，Q3 极性强制为 null 并保留合法回声或静默", () => {
  const result = schema.repairModelContent(validThreeQPayload(), base);
  assert.equal(result.replaced, false);
  assert.equal(result.questions[2].options.every((o) => o.polarity === null), true);
  assert.equal(result.questions[0].options[0].echo, base.questions[0].options[0].echo);
});

check("支持 4 问及 4 选项模型包完整透传，不触发本地强退", () => {
  const payload = validThreeQPayload();
  payload.questions[0].options.push({
    label: "另有副业兜底",
    echo: null,
    polarity: "high",
  });
  payload.questions.push({
    axis: "exit",
    prompt: "如果最后落空，有没有已经备好的转弯？",
    options: [
      { label: "硬扛到底", echo: "扛到头的时候，代价算清了吗？", polarity: null },
      { label: "早就留了备用去处", echo: null, polarity: null },
    ],
  });
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, false);
  assert.equal(result.questions.length, 4);
  assert.equal(result.questions[0].options.length, 4);
  assert.equal(result.questions[0].options[3].echo, null);
  assert.equal(result.questions[3].options[0].polarity, null);
  assert.equal(result.questions[3].options[0].echo, "扛到头的时候，代价算清了吗？");
  assert.equal(result.questions[3].options[1].echo, null);
});

check("结构损坏（questions 不足 2 条）：整套换本地题 + 本地收束表", () => {
  const result = schema.repairModelContent({ questions: [], closers: {} }, base);
  assert.equal(result.replaced, true);
  assert.deepEqual(result.questions, base.questions);
  assert.deepEqual(result.closers, base.closers);
});

check("部分文案失效（Q1 某选项超长）：整题连同回应换本地题，原模型收束表作废", () => {
  const payload = validPayload();
  payload.questions[0].options[0].label = "这是一个远远超过二十个字长度上限的超长选项文字用来触发校验失败";
  payload.closers["low-low"] = "模型写的收束句，引用了被换掉的题目";
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, true);
  assert.deepEqual(result.questions[0], base.questions[0]);
  assert.equal(result.closers["low-low"], base.closers["low-low"], "不得继续引用被换掉的题目");
});

check("Q2 极性非法：整题替换，收束表同步换本地", () => {
  const payload = validPayload();
  payload.questions[1].options[0].polarity = "unknown";
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, true);
  assert.deepEqual(result.questions[1], base.questions[1]);
  assert.deepEqual(result.closers, base.closers);
});

check("回声过长或为 null：静默置 null，不丢题也不强凑已记下", () => {
  const payload = validPayload();
  payload.questions[0].options[1].echo = "这句回声明显超过三十二个字的长度上限应当被静默清零而不该影响整道题目本身";
  payload.questions[1].options[2].echo = null;
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, false);
  assert.equal(result.questions[0].options[1].echo, null);
  assert.equal(schema.echoFor(result.questions[0].options[1], "zh"), null);
  assert.equal(result.questions[0].options[1].polarity, "mid");
});

check("模型回声若带选项原文前缀：自动剥离后保留追问；仅剩原文则静默 null", () => {
  const payload = validPayload();
  payload.questions[0].options[1].echo = `${base.questions[0].options[1].label}。那突发账单怎么扛？`;
  payload.questions[0].options[0].echo = `${base.questions[0].options[0].label}。`;
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, false);
  assert.equal(result.questions[0].options[1].echo, "那突发账单怎么扛？");
  assert.equal(schema.echoFor(result.questions[0].options[1], "zh"), "那突发账单怎么扛？");
  assert.equal(result.questions[0].options[0].echo, null);
  assert.equal(schema.echoFor(result.questions[0].options[0], "zh"), null);
});

check("Q3+ 若模型带回极性一律强制置 null；合法追问可保留、违规回声静默", () => {
  const payload = validThreeQPayload();
  payload.questions[2].options[0].echo = "真到那一刻还能怎么转弯？";
  payload.questions[2].options[0].polarity = "low";
  payload.questions[2].options[1].echo = "别担心！";
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.questions[2].options.every((o) => o.polarity === null), true);
  assert.equal(result.questions[2].options[0].echo, "真到那一刻还能怎么转弯？");
  assert.equal(result.questions[2].options[1].echo, null);
});

check("收束表缺键 / 超长：补本地收束，不触发第二次模型请求", () => {
  const payload = validPayload();
  delete payload.closers["mid-mid"];
  payload.closers["high-high"] = "超长".repeat(40);
  const result = schema.repairModelContent(payload, base);
  assert.equal(result.replaced, false);
  assert.equal(result.closers["mid-mid"], base.closers["mid-mid"]);
  assert.equal(result.closers["high-high"], base.closers["high-high"]);
  assert.equal(Object.keys(result.closers).length, 9);
});

check("收束三级兜底：①查表 ②通用收束 ③静默跳过（含结论式断语拦截）", () => {
  const pack = { ...base };
  assert.equal(schema.closerFor(pack, "low", "low").level, 1);
  const broken = { ...pack, closers: { ...pack.closers, "low-low": "含数字 123 的非法收束" } };
  assert.equal(schema.closerFor(broken, "low", "low").level, 2);
  const conclusive = { ...pack, closers: { ...pack.closers, "low-low": "延后的压力只会换一种形式回来。" } };
  assert.equal(schema.closerFor(conclusive, "low", "low").level, 2);
  const silent = { ...broken, allowGenericCloser: false };
  assert.equal(schema.closerFor(silent, "low", "low").level, 3);
  assert.equal(schema.closerFor(silent, "low", "low").text, null);
});

check("肯定/无回声选项静默置 null；非空回声自动去掉重复选项前缀", () => {
  assert.equal(schema.echoFor({ label: "肯定能支撑，资金余量留够了", echo: null, polarity: "high", id: "x" }, "zh"), null);
  assert.equal(schema.echoFor({ label: "Yes, generous cash buffer", echo: null, polarity: "high", id: "x" }, "en"), null);
  assert.equal(schema.echoFor({ label: "About a year", echo: "About a year. And after that?", polarity: "mid", id: "x" }, "en"), "And after that?");
});

process.stdout.write("\n=== 分类契约与 src 白名单 ===\n");

const c = classify.classifyDecisionForCheckup;

check("四套旗舰命中，且不改写用户输入", () => {
  const input = "我想裸辞，还是边上班边找？";
  const r = c(input);
  assert.equal(r.hit, "flagship");
  assert.equal(r.flagshipId, "resign_2026");
  assert.equal(input, "我想裸辞，还是边上班边找？");
  assert.equal(c("毕业后考研还是直接工作").flagshipId, "kaoyan_2026");
  assert.equal(c("掏空六个钱包买房还是继续租").flagshipId, "house_buy_2026");
  assert.equal(c("普通家庭该留一线还是回老家").flagshipId, "city_tier_2026");
});

check("专用模板命中，ID 必须在本模块白名单内（含隔字考公与脱产不抢剧本）", () => {
  const r = c("我在准备考公，要不要全职备考");
  assert.equal(r.hit, "template");
  assert.ok(content.isSupportedTemplateId(r.templateId));
  assert.equal(c("想转行去做别的").templateId, "career_change");
  assert.equal(c("要不要脱产考一次公，还是边上班边备考？").templateId, "civil_service_exam");
  assert.equal(c("脱产进体制值不值得？").templateId, "civil_service_exam");
  assert.equal(c("要不要脱产转行学设计？").templateId, "career_change");
  assert.equal(c("毕业后想脱产考研还是直接工作？").flagshipId, "kaoyan_2026");
  assert.equal(content.CHECKUP_COPY.zh.continueDown, "继续往下走");
  assert.equal(content.FLAGSHIP_KAOYAN.branchChoices[0].label.zh, "试试「考研」这条路");
  assert.equal(content.FLAGSHIP_KAOYAN.branchChoices[1].label.zh, "试试「直接工作」这条路");
  for (const [id, def] of Object.entries(content.FLAGSHIP_DEFINITIONS)) {
    assert.ok(
      def.branchChoices && def.branchChoices.length === 2 && def.branchChoices.every((b) => b.label.zh && b.label.en),
      `${id} 缺少双语 A/B 双路按钮`,
    );
    assert.ok(!def.questions[1].prompt.zh.includes("如果真考上了"), `${id} 第二问不得预设已选定某一边`);
  }
  const cmpPair = schema.deriveDecisionBranchChoices("纠结去创业公司还是留在大厂", "zh");
  assert.equal(cmpPair[0].id, "a");
  assert.equal(cmpPair[1].id, "b");
  assert.ok(cmpPair[0].label.includes("创业公司") && cmpPair[1].label.includes("留在大厂"), `未抽取出双边对比按钮: ${JSON.stringify(cmpPair)}`);
});

check("主站 AI 工具 / 熬夜题不得强转成本模块剧本", () => {
  for (const text of ["小团队该选哪套 AI 编程工具", "长期熬夜有什么补救方法", "大模型工具怎么选"]) {
    const r = c(text);
    assert.equal(r.hit, "family", text);
    assert.equal(r.flagshipId, null, text);
    assert.equal(r.templateId, null, text);
    assert.equal(r.family, "general", text);
  }
});

check("主站路由命中只影响 family，不产生不存在的剧本 ID", () => {
  const r = c("/xray/ai_coding_2026");
  assert.equal(r.hit, "family");
  assert.equal(r.flagshipId, null);
  assert.ok(r.family === "general" || r.family === "resource");
});

check("仅识别 family：不命中旗舰也不命中模板", () => {
  const r = c("要不要换个颜色的杯子");
  assert.equal(r.hit, "family");
  assert.equal(r.flagshipId, null);
  assert.equal(r.templateId, null);
});

check("沙盘返回链接 src 白名单校验", () => {
  assert.equal(classify.safeSandboxHref("kaoyan_2026"), "/xray/kaoyan_2026");
  assert.equal(classify.safeSandboxHref("city_tier_2026"), "/xray/city_tier_2026");
  assert.equal(classify.safeSandboxHref("resign_2026"), null, "该剧本题没有沙盘");
  assert.equal(classify.safeSandboxHref("ai_coding_2026"), null, "主站题不在本模块");
  assert.equal(classify.safeSandboxHref("../etc/passwd"), null, "路径穿越");
  assert.equal(classify.safeSandboxHref(null), null);
});

check("看看别人怎么说：知乎问题链接与搜索兜底校验", () => {
  assert.equal(
    classify.safeZhihuQuestionHref({ flagshipId: "kaoyan_2026", decision: "考研" }),
    "https://www.zhihu.com/question/2098518930415473125"
  );
  assert.equal(
    classify.safeZhihuQuestionHref({ flagshipId: "city_tier_2026", decision: "留一线" }),
    "https://www.zhihu.com/question/2011895059709179407"
  );
  assert.equal(
    classify.safeZhihuQuestionHref({ flagshipId: "resign_2026", decision: "裸辞" }),
    "https://www.zhihu.com/question/2077552745217791135"
  );
  assert.equal(
    classify.safeZhihuQuestionHref({ flagshipId: "house_buy_2026", decision: "买房" }),
    "https://www.zhihu.com/question/1977726435545346620"
  );
  assert.equal(
    classify.safeZhihuQuestionHref({
      flagshipId: null,
      decision: "要不要换工作",
      sourceUrls: ["https://evil.example.com/question/123", "https://www.zhihu.com/question/987654321/answer/111"],
    }),
    "https://www.zhihu.com/question/987654321"
  );
  assert.equal(
    classify.safeZhihuQuestionHref({
      flagshipId: null,
      decision: "  要不要转行做产品经理  ",
      sourceUrls: ["javascript:alert(1)", "https://example.com/"],
    }),
    "https://www.zhihu.com/search?type=content&q=" + encodeURIComponent("要不要转行做产品经理")
  );
  const longQuery = "a".repeat(200);
  const fallbackHref = classify.safeZhihuQuestionHref({ flagshipId: null, decision: longQuery });
  assert.equal(fallbackHref, "https://www.zhihu.com/search?type=content&q=" + "a".repeat(120));
  assert.equal(
    classify.safeZhihuQuestionHref({ flagshipId: null, decision: "" }),
    "https://www.zhihu.com/search?type=content&q="
  );
});

process.stdout.write("\n");
process.stdout.write("\n=== C 表：P2 回调接缝（payload 契约） ===\n");

const goodAnswers = [0, 0];
const goodCloser = { text: "边界就在那里。", level: 1 };

check("C1 基线两题齐全时 payload 可构建，字段透传", () => {
  const p = schema.buildContinuePayload(base, goodAnswers, goodCloser);
  assert.ok(p, "payload 不应为 null");
  assert.equal(p.decision, base.decision);
  assert.equal(p.family, base.family);
  assert.equal(p.source, base.source);
  assert.equal(p.sessionId, base.sessionId);
  assert.equal(p.locale, base.locale);
  assert.equal(p.repaired, base.repaired);
  assert.deepEqual(p.answers, [0, 0]);
  assert.equal(p.closer.text, "边界就在那里。");
  assert.equal(p.closer.level, 1);
});

check("C2 任一题未作答（null）→ 返回 null，不留半份", () => {
  assert.equal(schema.buildContinuePayload(base, [0, null], goodCloser), null);
  assert.equal(schema.buildContinuePayload(base, [null, null], goodCloser), null);
});

check("C3 索引越界 / 非整数 / 负数 → 返回 null", () => {
  assert.equal(schema.buildContinuePayload(base, [99, 0], goodCloser), null);
  assert.equal(schema.buildContinuePayload(base, [1.5, 0], goodCloser), null);
  assert.equal(schema.buildContinuePayload(base, [-1, 0], goodCloser), null);
});

check("C4 不修改 pack、不修改传入的 answers", () => {
  const answers = [2, 1];
  const before = JSON.stringify(answers);
  const packBefore = JSON.stringify(base.questions);
  const p = schema.buildContinuePayload(base, answers, goodCloser);
  assert.ok(p);
  assert.equal(JSON.stringify(answers), before, "answers 被改写");
  assert.equal(JSON.stringify(base.questions), packBefore, "pack 被改写");
});

check("C5 返回的是新建实例，不与 pack / state 共享引用", () => {
  const answers = [0, 1];
  const p = schema.buildContinuePayload(base, answers, goodCloser);
  assert.ok(p);
  assert.notEqual(p.answers, answers);
  assert.notEqual(p.selections[0], base.questions[0].options[0]);
  assert.notEqual(p.closer, goodCloser);
});

check("C6 selections 与所选选项对齐，且三问模型包 Q3 极性为 null", () => {
  const p = schema.buildContinuePayload(base, [1, 1], goodCloser);
  assert.ok(p);
  for (let i = 0; i < 2; i++) {
    assert.equal(p.selections[i].prompt, base.questions[i].prompt);
    assert.equal(p.selections[i].option, base.questions[i].options[1].label);
    assert.equal(p.selections[i].polarity, base.questions[i].options[1].polarity);
  }
  const repaired3Q = schema.repairModelContent(validThreeQPayload(), base);
  const pack3Q = { ...base, questions: repaired3Q.questions };
  const p3 = schema.buildContinuePayload(pack3Q, [1, 1, 1], goodCloser);
  assert.ok(p3);
  assert.equal(p3.selections[2].polarity, null, "Q3 必须是留白");
});

check("C7 第三级兜底：text 强制为 null（不把壳标题当内容）", () => {
  const p = schema.buildContinuePayload(base, goodAnswers, { text: "聊完了。", level: 3 });
  assert.ok(p);
  assert.equal(p.closer.text, null);
  assert.equal(p.closer.level, 3);
});

check("C8 内容语言与 UI 语言无关：locale 取自 pack", () => {
  const p = schema.buildContinuePayload(base, goodAnswers, goodCloser);
  assert.ok(p);
  assert.equal(p.locale, "zh");
});

process.stdout.write("\n=== D 表：引用层严格回归（第二部分 P3，§4.6） ===\n");

const evidence = require("../components/pre-mortem/pre-mortem-evidence.ts");
const testNode = {
  id: "n1",
  url: "https://www.zhihu.com/question/1/answer/1",
  summary: "这是一段真实回答摘要，里面没有评论里的那句话。",
  authorName: "作者甲",
  voteupCount: 42,
  selectedComments: [{ snippet: "评论一原文" }, { snippet: "评论二原文" }],
};

check("D1 指定评论片段失败 = null，绝不换另一条评论顶上", () => {
  assert.equal(evidence.pickComment(testNode, 0, "查无此句"), null);
  assert.equal(evidence.pickComment(testNode, 1, "评论一原文"), null, "不得回退到别的下标");
  assert.equal(evidence.pickComment(testNode, 99, null), null);
  assert.equal(evidence.pickComment(testNode, -1, null), null);
  assert.equal(evidence.pickComment(testNode, 0.5, null), null);
  assert.equal(evidence.pickComment(testNode, undefined, "查无此句"), null);
  assert.deepEqual(evidence.pickComment(testNode, 0, "评论一"), { index: 0, snippet: "评论一原文" });
  assert.deepEqual(evidence.pickComment(testNode, undefined, "评论二原文"), { index: 1, snippet: "评论二原文" });
});

check("D2 评论证言不继承父回答的作者与赞数", () => {
  const resolved = evidence.resolveCostEvidence(
    { kind: "comment", sourceNodeId: "n1", commentIndex: 0, quote: "评论一原文" },
    [testNode], [], false,
  );
  assert.equal(resolved.kind, "comment");
  assert.equal(resolved.authorName, null);
  assert.equal(resolved.voteupCount, null);
  assert.equal(resolved.url, testNode.url, "来源链接必须保留");
  assert.equal(resolved.quote, "评论一原文");
});

check("D3 指定引用失败时整条隐藏（kind=none），不伪造替身", () => {
  const hidden = evidence.resolveCostEvidence(
    { kind: "comment", sourceNodeId: "n1", commentIndex: 1, quote: "评论一原文" },
    [testNode], [], false,
  );
  assert.equal(hidden.kind, "none");
  assert.equal(hidden.quote, null);
  assert.equal(hidden.authorName, null);
  assert.equal(hidden.url, null);
  const brokenNode = evidence.resolveCostEvidence(
    { kind: "comment", sourceNodeId: "missing", commentIndex: 0, quote: "评论一原文" },
    [testNode], [], false,
  );
  assert.equal(brokenNode.kind, "none");
});

check("D4 两类来源分别校验、分别标注；0 赞按真实赞数显示", () => {
  assert.equal(evidence.sourceCitationLabel({ kind: "comment-summary", authorName: "不该有", voteupCount: 9 }, false), "精选评论摘要");
  assert.equal(evidence.sourceCitationLabel({ kind: "answer-summary", authorName: "作者甲", voteupCount: 42 }, false), "知乎回答摘要 · 作者甲 · 42 赞");
  assert.equal(evidence.sourceCitationLabel({ kind: "answer-summary", authorName: null, voteupCount: null }, false), "知乎回答摘要");
  assert.ok(evidence.sourceCitationLabel({ kind: "answer-summary", authorName: null, voteupCount: 0 }, false).includes("0 赞"));
  assert.equal(evidence.sourceCitationLabel({ kind: "comment-summary", authorName: null, voteupCount: null }, true), "Selected comment summary");
});

check("D5 共享 resolveSourceRef：评论固定无作者赞数，回答按同一回答回填", () => {
  const cat = {
    "answer:1": {
      sourceId: "answer:1", url: testNode.url, authorName: "作者甲", voteupCount: 42,
      summary: testNode.summary, comments: ["评论一原文", "评论二原文"],
    },
  };
  const c = evidence.resolveSourceRef({ kind: "comment-summary", sourceId: "answer:1", commentIndex: 0, quote: "评论一原文" }, cat);
  assert.equal(c.authorName, null);
  assert.equal(c.voteupCount, null);
  assert.equal(evidence.resolveSourceRef({ kind: "comment-summary", sourceId: "answer:1", commentIndex: 1, quote: "评论一原文" }, cat), null);
  const a = evidence.resolveSourceRef({ kind: "answer-summary", sourceId: "answer:1", quote: "真实回答摘要" }, cat);
  assert.equal(a.authorName, "作者甲");
  assert.equal(a.voteupCount, 42);
});

check("返回前题保留原选项及已有答案草稿（含 4 题包），不改写原记录", () => {
  const original = [2, 1, 0];
  assert.deepEqual(schema.rewindCheckupAnswers(original, 2), [2, 1, 0]);
  assert.deepEqual(schema.rewindCheckupAnswers(original, 1), [2, 1, 0]);
  assert.deepEqual(schema.rewindCheckupAnswers(original, 0), [2, 1, 0]);
  const restored = schema.rewindCheckupAnswers(original, 1);
  assert.notEqual(restored, original);
  restored[1] = 2;
  assert.deepEqual(schema.rewindCheckupAnswers([1, null, null], 0), [1, null, null], "不能补造未选答案");
  assert.deepEqual(original, [2, 1, 0]);
  assert.deepEqual(schema.rewindCheckupAnswers([3, 1, 0, 2], 3, 4), [3, 1, 0, 2]);
  for (const invalid of [-1, 3, 1.5, NaN]) assert.throws(() => schema.rewindCheckupAnswers(original, invalid, 3), RangeError);
  assert.throws(() => schema.rewindCheckupAnswers([3, 1, 0, 2], 4, 4), RangeError);
});

check("精简两问旗舰题包（如考研）能正确生成 2 项 payload、A/B 双路抉择与 4 选项下标快照", () => {
  const kaoyanPack = schema.materializePack(content.FLAGSHIP_KAOYAN, "zh", {
    source: "flagship", decision: "毕业后，考研还是直接工作？", flagshipId: "kaoyan_2026", templateId: null, sessionId: "s4",
  });
  assert.equal(kaoyanPack.questions.length, 2);
  assert.equal(kaoyanPack.questions[0].options.length, 4);
  assert.equal(kaoyanPack.branchChoices?.length, 2);
  const branchB = kaoyanPack.branchChoices[1];
  const p = schema.buildContinuePayload(kaoyanPack, [3, 1], goodCloser, branchB);
  assert.ok(p);
  assert.deepEqual(p.answers, [3, 1]);
  assert.equal(p.selections.length, 2);
  assert.equal(p.selections[0].option, kaoyanPack.questions[0].options[3].label);
  assert.equal(p.selections[0].polarity, "high");
  assert.equal(p.chosenBranch, "b");
  assert.equal(p.chosenBranchLabel, "试试「直接工作」这条路");
  assert.equal(p.branchChoices?.length, 2);
  assert.equal(schema.buildContinuePayload(kaoyanPack, [0], goodCloser), null, "缺少第 2 题应返回 null");
});

const journeySchema = require("../components/pre-mortem/journey-schema.ts");
check("journey-schema 接受最多 4–5 选项下标（index 0–4）并拒绝越界值", () => {
  const errsOk = [];
  const snapOk = journeySchema.parseAnswerSnapshot(
    { prompt: "Q1", optionId: "k-q1-high-b", option: "先拿保底工作", index: 3, polarity: "high" },
    "$.q1",
    errsOk,
  );
  assert.ok(snapOk);
  assert.deepEqual(errsOk, []);

  const errsBad = [];
  journeySchema.parseAnswerSnapshot(
    { prompt: "Q1", optionId: "k-q1-x", option: "越界", index: 5, polarity: "high" },
    "$.q1",
    errsBad,
  );
  assert.ok(errsBad.some((e) => e.code === "INVALID_INDEX"));
});

check("四大模板均有独立专属 closers 与 voices，且 repairModelContent 支持透传定制 voices", () => {
  for (const tid of content.SUPPORTED_TEMPLATE_IDS) {
    const def = content.TEMPLATE_DEFINITIONS[tid];
    assert.ok(def.voices && def.voices.thought.zh.length > 0, `${tid} 缺少专属两声音 voices`);
    assert.notEqual(
      def.closers["mid-mid"].zh,
      content.RESOURCE_PACK.closers["mid-mid"].zh,
      `${tid} 不得偷用通用 RESOURCE_PACK 收束句`,
    );
    assert.notEqual(
      def.closers["mid-mid"].zh,
      content.GENERAL_PACK.closers["mid-mid"].zh,
      `${tid} 不得偷用通用 GENERAL_PACK 收束句`,
    );
  }

  const withVoices = validPayload({
    voices: { thought: "这行看着光鲜，真降薪切进去熬得过半年吗？" },
  });
  const okRes = schema.repairModelContent(withVoices, base);
  assert.equal(okRes.voices?.thought, "这行看着光鲜，真降薪切进去熬得过半年吗？");

  const badVoices = validPayload({
    voices: { thought: "别担心！建议你立刻转行！" },
  });
  const badRes = schema.repairModelContent(badVoices, base);
  assert.equal(badRes.replaced, false, "合法题目不得被违规两声音拖垮");
  assert.equal(badRes.voices, null, "违规两声音须被静默拦截");

  const ynBranches = schema.deriveDecisionBranchChoices("30岁值不值得从外企转行学AI", "zh");
  assert.ok(ynBranches[0].label.includes("从外企转行学AI") && ynBranches[1].label.includes("先观望"));
});

check("细分场景域与逐题动态特化兜底：双语红线全过且不同问题绝不重样", () => {
  const tailor = require("../components/pre-mortem/checkup-tailor.ts");
  for (const [name, def] of Object.entries(tailor.allSpecializedDomainDefinitions())) {
    const errs = schema.validateLocalDefinition(def, name);
    assert.deepEqual(errs, [], `${name} 校验失败: ${errs.join(" | ")}`);
  }

  const samples = [
    { decision: "大一要不要进实验室？", family: "general", expectSubstr: "实验室" },
    { decision: "要不要养一只蓝猫？", family: "resource", expectSubstr: "小家伙" },
    { decision: "要不要报名下个月全马？", family: "general", expectSubstr: "全马" },
    { decision: "要不要休学去大理旅居半年？", family: "resource", expectSubstr: "大理" },
  ];
  const promptSignatures = new Set();
  for (const s of samples) {
    const raw = schema.materializePack(content.FAMILY_PACKS[s.family], "zh", {
      source: "fallback",
      decision: s.decision,
      flagshipId: null,
      templateId: null,
      sessionId: `tailor-${s.expectSubstr}`,
    });
    const tailored = tailor.buildTailoredFallbackPack(raw, s.decision, content.FAMILY_PACKS[s.family]);
    assert.ok(tailored.questions.length >= 2 && tailored.questions.length <= 3);
    const sig = tailored.questions.map((item) => item.prompt).join("||");
    assert.ok(!promptSignatures.has(sig), `不同问题不得生成相同题面: ${s.decision}`);
    promptSignatures.add(sig);
    assert.ok(
      tailored.questions.some((item) => item.prompt.includes(s.expectSubstr)),
      `${s.decision} 应包含专属场景锚点「${s.expectSubstr}」，实际: ${sig}`,
    );
    assert.ok(tailored.voices && tailored.voices.thought.length > 0, `${s.decision} 须带专属两声音`);
    assert.notEqual(tailored.questions[0].prompt, content.GENERAL_PACK.questions[0].prompt);
  }
});

check("留学题在双语离线与局部修复时仍问费用、项目和申请，不套空闲时间模板", () => {
  const tailor = require("../components/pre-mortem/checkup-tailor.ts");
  const decision = "大学生要不要留学？";
  const classification = classify.classifyDecisionForCheckup(decision);
  assert.equal(classification.family, "resource");
  assert.equal(classification.hit, "family", "不得借用考研旗舰的固定题目");
  for (const text of ["大学生要不要出国读研", "本科毕业是国内考研还是留学", "Should I study abroad?"]) {
    const result = classify.classifyDecisionForCheckup(text);
    assert.equal(result.hit, "family");
    assert.equal(result.flagshipId, null);
    assert.equal(result.family, "resource");
  }
  assert.equal(classify.classifyDecisionForCheckup("留学回来后要不要买房").flagshipId, "house_buy_2026", "背景中的留学不能抢走真正要做的决定");
  for (const locale of ["zh", "en"]) {
    const text = locale === "zh" ? decision : "Should I study abroad?";
    const raw = schema.materializePack(content.FAMILY_PACKS.resource, locale, {
      source: "fallback", decision: text, flagshipId: null, templateId: null, sessionId: `abroad-${locale}`,
    });
    const pack = tailor.buildTailoredFallbackPack(raw, text, content.FAMILY_PACKS.resource);
    assert.equal(pack.decision, text, "用户题目必须完整保留");
    assert.match(pack.questions[0].prompt, locale === "zh" ? /留学.*费用/ : /studying abroad.*tuition/);
    assert.match(pack.questions[1].prompt, locale === "zh" ? /目标项目.*申请/ : /target programs.*entry requirements/);
    assert.ok(!pack.questions.some(q => /每周能匀出|大学生要不要留」/.test(q.prompt)));
    assert.deepEqual(schema.repairModelContent({}, pack).questions, pack.questions, "坏模型输出的修复必须复用同题问题");
    for (const q of pack.questions) {
      assert.equal(schema.checkPrompt(q.prompt, locale), null);
      for (const o of q.options) assert.equal(schema.checkLabel(o.label, locale), null);
    }
    if (locale === "zh") {
      assert.ok(pack.branchChoices.every(b => b.label.includes("留学")));
      assert.ok(!JSON.stringify(pack).includes("大学生要不要留」"));
    } else {
      assert.ok(pack.branchChoices.every(b => /studying abroad/.test(b.label)));
    }
  }
  const multiDecision = "考公、考研还是留学？";
  const multiBase = schema.materializePack(content.RESOURCE_PACK, "zh", {
    source: "fallback", decision: multiDecision, flagshipId: null, templateId: null, sessionId: "abroad-multi",
  });
  const multi = tailor.buildTailoredFallbackPack(multiBase, multiDecision, content.RESOURCE_PACK);
  assert.equal(multi.branchChoices.length, 3, "留学专属题不能抹掉原题列出的其他路线");
  const labDecision = "为了以后留学，现在要不要进实验室？";
  const lab = tailor.buildTailoredFallbackPack({ ...multiBase, decision: labDecision }, labDecision, content.RESOURCE_PACK);
  assert.ok(lab.questions.some(q => /实验室/.test(q.prompt)), "留学背景不应覆盖用户正在考虑的进组问题");
});

check("动态题目保留完整动作与比较两端，路线不再把疑问句当作行动", () => {
  const tailor = require("../components/pre-mortem/checkup-tailor.ts");
  for (const decision of ["大学生要不要参加业余合唱团", "大学生要不要参加学校组织的跨院系机器人设计比赛", "先学陶艺还是先学木工？"]) {
    const raw = schema.materializePack(content.GENERAL_PACK, "zh", {
      source: "fallback", decision, flagshipId: null, templateId: null, sessionId: "topic-tail",
    });
    const pack = tailor.buildTailoredFallbackPack(raw, decision, content.GENERAL_PACK);
    const prompts = pack.questions.map(q => q.prompt).join(" ");
    assert.match(prompts, /合唱团|设计比赛|陶艺.*木工/);
    assert.ok(!pack.branchChoices.some(b => b.label.includes("要不要")));
    for (const q of pack.questions) assert.equal(schema.checkPrompt(q.prompt, "zh"), null);
  }
});

check("共享路由：反例不进旗舰，场景表达变体与背景分离，多领域保持歧义", () => {
  const { resolveCheckupTopic, checkupEntryMode } = require("../components/pre-mortem/checkup-topics.ts");
  const { buildLiveCheckupFallback } = require("../components/pre-mortem/checkup-tailor.ts");
  const samples = [
    ["上车后要不要给老人让座", null], ["要不要读二战历史的书", null],
    ["我在备考研究生，要不要养猫", "pet_care"],
    ["为了留学，现在要不要进实验室", "campus_lab"],
    ["要不要报名雅思培训班", "training_course"],
    ["要不要买一辆新能源车", "big_purchase"],
    ["高考考差了要不要复读", "exam_retry"], ["两所大学如何择校", "school_choice"],
    ["要不要读博", "doctoral_study"], ["毕业第一份工作怎么选", "first_job"],
    ["要不要搬出去独居", "living_arrangement"], ["要不要生孩子", "parenthood"],
    ["要不要照顾老人", "family_care"], ["Should I change careers?", "career_change"],
  ];
  for (const [decision, domain] of samples) {
    assert.equal(resolveCheckupTopic(decision).domainId, domain, decision);
    assert.equal(checkupEntryMode(null), "live", "自由输入的长短与关键词不应改变入口");
    const pack = buildLiveCheckupFallback(decision, "zh", "shared");
    assert.equal(pack.decision, decision);
    assert.equal(pack.source, "fallback");
    assert.equal(pack.flagshipId, null);
    assert.equal(pack.templateId, null);
  }
  for (const id of scenarios.SCENARIO_ORDER) assert.equal(checkupEntryMode(id), "example");
  assert.equal(checkupEntryMode("unregistered"), "live");
  const comparison = "考公、考研还是找工作？";
  assert.equal(resolveCheckupTopic(comparison).status, "ambiguous");
  assert.equal(resolveCheckupTopic("在考公考研之间纠结").status, "ambiguous", "未写比较连词时，同等强度的不同主题也不能强选第一个");
  assert.equal(c(comparison).templateId, null);
  assert.equal(buildLiveCheckupFallback(comparison, "zh", "multi").branchChoices.length, 3);
  for (const loc of ["zh", "en"]) {
    for (const decision of ["一个尚未覆盖的新选择", "大学生要不要参加学校组织的跨院系机器人设计比赛？"]) {
      const pack = buildLiveCheckupFallback(decision, loc, "unknown");
      assert.deepEqual(pack.questions.map(q => q.axis), ["information", "conditions"]);
      assert.ok(!pack.questions.some(q => /每周|资金与时间|weekly hours|spare funds/.test(q.prompt)));
      for (const q of pack.questions) assert.equal(schema.checkPrompt(q.prompt, loc), null);
      for (const closer of Object.values(pack.closers)) assert.equal(schema.checkCloser(closer, loc), null);
    }
  }
});

check("输入框遗留上一问后点选预置卡片：话题必须锁定卡片原标题，绝不与正文错配", () => {
  const fromStaleInput = classify.resolveSubmitTarget({
    rawDecision: "要不要结婚",
    pickedId: "kaoyan_2026",
    pickedTitle: "毕业后，考研还是直接工作？",
  });
  assert.equal(fromStaleInput.decision, "毕业后，考研还是直接工作？");
  assert.equal(fromStaleInput.usedPickedTitle, true);

  const fromEmptyInput = classify.resolveSubmitTarget({
    rawDecision: "",
    pickedId: "kaoyan_2026",
    pickedTitle: "毕业后，考研还是直接工作？",
  });
  assert.equal(fromEmptyInput.decision, "毕业后，考研还是直接工作？");
  assert.equal(fromEmptyInput.usedPickedTitle, true);

  const freeSubmit = classify.resolveSubmitTarget({
    rawDecision: "  要不要结婚  ",
    pickedId: null,
    pickedTitle: null,
  });
  assert.equal(freeSubmit.decision, "要不要结婚");
  assert.equal(freeSubmit.usedPickedTitle, false);
});

check("多选项决策：3–4 条枚举路线拆出对应数量入口，不得强行并成两条", () => {
  const offer3 = schema.deriveDecisionBranchChoices(
    "大厂高薪但压力大，小厂压力小薪水尚可但不稳定，国企轻松稳定但薪水低，怎么选择？",
    "zh",
  );
  assert.equal(offer3.length, 3, `应拆出 3 条独立路线，实际: ${JSON.stringify(offer3)}`);
  assert.deepEqual(offer3.map((b) => b.id), ["a", "b", "c"]);
  assert.ok(offer3[0].label.includes("大厂") && offer3[1].label.includes("小厂") && offer3[2].label.includes("国企"));
  for (const b of offer3) assert.equal(schema.checkLabel(b.label, "zh"), null, `分支标签超限: ${b.label}`);

  const exam3 = schema.deriveDecisionBranchChoices("考公、考研还是出国留学，怎么选？", "zh");
  assert.equal(exam3.length, 3, `三选一应保留 3 路: ${JSON.stringify(exam3)}`);
  assert.deepEqual(exam3.map((b) => b.id), ["a", "b", "c"]);

  const city4 = schema.deriveDecisionBranchChoices("留北京、去上海、回杭州还是回老家？", "zh");
  assert.equal(city4.length, 4, `四选一应保留 4 路: ${JSON.stringify(city4)}`);
  assert.deepEqual(city4.map((b) => b.id), ["a", "b", "c", "d"]);

  const en3 = schema.deriveDecisionBranchChoices(
    "Big Tech high pay, small startup, or state enterprise — which should I pick?",
    "en",
  );
  assert.equal(en3.length, 3, `英文三选一应保留 3 路: ${JSON.stringify(en3)}`);
  assert.deepEqual(en3.map((b) => b.id), ["a", "b", "c"]);

  const nonEnum = schema.deriveDecisionBranchChoices("手里有二十万存款，想辞职去考研，值不值得？", "zh");
  assert.equal(nonEnum.length, 2, "带背景条件的是否题不得误拆成 3 路");

  const tailor = require("../components/pre-mortem/checkup-tailor.ts");
  const raw3 = schema.materializePack(content.FAMILY_PACKS.resource, "zh", {
    source: "fallback",
    decision: "大厂高薪但压力大，小厂压力小薪水尚可但不稳定，国企轻松稳定但薪水低，怎么选择？",
    flagshipId: null,
    templateId: null,
    sessionId: "multi-branch-tailor",
  });
  const tailored3 = tailor.buildTailoredFallbackPack(
    raw3,
    "大厂高薪但压力大，小厂压力小薪水尚可但不稳定，国企轻松稳定但薪水低，怎么选择？",
    content.FAMILY_PACKS.resource,
  );
  assert.equal(tailored3.branchChoices?.length, 3, "动态特化兜底必须保留 3 条多分支入口");

  const model3Payload = {
    branches: [
      { id: "a", label: "试试「去大厂扛高压」" },
      { id: "b", label: "试试「去小厂练手」" },
      { id: "c", label: "试试「进国企求安稳」" },
    ],
    questions: [
      {
        axis: "runway",
        prompt: "先看当下资金底气，手里缓冲大概能撑多久？",
        options: [
          { label: "没余粮，主要靠当月工资", echo: "刚入职头两月手紧时怎么接", polarity: "low" },
          { label: "能顶半年过渡开销", echo: null, polarity: "mid" },
          { label: "储备很足短期不愁", echo: null, polarity: "high" },
        ],
      },
      {
        axis: "status",
        prompt: "眼下家里花销和作息容忍度更贴哪一档？",
        options: [
          { label: "急着用高薪撑起家里账单", echo: null, polarity: "low" },
          { label: "两边都还能接受正在比", echo: null, polarity: "mid" },
          { label: "开销小想先按节奏摸一摸", echo: null, polarity: "high" },
        ],
      },
    ],
    closers: Object.fromEntries(
      schema.CLOSER_KEYS.map((k) => [k, "有半年缓冲但还在比三条路的日常节奏，别让观望拖成空等。"]),
    ),
  };
  const repaired3 = schema.repairModelContent(model3Payload, raw3);
  assert.equal(repaired3.branchChoices.length, 3, "repairModelContent 须完整保留模型返回的 3 条入口");
  assert.deepEqual(repaired3.branchChoices.map((b) => b.id), ["a", "b", "c"]);

  const packWith3 = { ...tailored3, branchChoices: repaired3.branchChoices };
  const contC = schema.buildContinuePayload(
    packWith3,
    [1, 1],
    { text: "先试试国企节奏。", level: 1 },
    repaired3.branchChoices[2],
  );
  assert.ok(contC && contC.chosenBranch === "c" && contC.branchChoices?.length === 3, "buildContinuePayload 须透传第 3 条选中路径");

  // B6：英文 or / vs 对比输入在本地特化兜底时须保留 derivedEn 对比入口
  const tailorMod = require("../components/pre-mortem/checkup-tailor.ts");
  const enCmpRaw = schema.materializePack(content.FAMILY_PACKS.general, "en", {
    source: "fallback",
    decision: "Learn Rust or Go first?",
    flagshipId: null,
    templateId: null,
    sessionId: "en-cmp-b6",
  });
  const enCmpTailored = tailorMod.buildTailoredFallbackPack(enCmpRaw, "Learn Rust or Go first?", content.FAMILY_PACKS.general);
  assert.equal(enCmpTailored.branchChoices?.length, 2);
  assert.ok(
    enCmpTailored.branchChoices[0].label.includes("Learn Rust") &&
      enCmpTailored.branchChoices[1].label.includes("Go first") &&
      !enCmpTailored.branchChoices[1].label.includes("Hold off"),
    `英文对比题不应退回 Hold off，实际: ${JSON.stringify(enCmpTailored.branchChoices)}`,
  );

  // B4/B5/C1/C3：暗夜选择器、--ck-surface 变量、首屏记忆滚动与空白拦截源码校验
  const nodePath = require("node:path");
  const twCfg = fs.readFileSync(nodePath.join(__dirname, "../tailwind.config.ts"), "utf8");
  const ckCss = fs.readFileSync(nodePath.join(__dirname, "../components/pre-mortem/checkup.css"), "utf8");
  const startCss = fs.readFileSync(nodePath.join(__dirname, "../components/pre-mortem/RoadCheckupStart.module.css"), "utf8");
  const startTsx = fs.readFileSync(nodePath.join(__dirname, "../components/pre-mortem/RoadCheckupStart.tsx"), "utf8");
  assert.ok(twCfg.includes("data-theme"), "tailwind.config.ts 须配置应用级 data-theme 暗夜模式");
  assert.ok(ckCss.includes("--ck-surface:"), "checkup.css 须显式定义 --ck-surface 变量");
  // Real content grows the document; visual tilt overflow must not create a
  // nested scrollbar/ResizeObserver feedback loop. Browser geometry is checked
  // separately, rather than treating overflow-y:auto as proof of accessibility.
  const entryLayout = Object.fromEntries(require("postcss").parse(startCss).nodes
    .filter((node) => node.type === "rule" && node.selector === ".page")
    .flatMap((node) => node.nodes.filter((decl) => decl.type === "decl").map((decl) => [decl.prop, decl.value])));
  assert.ok(entryLayout["min-height"]?.includes("100dvh") && !entryLayout.height && !entryLayout["max-height"], "入口须由真实内容撑高，避免固定高度裁切长内容");
  assert.equal(entryLayout.overflow, "clip", "倾斜绘制须与滚动尺寸隔离，避免滚动条反复触发重排");
  assert.ok(startTsx.includes("entryBlankHint") || startTsx.includes("trim()"), "RoadCheckupStart.tsx 须校验纯空白提交");
});

if (failures.length) {
  process.stderr.write(`FAILED ${failures.length} 项：\n - ` + failures.join("\n - ") + "\n");
  process.exit(1);
}
process.stdout.write("PASS 决策推演第一期内容与契约校验全部通过\n");
process.exit(0);
