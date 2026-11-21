"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppSidebarShell } from "./AppSidebarShell";
import { DecisionQuestionDialog } from "./DecisionQuestionDialog";
import { XRaySandbox } from "./XRaySandbox";
import type { XRayQuestionPreparation, XRaySandboxData } from "./xray-types";

type SuggestedQuestion = Extract<XRayQuestionPreparation, { kind: "suggestion" }>;

export function LiveXRaySandbox({ query }: { query: string }) {
  const router = useRouter();
  const [data, setData] = useState<XRaySandboxData | null>(null);
  const [preparation, setPreparation] = useState<SuggestedQuestion | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selecting, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  useEffect(() => {
    const controller = new AbortController();
    const deadline = window.setTimeout(() => controller.abort(), 175000);
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    setData(null);
    setPreparation(null);
    setDialogOpen(false);
    setError("");
    setElapsed(0);
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/xray/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(typeof result.message === "string" ? result.message : "暂时无法整理这个问题，请重试。");
        if (result.preparation?.kind === "suggestion") {
          const suggested = result.preparation;
          if (typeof suggested.query !== "string" || typeof suggested.reason !== "string" ||
              typeof suggested.question !== "string" || !suggested.question.trim()) {
            throw new Error("返回的问题建议不完整，请重新分析。");
          }
          if (active) { setPreparation(suggested); setDialogOpen(true); }
          return;
        }
        if (!result.data || !Array.isArray(result.data.nodes) || !Array.isArray(result.data.sliders)) {
          throw new Error("返回的分析内容不完整，请重试。");
        }
        if (active) setData(result.data);
      } catch (failure) {
        if (active) setError(controller.signal.aborted
          ? "等待分析超时，请稍后重试。"
          : failure instanceof Error ? failure.message : "暂时无法连接，请稍后重试。");
      } finally {
        window.clearTimeout(deadline);
        window.clearInterval(timer);
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(deadline);
      window.clearInterval(timer);
    };
  }, [query, attempt]);

  function selectQuestion(question: string) {
    if (selecting) return;
    startTransition(() => router.push("/xray/search?q=" + encodeURIComponent(question)));
  }

  if (data) return <XRaySandbox key={data.id} data={data} />;

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-16 sm:px-8">
        <p className="text-xs font-semibold text-[#0066FF]">你的问题</p>
        <h1 className="mt-3 break-words text-2xl font-extrabold leading-snug text-[#1A1917]">{query || "请输入想了解的问题"}</h1>
        {error ? (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5">
            <p role="alert" className="text-sm leading-7 text-amber-950">{error}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => setAttempt((value) => value + 1)}
                className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white">重新分析这个问题</button>
              <Link href="/" className="rounded-xl border border-[#DFDDD3] bg-white px-4 py-2 text-sm font-semibold text-[#57534E]">修改问题</Link>
            </div>
          </div>
        ) : preparation ? (
          <div className="mt-6 rounded-2xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 p-5">
            <p className="text-sm leading-7 text-[#57534E]">我们把这个问题整理成一个更便于比较具体做法的行动问题，确认后生成沙盘图和条件对照表。</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => setDialogOpen(true)}
                className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white">查看建议问题</button>
              <Link href="/" className="rounded-xl border border-[#DFDDD3] bg-white px-4 py-2 text-sm font-semibold text-[#57534E]">修改原问题</Link>
            </div>
          </div>
        ) : (
          <div role="status" aria-live="polite" className="mt-6 rounded-2xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 p-5">
            <div className="flex items-center gap-3 text-sm font-semibold text-[#0066FF]">
              <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#0066FF]/20 border-t-[#0066FF]" />
              正在理解你的问题并准备沙盘…
            </div>
            <p className="mt-3 text-xs leading-6 text-[#57534E]">知识判断类问题会先转换为一个相关的行动问题；确认后生成沙盘图和条件对照表。</p>
            {elapsed >= 20 && <p className="mt-2 text-xs text-[#6E6A63]">已等待 {elapsed} 秒，正在理解问题或核对摘要，请稍候。</p>}
          </div>
        )}
      </main>
      {preparation && dialogOpen && (
        <DecisionQuestionDialog query={preparation.query} reason={preparation.reason}
          question={preparation.question} pending={selecting} onConfirm={() => selectQuestion(preparation.question)} onClose={closeDialog} />
      )}
    </AppSidebarShell>
  );
}
