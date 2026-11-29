"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n";

const STORAGE_KEY = "vp-theme";

type ThemeToggleVariant = "pill" | "compact" | "segmented";

interface ThemeToggleProps {
  /**
   * pill：原有单粒胶囊按钮（默认，顶栏 / 收藏夹页沿用，零回归）
   * compact：32×32 图标轨（桌面端侧栏收起时）
   * segmented：与中英文切换同款的「暖白 | 暗夜」二分段控件
   */
  variant?: ThemeToggleVariant;
  className?: string;
}

function SunIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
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
  );
}

function MoonIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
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
  );
}

export function ThemeToggle({
  variant = "pill",
  className = "",
}: ThemeToggleProps) {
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

  function applyTheme(nextDark: boolean) {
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

  function toggleTheme() {
    applyTheme(!isDark);
  }

  const actionLabel = isEn
    ? isDark
      ? "Switch to light mode"
      : "Switch to dark mode"
    : isDark
      ? "切换为暖白日间模式"
      : "切换为光学暗室黑夜模式";

  // 分段控件：与中英文切换同款造型（左侧图标 + 右侧二等分胶囊）
  if (variant === "segmented") {
    const segmentBase =
      "flex-1 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-bold transition-colors";

    return (
      <div
        role="group"
        aria-label={isEn ? "Color theme" : "界面配色模式"}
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
            <circle cx="12" cy="12" r="9" />
            <path
              d="M12 3.2a8.8 8.8 0 0 1 0 17.6z"
              fill="currentColor"
              fillOpacity="0.45"
              stroke="none"
            />
          </svg>
        </span>
        <div className="flex flex-1 items-center gap-0.5">
          <button
            type="button"
            aria-pressed={!isDark}
            onClick={() => applyTheme(false)}
            className={`${segmentBase} ${
              !isDark
                ? "bg-[#0066FF] text-white"
                : "text-[#6E6A63] hover:text-[#1A1917]"
            }`}
          >
            {isEn ? "Light" : "暖白"}
          </button>
          <button
            type="button"
            aria-pressed={isDark}
            onClick={() => applyTheme(true)}
            className={`${segmentBase} ${
              isDark
                ? "bg-[#0066FF] text-white"
                : "text-[#6E6A63] hover:text-[#1A1917]"
            }`}
          >
            {isEn ? "Dark" : "暗夜"}
          </button>
        </div>
      </div>
    );
  }

  // 图标轨：侧栏收起时只留 32×32 圆形按钮，显示「切过去会是什么」的图标
  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={isDark}
        aria-label={actionLabel}
        title={actionLabel}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E4E2D8] bg-white shadow-2xs transition-colors hover:border-[#0066FF] ${className}`}
      >
        {isDark ? <SunIcon size={15} /> : <MoonIcon size={15} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={actionLabel}
      title={
        isEn
          ? isDark
            ? "Switch to light mode"
            : "Switch to dark mode"
          : isDark
            ? "切换回暖白杂志模式"
            : "切换为光学暗室黑夜模式"
      }
      className={`vp-theme-btn inline-flex items-center gap-1.5 rounded-full border border-[#E4E2D8] bg-white px-3 py-1 text-xs font-semibold text-[#1A1917] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0066FF] hover:text-[#0066FF] ${className}`}
    >
      {isDark ? (
        <>
          <SunIcon />
          <span>{isEn ? "Light" : "暖白模式"}</span>
        </>
      ) : (
        <>
          <MoonIcon />
          <span>{isEn ? "Dark" : "暗夜模式"}</span>
        </>
      )}
    </button>
  );
}
