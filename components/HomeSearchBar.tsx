"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type DimensionId,
  type PrismResult,
  resolveActiveDimensionIds,
} from "@/components/prism-constants";
import {
  DegradedVariant,
  PrismDegradedCard,
} from "@/components/PrismDegradedCard";
import { PrismRefractionOverlay } from "@/components/PrismRefractionOverlay";
import { findPrismFixture } from "@/lib/prism-fixtures";

const MIN_CHARGE_MS = 320;
const HOLD_AFTER_REVEAL_MS = 550;

type OverlayState =
  | {
      mode: "live";
      label: string;
      dimensionNames?: Partial<Record<DimensionId, string>>;
      relevantDimensions?: DimensionId[];
      dimensionsReady: boolean;
      answerCount?: number | null;
      readyTargetId?: string | null;
    }
  | {
      mode: "preset";
      label: string;
      targetId: string;
      dimensionNames?: Partial<Record<DimensionId, string>>;
      relevantDimensions?: DimensionId[];
      dimensionsReady: boolean;
      answerCount?: number | null;
    }
  | null;

interface DegradedState {
  variant: DegradedVariant;
  zhihuUrl?: string | null;
}

interface QuestionCandidate {
  questionId: string;
  title: string;
  questionUrl: string;
  excerpt: string;
  voteupCount: number | null;
  isLocalFixture?: boolean;
}

interface HomeSearchBarProps {
  presets: Pick<PrismResult, "questionId" | "title">[];
}

function normalizeZhihuUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^https?:\/\/(?:www\.)?zhihu\.com\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^(?:www\.)?zhihu\.com\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

function mapErrorCodeToDegraded(errorCode: unknown): DegradedVariant | null {
  if (errorCode === "DAILY_ANALYSIS_LIMIT" || errorCode === "ZHIHU_RATE_LIMIT") {
    return "rate_limit";
  }
  if (errorCode === "INSUFFICIENT_ANSWERS") {
    return "insufficient";
  }
  if (
    errorCode === "INVALID_ZHIHU_LINK" ||
    errorCode === "EXPECTED_JSON"
  ) {
    return null;
  }
  if (errorCode === "MODEL_NOT_CONFIGURED") {
    return "offline";
  }
  return "analysis_failed";
}

function parseSseBlock(block: string): { event: string; data: unknown } | null {
  const lines = block.split(/\r?\n/);
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim() || "message";
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;
  try {
    return { event: eventName, data: JSON.parse(dataLines.join("\n")) };
  } catch {
    return null;
  }
}

export function HomeSearchBar({ presets }: HomeSearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [degraded, setDegraded] = useState<DegradedState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [searchingQuestions, setSearchingQuestions] = useState(false);
  const [candidates, setCandidates] = useState<QuestionCandidate[]>([]);
  const [candidateMode, setCandidateMode] = useState<"live" | "offline_fallback" | null>(null);
  const [overlay, setOverlay] = useState<OverlayState>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const chargeTimerRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const overlayOpenedAtRef = useRef<number>(0);
  const overlayModeRef = useRef<"live" | "preset" | null>(null);
  const schemaAppliedRef = useRef<boolean>(false);
  const revealDoneRef = useRef<boolean>(false);
  const pendingTargetIdRef = useRef<string | null>(null);
  const navigatedRef = useRef<boolean>(false);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const lastActionRef = useRef<
    | {
        type: "live";
        questionUrl: string;
        displayLabel: string;
        knownTitle?: string;
      }
    | { type: "search"; query: string }
    | null
  >(null);

  const firstPreset = presets[0];

  const clearTimers = useCallback(() => {
    if (chargeTimerRef.current !== null) {
      window.clearTimeout(chargeTimerRef.current);
      chargeTimerRef.current = null;
    }
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
  }, []);

  function scrollFeedbackIntoView() {
    window.requestAnimationFrame(() => {
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  useEffect(() => {
    return () => {
      clearTimers();
      abortRef.current?.abort();
    };
  }, [clearTimers]);

  const tryFinishLiveNavigation = useCallback(() => {
    if (navigatedRef.current || !revealDoneRef.current || !pendingTargetIdRef.current) {
      return;
    }
    navigatedRef.current = true;
    const targetId = pendingTargetIdRef.current;
    setStepIndex(2);
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
    }
    navTimerRef.current = window.setTimeout(() => {
      router.push(`/prism/${encodeURIComponent(targetId)}`);
    }, HOLD_AFTER_REVEAL_MS);
  }, [router]);

  const handleOverlayRevealComplete = useCallback(() => {
    const mode = overlayModeRef.current;
    if (mode === "preset") {
      if (navigatedRef.current || !pendingTargetIdRef.current) return;
      navigatedRef.current = true;
      const targetId = pendingTargetIdRef.current;
      setStepIndex(2);
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      navTimerRef.current = window.setTimeout(() => {
        router.push(`/prism/${encodeURIComponent(targetId)}`);
      }, HOLD_AFTER_REVEAL_MS);
      return;
    }

    if (mode === "live") {
      revealDoneRef.current = true;
      if (pendingTargetIdRef.current) {
        tryFinishLiveNavigation();
      } else {
        // 维度已逐条展示完毕但后端仍在收尾打标，停留在第 3 步等待 done 到来
        setStepIndex(2);
      }
    }
  }, [router, tryFinishLiveNavigation]);

  function applyFailureResult(errorCode: unknown, message: unknown, questionUrl: string) {
    clearTimers();
    overlayModeRef.current = null;
    pendingTargetIdRef.current = null;
    navigatedRef.current = false;
    revealDoneRef.current = false;
    setOverlay(null);
    setSubmitting(false);

    const variant = mapErrorCodeToDegraded(errorCode);
    if (variant) {
      setDegraded({
        variant,
        zhihuUrl: variant === "insufficient" ? normalizeZhihuUrl(questionUrl) : null,
      });
    } else {
      setNotice(
        typeof message === "string" && message.trim()
          ? message
          : "请粘贴一个有效的知乎问题或回答链接。"
      );
    }
    scrollFeedbackIntoView();
  }

  function handleSkipOverlay() {
    if (!overlay) return;
    clearTimers();

    if (overlay.mode === "preset") {
      navigatedRef.current = true;
      const targetId = overlay.targetId;
      router.push(`/prism/${encodeURIComponent(targetId)}`);
      return;
    }

    const resolvedId = pendingTargetIdRef.current ?? overlay.readyTargetId;
    if (resolvedId) {
      navigatedRef.current = true;
      router.push(`/prism/${encodeURIComponent(resolvedId)}`);
      return;
    }

    abortRef.current?.abort();
    abortRef.current = null;
    overlayModeRef.current = null;
    setOverlay(null);
    setSubmitting(false);
    setNotice("已跳过本次等待，你可以重新选择或直接点击下方预置案例体验。");
  }

  async function startLiveAnalysis(
    questionUrl: string,
    displayLabel: string,
    knownTitle?: string
  ) {
    lastActionRef.current = {
      type: "live",
      questionUrl,
      displayLabel,
      knownTitle,
    };
    clearTimers();
    setNotice(null);
    setDegraded(null);
    setSubmitting(true);
    setStepIndex(0);

    overlayOpenedAtRef.current = Date.now();
    overlayModeRef.current = "live";
    schemaAppliedRef.current = false;
    revealDoneRef.current = false;
    pendingTargetIdRef.current = null;
    navigatedRef.current = false;

    setOverlay({
      mode: "live",
      label: displayLabel,
      dimensionsReady: false,
      answerCount: null,
      readyTargetId: null,
    });

    const controller = new AbortController();
    abortRef.current = controller;

    const scheduleSchemaReveal = (schemaPayload: {
      title?: string;
      dimensionNames?: Partial<Record<DimensionId, string>>;
      relevantDimensions?: DimensionId[];
    }) => {
      if (schemaAppliedRef.current || controller.signal.aborted) return;
      schemaAppliedRef.current = true;

      const apply = () => {
        if (controller.signal.aborted) return;
        setStepIndex((prev) => Math.max(prev, 1));
        setOverlay((prev) =>
          prev && prev.mode === "live"
            ? {
                ...prev,
                label: schemaPayload.title?.trim() ? schemaPayload.title : prev.label,
                dimensionNames: schemaPayload.dimensionNames ?? prev.dimensionNames,
                relevantDimensions:
                  schemaPayload.relevantDimensions ?? prev.relevantDimensions,
                dimensionsReady: true,
              }
            : prev
        );
      };

      const elapsed = Date.now() - overlayOpenedAtRef.current;
      const delay = Math.max(0, MIN_CHARGE_MS - elapsed);
      if (delay === 0) {
        apply();
      } else {
        if (chargeTimerRef.current !== null) {
          window.clearTimeout(chargeTimerRef.current);
        }
        chargeTimerRef.current = window.setTimeout(apply, delay);
      }
    };

    try {
      const response = await fetch("/api/analyze?stream=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          questionUrl,
          ...(knownTitle ? { title: knownTitle } : {}),
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";

      if (!contentType.includes("text/event-stream") || !response.body) {
        const result = await response.json();
        if (controller.signal.aborted) return;

        if (!response.ok || typeof result?.questionId !== "string") {
          applyFailureResult(result?.error, result?.message, questionUrl);
          return;
        }

        const prismResult = result as PrismResult;
        scheduleSchemaReveal({
          title: prismResult.title ?? displayLabel,
          dimensionNames: prismResult.dimensionNames,
          relevantDimensions: resolveActiveDimensionIds(prismResult),
        });
        pendingTargetIdRef.current = prismResult.questionId;
        setOverlay((prev) =>
          prev && prev.mode === "live"
            ? {
                ...prev,
                readyTargetId: prismResult.questionId,
                answerCount: Array.isArray(prismResult.cards)
                  ? prismResult.cards.length
                  : prev.answerCount,
              }
            : prev
        );
        tryFinishLiveNavigation();
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let resolved = false;

      const handleEvent = (frame: { event: string; data: unknown }) => {
        if (!frame.data || typeof frame.data !== "object") return;
        const payload = frame.data as Record<string, unknown>;

        if (frame.event === "stage") {
          if (typeof payload.answerCount === "number") {
            const count = payload.answerCount;
            setOverlay((prev) =>
              prev && prev.mode === "live" ? { ...prev, answerCount: count } : prev
            );
          }
          if (typeof payload.step === "number") {
            const incomingStep = payload.step;
            if (incomingStep === 0) {
              setStepIndex(0);
            } else if (incomingStep === 1) {
              setStepIndex((prev) => Math.max(prev, 1));
            } else if (incomingStep >= 2 && revealDoneRef.current) {
              setStepIndex(2);
            }
          }
          return;
        }

        if (frame.event === "schema") {
          scheduleSchemaReveal({
            title: typeof payload.title === "string" ? payload.title : displayLabel,
            dimensionNames:
              payload.dimensionNames && typeof payload.dimensionNames === "object"
                ? (payload.dimensionNames as Partial<Record<DimensionId, string>>)
                : undefined,
            relevantDimensions: Array.isArray(payload.relevantDimensions)
              ? (payload.relevantDimensions as DimensionId[])
              : undefined,
          });
          return;
        }

        if (frame.event === "done") {
          const prismObj = payload.prism as Partial<PrismResult> | undefined;
          const qId =
            prismObj && typeof prismObj.questionId === "string"
              ? prismObj.questionId
              : null;
          if (!qId) {
            resolved = true;
            applyFailureResult("ANALYSIS_UNAVAILABLE", undefined, questionUrl);
            return;
          }
          resolved = true;
          if (!schemaAppliedRef.current) {
            const derivedRelevant =
              Array.isArray(prismObj?.cards) &&
              Array.isArray(prismObj?.topDivergence) &&
              Array.isArray(prismObj?.blindSpots)
                ? resolveActiveDimensionIds(prismObj as PrismResult)
                : prismObj?.relevantDimensions;
            scheduleSchemaReveal({
              title: typeof prismObj?.title === "string" ? prismObj.title : displayLabel,
              dimensionNames: prismObj?.dimensionNames,
              relevantDimensions: derivedRelevant,
            });
          }
          pendingTargetIdRef.current = qId;
          setOverlay((prev) =>
            prev && prev.mode === "live"
              ? {
                  ...prev,
                  readyTargetId: qId,
                  answerCount: Array.isArray(prismObj?.cards)
                    ? prismObj.cards.length
                    : prev.answerCount,
                }
              : prev
          );
          tryFinishLiveNavigation();
          return;
        }

        if (frame.event === "error") {
          resolved = true;
          applyFailureResult(payload.error, payload.message, questionUrl);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (controller.signal.aborted) {
          void reader.cancel().catch(() => {});
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const parsed = parseSseBlock(part);
          if (parsed) handleEvent(parsed);
          if (resolved || controller.signal.aborted) break;
        }
        if (resolved) break;
      }

      if (!resolved && buffer.trim() && !controller.signal.aborted) {
        const parsed = parseSseBlock(buffer);
        if (parsed) handleEvent(parsed);
      }

      if (!resolved && !controller.signal.aborted) {
        clearTimers();
        overlayModeRef.current = null;
        setOverlay(null);
        setSubmitting(false);
        setDegraded({ variant: "analysis_failed" });
        scrollFeedbackIntoView();
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      clearTimers();
      overlayModeRef.current = null;
      setOverlay(null);
      setSubmitting(false);
      setDegraded({ variant: "offline" });
      scrollFeedbackIntoView();
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }

  function startPresetTransition(targetId: string, title: string) {
    clearTimers();
    setNotice(null);
    setDegraded(null);
    const fixture = findPrismFixture(targetId)?.result;

    overlayOpenedAtRef.current = Date.now();
    overlayModeRef.current = "preset";
    schemaAppliedRef.current = true;
    revealDoneRef.current = false;
    pendingTargetIdRef.current = targetId;
    navigatedRef.current = false;

    setStepIndex(0);
    setOverlay({
      mode: "preset",
      label: title,
      targetId,
      dimensionNames: fixture?.dimensionNames,
      relevantDimensions: fixture ? resolveActiveDimensionIds(fixture) : undefined,
      dimensionsReady: false,
      answerCount: fixture?.cards.length ?? null,
    });

    chargeTimerRef.current = window.setTimeout(() => {
      setStepIndex(1);
      setOverlay((prev) =>
        prev && prev.mode === "preset" ? { ...prev, dimensionsReady: true } : prev
      );
    }, MIN_CHARGE_MS);
  }

  function handleSelectCandidate(candidate: QuestionCandidate) {
    if (submitting || searchingQuestions) return;
    if (candidate.isLocalFixture) {
      startPresetTransition(candidate.questionId, candidate.title);
      return;
    }
    void startLiveAnalysis(candidate.questionUrl, candidate.title, candidate.title);
  }

  async function runQuestionSearch(trimmed: string) {
    lastActionRef.current = { type: "search", query: trimmed };
    setNotice(null);
    setDegraded(null);
    setCandidates([]);
    setCandidateMode(null);
    setSearchingQuestions(true);

    try {
      const response = await fetch("/api/search-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const result = await response.json();

      if (response.status === 429 || result?.error === "ZHIHU_RATE_LIMIT") {
        setDegraded({ variant: "rate_limit" });
        return;
      }

      if (!response.ok && response.status === 400) {
        setNotice(result?.message ?? "请输入至少 2 个字的问题描述或关键词。");
        return;
      }

      if (!response.ok) {
        const variant =
          mapErrorCodeToDegraded(result?.error ?? "SEARCH_UNAVAILABLE") ??
          "analysis_failed";
        setDegraded({ variant });
        return;
      }

      const list: QuestionCandidate[] = Array.isArray(result?.candidates)
        ? result.candidates
        : [];
      if (list.length > 0) {
        setCandidates(list);
        setCandidateMode(
          result?.mode === "offline_fallback" ? "offline_fallback" : "live"
        );
        return;
      }

      setNotice(
        result?.message ??
          "未匹配到直接相关的知乎问答，你可以换个关键词再搜，或直接贴知乎链接 / 点下方预置真题体验。"
      );
    } catch {
      setDegraded({ variant: "offline" });
    } finally {
      setSearchingQuestions(false);
    }
  }

  function handleRetryLastAction() {
    if (submitting || searchingQuestions) return;
    const action = lastActionRef.current;
    if (!action) return;
    if (action.type === "live") {
      void startLiveAnalysis(
        action.questionUrl,
        action.displayLabel,
        action.knownTitle
      );
    } else {
      void runQuestionSearch(action.query);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting || searchingQuestions) return;
    const trimmed = query.trim();

    if (!trimmed) {
      setDegraded(null);
      setCandidates([]);
      setCandidateMode(null);
      setNotice("请输入纠结的问题或粘贴知乎链接，也可以直接点下方预置真题。");
      return;
    }

    // 路径 A：输入了知乎链接 → 直接进入三棱镜折射与实时分析
    if (/^https?:\/\//i.test(trimmed) || /^(?:www\.)?zhihu\.com\//i.test(trimmed)) {
      setCandidates([]);
      setCandidateMode(null);
      await startLiveAnalysis(trimmed, trimmed);
      return;
    }

    // 路径 B：输入了自然语言问题或关键词 → 匹配知乎相关问答供挑选
    await runQuestionSearch(trimmed);
  }

  const isBusy = submitting || searchingQuestions;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="vp-search-bar flex flex-col gap-2 rounded-2xl border border-[#E2DFD5] bg-white p-2 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={query}
          disabled={isBusy}
          onChange={(e) => {
            setQuery(e.target.value);
            if (notice) setNotice(null);
            if (degraded) setDegraded(null);
          }}
          placeholder="输入你纠结的问题（如“28岁要不要辞职考研”），或粘贴知乎链接"
          aria-label="输入你纠结的问题，或粘贴知乎链接"
          className="w-full flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] placeholder:text-[#8A867E] focus:outline-none sm:text-base"
        />
        <button
          type="submit"
          disabled={isBusy}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0052CC] active:translate-y-px disabled:cursor-wait disabled:opacity-60"
        >
          <span>
            {searchingQuestions
              ? "正在匹配知乎问答…"
              : submitting
                ? "分析中…"
                : "折射观点"}
          </span>
          {!isBusy && <span aria-hidden="true">→</span>}
        </button>
      </form>

      {/* 状态反馈与降级卡片放在候选列表上方，避免失败提示被候选挤出视口 */}
      <div ref={feedbackRef}>
        {notice && (
          <div
            role="status"
            className="mt-3 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 px-4 py-3 text-xs leading-relaxed text-[#1A1917] sm:flex-row sm:items-center"
          >
            <span>{notice}</span>
            {firstPreset && (
              <Link
                href={`/prism/${firstPreset.questionId}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0066FF] px-3 py-1.5 font-medium text-white transition-colors hover:bg-[#0052CC]"
              >
                体验《{firstPreset.title}》 →
              </Link>
            )}
          </div>
        )}

        {degraded && (
          <div className="mt-4">
            <PrismDegradedCard
              variant={degraded.variant}
              presets={presets}
              zhihuUrl={degraded.zhihuUrl}
              onRetry={
                degraded.variant === "analysis_failed" && lastActionRef.current
                  ? handleRetryLastAction
                  : undefined
              }
              retryLabel={
                lastActionRef.current?.type === "search"
                  ? "重新匹配知乎问答 ↻"
                  : "重新折射本题 ↻"
              }
              onDismiss={() => setDegraded(null)}
            />
          </div>
        )}
      </div>

      {/* 自然语言提问匹配到的知乎候选问答列表 */}
      {candidates.length > 0 && (
        <div
          role="region"
          aria-label="匹配的知乎候选问答"
          className="vp-conflict-reveal mt-3.5 rounded-2xl border border-[#0066FF]/25 bg-[#F8FBFF] p-3.5 shadow-xs sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-[#1A1917] sm:text-sm">
                为你匹配到 {candidates.length} 个知乎相关问答，选一个开始折射：
              </p>
              {candidateMode === "offline_fallback" && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                  实时搜索暂不可用 · 已匹配离线真题
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setCandidates([]);
                setCandidateMode(null);
              }}
              className="rounded-lg border border-[#E4E2D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              收起
            </button>
          </div>

          <ul className="space-y-2">
            {candidates.map((item) => (
              <li
                key={item.questionId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6E4DC] bg-white p-3 transition-colors hover:border-[#0066FF]/45 sm:flex-row sm:items-center sm:p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.isLocalFixture ? (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        ⚡ 离线真题秒开
                      </span>
                    ) : typeof item.voteupCount === "number" ? (
                      <span className="inline-flex items-center rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-medium text-[#0066FF]">
                        {item.voteupCount.toLocaleString("zh-CN")} 赞同热度
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#6E6A63]">
                        知乎站内问答
                      </span>
                    )}
                    <h3 className="text-xs font-bold leading-snug text-[#1A1917] sm:text-sm">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6E6A63]">
                    {item.excerpt}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectCandidate(item)}
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-[#0066FF]/35 bg-[#EBF3FF]/70 px-3.5 py-2 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#0066FF] hover:text-white disabled:opacity-50"
                >
                  选择此题折射 →
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <PrismRefractionOverlay
        open={Boolean(overlay)}
        questionLabel={overlay?.label ?? ""}
        stepIndex={stepIndex}
        dimensionNames={overlay?.dimensionNames}
        relevantDimensions={overlay?.relevantDimensions}
        dimensionsReady={overlay?.dimensionsReady ?? false}
        answerCount={overlay?.answerCount ?? null}
        onRevealComplete={handleOverlayRevealComplete}
        skipLabel={
          overlay?.mode === "preset" || overlay?.readyTargetId
            ? "跳过直接进入 →"
            : "跳过过场 →"
        }
        onSkip={handleSkipOverlay}
      />
    </div>
  );
}
