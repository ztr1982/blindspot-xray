"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepKanshanHistory } from "../../lib/kanshan-conversation";
import { conditionSetupProgress } from "./xray-condition-setup";
import { useLocale } from "@/components/i18n";
import { InlineAiWait } from "./InlineAiWait";
import { KanshanXRaySpot, type KanshanXRayMood } from "./KanshanXRaySpot";
import type { PersonalLinkDigest } from "./local-memory-store";
import { PersonalSupplementDrawer } from "./PersonalSupplementDrawer";
import {
  evaluateAnswerFreshness,
  isZhihuColumn,
  resolveCommentNuance,
  resolvePromoCue,
} from "./xray-source-signals";
import {
  buildConditionVerdictSummary,
  getChoiceSelection,
  getRangeSelection,
  getSliderKind,
  isCustomConditionLevel,
} from "./xray-engine";
import type {
  ConditionSelectionMap,
  CustomConditionLevel,
  EvaluatedRequirement,
  ForceFieldEvaluation,
  SliderLevel,
  StanceTone,
  TippingPoint,
  XRayQuestionMode,
  XRaySlider,
  XRayStanceOption,
} from "./xray-types";

interface ForceFieldBoardProps {
  onPersonalStatement?: (sliderId: string, text: string) => void;
  onClearPersonalStatements?: (sliderId: string) => void;
  questionTitle: string;
  sliders: XRaySlider[];
  questionMode?: XRayQuestionMode;
  stances?: XRayStanceOption[];
  selections: ConditionSelectionMap;
  evaluation: ForceFieldEvaluation;
  selectedNodeId: string | null;
  onChangeLevel: (sliderId: string, level: SliderLevel | null) => void;
  onToggleChoice: (sliderId: string, level: SliderLevel) => void;
  onApplyCustomCondition: (
    sliderId: string,
    custom: CustomConditionLevel | null,
  ) => void;
  onApplyTippingPoint: (tippingPoint: TippingPoint) => void;
  onSelectNode: (nodeId: string) => void;
  /** 议题是否强时效（缺省按普通题处理） */
  isFastMoving?: boolean;
  /** 时效判断参照时间（秒） */
  referenceNowSec?: number;
  setupMode?: boolean;
  onCompleteSetup?: () => void;
  onLaunchRehearsal?: () => void;
  personalMemoryNote?: string;
  supplementNote?: string;
  supplementLinks?: PersonalLinkDigest[];
  onChangeSupplementNote?: (nextNote: string) => void;
  onChangeSupplementLinks?: (nextLinks: PersonalLinkDigest[]) => void;
  onBlurSupplementNote?: () => void;
  onSaveSupplement?: () => void;
  supplementSaveStatus?: "idle" | "saved";
  onOpenSupplementModal?: () => void;
  supplementLiveBanner?: React.ReactNode;
  hidePromo?: boolean;
  hideOlder?: boolean;
  onToggleHidePromo?: () => void;
  onToggleHideOlder?: () => void;
  sourceFilterStats?: {
    hiddenPromoCount: number;
    hiddenOlderCount: number;
    replenishedOlderCount: number;
    replenishedPromoCount: number;
  };
}

function getVoteDotSize(
  votes: number | null,
  isEn: boolean,
): { size: number; label: string; neutral: boolean } {
  if (votes === null) {
    return { size: 8, label: isEn ? "Zhihu Answer" : "知乎回答", neutral: true };
  }
  const label = isEn
    ? votes >= 1000
      ? `${(votes / 1000).toFixed(1)}k upvotes`
      : `${votes.toLocaleString("en-US")} ${votes === 1 ? "upvote" : "upvotes"}`
    : votes >= 10000
      ? `${(votes / 10000).toFixed(1)} 万赞同`
      : `${votes.toLocaleString("zh-CN")} 赞同`;

  if (votes >= 10000) return { size: 12, label, neutral: false };
  if (votes >= 4000) return { size: 10, label, neutral: false };
  if (votes >= 1000) return { size: 8.5, label, neutral: false };
  return { size: 7, label, neutral: false };
}

function getStanceVisual(tone: StanceTone): {
  pillClass: string;
  barClass: string;
  dotClass: string;
  textClass: string;
} {
  if (tone === "positive" || tone === "option_a") {
    return {
      pillClass: "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]",
      barClass: "bg-[#0066FF]",
      dotClass: "bg-[#0066FF]",
      textClass: "text-[#0066FF]",
    };
  }
  if (tone === "caution" || tone === "option_b") {
    return {
      pillClass: "border border-amber-400/50 bg-amber-50 text-amber-800",
      barClass: "bg-amber-600",
      dotClass: "bg-amber-600",
      textClass: "text-amber-800",
    };
  }
  if (tone === "option_c") {
    return {
      pillClass: "border border-violet-400/50 bg-violet-50 text-violet-800",
      barClass: "bg-violet-600",
      dotClass: "bg-violet-600",
      textClass: "text-violet-800",
    };
  }
  if (tone === "option_d") {
    return {
      pillClass: "border border-cyan-400/50 bg-cyan-50 text-cyan-800",
      barClass: "bg-cyan-600",
      dotClass: "bg-cyan-600",
      textClass: "text-cyan-800",
    };
  }
  if (tone === "option_e") {
    return {
      pillClass: "border border-indigo-400/50 bg-indigo-50 text-indigo-800",
      barClass: "bg-indigo-600",
      dotClass: "bg-indigo-600",
      textClass: "text-indigo-800",
    };
  }
  return {
    pillClass: "border border-slate-300/80 bg-slate-100 text-slate-700",
    barClass: "bg-slate-500",
    dotClass: "bg-slate-500",
    textClass: "text-slate-700",
  };
}

function compactLevelLabel(label: string, isEn: boolean): string {
  const trimmed = label.trim().replace(/(?:\s*元(?:\/月)?)$/, "");
  if (isEn) {
    return trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed;
  }
  return trimmed.length > 9 ? `${trimmed.slice(0, 8)}…` : trimmed;
}

// R2 非线性加速发牌延迟（前慢后快，落定后自然呼吸）
function calcDealDelayMs(idx: number, total: number): number {
  if (total <= 1) return 80;
  const t = idx / (total - 1);
  return Math.round(80 + (1 - Math.pow(1 - t, 1.55)) * 220);
}

// 棋盘观点卡精炼短标题（32 条旗舰回答映射 + 实时搜索智能子句提炼，消除省略号截断）
const BOARD_CONCISE_CLAIMS: Readonly<Record<string, string>> = {
  // kaoyan_2026
  answer_2098674131663337283: "考研方向与导师已明确，就专心备考",
  answer_2098674131663337283_case2: "没提前打算只因就业难想考研，建议尽早就业",
  answer_2101209289151070468: "科研、高校、大厂与央企，学历是硬门槛",
  answer_2480625928: "数据分析、法律等强专业岗，硕士更占优",
  answer_1977741970: "工作后仍有能力考上的话，建议先工作",
  answer_2102327885138749393: "实操类专业，项目经验比学历更值钱",
  answer_2060350543772623189: "运营、销售等重作品岗位，有机会先就业",
  answer_2099952513378271898: "两条路都行，但选前想清、不拿另一条当退路",
  answer_2103097272439522343: "读研走学术逻辑，工作直接进商业逻辑",
  // city_tier_2026
  answer_2019540255070532576: "冲顶级平台与履历，北上深仍是最强选择",
  answer_2014700294022374992: "选城市本质是评估家庭能给的初始资本",
  answer_1976249604749144873: "一线能见识最前沿的科技、服务与产品",
  article_87476878: "市里买小房加编制，挣钱少但很有安全感",
  answer_2054871612281861025: "短期看性价比，肯定是回家乡工作好",
  answer_2012103331338798308: "在一线是一个人扛，在二线身后有一家人",
  answer_2016940448736911835: "先去一线攒经验再回二线，或直奔强二线",
  answer_2070069158331541337: "顺着产业布局选城市，行业在哪通道就在哪",
  // ai_coding_2026
  answer_1988198978869819382: "日常 90% 用 Cursor，大重构上 Claude Code",
  answer_2052718681436823853: "不绑单一生态，哪个模型好用就切哪个",
  answer_2006346807849026789: "Claude Code 强在大模型与终端工具都很顶",
  article_1997265112491398234: "Claude Code 超长上下文，适合大型复杂系统",
  answer_2091539553907750302: "盯每行改代码选 IDE，整活派发只验收选终端",
  article_2059313915301991562: "国产免费工具额度，对个人开发者已够用",
  answer_2072134927068542294: "1 个主力工具配 1 个 Agent，够绝大多数人用",
  article_2055209352345212829: "Trae 让国内开发者不用折腾网络直接写代码",
  // stay_up_late_2026
  answer_2008742984078861185: "熬夜后别一口气睡到下午，会打乱节律",
  answer_2096248721071724371: "次日尽量按时起床，中午小憩 15–20 分钟",
  answer_2024754837217100714: "别喝浓茶咖啡，优先温水、蜂蜜或电解质水",
  answer_3045837781: "熬夜消耗水溶性维生素，可适量补复合维 B",
  answer_2082865923552299005: "睡眠债不是花呗，没法一次补觉还清",
  answer_1878143403: "熬夜很困先小憩 20 分钟，别边打瞌睡边硬撑",
  article_2017532750039639687: "30 分钟午休可急救，帮大脑恢复工作记忆",
  answer_2020915231027654908: "出现心慌胸闷等预警症状，请立刻停止熬夜",
};

function condenseBoardClaim(raw: string, isEn: boolean): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";

  if (isEn) {
    if (cleaned.length <= 72) return cleaned;
    const firstSentence = cleaned.split(/[.;—]/)[0]?.trim() ?? cleaned;
    if (firstSentence.length >= 24 && firstSentence.length <= 76) {
      return firstSentence;
    }
    const words = cleaned.split(" ");
    let out = "";
    for (let i = 0; i < words.length; i++) {
      const next = out ? `${out} ${words[i]}` : words[i];
      if (next.length > 72) break;
      out = next;
    }
    return out.replace(/[,:;—-]+$/, "") || cleaned.slice(0, 72);
  }

  if (cleaned.length <= 22) return cleaned;
  const sentences = cleaned
    .split(/[。！？；]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = 0; i < sentences.length; i++) {
    if (sentences[i].length >= 8 && sentences[i].length <= 22) {
      return sentences[i];
    }
  }
  const clauses = (sentences[0] ?? cleaned)
    .split(/[，、：]/)
    .map((s) => s.trim())
    .filter(Boolean);
  let acc = "";
  for (let i = 0; i < clauses.length; i++) {
    const cand = acc ? `${acc}，${clauses[i]}` : clauses[i];
    if (cand.length > 22) break;
    acc = cand;
  }
  if (acc.length >= 7) return acc;
  return cleaned.slice(0, 22).replace(/[，、：；。！？]+$/, "");
}

function resolveDisplayHeadline(node: {
  shortClaim: string;
  displayClaim?: string;
}): string {
  return node.displayClaim ? node.displayClaim : node.shortClaim;
}

function getBoardCardHeadline(
  node: { id: string; shortClaim: string; displayClaim?: string },
  isEn: boolean,
): string {
  if (!isEn && BOARD_CONCISE_CLAIMS[node.id]) {
    return BOARD_CONCISE_CLAIMS[node.id];
  }
  const base = resolveDisplayHeadline(node);
  return condenseBoardClaim(base, isEn);
}

function formatSliderCurrentHeader(
  slider: XRaySlider,
  selections: ConditionSelectionMap,
  isEn: boolean,
): string {
  const kind = getSliderKind(slider);
  if (kind === "choice") {
    const sel = getChoiceSelection(slider, selections);
    if (isCustomConditionLevel(sel)) {
      return `✦ ${sel.label}`;
    }
    if (sel.length === 0) return isEn ? "Not sure" : "不清楚";
    const labels = sel.slice(0, 2).map((lvl) => slider.levels[lvl]);
    const joined = labels.join("/");
    return sel.length > 2 ? `${joined}+` : joined;
  }
  const sel = getRangeSelection(slider, selections);
  if (sel === null) return isEn ? "Not sure" : "不清楚";
  if (isCustomConditionLevel(sel)) return `✦ ${sel.label}`;
  return slider.levels[sel];
}

function getMatchedChoiceLabels(
  item: ForceFieldEvaluation["evaluatedNodes"][number],
  slidersById: Record<string, XRaySlider>,
): string[] {
  const matched: string[] = [];
  for (let r = 0; r < item.passedRequirements.length; r++) {
    const req = item.passedRequirements[r];
    if (req.kind === "choice" && req.currentChoices && req.currentChoices.length > 0) {
      const choiceSlider = slidersById[req.sliderId];
      for (let c = 0; c < req.currentChoices.length; c++) {
        const lvl = req.currentChoices[c];
        if (req.allowedLevels.indexOf(lvl) !== -1 && choiceSlider) {
          const lbl = choiceSlider.levels[lvl];
          if (matched.indexOf(lbl) === -1) {
            matched.push(lbl);
          }
        }
      }
    }
  }
  return matched;
}

interface MatrixCellDisplay {
  status: "any" | "pass" | "fail";
  badge: string;
  subtext?: string;
  tooltip: string;
}

function formatMatrixCell(
  slider: XRaySlider,
  req: EvaluatedRequirement | undefined,
  isEn: boolean,
): MatrixCellDisplay {
  if (!req || req.unknown) return {
    status: "any", badge: isEn ? "○ Verify" : "○ 待核验",
    tooltip: req?.requirementText || (isEn ? "No verifiable prerequisite extracted" : "尚未抽取到此项可核验前提"),
  };
  if (req.allowedLevels.length === 0 || req.allowedLevels.length >= 4) {
    return {
      status: "any",
      badge: isEn ? "— Any" : "— 不限",
      tooltip: isEn ? "No prerequisite on this dimension" : "该回答未对此项设限",
    };
  }

  const allowed = [...req.allowedLevels].sort((a, b) => a - b);
  const firstLvl = allowed[0];
  const lastLvl = allowed[allowed.length - 1];
  const isContinuous = lastLvl - firstLvl + 1 === allowed.length;
  const isRange = getSliderKind(slider) === "range";

  const firstRaw = slider.levels[firstLvl];
  const lastRaw = slider.levels[lastLvl];
  const firstShort = compactLevelLabel(firstRaw, isEn);
  const lastShort = compactLevelLabel(lastRaw, isEn);

  if (req.passed) {
    let subtext: string;
    if (!isRange || !isContinuous) {
      subtext = allowed.length > 1 ? `${firstShort}…` : firstShort;
    } else if (lastLvl === 3 && firstLvl > 0) {
      subtext = `≥ ${firstShort}`;
    } else if (firstLvl === 0 && lastLvl < 3) {
      subtext = `≤ ${lastShort}`;
    } else if (allowed.length === 1) {
      subtext = firstShort;
    } else {
      subtext = `${firstShort}~${lastShort}`;
    }

    return {
      status: "pass",
      badge: isEn ? "✓ Met" : "✓ 满足",
      subtext,
      tooltip: req.requirementText,
    };
  }

  let failBadge: string;
  if (!isRange || !isContinuous) {
    failBadge = isEn ? `✕ ${firstShort}` : `✕ 需${firstShort}`;
  } else if (lastLvl === 3 && firstLvl > 0) {
    failBadge = isEn ? `✕ ≥ ${firstShort}` : `✕ 需${firstShort}+`;
  } else if (firstLvl === 0 && lastLvl < 3) {
    failBadge = isEn ? `✕ ≤ ${lastShort}` : `✕ 限${lastShort}内`;
  } else if (firstLvl > 0 && lastLvl < 3 && allowed.length >= 2) {
    failBadge = isEn ? `✕ ${firstShort}~${lastShort}` : `✕ 需${firstShort}~${lastShort}`;
  } else if (allowed.length === 1) {
    failBadge = isEn ? `✕ ${firstShort}` : `✕ 需${firstShort}`;
  } else {
    failBadge = isEn ? `✕ ${firstShort}~${lastShort}` : `✕ 需${firstShort}~${lastShort}`;
  }

  return {
    status: "fail",
    badge: failBadge,
    tooltip: req.requirementText,
  };
}

export function ForceFieldBoard({
  questionTitle,
  sliders,
  questionMode,
  stances,
  selections,
  evaluation,
  selectedNodeId,
  onChangeLevel,
  onToggleChoice,
  onApplyCustomCondition,
  onPersonalStatement,
  onClearPersonalStatements,
  onApplyTippingPoint,
  onSelectNode,
  isFastMoving = false,
  referenceNowSec,
  setupMode = false,
  onCompleteSetup,
  onLaunchRehearsal,
  personalMemoryNote,
  supplementNote = "",
  supplementLinks = [],
  onChangeSupplementNote,
  onChangeSupplementLinks,
  onBlurSupplementNote,
  onSaveSupplement,
  supplementSaveStatus = "idle",
  onOpenSupplementModal,
  supplementLiveBanner,
  hidePromo = true,
  hideOlder = true,
  onToggleHidePromo,
  onToggleHideOlder,
  sourceFilterStats,
}: ForceFieldBoardProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const freshnessNowSec = referenceNowSec ?? Math.floor(Date.now() / 1000);
  function freshnessSuffix(editTime: number | null | undefined): string {
    const f = evaluateAnswerFreshness(editTime, isFastMoving, freshnessNowSec);
    if (!f.yearMonth) return "";
    return " · " + (f.isOlder ? "⏱ " : "") + f.yearMonth;
  }
  function freshnessHint(editTime: number | null | undefined): string | undefined {
    const f = evaluateAnswerFreshness(editTime, isFastMoving, freshnessNowSec);
    if (!f.isOlder) return undefined;
    return isEn
      ? "Written a while ago; check for newer changes before relying on it."
      : "该回答写作时间较早，参考前建议先核对近况。";
  }

  const boardRef = useRef<HTMLDivElement | null>(null);
  const conditionPanelRef = useRef<HTMLDivElement | null>(null);
  const setupRectRef = useRef<DOMRect | null>(null);
  const [skippedConditionIds, setSkippedConditionIds] = useState<string[]>([]);
  const askControllersRef = useRef<Record<string, AbortController>>({});
  const setupProgress = conditionSetupProgress(sliders, selections, skippedConditionIds);
  useLayoutEffect(() => {
    const before = setupRectRef.current;
    const panel = conditionPanelRef.current;
    if (setupMode || !before || !panel) return;
    setupRectRef.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const after = panel.getBoundingClientRect();
    if (after.width > 0 && after.height > 0 && typeof panel.animate === "function") {
      panel.animate([
        { transformOrigin: "top left", transform: `translate(${before.left-after.left}px, ${before.top-after.top}px) scale(${before.width/after.width}, ${before.height/after.height})` },
        { transformOrigin: "top left", transform: "none" },
      ], { duration: 560, easing: "cubic-bezier(.2,.75,.2,1)" });
    }
  }, [setupMode]);
  useEffect(() => () => {
    for (const controller of Object.values(askControllersRef.current)) controller.abort();
  }, []);
  function cancelConditionRequest(sliderId: string) {
    askControllersRef.current[sliderId]?.abort();
    delete askControllersRef.current[sliderId];
    setAskLoadingBySlider(prev => ({ ...prev, [sliderId]: false }));
  }
  function markConditionAnswered(sliderId: string) {
    setSkippedConditionIds(ids => ids.filter(id => id !== sliderId));
  }
  function skipCondition(sliderId: string) {
    cancelConditionRequest(sliderId);
    closeAskPanel(sliderId);
    onApplyCustomCondition(sliderId, null);
    setSkippedConditionIds(ids => ids.includes(sliderId) ? ids : [...ids, sliderId]);
  }
  function revealSandbox() {
    if (!setupProgress.ready) return;
    setupRectRef.current = conditionPanelRef.current?.getBoundingClientRect() ?? null;
    onCompleteSetup?.();
  }
  const boardCornerRafRef = useRef<number | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 920, height: 600 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [keyboardFocusNodeId, setKeyboardFocusNodeId] = useState<string | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileConflictExpanded, setMobileConflictExpanded] = useState(true);
  const [introActive, setIntroActive] = useState(true);
  const [askOpenBySlider, setAskOpenBySlider] = useState<Record<string, boolean>>({});
  const [askDraftBySlider, setAskDraftBySlider] = useState<Record<string, string>>({});
  const [askLoadingBySlider, setAskLoadingBySlider] = useState<Record<string, boolean>>({});
  const [askHistoryBySlider, setAskHistoryBySlider] = useState<
    Record<string, Array<{ role: "user" | "assistant"; content: string }>>
  >({});
  const [askQuickRepliesBySlider, setAskQuickRepliesBySlider] = useState<
    Record<string, string[]>
  >({});
  const [askErrorBySlider, setAskErrorBySlider] = useState<Record<string, string | null>>({});
  const [savedCustomBySlider, setSavedCustomBySlider] = useState<
    Record<string, CustomConditionLevel | null>
  >({});
  const [customExpandedBySlider, setCustomExpandedBySlider] = useState<
    Record<string, boolean>
  >({});
  const askTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const askThreadRefs = useRef<Record<string, HTMLDivElement | null>>({});
  useLayoutEffect(() => {
    // Scroll the message list only; never move the outer sandbox or steal focus.
    for (const element of Object.values(askThreadRefs.current)) {
      if (element) element.scrollTop = element.scrollHeight;
    }
  }, [askHistoryBySlider, askOpenBySlider, mobileSheetOpen]);
  const prevQuestionTitleRef = useRef(questionTitle);
  const rangeChangeHandledRef = useRef<string | null>(null);
  const [controlPulse, setControlPulse] = useState<{
    sliderId: string;
    kind: "range" | "choice";
    tick: number;
  } | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const pulseFrameRef = useRef<number | null>(null);
  const pulseTickRef = useRef(0);

  useEffect(() => {
    if (prevQuestionTitleRef.current === questionTitle) return;
    prevQuestionTitleRef.current = questionTitle;
    for (const controller of Object.values(askControllersRef.current)) controller.abort();
    askControllersRef.current = {};
    setAskLoadingBySlider({});
    setSkippedConditionIds([]);
    setSavedCustomBySlider({});
    setCustomExpandedBySlider({});
    setAskOpenBySlider({});
    setAskHistoryBySlider({});
    setAskQuickRepliesBySlider({});
    setAskDraftBySlider({});
    setAskErrorBySlider({});
  }, [questionTitle]);

  useEffect(() => {
    const customUpdates: Array<[string, CustomConditionLevel]> = [];
    for (let i = 0; i < sliders.length; i++) {
      const sid = sliders[i].id;
      const rawSel = selections[sid];
      if (isCustomConditionLevel(rawSel)) {
        customUpdates.push([sid, rawSel]);
      }
    }
    if (customUpdates.length === 0) return;

    setSavedCustomBySlider((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < customUpdates.length; i++) {
        const [sid, customVal] = customUpdates[i];
        if (prev[sid] !== customVal) {
          next[sid] = customVal;
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    setCustomExpandedBySlider((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < customUpdates.length; i++) {
        const sid = customUpdates[i][0];
        if (prev[sid] === undefined) {
          next[sid] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [sliders, selections]);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntroActive(false), 780);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (pulseFrameRef.current !== null) {
        window.cancelAnimationFrame(pulseFrameRef.current);
      }
      if (boardCornerRafRef.current !== null) {
        window.cancelAnimationFrame(boardCornerRafRef.current);
      }
    };
  }, []);

  function handleBoardMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = boardRef.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (boardCornerRafRef.current !== null) {
      window.cancelAnimationFrame(boardCornerRafRef.current);
    }
    boardCornerRafRef.current = window.requestAnimationFrame(() => {
      boardCornerRafRef.current = null;
      const target = boardRef.current;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const weight = (cx: number, cy: number) => {
        const d = Math.hypot(nx - cx, ny - cy);
        return Math.pow(Math.max(0, 1 - d / 1.05), 1.2).toFixed(3);
      };
      target.style.setProperty("--q-tl", weight(0, 0));
      target.style.setProperty("--q-bl", weight(0, 1));
      target.style.setProperty("--q-tr", weight(1, 0));
      target.style.setProperty("--q-br", weight(1, 1));
      const activeQuad = isUnfiltered
        ? ny < 0.5
          ? "tl"
          : "bl"
        : nx < 0.5
          ? ny < 0.5
            ? "tl"
            : "bl"
          : ny < 0.5
            ? "tr"
            : "br";
      target.dataset.activeQuad = activeQuad;
    });
  }

  function handleBoardMouseLeave() {
    if (boardCornerRafRef.current !== null) {
      window.cancelAnimationFrame(boardCornerRafRef.current);
      boardCornerRafRef.current = null;
    }
    const target = boardRef.current;
    if (!target) return;
    target.style.setProperty("--q-tl", "0");
    target.style.setProperty("--q-bl", "0");
    target.style.setProperty("--q-tr", "0");
    target.style.setProperty("--q-br", "0");
    delete target.dataset.activeQuad;
  }

  function triggerControlPulse(sliderId: string, kind: "range" | "choice") {
    setIntroActive(false);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (pulseFrameRef.current !== null) {
      window.cancelAnimationFrame(pulseFrameRef.current);
      pulseFrameRef.current = null;
    }

    const nextTick = ++pulseTickRef.current;
    setControlPulse({ sliderId, kind, tick: nextTick });
    pulseTimerRef.current = window.setTimeout(() => {
      setControlPulse(null);
      pulseTimerRef.current = null;
    }, 420);
  }

  function focusAskTextarea(sliderId: string) {
    window.requestAnimationFrame(() => {
      const preferredKey = `${mobileSheetOpen ? "mobile" : "desktop"}-${sliderId}`;
      const fallbackKey = `${mobileSheetOpen ? "desktop" : "mobile"}-${sliderId}`;
      const el =
        askTextareaRefs.current[preferredKey] ?? askTextareaRefs.current[fallbackKey];
      el?.focus({ preventScroll: true });
    });
  }

  function openAskPanel(
    sliderId: string,
    prefill?: string,
    options?: { preserveSelection?: boolean },
  ) {
    if (!options?.preserveSelection) {
      cancelConditionRequest(sliderId);
      onApplyCustomCondition(sliderId, null);
    }
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: true }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
    if (prefill !== undefined) {
      setAskDraftBySlider((prev) => ({ ...prev, [sliderId]: prefill }));
    }
    focusAskTextarea(sliderId);
  }

  function closeAskPanel(sliderId: string) {
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: false }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
  }

  function clearSliderAskDialog(sliderId: string) {
    setAskHistoryBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskDraftBySlider((prev) => ({ ...prev, [sliderId]: "" }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
  }

  function handleRefineCustomLevel(sliderId: string, pinned: CustomConditionLevel) {
    if (askOpenBySlider[sliderId]) {
      closeAskPanel(sliderId);
      return;
    }
    setCustomExpandedBySlider((prev) => ({ ...prev, [sliderId]: true }));
    const existingHistory = askHistoryBySlider[sliderId] ?? [];
    if (existingHistory.length === 0) {
      const seeded: Array<{ role: "user" | "assistant"; content: string }> = [];
      if (pinned.userInput && pinned.userInput.trim().length > 0) {
        seeded.push({ role: "user", content: pinned.userInput.trim() });
      }
      seeded.push({
        role: "assistant",
        content: isEn
          ? `Placed as "${pinned.label}": ${pinned.explanation}`
          : `已落位为「${pinned.label}」：${pinned.explanation}`,
      });
      setAskHistoryBySlider((prev) => ({ ...prev, [sliderId]: seeded }));
    }
    openAskPanel(sliderId, "", { preserveSelection: true });
  }

  function handleActivatePinnedCustom(
    sliderId: string,
    kind: "range" | "choice",
    pinned: CustomConditionLevel,
  ) {
    cancelConditionRequest(sliderId);
    markConditionAnswered(sliderId);
    triggerControlPulse(sliderId, kind);
    onApplyCustomCondition(sliderId, pinned);
  }

  function handleDeleteCustomLevel(
    sliderId: string,
    kind: "range" | "choice",
    isActive: boolean,
  ) {
    cancelConditionRequest(sliderId);
    onClearPersonalStatements?.(sliderId);
    setSavedCustomBySlider((prev) => ({ ...prev, [sliderId]: null }));
    setCustomExpandedBySlider((prev) => {
      const next = { ...prev };
      delete next[sliderId];
      return next;
    });
    clearSliderAskDialog(sliderId);
    setAskOpenBySlider((prev) => ({ ...prev, [sliderId]: false }));
    if (isActive) {
      triggerControlPulse(sliderId, kind);
      onApplyCustomCondition(sliderId, null);
    }
  }

  async function handleAskKanshanSubmit(slider: XRaySlider, overrideText?: string) {
    if (askControllersRef.current[slider.id] || askLoadingBySlider[slider.id]) return;
    const isQuickReply = overrideText !== undefined;
    const draft = (overrideText ?? askDraftBySlider[slider.id] ?? "").trim();
    if (draft.length < 2 || draft.length > 240) {
      setAskErrorBySlider((prev) => ({
        ...prev,
        [slider.id]: isEn
          ? "Please keep each message between 2 and 240 characters."
          : "每次请输入 2–240 个字，可以分几次补充你的情况。",
      }));
      return;
    }

    onPersonalStatement?.(slider.id, draft);
    const kind = getSliderKind(slider);
    const rawHistory = askHistoryBySlider[slider.id] ?? [];
    const priorHistory = keepKanshanHistory(rawHistory);
    const trimmedSupplement = personalMemoryNote?.trim().slice(0, 2200) ?? "";
    setAskHistoryBySlider((prev) => ({
      ...prev,
      [slider.id]: keepKanshanHistory([
        ...(prev[slider.id] ?? []),
        { role: "user" as const, content: draft },
      ]),
    }));
    if (!isQuickReply) {
      setAskDraftBySlider((prev) => ({ ...prev, [slider.id]: "" }));
    }
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [slider.id]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [slider.id]: null }));
    setAskLoadingBySlider((prev) => ({ ...prev, [slider.id]: true }));

    const controller = new AbortController();
    askControllersRef.current[slider.id] = controller;
    try {
      const res = await fetch("/api/xray/estimate-condition", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: questionTitle,
          sliderLabel: slider.label,
          sliderKind: kind,
          levels: slider.levels,
          userInput: draft,
          history: priorHistory,
          ...(trimmedSupplement ? { supplementContext: trimmedSupplement } : {}),
          locale,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?:
          | { uncertain: true; explanation: string; quickReplies?: string[] }
          | { uncertain: false; customLevel: CustomConditionLevel };
        message?: string;
      } | null;

      if (askControllersRef.current[slider.id] !== controller || controller.signal.aborted) return;
      if (!res.ok || !json?.data) {
        if (!isQuickReply) {
          setAskDraftBySlider((prev) => ({
            ...prev,
            [slider.id]: prev[slider.id] || draft,
          }));
        }
        setAskErrorBySlider((prev) => ({
          ...prev,
          [slider.id]:
            json?.message ||
            (isEn
              ? "Kanshan is temporarily busy. You can still pick a tier directly."
              : "看山暂时忙碌，你也可以直接点击上方预设档位。"),
        }));
        return;
      }

      if (json.data.uncertain) {
        const replyExplain = json.data.explanation;
        const quickReplies = Array.isArray(json.data.quickReplies)
          ? json.data.quickReplies
          : [];
        setAskHistoryBySlider((prev) => ({
          ...prev,
          [slider.id]: keepKanshanHistory([
            ...(prev[slider.id] ?? []),
            { role: "assistant" as const, content: replyExplain },
          ]),
        }));
        setAskQuickRepliesBySlider((prev) => ({
          ...prev,
          [slider.id]: quickReplies,
        }));
        return;
      }

      const nextCustom = json.data.customLevel;
      const placementSummary = isEn
        ? `Placed as "${nextCustom.label}": ${nextCustom.explanation}`
        : `已落位为「${nextCustom.label}」：${nextCustom.explanation}`;
      setAskHistoryBySlider((prev) => ({
        ...prev,
        [slider.id]: keepKanshanHistory([
          ...(prev[slider.id] ?? []),
          { role: "assistant" as const, content: placementSummary },
        ]),
      }));
      setAskQuickRepliesBySlider((prev) => ({ ...prev, [slider.id]: [] }));
      setAskErrorBySlider((prev) => ({ ...prev, [slider.id]: null }));
      setSavedCustomBySlider((prev) => ({ ...prev, [slider.id]: nextCustom }));
      setCustomExpandedBySlider((prev) => ({ ...prev, [slider.id]: true }));
      triggerControlPulse(slider.id, kind);
      markConditionAnswered(slider.id);
      onApplyCustomCondition(slider.id, nextCustom);
      closeAskPanel(slider.id);
    } catch {
      if (askControllersRef.current[slider.id] !== controller) return;
      if (!isQuickReply) {
        setAskDraftBySlider((prev) => ({
          ...prev,
          [slider.id]: prev[slider.id] || draft,
        }));
      }
      setAskErrorBySlider((prev) => ({
        ...prev,
        [slider.id]: isEn
          ? "Network error while asking Kanshan. Please retry or pick a tier."
          : "网络波动，看山暂时没收到，请重试或直接点选预设档位。",
      }));
    } finally {
      if (askControllersRef.current[slider.id] === controller) {
        delete askControllersRef.current[slider.id];
        setAskLoadingBySlider((prev) => ({ ...prev, [slider.id]: false }));
      }
    }
  }

  function handleLevelSelect(sliderId: string, level: SliderLevel | null) {
    cancelConditionRequest(sliderId);
    markConditionAnswered(sliderId);
    closeAskPanel(sliderId);
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
    triggerControlPulse(sliderId, "range");
    onChangeLevel(sliderId, level);
  }

  function handleChoiceClick(sliderId: string, level: SliderLevel) {
    cancelConditionRequest(sliderId);
    markConditionAnswered(sliderId);
    closeAskPanel(sliderId);
    setAskQuickRepliesBySlider((prev) => ({ ...prev, [sliderId]: [] }));
    setAskErrorBySlider((prev) => ({ ...prev, [sliderId]: null }));
    triggerControlPulse(sliderId, "choice");
    onToggleChoice(sliderId, level);
  }

  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoardSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [setupMode, view]);

  const stanceById: Record<string, XRayStanceOption> = {};
  if (stances) {
    for (let i = 0; i < stances.length; i++) {
      stanceById[stances[i].id] = stances[i];
    }
  }

  const slidersById: Record<string, XRaySlider> = {};
  const sliderConflictCounts: Record<string, number> = {};
  for (let i = 0; i < sliders.length; i++) {
    slidersById[sliders[i].id] = sliders[i];
    sliderConflictCounts[sliders[i].id] = 0;
  }
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    const item = evaluation.evaluatedNodes[i];
    for (let j = 0; j < item.failedRequirements.length; j++) {
      const sid = item.failedRequirements[j].sliderId;
      sliderConflictCounts[sid] = (sliderConflictCounts[sid] ?? 0) + 1;
    }
  }

  const activeConflictSliderIds: Record<string, boolean> = {};
  const focusedNodeId = hoveredNodeId ?? selectedNodeId;
  if (focusedNodeId) {
    for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
      const evNode = evaluation.evaluatedNodes[i];
      if (evNode.node.id === focusedNodeId && evNode.status === "conflict") {
        for (let j = 0; j < evNode.failedRequirements.length; j++) {
          activeConflictSliderIds[evNode.failedRequirements[j].sliderId] = true;
        }
        break;
      }
    }
  }

  const { tippingPoint, stanceSummary } = evaluation;
  const hasPending = (evaluation.pendingCount ?? 0) > 0;
  const fitNodes = evaluation.evaluatedNodes.filter((n) => n.status === "fit");
  const conflictNodes = evaluation.evaluatedNodes.filter((n) => n.status === "conflict");
  const stanceFitTotal = stanceSummary.reduce((sum, item) => sum + item.fitCount, 0);
  let contextShiftCount = 0;
  for (let i = 0; i < evaluation.evaluatedNodes.length; i++) {
    if (evaluation.evaluatedNodes[i].status !== "fit") continue;
    const breaker = evaluation.evaluatedNodes[i].node.circuitBreaker;
    if (!breaker) continue;
    if (breaker.kind !== "corroborated") contextShiftCount++;
  }

  const verdict = useMemo(
    () =>
      buildConditionVerdictSummary(
        sliders,
        selections,
        evaluation,
        locale,
        questionMode,
      ),
    [sliders, selections, evaluation, locale, questionMode],
  );
  const kanshanMood: KanshanXRayMood =
    hasPending ? "default" : evaluation.fitCount === 0
      ? "empty"
      : evaluation.conflictCount === 0 && evaluation.fitCount > 0
        ? "all_fit"
        : verdict.kind === "tied"
          ? "tied"
          : verdict.kind === "leading"
            ? "leading"
            : "default";
  const anchorNode = verdict.anchorNode;
  const anchorAuthor = anchorNode
    ? anchorNode.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")
    : "";
  const anchorClaim = anchorNode
    ? resolveDisplayHeadline(anchorNode.node)
    : "";

  const mobileFitNodes = [...fitNodes].sort((a, b) => {
    if (anchorNode) {
      if (a.node.id === anchorNode.node.id) return -1;
      if (b.node.id === anchorNode.node.id) return 1;
    }
    return a.node.effortScore - b.node.effortScore;
  });

  useEffect(() => {
    if (!mobileSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileSheetOpen]);

  let hasAnyActiveCondition = false;
  for (let i = 0; i < sliders.length; i++) {
    const s = sliders[i];
    if (getSliderKind(s) === "choice") {
      const sel = getChoiceSelection(s, selections);
      if (isCustomConditionLevel(sel) || sel.length > 0) {
        hasAnyActiveCondition = true;
        break;
      }
    } else {
      if (getRangeSelection(s, selections) !== null) {
        hasAnyActiveCondition = true;
        break;
      }
    }
  }
  const isFilteringActive = evaluation.hasActiveCondition ?? hasAnyActiveCondition;
  const isUnfiltered = !isFilteringActive;

  const { nearFitNodes, nearFitIdMap } = useMemo(() => {
    const idMap: Record<string, boolean> = {};
    if (!isFilteringActive || hasPending || evaluation.fitCount > 0 || conflictNodes.length === 0) {
      return { nearFitNodes: [] as typeof conflictNodes, nearFitIdMap: idMap };
    }
    const oneGap = conflictNodes.filter((n) => n.failedRequirements.length === 1);
    let pool = oneGap;
    if (pool.length === 0) {
      let minFailCount = Infinity;
      for (let i = 0; i < conflictNodes.length; i++) {
        if (conflictNodes[i].failedRequirements.length < minFailCount) {
          minFailCount = conflictNodes[i].failedRequirements.length;
        }
      }
      pool = conflictNodes.filter((n) => n.failedRequirements.length === minFailCount);
    }
    const sorted = [...pool].sort(
      (a, b) =>
        a.totalGap - b.totalGap ||
        (b.node.voteupCount ?? -1) - (a.node.voteupCount ?? -1),
    );
    const picked = sorted.slice(0, 2);
    for (let i = 0; i < picked.length; i++) {
      idMap[picked[i].node.id] = true;
    }
    return { nearFitNodes: picked, nearFitIdMap: idMap };
  }, [isFilteringActive, evaluation.fitCount, conflictNodes]);
  const primaryNearFit = nearFitNodes[0] ?? null;
  const primaryNearFitGap = primaryNearFit?.failedRequirements.length ?? 1;

  function renderSourceFilterControls() {
    if (!onToggleHidePromo && !onToggleHideOlder) return null;
    const stats = sourceFilterStats;
    const hiddenPromo = stats?.hiddenPromoCount ?? 0;
    const hiddenOlder = stats?.hiddenOlderCount ?? 0;
    const hiddenTotal = hiddenPromo + hiddenOlder;
    const replenishedTotal =
      (stats?.replenishedOlderCount ?? 0) + (stats?.replenishedPromoCount ?? 0);

    let statusHint = "";
    if (hiddenTotal > 0 || replenishedTotal > 0) {
      if (isEn) {
        if (hiddenTotal > 0 && replenishedTotal > 0) {
          statusHint = `Hidden ${hiddenTotal}; kept ${replenishedTotal} older for enough views`;
        } else if (replenishedTotal > 0) {
          statusHint = `Kept ${replenishedTotal} older view(s) to ensure at least 5 views`;
        } else {
          const parts: string[] = [];
          if (hiddenPromo > 0) parts.push(`${hiddenPromo} promo`);
          if (hiddenOlder > 0) parts.push(`${hiddenOlder} older`);
          statusHint = `Hidden ${parts.join(", ")}`;
        }
      } else {
        if (hiddenTotal > 0 && replenishedTotal > 0) {
          statusHint = `已隐去 ${hiddenTotal} 条 · 自动保留 ${replenishedTotal} 条较早高赞保足量`;
        } else if (replenishedTotal > 0) {
          statusHint = `为保证视角足够，已保留 ${replenishedTotal} 条较早高赞`;
        } else {
          const parts: string[] = [];
          if (hiddenPromo > 0) parts.push(`${hiddenPromo} 条推广提示`);
          if (hiddenOlder > 0) parts.push(`${hiddenOlder} 条较早`);
          statusHint = `已屏蔽 ${parts.join("、")}`;
        }
      }
    }

    const filterToggles = [
      onToggleHidePromo
        ? {
            key: "promo",
            active: hidePromo,
            onToggle: onToggleHidePromo,
            label: isEn ? "Hide promotional cues" : "过滤推广提示",
            title: isEn
              ? "Click to turn on/off: hide promotional or lead-gen answers while keeping non-ad views"
              : "点击可开启或关闭：屏蔽明确引流或推广表述的回答",
          }
        : null,
      onToggleHideOlder
        ? {
            key: "older",
            active: hideOlder,
            onToggle: onToggleHideOlder,
            label: isEn ? "Hide older" : "屏蔽较早回答",
            title: isEn
              ? "Click to turn on/off: hide older answers (auto-keeps recent older views if under 5 remain)"
              : "点击可开启或关闭：屏蔽较早回答（强时效 ≥6 个月 / 一般议题 ≥18 个月；不足 5 条时自动按时间由近及远补齐）",
          }
        : null,
    ].filter((item): item is NonNullable<typeof item> => item !== null);

    return (
      <div className={setupMode ? "mt-2.5" : "mt-2"}>
        <div
          role="group"
          aria-label={isEn ? "Source filters (click to toggle)" : "回答过滤开关（点击可开启或关闭）"}
          className="flex flex-wrap items-center gap-1.5"
        >
          {filterToggles.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.active}
              data-active={item.active ? "true" : "false"}
              onClick={item.onToggle}
              title={item.title}
              className="xr-filter-chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none"
            >
              <span
                aria-hidden="true"
                className="xr-filter-box"
                data-checked={item.active ? "true" : "false"}
              >
                {item.active && (
                  <svg viewBox="0 0 12 12" fill="none" className="h-2.5 w-2.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 6.2 5 8.7 9.5 3.4" />
                  </svg>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        {statusHint && (
          <p className="xr-ink-3 mt-1.5 text-[10.5px] leading-snug">
            {statusHint} · {isEn ? "Click checkboxes above to toggle" : "点击上方方块可开关"}
          </p>
        )}
      </div>
    );
  }

  function renderConditionCards(idPrefix: string) {
    return sliders.map((slider) => {
      const kind = getSliderKind(slider);
      const isTippingSlider = tippingPoint?.sliderId === slider.id;
      const isConflictFocused = Boolean(activeConflictSliderIds[slider.id]);
      const isAskOpen = Boolean(askOpenBySlider[slider.id]);
      const askPanelId = `${idPrefix}-ask-${slider.id}`;
      const isAskLoading = Boolean(askLoadingBySlider[slider.id]);
      const sliderHistory = askHistoryBySlider[slider.id] ?? [];
      const sliderQuickReplies = askQuickRepliesBySlider[slider.id] ?? [];
      const askError = askErrorBySlider[slider.id] ?? null;
      const askDraft = askDraftBySlider[slider.id] ?? "";

      const choiceSel = kind === "choice" ? getChoiceSelection(slider, selections) : null;
      const rangeSel = kind === "range" ? getRangeSelection(slider, selections) : null;
      const activeCustomLevel =
        kind === "choice"
          ? isCustomConditionLevel(choiceSel)
            ? choiceSel
            : null
          : isCustomConditionLevel(rangeSel)
            ? rangeSel
            : null;
      const pinnedCustomLevel = activeCustomLevel ?? savedCustomBySlider[slider.id] ?? null;
      const isCustomActive = Boolean(activeCustomLevel);
      const isCustomExpanded = customExpandedBySlider[slider.id] ?? true;
      const selectedChoices =
        kind === "choice" && !activeCustomLevel && Array.isArray(choiceSel)
          ? choiceSel
          : [];
      const currentPresetLevel =
        kind === "range" && !activeCustomLevel && typeof rangeSel === "number"
          ? (rangeSel as SliderLevel)
          : null;
      const isUnsure =
        kind === "choice"
          ? !activeCustomLevel && selectedChoices.length === 0
          : !activeCustomLevel && currentPresetLevel === null;
      const isAnswered = !isUnsure;
      const cardToneAttr = isConflictFocused
        ? "conflict"
        : isAnswered || isCustomActive || isTippingSlider
          ? "accent"
          : "idle";

      const askHeaderControl = (
        <button
          type="button"
          aria-expanded={isAskOpen}
          aria-controls={askPanelId}
          onClick={() =>
            isAskOpen
              ? closeAskPanel(slider.id)
              : openAskPanel(slider.id, undefined, { preserveSelection: isCustomActive })
          }
          className="xr-ctrl-btn col-span-full min-h-[44px] rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold leading-tight md:min-h-0"
        >
          {isEn ? "Not sure" : "不清楚"}
          {skippedConditionIds.includes(slider.id) && (
            <span className="ml-1 text-[10px]">
              {isEn ? "· skipped" : "· 已跳过"}
            </span>
          )}
        </button>
      );

      const askKanshanBox = (
        <div
          id={askPanelId}
          className={`xray-ai-collapse ${isAskOpen ? "" : "pointer-events-none"}`}
          data-open={isAskOpen ? "true" : "false"}
          aria-hidden={!isAskOpen}
        >
          <div className="xray-ai-collapse-inner">
            <div className="pt-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskKanshanSubmit(slider);
                }}
                className="xr-ai-surface rounded-xl p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="xr-accent-ink text-[11px] font-bold">
                    {isEn
                      ? "Kanshan AI · Describe your case"
                      : "看山 AI · 用大白话描述你的情况"}
                  </span>
                  {sliderHistory.length > 0 && (
                    <button
                      type="button"
                      tabIndex={isAskOpen ? undefined : -1}
                      disabled={isAskLoading}
                      onClick={() => clearSliderAskDialog(slider.id)}
                      className="xr-ink-3 shrink-0 text-[10px] font-semibold transition-opacity hover:opacity-75 disabled:opacity-50"
                    >
                      {isEn ? "Clear" : "清空"}
                    </button>
                  )}
                </div>

                {sliderHistory.length > 0 && (
                  <div
                    ref={(element) => { askThreadRefs.current[`${idPrefix}-${slider.id}`] = element; }}
                    role="log"
                    aria-label={isEn ? "Kanshan conversation" : "与看山的对话"}
                    aria-live="polite"
                    aria-relevant="additions text"
                    aria-busy={isAskLoading}
                    className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-0.5"
                  >
                    {sliderHistory.map((msg, msgIdx) => (
                      <div
                        key={msgIdx}
                        className={`flex ${
                          msg.role === "user" ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[92%] rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed ${
                            msg.role === "user"
                              ? "xr-btn-primary font-medium"
                              : "xr-ai-bubble-bot"
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isAskLoading && sliderQuickReplies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sliderQuickReplies.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        tabIndex={isAskOpen ? undefined : -1}
                        onClick={() => void handleAskKanshanSubmit(slider, reply)}
                        className="xr-ctrl-btn xr-accent-ink rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  ref={(el) => {
                    askTextareaRefs.current[`${idPrefix}-${slider.id}`] = el;
                  }}
                  rows={2}
                  tabIndex={isAskOpen ? undefined : -1}
                  value={askDraft}
                  disabled={isAskLoading}
                  onChange={(e) =>
                    setAskDraftBySlider((prev) => ({
                      ...prev,
                      [slider.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void handleAskKanshanSubmit(slider);
                    }
                  }}
                  placeholder={
                    pinnedCustomLevel
                      ? isEn
                        ? "Tell Kanshan AI how to adjust…"
                        : "告诉看山 AI 想怎么微调（如：其实我更偏省会岗位…）"
                      : sliderHistory.length > 0
                        ? isEn
                          ? "Reply with a quick detail…"
                          : "补充一句回答看山的追问，或点上方快捷选项…"
                        : isEn
                          ? `e.g. my situation for "${slider.shortLabel || slider.label}"…`
                          : `如：我不确定「${slider.shortLabel || slider.label}」算哪档，我的情况是…`
                  }
                  className="xr-ai-input mt-2 block w-full resize-none rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed disabled:opacity-60"
                />

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="xr-ink-3 text-[10px]">
                    {isEn ? "Enter to send" : "Enter 发送"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" tabIndex={isAskOpen ? undefined : -1}
                      onClick={() => skipCondition(slider.id)}
                      className="xr-ctrl-btn shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold">
                      {isEn ? "Skip" : "跳过"}
                    </button>
                  <button
                    type="submit"
                    tabIndex={isAskOpen ? undefined : -1}
                    disabled={isAskLoading}
                    className="xr-btn-primary shrink-0 rounded-lg px-3 py-1 text-[11px] font-bold disabled:opacity-60"
                  >
                    {isAskLoading
                      ? (
                          <InlineAiWait
                            label={isEn ? "Thinking…" : "看山分析中…"}
                          />
                        )
                      : isEn
                        ? "Send to AI"
                        : "发送给看山 AI"}
                  </button>
                  </div>
                </div>

                {askError && (
                  <p className="xr-conflict-ink mt-1.5 text-[11px] leading-relaxed">
                    {askError}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      );

      const customLevelCard = pinnedCustomLevel ? (
        <div
          data-active={isCustomActive ? "true" : "false"}
          className="xray-ai-result-pop xr-ai-pinned mt-2 rounded-xl p-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            {isCustomActive ? (
              <span className="xr-accent-ink min-w-0 truncate text-[11px] font-bold">
                ✦ {pinnedCustomLevel.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleActivatePinnedCustom(slider.id, kind, pinnedCustomLevel)
                }
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                <span className="xr-ink min-w-0 truncate text-[11px] font-bold">
                  ✦ {pinnedCustomLevel.label}
                </span>
                <span className="xr-pill-accent shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                  {isEn ? "Use AI tier" : "点此切回"}
                </span>
              </button>
            )}

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleRefineCustomLevel(slider.id, pinnedCustomLevel)}
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  isAskOpen ? "xr-pill-accent" : "xr-ctrl-btn"
                }`}
              >
                {isAskOpen
                  ? isEn
                    ? "Hide chat"
                    : "收起对话"
                  : isEn
                    ? "Refine"
                    : "继续调整"}
              </button>
              <button
                type="button"
                aria-label={isEn ? "Remove custom tier" : "删除专属档位"}
                onClick={() => handleDeleteCustomLevel(slider.id, kind, isCustomActive)}
                className="xr-ctrl-btn inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold"
              >
                ×
              </button>
            </div>
          </div>

          {pinnedCustomLevel.explanation && (
            <div
              className="xray-ai-collapse"
              data-open={isCustomExpanded ? "true" : "false"}
              aria-hidden={!isCustomExpanded}
            >
              <div className="xray-ai-collapse-inner">
                <p className="xr-ink-2 pt-1.5 text-[11px] leading-relaxed">
                  {pinnedCustomLevel.explanation}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : null;

      if (kind === "choice") {
        return (
          <div
            key={slider.id}
            data-tone={cardToneAttr}
            className="xr-ctrl-slab flex flex-col justify-between rounded-2xl p-3 xl:p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="xr-ink text-xs font-bold">{slider.label}</span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5 xl:mt-2">
              {slider.levels.map((choiceLabel, idx) => {
                const level = idx as SliderLevel;
                const active = selectedChoices.indexOf(level) !== -1;
                const isNeighborHighlight = Boolean(
                  activeCustomLevel &&
                    activeCustomLevel.neighborLevels.indexOf(level) !== -1,
                );
                return (
                  <button
                    key={choiceLabel}
                    type="button"
                    aria-pressed={active}
                    data-active={active ? "true" : "false"}
                    data-neighbor={!active && isNeighborHighlight ? "true" : "false"}
                    onClick={() => handleChoiceClick(slider.id, level)}
                    className="xr-ctrl-btn rounded-xl px-2 py-1.5 text-center text-[11px] font-semibold leading-tight"
                  >
                    {choiceLabel}
                  </button>
                );
              })}
              {askHeaderControl}
            </div>

            {customLevelCard}
            {askKanshanBox}
          </div>
        );
      }

      const sliderInputValue =
        currentPresetLevel !== null
          ? currentPresetLevel
          : activeCustomLevel
            ? Math.round(activeCustomLevel.position)
            : slider.defaultLevel;

      const customSpan =
        activeCustomLevel && activeCustomLevel.neighborLevels.length >= 2
          ? {
              leftPct: (activeCustomLevel.neighborLevels[0] / 3) * 100,
              widthPct:
                ((activeCustomLevel.neighborLevels[
                  activeCustomLevel.neighborLevels.length - 1
                ] -
                  activeCustomLevel.neighborLevels[0]) /
                  3) *
                100,
            }
          : null;

      return (
        <div
          key={slider.id}
          data-tone={cardToneAttr}
          className="xr-ctrl-slab flex flex-col justify-between rounded-2xl p-3 xl:p-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-slider-${slider.id}`}
              className="xr-ink text-xs font-bold"
            >
              {slider.label}
            </label>
          </div>

          <div className="relative mt-2 flex h-11 items-center select-none md:h-6 xl:mt-1.5">
            <div
              aria-hidden="true"
              className="xr-slider-track relative h-1.5 w-full rounded-full"
            >
              {currentPresetLevel !== null && (
                <div
                  style={{
                    width: `${(currentPresetLevel / 3) * 100}%`,
                    backgroundColor: "var(--xr-accent-btn)",
                  }}
                  className="h-full rounded-full transition-all duration-150"
                />
              )}
              {customSpan && (
                <div
                  style={{
                    left: `${customSpan.leftPct}%`,
                    width: `${customSpan.widthPct}%`,
                    backgroundColor: "var(--xr-accent)",
                    opacity: 0.45,
                  }}
                  className="absolute inset-y-0 rounded-full transition-all duration-150"
                />
              )}
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[7px] top-1/2 -translate-y-1/2"
            >
              {[0, 1, 2, 3].map((stepIdx) => (
                <span
                  key={stepIdx}
                  style={{ left: `${(stepIdx / 3) * 100}%` }}
                  className="xr-slider-tick absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                />
              ))}
              {pinnedCustomLevel &&
                !isCustomActive &&
                Number.isInteger(pinnedCustomLevel.position) && (
                  <span
                    style={{ left: `${(pinnedCustomLevel.position / 3) * 100}%` }}
                    className="xray-ai-pinned-diamond absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-[#0066FF]/75 bg-white/95 shadow-[0_0_0_3px_rgba(0,102,255,0.12)]"
                  />
                )}
              {currentPresetLevel !== null && (
                <span
                  style={{ left: `${(currentPresetLevel / 3) * 100}%` }}
                  className="xr-slider-thumb absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150"
                />
              )}
              {activeCustomLevel && (
                <span
                  style={{
                    left: `${(activeCustomLevel.position / 3) * 100}%`,
                    boxShadow: "0 0 0 4px var(--xr-accent-soft)",
                  }}
                  className="xray-ai-pinned-diamond xr-slider-thumb absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[4px] transition-all duration-150"
                />
              )}
            </div>

            <input
              id={`${idPrefix}-slider-${slider.id}`}
              type="range"
              min={0}
              max={3}
              step={1}
              value={sliderInputValue}
              aria-valuetext={
                activeCustomLevel
                  ? `✦ ${activeCustomLevel.label}`
                  : currentPresetLevel !== null
                    ? slider.levels[currentPresetLevel]
                    : isEn
                      ? "Not sure"
                      : "不清楚"
              }
              onPointerDown={() => {
                if (rangeChangeHandledRef.current === slider.id) {
                  rangeChangeHandledRef.current = null;
                }
              }}
              onChange={(e) => {
                rangeChangeHandledRef.current = slider.id;
                handleLevelSelect(slider.id, Number(e.target.value) as SliderLevel);
              }}
              onClick={(e) => {
                if (isUnsure && rangeChangeHandledRef.current !== slider.id) {
                  handleLevelSelect(
                    slider.id,
                    Number(e.currentTarget.value) as SliderLevel,
                  );
                }
                rangeChangeHandledRef.current = null;
              }}
              onPointerUp={(e) => {
                if (isUnsure && rangeChangeHandledRef.current !== slider.id) {
                  rangeChangeHandledRef.current = slider.id;
                  handleLevelSelect(
                    slider.id,
                    Number(e.currentTarget.value) as SliderLevel,
                  );
                }
              }}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />

            {pinnedCustomLevel &&
              !isCustomActive &&
              !Number.isInteger(pinnedCustomLevel.position) && (
                <div className="pointer-events-none absolute inset-x-[7px] top-1/2 z-20 -translate-y-1/2">
                  <button
                    type="button"
                    onClick={() =>
                      handleActivatePinnedCustom(slider.id, "range", pinnedCustomLevel)
                    }
                    style={{ left: `${(pinnedCustomLevel.position / 3) * 100}%` }}
                    title={
                      isEn
                        ? `Switch back to AI tier: ${pinnedCustomLevel.label}`
                        : `点击切回 AI 档位：${pinnedCustomLevel.label}`
                    }
                    aria-label={
                      isEn
                        ? `Switch back to AI tier ${pinnedCustomLevel.label}`
                        : `点击切回 AI 档位 ${pinnedCustomLevel.label}`
                    }
                    className="pointer-events-auto absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#0066FF]/50"
                  >
                    <span className="xray-ai-pinned-diamond h-3.5 w-3.5 rotate-45 rounded-[3px] border-2 border-[#0066FF]/75 bg-white/95 shadow-[0_0_0_3px_rgba(0,102,255,0.12)] transition-transform hover:scale-110" />
                  </button>
                </div>
              )}
          </div>

          <div
            className={
              setupMode
                ? "mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                : "mt-1.5 grid grid-cols-2 gap-1.5 xl:mt-1"
            }
          >
            {slider.levels.map((tickLabel, idx) => {
              const level = idx as SliderLevel;
              const active = currentPresetLevel === level;
              const isNeighborHighlight = Boolean(
                activeCustomLevel &&
                  activeCustomLevel.neighborLevels.indexOf(level) !== -1,
              );
              return (
                <button
                  key={tickLabel}
                  type="button"
                  aria-pressed={active}
                  data-active={active ? "true" : "false"}
                  data-neighbor={!active && isNeighborHighlight ? "true" : "false"}
                  onClick={() =>
                    handleLevelSelect(
                      slider.id,
                      active && !setupMode ? null : level,
                    )
                  }
                  className="xr-ctrl-btn min-h-[44px] rounded-lg px-1.5 py-1.5 text-center text-[10.5px] leading-tight md:min-h-0"
                >
                  {tickLabel}
                </button>
              );
            })}
            {askHeaderControl}
          </div>

          {customLevelCard}
          {askKanshanBox}
        </div>
      );
    });
  }

  return (
    <section
      aria-label={isEn ? "Situation comparison board" : "条件筛选与观点对比沙盘"}
      data-xr-view={view}
      data-condition-phase={setupMode ? "setup" : "results"}
      className={`xr-condition-layout flex flex-col gap-4 xl:flex-row xl:items-start xl:gap-5 ${setupMode ? "is-setup" : ""}`}
    >
      {/* 手机端吸顶条件摘要条（仅 < md 展示，紧贴 AppSidebarShell 53px 顶栏下方） */}
      {!setupMode && <div className="xr-mobile-bar sticky top-[53px] z-20 -mx-3.5 flex items-center justify-between gap-2 px-3.5 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 md:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {sliders.map((slider) => {
            const currentText = formatSliderCurrentHeader(slider, selections, isEn);
            const hasConflict = (sliderConflictCounts[slider.id] ?? 0) > 0;
            const isCustom = isCustomConditionLevel(selections[slider.id]);
            return (
              <button
                key={slider.id}
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  hasConflict
                    ? "xr-pill-conflict"
                    : isCustom
                      ? "xr-pill-accent"
                      : "xr-ctrl-btn"
                }`}
              >
                <span>
                  {isEn
                    ? `${slider.shortLabel}: ${currentText}`
                    : `${slider.shortLabel}：${currentText}`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-tour="conditions-mobile"
          onClick={() => setMobileSheetOpen(true)}
          className="xr-btn-primary inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
            <circle cx="5.5" cy="4.5" r="1.25" fill="currentColor" stroke="none" />
            <circle cx="10.5" cy="8" r="1.25" fill="currentColor" stroke="none" />
            <circle cx="6.5" cy="11.5" r="1.25" fill="currentColor" stroke="none" />
          </svg>
          <span>{isEn ? "Tune" : "调条件"}</span>
        </button>
      </div>}

      {/* 手机端问题内个人信息补充折叠入口（仅 < md 展示，导览与操作与桌面同源） */}
      {!setupMode && onChangeSupplementNote && onChangeSupplementLinks && (
        <div className="md:hidden" data-tour="supplement">
          <PersonalSupplementDrawer
            noteText={supplementNote}
            links={supplementLinks}
            onChangeNote={onChangeSupplementNote}
            onChangeLinks={onChangeSupplementLinks}
            onBlurNote={onBlurSupplementNote}
            onSaveManual={onSaveSupplement}
            saveFeedback={supplementSaveStatus}
            isEn={isEn}
            variant="inline"
            onOpenGlobalModal={onOpenSupplementModal}
            liveSyncBanner={supplementLiveBanner}
            className="text-left"
          />
        </div>
      )}

      {/* 第一栏：桌面端条件控制面板（md+ 展示，一级主面托起二级浅块） */}
      <div
        ref={conditionPanelRef}
        data-tour="conditions"
        className={`xr-condition-panel xr-panel hidden w-full rounded-3xl p-3.5 sm:p-4 md:block xl:sticky xl:top-[68px] xl:w-[268px] 2xl:w-[292px] xl:shrink-0 ${
          introActive ? "xray-enter-panel" : ""
        }`}
      >
        <div className="mb-3">
          <h3 className="xr-ink text-sm font-bold">
            {isEn ? "Your situation" : "你的真实情况"}
          </h3>
          <div data-tour="filters">
            {renderSourceFilterControls()}
          </div>
          {onChangeSupplementNote && onChangeSupplementLinks && (
            <div className="mt-2.5" data-tour="supplement">
              <PersonalSupplementDrawer
                noteText={supplementNote}
                links={supplementLinks}
                onChangeNote={onChangeSupplementNote}
                onChangeLinks={onChangeSupplementLinks}
                onBlurNote={onBlurSupplementNote}
                onSaveManual={onSaveSupplement}
                saveFeedback={supplementSaveStatus}
                isEn={isEn}
                variant={setupMode ? "inline" : "sidebar"}
                onOpenGlobalModal={onOpenSupplementModal}
                liveSyncBanner={supplementLiveBanner}
                className="text-left"
              />
            </div>
          )}
        </div>

        <div
          className={
            sliders.length <= 2
              ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-1"
              : sliders.length === 3
                ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1"
                : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-1"
          }
        >
          {renderConditionCards("desktop")}
        </div>
        {setupMode && <div className="xr-setup-actions mt-5 border-t pt-4" style={{ borderColor: "var(--xr-line)" }}>
          <p role="status" className="xr-ink-2 text-xs">
            {isEn ? `${setupProgress.completed} / ${setupProgress.total} conditions answered or skipped` : `已完成 ${setupProgress.completed} / ${setupProgress.total} 项（已选或已跳过）`}
          </p>
          <p className="xr-ink-3 mt-1 text-xs">{isEn ? "Skipped conditions are not used to filter advice." : "拿不准可以点「不清楚」后跳过，跳过的条件不参与筛选。"}</p>
          <button type="button" onClick={revealSandbox} disabled={!setupProgress.ready}
            className="xr-btn-primary mt-3 w-full rounded-xl px-5 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45">
            {isEn ? "View sandbox →" : "查看沙盘 →"}
          </button>
        </div>}
      </div>

      {/* 第二栏：右侧主展示区 */}
      {!setupMode && <div className="xr-results-reveal min-w-0 flex-1 space-y-3.5">
      {/* 当前条件风向结论条 */}
      <div
        aria-live="polite"
        style={introActive ? { animationDelay: "60ms" } : undefined}
        className={`xr-panel rounded-2xl p-3.5 sm:px-5 sm:py-3.5 ${
          introActive ? "xray-enter-panel" : ""
        }`}
      >
        {/* 1. 左侧微缩刘看山 + 动态条件风向主句 */}
        <div
          className={`flex gap-3 ${verdict.subline ? "items-start" : "items-center"}`}
        >
          <KanshanXRaySpot
            mode="mini"
            mood={kanshanMood}
            isFastMoving={isFastMoving}
            className={verdict.subline ? "mt-0.5 shrink-0" : "shrink-0"}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="xr-ink text-sm font-bold leading-relaxed sm:text-[15px]">
              {verdict.headline}
            </p>
            {verdict.subline && (
              <p className="xr-ink-2 text-xs leading-relaxed">
                {verdict.subline}
              </p>
            )}
          </div>
        </div>

        {!setupMode && onLaunchRehearsal && (
          <div className="xr-divider mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t pt-2.5">
            <span className="xr-ink-3 text-[11.5px] leading-snug">
              {isEn
                ? "Conditions set? Carry this filter profile straight into a 4-stop timeline rehearsal."
                : "条件筛好后，可直接带着这套个人处境进入 4 站后果推演"}
            </span>
            <button
              type="button"
              onClick={onLaunchRehearsal}
              className="xr-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-sm"
            >
              <span>{isEn ? "Rehearse with these filters →" : "带着条件去推演 →"}</span>
            </button>
          </div>
        )}

        {/* 2. 总体偏向固定排布 + 3. ★ 最贴近参照卡 */}
        <div data-tour="distribution">
        {!hasPending && stanceSummary.length > 0 && stanceFitTotal > 0 && (
          <div className="xr-divider mt-3 border-t pt-3">
            {verdict.questionMode === "multi_option" ? (
              <div className="flex flex-wrap gap-2">
                {stanceSummary.map((item) => {
                  const visual = getStanceVisual(item.tone);
                  const isZero = item.fitCount === 0;
                  const widthPct = (item.fitCount / stanceFitTotal) * 100;
                  return (
                    <div
                      key={item.id}
                      data-tone={item.tone}
                      data-zero={isZero ? "true" : "false"}
                      className={`xray-option-chip flex min-w-[108px] max-w-[190px] flex-1 basis-[128px] flex-col justify-between rounded-xl px-2.5 py-2 transition-opacity duration-200 ${
                        isZero
                          ? "xr-pill-neutral opacity-45"
                          : visual.pillClass
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isZero ? "bg-slate-400" : visual.dotClass
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {isEn ? item.fitCount : `${item.fitCount} 个来源`}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="xray-option-track mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/5"
                      >
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full transition-[width] duration-300 ease-out ${visual.barClass}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  {stanceSummary.map((item, idx) => {
                    const visual = getStanceVisual(item.tone);
                    const isZero = item.fitCount === 0;
                    return (
                      <span
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 font-bold transition-opacity ${
                          isZero ? "opacity-45" : ""
                        }`}
                      >
                        {idx > 0 && (
                          <span aria-hidden="true" className="xr-ink-3 mr-1 font-normal">
                            ·
                          </span>
                        )}
                        <span className={`h-2 w-2 rounded-full ${visual.dotClass}`} />
                        <span className={visual.textClass}>
                          {isEn
                            ? `${item.label} (${item.fitCount})`
                            : `${item.label} ${item.fitCount} 个来源`}
                        </span>
                      </span>
                    );
                  })}
                </div>

                <div
                  aria-hidden="true"
                  className="mt-2 flex h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--xr-surface-2)" }}
                >
                  {stanceSummary.map((item) => {
                    const visual = getStanceVisual(item.tone);
                    const widthPct = (item.fitCount / stanceFitTotal) * 100;
                    return (
                      <div
                        key={item.id}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full shrink-0 transition-[width] duration-300 ease-out ${visual.barClass}`}
                      />
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* 3. ★ 最贴近参照卡（二级浅面，无嵌套重框） */}
        {anchorNode && (() => {
          const anchorStance = anchorNode.node.stanceId
            ? stanceById[anchorNode.node.stanceId]
            : undefined;
          const anchorStanceVisual = anchorStance
            ? getStanceVisual(anchorStance.tone)
            : null;
          return (
          <div className="xr-divider mt-3 border-t pt-2.5">
            <button
              type="button"
              onClick={() => onSelectNode(anchorNode.node.id)}
              className="xr-slab xr-slab-interactive group flex w-full flex-row items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="xr-accent-ink shrink-0 font-bold">
                  {isEn ? "★ Closest:" : "★ 最贴近："}
                </span>
                {anchorStance && anchorStanceVisual && (
                  <span
                    className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${anchorStanceVisual.pillClass}`}
                  >
                    {anchorStance.label}
                  </span>
                )}
                {anchorNode.node.scenarioLabel && (
                  <span className="xr-pill-accent inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none">
                    {isEn
                      ? `Case: ${anchorNode.node.scenarioLabel}`
                      : `处境：${anchorNode.node.scenarioLabel}`}
                  </span>
                )}
                <span className="xr-ink shrink-0 font-semibold">
                  {anchorAuthor}
                </span>
                <span aria-hidden="true" className="xr-ink-3">
                  ·
                </span>
                <span className="xr-ink-2 min-w-0 leading-relaxed">
                  {isEn ? `"${anchorClaim}"` : `“${anchorClaim}”`}
                </span>
                {anchorNode.node.circuitBreaker && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      anchorNode.node.circuitBreaker.kind === "corroborated"
                        ? "xr-pill-accent"
                        : "xr-pill-warn"
                    }`}
                  >
                    {anchorNode.node.circuitBreaker.kind === "corroborated"
                      ? isEn
                        ? "✓ External match"
                        : "✓ 站外有佐证"
                      : isEn
                        ? "⚠ External update"
                        : "⚠ 站外提示变化"}
                  </span>
                )}
              </div>
              <span className="xr-accent-ink shrink-0 text-[11px] font-semibold group-hover:underline">
                {isEn ? "View →" : "查看 →"}
              </span>
            </button>
          </div>
          );
        })()}

        {!anchorNode && primaryNearFit && (() => {
          const nearStance = primaryNearFit.node.stanceId
            ? stanceById[primaryNearFit.node.stanceId]
            : undefined;
          const nearStanceVisual = nearStance
            ? getStanceVisual(nearStance.tone)
            : null;
          return (
          <div className="xr-divider mt-3 border-t pt-2.5">
            <button
              type="button"
              onClick={() => onSelectNode(primaryNearFit.node.id)}
              className="xr-slab-warn group flex w-full flex-row items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="xr-warn-ink shrink-0 font-bold">
                  {isEn
                    ? `★ Closest (${primaryNearFitGap} ${primaryNearFitGap === 1 ? "gap" : "gaps"}):`
                    : `★ 最接近参考（仅差 ${primaryNearFitGap} 项）：`}
                </span>
                {nearStance && nearStanceVisual && (
                  <span
                    className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${nearStanceVisual.pillClass}`}
                  >
                    {nearStance.label}
                  </span>
                )}
                {primaryNearFit.node.scenarioLabel && (
                  <span className="xr-pill-accent inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none">
                    {isEn
                      ? `Case: ${primaryNearFit.node.scenarioLabel}`
                      : `处境：${primaryNearFit.node.scenarioLabel}`}
                  </span>
                )}
                <span className="xr-ink shrink-0 font-semibold">
                  {primaryNearFit.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")}
                </span>
                <span aria-hidden="true" className="xr-ink-3">
                  ·
                </span>
                <span className="xr-ink-2 min-w-0 leading-relaxed">
                  {isEn
                    ? `"${resolveDisplayHeadline(primaryNearFit.node)}"`
                    : `“${resolveDisplayHeadline(primaryNearFit.node)}”`}
                </span>
                {primaryNearFit.primaryConflictShortLabel && (
                  <span className="xr-pill-warn shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold">
                    {isEn
                      ? `Only misses "${primaryNearFit.primaryConflictShortLabel}"`
                      : `仅差「${primaryNearFit.primaryConflictShortLabel}」`}
                  </span>
                )}
              </div>
              <span className="xr-warn-ink shrink-0 text-[11px] font-semibold group-hover:underline">
                {isEn ? "View →" : "查看 →"}
              </span>
            </button>
          </div>
          );
        })()}
        </div>
      </div>

      {/* 条件变化提示条 */}
      {tippingPoint ? (
        <div className="xr-slab-accent flex flex-row items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 sm:gap-3 sm:px-4">
          <p className="xr-ink min-w-0 flex-1 text-xs leading-relaxed sm:text-[13px]">
            💡 {tippingPoint.actionText}
          </p>
          <button
            type="button"
            onClick={() => {
              triggerControlPulse(tippingPoint.sliderId, tippingPoint.kind);
              onApplyTippingPoint(tippingPoint);
            }}
            className="xr-btn-primary shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold sm:px-3.5"
          >
            <span className="sm:hidden">{isEn ? "Try →" : "调过去 →"}</span>
            <span className="hidden sm:inline">{isEn ? "Try this →" : "试着调过去 →"}</span>
          </button>
        </div>
      ) : hasPending ? (
        <div className="xr-slab xr-ink-2 rounded-2xl px-4 py-2.5 text-xs">
          {isEn ? "Some prerequisites are still unknown. Confirm your actual situation before drawing a direction." : "部分适用前提仍未知，请按真实情况补充后再比较方向。"}
        </div>
      ) : evaluation.conflictCount === 0 ? (
        !hasAnyActiveCondition ? (
          <div className="xr-slab-accent xr-ink-2 rounded-2xl px-4 py-2.5 text-xs font-medium">
            <span className="hidden md:inline">
              {isEn
                ? '💡 Pick a few conditions on the left (or tap "Not sure" for Kanshan) to filter answers for your situation.'
                : '💡 在左侧选几项你的真实情况（拿不准可点「不清楚」问看山），立刻筛出适合你的建议'}
            </span>
            <span className="md:hidden">
              {isEn
                ? '💡 Tap "Tune" above to pick conditions (or tap "Not sure" for Kanshan).'
                : '💡 点击顶部「调条件」选择你的情况（拿不准可点「不清楚」问看山）'}
            </span>
          </div>
        ) : (
          <div className="xr-slab-fit rounded-2xl px-4 py-2.5 text-xs font-medium">
            {isEn
              ? contextShiftCount > 0
                ? `✓ All ${evaluation.fitCount} views match; check ⚠ cards for external updates.`
                : `✓ All ${evaluation.fitCount} views match your current conditions.`
              : contextShiftCount > 0
                ? `✓ 当前 ${evaluation.fitCount} 条都符合；有「⚠」标记的建议点开核对`
                : `✓ 当前 ${evaluation.fitCount} 条观点都符合你的条件`}
          </div>
        )
      ) : (
        <div className="xr-panel xr-ink-2 rounded-2xl px-4 py-2.5 text-xs">
          {isEn
            ? `Left ${evaluation.conflictCount} answers need 2+ relaxed conditions.`
            : `左侧 ${evaluation.conflictCount} 条卡了多项条件，需放宽两项以上`}
        </div>
      )}

      {/* 视图切换栏（与首页同源分段胶囊） */}
      <div className="hidden md:flex md:flex-wrap md:items-center md:justify-between md:gap-3">
        <div
          role="group"
          aria-label={isEn ? "Display view" : "结果展示方式"}
          className="xr-seg-track hidden flex-wrap rounded-xl p-1 md:inline-flex"
        >
          <button
            type="button"
            aria-pressed={view === "chart"}
            data-active={view === "chart" ? "true" : "false"}
            onClick={() => setView("chart")}
            className="xr-seg-btn rounded-lg px-4 py-2 text-xs font-bold"
          >
            {isEn ? "Quadrant Map" : "沙盘图"}
          </button>
          <button
            type="button"
            aria-pressed={view === "table"}
            data-active={view === "table" ? "true" : "false"}
            onClick={() => setView("table")}
            className="xr-seg-btn rounded-lg px-4 py-2 text-xs font-bold"
          >
            {isEn ? "Condition Table" : "条件对照表"}
          </button>
        </div>
      </div>

      {/* 桌面端主视图：四象限沙盘图 / 条件对照表（仅 md+ 渲染，避免手机端横滑裁切） */}
      <div className="hidden md:block">
      {/* 四象限二维沙盘图 */}
      <div
        role="region"
        data-tour="board"
        aria-label={isEn ? "Four-quadrant comparison board" : "四象限条件对比沙盘图"}
        className={view === "chart" ? "xr-board-shell" : "hidden"}
      >
        {/* 顶部一行极简直观坐标图例 + 立场色彩对照 */}
        <div className="xr-board-legend flex min-w-0 w-full flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs font-semibold sm:px-5">
          {isUnfiltered ? (
            <span className="xr-ink-3">
              {isEn ? "Pick conditions on left to split" : "选左侧条件后自动分流"}
            </span>
          ) : (
            <span className="xr-conflict-ink">
              {isEn ? "❌ Mismatch" : "❌ 不合条件"}
            </span>
          )}

          {stances && stances.length > 0 && (
            <div className="xr-ink-3 flex items-center gap-3 text-[11px] font-medium">
              {stances.map((st) => {
                const sv = getStanceVisual(st.tone);
                return (
                  <span key={st.id} className="inline-flex items-center gap-1">
                    <span className={`h-2 w-2 rounded-full ${sv.dotClass}`} />
                    <span>{st.label}</span>
                  </span>
                );
              })}
            </div>
          )}

          {isUnfiltered ? (
            <span className="xr-ink-2">
              {isEn
                ? `All ${evaluation.evaluatedNodes.length} views`
                : `全部 ${evaluation.evaluatedNodes.length} 条观点`}
            </span>
          ) : (
            <span className={hasPending ? "xr-ink-2" : "xr-fit-ink"}>
              {hasPending ? (isEn ? "○ Candidates to verify" : "○ 候选 · 仍需核对") : (isEn ? "✅ Fits you" : "✅ 适合你")}
            </span>
          )}
        </div>

        {/* 四象限棋盘主画布（单侧 >=7 张时自动舒展至 650px，保障卡间留白） */}
        <div
          ref={boardRef}
          data-unfiltered={isUnfiltered ? "true" : "false"}
          onMouseMove={handleBoardMouseMove}
          onMouseLeave={handleBoardMouseLeave}
          className={`xr-board-canvas relative w-full min-w-0 select-none overflow-hidden transition-[height] duration-300 ease-out ${
            (isUnfiltered
              ? Math.ceil(evaluation.evaluatedNodes.length / 2)
              : Math.max(evaluation.fitCount, evaluation.conflictCount)) >= 7
              ? "h-[650px]"
              : "h-[600px]"
          }`}
        >
          {introActive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
            >
              <div className="xray-board-beam" />
            </div>
          )}
          {!isUnfiltered && (
            <>
              <div
                aria-hidden="true"
                className="xr-quad-left pointer-events-none absolute inset-y-0 left-0 w-1/2"
              />
              <div
                aria-hidden="true"
                className="xr-quad-right pointer-events-none absolute inset-y-0 right-0 w-1/2"
              />
            </>
          )}

          {/* 四象限柔和水印标题（鼠标越靠近四角，对应提示文字越亮起）
              仅在左侧至少答过一题、真正产生四象限分流后才出现；
              空条件态整屏是平的，「更费劲 / 更省事」这类方位标会误导。 */}
          {!isUnfiltered && (
            <>
              <div
                aria-hidden="true"
                data-corner="tl"
                className="xr-quad-label xr-conflict-ink pointer-events-none absolute left-4 top-3.5 select-none text-xs font-bold tracking-wide"
              >
                {isEn ? "High effort · Skip" : "费劲 · 别照抄"}
              </div>
              <div
                aria-hidden="true"
                data-corner="bl"
                className="xr-quad-label xr-conflict-ink pointer-events-none absolute bottom-3.5 left-4 select-none text-xs font-bold tracking-wide"
              >
                {isEn ? "Easy · Still skip" : "省事 · 但别照抄"}
              </div>
              <div
                aria-hidden="true"
                data-corner="tr"
                className="xr-quad-label xr-fit-ink pointer-events-none absolute right-4 top-3.5 select-none text-xs font-bold tracking-wide"
              >
                {isEn ? "Candidates · High effort" : "候选观点 · 投入高"}
              </div>
              <div
                aria-hidden="true"
                data-corner="br"
                className="xr-quad-label xr-fit-ink pointer-events-none absolute bottom-3.5 right-4 select-none text-xs font-bold tracking-wide"
              >
                {isEn ? "Candidates · Easier" : "候选观点 · 省事"}
              </div>
            </>
          )}

          {/* SVG 中央十字分界线 */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${boardSize.width} ${boardSize.height}`}
          >
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`v-${ratio}`}
                x1={boardSize.width * ratio}
                y1={0}
                x2={boardSize.width * ratio}
                y2={boardSize.height}
                stroke="var(--xr-grid-minor)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}
            {[0.25, 0.75].map((ratio) => (
              <line
                key={`h-${ratio}`}
                x1={0}
                y1={boardSize.height * ratio}
                x2={boardSize.width}
                y2={boardSize.height * ratio}
                stroke="var(--xr-grid-minor)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />
            ))}

            <line
              x1={0}
              y1={boardSize.height * 0.5}
              x2={boardSize.width}
              y2={boardSize.height * 0.5}
              stroke="var(--xr-grid-major)"
              strokeDasharray="6 6"
              strokeWidth="1.25"
            />
            {!isUnfiltered && (
              <line
                x1={boardSize.width * 0.5}
                y1={0}
                x2={boardSize.width * 0.5}
                y2={boardSize.height}
                stroke="var(--xr-grid-major)"
                strokeDasharray="6 6"
                strokeWidth="1.5"
              />
            )}
          </svg>

          {/* 定宽防重叠可交互回答胶囊 */}
          {evaluation.evaluatedNodes.map((item, idx) => {
            const isFit = item.status === "fit";
            const dot = getVoteDotSize(item.node.voteupCount, isEn);
            const isSelected = selectedNodeId === item.node.id;
            const isCardExpanded =
              hoveredNodeId === item.node.id || keyboardFocusNodeId === item.node.id;
            const pxX = (item.x / 100) * boardSize.width;
            const pxY = (item.y / 100) * boardSize.height;
            const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
            const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
            const headline = getBoardCardHeadline(item.node, isEn);

            const matchedChoiceLabels = getMatchedChoiceLabels(item, slidersById);
            const commentNuance = resolveCommentNuance(item.node);
            const isNearFit = Boolean(nearFitIdMap[item.node.id]);
            const freshness = evaluateAnswerFreshness(
              item.node.editTime,
              isFastMoving,
              freshnessNowSec,
            );
            const promoCue = resolvePromoCue(item.node);
            const hasFitSignalPills =
              (isFit || isUnfiltered) &&
              ((freshness.isOlder && Boolean(freshness.yearMonth)) ||
                commentNuance.hasNuance ||
                promoCue.hasPromoCue);
            const hasMicroPips =
              isNearFit ||
              (isFit && Boolean(item.node.circuitBreaker)) ||
              hasFitSignalPills;

            let pulseRingClass = "";
            if (controlPulse) {
              const pulseReq = item.requirements.find(
                (r) => r.sliderId === controlPulse.sliderId,
              );
              const pulseSlider = slidersById[controlPulse.sliderId];
              if (controlPulse.kind === "range") {
                const rangeVal = pulseSlider
                  ? getRangeSelection(pulseSlider, selections)
                  : null;
                if (pulseReq && rangeVal !== null) {
                  pulseRingClass = pulseReq.passed ? "xr-pulse-hit" : "xr-pulse-block";
                }
              } else {
                const choiceSel = pulseSlider
                  ? getChoiceSelection(pulseSlider, selections)
                  : [];
                const hasActiveChoice =
                  isCustomConditionLevel(choiceSel) || choiceSel.length > 0;
                if (pulseReq && hasActiveChoice) {
                  pulseRingClass = pulseReq.passed ? "xr-pulse-hit" : "xr-pulse-block";
                }
              }
            }

            return (
              <div
                key={item.node.id}
                style={{
                  transform: `translate3d(${pxX}px, ${pxY}px, 0) translate(-50%, -50%)`,
                }}
                className={`xray-node-pos absolute left-0 top-0 ${
                  isCardExpanded
                    ? "z-40"
                    : isSelected
                      ? "z-30"
                      : isFit
                        ? "z-20"
                        : "z-10"
                }`}
              >
                <button
                  type="button"
                  data-state={
                    isUnfiltered
                      ? "unfiltered"
                      : isFit
                        ? (item.pendingRequirements?.length ? "pending" : "fit")
                        : isNearFit
                          ? "near"
                          : "conflict"
                  }
                  data-tour-card="true"
                  data-stance={stance?.tone ?? "neutral"}
                  data-expanded={isCardExpanded ? "true" : "false"}
                  data-pending={item.pendingRequirements?.length ? "true" : "false"}
                  data-selected={isSelected ? "true" : "false"}
                  onClick={() => {
                    if (introActive) setIntroActive(false);
                    onSelectNode(item.node.id);
                  }}
                  onMouseEnter={() => setHoveredNodeId(item.node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onFocus={() => setKeyboardFocusNodeId(item.node.id)}
                  onBlur={() =>
                    setKeyboardFocusNodeId((prev) =>
                      prev === item.node.id ? null : prev,
                    )
                  }
                  style={
                    introActive
                      ? {
                          animationDelay: `${calcDealDelayMs(
                            idx,
                            evaluation.evaluatedNodes.length,
                          )}ms`,
                        }
                      : undefined
                  }
                  className={`xr-node-card group block w-[200px] px-3 py-2.5 text-left ${pulseRingClass} ${
                    introActive ? "xray-card-drop" : ""
                  }`}
                >
                  {/* 常态极简层：顶部独立立场与处境行 + 核心观点 + 底行（答主 / 极小信号徽标） */}
                  {((stance && stanceVisual) || item.node.scenarioLabel) && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-1">
                      {stance && stanceVisual && (
                        <span
                          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                        >
                          {stance.label}
                        </span>
                      )}
                      {item.node.scenarioLabel && (
                        <span
                          title={
                            isEn
                              ? `Case: ${item.node.scenarioLabel}`
                              : `处境：${item.node.scenarioLabel}`
                          }
                          className="xr-pill-accent inline-flex max-w-[122px] items-center truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none"
                        >
                          {isEn
                            ? `Case: ${item.node.scenarioLabel}`
                            : `处境：${item.node.scenarioLabel}`}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <span
                      title={dot.label}
                      className={`mt-1 inline-block shrink-0 rounded-full ${
                        dot.neutral
                          ? "border-2 bg-transparent"
                          : (isFit || isUnfiltered) && stanceVisual
                            ? stanceVisual.dotClass
                            : ""
                      }`}
                      style={{
                        width: dot.size,
                        height: dot.size,
                        borderColor: dot.neutral ? "var(--xr-ink-3)" : undefined,
                        backgroundColor:
                          dot.neutral || ((isFit || isUnfiltered) && stanceVisual)
                            ? undefined
                            : isUnfiltered
                              ? "var(--xr-ink-3)"
                              : isFit
                                ? "var(--xr-fit-dot)"
                                : "var(--xr-conflict-dot)",
                        boxShadow:
                          dot.neutral || isUnfiltered
                            ? undefined
                            : isFit
                              ? "0 0 0 3px var(--xr-fit-soft)"
                              : "0 0 0 3px var(--xr-conflict-soft)",
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-bold leading-snug ${
                          isFit || isUnfiltered ? "xr-ink" : "xr-conflict-ink"
                        }`}
                      >
                        {headline}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[10px]">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {!isFit && !isUnfiltered && (
                            <span className="xr-pill-conflict shrink-0 rounded px-1.5 py-0.5 font-bold">
                              {isEn
                                ? `Mismatch: ${item.primaryConflictShortLabel}${
                                    item.failedRequirements.length > 1
                                      ? ` +${item.failedRequirements.length - 1}`
                                      : ""
                                  }`
                                : `不满足：${item.primaryConflictShortLabel}${
                                    item.failedRequirements.length > 1
                                      ? ` 等${item.failedRequirements.length}项`
                                      : ""
                                  }`}
                            </span>
                          )}
                          <span className="xr-ink-3 truncate font-medium">
                            {item.node.authorName
                              ? item.node.authorName
                              : isEn
                                ? "Zhihu Answer"
                                : "知乎回答"}
                          </span>
                        </div>

                        {!isCardExpanded && hasMicroPips && (
                          <div className="flex shrink-0 items-center gap-1">
                            {isNearFit && (
                              <span
                                title={
                                  isEn
                                    ? `Near match · ${item.failedRequirements.length} gap`
                                    : `近似参考 · 仅差 ${item.failedRequirements.length} 项`
                                }
                                className="xr-pill-warn rounded px-1 py-0.5 text-[9.5px] font-bold leading-none"
                              >
                                {isEn ? `${item.failedRequirements.length} gap` : `差${item.failedRequirements.length}项`}
                              </span>
                            )}
                            {isFit && item.node.circuitBreaker && (
                              <span
                                title={
                                  item.node.circuitBreaker.kind === "corroborated"
                                    ? isEn
                                      ? "External match"
                                      : "站外有佐证"
                                    : isEn
                                      ? "External update"
                                      : "站外提示变化"
                                }
                                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-extrabold leading-none ${
                                  item.node.circuitBreaker.kind === "corroborated"
                                    ? "xr-pill-accent"
                                    : "xr-pill-warn"
                                }`}
                              >
                                {item.node.circuitBreaker.kind === "corroborated" ? "✓" : "⚠"}
                              </span>
                            )}
                            {commentNuance.hasNuance && (isFit || isUnfiltered) && (
                              <span
                                title={isEn ? "Comment nuance" : "评论有补充"}
                                className="xr-pill-nuance inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] leading-none"
                              >
                                💬
                              </span>
                            )}
                            {freshness.isOlder &&
                              freshness.yearMonth &&
                              (isFit || isUnfiltered) && (
                                <span
                                  title={freshnessHint(item.node.editTime)}
                                  className="xr-pill-warn inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] leading-none"
                                >
                                  ⏱
                                </span>
                              )}
                            {promoCue.hasPromoCue && (isFit || isUnfiltered) && (
                              <span
                                title={isEn ? "Promo phrasing" : "含推广表述"}
                                className="xr-pill-warn inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] leading-none"
                              >
                                📢
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 鼠标悬停 / 键盘聚焦后在原卡片内平滑展开的补充信息 */}
                  <div
                    data-expanded={isCardExpanded ? "true" : "false"}
                    className="xr-card-expand"
                  >
                    <div className="xr-card-expand-inner">
                      <div className="xr-divider mt-2 space-y-1.5 border-t pt-2 text-[10px]">
                        {(isNearFit || isUnfiltered || isFit) && (
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            {isNearFit && (
                              <span className="xr-pill-warn inline-flex items-center rounded-md px-1.5 py-0.5 font-bold leading-none">
                                {isEn
                                  ? `Near match · ${item.failedRequirements.length} gap`
                                  : `近似参考 · 仅差 ${item.failedRequirements.length} 项`}
                              </span>
                            )}
                            {isUnfiltered ? (
                              <span className="xr-ink-3 font-medium">
                                {isEn
                                  ? `${item.requirements.length} conditions`
                                  : `含 ${item.requirements.length} 项前提`}
                              </span>
                            ) : isFit ? (
                              <span className="xr-fit-ink font-semibold">
                                {isEn
                                  ? `✓ ${item.passedRequirements.length} met${item.pendingRequirements?.length ? " · ○ " + item.pendingRequirements.length + " unverified" : ""}`
                                  : `✓ 已符合 ${item.passedRequirements.length} 项${item.pendingRequirements?.length ? " · ○ 待核对 " + item.pendingRequirements.length + " 项" : ""}`}
                              </span>
                            ) : null}
                          </div>
                        )}

                        {((isFit && item.node.circuitBreaker) ||
                          hasFitSignalPills ||
                          (isFit && matchedChoiceLabels.length > 0)) && (
                          <div className="flex flex-wrap items-center gap-1">
                            {isFit && item.node.circuitBreaker && (
                              <span
                                className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold leading-none ${
                                  item.node.circuitBreaker.kind === "corroborated"
                                    ? "xr-pill-accent"
                                    : "xr-pill-warn"
                                }`}
                              >
                                {item.node.circuitBreaker.kind === "corroborated"
                                  ? isEn
                                    ? "✓ External match"
                                    : "✓ 站外有佐证"
                                  : isEn
                                    ? "⚠ External update"
                                    : "⚠ 站外提示变化"}
                              </span>
                            )}
                            {hasFitSignalPills && freshness.isOlder && freshness.yearMonth && (
                              <span className="xr-pill-warn inline-flex items-center rounded-full px-1.5 py-0.5 font-bold leading-none">
                                {isEn
                                  ? `⏱ ${freshness.yearMonth} older`
                                  : `⏱ ${freshness.yearMonth} 较早`}
                              </span>
                            )}
                            {hasFitSignalPills && commentNuance.hasNuance && (
                              <span className="xr-pill-nuance inline-flex items-center rounded-full px-1.5 py-0.5 font-bold leading-none">
                                {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                              </span>
                            )}
                            {hasFitSignalPills && promoCue.hasPromoCue && (
                              <span className="xr-pill-warn inline-flex items-center rounded-full px-1.5 py-0.5 font-bold leading-none">
                                {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
                              </span>
                            )}
                            {isFit && matchedChoiceLabels.length > 0 && (
                              <span className="xr-pill-accent inline-flex max-w-[164px] items-center truncate rounded px-1.5 py-0.5 font-semibold leading-none">
                                {isEn
                                  ? `✓ ${matchedChoiceLabels[0]}`
                                  : `✓ 贴合「${matchedChoiceLabels[0]}」`}
                                {matchedChoiceLabels.length > 1
                                  ? ` +${matchedChoiceLabels.length - 1}`
                                  : ""}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="xr-accent-ink text-right text-[10px] font-semibold">
                          {isEn ? "Open summary →" : "点开看摘要 →"}
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            );
          })}

          {isFilteringActive && !hasPending && evaluation.fitCount === 0 && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-1/2 items-center justify-center p-6">
              <div
                className="xr-panel pointer-events-auto max-w-[300px] p-4 text-center"
                style={{ borderColor: "var(--xr-warn-border)" }}
              >
                <p className="xr-ink text-xs font-bold leading-relaxed">
                  {nearFitNodes.length > 0
                    ? isEn
                      ? `No full match yet · ${nearFitNodes.length} near-match ${nearFitNodes.length === 1 ? "answer" : "answers"} (${primaryNearFitGap} gap) highlighted on the left`
                      : `当前条件较严，暂无完全匹配 · 左侧已标出 ${nearFitNodes.length} 条观点「仅差 ${primaryNearFitGap} 项」近似参考`
                    : isEn
                      ? "No answers match all current conditions yet."
                      : "当前条件较严，暂无完全匹配"}
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {tippingPoint && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerControlPulse(tippingPoint.sliderId, tippingPoint.kind);
                        onApplyTippingPoint(tippingPoint);
                      }}
                      className="xr-btn-primary px-3.5 py-1.5 text-xs"
                    >
                      {tippingPoint.actionText}
                    </button>
                  )}
                  {primaryNearFit && (
                    <button
                      type="button"
                      onClick={() => onSelectNode(primaryNearFit.node.id)}
                      className="xr-pill-warn cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
                    >
                      {isEn
                        ? `Inspect closest (${primaryNearFitGap} gap) →`
                        : "查看首条近似参考 →"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 条件对照矩阵表视图（可视化打勾 / 打叉矩阵） */}
      {view === "table" && (
        <div className="xr-table-shell" data-tour="table">
          <table
            aria-label={isEn ? "Condition comparison matrix" : "条件对照矩阵表"}
            className="w-full table-fixed min-w-0 text-left text-sm 2xl:table-auto"
          >
            <thead className="xr-table-head text-xs">
              <tr>
                <th scope="col" className="xr-ink w-[24%] px-2.5 py-3 font-bold 2xl:w-[250px] 2xl:px-4">
                  {isEn ? "Viewpoint / Author" : "核心观点 / 答主"}
                </th>
                <th scope="col" className="xr-ink w-[12%] whitespace-nowrap px-1 py-3 text-center font-bold 2xl:w-auto 2xl:px-2.5">
                  {isEn ? "Status" : "当前结论"}
                </th>
                {sliders.map((slider) => {
                  const currentTag = formatSliderCurrentHeader(slider, selections, isEn);
                  return (
                    <th
                      key={slider.id}
                      scope="col"
                      className="min-w-0 px-1 py-3 text-center align-top 2xl:min-w-[104px] 2xl:px-2"
                    >
                      <div className="xr-ink truncate font-bold">{slider.shortLabel}</div>
                      <div
                        title={currentTag}
                        className="xr-accent-ink mt-0.5 truncate text-[10.5px] font-normal 2xl:text-[11px]"
                      >
                        {isEn ? `Now: ${currentTag}` : `当前：${currentTag}`}
                      </div>
                    </th>
                  );
                })}
                <th scope="col" className="xr-ink w-[13%] whitespace-nowrap px-2 py-3 text-right font-bold 2xl:w-auto 2xl:px-4">
                  {isEn ? "Summary" : "摘要依据"}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...fitNodes, ...conflictNodes].map((item) => {
                const stance = item.node.stanceId ? stanceById[item.node.stanceId] : undefined;
                const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                const headline = resolveDisplayHeadline(item.node);
                const isColumn = isZhihuColumn(item.node);
                const commentNuance = resolveCommentNuance(item.node);
                const isNearFit = Boolean(nearFitIdMap[item.node.id]);
                const freshness = evaluateAnswerFreshness(
                  item.node.editTime,
                  isFastMoving,
                  freshnessNowSec,
                );
                const promoCue = resolvePromoCue(item.node);
                const showSignals = item.status === "fit" || isUnfiltered;

                return (
                  <tr
                    key={item.node.id}
                    data-tour-row="true"
                    className="xr-table-row align-middle"
                  >
                    {/* 第 1 列：立场 + 一句话核心观点 + 答主 + 熔断徽章 */}
                    <td className="min-w-0 px-2.5 py-3 2xl:max-w-[280px] 2xl:px-4 2xl:py-3.5">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${stanceVisual.pillClass}`}
                          >
                            {stance.label}
                          </span>
                        )}
                        {item.node.scenarioLabel && (
                          <span className="xr-pill-accent inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {isEn
                              ? `Case: ${item.node.scenarioLabel}`
                              : `处境：${item.node.scenarioLabel}`}
                          </span>
                        )}
                        {isNearFit && (
                          <span className="xr-pill-warn inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {isEn
                              ? `Near match · ${item.failedRequirements.length} gap`
                              : `近似参考 · 仅差 ${item.failedRequirements.length} 项`}
                          </span>
                        )}
                        {item.status === "fit" && item.node.circuitBreaker && (
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                              item.node.circuitBreaker.kind === "corroborated"
                                ? "xr-pill-accent"
                                : "xr-pill-warn"
                            }`}
                          >
                            {item.node.circuitBreaker.kind === "corroborated"
                              ? isEn
                                ? "✓ External match"
                                : "✓ 站外有佐证"
                              : isEn
                                ? "⚠ External update"
                                : "⚠ 站外提示变化"}
                          </span>
                        )}
                        {showSignals && freshness.isOlder && freshness.yearMonth && (
                          <span className="xr-pill-warn inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {isEn
                              ? `⏱ ${freshness.yearMonth} older`
                              : `⏱ ${freshness.yearMonth} 较早`}
                          </span>
                        )}
                        {showSignals && commentNuance.hasNuance && (
                          <span className="xr-pill-nuance inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                          </span>
                        )}
                        {showSignals && promoCue.hasPromoCue && (
                          <span className="xr-pill-warn inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectNode(item.node.id)}
                        className="xr-ink line-clamp-2 text-left text-xs font-bold leading-snug transition-colors hover:text-[var(--xr-accent)] sm:text-[13px]"
                      >
                        {headline}
                      </button>
                      <p className="xr-ink-3 mt-1 truncate text-[11px]">
                        {item.node.authorName ?? (isEn ? "Zhihu Answer" : "知乎回答")}
                        {isColumn ? (isEn ? " · Column" : " · 专栏") : ""}
                        <span title={freshnessHint(item.node.editTime)}>
                          {freshnessSuffix(item.node.editTime)}
                        </span>
                      </p>
                    </td>

                    {/* 第 2 列：当前结论状态胶囊 */}
                    <td className="px-1 py-3 text-center 2xl:whitespace-nowrap 2xl:px-3 2xl:py-3.5">
                      {isUnfiltered ? (
                        <span className="xr-pill-neutral inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-semibold 2xl:px-2.5 2xl:py-1 2xl:text-xs">
                          {isEn ? "Unfiltered" : "待筛选"}
                        </span>
                      ) : item.status === "fit" ? (
                        <span className={`${item.pendingRequirements?.length ? "xr-pill-neutral" : "xr-pill-fit"} inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-bold 2xl:px-2.5 2xl:py-1 2xl:text-xs`}>
                          {item.pendingRequirements?.length ? (isEn ? "○ Verify first" : "○ 尚待核对") : (isEn ? "✓ Fits you" : "✓ 可以看")}
                        </span>
                      ) : (
                        <span className="xr-pill-conflict inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-bold 2xl:px-2.5 2xl:py-1 2xl:text-xs">
                          {isEn ? "✕ Skip" : "✕ 别照抄"}
                        </span>
                      )}
                    </td>

                    {/* 中间 N 列：每个条件的超短打勾/打叉胶囊 */}
                    {sliders.map((slider) => {
                      const req = item.requirements.find((r) => r.sliderId === slider.id);
                      const cell = formatMatrixCell(slider, req, isEn);

                      if (cell.status === "any") {
                        return (
                          <td
                            key={slider.id}
                            className="px-1 py-3 text-center 2xl:whitespace-nowrap 2xl:px-2.5 2xl:py-3.5"
                          >
                            <span
                              title={cell.tooltip}
                              className="xr-pill-neutral inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[10.5px] font-medium 2xl:px-2.5 2xl:text-[11px]"
                            >
                              {cell.badge}
                            </span>
                          </td>
                        );
                      }

                      if (cell.status === "pass") {
                        return (
                          <td
                            key={slider.id}
                            className="px-1 py-3 text-center 2xl:whitespace-nowrap 2xl:px-2.5 2xl:py-3.5"
                          >
                            <div
                              title={cell.tooltip}
                              className="inline-flex max-w-full flex-col items-center gap-0.5"
                            >
                              <span className="xr-pill-fit inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[10.5px] font-bold 2xl:px-2.5 2xl:text-[11px]">
                                {cell.badge}
                              </span>
                              {cell.subtext && (
                                <span className="xr-ink-3 max-w-full truncate text-[10px] 2xl:max-w-[96px]">
                                  {cell.subtext}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={slider.id}
                          className="px-1 py-3 text-center 2xl:whitespace-nowrap 2xl:px-2.5 2xl:py-3.5"
                        >
                          <span
                            title={cell.tooltip}
                            className="xr-pill-conflict inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[10.5px] font-bold 2xl:max-w-[116px] 2xl:px-2.5 2xl:text-[11px]"
                          >
                            {cell.badge}
                          </span>
                        </td>
                      );
                    })}

                    {/* 最后 1 列：查看摘要按钮 */}
                    <td className="whitespace-nowrap px-2 py-3 text-right 2xl:px-4 2xl:py-3.5">
                      <button
                        type="button"
                        onClick={() => onSelectNode(item.node.id)}
                        className="xr-btn-soft-accent inline-flex items-center rounded-lg px-2 py-1 text-[11px] 2xl:px-2.5 2xl:text-xs"
                      >
                        {isEn ? "View →" : "查看摘要 →"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>

      {/* 手机端分组竖排卡片流（仅 < md 展示，0 横向滚动，结论清晰可读） */}
      <div className="space-y-4 md:hidden">
        {/* 分组 1：✅ 适合你 / 待筛选全部回答（默认展开） */}
        <div className="space-y-2.5">
          <div
            data-tour="results-head-mobile"
            className="flex items-center justify-between gap-2 px-0.5"
          >
            <h3
              className={`flex items-center gap-1.5 text-sm font-extrabold ${
                isUnfiltered || hasPending ? "xr-ink" : "xr-fit-ink"
              }`}
            >
              <span>
                {isUnfiltered
                  ? isEn
                    ? `All views (${mobileFitNodes.length})`
                    : `全部观点（${mobileFitNodes.length} 条）`
                  : isEn
                    ? `Candidates (${mobileFitNodes.length}) · ${evaluation.pendingCount ?? 0} pending`
                    : `候选观点 ${mobileFitNodes.length} 条 · 待核对 ${evaluation.pendingCount ?? 0} 条`}
              </span>
            </h3>
            <span className="xr-ink-3 text-[11px] font-medium">
              {isEn ? "Tap card for summary" : "点卡片看摘要"}
            </span>
          </div>

          {mobileFitNodes.length === 0 ? (
            <div className="space-y-2.5">
              <div className="xr-panel px-4 py-5 text-center">
                <p className="xr-ink-2 text-xs font-semibold">
                  {isEn
                    ? "No answers match all current conditions yet."
                    : "当前条件下暂无完全符合的回答"}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(true)}
                  className="xr-btn-primary mt-3 px-4 py-1.5 text-xs"
                >
                  {isEn ? "Adjust your conditions" : "调整你的条件"}
                </button>
              </div>
              {primaryNearFit && (
                <button
                  type="button"
                  data-tour-card="true"
                  data-state="near"
                  data-selected="false"
                  onClick={() => onSelectNode(primaryNearFit.node.id)}
                  className="xr-mobile-card w-full p-3.5 text-left"
                >
                  <div className="xr-warn-ink flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span>
                      {isEn
                        ? `★ Closest near match (${primaryNearFitGap} gap)`
                        : `★ 最接近参考（仅差 ${primaryNearFitGap} 项）`}
                    </span>
                    <span>{isEn ? "Details →" : "详情 →"}</span>
                  </div>
                  <p className="xr-ink mt-1.5 line-clamp-2 text-sm font-bold leading-snug">
                    {resolveDisplayHeadline(primaryNearFit.node)}
                  </p>
                  {primaryNearFit.node.scenarioLabel && (
                    <span className="xr-pill-accent mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                      {isEn
                        ? `Case: ${primaryNearFit.node.scenarioLabel}`
                        : `处境：${primaryNearFit.node.scenarioLabel}`}
                    </span>
                  )}
                  {primaryNearFit.primaryConflictShortLabel && (
                    <p className="xr-warn-ink mt-1 text-[11px]">
                      {isEn
                        ? `Only misses "${primaryNearFit.primaryConflictShortLabel}"`
                        : `仅差「${primaryNearFit.primaryConflictShortLabel}」`}
                    </p>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {mobileFitNodes.map((item, idx) => {
                const isSelected = selectedNodeId === item.node.id;
                const stance = item.node.stanceId
                  ? stanceById[item.node.stanceId]
                  : undefined;
                const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                const headline = resolveDisplayHeadline(item.node);
                const matchedChoiceLabels = getMatchedChoiceLabels(item, slidersById);
                const commentNuance = resolveCommentNuance(item.node);
                const freshness = evaluateAnswerFreshness(
                  item.node.editTime,
                  isFastMoving,
                  freshnessNowSec,
                );
                const promoCue = resolvePromoCue(item.node);
                const voteInfo =
                  item.node.voteupCount !== null
                    ? getVoteDotSize(item.node.voteupCount, isEn)
                    : null;
                const authorText =
                  (item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")) +
                  freshnessSuffix(item.node.editTime);

                return (
                  <button
                    key={item.node.id}
                    type="button"
                    data-tour-card="true"
                    data-state={isUnfiltered ? "unfiltered" : item.pendingRequirements?.length ? "pending" : "fit"}
                    data-pending={item.pendingRequirements?.length ? "true" : "false"}
                  data-selected={isSelected ? "true" : "false"}
                    onClick={() => {
                      if (introActive) setIntroActive(false);
                      onSelectNode(item.node.id);
                    }}
                    style={
                      introActive
                        ? {
                            animationDelay: `${calcDealDelayMs(
                              idx,
                              mobileFitNodes.length,
                            )}ms`,
                          }
                        : undefined
                    }
                    className={`xr-mobile-card w-full p-3.5 text-left ${
                      introActive ? "xray-card-drop" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${stanceVisual.pillClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${stanceVisual.dotClass}`}
                            />
                            <span>{stance.label}</span>
                          </span>
                        )}
                        {item.node.scenarioLabel && (
                          <span className="xr-pill-accent inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                            {isEn
                              ? `Case: ${item.node.scenarioLabel}`
                              : `处境：${item.node.scenarioLabel}`}
                          </span>
                        )}
                        {item.node.circuitBreaker && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.node.circuitBreaker.kind === "corroborated"
                                ? "xr-pill-accent"
                                : "xr-pill-warn"
                            }`}
                          >
                            {item.node.circuitBreaker.kind === "corroborated"
                              ? isEn
                                ? "✓ External match"
                                : "✓ 站外有佐证"
                              : isEn
                                ? "⚠ External update"
                                : "⚠ 站外提示变化"}
                          </span>
                        )}
                      </div>
                      <span className="xr-accent-ink shrink-0 text-[11px] font-semibold">
                        {isEn ? "Details →" : "详情 →"}
                      </span>
                    </div>

                    <p className="xr-ink mt-2 line-clamp-3 text-sm font-bold leading-snug">
                      {headline}
                    </p>

                    <div className="xr-ink-2 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                      <span
                        className={`font-semibold ${
                          isUnfiltered ? "xr-ink-3" : "xr-fit-ink"
                        }`}
                      >
                        {isUnfiltered
                          ? isEn
                            ? `Unfiltered · ${item.requirements.length} conditions`
                            : `待筛选 · 含 ${item.requirements.length} 项前提`
                          : isEn
                            ? `✓ ${item.passedRequirements.length} met${item.pendingRequirements?.length ? " · ○ " + item.pendingRequirements.length + " unverified" : ""}`
                            : `✓ 已符合 ${item.passedRequirements.length} 项${item.pendingRequirements?.length ? " · ○ 待核对 " + item.pendingRequirements.length + " 项" : ""}`}
                      </span>
                      {matchedChoiceLabels.slice(0, 2).map((lbl) => (
                        <span
                          key={lbl}
                          className="xr-pill-accent rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {lbl}
                        </span>
                      ))}
                      <span aria-hidden="true" className="xr-ink-3">
                        ·
                      </span>
                      <span className="xr-ink-2 truncate font-medium">
                        {authorText}
                      </span>
                      {voteInfo && (
                        <>
                          <span aria-hidden="true" className="xr-ink-3">
                            ·
                          </span>
                          <span className="xr-ink-3 tabular-nums">
                            {voteInfo.label}
                          </span>
                        </>
                      )}
                      {((freshness.isOlder && Boolean(freshness.yearMonth)) ||
                        commentNuance.hasNuance ||
                        promoCue.hasPromoCue) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {freshness.isOlder && freshness.yearMonth && (
                            <span className="xr-pill-warn inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {isEn
                                ? `⏱ ${freshness.yearMonth} older`
                                : `⏱ ${freshness.yearMonth} 较早`}
                            </span>
                          )}
                          {commentNuance.hasNuance && (
                            <span className="xr-pill-nuance inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {isEn ? "💬 Comment nuance" : "💬 评论有补充"}
                            </span>
                          )}
                          {promoCue.hasPromoCue && (
                            <span className="xr-pill-warn inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {isEn ? "📢 Promo phrasing" : "📢 含推广表述"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 分组 2：❌ 别照抄（默认展开，可一键折叠收起） */}
        {conflictNodes.length > 0 && (
          <div className="space-y-2.5">
            <button
              type="button"
              aria-expanded={mobileConflictExpanded}
              onClick={() => setMobileConflictExpanded((prev) => !prev)}
              className="xr-pill-conflict flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left text-xs font-bold transition-opacity hover:opacity-90"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--xr-conflict-dot)" }}
                />
                <span>
                  {isEn
                    ? `Skip · ${conflictNodes.length}`
                    : `别照抄 · ${conflictNodes.length} 条`}
                </span>
              </span>
              <span className="xr-conflict-ink text-[11px] font-semibold">
                {mobileConflictExpanded
                  ? isEn
                    ? "Hide ▴"
                    : "收起 ▴"
                  : isEn
                    ? "Show ▾"
                    : "展开 ▾"}
              </span>
            </button>

            {mobileConflictExpanded && (
              <div className="space-y-2.5">
                {conflictNodes.map((item, idx) => {
                  const isSelected = selectedNodeId === item.node.id;
                  const stance = item.node.stanceId
                    ? stanceById[item.node.stanceId]
                    : undefined;
                  const stanceVisual = stance ? getStanceVisual(stance.tone) : null;
                  const headline = resolveDisplayHeadline(item.node);
                  const voteInfo =
                    item.node.voteupCount !== null
                      ? getVoteDotSize(item.node.voteupCount, isEn)
                      : null;
                  const authorText =
                    (item.node.authorName || (isEn ? "Zhihu Answer" : "知乎回答")) +
                    freshnessSuffix(item.node.editTime);

                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      data-tour-card="true"
                      data-state="conflict"
                      data-pending={item.pendingRequirements?.length ? "true" : "false"}
                  data-selected={isSelected ? "true" : "false"}
                      onClick={() => {
                        if (introActive) setIntroActive(false);
                        onSelectNode(item.node.id);
                      }}
                      style={
                        introActive
                          ? {
                              animationDelay: `${calcDealDelayMs(
                                mobileFitNodes.length + idx,
                                mobileFitNodes.length + conflictNodes.length,
                              )}ms`,
                            }
                          : undefined
                      }
                      className={`xr-mobile-card w-full p-3.5 text-left ${
                        introActive ? "xray-card-drop" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.failedRequirements.map((req) => (
                          <span
                            key={req.sliderId}
                            className="xr-pill-conflict inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold"
                          >
                            {isEn
                              ? `Mismatch: ${req.sliderShortLabel || req.sliderLabel}`
                              : `不满足：${req.sliderShortLabel || req.sliderLabel}`}
                          </span>
                        ))}
                        {stance && stanceVisual && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${stanceVisual.pillClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${stanceVisual.dotClass}`}
                            />
                            <span>{stance.label}</span>
                          </span>
                        )}
                        {item.node.scenarioLabel && (
                          <span className="xr-pill-accent inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                            {isEn
                              ? `Case: ${item.node.scenarioLabel}`
                              : `处境：${item.node.scenarioLabel}`}
                          </span>
                        )}
                      </div>

                      <p className="xr-conflict-ink mt-2 line-clamp-3 text-sm font-bold leading-snug">
                        {headline}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <div className="xr-ink-3 flex min-w-0 items-center gap-1.5">
                          <span className="truncate font-medium">{authorText}</span>
                          {voteInfo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 tabular-nums">
                                {voteInfo.label}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="xr-conflict-ink shrink-0 font-semibold">
                          {isEn ? "Why? →" : "看冲突原因 →"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      </div>}

      {/* 手机端条件调节底部抽屉 Bottom Sheet（仅 < md 展示，调参时实时看数量变化） */}
      {!setupMode && mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? "Adjust your situation" : "调整你的真实情况"}
          onClick={() => setMobileSheetOpen(false)}
          className="xr-drawer-backdrop fixed inset-0 z-50 flex flex-col justify-end md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="xr-mobile-sheet flex max-h-[82vh] w-full flex-col overflow-hidden"
          >
            {/* 固定顶栏：拖拽指示条 + 标题 + 实时反馈条 */}
            <div className="xr-divider shrink-0 border-b px-4 pb-3 pt-2.5">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-10 rounded-full"
                style={{ backgroundColor: "var(--xr-line-strong)" }}
              />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="xr-ink text-sm font-extrabold">
                    {isEn ? "Your situation" : "你的真实情况"}
                  </h3>
                  {renderSourceFilterControls()}
                </div>
                <button
                  type="button"
                  aria-label={isEn ? "Close" : "关闭"}
                  onClick={() => setMobileSheetOpen(false)}
                  className="xr-btn-ghost inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {isUnfiltered ? (
                  <span className="xr-pill-neutral inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: "var(--xr-ink-3)" }}
                    />
                    {isEn
                      ? `Unfiltered ${evaluation.evaluatedNodes.length}`
                      : `待筛选 ${evaluation.evaluatedNodes.length}`}
                  </span>
                ) : (
                  <>
                    <span className="xr-pill-fit inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-bold">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: "var(--xr-fit-dot)" }}
                      />
                      {isEn ? `Confirmed ${evaluation.fitCount}` : `已符合 ${evaluation.fitCount}`}
                    </span>
                    {hasPending && <span className="xr-pill-neutral inline-flex shrink-0 rounded-full px-2 py-0.5 font-semibold">
                      {isEn ? `Pending ${evaluation.pendingCount}` : `待核对 ${evaluation.pendingCount}`}
                    </span>}
                    <span className="xr-pill-conflict inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-bold">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: "var(--xr-conflict-dot)" }}
                      />
                      {isEn ? `Skip ${evaluation.conflictCount}` : `别照抄 ${evaluation.conflictCount}`}
                    </span>
                  </>
                )}
                <span className="xr-ink-2 min-w-0 flex-1 leading-snug font-medium">
                  {verdict.headline}
                </span>
              </div>
            </div>

            {/* 中间可滚动条件卡片区 */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
              {renderConditionCards("mobile")}
            </div>

            {/* 底部固定确认 CTA */}
            <div
              className="xr-divider shrink-0 border-t px-4 py-3"
              style={{ backgroundColor: "var(--xr-surface)" }}
            >
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="xr-btn-primary w-full py-2.5 text-center text-sm"
              >
                {isUnfiltered
                  ? isEn
                    ? `View all ${evaluation.evaluatedNodes.length} views`
                    : `查看全部 ${evaluation.evaluatedNodes.length} 条观点`
                  : evaluation.fitCount > 0 || hasPending
                    ? isEn
                      ? `View ${evaluation.fitCount} confirmed views and ${evaluation.pendingCount ?? 0} pending`
                      : `查看 ${evaluation.fitCount} 条已符合 · ${evaluation.pendingCount ?? 0} 条待核对`
                    : isEn
                      ? "Done — view summary"
                      : "暂无完全符合，先收起查看"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
