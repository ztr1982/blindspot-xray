"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PRESET_LIST, matchPresetByQuery } from "@/components/prism-constants";

export function HomeSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const firstPreset = PRESET_LIST[0];

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) {
      setNotice("请先输入你的纠结问题或粘贴知乎问题链接，也可以直接点击下方预置案例体验。");
      return;
    }

    const matched = matchPresetByQuery(trimmed);
    if (matched) {
      setNotice(null);
      router.push(`/prism/${matched.questionId}`);
      return;
    }

    setNotice(
      `当前为阶段一预置演示环境，实时知乎搜索接口将在后续阶段接入。你可以先点击右侧按钮体验「${firstPreset?.title ?? "预置案例"}」，或直接点选下方任意预置纠结问题卡片。`
    );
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
          onChange={(e) => {
            setQuery(e.target.value);
            if (notice) setNotice(null);
          }}
          placeholder="输入纠结问题，或粘贴知乎问题链接（如 zhihu.com/question/...）"
          aria-label="输入争议问题或粘贴知乎问题链接"
          className="w-full flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] placeholder:text-[#8A867E] focus:outline-none sm:text-base"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0052CC] active:translate-y-px"
        >
          <span>折射观点</span>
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
    </div>
  );
}
