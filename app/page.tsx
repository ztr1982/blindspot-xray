"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HOME_CASE_CARDS } from "@/components/xray/xray-flagship-mock";
import { XRayLogo } from "@/components/xray/XRayLogo";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmittedQuery(query.trim() || "你纠结的问题");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 顶部干净单行导航 */}
      <header className="sticky top-0 z-30 border-b border-[#E8E6DF] bg-[#FAFAF7]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <XRayLogo size="md" />
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold leading-none tracking-tight text-[#1A1917] sm:text-[19px]">
                破盲 X-Ray
              </h1>
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-[#0066FF]/60"
              />
              <span className="text-xs font-semibold tracking-wide text-[#57534E]">
                经验排雷沙盘
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/favorites"
              className="inline-flex items-center rounded-full border border-[#0066FF]/25 bg-white px-3 py-1 text-xs font-medium text-[#0066FF] transition-colors hover:border-[#0066FF] hover:bg-[#EBF3FF]/60"
            >
              登录知乎 · 我的收藏夹
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* 主体：暖白杂志实验室大留白 */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20">
        {/* Hero 聚焦主张 */}
        <section className="text-center">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0066FF]/85">
            X-RAY EXPERIENCE DEMINING SANDBOX
          </p>
          <h2 className="mx-auto mt-3 max-w-2xl text-2xl font-extrabold leading-snug tracking-tight text-[#1A1917] sm:text-4xl">
            先给高赞经验<span className="text-[#0066FF]">照一次 X 光</span>，再决定跟不跟
          </h2>
          <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#6E6A63] sm:text-base">
            不做是非裁判，不写一句 AI 总结。剥开高赞背后的现实前提与站外实证，在二维沙盘里 0ms 实时排雷。
          </p>

          {/* 单层极简搜索输入栏 */}
          <div className="relative mx-auto mt-8 max-w-2xl text-left sm:mt-10">
            <form
              onSubmit={handleSubmit}
              className="xray-search-bar flex items-center gap-2 rounded-2xl border border-[#DFDDD3] bg-white p-1.5 shadow-sm transition-all focus-within:border-[#0066FF] focus-within:ring-4 focus-within:ring-[#0066FF]/10"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入你纠结的问题（如“毕业后考研还是工作”），或粘贴知乎链接"
                aria-label="输入知乎问题或粘贴知乎链接"
                className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#1A1917] placeholder:text-[#9A958C] focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0052CC] sm:px-5 sm:text-sm"
              >
                照 X 光排雷 →
              </button>
            </form>

            {/* 框架阶段轻量友好提示 */}
            {submittedQuery !== null && (
              <div
                role="status"
                className="mt-3 flex flex-col items-start justify-between gap-2.5 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/75 px-4 py-3 text-xs text-[#1A1917] sm:flex-row sm:items-center"
              >
                <p className="leading-relaxed">
                  已收到「<strong>{submittedQuery}</strong>」——实时双搜引擎即将接入，先一键进入旗舰示范题完整体验三幕排雷沙盘。
                </p>
                <Link
                  href="/xray/kaoyan_2026"
                  className="shrink-0 rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
                >
                  进入旗舰示范题 →
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* 下方 4 张预置真题卡网格 */}
        <section className="mt-14 sm:mt-16" aria-labelledby="xray-cases-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3
              id="xray-cases-heading"
              className="text-xs font-semibold tracking-wide text-[#6E6A63]"
            >
              4 类高频争议真题排雷沙盘（升学 / 职场城市 / AI 选型 / 健康科普）
            </h3>
            <span className="font-mono text-[11px] text-[#8A867E]">
              AI 禁言协议 · 零 AI 总结裁决
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {HOME_CASE_CARDS.map((card) => (
              <Link
                key={card.id}
                href={card.targetHref}
                className={`group relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 ${
                  card.ready
                    ? "border-[#0066FF]/45 bg-white shadow-sm hover:-translate-y-0.5 hover:border-[#0066FF] hover:shadow-md"
                    : "border-[#E6E4DC] bg-white/75 hover:border-[#0066FF]/40 hover:bg-white"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-[#F2F0EA] px-2 py-0.5 text-[11px] font-bold text-[#57534E]">
                      {card.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        card.ready
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-[#F2F0EA] text-[#7A756D]"
                      }`}
                    >
                      {card.ready && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      )}
                      {card.sampleNote}
                    </span>
                  </div>

                  <h4 className="mt-3 text-base font-bold leading-snug text-[#1A1917] transition-colors group-hover:text-[#0066FF] sm:text-[17px]">
                    {card.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E6A63]">
                    {card.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {card.sliderPreview.map((dim) => (
                      <span
                        key={dim}
                        className="rounded-md border border-[#EAE7DF] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#57534E]"
                      >
                        {dim}
                      </span>
                    ))}
                  </div>
                  <span
                    className={`text-xs font-bold transition-transform group-hover:translate-x-0.5 ${
                      card.ready ? "text-[#0066FF]" : "text-[#8A867E] group-hover:text-[#0066FF]"
                    }`}
                  >
                    {card.ready ? "进入三幕排雷 →" : "体验旗舰沙盘 →"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* 底部合规声明 */}
      <footer className="border-t border-[#E8E6DF] bg-[#FAFAF7] py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#8A867E] sm:flex-row sm:px-6">
          <span>破盲 X-Ray · 经验排雷沙盘 · 知乎黑客松 S3 赛道一作品</span>
          <span>遵循 AI 禁言协议 · 仅展示 [知乎摘要] 与原回答溯源链接 · 不做是非裁决</span>
        </div>
      </footer>
    </div>
  );
}
