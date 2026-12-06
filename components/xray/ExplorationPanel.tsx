"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n";
import type { AIExploration } from "@/lib/ai-exploration-types";
import type { XRaySourcePreview } from "./xray-types";

export function ExplorationPanel({ question, exploration, sources = [], reason, onRetry }: {
  question: string; exploration: AIExploration; sources?: XRaySourcePreview[]; reason?: "SEARCH_EMPTY" | "SEARCH_UNAVAILABLE" | "SEARCH_RATE_LIMIT" | "CONDITIONS_UNRESOLVED"; onRetry?: () => void;
}) {
  const { locale } = useLocale();
  const en = locale === "en";
  const diagnosticNote = exploration.fallbackReason?.startsWith("MODEL_HTTP_401") || exploration.fallbackReason?.startsWith("MODEL_HTTP_403")
    ? (en ? "The model service could not authenticate. Please ask the maintainer to check its configuration." : "模型服务认证未通过，请维护者检查服务配置；你仍可先整理下面的问题。")
    : exploration.fallbackReason === "DEADLINE_EXHAUSTED"
      ? (en ? "This request used its time window. You can retry while keeping the checklist." : "本次请求已用完等待时间，可以保留思考清单并重新尝试。")
      : exploration.origin === "guided"
        ? (en ? "No readable model response arrived this time. You can retry." : "本次没有收到可读的模型回答，可以重新尝试。")
        : reason === "SEARCH_UNAVAILABLE" || reason === "SEARCH_RATE_LIMIT"
          ? (en ? "Zhihu retrieval is temporarily unavailable; AI exploration can continue." : "知乎检索暂时不可用，仍可继续 AI 情境探索。")
          : "";
  return <section className="mx-auto w-full max-w-3xl space-y-5 px-5 py-10" style={{ color: "var(--xr-ink, #1a1917)" }}>
    <p className="text-sm font-semibold text-[#0066FF]">{exploration.origin === "model" ? (en ? "AI situation exploration" : "AI 情境探索") : (en ? "Reflection checklist · model temporarily unavailable" : "思考清单 · 模型暂时不可用")}</p>
    {diagnosticNote && <p role="status" className="text-sm leading-7">{diagnosticNote}</p>}
    <h1 className="text-2xl font-bold break-words">{question}</h1>
    <p className="text-sm leading-7">{en ? "These possibilities are written by AI, not quoted from Zhihu. They do not assert facts about your situation or rate which advice fits you." : "以下为 AI 提供的可能情境与核对思路，不是知乎摘要，也不代表你的实际情况，不据此判断建议是否适合你。"}</p>
    {exploration.summary && <p className="leading-7">{exploration.summary}</p>}
    {[{ title: en ? "Questions to consider" : "先想清楚", items: exploration.questions }, { title: en ? "Next checks" : "可以先核对", items: exploration.checks }].map(group => group.items.length > 0 && <div key={group.title} className="rounded-2xl border p-5" style={{ background: "var(--xr-surface, #fff)", borderColor: "var(--xr-line, #e6e4dc)" }}>
      <h2 className="font-semibold">{group.title}</h2>
      <ul className="mt-3 list-disc space-y-3 pl-5 text-sm leading-7">{group.items.map(item => <li key={item}>{item}</li>)}</ul>
    </div>)}
    {sources.length > 0 && <div className="rounded-2xl border p-5" style={{ background: "var(--xr-surface, #fff)", borderColor: "var(--xr-line, #e6e4dc)" }}>
      <h2 className="font-semibold">{en ? "Retrieved Zhihu summaries · conditions awaiting verification" : "已找到的知乎摘要 · 适用条件待核对"}</h2>
      {sources.map(source => <article className="mt-4 text-sm leading-7" key={source.id}>
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0066FF]">{source.title || (en ? "Zhihu answer summary" : "知乎回答摘要")}</a>
        <p className="whitespace-pre-wrap break-words">{source.summary}</p>
      </article>)}
    </div>}
    <div className="flex flex-wrap gap-3 text-sm font-semibold">
      <Link className="rounded-xl bg-[#0066FF] px-4 py-3 text-white" href={`/pre-mortem?from=sandbox&q=${encodeURIComponent(question)}`}>{en ? "Continue to decision rehearsal" : "带着问题去决策推演"}</Link>
      {onRetry && <button className="rounded-xl border px-4 py-3" onClick={onRetry}>{en ? "Search and analyze again" : "重新检索分析"}</button>}
      <Link className="rounded-xl border px-4 py-3" href={`/?q=${encodeURIComponent(question)}`}>{en ? "Edit question" : "补充问题"}</Link>
    </div>
  </section>;
}
