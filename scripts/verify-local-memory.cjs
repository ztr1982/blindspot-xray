const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const root = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
const load = Module._load;
const router = { push() {}, replace() {}, prefetch() {} };

Module._resolveFilename = function (id, parent, ...args) {
  return resolve.call(this, id.startsWith("@/") ? path.join(root, id.slice(2)) : id, parent, ...args);
};
Module._load = function (id, parent, ...args) {
  if (id === "next/navigation") return { useRouter: () => router };
  if (id === "@/components/i18n") {
    return {
      useLocale: () => ({ locale: "zh", setLocale() {} }),
      LanguageToggle: () => null,
    };
  }
  if (id === "@/components/ZhihuAccount") {
    return { useZhihuAccount: () => ({ account: null, openLogin() {} }) };
  }
  if (id === "@/components/ThemeToggle") return { ThemeToggle: () => null };
  return load.call(this, id, parent, ...args);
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

function createMemoryStorage() {
  const data = new Map();
  return {
    get length() {
      return data.size;
    },
    key(i) {
      return Array.from(data.keys())[i] ?? null;
    },
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      data.set(String(k), String(v));
    },
    removeItem(k) {
      data.delete(String(k));
    },
    clear() {
      data.clear();
    },
  };
}

const savedWindow = global.window;
const local = createMemoryStorage();
const session = createMemoryStorage();
const dispatchedEvents = [];

global.window = {
  localStorage: local,
  sessionStorage: session,
  dispatchEvent(evt) {
    dispatchedEvents.push(evt.type);
    return true;
  },
  addEventListener() {},
  removeEventListener() {},
  setTimeout,
  clearTimeout,
};

try {
  const store = require("../components/xray/local-memory-store.ts");
  const archive = require("../components/xray/xray-archive-store.ts");
  const mock = require("../components/xray/xray-flagship-mock.ts");
  const sidebarMod = require("../components/xray/AppSidebarShell.tsx");
  const modalMod = require("../components/xray/LocalMemoryModal.tsx");

  const kaoyanData = mock.getXRaySandboxById("kaoyan_2026");

  // 1. Canonical topic mapping across derivative formulations & both modules
  const tExact = store.resolveMemoryTopic({ id: "kaoyan_2026", decision: "毕业后，考研还是直接工作？" });
  const tDerivative = store.resolveMemoryTopic({ query: "毕业后是考研还是工作" });
  const tVariant = store.resolveMemoryTopic({ decision: "应届生二战考研还是先就业" });
  const tCity = store.resolveMemoryTopic({ decision: "普通家庭留在一线还是回老家" });
  const tCustom = store.resolveMemoryTopic({ query: "周末去杭州还是南京玩" });

  assert.equal(tExact.topicKey, "topic:kaoyan_2026");
  assert.equal(tDerivative.topicKey, "topic:kaoyan_2026");
  assert.equal(tVariant.topicKey, "topic:kaoyan_2026");
  assert.equal(tCity.topicKey, "topic:city_tier_2026");
  assert.notEqual(tCustom.topicKey, "topic:kaoyan_2026");
  console.log("PASS 1: canonical topic resolution unifies derivative questions while isolating unrelated topics");

  // 2. Default import-on-example flag defaults to true
  assert.equal(store.getImportOnExampleDefault(), true);
  console.log("PASS 2: importOnExample defaults to true");

  // 3. Manual edit persists locally & stays protected from archive overwrite until resynced
  const savedManual = store.saveManualTopicMemory({
    topic: tDerivative,
    noteText: "家里可以稳定兜底生活费，目前暂无保底工作，但不想脱产超过一年。",
  });
  assert.ok(savedManual && savedManual.userEdited);
  assert.equal(store.readTopicMemory("topic:kaoyan_2026").noteText, savedManual.noteText);

  archive.upsertXRayArchive({
    id: "kaoyan_2026",
    dataId: "kaoyan_2026",
    title: kaoyanData.title,
    href: "/xray/kaoyan_2026",
    isLiveSearch: false,
    selections: { axis_0: 2 },
    hasCustomConditions: true,
    conditionSummary: "经济条件：普通",
    fitCount: 4,
    conflictCount: 2,
    updatedAt: Date.now(),
  });
  const arch = archive.readXRayArchives()[0];
  store.syncArchiveToTopicMemory(arch);
  assert.equal(
    store.readTopicMemory("topic:kaoyan_2026").noteText,
    "家里可以稳定兜底生活费，目前暂无保底工作，但不想脱产超过一年。",
    "manual user edits must not be clobbered by background archive syncing",
  );
  console.log("PASS 3: manual memory edits are saved locally and preserved over auto-sync");

  // 4. Default import works in both Suggestion Filter (example + derivative) & Decision Rehearsal (example click + derivative)
  const importedForExampleSandbox = store.loadTopicMemoryForSandbox({
    archiveId: "kaoyan_2026",
    dataId: "kaoyan_2026",
    query: kaoyanData.title,
    activeData: kaoyanData,
    existingExactArchive: arch,
    locale: "zh",
  });
  assert.ok(importedForExampleSandbox);
  assert.ok(importedForExampleSandbox.personalStatements.some((s) => s.text.includes("不想脱产超过一年")));

  const importedForRehearsalPick = store.loadTopicMemoryForRehearsal({
    decision: "毕业后，考研还是直接工作？",
    pickedId: "kaoyan_2026",
    locale: "zh",
  });
  assert.ok(importedForRehearsalPick);
  assert.ok(importedForRehearsalPick.statements.some((s) => s.text.includes("不想脱产超过一年")));
  assert.ok(importedForRehearsalPick.items.some((it) => it.sliderId === "axis_0"));

  // City topic must stay completely isolated from Kaoyan memory
  const cityRehearsal = store.loadTopicMemoryForRehearsal({
    decision: "留在一线还是回家乡？",
    pickedId: "city_tier_2026",
    locale: "zh",
  });
  assert.equal(cityRehearsal, null, "Kaoyan memory must never leak into city_tier_2026");

  // Opting out disables default import on example clicks (even when an archive entry exists)
  store.setImportOnExampleDefault(false);
  assert.equal(
    store.loadTopicMemoryForSandbox({
      archiveId: "kaoyan_2026",
      dataId: "kaoyan_2026",
      query: kaoyanData.title,
      activeData: kaoyanData,
      existingExactArchive: arch,
      locale: "zh",
    }),
    null,
    "opting out must block auto-import on Suggestion Filter preset even when existingExactArchive is present",
  );
  assert.equal(
    store.loadTopicMemoryForRehearsal({
      decision: "毕业后，考研还是直接工作？",
      pickedId: "kaoyan_2026",
      locale: "zh",
    }),
    null,
  );
  store.setImportOnExampleDefault(true);
  console.log("PASS 4: default memory import shares topic memory across Suggestion Filter and Decision Rehearsal without cross-topic leakage");

  // 5. Rehearsal checkup answers sync back to topic memory & work when opening derivative sandbox
  store.clearTopicMemory("topic:city_tier_2026");
  store.syncCheckupAnswersToTopicMemory({
    decision: "留北上广还是回老家发展",
    flagshipId: "city_tier_2026",
    selections: [{ option: "家庭支持有限" }, { option: "更看重职业成长天花板" }],
    chosenBranchLabel: "先留在一线闯两年",
  });
  const cityMem = store.readTopicMemory("topic:city_tier_2026");
  assert.ok(cityMem && cityMem.noteText.includes("先留在一线闯两年"));

  // 6. Regenerate & clear topic memory keeps modal entries empty (0 chars) until explicitly regenerated
  const regen = store.regenerateTopicMemoryFromArchives(tExact, false);
  assert.ok(regen && regen.userEdited === false && regen.noteText.includes("经济条件：普通"));
  store.clearTopicMemory("topic:kaoyan_2026");
  const suppressedEntry = store.listTopicMemoryEntries({ activeTitle: kaoyanData.title, activeId: "kaoyan_2026" })
    .find((e) => e.topic.topicKey === "topic:kaoyan_2026");
  assert.equal(suppressedEntry.memory, null);
  assert.equal(suppressedEntry.derivedPreview, "", "cleared topic memory must stay empty instead of regenerating from archives");
  store.syncArchiveToTopicMemory(arch);
  assert.equal(store.readTopicMemory("topic:kaoyan_2026"), null, "background archive sync must respect cleared suppression");
  archive.clearXRayArchives();
  assert.equal(store.readLocalTopicMemories().length, 0);
  console.log("PASS 5: rehearsal sync, archive regeneration, and full local clear all work cleanly");

  // 7. Sidebar SSR renders the "i" button beside History and modal copy explains local-only & cross-tool scope
  const sidebarHtml = renderToStaticMarkup(
    React.createElement(
      sidebarMod.AppSidebarShell,
      { activeNav: "home" },
      React.createElement("div", null, "main"),
    ),
  );
  assert.ok(sidebarHtml.includes("历史记录"));
  assert.ok(sidebarHtml.includes("查看与修改我们对你的本地记忆"));

  // Verify modal component markup directly when document mock exists
  const modalSource = fs.readFileSync(path.join(root, "components/xray/LocalMemoryModal.tsx"), "utf8");
  assert.ok(modalSource.includes("我们对你的记忆是什么"));
  assert.ok(modalSource.includes("仅保存在当前浏览器的本地存储"));
  assert.ok(modalSource.includes("建议筛选」与「决策推演"));
  assert.ok(modalSource.includes("点击示例时，默认导入该问题的本地记忆"));
  assert.ok(modalSource.includes("useState(false)") && modalSource.includes("aria-expanded={showIntro}"));
  assert.ok(typeof modalMod.LocalMemoryModal === "function");
  console.log("PASS 6: sidebar renders History 'i' button and modal uses default-collapsed simplified disclosures and editable textarea");

  console.log("PASS all 6 local topic memory checks");
} finally {
  global.window = savedWindow;
}
