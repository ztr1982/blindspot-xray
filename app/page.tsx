"use client";

import { CSSProperties } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import { HomeHeroSearch } from "@/components/xray/HomeHeroSearch";
import {
  HOME_FLAGSHIP_CARD,
  HOME_FLAGSHIP_CARD_EN,
  HOME_PREVIEW_PILLS,
  HOME_PREVIEW_PILLS_EN,
} from "@/components/xray/xray-flagship-mock";

export default function HomePage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const flagshipCard = isEn ? HOME_FLAGSHIP_CARD_EN : HOME_FLAGSHIP_CARD;
  const previewPills = isEn ? HOME_PREVIEW_PILLS_EN : HOME_PREVIEW_PILLS;

  return (
    <AppSidebarShell defaultCollapsed={false} activeNav="home">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16">
        {/* 第 1 层：一句话秒懂主张 */}
        <section className="xray-home-step-1 text-center">
          <h1 className="mx-auto max-w-2xl text-2xl font-extrabold leading-snug tracking-tight text-[#1A1917] sm:text-4xl">
            {isEn ? (
              <>
                Which top Zhihu advice{" "}
                <span className="text-[#0066FF]">actually fits you</span>?
              </>
            ) : (
              <>
                知乎高赞建议，哪条<span className="text-[#0066FF]">真适合你</span>？
              </>
            )}
          </h1>
          <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#6E6A63] sm:text-base">
            {isEn
              ? "Don't copy viral answers blindly. Dial in your real situation to surface what fits and filter out what doesn't."
              : "别盲目抄高赞。调一下你的真实情况，直接筛出能参考的、划掉不适合你的。"}
          </p>
        </section>

        {/* 第 2 层：随机浮出真实问句的极简搜索框 */}
        <HomeHeroSearch />

        {/* 第 3 层：1 行极轻三步微图解 */}
        <div className="xray-home-step-3 mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-xs text-[#6E6A63]">
          <span className="font-medium">
            {isEn ? "① Pick a tough question" : "① 选个纠结问题"}
          </span>
          <span
            aria-hidden="true"
            style={{ "--arrow-idx": 0 } as CSSProperties}
            className="xray-step-arrow text-[#B8B4AC]"
          >
            →
          </span>
          <span className="font-medium">
            {isEn ? "② Set your real constraints" : "② 调出你的真实情况"}
          </span>
          <span
            aria-hidden="true"
            style={{ "--arrow-idx": 1 } as CSSProperties}
            className="xray-step-arrow text-[#B8B4AC]"
          >
            →
          </span>
          <span className="font-medium text-[#1A1917]">
            {isEn ? '③ See "Fits you / Skip"' : "③ 直接看“适合你 / 别照抄”"}
          </span>
        </div>

        {/* 第 4 层：1 张宽幅旗舰主体验卡 + 下方 1 行 3 枚热门纠结小胶囊 */}
        <section
          className="xray-home-step-4 mt-12 sm:mt-14"
          aria-label={isEn ? "Featured dilemma" : "精选体验问题"}
        >
          <Link
            href={flagshipCard.targetHref}
            className="xray-flagship-card group flex flex-col justify-between gap-4 rounded-2xl border border-[#0066FF]/35 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0066FF] hover:shadow-md sm:flex-row sm:items-center sm:p-6"
          >
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-[#1A1917] transition-colors group-hover:text-[#0066FF] sm:text-xl">
                {flagshipCard.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6E6A63]">
                {flagshipCard.hookLine}
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-bold text-white transition-colors group-hover:bg-[#0052CC]">
              {flagshipCard.ctaLabel}
            </span>
          </Link>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-[#8A867E]">
              {isEn ? "Try popular dilemmas:" : "试试热门纠结："}
            </span>
            {previewPills.map((pill) => (
              <Link
                key={pill.id}
                href={pill.targetHref}
                className="rounded-full border border-[#E4E2D8] bg-white/75 px-3 py-1 text-[#57534E] transition-colors hover:border-[#0066FF]/45 hover:text-[#0066FF]"
              >
                {pill.label}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="px-5 py-5 text-center text-[11px] text-[#8A867E]">
        {isEn
          ? "Organizes conditions strictly from public Zhihu summaries. No AI verdicts or decisions made for you."
          : "以上内容仅基于知乎公开回答摘要整理条件差异，不生成 AI 总结，也不替你做决定。"}
      </footer>
    </AppSidebarShell>
  );
}
