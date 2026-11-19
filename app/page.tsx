import { HomeSearchBar } from "@/components/HomeSearchBar";
import { PresetCards } from "@/components/PresetCards";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PRISM_CASES } from "@/lib/prism-fixtures";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 第 1 拍（0ms）：顶部导航栏 */}
      <header className="vp-home-header sticky top-0 z-30 border-b border-[#E8E6DF] bg-[#FAFAF7]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            {/* 极简三棱镜标识 */}
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E2D8] bg-white shadow-xs"
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <polygon
                  points="12,3 21,19 3,19"
                  stroke="#0066FF"
                  strokeWidth="1.8"
                  fill="#EBF3FF"
                />
                <line x1="2" y1="11" x2="8.5" y2="11" stroke="#1A1917" strokeWidth="1.5" />
                <line x1="15.5" y1="10" x2="22" y2="7" stroke="#E5484D" strokeWidth="1.4" />
                <line x1="16.5" y1="12.5" x2="22" y2="12.5" stroke="#2F9E44" strokeWidth="1.4" />
                <line x1="17.5" y1="15" x2="22" y2="18" stroke="#7C3AED" strokeWidth="1.4" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#1A1917]">
                  观点棱镜
                </h1>
                <span className="text-xs font-medium tracking-wide text-[#6E6A63]">
                  Viewpoint Prism
                </span>
              </div>
              <p className="text-xs text-[#6E6A63]">
                一束争议问题进去，按你的现实处境折射成属于你的那一条
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              免登录可用 · 预置案例秒开
            </span>
            <span
              title="知乎 OAuth 收藏夹导入将在后续阶段作为增强项开放，当前免登录即可完整体验"
              className="hidden cursor-default items-center gap-1 rounded-full border border-[#E4E2D8] bg-white px-3 py-1 text-xs text-[#6E6A63] sm:inline-flex"
            >
              知乎收藏夹导入（即将开放）
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* 主体内容区 */}
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {/* 第 2 拍（70ms）：Hero 标题与价值主张 */}
        <section className=" text-center">
          <div className="vp-home-hero">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-3.5 py-1 text-xs font-semibold text-[#0066FF]">
              处境化决策罗盘 · 仅基于公开回答摘要抽取条件
            </p>
            <h2 className="mx-auto mt-4 max-w-2xl text-2xl font-bold leading-snug tracking-tight text-[#1A1917] sm:text-4xl">
              每条建议都有前提，
              <span className="text-[#0066FF]">先看清它适不适合你</span>
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6E6A63] sm:text-base">
              不做对错裁判，不替你做决定。点选你的现实处境，适合的建议自动浮上来。
            </p>
          </div>

          {/* 第 3 拍（150ms）：核心模块 ① 搜索输入主舱（带三棱镜柔光底晕与光谱顶边） */}
          <div className="vp-home-search-wrap relative mx-auto mt-8 max-w-3xl text-left">
            <div
              aria-hidden="true"
              className="vp-ambient-glow pointer-events-none absolute -inset-3 -z-10 rounded-3xl opacity-80 blur-xl"
            />
            <div className="vp-search-cabin relative overflow-hidden rounded-3xl border border-[#0066FF]/25 bg-white/95 p-5 shadow-md backdrop-blur-xs sm:p-6">
              <div
                aria-hidden="true"
                className="vp-spectrum-bar absolute inset-x-0 top-0 h-1.5"
              />
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF3FF] px-2.5 py-0.5 text-xs font-bold text-[#0066FF]">
                  <span>⚡ 核心入口 1</span>
                  <span>· 实时折射任意知乎问题</span>
                </span>
                <span className="text-[11px] font-medium text-[#6E6A63]">
                  支持粘贴知乎链接或输入预置关键词
                </span>
              </div>
              <HomeSearchBar
                presets={PRISM_CASES.map(({ questionId, title }) => ({
                  questionId,
                  title,
                }))}
              />
            </div>
          </div>
        </section>

        {/* 第 4 拍（210ms 题头 + 240ms 起 3 张预置真题卡依次错峰弹入）：核心模块 ② */}
        <section className="mt-14" aria-labelledby="presets-heading">
          <div className="vp-home-presets-head mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  核心入口 2 · 秒开体验
                </span>
                <h3
                  id="presets-heading"
                  className="text-base font-bold text-[#1A1917] sm:text-lg"
                >
                  选一个纠结问题，立即体验 30 秒处境分流
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#6E6A63]">
                点开任意预置知乎真题，用已固化的公开回答摘要立即体验「选处境 → 0 延迟分流」。
              </p>
            </div>
            <span className="text-xs font-medium text-[#8A867E]">
              共 {PRISM_CASES.length} 个精选知乎真题
            </span>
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
