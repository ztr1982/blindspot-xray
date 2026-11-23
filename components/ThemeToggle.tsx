"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n";

const STORAGE_KEY = "vp-theme";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const { locale } = useLocale();
  const isEn = locale === "en";

  useEffect(() => {
    const root = document.documentElement;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initialDark =
      saved === "dark" || root.getAttribute("data-theme") === "dark";
    if (initialDark) {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }
    setIsDark(initialDark);

    function handleSync() {
      setIsDark(document.documentElement.getAttribute("data-theme") === "dark");
    }
    window.addEventListener("vp-theme-change", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("vp-theme-change", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    const root = document.documentElement;
    if (nextDark) {
      root.setAttribute("data-theme", "dark");
      window.localStorage.setItem(STORAGE_KEY, "dark");
    } else {
      root.removeAttribute("data-theme");
      window.localStorage.setItem(STORAGE_KEY, "light");
    }
    setIsDark(nextDark);
    window.dispatchEvent(new Event("vp-theme-change"));
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={
        isEn
          ? isDark
            ? "Switch to light mode"
            : "Switch to dark mode"
          : isDark
            ? "切换为暖白日间模式"
            : "切换为光学暗室黑夜模式"
      }
      title={
        isEn
          ? isDark
            ? "Switch to light mode"
            : "Switch to dark mode"
          : isDark
            ? "切换回暖白杂志模式"
            : "切换为光学暗室黑夜模式"
      }
      className="vp-theme-btn inline-flex items-center gap-1.5 rounded-full border border-[#E4E2D8] bg-white px-3 py-1 text-xs font-semibold text-[#1A1917] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0066FF] hover:text-[#0066FF]"
    >
      {isDark ? (
        <>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.5" fill="#F59E0B" fillOpacity="0.25" />
            <line x1="12" y1="2" x2="12" y2="4.5" />
            <line x1="12" y1="19.5" x2="12" y2="22" />
            <line x1="4.93" y1="4.93" x2="6.7" y2="6.7" />
            <line x1="17.3" y1="17.3" x2="19.07" y2="19.07" />
            <line x1="2" y1="12" x2="4.5" y2="12" />
            <line x1="19.5" y1="12" x2="22" y2="12" />
            <line x1="4.93" y1="19.07" x2="6.7" y2="17.3" />
            <line x1="17.3" y1="6.7" x2="19.07" y2="4.93" />
          </svg>
          <span>{isEn ? "Light" : "暖白模式"}</span>
        </>
      ) : (
        <>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0066FF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
              fill="#0066FF"
              fillOpacity="0.16"
            />
          </svg>
          <span>{isEn ? "Dark" : "暗夜模式"}</span>
        </>
      )}
    </button>
  );
}
