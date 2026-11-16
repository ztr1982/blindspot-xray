import Link from "next/link";
import {
  DIMENSION_META,
  PRESET_LIST,
  getMockPrismById,
} from "@/components/prism-constants";

interface PrismPageProps {
  params: {
    id: string;
  };
}

export default function PrismMapPlaceholderPage({ params }: PrismPageProps) {
  const prism = getMockPrismById(params.id);

  if (!prism) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] px-4 py-12 text-[#1A1917]">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E6E4DC] bg-white p-8 shadow-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#0066FF] hover:underline"
          >
            ← 返回首页
          </Link>
          <h1 className="mt-4 text-xl font-bold">暂未找到该预置问题（{params.id}）</h1>
          <p className="mt-2 text-sm text-[#6E6A63]">
            阶段一当前开放以下 3 个预置问题入口，点击即可进入：
          </p>
          <div className="mt-5 flex flex-col gap-2">
            {PRESET_LIST.map((item) => (
              <Link
                key={item.questionId}
                href={`/prism/${item.questionId}`}
                className="flex items-center justify-between rounded-xl border border-[#E6E4DC] bg-[#FAFAF7] px-4 py-3 text-sm font-medium hover:border-[#0066FF]"
              >
                <span>{item.title}</span>
                <span className="text-[#0066FF]">进入 →</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917]">
      <header className="border-b border-[#E8E6DF] bg-[#FAFAF7]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E2D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            ← 返回首页
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            静态保底 · {prism.answerCount} 条回答摘要
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#E6E4DC] bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-medium text-[#0066FF]">
            路由承接就绪 · questionId: {prism.questionId}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#1A1917]">{prism.title}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#6E6A63]">核心分歧：</span>
            {prism.topDivergence.map((dimId) => {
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

          <div className="mt-6 rounded-xl border border-dashed border-[#D5D2C8] bg-[#FAFAF7] p-6 text-center">
            <p className="text-sm font-semibold text-[#1A1917]">
              观点地图三栏主屏将在关卡 3 填入
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#6E6A63]">
              已成功加载 {prism.cards.length} 张观点摘要卡片与 8 维二选一处境配置；下一关将在此处呈现左栏处境选择器、中栏观点卡与右栏 8 维雷达图。
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
