import Link from "next/link";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { PresetCards } from "@/components/PresetCards";
import { PrismLogo } from "@/components/PrismLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PRISM_CASES } from "@/lib/prism-fixtures";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 第 1 拍（0ms）：极简通透单行顶部导航栏 */}
      <header className="vp-home-header sticky top-0 z-30 border-b border-[#E8E6DF] bg-[#FAFAF7]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="vp-brand-group flex items-center gap-3">
            <PrismLogo size="md" />
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold leading-none tracking-tight text-[#1A1917] sm:text-[19px]">
                观点棱镜
              </h1>
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-[#0066FF]/60"
              />
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0066FF]/85">
                VIEWPOINT PRISM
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

      {/* 主体内容区：大留白呼吸感排版 */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20">
        {/* 第 2 拍（70ms）：Hero 聚焦主张 */}
        <section className="text-center">
          <div className="vp-home-hero">
            <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight text-[#1A1917] sm:text-4xl">
              每条建议都有前提，
              <span className="text-[#0066FF]">先看清它适不适合你</span>
            </h2>
            <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#6E6A63] sm:text-base">
              不做对错裁判，不替你做决定。输入纠结问题，按你的现实处境折射观点。
            </p>
          </div>

          {/* 第 3 拍（150ms）：单层大搜索主框（带克制环境微光） */}
          <div className="vp-home-search-wrap relative mx-auto mt-8 max-w-2xl text-left sm:mt-10">
            <div
              aria-hidden="true"
              className="vp-ambient-glow pointer-events-none absolute -inset-3 -z-10 rounded-3xl opacity-55 blur-2xl"
            />
            <HomeSearchBar
              presets={PRISM_CASES.map(({ questionId, title }) => ({
                questionId,
                title,
              }))}
            />
          </div>
        </section>

        {/* 第 4 拍（210ms 题头 + 240ms 起 3 张折叠真题卡依次入场） */}
        <section className="mt-14 sm:mt-16" aria-labelledby="presets-heading">
          <div className="vp-home-presets-head mb-4 text-center sm:text-left">
            <h3
              id="presets-heading"
              className="text-xs font-medium tracking-wide text-[#8A867E]"
            >
              或直接体验 3 道真实知乎高赞分歧题
            </h3>
          </div>

          <PresetCards cases={PRISM_CASES} />
        </section>
      </main>

      {/* 底部合规声明 */}
      <footer className="border-t border-[#E8E6DF] bg-[#FAFAF7] py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#8A867E] sm:flex-row sm:px-6">
          <span>观点棱镜 Viewpoint Prism · 知乎黑客松 S3 赛道一作品</span>
          <span>固定 8 维情境本体 · 仅展示摘要片段与原回答溯源链接 · 不做是非裁决</span>
        </div>
      </footer>
    </div>
  );
}
