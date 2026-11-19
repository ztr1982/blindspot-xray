"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PrismLogo } from "@/components/PrismLogo";

interface SourceBadgeMeta {
  label: string;
  dotClass: string;
  pillClass: string;
  hint?: string;
}

interface PrismStickyHeaderProps {
  targetId: string;
  title: string;
  originalQuestionUrl: string;
  answerCount: number;
  badge: SourceBadgeMeta;
}

export function PrismStickyHeader({
  targetId,
  title,
  originalQuestionUrl,
  answerCount,
  badge,
}: PrismStickyHeaderProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const scrolledPast =
          !entry.isIntersecting && entry.boundingClientRect.bottom <= 0;
        setVisible(scrolledPast);
      },
      { threshold: 0 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 top-0 z-30 h-14 border-b border-[#E8E6DF] bg-[#FAFAF7]/90 backdrop-blur-md shadow-xs transition-all duration-200 ${
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0"
      }`}
    >
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-2.5 px-4 sm:px-6">
        <div className="vp-brand-group flex min-w-0 flex-1 items-center gap-2.5">
          <Link
            href="/"
            tabIndex={visible ? undefined : -1}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E4E2D8] bg-white px-2.5 py-1 text-xs font-medium text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            ← 返回首页
          </Link>
          <PrismLogo size="sm" />
          <p
            title={title}
            className="min-w-0 flex-1 truncate text-xs font-bold text-[#1A1917] sm:text-sm"
          >
            {title}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs">
          <a
            href={originalQuestionUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={visible ? undefined : -1}
            className="shrink-0 whitespace-nowrap font-medium text-[#0066FF] hover:underline"
          >
            <span className="hidden sm:inline">查看知乎原问题 ↗</span>
            <span className="sm:hidden">原问题 ↗</span>
          </a>

          <span
            title={badge.hint}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${badge.pillClass}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${badge.dotClass}`}
              aria-hidden="true"
            />
            <span className="hidden md:inline">
              {badge.label} · {answerCount} 条回答摘要
            </span>
            <span className="md:hidden">
              {badge.label.split(" · ")[0]} · {answerCount}条
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
