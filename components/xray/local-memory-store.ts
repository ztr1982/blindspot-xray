import {
  getLocalizedPresetData,
  isPresetSandboxId,
  matchPresetSandboxRoute,
} from "./xray-flagship-mock";
import {
  buildXRayContextFromArchive,
  mapRehearsalContextToSandboxSelections,
  toCheckupImportedXRayMemory,
  type XRayToRehearsalContext,
} from "../pre-mortem/rehearsal-bridge";
import { classifyDecisionForCheckup } from "../pre-mortem/checkup-classify";
import { clearPersonalInput } from "../personal-context-client";
import type { ConditionSelectionMap, Locale, XRaySandboxData, XRaySlider } from "./xray-types";
import type { PersonalIntent, PersonalStatement } from "@/lib/personal-context-schema";
import {
  normalizeArchiveQuery,
  readXRayArchives,
  sanitizeSelectionsForSliders,
  type LocalXRayArchive,
} from "./xray-archive-store";
import { conditionSchemaKey } from "./xray-data-identity";
import { buildDefaultSelections, getChoiceSelection, getRangeSelection, getSliderKind, isCustomConditionLevel } from "./xray-engine";
import { personalScopeKey } from "@/lib/personal-context-schema";

export const LOCAL_TOPIC_MEMORIES_KEY = "xray_topic_memories_v1";
export const LOCAL_MEMORY_PREFS_KEY = "xray_topic_memory_prefs_v1";
export const LOCAL_MEMORY_SUPPRESSED_KEY = "xray_topic_memory_suppressed_v1";
export const LOCAL_MEMORY_UPDATED_EVENT = "xray-local-memory-updated";
export const OPEN_LOCAL_MEMORY_MODAL_EVENT = "xray-open-memory-modal";

function readSuppressedTopicKeys(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_MEMORY_SUPPRESSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function setTopicSuppressed(topicKey: string, suppressed: boolean): void {
  if (typeof window === "undefined") return;
  const cur = readSuppressedTopicKeys();
  const next = suppressed
    ? (cur.includes(topicKey) ? cur : [...cur, topicKey].slice(-24))
    : cur.filter((k) => k !== topicKey);
  try {
    if (next.length === 0) window.localStorage.removeItem(LOCAL_MEMORY_SUPPRESSED_KEY);
    else window.localStorage.setItem(LOCAL_MEMORY_SUPPRESSED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function isTopicMemorySuppressed(topicKey: string): boolean {
  return readSuppressedTopicKeys().includes(topicKey);
}

export function unsuppressTopicMemory(topicKey: string): void {
  setTopicSuppressed(topicKey, false);
}

const MAX_TOPIC_MEMORIES = 12;
const MAX_NOTE_LENGTH = 1000;
export const MAX_LINKS_PER_TOPIC = 2;

export interface PersonalLinkDigest {
  url: string;
  title: string;
  snippet: string;
  host: string;
  fetchedAt: number;
}

export interface ResolvedMemoryTopic {
  topicKey: string;
  canonicalId: string | null;
  titleZh: string;
  titleEn: string;
  isPresetExample: boolean;
  sandboxId: string | null;
  flagshipId: string | null;
  derivativeHintZh: string;
  derivativeHintEn: string;
}

export interface LocalTopicMemory {
  topicKey: string;
  title: string;
  titleEn?: string;
  noteText: string;
  links?: PersonalLinkDigest[];
  userEdited: boolean;
  updatedAt: number;
}

export interface LocalMemoryPrefs {
  importOnExample: boolean;
}

const CANONICAL_TOPICS: Readonly<Record<string, Omit<ResolvedMemoryTopic, "topicKey">>> = {
  kaoyan_2026: {
    canonicalId: "kaoyan_2026",
    titleZh: "毕业后，考研还是直接工作？",
    titleEn: "Grad school or work right after graduation?",
    isPresetExample: true,
    sandboxId: "kaoyan_2026",
    flagshipId: "kaoyan_2026",
    derivativeHintZh: "例如“毕业后是考研还是工作”“应届生二战还是先就业”等衍生问法",
    derivativeHintEn: "Shared with derivative phrasings like grad school vs. working",
  },
  city_tier_2026: {
    canonicalId: "city_tier_2026",
    titleZh: "留在一线还是回家乡？",
    titleEn: "Stay in a tier-1 city or return to hometown?",
    isPresetExample: true,
    sandboxId: "city_tier_2026",
    flagshipId: "city_tier_2026",
    derivativeHintZh: "例如“普通家庭留北上广还是回老家”“一线城市还是回二线”等衍生问法",
    derivativeHintEn: "Shared with tier-1 city vs. hometown phrasings",
  },
  ai_coding_2026: {
    canonicalId: "ai_coding_2026",
    titleZh: "小团队如何选择 AI 编程工具？",
    titleEn: "How should a small team pick AI coding tools?",
    isPresetExample: true,
    sandboxId: "ai_coding_2026",
    flagshipId: null,
    derivativeHintZh: "例如“Cursor 和 Claude Code 怎么选”“AI 编程助手推荐”等衍生问法",
    derivativeHintEn: "Shared with Cursor / Claude Code / AI coding tool questions",
  },
  stay_up_late_2026: {
    canonicalId: "stay_up_late_2026",
    titleZh: "经常熬夜后如何恢复？",
    titleEn: "How to recover from staying up late frequently?",
    isPresetExample: true,
    sandboxId: "stay_up_late_2026",
    flagshipId: null,
    derivativeHintZh: "例如“长期熬夜怎么补救”“通宵之后怎么恢复”等衍生问法",
    derivativeHintEn: "Shared with late-night recovery and sleep questions",
  },
  resign_2026: {
    canonicalId: "resign_2026",
    titleZh: "现在这份工作，是裸辞还是边上班边找？",
    titleEn: "Quit first, or line up the next job before leaving?",
    isPresetExample: true,
    sandboxId: null,
    flagshipId: "resign_2026",
    derivativeHintZh: "例如“要不要裸辞”“骑驴找马还是先离职”等衍生问法",
    derivativeHintEn: "Shared with quitting vs. job-hunting while employed",
  },
  house_buy_2026: {
    canonicalId: "house_buy_2026",
    titleZh: "要不要买房上车，还是先继续租？",
    titleEn: "Buy a home now, or keep renting for a while?",
    isPresetExample: true,
    sandboxId: null,
    flagshipId: "house_buy_2026",
    derivativeHintZh: "例如“现在该买房还是租房”“首付上车时机怎么看”等衍生问法",
    derivativeHintEn: "Shared with buying a home vs. renting questions",
  },
};

const TEMPLATE_TOPIC_TITLES: Readonly<Record<string, { zh: string; en: string }>> = {
  civil_service_exam: { zh: "考公 / 进体制抉择", en: "Civil service exam vs. alternatives" },
  career_change: { zh: "转行 / 换赛道抉择", en: "Career switch decision" },
  speak_up: { zh: "重大关系或关键沟通抉择", en: "Speaking up on a key relationship decision" },
  start_something: { zh: "启动新项目或尝试抉择", en: "Starting a new venture or initiative" },
};

const EXAMPLE_ORDER = [
  "kaoyan_2026",
  "city_tier_2026",
  "ai_coding_2026",
  "stay_up_late_2026",
  "resign_2026",
  "house_buy_2026",
] as const;

export function sanitizeTopicLinks(raw: unknown): PersonalLinkDigest[] {
  if (!Array.isArray(raw)) return [];
  const out: PersonalLinkDigest[] = [];
  const seenUrls = new Set<string>();
  for (let i = 0; i < raw.length && out.length < MAX_LINKS_PER_TOPIC; i++) {
    const item = raw[i] as Partial<PersonalLinkDigest> | null;
    if (!item || typeof item.url !== "string" || typeof item.title !== "string" || typeof item.snippet !== "string") {
      continue;
    }
    const url = item.url.trim().slice(0, 1000);
    if (!/^https?:\/\//i.test(url) || seenUrls.has(url)) continue;
    const title = item.title.replace(/\s+/g, " ").trim().slice(0, 120);
    const snippet = item.snippet.replace(/\s+/g, " ").trim().slice(0, 1200);
    const host =
      typeof item.host === "string" && item.host.trim()
        ? item.host.trim().toLowerCase().slice(0, 120)
        : (() => {
            try {
              return new URL(url).hostname.toLowerCase();
            } catch {
              return "web";
            }
          })();
    if (!title || snippet.length < 4) continue;
    seenUrls.add(url);
    out.push({
      url,
      title,
      snippet,
      host,
      fetchedAt: typeof item.fetchedAt === "number" ? item.fetchedAt : Date.now(),
    });
  }
  return out;
}

export function formatSupplementSignature(
  noteText: string,
  links?: readonly PersonalLinkDigest[],
): string {
  const cleanNote = cleanNoteText(noteText);
  const cleanLinks = sanitizeTopicLinks(links ?? []);
  if (!cleanNote && cleanLinks.length === 0) return "";
  return JSON.stringify({
    n: cleanNote,
    l: cleanLinks.map((l) => `${l.url}|${l.title}|${l.snippet}`),
  });
}

export function buildLinkStatements(
  topicKey: string,
  links?: readonly PersonalLinkDigest[],
): PersonalStatement[] {
  const cleanLinks = sanitizeTopicLinks(links ?? []);
  return cleanLinks.map((link, idx) => {
    const prefix = `【外部公开参考（非知乎来源）】《${link.title}》(${link.host})：`;
    const budget = Math.max(40, 1000 - prefix.length);
    return {
      id: `link:${topicKey}:${idx}`,
      sliderId: "__supplement__",
      text: `${prefix}${link.snippet.slice(0, budget)}`.slice(0, 1000),
      intent: "actual",
    };
  });
}

export function formatPersonalLinksSummary(
  links: readonly PersonalLinkDigest[],
  isEn = false,
): string {
  const clean = sanitizeTopicLinks(links);
  if (clean.length === 0) return "";
  return clean
    .map((link, idx) =>
      isEn
        ? `[Link ${idx + 1}: ${link.title} (${link.host})] ${link.snippet}`
        : `【参考链接 ${idx + 1}】《${link.title}》(${link.host})：${link.snippet}`,
    )
    .join("\n");
}

function cleanNoteText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\r\n/g, "\n").trim().slice(0, MAX_NOTE_LENGTH);
}

function dispatchMemoryEvent(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(LOCAL_MEMORY_UPDATED_EVENT));
  } catch {
    // ignore dispatch failure
  }
}

export function openLocalMemoryModal(topic?: { title?: string; id?: string }): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(OPEN_LOCAL_MEMORY_MODAL_EVENT, { detail: topic ?? {} }));
  } catch {
    // ignore dispatch failure
  }
}

export function resolveMemoryTopic(input: {
  id?: string | null;
  dataId?: string | null;
  query?: string | null;
  decision?: string | null;
}): ResolvedMemoryTopic {
  const candidates = [input.id, input.dataId]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter(Boolean);

  for (const cid of candidates) {
    if (cid in CANONICAL_TOPICS) {
      return { topicKey: `topic:${cid}`, ...CANONICAL_TOPICS[cid] };
    }
    if (cid.startsWith("topic:") && cid.slice(6) in CANONICAL_TOPICS) {
      const k = cid.slice(6);
      return { topicKey: `topic:${k}`, ...CANONICAL_TOPICS[k] };
    }
    if (cid.startsWith("template:") && cid.slice(9) in TEMPLATE_TOPIC_TITLES) {
      const tk = cid.slice(9);
      return {
        topicKey: `template:${tk}`,
        canonicalId: tk,
        titleZh: TEMPLATE_TOPIC_TITLES[tk].zh,
        titleEn: TEMPLATE_TOPIC_TITLES[tk].en,
        isPresetExample: false,
        sandboxId: null,
        flagshipId: null,
        derivativeHintZh: "同类决策衍生问法共用该补充信息",
        derivativeHintEn: "Shared across similar phrasing of this decision",
      };
    }
  }

  let rawText = (input.query || input.decision || "").trim();
  if (!rawText && candidates[0]) {
    rawText = candidates[0].replace(/^(?:search:|custom:)/, "").trim();
  }
  const normalized = normalizeArchiveQuery(rawText);
  if (normalized) {
    const presetRoute = matchPresetSandboxRoute(normalized);
    if (presetRoute && presetRoute.startsWith("/xray/")) {
      const id = presetRoute.slice("/xray/".length);
      if (id in CANONICAL_TOPICS) {
        return { topicKey: `topic:${id}`, ...CANONICAL_TOPICS[id] };
      }
    }
    const cls = classifyDecisionForCheckup(normalized);
    if (cls.flagshipId && cls.flagshipId in CANONICAL_TOPICS) {
      return { topicKey: `topic:${cls.flagshipId}`, ...CANONICAL_TOPICS[cls.flagshipId] };
    }
    if (cls.via === "main-site-only") {
      const id = /熬夜|通宵|睡眠|补觉|作息|几点睡/.test(normalized.toLowerCase())
        ? "stay_up_late_2026"
        : "ai_coding_2026";
      return { topicKey: `topic:${id}`, ...CANONICAL_TOPICS[id] };
    }
    if (cls.templateId && cls.templateId in TEMPLATE_TOPIC_TITLES) {
      return {
        topicKey: `template:${cls.templateId}`,
        canonicalId: cls.templateId,
        titleZh: TEMPLATE_TOPIC_TITLES[cls.templateId].zh,
        titleEn: TEMPLATE_TOPIC_TITLES[cls.templateId].en,
        isPresetExample: false,
        sandboxId: null,
        flagshipId: null,
        derivativeHintZh: "同类决策衍生问法共用该补充信息",
        derivativeHintEn: "Shared across similar phrasing of this decision",
      };
    }
    return {
      topicKey: `custom:${normalized.toLowerCase()}`,
      canonicalId: null,
      titleZh: normalized,
      titleEn: normalized,
      isPresetExample: false,
      sandboxId: null,
      flagshipId: null,
      derivativeHintZh: "仅作用于此具体问题及其在筛选与推演之间的互通",
      derivativeHintEn: "Scoped to this question across Suggestion Filter and Decision Rehearsal",
    };
  }

  return { topicKey: "topic:kaoyan_2026", ...CANONICAL_TOPICS.kaoyan_2026 };
}

export function getImportOnExampleDefault(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(LOCAL_MEMORY_PREFS_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<LocalMemoryPrefs> | null;
    if (parsed && typeof parsed.importOnExample === "boolean") {
      return parsed.importOnExample;
    }
    return true;
  } catch {
    return true;
  }
}

export function setImportOnExampleDefault(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_MEMORY_PREFS_KEY,
      JSON.stringify({ importOnExample: Boolean(enabled) }),
    );
  } catch {
    // ignore quota error
  }
  dispatchMemoryEvent();
}

export function readLocalTopicMemories(): LocalTopicMemory[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_TOPIC_MEMORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const list: LocalTopicMemory[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as Partial<LocalTopicMemory> | null;
      if (
        !item ||
        typeof item.topicKey !== "string" ||
        !item.topicKey.trim() ||
        typeof item.title !== "string" ||
        typeof item.noteText !== "string"
      ) {
        continue;
      }
      const noteText = cleanNoteText(item.noteText);
      const links = sanitizeTopicLinks(item.links);
      if (!noteText && links.length === 0) continue;
      list.push({
        topicKey: item.topicKey,
        title: item.title.slice(0, 200),
        ...(typeof item.titleEn === "string" ? { titleEn: item.titleEn.slice(0, 200) } : {}),
        noteText,
        ...(links.length > 0 ? { links } : {}),
        userEdited: Boolean(item.userEdited),
        updatedAt: typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
      });
    }
    list.sort((a, b) => b.updatedAt - a.updatedAt);
    return list.slice(0, MAX_TOPIC_MEMORIES);
  } catch {
    return [];
  }
}

function persistLocalTopicMemories(list: LocalTopicMemory[]): void {
  if (typeof window === "undefined") return;
  try {
    const next = list
      .filter((item) => cleanNoteText(item.noteText).length > 0 || sanitizeTopicLinks(item.links).length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_TOPIC_MEMORIES);
    window.localStorage.setItem(LOCAL_TOPIC_MEMORIES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }
  dispatchMemoryEvent();
}

export function findTopicArchives(topicKey: string): LocalXRayArchive[] {
  const all = readXRayArchives();
  return all.filter((item) => {
    const resolved = resolveMemoryTopic({
      id: item.entryType === "pre-mortem" ? item.dataId : item.id,
      dataId: item.dataId,
      query: item.query || item.title,
      decision: item.title,
    });
    return resolved.topicKey === topicKey;
  });
}

export function deriveTopicMemorySummary(topicKey: string, isEn = false): string {
  const archives = findTopicArchives(topicKey);
  if (archives.length === 0) return "";
  const lines: string[] = [];
  const xrayItems = archives.filter((a) => a.entryType !== "pre-mortem");
  const pmItems = archives.filter((a) => a.entryType === "pre-mortem");

  const seenStatements = new Set<string>();
  const conditionParts: string[] = [];
  const statementParts: string[] = [];

  for (const a of xrayItems) {
    if (a.hasCustomConditions && a.conditionSummary) {
      conditionParts.push(a.conditionSummary);
    }
    for (const st of a.personalStatements ?? []) {
      const txt = st.text.trim();
      if (txt && !seenStatements.has(txt)) {
        seenStatements.add(txt);
        statementParts.push(txt);
      }
    }
    if (conditionParts.length >= 1 && statementParts.length >= 4) break;
  }

  if (conditionParts[0]) {
    lines.push(
      isEn
        ? `Suggestion Filter conditions: ${conditionParts[0]}`
        : `建议筛选已选条件：${conditionParts[0]}`,
    );
  }
  if (statementParts.length > 0) {
    lines.push(
      isEn
        ? `Your notes: ${statementParts.slice(0, 4).join("; ")}`
        : `个人补充自述：${statementParts.slice(0, 4).join("；")}`,
    );
  }

  const latestPm = pmItems[0];
  if (latestPm) {
    const fp = latestPm.preMortemSnapshot?.completion?.firstPart;
    const qaParts = (fp?.selections ?? [])
      .map((s) => (s.option ? s.option.trim() : ""))
      .filter(Boolean);
    const branch = fp?.chosenBranchLabel || "";
    const pmTextParts: string[] = [];
    if (qaParts.length > 0) pmTextParts.push(qaParts.join("；"));
    if (branch) pmTextParts.push(isEn ? `chosen path: ${branch}` : `已推演路线「${branch}」`);
    if (pmTextParts.length > 0) {
      lines.push(
        isEn
          ? `Decision Rehearsal: ${pmTextParts.join(" · ")}`
          : `决策推演记录：${pmTextParts.join(" · ")}`,
      );
    }
  }

  return lines.join("\n").slice(0, MAX_NOTE_LENGTH);
}

export function syncArchiveToTopicMemory(entry: LocalXRayArchive): void {
  if (typeof window === "undefined") return;
  const topic = resolveMemoryTopic({
    id: entry.entryType === "pre-mortem" ? entry.dataId : entry.id,
    dataId: entry.dataId,
    query: entry.query || entry.title,
    decision: entry.title,
  });
  if (isTopicMemorySuppressed(topic.topicKey)) return;
  const list = readLocalTopicMemories();
  const existing = list.find((item) => item.topicKey === topic.topicKey);
  if (existing?.userEdited) return;

  const derived = deriveTopicMemorySummary(topic.topicKey, false);
  if (!derived) return;

  const updated: LocalTopicMemory = {
    topicKey: topic.topicKey,
    title: topic.titleZh,
    titleEn: topic.titleEn,
    noteText: derived,
    ...(existing?.links?.length ? { links: existing.links } : {}),
    userEdited: false,
    updatedAt: Date.now(),
  };
  persistLocalTopicMemories([
    updated,
    ...list.filter((item) => item.topicKey !== topic.topicKey),
  ]);
}

export function syncCheckupAnswersToTopicMemory(params: {
  decision: string;
  flagshipId?: string | null;
  selections: ReadonlyArray<{ option?: string }>;
  chosenBranchLabel?: string;
  isEn?: boolean;
}): void {
  if (typeof window === "undefined") return;
  const topic = resolveMemoryTopic({
    id: params.flagshipId ?? undefined,
    dataId: params.flagshipId ?? undefined,
    decision: params.decision,
  });
  setTopicSuppressed(topic.topicKey, false);
  const list = readLocalTopicMemories();
  const existing = list.find((item) => item.topicKey === topic.topicKey);
  if (existing?.userEdited) return;

  const answers = params.selections.map((s) => (s.option || "").trim()).filter(Boolean);
  if (answers.length === 0 && !params.chosenBranchLabel) return;
  const derivedXRay = deriveTopicMemorySummary(topic.topicKey, Boolean(params.isEn));
  const checkupLine = params.isEn
    ? `Decision Rehearsal: ${answers.join("; ")}${params.chosenBranchLabel ? ` · path: ${params.chosenBranchLabel}` : ""}`
    : `决策推演记录：${answers.join("；")}${params.chosenBranchLabel ? ` · 已选路线「${params.chosenBranchLabel}」` : ""}`;

  const mergedLines = [
    ...derivedXRay
      .split("\n")
      .filter((line) => line && !line.startsWith("决策推演记录：") && !line.startsWith("Decision Rehearsal:")),
    checkupLine,
  ].join("\n");

  persistLocalTopicMemories([
    {
      topicKey: topic.topicKey,
      title: topic.titleZh,
      titleEn: topic.titleEn,
      noteText: cleanNoteText(mergedLines),
      ...(existing?.links?.length ? { links: existing.links } : {}),
      userEdited: false,
      updatedAt: Date.now(),
    },
    ...list.filter((item) => item.topicKey !== topic.topicKey),
  ]);
}

export function readTopicMemory(topicKey: string): LocalTopicMemory | null {
  const list = readLocalTopicMemories();
  return list.find((item) => item.topicKey === topicKey) ?? null;
}

export function saveManualTopicMemory(params: {
  topic: ResolvedMemoryTopic;
  noteText: string;
  links?: readonly PersonalLinkDigest[];
}): LocalTopicMemory | null {
  const cleaned = cleanNoteText(params.noteText);
  const list = readLocalTopicMemories();
  const existing = list.find((item) => item.topicKey === params.topic.topicKey);
  const nextLinks =
    params.links !== undefined
      ? sanitizeTopicLinks(params.links)
      : sanitizeTopicLinks(existing?.links);
  if (!cleaned && nextLinks.length === 0) {
    setTopicSuppressed(params.topic.topicKey, true);
    persistLocalTopicMemories(list.filter((item) => item.topicKey !== params.topic.topicKey));
    return null;
  }
  setTopicSuppressed(params.topic.topicKey, false);
  const saved: LocalTopicMemory = {
    topicKey: params.topic.topicKey,
    title: params.topic.titleZh,
    titleEn: params.topic.titleEn,
    noteText: cleaned,
    ...(nextLinks.length > 0 ? { links: nextLinks } : {}),
    userEdited: true,
    updatedAt: Date.now(),
  };
  persistLocalTopicMemories([
    saved,
    ...list.filter((item) => item.topicKey !== params.topic.topicKey),
  ]);
  return saved;
}

export function saveDraftSupplementForQuestion(params: {
  question: string;
  noteText: string;
  links?: readonly PersonalLinkDigest[];
}): LocalTopicMemory | null {
  const q = params.question.trim();
  if (!q) return null;
  const topic = resolveMemoryTopic({ query: q, decision: q });
  const cleaned = cleanNoteText(params.noteText);
  const cleanLinks = sanitizeTopicLinks(params.links ?? []);
  if (!cleaned && cleanLinks.length === 0) return null;
  return saveManualTopicMemory({ topic, noteText: cleaned, links: cleanLinks });
}

export function readQuestionSupplementDraft(params: {
  id?: string | null;
  dataId?: string | null;
  query?: string | null;
  decision?: string | null;
}): {
  topic: ResolvedMemoryTopic;
  noteText: string;
  links: PersonalLinkDigest[];
  signature: string;
  hasManual: boolean;
} {
  const topic = resolveMemoryTopic(params);
  if (isTopicMemorySuppressed(topic.topicKey)) {
    return { topic, noteText: "", links: [], signature: "", hasManual: false };
  }
  const saved = readTopicMemory(topic.topicKey);
  const links = sanitizeTopicLinks(saved?.links ?? []);
  const noteText = saved?.userEdited ? saved.noteText : "";
  const hasManual = Boolean(noteText.trim() || links.length > 0);
  return {
    topic,
    noteText,
    links,
    signature: formatSupplementSignature(saved?.noteText ?? "", links),
    hasManual,
  };
}

export function saveQuestionSupplementDraft(params: {
  id?: string | null;
  dataId?: string | null;
  query?: string | null;
  decision?: string | null;
  noteText: string;
  links?: readonly PersonalLinkDigest[];
}): LocalTopicMemory | null {
  const topic = resolveMemoryTopic(params);
  const cleaned = cleanNoteText(params.noteText);
  const cleanLinks = sanitizeTopicLinks(params.links ?? []);
  const existing = readTopicMemory(topic.topicKey);
  if (!cleaned && cleanLinks.length === 0) {
    if (existing?.userEdited || (existing?.links?.length ?? 0) > 0) {
      return saveManualTopicMemory({ topic, noteText: "", links: [] });
    }
    return null;
  }
  return saveManualTopicMemory({ topic, noteText: cleaned, links: cleanLinks });
}

export function readSupplementPayloadForQuestion(params: {
  id?: string | null;
  dataId?: string | null;
  query?: string | null;
  decision?: string | null;
}): {
  topicKey: string;
  noteText: string;
  links: PersonalLinkDigest[];
  signature: string;
} {
  const topic = resolveMemoryTopic(params);
  if (isTopicMemorySuppressed(topic.topicKey)) {
    return { topicKey: topic.topicKey, noteText: "", links: [], signature: "" };
  }
  const saved = readTopicMemory(topic.topicKey);
  const noteText = saved?.noteText ?? "";
  const links = sanitizeTopicLinks(saved?.links ?? []);
  return {
    topicKey: topic.topicKey,
    noteText,
    links,
    signature: formatSupplementSignature(noteText, links),
  };
}

export function regenerateTopicMemoryFromArchives(
  topic: ResolvedMemoryTopic,
  isEn = false,
): LocalTopicMemory | null {
  setTopicSuppressed(topic.topicKey, false);
  const derived = deriveTopicMemorySummary(topic.topicKey, isEn);
  const list = readLocalTopicMemories().filter((item) => item.topicKey !== topic.topicKey);
  if (!derived) {
    persistLocalTopicMemories(list);
    return null;
  }
  const saved: LocalTopicMemory = {
    topicKey: topic.topicKey,
    title: topic.titleZh,
    titleEn: topic.titleEn,
    noteText: derived,
    userEdited: false,
    updatedAt: Date.now(),
  };
  persistLocalTopicMemories([saved, ...list]);
  return saved;
}

export function clearTopicMemory(topicKey: string): void {
  if (typeof window === "undefined") return;
  setTopicSuppressed(topicKey, true);
  const next = readLocalTopicMemories().filter((item) => item.topicKey !== topicKey);
  persistLocalTopicMemories(next);
  const clearedScopes = new Set<string>();
  for (const arch of findTopicArchives(topicKey)) {
    if (arch.entryType !== "pre-mortem" && arch.selectionSchema) {
      const scopeId = personalScopeKey(arch.id, arch.selectionSchema);
      if (!clearedScopes.has(scopeId)) {
        clearedScopes.add(scopeId);
        void clearPersonalInput(scopeId).catch(() => {});
      }
    }
  }
}

export function listTopicMemoryEntries(params?: {
  activeTitle?: string;
  activeId?: string;
  isEn?: boolean;
}): Array<{
  topic: ResolvedMemoryTopic;
  memory: LocalTopicMemory | null;
  derivedPreview: string;
  isActive: boolean;
}> {
  const isEn = Boolean(params?.isEn);
  const saved = readLocalTopicMemories();
  const seen = new Set<string>();
  const out: Array<{
    topic: ResolvedMemoryTopic;
    memory: LocalTopicMemory | null;
    derivedPreview: string;
    isActive: boolean;
  }> = [];

  const activeTopic =
    params?.activeTitle || params?.activeId
      ? resolveMemoryTopic({
          id: params.activeId,
          dataId: params.activeId,
          query: params.activeTitle,
          decision: params.activeTitle,
        })
      : null;

  const pushTopic = (topic: ResolvedMemoryTopic, isActive = false) => {
    if (seen.has(topic.topicKey)) return;
    seen.add(topic.topicKey);
    const savedItem = saved.find((m) => m.topicKey === topic.topicKey) ?? null;
    const derivedPreview = isTopicMemorySuppressed(topic.topicKey)
      ? ""
      : deriveTopicMemorySummary(topic.topicKey, isEn);
    out.push({ topic, memory: savedItem, derivedPreview, isActive });
  };

  if (activeTopic) pushTopic(activeTopic, true);
  for (const m of saved) {
    const resolved = resolveMemoryTopic({
      id: m.topicKey,
      query: m.title,
      decision: m.title,
    });
    pushTopic(resolved, activeTopic?.topicKey === resolved.topicKey);
  }
  for (const presetId of EXAMPLE_ORDER) {
    pushTopic(
      { topicKey: `topic:${presetId}`, ...CANONICAL_TOPICS[presetId] },
      activeTopic?.topicKey === `topic:${presetId}`,
    );
  }
  return out;
}

export interface ImportedSandboxMemory {
  topic: ResolvedMemoryTopic;
  noteText: string;
  links: PersonalLinkDigest[];
  supplementSignature: string;
  selections: ConditionSelectionMap;
  personalOrigins: Record<string, PersonalIntent>;
  personalStatements: PersonalStatement[];
  personalClearSlots: string[];
  mappedSummaries: string[];
}

function buildStatementFromNote(topicKey: string, noteText: string): PersonalStatement {
  return {
    id: `local-mem:${topicKey}`,
    sliderId: "local_memory",
    text: noteText,
    intent: "actual",
  };
}

/**
 * 在「建议筛选」进入示例或同题衍生问题时，自动加载匹配的本地记忆（含手动编辑段落及同题记录）。
 */
export function loadTopicMemoryForSandbox(params: {
  archiveId: string;
  dataId: string;
  query?: string;
  activeData: XRaySandboxData;
  existingExactArchive: LocalXRayArchive | null;
  locale: Locale;
}): ImportedSandboxMemory | null {
  const { archiveId, dataId, query, activeData, existingExactArchive, locale } = params;
  const topic = resolveMemoryTopic({
    id: archiveId,
    dataId,
    query: query || activeData.title,
    decision: activeData.title,
  });
  const isPreset = isPresetSandboxId(dataId) || topic.isPresetExample;
  if (isTopicMemorySuppressed(topic.topicKey)) return null;
  if (isPreset && !getImportOnExampleDefault()) return null;
  const importAllowed = !isPreset || getImportOnExampleDefault();
  if (!importAllowed && !existingExactArchive) return null;

  const manualMem = readTopicMemory(topic.topicKey);
  const manualText = manualMem?.userEdited ? manualMem.noteText : "";
  const topicLinks = sanitizeTopicLinks(manualMem?.links ?? []);
  const siblingArchives = findTopicArchives(topic.topicKey);
  const bestSiblingXRay =
    existingExactArchive ??
    siblingArchives.find(
      (a) =>
        a.entryType !== "pre-mortem" &&
        (Boolean(a.hasCustomConditions) || Boolean(a.personalStatements?.length)),
    ) ??
    null;

  const schema = conditionSchemaKey(activeData.sliders);
  let selections = buildDefaultSelections(activeData.sliders);
  let personalOrigins: Record<string, PersonalIntent> = {};
  let personalStatements: PersonalStatement[] = [];
  let personalClearSlots: string[] = [];
  const mappedSummaries: string[] = [];

  if (bestSiblingXRay) {
    const canApplyDirect =
      !bestSiblingXRay.isLiveSearch
        ? !isPreset && bestSiblingXRay.dataId === activeData.id
          ? true
          : bestSiblingXRay.selectionSchema === undefined || bestSiblingXRay.selectionSchema === schema
        : bestSiblingXRay.selectionSchema === schema;

    if (canApplyDirect) {
      selections = sanitizeSelectionsForSliders(activeData.sliders, bestSiblingXRay.selections);
      personalOrigins = { ...(bestSiblingXRay.personalOrigins ?? {}) };
      personalStatements = [...(bestSiblingXRay.personalStatements ?? [])];
      personalClearSlots = [...(bestSiblingXRay.personalClearSlots ?? [])];
    } else {
      const ctx = buildXRayContextFromArchive(bestSiblingXRay, locale === "en" ? "en" : "zh");
      if (ctx) {
        const mapped = mapRehearsalContextToSandboxSelections(
          {
            ctxId: ctx.xctxId,
            createdAt: ctx.createdAt,
            decision: ctx.decision,
            flagshipId: topic.flagshipId,
            q1Prompt: "",
            q1Option: "",
            q1Polarity: null,
            q2Prompt: "",
            q2Option: "",
            q2Polarity: null,
            exposedRisks: [],
            openBlindSpots: [],
            coveredCount: 0,
            totalCount: 0,
            filterMemory: toCheckupImportedXRayMemory(ctx),
          },
          activeData.id,
          activeData.sliders,
        );
        selections = mapped.selections;
        mappedSummaries.push(...mapped.mappedSummaries);
        personalStatements = [...(bestSiblingXRay.personalStatements ?? [])];
      }
    }
  }

  for (let i = 0; i < activeData.sliders.length; i++) {
    const s: XRaySlider = activeData.sliders[i];
    const kind = getSliderKind(s);
    const val = kind === "choice" ? getChoiceSelection(s, selections) : getRangeSelection(s, selections);
    if (isCustomConditionLevel(val)) {
      const msg = `${s.shortLabel}：✦ ${val.label}`;
      if (!mappedSummaries.includes(msg)) mappedSummaries.push(msg);
    } else if (Array.isArray(val) && val.length > 0) {
      const msg = `${s.shortLabel}：${val.map((lvl) => s.levels[lvl]).join(" / ")}`;
      if (!mappedSummaries.includes(msg)) mappedSummaries.push(msg);
    } else if (typeof val === "number") {
      const msg = `${s.shortLabel}：${s.levels[val]}`;
      if (!mappedSummaries.includes(msg)) mappedSummaries.push(msg);
    }
  }

  const linkStatements = buildLinkStatements(topic.topicKey, topicLinks);
  if (manualText || linkStatements.length > 0) {
    const manualList = manualText ? [buildStatementFromNote(topic.topicKey, manualText)] : [];
    personalStatements = [
      ...manualList,
      ...linkStatements,
      ...personalStatements.filter(
        (s) => s.id !== `local-mem:${topic.topicKey}` && !s.id.startsWith(`link:${topic.topicKey}:`),
      ),
    ].slice(0, 32);
  }

  const effectiveNote =
    manualText ||
    manualMem?.noteText ||
    deriveTopicMemorySummary(topic.topicKey, locale === "en");

  const hasImportedFromOutside =
    Boolean(manualText) ||
    topicLinks.length > 0 ||
    Boolean(bestSiblingXRay && bestSiblingXRay.id !== archiveId) ||
    siblingArchives.some((a) => a.entryType === "pre-mortem");

  if (!hasImportedFromOutside && !existingExactArchive) {
    return null;
  }

  if (!effectiveNote && topicLinks.length === 0 && mappedSummaries.length === 0 && personalStatements.length === 0) {
    return null;
  }

  return {
    topic,
    noteText: effectiveNote,
    links: topicLinks,
    supplementSignature: formatSupplementSignature(effectiveNote, topicLinks),
    selections,
    personalOrigins,
    personalStatements,
    personalClearSlots,
    mappedSummaries,
  };
}

/**
 * 在「决策推演」点击示例卡片或输入衍生问题时，默认查找并导入匹配的本地记忆（含手动编辑与建议筛选记录）。
 */
export function loadTopicMemoryForRehearsal(params: {
  decision: string;
  pickedId: string | null;
  locale: "zh" | "en";
}): XRayToRehearsalContext | null {
  const { decision, pickedId, locale } = params;
  if (pickedId && !getImportOnExampleDefault()) {
    return null;
  }
  const topic = resolveMemoryTopic({
    id: pickedId ?? undefined,
    dataId: pickedId ?? undefined,
    decision,
    query: decision,
  });

  const savedMem = readTopicMemory(topic.topicKey);
  const topicLinks = sanitizeTopicLinks(savedMem?.links ?? []);
  const archives = findTopicArchives(topic.topicKey);
  const bestXRay =
    archives.find(
      (a) =>
        a.entryType !== "pre-mortem" &&
        (Boolean(a.hasCustomConditions) || Boolean(a.personalStatements?.length)),
    ) ?? null;

  let baseCtx = bestXRay ? buildXRayContextFromArchive(bestXRay, locale) : null;
  const noteText =
    savedMem?.noteText ||
    deriveTopicMemorySummary(topic.topicKey, locale === "en");
  const linksSummary = formatPersonalLinksSummary(topicLinks, locale === "en");
  const effectiveSummaryText = [noteText, linksSummary].filter(Boolean).join("\n");

  if (!baseCtx && !effectiveSummaryText) {
    return null;
  }

  const manualText = savedMem?.userEdited ? savedMem.noteText : noteText;
  if (isTopicMemorySuppressed(topic.topicKey)) return null;
  const memStmt = manualText ? buildStatementFromNote(topic.topicKey, manualText) : null;
  const linkStmts = buildLinkStatements(topic.topicKey, topicLinks);
  const allCustomStmts = [...(memStmt ? [memStmt] : []), ...linkStmts];
  const presetData =
    topic.sandboxId && isPresetSandboxId(topic.sandboxId)
      ? getLocalizedPresetData(topic.sandboxId, locale)
      : null;
  const sandboxId = topic.flagshipId || topic.sandboxId || topic.topicKey;
  const defaultScopeId = personalScopeKey(
    sandboxId,
    presetData ? conditionSchemaKey(presetData.sliders) : topic.topicKey,
  );

  if (!baseCtx) {
    return {
      scopeId: defaultScopeId,
      statements: allCustomStmts,
      clearSlots: [],
      originalQuestion: decision || (locale === "en" ? topic.titleEn : topic.titleZh),
      xctxId: `mem_${topic.topicKey.replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now().toString(36)}`,
      createdAt: Date.now(),
      decision: decision || (locale === "en" ? topic.titleEn : topic.titleZh),
      sandboxId,
      isLiveSearch: false,
      conditionSummary: effectiveSummaryText,
      items: [],
      fitCount: 0,
      conflictCount: 0,
      blindSpotTitles: [],
      q1Polarity: null,
      q2Polarity: null,
    };
  }

  const customIds = new Set(allCustomStmts.map((s) => s.id));
  const mergedStatements = allCustomStmts.length > 0
    ? [
        ...allCustomStmts,
        ...(baseCtx.statements ?? []).filter((s) => !customIds.has(s.id)),
      ].slice(0, 32)
    : baseCtx.statements;

  const combinedSummary = savedMem?.userEdited
    ? effectiveSummaryText
    : effectiveSummaryText && baseCtx.conditionSummary && effectiveSummaryText !== baseCtx.conditionSummary
      ? `${baseCtx.conditionSummary}\n${effectiveSummaryText}`
      : effectiveSummaryText || baseCtx.conditionSummary;

  return {
    ...baseCtx,
    statements: mergedStatements,
    ...(combinedSummary ? { conditionSummary: combinedSummary } : {}),
  };
}

export function listCombinedImportableMemories(
  locale: "zh" | "en",
  maxItems = 4,
): XRayToRehearsalContext[] {
  const out: XRayToRehearsalContext[] = [];
  const seenKeys = new Set<string>();

  for (const mem of readLocalTopicMemories()) {
    const topic = resolveMemoryTopic({ id: mem.topicKey, query: mem.title, decision: mem.title });
    if (seenKeys.has(topic.topicKey)) continue;
    const ctx = loadTopicMemoryForRehearsal({
      decision: locale === "en" && topic.titleEn ? topic.titleEn : topic.titleZh,
      pickedId: topic.flagshipId ?? topic.canonicalId,
      locale,
    });
    if (ctx) {
      seenKeys.add(topic.topicKey);
      out.push(ctx);
    }
    if (out.length >= maxItems) break;
  }

  for (const arch of readXRayArchives()) {
    if (out.length >= maxItems) break;
    if (arch.entryType === "pre-mortem") continue;
    const topic = resolveMemoryTopic({ id: arch.id, dataId: arch.dataId, query: arch.query || arch.title });
    if (seenKeys.has(topic.topicKey)) continue;
    if (!arch.hasCustomConditions && !(arch.personalStatements?.length)) continue;
    const ctx = buildXRayContextFromArchive(arch, locale);
    if (ctx) {
      seenKeys.add(topic.topicKey);
      out.push(ctx);
    }
  }

  return out;
}
