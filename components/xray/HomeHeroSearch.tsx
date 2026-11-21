"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HOME_FLOATING_PROMPTS } from "./xray-flagship-mock";

export function HomeHeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [promptIndex, setPromptIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [inputError, setInputError] = useState("");
  const [isPending, startTransition] = useTransition();

  const activePrompt = HOME_FLOATING_PROMPTS[promptIndex] ?? HOME_FLOATING_PROMPTS[0];
  const showFloatingPrompt = query.length === 0;

  useEffect(() => {
    if (!showFloatingPrompt) return;
    const id = window.setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % HOME_FLOATING_PROMPTS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [showFloatingPrompt]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const typed = new FormData(e.currentTarget).get("query");
    const submitted = (typeof typed === "string" ? typed.trim() : "") || activePrompt.text;
    if (submitted.length < 2 || submitted.length > 200) {
      setInputError("请输入 2–200 个字的问题描述。");
      return;
    }
    setInputError("");
    startTransition(() => router.push("/xray/search?q=" + encodeURIComponent(submitted)));
  }

  return (
    <div className="xray-home-step-2 relative mx-auto mt-8 w-full max-w-2xl text-left sm:mt-10">
      <form
        onSubmit={handleSubmit}
        className="xray-search-bar relative flex items-center gap-2 rounded-2xl border border-[#DFDDD3] bg-white p-1.5 shadow-sm transition-all focus-within:border-[#0066FF] focus-within:ring-4 focus-within:ring-[#0066FF]/10"
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            type="text"
            name="query"
            maxLength={200}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (inputError) setInputError("");
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            aria-label="输入你纠结的知乎问题或粘贴知乎链接"
            className="relative z-10 w-full bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] focus:outline-none sm:text-[15px]"
          />

          {/* 空输入时轮换浮出真实纠结问句（留出 .xray-floating-prompt 语义类名） */}
          {showFloatingPrompt && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-between gap-2 overflow-hidden px-3.5"
            >
              <span
                key={activePrompt.id}
                className={`xray-floating-prompt truncate text-sm transition-colors duration-200 sm:text-[15px] ${
                  isFocused ? "text-[#9A958C]/75" : "text-[#78746C]"
                }`}
              >
                {activePrompt.text}
              </span>
              <span
                className={`xray-try-badge hidden shrink-0 items-center gap-1 rounded-md border border-[#0066FF]/15 bg-[#EBF3FF]/65 px-2 py-0.5 text-[11px] font-medium text-[#0066FF]/85 transition-opacity duration-200 sm:inline-flex ${
                  isFocused ? "opacity-35" : ""
                }`}
              >
                <span>点击即可试看</span>
                <span>↵</span>
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="shrink-0 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0052CC] sm:px-5 sm:text-sm"
        >
          {isPending ? "正在打开…" : "帮我筛一筛 →"}
        </button>
      </form>

      {inputError && (
        <p role="alert" className="mt-3 text-sm text-rose-700">{inputError}</p>
      )}
    </div>
  );
}
