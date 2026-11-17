import Link from "next/link";
import { PrismExplorer } from "@/components/PrismExplorer";
import { DIMENSION_META } from "@/components/prism-constants";
import { getPresetList, getPrismById } from "@/components/prism-data";

interface PrismPageProps {
  params: {
    id: string;
  };
}

export default function PrismMapPage({ params }: PrismPageProps) {
  const prism = getPrismById(params.id);
  const presetList = getPresetList();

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
            当前开放以下 3 个预置问题入口，点击即可进入观点地图：
          </p>
          <div className="mt-5 flex flex-col gap-2">
            {presetList.map((item) => (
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

  const divergenceNames = prism.topDivergence
    .map((dimId) => DIMENSION_META[dimId]?.name)
    .filter(Boolean)
    .join("、");

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917]">
      {/* 顶部导航栏 */}
      <header className="border-b border-[#E8E6DF] bg-[#FAFAF7]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              ← 返回首页
            </Link>
            <span className="hidden text-xs font-medium text-[#6E6A63] sm:inline">
              观点棱镜 Viewpoint Prism
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              静态保底 · {prism.answerCount} 条回答摘要
            </span>
            <span className="text-[#8A867E]">更新于 {prism.updatedAt}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        {/* 顶部：问题标题与一句话分歧点 */}
        <section
          aria-label="问题核心分歧概览"
          className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#1A1917] sm:text-2xl">
                {prism.title}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
                <strong className="font-semibold text-[#1A1917]">核心分歧：</strong>
                答案各说各话，主要因为各人的「{divergenceNames}」条件不同，先对号入座再参考。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {prism.topDivergence.map((dimId) => {
                const meta = DIMENSION_META[dimId];
                return (
                  <span
                    key={dimId}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.pillClass}`}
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
        </section>

        {/* 三步渐进式寻答流：Step 1（选处境） → Step 2（观点分流） → Step 3（8 维雷达与盲区复盘） */}
        <PrismExplorer prism={prism} />
      </main>
    </div>
  );
}
