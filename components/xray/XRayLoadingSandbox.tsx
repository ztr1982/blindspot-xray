"use client";

import Link from "next/link";
import { KanshanXRaySpot } from "./KanshanXRaySpot";
import type { XRayLoadPhase, XRaySourcePreview } from "./xray-types";

export function XRayLoadingSandbox({ query, phase, elapsed, sources, isEn, error, onRetry }: {
  query: string; phase: XRayLoadPhase; elapsed: number; sources: XRaySourcePreview[]; isEn: boolean;
  error?: string; onRetry?: () => void;
}) {
  const labels = isEn
    ? {preparing:"Understanding your question",searching:"Finding public Zhihu sources",analyzing:"Extracting conditions from the summaries",verifying:"Verifying quotes and applicable conditions"}
    : {preparing:"正在理解你的问题",searching:"正在查找知乎公开来源",analyzing:"正在从摘要中提取适用条件",verifying:"正在核验引文和适用条件"};
  const busy = !error;
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-7 sm:px-7 lg:px-10">
      <header className="rounded-3xl border border-[#E6E4DC] bg-white px-5 py-5 sm:px-7">
        <p className="text-xs font-semibold text-[#0066FF]">{isEn ? "Your question" : "你的问题"}</p>
        <h1 className="mt-2 break-words text-2xl font-extrabold leading-snug text-[#1A1917] sm:text-3xl">{query || (isEn ? "Enter a question to explore" : "请输入想了解的问题")}</h1>
        <p className="mt-3 text-sm leading-6 text-[#6E6A63]">{isEn ? "Sources appear first. The board and condition table fill in after verification." : "先展示检索到的来源，条件核验完成后，沙盘和对照表会自动填入。"}</p>
      </header>

      {error ? (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
          <p role="alert" className="text-sm leading-7 text-amber-950">{error}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={onRetry} className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white">{isEn ? "Try again" : "重新分析这个问题"}</button>
            <Link href="/" className="rounded-xl border border-[#DFDDD3] bg-white px-4 py-2 text-sm font-semibold text-[#57534E]">{isEn ? "Edit question" : "修改问题"}</Link>
          </div>
        </section>
      ) : (
        <section role="status" aria-live="polite" className="flex items-center gap-3 rounded-2xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 px-5 py-4">
          <KanshanXRaySpot mode="scanning" className="shrink-0" />
          <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#0066FF]">{labels[phase]}…</p><p className="mt-1 text-xs leading-5 text-[#57534E]">{sources.length ? (isEn ? `${sources.length} candidate sources are ready to read below; conditions are still being checked.` : `已找到 ${sources.length} 条候选摘要，你可以先阅读下方来源；适用条件仍在核验。`) : (isEn ? "The framework is ready; real content will appear as it becomes available." : "页面框架已就绪，真实内容会陆续出现。")}</p></div>
          <span aria-hidden="true" className="shrink-0 font-mono text-xs text-[#6E6A63]">{elapsed}s</span>
        </section>
      )}

      <section data-testid="xray-loading-board" aria-label={isEn ? "Sandbox framework" : "沙盘框架"} aria-busy={busy} className="overflow-hidden rounded-3xl border border-[#E6E4DC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E4DC] px-5 py-4"><h2 className="font-bold text-[#1A1917]">{isEn ? "Sandbox & condition table" : "沙盘与条件对照"}</h2><span className="text-xs text-[#8A867E]">{isEn ? "Populated after verification" : "核验完成后显示真实位置与分类"}</span></div>
        <div className="relative flex min-h-[270px] items-center justify-center overflow-hidden bg-gradient-to-br from-[#F8FAFD] via-white to-[#F0FAF7] p-7 sm:min-h-[320px]">
          <div aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#CDD6E1]" />
          <div aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-dashed border-[#CDD6E1]" />
          <div className="relative max-w-md rounded-2xl border border-[#E2E7EF] bg-white/95 px-6 py-5 text-center shadow-sm"><p className="font-semibold text-[#57534E]">{isEn ? "Verified advice will appear here" : "核验后的建议会显示在这里"}</p><p className="mt-2 text-xs leading-6 text-[#8A867E]">{isEn ? "No advice has been classified yet. You can read the retrieved sources while we work." : "目前还没有完成分类。你可以先读检索到的来源，不必一直等在加载提示前。"}</p></div>
        </div>
        <div className="grid gap-3 border-t border-[#E6E4DC] p-4 sm:grid-cols-3" aria-hidden="true">{[0,1,2].map(i=><div key={i} className={`rounded-2xl bg-[#F6F7F8] p-4 ${busy ? "motion-safe:animate-pulse" : ""}`}><div className="h-3 w-2/3 rounded bg-[#E1E6ED]"/><div className="mt-4 h-2 w-full rounded bg-[#E8EBF0]"/><div className="mt-3 h-7 w-full rounded bg-[#ECEFF3]"/></div>)}</div>
      </section>

      <section className="rounded-3xl border border-[#E6E4DC] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-[#1A1917]">{isEn ? "Sources you can read now" : "可以先读的知乎来源"}</h2><span className="text-xs text-[#8A867E]">{isEn ? "Candidate summaries · not final advice" : "候选公开摘要 · 尚未完成条件核验"}</span></div>
        {sources.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{sources.map(source=><a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-[#E6E4DC] p-4 transition-colors hover:border-[#0066FF]/40"><p className="text-sm font-semibold leading-6 text-[#1A1917]">{source.title} ↗</p><p className="mt-2 line-clamp-3 whitespace-pre-line text-xs leading-6 text-[#6E6A63]">{source.summary}</p><p className="mt-2 text-xs text-[#8A867E]">{source.authorName || (isEn ? "Author not provided" : "作者信息未提供")}{source.voteupCount !== null ? (isEn ? ` · ${source.voteupCount} upvotes` : ` · ${source.voteupCount} 赞同`) : ""}</p></a>)}</div> : <p className="mt-4 text-sm leading-7 text-[#8A867E]">{isEn ? "Retrieved summaries will appear here as soon as they are available." : "检索到的真实摘要会先出现在这里。"}</p>}
      </section>
    </main>
  );
}
