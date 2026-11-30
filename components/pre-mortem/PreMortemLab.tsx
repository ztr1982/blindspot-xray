"use client";

import "./pre-mortem.css";
import "./checkup.css";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import type { PreMortemScenarioId } from "./pre-mortem-types";
import { buildCardMeta } from "./pre-mortem-evidence";
import { SCENARIO_ORDER, getScenarioContent } from "./pre-mortem-scenarios";
import { CheckupStart } from "./CheckupStart";
import { DecisionCheckup } from "./DecisionCheckup";
import { usePreMortemLive } from "./pre-mortem-live";
import { CHECKUP_COPY, FAMILY_PACKS, getDefinitionFor } from "./checkup-content";
import {
  materializePack,
  repairModelContent,
  type CheckupFamily,
  type CheckupPack,
} from "./checkup-schema";
import {
  classifyDecisionForCheckup,
  safeSandboxHref,
  safeSearchHref,
  type CheckupClassification,
} from "./checkup-classify";

/**
 * 决策推演 · 第一期编排
 *
 * 第一期止于 End Card：不进入旧时间线、不发起旧 plan 预取、不生成时间线。
 * 旧组件（PreMortemSelfCheck / Timeline / Verdict / Dossier / TopBar）与旧 API
 * mode=plan / mode=ask 全部原样保留，供其它调用方继续使用；本流程不触碰它们。
 *
 * 会话规则：sessionId 在 SUBMIT 之前生成，发起任何请求之前就已存在；
 * 进入 Q1 时锁定题包；迟到响应、旧计时器、RESET / CANCEL 一律不得推进流程。
 */

type View = "idle" | "loading" | "flow";

interface Round {
  sessionId: string;
  decision: string;
  locale: "zh" | "en";
  classification: CheckupClassification;
}

interface SandboxEntry {
  src: string | null;
  decision: string;
}

function newSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/** src 必须经过白名单校验；q / claim 是用户原话，绝不改写成预置标题。 */
function readSandboxEntry(): SandboxEntry | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("from") !== "sandbox") return null;
  const rawSrc = params.get("src");
  const src = safeSandboxHref(rawSrc) ? rawSrc : null;
  const decision = (params.get("q") || params.get("claim") || "").trim().slice(0, 80);
  if (!decision) return null;
  return { src, decision };
}

export function PreMortemLab() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const shell = CHECKUP_COPY[isEn ? "en" : "zh"];

  const [view, setViewRaw] = useState<View>("idle");
  const viewRef = useRef<View>("idle");
  const [round, setRound] = useState<Round | null>(null);
  const [pack, setPack] = useState<CheckupPack | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [liveHint, setLiveHint] = useState<string | null>(null);
  const [entrySrc, setEntrySrc] = useState<string | null>(null);
  const activeSessionRef = useRef<string | null>(null);
  const bootRef = useRef(false);
  const submittingRef = useRef(false);

  const goView = useCallback((next: View) => {
    viewRef.current = next;
    setViewRaw(next);
  }, []);

  const { runQuestions, cancel } = usePreMortemLive();

  useEffect(() => () => cancel(), [cancel]);

  /* ── 沙盘带入：只回填输入，不自动开始、不自动发请求 ── */
  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    const parsed = readSandboxEntry();
    if (!parsed) return;
    setEntrySrc(parsed.src);
    setInputValue(parsed.decision);
    setLiveHint(
      locale === "en"
        ? "Carried over from the sandbox. Press start to rehearse this decision."
        : "已从沙盘带入这个决定，点「开始」就能聊三句。",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const examples = useMemo(
    () =>
      SCENARIO_ORDER.map((id) => {
        const meta = buildCardMeta(id, getScenarioContent(id), locale);
        return { id, title: meta.title };
      }),
    [locale],
  );

  const buildLocalPack = useCallback(
    (current: Round, family: CheckupFamily, source: "flagship" | "template" | "fallback"): CheckupPack => {
      const { def } = getDefinitionFor({
        flagshipId: current.classification.flagshipId,
        templateId: current.classification.templateId,
        family,
      });
      return materializePack(def, current.locale, {
        source,
        decision: current.decision,
        flagshipId: current.classification.flagshipId,
        templateId: current.classification.templateId,
        sessionId: current.sessionId,
      });
    },
    [],
  );

  /** 统一清理：取消请求、清计时器、换掉 sessionId，迟到响应立即失效。 */
  const resetRound = useCallback(
    (clearInput: boolean) => {
      cancel();
      activeSessionRef.current = null;
      submittingRef.current = false;
      setPack(null);
      setRound(null);
      goView("idle");
      if (clearInput) {
        setInputValue("");
        setLiveHint(null);
      }
    },
    [cancel, goView],
  );

  /**
   * SUBMIT：sessionId 在任何请求之前生成。
   * 旗舰 / 专用模板命中 → 零模型，立即锁定本地题包。
   * 仅识别 family → 唯一一次开场模型调用；超时、断网、结构损坏一律本地兜底。
   */
  const submit = useCallback(
    (rawDecision: string, pickedId: PreMortemScenarioId | null) => {
      if (submittingRef.current || viewRef.current !== "idle") return;
      const decision = (rawDecision || "").trim().slice(0, 80);
      if (!pickedId && decision.length < 2) return;
      submittingRef.current = true;

      const sessionId = newSessionId();
      activeSessionRef.current = sessionId;
      const contentLocale: "zh" | "en" = locale === "en" ? "en" : "zh";

      let classification: CheckupClassification;
      let text = decision;
      if (pickedId) {
        // 从示例进入且没有输入：显示该卡标题；用户输入永远不被改写。
        const meta = buildCardMeta(pickedId, getScenarioContent(pickedId), locale);
        text = decision || meta.title;
        classification = {
          flagshipId: pickedId,
          templateId: null,
          family: "resource",
          hit: "flagship",
          confidence: "high",
          via: "keyword",
        };
      } else {
        classification = classifyDecisionForCheckup(decision);
      }

      const current: Round = { sessionId, decision: text, locale: contentLocale, classification };
      setRound(current);
      setLiveHint(null);
      const family: CheckupFamily = classification.family;

      if (classification.hit === "flagship" || classification.hit === "template") {
        const localPack = buildLocalPack(current, family, classification.hit);
        setPack(localPack);
        submittingRef.current = false;
        goView("flow");
        return;
      }

      goView("loading");
      void runQuestions({ decision: text, locale: contentLocale, family, sessionId })
        .then((result) => {
          // 迟到响应 / 已 RESET / 已 CANCEL：一律丢弃，绝不替换本轮题目。
          if (activeSessionRef.current !== sessionId || viewRef.current !== "loading") return;
          const localBase = materializePack(FAMILY_PACKS[family], contentLocale, {
            source: "fallback",
            decision: text,
            flagshipId: null,
            templateId: null,
            sessionId,
          });
          if (!result.ok) {
            setPack({ ...localBase, repaired: true });
          } else {
            const repaired = repairModelContent(
              { questions: result.data.questions, closers: result.data.closers },
              localBase,
            );
            setPack({
              ...localBase,
              questions: repaired.questions,
              closers: repaired.closers,
              source: result.data.origin === "model" ? "model" : "fallback",
              repaired: result.data.repaired || repaired.replaced,
            });
          }
          submittingRef.current = false;
          goView("flow");
        })
        .catch(() => {
          if (activeSessionRef.current !== sessionId || viewRef.current !== "loading") return;
          const localBase = buildLocalPack(current, family, "fallback");
          setPack({ ...localBase, repaired: true });
          submittingRef.current = false;
          goView("flow");
        });
    },
    [locale, runQuestions, goView, buildLocalPack],
  );

  const sandboxHref = safeSandboxHref(entrySrc) ?? (pack?.flagshipId ? safeSandboxHref(pack.flagshipId) : null);
  const searchHref = safeSearchHref(pack?.decision ?? inputValue);

  return (
    <div className="pm-shell flex min-h-0 flex-1 flex-col" data-checkup-view={view}>
      {view === "idle" && (
        <CheckupStart
          isEn={isEn}
          shell={shell}
          decision={inputValue}
          onDecisionChange={setInputValue}
          onFreeSubmit={() => submit(inputValue, null)}
          onPick={(id) => submit(inputValue, id)}
          examples={examples}
          hint={liveHint}
          onDismissHint={() => setLiveHint(null)}
        />
      )}

      {view === "loading" && (
        <main className="ck-loading" role="status" aria-live="polite">
          <p className="ck-loading-text">{shell.waiting}</p>
          <button
            type="button"
            className="ck-btn ck-btn-ghost"
            onClick={() => resetRound(false)}
          >
            {shell.cancel}
          </button>
        </main>
      )}

      {view === "flow" && pack && (
        <DecisionCheckup
          key={pack.sessionId}
          pack={pack}
          isEn={isEn}
          shell={shell}
          sandboxHref={sandboxHref}
          searchHref={searchHref}
          onReset={() => resetRound(true)}
          /*
           * P2 回调接缝：第一期**故意留空**。
           * 点击「继续往下走」不会有任何可见变化（这是已确认的产品取舍）；
           * payload 已按 checkup-schema 的契约装配好，P2 只在这里填内容即可，
           * 无需回头改数据流。见 docs/决策推演_P2入口与改名_执行计划_2026-11-30.md §4。
           */
          onContinue={() => {
            // TODO(P2): 三条路 + 推演单从这里接。
          }}
        />
      )}
    </div>
  );
}
