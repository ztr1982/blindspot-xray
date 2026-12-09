"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n";
import {
  HOME_FLOATING_PROMPTS,
  HOME_FLOATING_PROMPTS_EN,
  matchPresetSandboxRoute,
} from "./xray-flagship-mock";

export interface HomeHeroSearchProps {
  onFocusChange?: (focused: boolean) => void;
  onLaunchStart?: (title: string, href: string) => void;
}

export function HomeHeroSearch({
  onFocusChange,
  onLaunchStart,
}: HomeHeroSearchProps = {}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isEn = locale === "en";
  const prompts = isEn ? HOME_FLOATING_PROMPTS_EN : HOME_FLOATING_PROMPTS;

  const formRef = useRef<HTMLFormElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const onFocusChangeRef = useRef(onFocusChange);
  onFocusChangeRef.current = onFocusChange;

  const [query, setQuery] = useState("");
  const [promptIndex, setPromptIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [inputError, setInputError] = useState("");
  const [isPending, startTransition] = useTransition();

  const activePrompt = prompts[promptIndex % prompts.length] ?? prompts[0];
  const showFloatingPrompt = query.length === 0;
  useEffect(() => {
    const draft = new URLSearchParams(window.location.search).get("q");
    if (draft) setQuery(draft.slice(0, 200));
  }, []);

  useEffect(() => {
    if (!showFloatingPrompt) return;
    const id = window.setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % prompts.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [showFloatingPrompt, prompts.length]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      onFocusChangeRef.current?.(false);
    };
  }, []);

  function handleMouseMove(e: React.MouseEvent<HTMLFormElement>) {
    const el = formRef.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const target = formRef.current;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const normX = ((x / rect.width) * 2 - 1).toFixed(3);
      const normY = ((y / rect.height) * 2 - 1).toFixed(3);
      target.style.setProperty("--mouse-x-px", `${x.toFixed(1)}px`);
      target.style.setProperty("--mouse-norm-x", normX);
      target.style.setProperty("--mouse-norm-y", normY);
      target.style.setProperty("--mouse-active", "1");
    });
  }

  function handleMouseLeave() {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const target = formRef.current;
    if (!target) return;
    target.style.setProperty("--mouse-active", "0");
    target.style.setProperty("--mouse-norm-x", "0");
    target.style.setProperty("--mouse-norm-y", "0");
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const typed = new FormData(e.currentTarget).get("q");
    const rawTyped = typeof typed === "string" ? typed.trim() : "";

    if (!rawTyped) {
      setInputError("");
      onLaunchStart?.(activePrompt.text, activePrompt.targetHref);
      startTransition(() => router.push(activePrompt.targetHref));
      return;
    }

    if (rawTyped.length < 2 || rawTyped.length > 200) {
      setInputError(
        isEn
          ? "Please enter a question between 2 and 200 characters."
          : "请输入 2–200 个字的问题描述。",
      );
      return;
    }
    setInputError("");
    const presetRoute = matchPresetSandboxRoute(rawTyped);
    const targetHref =
      presetRoute ?? "/xray/search?q=" + encodeURIComponent(rawTyped);
    onLaunchStart?.(rawTyped, targetHref);
    startTransition(() => router.push(targetHref));
  }

  return (
    <div
      style={{ "--d": "1380ms" } as React.CSSProperties}
      className="xray-search-stage xh-reveal pointer-events-auto relative mt-7 w-full max-w-xl text-left sm:mt-8"
    >
      <form
        ref={formRef}
        data-home-tour="search"
        action="/xray/search"
        method="get"
        onSubmit={handleSubmit}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="xray-search-bar pointer-events-auto relative flex items-center gap-2 rounded-2xl border border-[#DFDDD3] bg-white p-1.5 shadow-sm transition-all focus-within:border-[#0066FF] focus-within:ring-4 focus-within:ring-[#0066FF]/10"
      >
        {/* Top cursor beam track driven by --mouse-x-px and --mouse-active */}
        <div
          aria-hidden="true"
          className="xray-cursor-beam pointer-events-none absolute inset-x-0 top-0 h-[2.5px] overflow-hidden rounded-t-2xl"
        />

        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            type="text"
            name="q"
            maxLength={200}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (inputError) setInputError("");
            }}
            onFocus={() => {
              setIsFocused(true);
              onFocusChange?.(true);
            }}
            onBlur={() => {
              setIsFocused(false);
              onFocusChange?.(false);
            }}
            aria-label={
              isEn
                ? "Enter a dilemma or paste a Zhihu question URL"
                : "输入你纠结的知乎问题或粘贴知乎链接"
            }
            className="pointer-events-auto relative z-10 w-full bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] focus:outline-none sm:text-[15px]"
          />

          {/* Rotating sample prompt when input is empty */}
          {showFloatingPrompt && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3.5"
            >
              <span
                key={`${locale}-${activePrompt.id}`}
                className={`xray-floating-prompt truncate text-sm transition-colors duration-200 sm:text-[15px] ${
                  isFocused ? "text-[#9A958C]/75" : "text-[#78746C]"
                }`}
              >
                {activePrompt.text}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="pointer-events-auto shrink-0 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0052CC] sm:px-5 sm:text-sm"
        >
          {isPending
            ? isEn
              ? "Opening…"
              : "正在打开…"
            : isEn
              ? "Filter for me →"
              : "帮我筛一筛 →"}
        </button>
      </form>

      {inputError && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {inputError}
        </p>
      )}
    </div>
  );
}
