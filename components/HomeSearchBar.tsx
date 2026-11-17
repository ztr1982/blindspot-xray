"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPresetList, matchPresetByQuery } from "@/components/prism-data";

export function HomeSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const firstPreset = getPresetList()[0];

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = query.trim();

    if (!trimmed) {
      setNotice("请输入问题或粘贴知乎链接，也可以直接点下方预置议题。");
      return;
    }

    if (/^https?:\/\//i.test(trimmed) || /^(?:www\.)?zhihu\.com\//i.test(trimmed)) {
      setNotice(null);
      setSubmitting(true);
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionUrl: trimmed }),
        });
        const result = await response.json();
        if (!response.ok || typeof result?.questionId !== "string") {
          setNotice(result?.message ?? "分析暂时不可用，请稍后再试。");
          return;
        }
        router.push(`/prism/${encodeURIComponent(result.questionId)}`);
      } catch {
        setNotice("连接失败，请稍后再试，或打开下方的离线案例。");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const matched = PRESET_LIST.find((preset) => preset.title === trimmed) ??
      (["考研", "转行", "体制内", "老家", "一线"].includes(trimmed) ? matchPresetByQuery(trimmed) : null);
    if (matched) {
      setNotice(null);
      router.push(`/prism/${matched.questionId}`);
      return;
    }

<<<<<<< HEAD
    setNotice("要分析新题，请粘贴知乎问题或回答链接。也可以输入「考研」「转行」「体制内」打开预置案例。");
=======
    setNotice(
      `实时搜索即将接入；先点右侧体验「${firstPreset?.title ?? "预置案例"}」，或直接点下方议题。`
    );
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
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

      {submitting && (
        <p role="status" className="mt-3 text-sm text-[#57534E]">正在读取知乎摘要并整理条件，请稍候。</p>
      )}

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
    </div>
  );
}
