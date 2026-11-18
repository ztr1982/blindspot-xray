"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { matchPresetByQuery } from "@/components/prism-data";
import type { PrismResult } from "@/components/prism-constants";
import {
  DegradedVariant,
  PrismDegradedCard,
} from "@/components/PrismDegradedCard";
import { PrismRefractionOverlay } from "@/components/PrismRefractionOverlay";

type OverlayState =
  | { mode: "live"; label: string }
  | { mode: "preset"; label: string; targetId: string }
  | null;

interface DegradedState {
  variant: DegradedVariant;
  zhihuUrl?: string | null;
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
  return "offline";
}

export function HomeSearchBar({ presets }: HomeSearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [degraded, setDegraded] = useState<DegradedState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [overlay, setOverlay] = useState<OverlayState>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const timersRef = useRef<number[]>([]);

  const firstPreset = presets[0];

  function clearTimers() {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    return () => {
      clearTimers();
      abortRef.current?.abort();
    };
  }, []);

  function startStepTicker(intervalMs: number) {
    clearTimers();
    setStepIndex(0);
    timersRef.current = [
      window.setTimeout(() => setStepIndex(1), intervalMs),
      window.setTimeout(() => setStepIndex(2), intervalMs * 2),
    ];
  }

  function handleSkipOverlay() {
    if (!overlay) return;
    clearTimers();

    if (overlay.mode === "live") {
      abortRef.current?.abort();
      abortRef.current = null;
      setOverlay(null);
      setSubmitting(false);
      setNotice("已跳过本次等待，你可以重新提交或直接点击下方预置案例体验。");
      return;
    }

    const targetId = overlay.targetId;
    router.push(`/prism/${encodeURIComponent(targetId)}`);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = query.trim();

    if (!trimmed) {
      setDegraded(null);
      setNotice("请输入问题或粘贴知乎链接，也可以直接点下方预置议题。");
      return;
    }

    // 触发 A：粘贴知乎链接，等待 POST /api/analyze 期间播放折射过场
    if (/^https?:\/\//i.test(trimmed) || /^(?:www\.)?zhihu\.com\//i.test(trimmed)) {
      setNotice(null);
      setDegraded(null);
      setSubmitting(true);
      setOverlay({ mode: "live", label: trimmed });
      startStepTicker(600);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionUrl: trimmed }),
          signal: controller.signal,
        });
        const result = await response.json();
        if (controller.signal.aborted) return;

        if (!response.ok || typeof result?.questionId !== "string") {
          clearTimers();
          setOverlay(null);
          setSubmitting(false);

          const variant = mapErrorCodeToDegraded(result?.error);
          if (variant) {
            setDegraded({
              variant,
              zhihuUrl:
                variant === "insufficient" ? normalizeZhihuUrl(trimmed) : null,
            });
          } else {
            setNotice(result?.message ?? "请粘贴一个有效的知乎问题或回答链接。");
          }
          return;
        }

        clearTimers();
        router.push(`/prism/${encodeURIComponent(result.questionId)}`);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        clearTimers();
        setOverlay(null);
        setSubmitting(false);
        setDegraded({ variant: "offline" });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
      return;
    }

    // 触发 B：优先按父组件传入 presets 的 title 包含关键词匹配，1.8 秒轻快过场后跳转
    const normalized = trimmed.toLowerCase();
    const matchedByTitle =
      trimmed.length >= 2
        ? presets.find((preset) => preset.title.toLowerCase().includes(normalized))
        : undefined;
    const fallbackId = !matchedByTitle
      ? matchPresetByQuery(trimmed)?.questionId
      : undefined;
    const matched =
      matchedByTitle ??
      (fallbackId
        ? presets.find((preset) => preset.questionId === fallbackId)
        : undefined);

    if (matched) {
      setNotice(null);
      setDegraded(null);
      setOverlay({ mode: "preset", label: matched.title, targetId: matched.questionId });
      clearTimers();
      setStepIndex(0);
      timersRef.current = [
        window.setTimeout(() => setStepIndex(1), 600),
        window.setTimeout(() => setStepIndex(2), 1200),
        window.setTimeout(() => {
          router.push(`/prism/${encodeURIComponent(matched.questionId)}`);
        }, 1800),
      ];
      return;
    }

    setDegraded(null);
    setNotice("要分析新题，请粘贴知乎问题或回答链接。也可以输入「考研」「转行」「家乡」打开预置案例。");
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-2xl border border-[#E4E2D8] bg-white p-2 shadow-sm transition-shadow focus-within:border-[#0066FF]/50 focus-within:shadow-md sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={query}
          disabled={submitting}
          onChange={(e) => {
            setQuery(e.target.value);
            if (notice) setNotice(null);
            if (degraded) setDegraded(null);
          }}
          placeholder="粘贴知乎问题或回答链接，也可输入预置题关键词"
          aria-label="知乎问题或回答链接，或预置题关键词"
          className="w-full flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] placeholder:text-[#8A867E] focus:outline-none sm:text-base"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0052CC] active:translate-y-px disabled:cursor-wait disabled:opacity-60"
        >
          <span>{submitting ? "分析中…" : "折射观点"}</span>
          <span aria-hidden="true">→</span>
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#6E6A63]">
        <span>试试输入“考研”“转行”“家乡”或直接点选下方预置案例</span>
        <span className="text-[#8A867E]">固定 8 维情境本体 · 纯前端 0 延迟分流</span>
      </div>

      {/* 轻量输入校验提示条 */}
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

      {/* 3 种插画级优雅降级空态卡 */}
      {degraded && (
        <div className="mt-4">
          <PrismDegradedCard
            variant={degraded.variant}
            presets={presets}
            zhihuUrl={degraded.zhihuUrl}
            onDismiss={() => setDegraded(null)}
          />
        </div>
      )}

      <PrismRefractionOverlay
        open={Boolean(overlay)}
        questionLabel={overlay?.label ?? ""}
        stepIndex={stepIndex}
        skipLabel={overlay?.mode === "live" ? "跳过过场 →" : "跳过直接进入 →"}
        onSkip={handleSkipOverlay}
      />
    </div>
  );
}
