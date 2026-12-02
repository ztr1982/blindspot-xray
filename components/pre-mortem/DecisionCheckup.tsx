"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "./checkup.css";
import {
  buildContinuePayload,
  rewindCheckupAnswers,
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
  onBackToStart?: () => void;
  onAnswersRevised?: () => void;
  resumePayload?: CheckupContinuePayload | null;
  /** 第二部分的继续出口；payload 已按 checkup-schema 的契约装配好。 */
  onContinue?: (payload: CheckupContinuePayload) => void;
  /**
   * 每组 Q1/Q2 答案确认后触发一次，改选后允许重新生成。在 select() 的事件路径里发，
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
  onBackToStart,
  onAnswersRevised,
  resumePayload,
  onContinue,
  onQ2Answered,
  exiting = false,
}: DecisionCheckupProps) {
  const initialState: CheckupState = resumePayload ? "q3_await" : "q1_typing";
  const [state, setStateRaw] = useState<CheckupState>(initialState);
  const stateRef = useRef<CheckupState>(initialState);
  const [typed, setTyped] = useState("");
  const [answers, setAnswers] = useState<Array<number | null>>(() => resumePayload ? rewindCheckupAnswers(resumePayload.answers, 2) : [null, null, null]);
  const answersRef = useRef<Array<number | null>>(answers);
  const [closer, setCloser] = useState<{ text: string | null; level: 1 | 2 | 3 }>({ text: null, level: 3 });
  const [reduced, setReduced] = useState(false);

  const charFrameRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);
  const q2NotifiedRef = useRef(Boolean(resumePayload));

  const go = useCallback((next: CheckupState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);

  const clearCharTimers = useCallback(() => {
    if (charFrameRef.current !== null) window.cancelAnimationFrame(charFrameRef.current);
    charFrameRef.current = null;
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
    const boundaries: number[] = [];
    let acc = 0;
    for (let i = 0; i < chars.length; i++) {
      acc += perChar * (i < 3 ? 1.4 : 1);
      if (chars[i] === "，" || chars[i] === ",") acc += 120;
      if (["？", "?", "。"].includes(chars[i])) acc += 260;
      boundaries.push(acc);
    }
    let startedAt: number | null = null;
    let visible = 0;
    const frame = (now: number) => {
      if (runTokenRef.current !== token || stateRef.current !== state) return;
      if (startedAt === null) startedAt = now;
      const elapsed = now - startedAt;
      let nextVisible = visible;
      while (nextVisible < boundaries.length && elapsed >= boundaries[nextVisible]) nextVisible += 1;
      if (nextVisible !== visible) { visible = nextVisible; setTyped(chars.slice(0, visible).join("")); }
      if (elapsed >= acc + 200) { charFrameRef.current = null; go(AWAIT[qi]); return; }
      charFrameRef.current = window.requestAnimationFrame(frame);
    };
    charFrameRef.current = window.requestAnimationFrame(frame);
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

  const goBack = useCallback(() => {
    if (exiting) return;
    const current = stateRef.current;
    const index = questionIndexOf(current);
    if (index < 0) return;
    clearAllTimers();
    const target = current === ECHO[index] ? index : index - 1;
    if (target < 0) { (onBackToStart ?? onReset)(); return; }
    const previous = rewindCheckupAnswers(answersRef.current, target);
    answersRef.current = previous;
    setAnswers(previous);
    setCloser({ text: null, level: 3 });
    setTyped(pack.questions[target].prompt);
    go(AWAIT[target]);
  }, [exiting, clearAllTimers, onBackToStart, onReset, pack, go]);

  /** 答案只能来自用户点选；连点、非 await 阶段、事件冒泡全部拒绝。 */
  const select = useCallback((optionIndex: number) => {
    const current = stateRef.current;
    const qi = questionIndexOf(current);
    if (qi < 0 || current !== AWAIT[qi]) return;
    const option = pack.questions[qi].options[optionIndex];
    if (!option) return;

    clearAllTimers();
    // A retained highlight is still selectable. Only changed Q1/Q2 invalidates generated material.
    if (qi <= 1 && answersRef.current[qi] !== optionIndex) {
      q2NotifiedRef.current = false;
      onAnswersRevised?.();
    }
    const next = [...answersRef.current];
    next[qi] = optionIndex;
    answersRef.current = next;
    setAnswers(next);
    go(ECHO[qi]);

    // 当前 Q1/Q2 组合确认：发一次真实快照；保留原选择继续时复用有效预取。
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
    const selectionToken = runTokenRef.current;
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = null;
      if (runTokenRef.current !== selectionToken || stateRef.current !== ECHO[qi]) return;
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
        if (runTokenRef.current !== selectionToken || stateRef.current !== "closer") return;
        go("done");
      }, 1500);
    }, delay);
  }, [pack, go, clearAllTimers, onQ2Answered, onAnswersRevised]);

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
      {qi >= 0 && <nav className="ck-back-row" aria-label={isEn ? "Question navigation" : "问题导航"}>
        <button type="button" className="ck-back-btn" disabled={exiting} onClick={goBack}>
          {isEn ? "← Previous" : "← 上一步"}
        </button>
      </nav>}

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
                    aria-pressed={chosenIndex === index}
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
                  {sandboxHref && (
                    <Link href={sandboxHref} className="ck-btn ck-btn-ghost" onClick={(event) => event.stopPropagation()}>
                      {shell.backToSandbox}
                    </Link>
                  )}
                  {onContinue && (
                    <button type="button" className="ck-btn ck-btn-primary" disabled={exiting}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (exiting) return;
                        const payload = buildContinuePayload(pack, answers, closer);
                        if (payload) onContinue(payload);
                      }}>
                      {shell.continueDown}
                    </button>
                  )}
                  <Link href={searchHref} className="ck-btn ck-btn-text" onClick={(event) => event.stopPropagation()}>
                    {shell.seeOthers}
                  </Link>
                  <button type="button" className="ck-btn ck-btn-text" onClick={(event) => {
                    event.stopPropagation(); clearAllTimers(); onReset();
                  }}>
                    {shell.restart}
                  </button>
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
