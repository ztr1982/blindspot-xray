"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPresetList, matchPresetByQuery } from "@/components/prism-data";
import type { PrismResult } from "@/components/prism-constants";
import { PrismRefractionOverlay } from "@/components/PrismRefractionOverlay";

type OverlayState =
  | { mode: "live"; label: string }
  | { mode: "preset"; label: string; targetId: string }
  | null;

interface HomeSearchBarProps {
  presets: Pick<PrismResult, "questionId" | "title">[];
}

export function HomeSearchBar({ presets }: HomeSearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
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
      setNotice("请输入问题或粘贴知乎链接，也可以直接点下方预置议题。");
      return;
    }

    // 触发 A：粘贴知乎链接，等待 POST /api/analyze 期间播放折射过场
    if (/^https?:\/\//i.test(trimmed) || /^(?:www\.)?zhihu\.com\//i.test(trimmed)) {
      setNotice(null);
      setSubmitting(true);
      setOverlay({ mode: "live", label: trimmed });
      startStepTicker(900);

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
          setNotice(result?.message ?? "分析暂时不可用，请稍后再试。");
          return;
        }

        clearTimers();
        router.push(`/prism/${encodeURIComponent(result.questionId)}`);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        clearTimers();
        setOverlay(null);
        setSubmitting(false);
        setNotice("连接失败，请稍后再试，或打开下方的离线案例。");
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
      return;
    }

    // 触发 B：预置题或关键词匹配，播放约 2.6 秒折射过场后跳转
    const matchedId = getPresetList().find((preset) => preset.title === trimmed)?.questionId ??
      (["考研", "转行", "体制内", "老家", "一线"].includes(trimmed)
        ? matchPresetByQuery(trimmed)?.questionId
        : undefined);
    const matched = presets.find((preset) => preset.title === trimmed || preset.questionId === matchedId);

    if (matched) {
      setNotice(null);
      setOverlay({ mode: "preset", label: matched.title, targetId: matched.questionId });
      clearTimers();
      setStepIndex(0);
      timersRef.current = [
        window.setTimeout(() => setStepIndex(1), 850),
        window.setTimeout(() => setStepIndex(2), 1750),
        window.setTimeout(() => {
          router.push(`/prism/${encodeURIComponent(matched.questionId)}`);
        }, 2600),
      ];
      return;
    }

    setNotice("要分析新题，请粘贴知乎问题或回答链接。也可以输入「考研」「转行」「体制内」打开预置案例。");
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
        <span>试试输入“考研”“转行”“体制内”或直接点选下方预置案例</span>
        <span className="text-[#8A867E]">固定 8 维情境本体 · 纯前端 0 延迟分流</span>
      </div>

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
