#!/usr/bin/env node
/**
 * 实时观点卡 · 立场分布黑盒审计工具
 *
 * 用法:
 *   node scripts/xray-stance-audit.cjs "<问题>" [--fresh] [--json <输出路径>]
 *
 * 作用:
 *   以黑盒方式调用本地实时分析接口（SSE 事件流），解析返回的立场定义与观点卡，
 *   统计每个立场分到多少张卡、折中立场占比，并按阈值给出 PASS / FAIL。
 *
 * 判定规则:
 *   1) tone 不为 neutral 的立场（两极）各至少 2 张卡；
 *   2) neutral（折中）卡占比不超过 40%；
 *   3) 以上同时满足 => PASS，否则 FAIL。
 *
 * 退出码:
 *   0 = PASS
 *   1 = FAIL（分布不达标）
 *   2 = 请求失败 / 事件流中断 / 解析失败
 *
 * 说明:
 *   - 纯 Node 18+ 实现，只用内置 fetch，不依赖任何第三方包，也不加载仓库里的 TS 源码。
 *   - 接口校验来源，Origin 与 Referer 必须指向本站，脚本已内置这两个请求头。
 *   - 服务端有缓存；不带 --fresh 时可能很快返回缓存结果，属正常现象。
 */

"use strict";

const fs = require("node:fs");
const path = require("node:path");

const API_URL = "http://localhost:3000/api/xray/analyze";
const ORIGIN = "http://localhost:3000";
const REFERER = "http://localhost:3000/xray/search";
const LOCALE = "zh";

const TOTAL_TIMEOUT_MS = 200 * 1000;
const BODY_PREVIEW_LIMIT = 500;
const SSE_BUFFER_MAX_CHARS = 4 * 1024 * 1024;

const POLE_MIN_CARDS = 2;
const NEUTRAL_MAX_PERCENT = 40;

const EXIT_PASS = 0;
const EXIT_FAIL = 1;
const EXIT_ERROR = 2;

const PHASE_LABELS = {
  preparing: "准备问题",
  searching: "检索候选来源",
  analyzing: "整理观点卡",
  verifying: "核验证据",
};

/* ------------------------------------------------------------------ */
/* 基础输出                                                            */
/* ------------------------------------------------------------------ */

function writeOut(line) {
  process.stdout.write(String(line) + "\n");
}

function writeProgress(line) {
  process.stderr.write(String(line) + "\n");
}

function nowMs() {
  return Date.now();
}

function formatSeconds(ms) {
  return (ms / 1000).toFixed(2) + " 秒";
}

function formatPercent(value) {
  return (Number.isFinite(value) ? value : 0).toFixed(1) + "%";
}

function describeError(error, timedOut) {
  if (timedOut) return "总超时（" + TOTAL_TIMEOUT_MS / 1000 + " 秒）已到";
  if (!error) return "未知错误";
  if (error.name === "AbortError" || error.code === "ABORT_ERR") return "请求超时或已中止";
  const cause = error.cause && error.cause.code ? "（" + error.cause.code + "）" : "";
  return (error.message || String(error)) + cause;
}

/* ------------------------------------------------------------------ */
/* 命令行参数                                                          */
/* ------------------------------------------------------------------ */

function printUsage() {
  writeOut("用法: node scripts/xray-stance-audit.cjs \"<问题>\" [--fresh] [--json <输出路径>]");
  writeOut("");
  writeOut("参数:");
  writeOut("  <问题>            要审计的问题文本，必填");
  writeOut("  --fresh           请求体带上 fresh:true，尽量跳过服务端缓存");
  writeOut("  --json <路径>     把完整审计结果写成 JSON 报告（相对路径按当前目录解析）");
  writeOut("  -h, --help        显示本帮助");
  writeOut("");
  writeOut("退出码: 0=PASS，1=FAIL（分布不达标），2=请求或解析失败");
  writeOut("示例: node scripts/xray-stance-audit.cjs \"普通家庭该留一线还是回老家?\"");
}

function parseArgs(argv) {
  const options = { query: null, fresh: false, jsonPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--fresh") {
      options.fresh = true;
      continue;
    }
    if (arg === "--json") {
      i += 1;
      if (i >= argv.length || !argv[i] || argv[i].startsWith("--")) {
        return { error: "--json 后面需要一个输出路径" };
      }
      options.jsonPath = argv[i];
      continue;
    }
    if (arg.startsWith("--json=")) {
      const value = arg.slice("--json=".length);
      if (!value) return { error: "--json= 后面需要一个输出路径" };
      options.jsonPath = value;
      continue;
    }
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg.startsWith("--")) return { error: "未知参数: " + arg };
    if (options.query !== null) return { error: "只接受一个问题参数，多余参数: " + arg };
    options.query = arg;
  }
  if (!options.query || !options.query.trim()) return { error: "缺少问题参数" };
  options.query = options.query.trim();
  if (options.jsonPath) options.jsonPath = path.resolve(process.cwd(), options.jsonPath);
  return options;
}

/* ------------------------------------------------------------------ */
/* SSE 解析                                                            */
/* ------------------------------------------------------------------ */

/**
 * 按空行切分事件块，只取以 data: 开头的行，拼成 JSON 后回调。
 * 心跳 / 注释块（以 ":" 开头）没有 data 行，会被静默跳过。
 */
function createSseParser(onEvent) {
  let buffer = "";
  const stats = { malformed: 0 };

  function handleFrame(rawFrame) {
    const lines = rawFrame.split("\n");
    const dataLines = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line === "data") {
        dataLines.push("");
      } else if (line.startsWith("data:")) {
        let value = line.slice("data:".length);
        if (value.startsWith(" ")) value = value.slice(1);
        dataLines.push(value);
      }
    }
    if (dataLines.length === 0) return;
    let event;
    try {
      event = JSON.parse(dataLines.join("\n"));
    } catch {
      stats.malformed += 1;
      writeProgress("[警告] 跳过一帧无法解析的事件数据");
      return;
    }
    if (!event || typeof event !== "object" || Array.isArray(event) || typeof event.type !== "string") {
      stats.malformed += 1;
      writeProgress("[警告] 跳过缺少 type 字段的事件");
      return;
    }
    onEvent(event);
  }

  function feed(chunk) {
    buffer += chunk;
    buffer = buffer.replace(/\r\n/g, "\n");
    if (buffer.length > SSE_BUFFER_MAX_CHARS) {
      throw new Error("事件流数据帧过大（超过 " + SSE_BUFFER_MAX_CHARS + " 字符），已停止读取");
    }
    let index = buffer.indexOf("\n\n");
    while (index !== -1) {
      const rawFrame = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      handleFrame(rawFrame);
      index = buffer.indexOf("\n\n");
    }
  }

  function flush() {
    if (buffer.trim().length > 0) {
      const rawFrame = buffer;
      buffer = "";
      handleFrame(rawFrame);
    }
  }

  return { feed, flush, stats };
}

function isTerminal(state) {
  return state.completed || Boolean(state.errorEvent) || Boolean(state.suggestionEvent);
}

function handleEvent(event, state) {
  state.events += 1;
  state.eventTypes[event.type] = (state.eventTypes[event.type] || 0) + 1;

  if (event.type === "stage") {
    const phase = typeof event.phase === "string" ? event.phase : "未知";
    state.phases.push(phase);
    writeProgress("[进度] 阶段: " + (PHASE_LABELS[phase] || phase));
    return;
  }
  if (event.type === "sources") {
    const count = Number.isFinite(event.sourceCount)
      ? event.sourceCount
      : Array.isArray(event.sources)
        ? event.sources.length
        : null;
    state.sourcesCount = count;
    writeProgress("[进度] 候选来源: " + (count === null ? "数量未知" : count + " 条"));
    return;
  }
  if (event.type === "done") {
    state.data = event.data;
    state.completed = true;
    writeProgress("[进度] 收到 done 数据");
    return;
  }
  if (event.type === "error") {
    state.errorEvent = event;
    writeProgress("[错误] 收到 error 事件: " + (event.error || "未知") + " " + (event.message || ""));
    return;
  }
  if (event.type === "suggestion") {
    state.suggestionEvent = event;
    writeProgress("[提示] 收到 suggestion 事件（服务端未直接分析）");
    return;
  }
  writeProgress("[进度] 忽略未知事件类型: " + event.type);
}

/* ------------------------------------------------------------------ */
/* 审计统计                                                            */
/* ------------------------------------------------------------------ */

function asText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/[\r\n\t]+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildAudit(data) {
  const rawStances = Array.isArray(data.stances) ? data.stances : [];
  const stances = [];
  for (let i = 0; i < rawStances.length; i += 1) {
    const item = rawStances[i];
    if (!item || typeof item !== "object") continue;
    const id = asText(item.id);
    const label = asText(item.label);
    if (!id || !label) continue;
    stances.push({ id, label, tone: asText(item.tone) || "unknown" });
  }

  const stanceById = new Map();
  for (const stance of stances) stanceById.set(stance.id, stance);

  const rawNodes = Array.isArray(data.nodes) ? data.nodes : [];
  const cards = [];
  for (let i = 0; i < rawNodes.length; i += 1) {
    const item = rawNodes[i] && typeof rawNodes[i] === "object" ? rawNodes[i] : {};
    const stanceId = asText(item.stanceId);
    const stance = stanceId ? stanceById.get(stanceId) : undefined;
    cards.push({
      index: i + 1,
      stanceId,
      stanceLabel: stance ? stance.label : null,
      stanceTone: stance ? stance.tone : null,
      knownStance: Boolean(stance),
      scenarioLabel: asText(item.scenarioLabel),
      displayClaim: asText(item.displayClaim),
      shortClaim: asText(item.shortClaim),
    });
  }

  const total = cards.length;
  const countByStance = new Map();
  for (const stance of stances) countByStance.set(stance.id, 0);
  let untaggedCount = 0;
  let unknownCount = 0;
  for (const card of cards) {
    if (!card.stanceId) {
      untaggedCount += 1;
      continue;
    }
    if (!countByStance.has(card.stanceId)) {
      unknownCount += 1;
      continue;
    }
    countByStance.set(card.stanceId, countByStance.get(card.stanceId) + 1);
  }

  const byStance = stances.map((stance) => {
    const count = countByStance.get(stance.id) || 0;
    return {
      id: stance.id,
      label: stance.label,
      tone: stance.tone,
      count,
      sharePercent: total > 0 ? (count / total) * 100 : 0,
    };
  });

  const neutralStanceIds = new Set();
  for (const stance of stances) {
    if (stance.tone === "neutral") neutralStanceIds.add(stance.id);
  }
  let neutralCount = 0;
  for (const card of cards) {
    if (card.stanceId && neutralStanceIds.has(card.stanceId)) neutralCount += 1;
  }
  const neutralSharePercent = total > 0 ? (neutralCount / total) * 100 : 0;

  const poles = byStance.filter((stance) => stance.tone !== "neutral");
  const poleChecks = poles.map((pole) => ({
    id: pole.id,
    label: pole.label,
    tone: pole.tone,
    count: pole.count,
    ok: pole.count >= POLE_MIN_CARDS,
  }));
  const polesEnough = poles.length >= 2;
  const perPoleOk = polesEnough && poleChecks.every((pole) => pole.ok);
  const neutralOk = total > 0 && neutralSharePercent <= NEUTRAL_MAX_PERCENT;
  const verdict = polesEnough && perPoleOk && neutralOk ? "PASS" : "FAIL";

  return {
    stances,
    cards,
    total,
    byStance,
    untaggedCount,
    unknownCount,
    neutralCount,
    neutralSharePercent,
    poles,
    poleChecks,
    polesEnough,
    perPoleOk,
    neutralOk,
    verdict,
  };
}

function readCoverageNotice(data) {
  if (!data || typeof data !== "object") return null;
  const value = data.coverageNotice;
  if (typeof value === "string") {
    const trimmed = value.replace(/[\r\n\t]+/g, " ").trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return null;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 终端输出                                                            */
/* ------------------------------------------------------------------ */

function printHeader(state) {
  writeOut("=== 实时观点卡立场分布审计 ===");
  writeOut("请求地址: " + state.url);
  writeOut("问题: " + state.question);
  writeOut("请求模式: locale=" + LOCALE + " | fresh=" + (state.fresh ? "是（请求体带 fresh:true）" : "否（可能命中服务端缓存）"));
  if (state.jsonPath) writeOut("JSON 报告: " + state.jsonPath);
}

function printTransport(state) {
  let streamState = "未收到 done";
  if (state.completed) streamState = "事件流完整";
  else if (state.interrupted) streamState = "事件流中断";
  writeOut(
    "请求结果: HTTP " + (state.httpStatus === null ? "(未连接)" : state.httpStatus) +
    " | SSE 事件 " + state.events + " 个" +
    " | 耗时 " + formatSeconds(state.elapsedMs) +
    " | " + streamState,
  );
}

function printAudit(audit, state) {
  writeOut("");
  writeOut("--- 1) 立场定义 ---");
  if (audit.stances.length === 0) {
    writeOut("共 0 个立场");
    writeOut("  (无)");
  } else {
    writeOut("共 " + audit.stances.length + " 个立场");
    audit.stances.forEach((stance, index) => {
      writeOut("  " + (index + 1) + ") id=" + stance.id + " | label=" + stance.label + " | tone=" + stance.tone);
    });
  }

  writeOut("");
  writeOut("--- 2) 观点卡（共 " + audit.total + " 张）---");
  if (audit.cards.length === 0) {
    writeOut("  (无)");
  } else {
    for (const card of audit.cards) {
      let stanceText;
      if (!card.stanceId) {
        stanceText = "(未标注)";
      } else if (card.knownStance) {
        stanceText = card.stanceId + "（" + card.stanceLabel + " / " + card.stanceTone + "）";
      } else {
        stanceText = card.stanceId + "（未知立场）";
      }
      writeOut(
        "  #" + card.index +
        " | stance=" + stanceText +
        " | scenario=" + (card.scenarioLabel || "-") +
        " | claim=" + (card.displayClaim || "(无)"),
      );
    }
  }

  writeOut("");
  writeOut("--- 3) 立场分布 ---");
  writeOut("卡片总数: " + audit.total);
  if (audit.byStance.length === 0) {
    writeOut("  (无立场可统计)");
  } else {
    for (const item of audit.byStance) {
      writeOut(
        "  " + item.tone + " " + item.label + "（" + item.id + "）: " +
        item.count + " 张（" + formatPercent(item.sharePercent) + "）",
      );
    }
  }
  if (audit.untaggedCount > 0) {
    const share = audit.total > 0 ? (audit.untaggedCount / audit.total) * 100 : 0;
    writeOut("  未标注 stanceId: " + audit.untaggedCount + " 张（" + formatPercent(share) + "）");
  }
  if (audit.unknownCount > 0) {
    const share = audit.total > 0 ? (audit.unknownCount / audit.total) * 100 : 0;
    writeOut("  未知立场 id: " + audit.unknownCount + " 张（" + formatPercent(share) + "）");
  }
  const neutralState = audit.total === 0
    ? "无法判定（0 张卡）"
    : audit.neutralOk ? "达标" : "超标";
  writeOut(
    "折中（tone=neutral）占比: " + formatPercent(audit.neutralSharePercent) +
    "（" + audit.neutralCount + "/" + audit.total + "），阈值 ≤" + NEUTRAL_MAX_PERCENT + "% → " + neutralState,
  );

  writeOut("");
  writeOut("--- 4) 覆盖提示 coverageNotice ---");
  writeOut("coverageNotice: " + (state.coverageNotice || "(无)"));

  writeOut("");
  writeOut("--- 5) 判定 ---");
  writeOut("规则: 每个非 neutral 立场 ≥" + POLE_MIN_CARDS + " 张，且 neutral 占比 ≤" + NEUTRAL_MAX_PERCENT + "%");
  writeOut(
    "  [" + (audit.polesEnough ? "通过" : "失败") + "] 非 neutral 立场数量: " +
    audit.poles.length + " 个" + (audit.polesEnough ? "（≥2）" : "（<2，无法构成两极）"),
  );
  if (audit.poleChecks.length === 0) {
    writeOut("  [失败] 没有可统计的两极立场");
  } else {
    for (const pole of audit.poleChecks) {
      writeOut(
        "  [" + (pole.ok ? "通过" : "失败") + "] " + pole.tone + " " + pole.label + ": " +
        pole.count + " 张" + (pole.ok ? "（≥" + POLE_MIN_CARDS + "）" : "（<" + POLE_MIN_CARDS + "）"),
      );
    }
  }
  const neutralCheckText = audit.total === 0
    ? "0 张卡，无法判定"
    : formatPercent(audit.neutralSharePercent) +
      (audit.neutralOk ? "（≤" + NEUTRAL_MAX_PERCENT + "%）" : "（>" + NEUTRAL_MAX_PERCENT + "%）");
  writeOut("  [" + (audit.neutralOk ? "通过" : "失败") + "] neutral 占比: " + neutralCheckText);

  if (audit.untaggedCount > 0) {
    writeOut("[警告] 有 " + audit.untaggedCount + " 张卡没有 stanceId，已计入卡片总数但不算任何立场。");
  }
  if (audit.unknownCount > 0) {
    writeOut("[警告] 有 " + audit.unknownCount + " 张卡的 stanceId 不在立场定义里。");
  }
  if (state.coverageNotice === null) {
    writeOut("[提示] 响应里没有 coverageNotice 字段（服务端尚未提供覆盖提示时属正常）。");
  }
}

function formatEventTypes(eventTypes) {
  const keys = Object.keys(eventTypes);
  if (keys.length === 0) return "";
  return "（" + keys.map((key) => key + "×" + eventTypes[key]).join("、") + "）";
}

function printPartial(state) {
  writeOut("");
  writeOut("--- 部分结果 ---");
  writeOut("已收到 " + state.events + " 个事件" + formatEventTypes(state.eventTypes));
  if (state.phases.length > 0) {
    writeOut("已到达阶段: " + state.phases.map((phase) => PHASE_LABELS[phase] || phase).join(" → "));
  }
  if (state.sourcesCount !== null) {
    writeOut("候选来源数量: " + state.sourcesCount);
  }
  if (state.data && Array.isArray(state.data.stances)) {
    writeOut("已拿到立场定义: " + state.data.stances.length + " 个");
  }
  if (state.data && Array.isArray(state.data.nodes)) {
    writeOut("已拿到观点卡: " + state.data.nodes.length + " 张");
  }
  writeOut("完整结果: 否");
}

function finish(state) {
  if (!state.elapsedMs) state.elapsedMs = nowMs() - state.startedAt;
  writeOut("");
  writeOut("审计结论: " + state.verdict);
  writeOut("退出码: " + state.exitCode + "（0=PASS，1=FAIL，2=请求或解析失败）");
  return state.exitCode;
}

/* ------------------------------------------------------------------ */
/* JSON 报告                                                           */
/* ------------------------------------------------------------------ */

function writeJsonReport(state) {
  if (!state.jsonPath) return;
  const audit = state.audit;
  const report = {
    tool: "xray-stance-audit",
    generatedAt: new Date().toISOString(),
    question: state.question,
    fresh: state.fresh,
    request: { method: "POST", url: state.url, locale: LOCALE },
    transport: {
      httpStatus: state.httpStatus,
      eventCount: state.events,
      eventTypes: state.eventTypes,
      completed: state.completed,
      interrupted: state.interrupted,
      timedOut: state.timedOut,
      elapsedMs: state.elapsedMs,
      malformedFrames: state.malformedFrames || 0,
      error: state.transportError || null,
    },
    stances: audit ? audit.stances : [],
    cards: audit ? audit.cards : [],
    distribution: audit
      ? {
          totalCards: audit.total,
          byStance: audit.byStance,
          untaggedCount: audit.untaggedCount,
          unknownCount: audit.unknownCount,
          neutralCount: audit.neutralCount,
          neutralSharePercent: Number(audit.neutralSharePercent.toFixed(2)),
          neutralMaxPercent: NEUTRAL_MAX_PERCENT,
          minCardsPerPole: POLE_MIN_CARDS,
          poles: audit.poleChecks,
        }
      : null,
    coverageNotice: state.coverageNotice,
    coverageNoticePresent: Boolean(state.coverageNotice),
    serverError: state.errorEvent,
    suggestion: state.suggestionEvent,
    verdict: state.verdict,
    exitCode: state.exitCode,
    notes: state.notes,
  };

  const dir = path.dirname(state.jsonPath);
  if (!fs.existsSync(dir)) {
    writeProgress("[警告] --json 输出目录不存在，跳过写报告: " + dir);
    return;
  }
  try {
    fs.writeFileSync(state.jsonPath, JSON.stringify(report, null, 2) + "\n", "utf8");
    writeProgress("[信息] JSON 报告已写出: " + state.jsonPath);
  } catch (error) {
    writeProgress("[警告] JSON 报告写出失败: " + describeError(error, false));
  }
}

/* ------------------------------------------------------------------ */
/* 主流程                                                              */
/* ------------------------------------------------------------------ */

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return EXIT_PASS;
  }
  if (options.error) {
    writeProgress("[错误] " + options.error);
    printUsage();
    return EXIT_ERROR;
  }

  const state = {
    question: options.query,
    fresh: options.fresh,
    jsonPath: options.jsonPath,
    url: API_URL,
    startedAt: nowMs(),
    elapsedMs: 0,
    httpStatus: null,
    events: 0,
    eventTypes: {},
    phases: [],
    sourcesCount: null,
    completed: false,
    interrupted: false,
    timedOut: false,
    data: null,
    errorEvent: null,
    suggestionEvent: null,
    audit: null,
    coverageNotice: null,
    verdict: "ERROR",
    exitCode: EXIT_ERROR,
    transportError: null,
    malformedFrames: 0,
    notes: [],
  };

  printHeader(state);

  const controller = new AbortController();
  const timer = setTimeout(() => {
    state.timedOut = true;
    controller.abort();
  }, TOTAL_TIMEOUT_MS);
  let reader = null;

  try {
    let response;
    try {
      response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Origin: ORIGIN,
          Referer: REFERER,
        },
        body: JSON.stringify({
          query: state.question,
          locale: LOCALE,
          ...(state.fresh ? { fresh: true } : {}),
        }),
        signal: controller.signal,
      });
    } catch (error) {
      state.transportError = describeError(error, state.timedOut);
      writeOut("[错误] 请求失败: " + state.transportError);
      writeOut("[提示] 请确认 dev server 已在 " + ORIGIN + " 运行（本工具不负责启动服务）。");
      return finish(state);
    }

    state.httpStatus = response.status;
    if (!response.ok) {
      let preview = "";
      try {
        preview = (await response.text()).slice(0, BODY_PREVIEW_LIMIT);
      } catch (error) {
        preview = "(读取失败: " + describeError(error, state.timedOut) + ")";
      }
      writeOut("[错误] HTTP " + response.status + (response.statusText ? " " + response.statusText : ""));
      writeOut("[响应体前 " + BODY_PREVIEW_LIMIT + " 字] " + (preview || "(空)"));
      return finish(state);
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/event-stream")) {
      let preview = "";
      try {
        preview = (await response.text()).slice(0, BODY_PREVIEW_LIMIT);
      } catch {
        preview = "(读取失败)";
      }
      writeOut("[错误] 响应不是事件流（content-type=" + (contentType || "缺失") + "）");
      if (preview) writeOut("[响应体前 " + BODY_PREVIEW_LIMIT + " 字] " + preview);
      return finish(state);
    }
    if (!response.body) {
      writeOut("[错误] 响应没有可读取的事件流主体");
      return finish(state);
    }

    const decoder = new TextDecoder("utf-8");
    const parser = createSseParser((event) => handleEvent(event, state));
    reader = response.body.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value || value.length === 0) continue;
        parser.feed(decoder.decode(value, { stream: true }));
        if (isTerminal(state)) break;
      }
      if (!isTerminal(state)) {
        parser.feed(decoder.decode());
        parser.flush();
      }
    } catch (error) {
      state.interrupted = true;
      state.transportError = describeError(error, state.timedOut);
    }
    state.malformedFrames = parser.stats.malformed;
    state.elapsedMs = nowMs() - state.startedAt;
    printTransport(state);

    if (!state.completed) {
      if (state.errorEvent) {
        writeOut(
          "[错误] 服务端返回 error 事件: " + (state.errorEvent.error || "未知") +
          (state.errorEvent.message ? "（" + state.errorEvent.message + "）" : ""),
        );
      } else if (state.suggestionEvent) {
        const preparation = state.suggestionEvent.preparation || {};
        writeOut("[错误] 服务端未执行分析，建议把问题收窄为: " + (preparation.question || "(未提供)"));
        if (preparation.reason) writeOut("        原因: " + preparation.reason);
      } else if (state.timedOut) {
        writeOut("[错误] " + describeError(null, true) + "；已收到 " + state.events + " 个事件");
      } else if (state.interrupted) {
        writeOut("[错误] 事件流中途断开: " + state.transportError + "；已收到 " + state.events + " 个事件");
      } else {
        writeOut("[错误] 事件流已结束但没有收到 done 事件；已收到 " + state.events + " 个事件");
      }
      state.verdict = "ERROR";
      printPartial(state);
      return finish(state);
    }

    if (state.interrupted || state.timedOut) {
      writeOut("[警告] 收到 done 之后事件流提前结束，数据已完整，继续审计。");
    }

    const data = state.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      writeOut("[错误] done 事件里的 data 结构异常，无法审计。");
      state.verdict = "ERROR";
      printPartial(state);
      return finish(state);
    }
    if (!Array.isArray(data.nodes)) {
      writeOut("[错误] 响应结构异常：data.nodes 不是数组，无法审计。");
      state.verdict = "ERROR";
      printPartial(state);
      return finish(state);
    }

    if (!Array.isArray(data.stances) || data.stances.length === 0) {
      state.notes.push("响应未返回可用的立场定义（data.stances 缺失或为空）。");
    }

    const audit = buildAudit(data);
    state.audit = audit;
    state.coverageNotice = readCoverageNotice(data);
    if (state.coverageNotice === null) state.notes.push("coverageNotice 缺失。");
    state.verdict = audit.verdict;
    state.exitCode = audit.verdict === "PASS" ? EXIT_PASS : EXIT_FAIL;
    printAudit(audit, state);
    return finish(state);
  } finally {
    clearTimeout(timer);
    if (reader) {
      try {
        await reader.cancel();
      } catch {
        /* 已关闭的流无需处理 */
      }
    }
    state.elapsedMs = state.elapsedMs || nowMs() - state.startedAt;
    writeJsonReport(state);
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    writeProgress("[错误] 未预期异常: " + describeError(error, false));
    process.exitCode = EXIT_ERROR;
  });
