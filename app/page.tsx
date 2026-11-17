import Link from "next/link";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { DIMENSION_META } from "@/components/prism-constants";
<<<<<<< HEAD
import { CITY_CHOICE, PRISM_CASES } from "@/lib/prism-fixtures";
=======
import { getPresetList } from "@/components/prism-data";
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b

export default function HomePage() {
  const presetList = getPresetList();
  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917]">
      {/* 顶部导航栏 */}
      <header className="border-b border-[#E8E6DF] bg-[#FAFAF7]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
              className="inline-flex cursor-default items-center gap-1 rounded-full border border-[#E4E2D8] bg-white px-3 py-1 text-xs text-[#6E6A63]"
            >
              知乎收藏夹导入（即将开放）
            </span>
          </div>
        </div>
      </header>

      {/* 主体内容区 */}
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
        {/* Hero 与输入舱 */}
        <section className="text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-[#0066FF]/20 bg-[#EBF3FF] px-3 py-1 text-xs font-medium text-[#0066FF]">
            处境化决策罗盘 · 仅基于公开回答摘要抽取条件
          </p>
          <h2 className="mx-auto mt-4 max-w-2xl text-2xl font-bold leading-snug tracking-tight text-[#1A1917] sm:text-4xl">
            每条建议都有前提，
            <span className="text-[#0066FF]">先看清它适不适合你</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6E6A63] sm:text-base">
            不做对错裁判，不替你做决定。点选你的现实处境，适合的建议自动浮上来。
          </p>

          <div className="mt-8 text-left">
            <HomeSearchBar />
          </div>
        </section>

        {/* 3 张预置纠结问题卡片 */}
        <section className="mt-14" aria-labelledby="presets-heading">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h3
                id="presets-heading"
                className="text-base font-semibold text-[#1A1917] sm:text-lg"
              >
                选一个纠结问题，立即体验 30 秒处境分流
              </h3>
              <p className="mt-0.5 text-xs text-[#6E6A63]">
<<<<<<< HEAD
                点开城市选择题查看已保存的知乎摘要，或用其他模拟案例体验分流。
              </p>
            </div>
            <span className="text-xs text-[#8A867E]">
              共 {PRISM_CASES.length} 个预置议题
=======
                点开任意议题，立即按你的处境分流
              </p>
            </div>
            <span className="text-xs text-[#8A867E]">
              共 {presetList.length} 个预置议题
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
<<<<<<< HEAD
            {PRISM_CASES.map((item) => (
=======
            {presetList.map((item) => (
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
              <Link
                key={item.questionId}
                href={`/prism/${item.questionId}`}
                className="group flex flex-col justify-between rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0066FF]/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
              >
                <div>
                  {/* 顶部元信息条 */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-md bg-[#F4F3EE] px-2 py-0.5 font-medium text-[#57534E]">
                      {item.cards.length} 条回答摘要
                    </span>
                    <span className="text-[#6E6A63]">
                      {item === CITY_CHOICE ? "知乎真题 · 离线样本" : "模拟案例"}
                    </span>
                  </div>

                  {/* 问题标题 */}
                  <h4 className="mt-3.5 text-lg font-bold leading-snug text-[#1A1917] transition-colors group-hover:text-[#0066FF]">
                    {item.title}
                  </h4>

                  {/* 核心分歧维度 */}
                  <div className="mt-4">
                    <p className="text-xs font-medium text-[#6E6A63]">核心分歧维度：</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.topDivergence.map((dimId) => {
                        const meta = DIMENSION_META[dimId];
                        return (
                          <span
                            key={dimId}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta.hex }}
                              aria-hidden="true"
                            />
                            {meta.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 盲区预告与跳转提示 */}
                <div className="mt-5 border-t border-[#F0EEE8] pt-3.5">
                  <div className="flex items-start gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-xs text-amber-900">
                    <span aria-hidden="true">⚠</span>
                    <span>
                      集体盲区：
                      {item.blindSpots
                        .map((dimId) => DIMENSION_META[dimId].name)
                        .join("、")}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-medium text-[#0066FF]">
                    <span>进入观点地图（{item.cards.length} 组精选摘要）</span>
                    <span
                      className="transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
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
