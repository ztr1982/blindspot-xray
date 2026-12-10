"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import "./checkup.css";
import {
  buildContinuePayload,
  rewindCheckupAnswers,
  checkThought,
  closerFor,
  deriveDecisionBranchChoices,
  echoFor,
  type CheckupBranchChoice,
  type CheckupContinuePayload,
  type CheckupPack,
  type CheckupShellCopy,
} from "./checkup-schema";
import { safeZhihuQuestionHref } from "./checkup-classify";
import { openLocalMemoryModal, type PersonalLinkDigest } from "../xray/local-memory-store";
import { PersonalSupplementDrawer, PersonalSupplementPanel } from "../xray/PersonalSupplementDrawer";
import { RehearsalTopbar } from "./RehearsalTopbar";
import { startDisperseAnimation, type ParticleBox } from "./checkup-particles";
import type { AnswerSnapshot, CheckupQ2Snapshot } from "./journey-schema";
import {
  mapXRayContextToCheckupAnswers,
  toCheckupImportedXRayMemory,
  type XRayToRehearsalContext,
} from "./rehearsal-bridge";

type CheckupPhase = "typing" | "await" | "echo" | "dispersing" | "closer" | "done";

interface CheckupCursorState {
  phase: CheckupPhase;
  qi: number;
}

/**
 * 旁侧雾化回声分步生命周期：
 * - idle：用户刚落定回答气泡（等待 280ms，让回答先单独落稳）
 * - first_in / first_out：第 1 句回声单独淡入停留 → 完整淡出
 * - second_in / second_out：第 2 句（仅 Q2 且触发了第 1 句回声时）单独淡入停留 → 完整淡出
 * - gone：不可见占位（肯定/无回声选项直接处于 gone，不渲染任何文字）
 */
type EchoStage = "idle" | "first_in" | "first_out" | "second_in" | "second_out" | "gone";

const ECHO_ENTRY_DELAY_MS = 280;
const ECHO_HOLD_MS = 2300;
const ECHO_FIRST_HOLD_MS = 2000;
const ECHO_SECOND_HOLD_MS = 2300;
/** CSS fade-out keyframes 为 820ms；等待 860ms 确保完全淡出至透明度 0 再切换下一状态 */
const ECHO_OUT_WAIT_MS = 860;
const ECHO_OUT_REDUCED_WAIT_MS = 560;
const ECHO_GAP_MS = 120;
const CONFIDENT_PAUSE_MS = 520;
const CLOSER_HOLD_MS = 460;
const REDUCED_DISPERSE_MS = 240;

interface DisperseSnapshot {
  shellRect: ParticleBox;
  stageRect: ParticleBox;
  topbarBottom: number;
  viewportHeight: number;
  questionRects: ParticleBox[];
  answerRects: ParticleBox[];
  closerText: string;
  fontFamily: string;
  isDark: boolean;
}

function boxFrom(rect: DOMRect): ParticleBox {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

export interface DecisionCheckupProps {
  /** 进入 Q1 时锁定的整包内容：本轮语言固定，迟到响应不得替换。 */
  pack: CheckupPack;
  /** 当前 UI 语言（轮内可切，只影响壳文字）。 */
  isEn: boolean;
  shell: CheckupShellCopy;
  sandboxHref: string | null;
  searchHref: string;
  zhihuHref?: string;
  onReset: () => void;
  onBackToStart?: () => void;
  onAnswersRevised?: () => void;
  resumePayload?: CheckupContinuePayload | null;
  initialCheckupAnswers?: Array<number | null> | null;
  importedXRayMemory?: XRayToRehearsalContext | null;
  /** 第二部分的继续出口；payload 已按 checkup-schema 的契约装配好。 */
  onContinue?: (payload: CheckupContinuePayload) => void;
  /** Q1/Q2 确认后触发后台实证预取。 */
  onQ2Answered?: (snapshot: CheckupQ2Snapshot) => void;
  onProgressChange?: (answers: Array<number | null>) => void;
  supplementNote?: string;
  supplementLinks?: PersonalLinkDigest[];
  onChangeSupplementNote?: (nextNote: string) => void;
  onChangeSupplementLinks?: (nextLinks: PersonalLinkDigest[]) => void;
  onBlurSupplementNote?: () => void;
  onSaveSupplement?: () => void;
  supplementSaveStatus?: "idle" | "saved";
  supplementTopbarOpen?: boolean;
  onToggleSupplementTopbar?: () => void;
  onCloseSupplementTopbar?: () => void;
  /** checkup_exit 期间父视图保留本组件 DOM 并置 true，关闭重复点击。 */
  exiting?: boolean;
}

export function DecisionCheckup({
  pack,
  isEn,
  shell,
  sandboxHref,
  searchHref,
  zhihuHref,
  onReset,
  onBackToStart,
  onAnswersRevised,
  resumePayload,
  initialCheckupAnswers,
  importedXRayMemory,
  onContinue,
  onQ2Answered,
  onProgressChange,
  supplementNote = "",
  supplementLinks = [],
  onChangeSupplementNote,
  onChangeSupplementLinks,
  onBlurSupplementNote,
  onSaveSupplement,
  supplementSaveStatus = "idle",
  supplementTopbarOpen = false,
  onToggleSupplementTopbar,
  onCloseSupplementTopbar,
  exiting = false,
}: DecisionCheckupProps) {
  const totalQuestions = pack.questions.length;
  const savedCheckup = useMemo(
    () =>
      !resumePayload &&
      Array.isArray(initialCheckupAnswers) &&
      initialCheckupAnswers.length === totalQuestions &&
      initialCheckupAnswers.some((a) => typeof a === "number")
        ? initialCheckupAnswers
        : null,
    [resumePayload, initialCheckupAnswers, totalQuestions],
  );
  const importedPrefill = useMemo(
    () => (!resumePayload && !savedCheckup && importedXRayMemory ? mapXRayContextToCheckupAnswers(importedXRayMemory, pack) : null),
    [resumePayload, savedCheckup, importedXRayMemory, pack],
  );
  const restoredPrefill = savedCheckup ?? importedPrefill;
  const initialIsImported = Boolean(restoredPrefill?.length === totalQuestions && restoredPrefill.every(answer => answer !== null));
  const firstMissingImported = restoredPrefill?.findIndex(answer => answer === null) ?? 0;

  const initialCursor: CheckupCursorState = initialIsImported
    ? { phase: "done", qi: totalQuestions - 1 }
    : resumePayload
      ? { phase: "await", qi: totalQuestions - 1 }
      : { phase: "typing", qi: Math.max(0, firstMissingImported) };

  const [cursor, setCursorRaw] = useState<CheckupCursorState>(initialCursor);
  const cursorRef = useRef<CheckupCursorState>(initialCursor);
  const [typed, setTyped] = useState(() =>
    resumePayload || initialIsImported ? pack.questions[totalQuestions - 1]?.prompt ?? "" : "",
  );
  const [answers, setAnswers] = useState<Array<number | null>>(() => {
    if (restoredPrefill) return [...restoredPrefill];
    if (resumePayload) return rewindCheckupAnswers(resumePayload.answers, totalQuestions - 1, totalQuestions);
    return Array.from({ length: totalQuestions }, () => null);
  });
  const answersRef = useRef<Array<number | null>>(answers);
  const [echoStages, setEchoStages] = useState<EchoStage[]>(() =>
    Array.from({ length: totalQuestions }, () => "gone"),
  );
  const [closer, setCloser] = useState<{ text: string | null; level: 1 | 2 | 3 }>(() => {
    if (initialIsImported && restoredPrefill) {
      const q1P = pack.questions[0]?.options[restoredPrefill[0] ?? 0]?.polarity ?? null;
      const q2P = pack.questions[1]?.options[restoredPrefill[1] ?? 0]?.polarity ?? null;
      return closerFor(pack, q1P, q2P);
    }
    return { text: null, level: 3 };
  });
  const [reduced, setReduced] = useState(false);
  const reducedRef = useRef(false);
  const [disperseSnapshot, setDisperseSnapshot] = useState<DisperseSnapshot | null>(null);
  const [particleOverlayActive, setParticleOverlayActive] = useState(false);

  const charFrameRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);
  const q2NotifiedRef = useRef(Boolean(resumePayload));
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const topbarRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const closerMeasureTextRef = useRef<HTMLParagraphElement | null>(null);
  const disperseCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!initialIsImported || q2NotifiedRef.current || !onQ2Answered) return;
    q2NotifiedRef.current = true;
    const makeSnap = (qIdx: number): AnswerSnapshot => {
      const aIdx = answersRef.current[qIdx] ?? 0;
      const q = pack.questions[qIdx];
      const o = q?.options[aIdx];
      return {
        prompt: q?.prompt || "",
        optionId: o?.id || `opt-${qIdx}-${aIdx}`,
        option: o?.label || "",
        index: aIdx,
        polarity: o?.polarity ?? null,
      };
    };
    const checkupAnswers = pack.questions.map((_, qIdx) => makeSnap(qIdx));
    onQ2Answered({
      sessionId: pack.sessionId,
      decision: pack.decision,
      family: pack.family,
      contentLocale: pack.locale,
      q1: makeSnap(0),
      q2: makeSnap(1),
      checkupAnswers,
    });
  }, [initialIsImported, onQ2Answered, pack]);

  const go = useCallback((phase: CheckupPhase, qi: number) => {
    const next = { phase, qi };
    cursorRef.current = next;
    setCursorRaw(next);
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

  const clearParticles = useCallback(() => {
    if (disperseCleanupRef.current) {
      disperseCleanupRef.current();
      disperseCleanupRef.current = null;
    }
    setParticleOverlayActive(false);
    setDisperseSnapshot(null);
  }, []);

  const clearAllTimers = useCallback(() => {
    clearCharTimers();
    clearPhaseTimer();
    clearParticles();
    runTokenRef.current += 1;
  }, [clearCharTimers, clearPhaseTimer, clearParticles]);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedRef.current = query.matches;
      setReduced(query.matches);
    };
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  /* ── 逐字打字：按目标时长反推速度；减少动效时整句一次性渲染 ── */
  useEffect(() => {
    if (cursor.phase !== "typing") return;
    const question = pack.questions[cursor.qi];
    if (!question) return;
    const full = question.prompt;
    const chars = Array.from(full);

    if (reduced) {
      setTyped(full);
      go("await", cursor.qi);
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
    const expectedQi = cursor.qi;
    const frame = (now: number) => {
      const cur = cursorRef.current;
      if (runTokenRef.current !== token || cur.phase !== "typing" || cur.qi !== expectedQi) return;
      if (startedAt === null) startedAt = now;
      const elapsed = now - startedAt;
      let nextVisible = visible;
      while (nextVisible < boundaries.length && elapsed >= boundaries[nextVisible]) nextVisible += 1;
      if (nextVisible !== visible) {
        visible = nextVisible;
        setTyped(chars.slice(0, visible).join(""));
      }
      if (elapsed >= acc + 200) {
        charFrameRef.current = null;
        go("await", expectedQi);
        return;
      }
      charFrameRef.current = window.requestAnimationFrame(frame);
    };
    charFrameRef.current = window.requestAnimationFrame(frame);
    return () => clearCharTimers();
  }, [cursor, pack, reduced, go, clearCharTimers]);

  /* ── 温和滚动跟随：对话页底边滚入；收束粒子完成切换时回到视口对齐 ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (cursor.phase === "dispersing") return;
    if (cursor.phase === "closer" || cursor.phase === "done") {
      window.scrollTo({ top: 0, behavior: particleOverlayActive ? "auto" : reducedRef.current ? "auto" : "smooth" });
      return;
    }
    if (cursor.phase === "typing" && cursor.qi === 0) return;
    const anchor = bottomAnchorRef.current;
    if (!anchor) return;
    const raf = window.requestAnimationFrame(() => {
      const rect = anchor.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 24) {
        anchor.scrollIntoView({
          behavior: reducedRef.current ? "auto" : "smooth",
          block: "end",
        });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [cursor, answers, particleOverlayActive]);

  const particleConvergeCallbackRef = useRef<(() => void) | null>(null);

  /* ── 粒子引擎：左侧问题向左上角吹散、右侧蓝答颗粒化聚合成重锤 ── */
  useEffect(() => {
    if (!particleOverlayActive || !disperseSnapshot || !particleCanvasRef.current) return;
    const cleanup = startDisperseAnimation({
      canvas: particleCanvasRef.current,
      measureCloserEl: closerMeasureTextRef.current,
      stageRect: disperseSnapshot.stageRect,
      topbarBottom: disperseSnapshot.topbarBottom,
      questionRects: disperseSnapshot.questionRects,
      answerRects: disperseSnapshot.answerRects,
      closerText: disperseSnapshot.closerText,
      fontFamily: disperseSnapshot.fontFamily,
      isDark: disperseSnapshot.isDark,
      onConverged: () => {
        particleConvergeCallbackRef.current?.();
      },
      onFinished: () => {
        setParticleOverlayActive(false);
        setDisperseSnapshot(null);
      },
    });
    disperseCleanupRef.current = cleanup;
    return () => {
      cleanup();
      if (disperseCleanupRef.current === cleanup) disperseCleanupRef.current = null;
    };
  }, [particleOverlayActive, disperseSnapshot]);

  /** 跳过打字：只补全当前题文字，不写答案、不推进题号。 */
  const skipTyping = useCallback(() => {
    const cur = cursorRef.current;
    if (cur.phase !== "typing") return;
    const question = pack.questions[cur.qi];
    if (!question) return;
    clearCharTimers();
    runTokenRef.current += 1;
    setTyped(question.prompt);
    go("await", cur.qi);
  }, [pack, go, clearCharTimers]);

  const setEchoStageAt = useCallback((idx: number, stage: EchoStage) => {
    setEchoStages((prev) => {
      if (prev[idx] === stage) return prev;
      const next = [...prev];
      next[idx] = stage;
      return next;
    });
  }, []);

  const goBack = useCallback(() => {
    if (exiting) return;
    const cur = cursorRef.current;
    if (cur.phase === "dispersing" || cur.phase === "closer" || cur.phase === "done") return;
    clearAllTimers();
    setEchoStages(Array.from({ length: totalQuestions }, () => "gone"));
    const target = cur.phase === "echo" ? cur.qi : cur.qi - 1;
    if (target < 0) {
      (onBackToStart ?? onReset)();
      return;
    }
    const previous = rewindCheckupAnswers(answersRef.current, target, totalQuestions);
    answersRef.current = previous;
    setAnswers(previous);
    onProgressChange?.(previous);
    setCloser({ text: null, level: 3 });
    setTyped(pack.questions[target]?.prompt ?? "");
    go("await", target);
  }, [exiting, clearAllTimers, totalQuestions, onBackToStart, onReset, pack, go]);

  const validThought = useMemo(() => {
    if (!pack.voices) return null;
    return checkThought(pack.voices.thought, pack.locale) ? null : pack.voices.thought;
  }, [pack]);

  const startFinaleTransition = useCallback(
    (finalAnswers: Array<number | null>, selectionToken: number) => {
      onCloseSupplementTopbar?.();
      const q1Polarity = pack.questions[0]?.options[finalAnswers[0] ?? 0]?.polarity ?? null;
      const q2Polarity = pack.questions[1]?.options[finalAnswers[1] ?? 0]?.polarity ?? null;
      const resolvedCloser = closerFor(pack, q1Polarity, q2Polarity);
      setCloser(resolvedCloser);

      const finalText = resolvedCloser.text || shell.doneTitle;
      const enterDoneLater = () => {
        if (!resolvedCloser.text) {
          go("done", totalQuestions - 1);
          return;
        }
        go("closer", totalQuestions - 1);
        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          if (runTokenRef.current !== selectionToken || cursorRef.current.phase !== "closer") return;
          go("done", totalQuestions - 1);
        }, CLOSER_HOLD_MS);
      };

      // 捕获实时气泡位置用于风吹散沙与蓝颗粒重组
      const threadEl = threadRef.current;
      const stageEl = stageRef.current;
      const shellEl = shellRef.current;
      const canCapture =
        typeof window !== "undefined" &&
        !reducedRef.current &&
        threadEl &&
        stageEl;

      if (!canCapture) {
        go("dispersing", totalQuestions - 1);
        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          if (runTokenRef.current !== selectionToken || cursorRef.current.phase !== "dispersing") return;
          if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
          enterDoneLater();
        }, REDUCED_DISPERSE_MS);
        return;
      }

      // 使用真实 .ck-shell 外框配合 document.body Portal 测量结局页折行与像素矩形，彻底避开父容器 filter fixed 偏移
      const stageRect = boxFrom(stageEl.getBoundingClientRect());
      const shellRect = shellEl ? boxFrom(shellEl.getBoundingClientRect()) : stageRect;
      const topbarBottom = topbarRef.current ? topbarRef.current.getBoundingClientRect().bottom : 57;
      const viewportHeight = window.innerHeight;
      const questionRects = Array.from(threadEl.querySelectorAll<HTMLElement>(".ck-q-bubble"))
        .map((el) => boxFrom(el.getBoundingClientRect()))
        .filter((b) => b.width > 0 && b.height > 0);
      const answerRects = Array.from(threadEl.querySelectorAll<HTMLElement>(".ck-answer-bubble"))
        .map((el) => boxFrom(el.getBoundingClientRect()))
        .filter((b) => b.width > 0 && b.height > 0);

      const isDark =
        typeof document !== "undefined" &&
        document.documentElement.getAttribute("data-theme") === "dark";
      const fontFamily = shellEl
        ? window.getComputedStyle(shellEl).fontFamily || "sans-serif"
        : "sans-serif";

      particleConvergeCallbackRef.current = () => {
        if (runTokenRef.current !== selectionToken) return;
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
        enterDoneLater();
      };

      setDisperseSnapshot({
        shellRect,
        stageRect,
        topbarBottom,
        viewportHeight,
        questionRects,
        answerRects,
        closerText: finalText,
        fontFamily,
        isDark,
      });
      setParticleOverlayActive(true);
      go("dispersing", totalQuestions - 1);
    },
    [pack, shell.doneTitle, go, totalQuestions],
  );

  /** 答案只能来自用户点选；连点、非 await 阶段、事件冒泡全部拒绝。 */
  const select = useCallback(
    (optionIndex: number) => {
      const cur = cursorRef.current;
      if (cur.phase !== "await") return;
      const qi = cur.qi;
      const question = pack.questions[qi];
      const option = question?.options[optionIndex];
      if (!question || !option) return;

      clearAllTimers();
      if (qi <= 1 && answersRef.current[qi] !== optionIndex) {
        q2NotifiedRef.current = false;
        onAnswersRevised?.();
      }
      const next = [...answersRef.current];
      next[qi] = optionIndex;
      answersRef.current = next;
      setAnswers(next);
      onProgressChange?.(next);

      if (next[0] !== null && next[1] !== null && !q2NotifiedRef.current && onQ2Answered && pack.questions[0]) {
        q2NotifiedRef.current = true;
        const snapshotOf = (index: number): AnswerSnapshot => {
          const qItem = pack.questions[index];
          const chosen = next[index] ?? 0;
          const chosenOpt = qItem.options[chosen];
          return {
            prompt: qItem.prompt,
            optionId: chosenOpt.id,
            option: chosenOpt.label,
            index: chosen,
            polarity: chosenOpt.polarity,
          };
        };
        onQ2Answered({
          sessionId: pack.sessionId,
          decision: pack.decision,
          family: pack.family,
          contentLocale: pack.locale,
          q1: snapshotOf(0),
          q2: snapshotOf(1),
          checkupAnswers: next
            .map((ans, idx) => (ans !== null && pack.questions[idx] ? snapshotOf(idx) : null))
            .filter((item): item is AnswerSnapshot => item !== null),
        });
      }

      const resolvedEcho = echoFor(option, pack.locale);
      const hasSecondVoice = qi === 1 && Boolean(resolvedEcho) && Boolean(validThought);

      setEchoStageAt(qi, resolvedEcho ? "idle" : "gone");
      go("echo", qi);

      const selectionToken = runTokenRef.current;
      const isActiveEcho = () => {
        const latest = cursorRef.current;
        return runTokenRef.current === selectionToken && latest.phase === "echo" && latest.qi === qi;
      };

      const finishThisRound = () => {
        if (!isActiveEcho()) return;
        setEchoStageAt(qi, "gone");
        const nextMissing = next.findIndex((answer, index) => index > qi && answer === null);
        if (nextMissing !== -1) {
          setTyped("");
          go("typing", nextMissing);
          return;
        }
        startFinaleTransition(next, selectionToken);
      };

      // 笃定肯定/无需追问选项（echo === null）：安静停顿半拍直接向前推进，绝不弹出「已记下」
      if (!resolvedEcho) {
        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          finishThisRound();
        }, reducedRef.current ? 240 : CONFIDENT_PAUSE_MS);
        return;
      }

      const outWait = reducedRef.current ? ECHO_OUT_REDUCED_WAIT_MS : ECHO_OUT_WAIT_MS;
      const entryDelay = reducedRef.current ? 100 : ECHO_ENTRY_DELAY_MS;
      const holdFirst = hasSecondVoice ? ECHO_FIRST_HOLD_MS : ECHO_HOLD_MS;

      // 1) 让右侧回答气泡先落稳，再播放第 1 句回声：淡入 → 停留 → 完整淡出
      phaseTimerRef.current = window.setTimeout(() => {
        phaseTimerRef.current = null;
        if (!isActiveEcho()) return;
        setEchoStageAt(qi, "first_in");

        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          if (!isActiveEcho()) return;
          setEchoStageAt(qi, "first_out");

          phaseTimerRef.current = window.setTimeout(() => {
            phaseTimerRef.current = null;
            if (!isActiveEcho()) return;

            if (!hasSecondVoice) {
              finishThisRound();
              return;
            }

            // 2) Q2 两声音：第 1 句完全淡出后再单独播放第 2 句：淡入 → 停留 → 完整淡出
            phaseTimerRef.current = window.setTimeout(() => {
              phaseTimerRef.current = null;
              if (!isActiveEcho()) return;
              setEchoStageAt(qi, "second_in");

              phaseTimerRef.current = window.setTimeout(() => {
                phaseTimerRef.current = null;
                if (!isActiveEcho()) return;
                setEchoStageAt(qi, "second_out");

                phaseTimerRef.current = window.setTimeout(() => {
                  phaseTimerRef.current = null;
                  finishThisRound();
                }, outWait);
              }, ECHO_SECOND_HOLD_MS);
            }, ECHO_GAP_MS);
          }, outWait);
        }, holdFirst);
      }, entryDelay);
    },
    [
      pack,
      validThought,
      totalQuestions,
      clearAllTimers,
      setEchoStageAt,
      go,
      onQ2Answered,
      onAnswersRevised,
      startFinaleTransition,
    ],
  );

  const qi = cursor.qi;
  const isTyping = cursor.phase === "typing";
  const isAwait = cursor.phase === "await";
  const isDispersing = cursor.phase === "dispersing";
  const isEndingPage = cursor.phase === "closer" || cursor.phase === "done";
  const showBack = !isDispersing && !isEndingPage && (qi >= 1 || cursor.phase === "echo");
  const answeredCount = answers.filter((a) => a !== null).length;
  const maxVisibleIndex = isDispersing || isEndingPage ? totalQuestions - 1 : qi;
  const remaining = isDispersing || isEndingPage ? 0 : Math.max(0, totalQuestions - (qi + 1));

  const stateTag =
    cursor.phase === "dispersing" || cursor.phase === "closer" || cursor.phase === "done"
      ? cursor.phase
      : `q${qi + 1}_${cursor.phase}`;

  const resolvedSandboxHref = sandboxHref ?? searchHref;
  const resolvedZhihuHref =
    zhihuHref ?? safeZhihuQuestionHref({ flagshipId: pack.flagshipId, decision: pack.decision });
  const branchChoices = useMemo(
    () => pack.branchChoices ?? deriveDecisionBranchChoices(pack.decision, pack.locale),
    [pack.branchChoices, pack.decision, pack.locale],
  );

  function renderImportedMemoryBar() {
    if (!importedXRayMemory) return null;
    const hasContent =
      importedXRayMemory.items.length > 0 ||
      Boolean(importedXRayMemory.statements?.length) ||
      Boolean(importedXRayMemory.conditionSummary);
    if (!hasContent) return null;

    const noteSnippet =
      (importedXRayMemory.statements ?? [])
        .map((s) => s.text.trim())
        .filter(Boolean)
        .slice(0, 1)[0] || "";
    const briefSummary =
      importedXRayMemory.items.length > 0
        ? importedXRayMemory.items
            .slice(0, 2)
            .map((item) => `${item.label}${isEn ? ": " : "："}${item.valueLabel}`)
            .join(" · ")
        : noteSnippet || importedXRayMemory.conditionSummary || "";

    return (
      <div className="ck-imported-xray">
        <div className="ck-imported-xray-summary">
          <span className="ck-imported-xray-badge">
            {isEn ? "✦ Personal supplement" : "✦ 已带入个人补充"}
          </span>
          {briefSummary && (
            <span className="ck-imported-xray-line" title={briefSummary}>
              {briefSummary}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            openLocalMemoryModal({
              title: pack.decision,
              id: pack.flagshipId ?? undefined,
            });
          }}
          className="ck-imported-xray-edit"
        >
          {isEn ? "Edit" : "查看/修改"}
        </button>
      </div>
    );
  }

  const hasSupplementContent = supplementNote.trim().length > 0 || supplementLinks.length > 0;
  const supplementSummary = [
    supplementNote.trim() ? (isEn ? "note" : `${supplementNote.trim().length}字`) : "",
    supplementLinks.length > 0 ? (isEn ? `${supplementLinks.length}L` : `${supplementLinks.length}链`) : "",
  ].filter(Boolean).join("·");

  const openThisSupplementModal = () =>
    openLocalMemoryModal({
      title: pack.decision,
      id: pack.flagshipId ?? undefined,
    });

  return (
    <div
      ref={shellRef}
      className="ck-shell"
      data-theme-source="tokens"
      data-reduced={reduced ? "true" : "false"}
      data-checkup-state={stateTag}
      data-question-index={isEndingPage ? 0 : qi + 1}
      data-question-total={totalQuestions}
      data-source={pack.source}
      data-content-locale={pack.locale}
      data-ui-locale={isEn ? "en" : "zh"}
      data-session={pack.sessionId}
      data-closer-level={isEndingPage ? closer.level : 0}
      data-answers={answeredCount}
      data-repaired={pack.repaired ? "true" : "false"}
      data-exiting={exiting ? "true" : "false"}
    >
      {particleOverlayActive && disperseSnapshot && typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="ck-shell ck-ending-measure"
              data-theme-source="tokens"
              data-ui-locale={isEn ? "en" : "zh"}
              style={{
                left: `${disperseSnapshot.shellRect.left}px`,
                width: `${disperseSnapshot.shellRect.width}px`,
                top: `${disperseSnapshot.topbarBottom}px`,
                height: `${Math.max(300, disperseSnapshot.viewportHeight - disperseSnapshot.topbarBottom)}px`,
              }}
              aria-hidden="true"
            >
              <div className="ck-stage" data-ending="true">
                <section className="ck-ending">
                  <p
                    ref={closerMeasureTextRef}
                    className={closer.text ? "ck-closer" : "ck-closer ck-closer-neutral"}
                  >
                    {disperseSnapshot.closerText}
                  </p>
                  {onContinue && (
                    <p className="ck-carry-hint">
                      {isEn
                        ? "Pick a path below — your footing from these answers carries straight into it."
                        : branchChoices.length > 2
                          ? "刚才这几处底牌，从下面挑一条路亲身推演看看。"
                          : "刚才这几处底牌，挑一条路亲身推演看看。"}
                    </p>
                  )}
                  <div className="ck-exits">
                    {onContinue && (
                      <div className="ck-exits-branches">
                        {branchChoices.map((b) => (
                          <button key={b.id} type="button" className="ck-btn ck-btn-primary ck-btn-bold" tabIndex={-1}>
                            {b.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="ck-exits-secondary">
                      <button type="button" className="ck-btn ck-btn-ghost" tabIndex={-1}>
                        {shell.restart}
                      </button>
                      <span className="ck-btn ck-btn-ghost">{shell.backToSandbox}</span>
                      <span className="ck-btn ck-btn-ghost">{shell.seeOthers}</span>
                    </div>
                  </div>
                  <p className="ck-compliance">{shell.compliance}</p>
                </section>
              </div>
            </div>
            <canvas
              ref={particleCanvasRef}
              className="ck-particle-canvas"
              aria-hidden="true"
            />
          </>,
          document.body,
        )}

      <RehearsalTopbar
        decision={pack.decision}
        isEn={isEn}
        onBack={onBackToStart ?? onReset}
        topbarRef={topbarRef}
        hasSupplement={hasSupplementContent}
        supplementSummary={supplementSummary || undefined}
        supplementOpen={supplementTopbarOpen}
        onToggleSupplement={onChangeSupplementNote ? onToggleSupplementTopbar : undefined}
        supplementPanel={
          onChangeSupplementNote && onChangeSupplementLinks ? (
            <PersonalSupplementPanel
              noteText={supplementNote}
              links={supplementLinks}
              onChangeNote={onChangeSupplementNote}
              onChangeLinks={onChangeSupplementLinks}
              onBlurNote={onBlurSupplementNote}
              onSaveManual={onSaveSupplement}
              saveFeedback={supplementSaveStatus}
              isEn={isEn}
              variant="pre-mortem"
              onOpenGlobalModal={() => {
                onCloseSupplementTopbar?.();
                openThisSupplementModal();
              }}
            />
          ) : undefined
        }
        rightSlot={
          !isEndingPage && !isDispersing ? (
            <span className="ck-remaining">{shell.remaining(remaining)}</span>
          ) : null
        }
      />

      {!isEndingPage && (
        <nav
          className="ck-back-row"
          aria-label={isEn ? "Question navigation" : "问题导航"}
          data-has-back={showBack ? "true" : "false"}
          data-dispersing={isDispersing ? "true" : "false"}
        >
          {showBack ? (
            <button type="button" className="ck-back-btn" disabled={exiting} onClick={goBack}>
              {isEn ? "← Previous" : "← 上一步"}
            </button>
          ) : null}
        </nav>
      )}

      <div
        ref={stageRef}
        className="ck-stage"
        data-ending={isEndingPage ? "true" : "false"}
        tabIndex={0}
        role="group"
        aria-label={shell.skipTyping}
        data-skip-region="true"
        onClick={(event) => {
          if (!isTyping) return;
          const target = event.target as HTMLElement | null;
          if (target && target.closest("button, input, textarea, a, [data-no-skip]")) return;
          event.stopPropagation();
          skipTyping();
        }}
        onKeyDown={(event) => {
          if (!isTyping) return;
          if (event.key !== " " && event.key !== "Enter") return;
          const target = event.target as HTMLElement | null;
          if (target && target !== event.currentTarget && target.closest("button, input, textarea, a, [data-no-skip]")) return;
          event.preventDefault();
          event.stopPropagation();
          skipTyping();
        }}
      >
        {!isEndingPage ? (
          <div ref={threadRef} className="ck-thread">
            {renderImportedMemoryBar()}
            {onChangeSupplementNote && onChangeSupplementLinks && (
              <div data-no-skip className="w-full">
                <PersonalSupplementDrawer
                  noteText={supplementNote}
                  links={supplementLinks}
                  onChangeNote={onChangeSupplementNote}
                  onChangeLinks={onChangeSupplementLinks}
                  onBlurNote={onBlurSupplementNote}
                  onSaveManual={onSaveSupplement}
                  saveFeedback={supplementSaveStatus}
                  isEn={isEn}
                  variant="pre-mortem"
                  onOpenGlobalModal={openThisSupplementModal}
                  helperCaption={
                    isEn
                      ? "Tip: Add personal background or public article links for AI; click sidebar \"i\" anytime to reuse across tools."
                      : "提示：展开可写个人情况或贴公众号/网页链接供 AI 参考；点左侧栏「i」可在筛选与推演间同步。"
                  }
                  className="text-left"
                />
              </div>
            )}
            {pack.questions.slice(0, maxVisibleIndex + 1).map((question, idx) => {
              const isActiveQuestion = idx === qi && !isDispersing;
              const roundTyping = isActiveQuestion && isTyping;
              const roundAwait = isActiveQuestion && isAwait;
              const chosenIndex = answers[idx];
              const chosenOption = chosenIndex !== null ? question.options[chosenIndex] ?? null : null;
              const roundEcho = chosenOption ? echoFor(chosenOption, pack.locale) : null;
              const roundThought = idx === 1 && roundEcho ? validThought : null;
              const stage = echoStages[idx] ?? "gone";
              const echoVisibleNow =
                stage === "first_in" ||
                stage === "first_out" ||
                stage === "second_in" ||
                stage === "second_out";

              return (
                <section
                  className="ck-turn"
                  key={`q${idx + 1}`}
                  data-round={idx + 1}
                  data-active={isActiveQuestion ? "true" : "false"}
                >
                  <p className="ck-sr-only" aria-live="polite" aria-atomic="true">
                    {question.prompt}
                  </p>
                  <div className="ck-msg-row">
                    <div className={`ck-q-bubble ${roundTyping ? "is-typing" : ""}`} aria-hidden="true">
                      {roundTyping ? (
                        <div className="ck-q-typewrap">
                          <div className="ck-question ck-q-sizer">
                            <span className="ck-question-text">{question.prompt}</span>
                            {!reduced && <span className="ck-cursor" aria-hidden="true" />}
                          </div>
                          <div className="ck-question ck-q-live is-typing">
                            <span className="ck-question-text">{typed}</span>
                            {!reduced && <span className="ck-cursor" aria-hidden="true" />}
                          </div>
                        </div>
                      ) : (
                        <div className="ck-question">
                          <span className="ck-question-text">{question.prompt}</span>
                          {roundAwait && !reduced && <span className="ck-cursor" aria-hidden="true" />}
                        </div>
                      )}
                    </div>

                    {roundTyping && idx === 0 && (
                      <p className="ck-skip-hint" aria-hidden="true">{shell.skipTyping}</p>
                    )}
                  </div>

                  {roundAwait && (
                    <div className="ck-options" role="group" aria-label={question.prompt}>
                      {question.options.map((option, optionIdx) => {
                        const memoryCombinedText = [
                          ...(importedXRayMemory?.statements ?? []).map((s) => s.text),
                          importedXRayMemory?.conditionSummary ?? "",
                        ].join(" ");
                        const budgetNotSupportedByMemory =
                          idx === 0 &&
                          /(?:家里|父母|家庭|预算).{0,10}(?:不支持|不能|无法|不会|不愿|不兜底)/.test(memoryCombinedText) &&
                          (option.id === "k-q1-high-a" || /家里.*兜底/.test(option.label));
                        return (
                        <button
                          key={option.id}
                          type="button"
                          className={`ck-option ${budgetNotSupportedByMemory ? "opacity-65" : ""}`}
                          aria-pressed={chosenIndex === optionIdx}
                          style={{ animationDelay: `${optionIdx * 60}ms` }}
                          onClick={(event) => {
                            event.stopPropagation();
                            select(optionIdx);
                          }}
                        >
                          <span>{option.label}</span>
                          {budgetNotSupportedByMemory && (
                            <span className="ml-2 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
                              {isEn ? "Conflicts with saved budget supplement" : "与已补充条件「预算不支持」冲突"}
                            </span>
                          )}
                        </button>
                        );
                      })}
                    </div>
                  )}

                  {chosenOption && !roundAwait && (
                    <div className="ck-reply-row" data-answered-round={idx + 1}>
                      {roundEcho ? (
                        <aside
                          className="ck-echo-aside"
                          data-echo-stage={stage}
                          aria-hidden={!echoVisibleNow ? "true" : undefined}
                        >
                          <p className="ck-echo-text ck-echo-line-1">{roundEcho}</p>
                          {roundThought && (
                            <p className="ck-voice-thought ck-echo-line-2">—— {roundThought}</p>
                          )}
                        </aside>
                      ) : null}

                      <div className="ck-answer-bubble" data-answer-index={chosenIndex}>
                        {chosenOption.label}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <section className="ck-ending" aria-live="polite" data-revealed={cursor.phase === "done" ? "true" : "false"}>
            {renderImportedMemoryBar()}
            <p className={closer.text ? "ck-closer" : "ck-closer ck-closer-neutral"}>
              {closer.text || shell.doneTitle}
            </p>
            {onContinue && (
              <p className="ck-carry-hint" aria-hidden={cursor.phase !== "done"}>
                {importedXRayMemory
                  ? (isEn
                      ? "Your Suggestion Filter conditions already shaped these routes — pick one to test across 4 checkpoints."
                      : "已按你在建议筛选里调好的处境预设完底牌，选一条路直接推演 4 站后果（也可微调下面 2 问）。")
                  : (isEn
                      ? "Pick a path below — your footing from these answers carries straight into it."
                      : branchChoices.length > 2
                        ? "刚才这几处底牌，从下面挑一条路亲身推演看看。"
                        : "刚才的这几处底牌，挑一条路亲身推演看看。")}
              </p>
            )}
            <div className="ck-exits" data-no-skip aria-hidden={cursor.phase !== "done"}>
              {onContinue && (
                <div className="ck-exits-branches">
                  {branchChoices.map((branch: CheckupBranchChoice) => (
                    <button
                      key={branch.id}
                      type="button"
                      className="ck-btn ck-btn-primary ck-btn-bold"
                      data-branch-choice={branch.id}
                      disabled={exiting || cursor.phase !== "done"}
                      tabIndex={cursor.phase === "done" ? 0 : -1}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (exiting || cursor.phase !== "done") return;
                        const xrayMem = importedXRayMemory
                          ? toCheckupImportedXRayMemory(importedXRayMemory)
                          : undefined;
                        const payload = buildContinuePayload(pack, answers, closer, branch, xrayMem);
                        if (payload) onContinue(payload);
                      }}
                    >
                      {branch.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="ck-exits-secondary">
                {importedXRayMemory && (
                  <button
                    type="button"
                    className="ck-btn ck-btn-ghost"
                    disabled={cursor.phase !== "done"}
                    tabIndex={cursor.phase === "done" ? 0 : -1}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (cursor.phase !== "done") return;
                      clearAllTimers();
                      setEchoStages(Array.from({ length: totalQuestions }, () => "gone"));
                      const rewound = rewindCheckupAnswers(answersRef.current, 0, totalQuestions);
                      answersRef.current = rewound;
                      setAnswers(rewound);
                      setCloser({ text: null, level: 3 });
                      setTyped(pack.questions[0]?.prompt ?? "");
                      go("await", 0);
                    }}
                  >
                    {isEn ? "Adjust these 2 answers" : "微调这 2 问底牌"}
                  </button>
                )}
                <button
                  type="button"
                  className="ck-btn ck-btn-ghost"
                  disabled={cursor.phase !== "done"}
                  tabIndex={cursor.phase === "done" ? 0 : -1}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (cursor.phase !== "done") return;
                    clearAllTimers();
                    onReset();
                  }}
                >
                  {shell.restart}
                </button>
                <Link
                  href={resolvedSandboxHref}
                  className="ck-btn ck-btn-ghost"
                  tabIndex={cursor.phase === "done" ? 0 : -1}
                  onClick={(event) => event.stopPropagation()}
                >
                  {shell.backToSandbox}
                </Link>
                <a
                  href={resolvedZhihuHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ck-btn ck-btn-ghost"
                  tabIndex={cursor.phase === "done" ? 0 : -1}
                  onClick={(event) => event.stopPropagation()}
                >
                  {shell.seeOthers}
                </a>
              </div>
            </div>
            <p className="ck-compliance" aria-hidden={cursor.phase !== "done"}>{shell.compliance}</p>
          </section>
        )}

        {!isEndingPage && <div ref={bottomAnchorRef} className="ck-scroll-anchor" aria-hidden="true" />}
      </div>
    </div>
  );
}
