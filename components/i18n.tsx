"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Locale } from "@/components/xray/xray-types";

const STORAGE_KEY = "xray-locale";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "zh",
  setLocale: () => {},
  toggleLocale: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("zh");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initial: Locale =
      saved === "en" || document.documentElement.getAttribute("data-locale") === "en"
        ? "en"
        : "zh";
    setLocaleState(initial);
    document.documentElement.lang = initial === "en" ? "en" : "zh-CN";
    document.documentElement.setAttribute("data-locale", initial);

    function handleSync() {
      const current = window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "zh";
      setLocaleState(current);
      document.documentElement.lang = current === "en" ? "en" : "zh-CN";
      document.documentElement.setAttribute("data-locale", current);
    }

    window.addEventListener("xray-locale-change", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("xray-locale-change", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  function setLocale(next: Locale) {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next === "en" ? "en" : "zh-CN";
    document.documentElement.setAttribute("data-locale", next);
    window.dispatchEvent(new Event("xray-locale-change"));
  }

  function toggleLocale() {
    setLocale(locale === "zh" ? "en" : "zh");
  }

  return (
    <LanguageContext.Provider value={{ locale, setLocale, toggleLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLocale(): LanguageContextValue {
  return useContext(LanguageContext);
}

interface LanguageToggleProps {
  compact?: boolean;
  className?: string;
}

export function LanguageToggle({ compact = false, className = "" }: LanguageToggleProps) {
  const { locale, setLocale, toggleLocale } = useLocale();
  const isEn = locale === "en";

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleLocale}
        aria-label={isEn ? "Switch language to Chinese" : "切换界面为英文 (English)"}
        title={isEn ? "Switch to 中文" : "Switch to English"}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E4E2D8] bg-white text-[11px] font-extrabold text-[#1A1917] shadow-2xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF] ${className}`}
      >
        {isEn ? "中" : "EN"}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={isEn ? "Interface language" : "界面语言"}
      className={`inline-flex w-full items-center justify-between gap-1 rounded-full border border-[#E4E2D8] bg-white p-0.5 text-xs font-semibold shadow-2xs ${className}`}
    >
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center pl-2 text-[#6E6A63]"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </span>
      <div className="flex flex-1 items-center gap-0.5">
        <button
          type="button"
          aria-pressed={!isEn}
          onClick={() => setLocale("zh")}
          className={`flex-1 rounded-full px-2 py-1 text-[11px] font-bold transition-colors ${
            !isEn
              ? "bg-[#0066FF] text-white"
              : "text-[#6E6A63] hover:text-[#1A1917]"
          }`}
        >
          中文
        </button>
        <button
          type="button"
          aria-pressed={isEn}
          onClick={() => setLocale("en")}
          className={`flex-1 rounded-full px-2 py-1 text-[11px] font-bold transition-colors ${
            isEn
              ? "bg-[#0066FF] text-white"
              : "text-[#6E6A63] hover:text-[#1A1917]"
          }`}
        >
          EN
        </button>
      </div>
    </div>
  );
}
