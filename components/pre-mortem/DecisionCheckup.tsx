"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "./checkup.css";
import {
  buildContinuePayload,
  checkThought,
  closerFor,
  echoFor,
  type CheckupContinuePayload,
  type CheckupPack,
  type CheckupShellCopy,
} from "./checkup-schema";
import type { AnswerSnapshot, CheckupQ2Snapshot } from "./journey-schema";

/** 单一状态，不用多个布尔；题号只由计时器推进，不由点击推进。 */
type CheckupState =
  | "q1_typing" | "q1_await" | "q1_echo"
  | "q2_typing" | "q2_await" | "q2_echo"
  | "q3_typing" | "q3_await" | "q3_echo"
  | "closer" | "done";

const TYPING: readonly CheckupState[] = ["q1_typing", "q2_typing", "q3_typing"];
const AWAIT: readonly CheckupState[] = ["q1_await", "q2_await", "q3_await"];
const ECHO: readonly CheckupState[] = ["q1_echo", "q2_echo", "q3_echo"];

function questionIndexOf(state: CheckupState): number {
  const match = /^q([123])_/.exec(state);
  return match ? Number(match[1]) - 1 : -1;
}

export interface DecisionCheckupProps {
  /** 进入 Q1 时锁定的整包内容：本轮语言固定，迟到响应不得替换。 */
  pack: CheckupPack;
  /** 当前 UI 语言（轮内可切，只影响壳文字）。 */
  isEn: boolean;
  shell: CheckupShellCopy;
  sandboxHref: string | null;
  searchHref: string;
  onReset: () => void;
  /** 第二部分的继续出口；payload 已按 checkup-schema 的契约装配好。 */
  onContinue?: (payload: CheckupContinuePayload) => void;
  /**
   * Q2 首次成功作答时触发一次（§10.1）。在 select() 的事件路径里发，
   * 不用渲染 effect 发请求；Q3 不参与生成。
   */
  onQ2Answered?: (snapshot: CheckupQ2Snapshot) => void;
  /** checkup_exit 期间父视图保留本组件 DOM 并置 true，关闭重复点击。 */
  exiting?: boolean;
}

export function DecisionCheckup({
  pack,
  isEn,
  shell,
  sandboxHref,
  searchHref,
  onReset,
  onContinue,
  onQ2Answered,
  exiting = false,
}: DecisionCheckupProps) {
  const [state, setStateRaw] = useState<CheckupState>("q1_typing");
  const stateRef = useRef<CheckupState>("q1_typing");
  const [typed, setTyped] = useState("");
  const [answers, setAnswers] = useState<Array<number | null>>([null, null, null]);
  const answersRef = useRef<Array<number | null>>([null, null, null]);
  const [closer, setCloser] = useState<{ text: string | null; level: 1 | 2 | 3 }>({ text: null, level: 3 });
  const [reduced, setReduced] = useState(false);

  const charTimersRef = useRef<number[]>([]);
  const phaseTimerRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);
  const q2NotifiedRef = useRef(false);

  const go = useCallback((next: CheckupState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);

  const clearCharTimers = useCallback(() => {
    for (const id of charTimersRef.current) window.clearTimeout(id);
    charTimersRef.current = [];
  }, []);

  const clearPhaseTimer = useCallback(() => {
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
  }, []);

  const clearAllTimers = useCallback(() => {
    clearCharTimers();
    clearPhaseTimer();
    runTokenRef.current += 1;
  }, [clearCharTimers, clearPhaseTimer]);

  // 卸载 / RESET 统一清理，旧计时器绝不推进流程。
  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  /* ── 逐字打字：按目标时长反推速度；减少动效时整句一次性渲染 ── */
  useEffect(() => {
    const qi = questionIndexOf(state);
    if (qi < 0 || state !== TYPING[qi]) return;
    const full = pack.questions[qi].prompt;
    const chars = Array.from(full);

    if (reduced) {
      setTyped(full);
      go(AWAIT[qi]);
      return;
    }

    clearCharTimers();
    setTyped("");
    const target = Math.min(2600, Math.max(1400, 1400 + 20 * chars.length));
    const perChar = target / Math.max(1, chars.length);
    const token = ++runTokenRef.current;
    let acc = 0;
    for (let i = 0; i < chars.length; i++) {
      acc += perChar * (i < 3 ? 1.4 : 1);
      const ch = chars[i];
      if (ch === "，" || ch === ",") acc += 120;
      if (ch === "？" || ch === "?" || ch === "。") acc += 260;
      const at = acc;
      const id = window.setTimeout(() => {
        if (runTokenRef.current !== token || stateRef.current !== state) return;
        setTyped(chars.slice(0, i + 1).join(""));
      }, at);
      charTimersRef.current.push(id);
    }
    const doneId = window.setTimeout(() => {
      if (runTokenRef.current !== token || stateRef.current !== state) return;
      go(AWAIT[qi]);
    }, acc + 200);
    charTimersRef.current.push(doneId);
    return () => clearCharTimers();
  }, [state, pack, reduced, go, clearCharTimers]);

  /** 跳过打字：只补全当前文字，不写答案、不推进题号。 */
  const skipTyping = useCallback(() => {
    const qi = questionIndexOf(stateRef.current);
    if (qi < 0 || stateRef.current !== TYPING[qi]) return;
    clearCharTimers();
    runTokenRef.current += 1;
    setTyped(pack.questions[qi].prompt);
    go(AWAIT[qi]);
  }, [pack, go, clearCharTimers]);

  /** 答案只能来自用户点选；连点、非 await 阶段、事件冒泡全部拒绝。 */
  const select = useCallback((optionIndex: number) => {
    const current = stateRef.current;
    const qi = questionIndexOf(current);
    if (qi < 0 || current !== AWAIT[qi]) return;
    if (answersRef.current[qi] !== null) return;
    const option = pack.questions[qi].options[optionIndex];
    if (!option) return;

    clearAllTimers();
    const next = [...answersRef.current];
    next[qi] = optionIndex;
    answersRef.current = next;
    setAnswers(next);
    go(ECHO[qi]);

    // Q2 首次成功作答：发一次真实快照，供父组件决定是否预取第二部分。
    if (qi === 1 && !q2NotifiedRef.current && onQ2Answered) {
      q2NotifiedRef.current = true;
      const snapshotOf = (index: number): AnswerSnapshot => {
        const question = pack.questions[index];
        const chosen = next[index] ?? 0;
        const option = question.options[chosen];
        return {
          prompt: question.prompt,
          optionId: option.id,
          option: option.label,
          index: chosen,
          polarity: option.polarity,
        };
      };
      onQ2Answered({
        sessionId: pack.sessionId,
        decision: pack.decision,
        family: pack.family,
        contentLocale: pack.locale,
        q1: snapshotOf(0),
        q2: snapshotOf(1),
      });
    }

    const delay = qi === 2 ? 600 : 1200;
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = null;
      if (stateRef.current !== ECHO[qi]) return;
      if (qi < 2) {
        setTyped("");
        go(TYPING[qi + 1]);
        return;
      }
      const q1 = pack.questions[0].options[answersRef.current[0] ?? 0]?.polarity ?? null;
      const q2 = pack.questions[1].options[answersRef.current[1] ?? 0]?.polarity ?? null;
      const next = closerFor(pack, q1, q2);
      setCloser(next);
      // 没有收束句就没有可停留的内容，直接给出出口，不留 1.5s 空白拍。
      if (!next.text) {
        go("done");
        return;
      }
      go("closer");
      phaseTimerRef.current = window.setTimeout(() => {
        phaseTimerRef.current = null;
        if (stateRef.current !== "closer") return;
        go("done");
      }, 1500);
    }, delay);
  }, [pack, go, clearAllTimers, onQ2Answered]);

  const qi = questionIndexOf(state);
  const isTyping = qi >= 0 && state === TYPING[qi];
  const isAwait = qi >= 0 && state === AWAIT[qi];
  const isEcho = qi >= 0 && state === ECHO[qi];
  const currentQuestion = qi >= 0 ? pack.questions[qi] : null;
  const chosenIndex = qi >= 0 ? answers[qi] : null;
  const chosenOption = isEcho && chosenIndex !== null ? currentQuestion?.options[chosenIndex] ?? null : null;
  const showOptions = isAwait;
  const answeredCount = answers.filter((a) => a !== null).length;

  const echoText = useMemo(() => {
    if (!isEcho || !chosenOption || qi === 2) return null;
    return echoFor(chosenOption, pack.locale);
  }, [isEcho, chosenOption, qi, pack.locale]);

  const thought = useMemo(() => {
    if (qi !== 1 || !pack.voices) return null;
    return checkThought(pack.voices.thought, pack.locale) ? null : pack.voices.thought;
  }, [qi, pack]);

  const remaining = qi >= 0 ? 3 - (qi + 1) : 0;

  return (
    <div
      className="ck-shell"
      data-theme-source="tokens"
      data-reduced={reduced ? "true" : "false"}
      data-checkup-state={state}
      data-question-index={qi >= 0 ? qi + 1 : 0}
      data-source={pack.source}
      data-content-locale={pack.locale}
      data-ui-locale={isEn ? "en" : "zh"}
      data-session={pack.sessionId}
      data-closer-level={state === "closer" || state === "done" ? closer.level : 0}
      data-answers={answeredCount}
      data-repaired={pack.repaired ? "true" : "false"}
      data-exiting={exiting ? "true" : "false"}
    >
      <header className="ck-topbar">
        <p className="ck-talking" title={pack.decision}>
          <span className="ck-talking-label">{shell.talkingAbout}</span>
          <span className="ck-talking-value">{pack.decision}</span>
        </p>
        {qi >= 0 && state !== "closer" && state !== "done" && (
          <span className="ck-remaining">{shell.remaining(remaining)}</span>
        )}
      </header>

      <div
        className="ck-stage"
        tabIndex={0}
        role="group"
        aria-label={shell.skipTyping}
        data-skip-region="true"
        onClick={(event) => {
          if (!isTyping) return;
          const target = event.target as HTMLElement | null;
          if (target && target.closest("button, input, a, [data-no-skip]")) return;
          event.stopPropagation();
          skipTyping();
        }}
        onKeyDown={(event) => {
          if (!isTyping) return;
          if (event.key !== " " && event.key !== "Enter") return;
          const target = event.target as HTMLElement | null;
          if (target && target !== event.currentTarget && target.closest("button, input, a")) return;
          event.preventDefault();
          event.stopPropagation();
          skipTyping();
        }}
      >
        {currentQuestion && state !== "done" && state !== "closer" && (
          <section className="ck-turn" key={`q${qi + 1}`}>
            {/* 读屏一次性拿到完整问题；视觉层逐字，语义层完整。 */}
            <p className="ck-sr-only" aria-live="polite" aria-atomic="true">
              {currentQuestion.prompt}
            </p>
            <div aria-hidden="true" className={`ck-question ${isTyping ? "is-typing" : ""}`}>
              <span className="ck-question-text">{isTyping ? typed : currentQuestion.prompt}</span>
              {!isTyping && !reduced && <span className="ck-cursor" aria-hidden="true" />}
            </div>
            {/* 跳过提示只在每轮第 1 问出现；第 2、3 问不再重复打扰（读屏 aria-label 仍保留） */}
            {isTyping && qi === 0 && (
              <p className="ck-skip-hint" aria-hidden="true">{shell.skipTyping}</p>
            )}

            {showOptions && (
              <div className="ck-options" role="group" aria-label={currentQuestion.prompt}>
                {currentQuestion.options.map((option, index) => (
                  <button
                    key={option.id}
                    type="button"
                    className="ck-option"
                    style={{ animationDelay: `${index * 60}ms` }}
                    onClick={(event) => {
                      event.stopPropagation();
                      select(index);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            {isEcho && chosenOption && (
              <div className="ck-echo-block">
                <div className="ck-answer" data-answer-index={chosenIndex}>
                  <span className="ck-answer-dot" aria-hidden="true" />
                  {chosenOption.label}
                </div>
                {echoText && (
                  <div className={thought ? "ck-voices" : "ck-echo-single"}>
                    <p className="ck-echo">{echoText}</p>
                    {thought && (
                      <>
                        <p className="ck-voices-caption">{shell.thoughtCaption}</p>
                        <p className="ck-voice-thought">—— {thought}</p>
                      </>
                    )}
                  </div>
                )}
                {/* Q3 固定留白：不生成、不降级、不补写，只有一段呼吸。 */}
                {qi === 2 && <div className="ck-blank" aria-hidden="true" />}
              </div>
            )}
          </section>
        )}

        {(state === "closer" || state === "done") && (
          <section className="ck-ending" aria-live="polite">
            {/* 无收束句时不再显示中性标题，直接留白交给下方出口 */}
            {closer.text && <p className="ck-closer">{closer.text}</p>}
            {state === "done" && (
              <>
                <div className="ck-exits" data-no-skip>
                  <button
                    type="button"
                    className="ck-btn ck-btn-ghost"
                    onClick={(event) => {
                      event.stopPropagation();
                      clearAllTimers();
                      onReset();
                    }}
                  >
                    {shell.restart}
                  </button>
                  {sandboxHref && (
                    <Link
                      href={sandboxHref}
                      className="ck-btn ck-btn-primary"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {shell.backToSandbox}
                    </Link>
                  )}
                  <Link
                    href={searchHref}
                    className={sandboxHref ? "ck-btn ck-btn-text" : "ck-btn ck-btn-primary"}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {shell.seeOthers}
                  </Link>
                  {onContinue ? (
                    <button
                      type="button"
                      className="ck-btn ck-btn-text"
                      disabled={exiting}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (exiting) return;
                        const payload = buildContinuePayload(pack, answers, closer);
                        if (payload) onContinue(payload);
                      }}
                    >
                      {shell.continueDown}
                    </button>
                  ) : null}
                </div>
                <p className="ck-compliance">{shell.compliance}</p>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
