import { readSession } from "@/lib/zhihu-oauth";
import { readFavoriteAnalysis } from "@/lib/zhihu-favorites";
import Link from "next/link";
import { PrismDegradedCard } from "@/components/PrismDegradedCard";
import { PrismExplorer } from "@/components/PrismExplorer";
import { PrismLogo } from "@/components/PrismLogo";
import { PrismStickyHeader } from "@/components/PrismStickyHeader";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getDimensionMeta, PrismResult } from "@/components/prism-constants";
import { findPrismFixture, PRISM_CASES } from "@/lib/prism-fixtures";
import { readPrismAnalysis } from "@/lib/prism-live";

export const dynamic = "force-dynamic";

interface PrismPageProps {
  params: Promise<{
    id: string;
  }>;
}

function getSourceBadgeMeta(sourceMode: PrismResult["sourceMode"]) {
  if (sourceMode === "live") {
    return {
      label: "实时分析",
      dotClass: "bg-emerald-500",
      pillClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
      hint: undefined as string | undefined,
    };
  }
  if (sourceMode === "degraded_cache") {
    return {
      label: "降级缓存 · 上次分析结果",
      dotClass: "bg-amber-500",
      pillClass: "border-amber-300 bg-amber-50 text-amber-900",
      hint: "当前复用缓存结果，未消耗新额度",
    };
  }
  return {
    label: "离线真题样本",
    dotClass: "bg-[#0066FF]",
    pillClass: "border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]",
    hint: undefined as string | undefined,
  };
}

export default async function PrismMapPage({ params }: PrismPageProps) {
  const { id } = await params;
  const session = id.startsWith("article_") ? await readSession() : null;
  const prism = id.startsWith("article_")
    ? (session ? await readFavoriteAnalysis(session, id) : null)
    : await readPrismAnalysis(id);

  if (!prism) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] px-4 py-12 text-[#1A1917]">
        <div className="mx-auto max-w-2xl">
          <PrismDegradedCard
            variant="offline"
            presets={PRISM_CASES.map(({ questionId, title }) => ({
              questionId,
              title,
            }))}
            titleOverride="暂未找到这道题的分析"
            descriptionOverride="该题目尚未分析或缓存已过期，已为你切换到离线保护视图。你可以返回首页重新提交知乎链接，或直接点选下方 3 道完整知乎真题立即体验："
            showBackHome
          />
        </div>
      </div>
    );
  }

  const isInquiry = prism.questionType === "inquiry";
  const divergenceNames = prism.topDivergence
    .map((dimId) => getDimensionMeta(dimId, prism.dimensionNames)?.name)
    .filter(Boolean)
    .join("、");
  const badge = getSourceBadgeMeta(prism.sourceMode);
  const zhihuQuestionId =
    findPrismFixture(prism.questionId)?.zhihuQuestionId ?? prism.questionId;
  const originalQuestion = prism.sourceUrl ?? ("https://www.zhihu.com/question/" + zhihuQuestionId);

  const heroCard = (
    <section
      id="prism-hero-card"
      aria-label="问题核心分歧概览"
      className="vp-enter-hero rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1A1917] sm:text-2xl">
            {prism.title}
          </h1>
          {prism.sourceKind === "article" && <p className="mt-3 text-sm leading-7 text-[#6E6A63]">本次仅分析这篇收藏文章的公开摘要。单篇文章的标签表示适用条件，多方观点分歧需要结合更多回答判断。</p>}
          <a
            className="mt-1 inline-block text-xs font-medium text-[#0066FF] underline"
            href={originalQuestion}
            target="_blank"
            rel="noopener noreferrer"
          >
            {prism.sourceKind === "article" ? "查看知乎原文章 ↗" : "查看知乎原问题 ↗"}
          </a>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            {divergenceNames ? (
              isInquiry ? (
                <>
                  这批摘要围绕「{divergenceNames}」呈现了不同关注角度。选出你最想了解的方向，快速聚焦对应回答。
                </>
              ) : (
                <>
                  这批摘要在「{divergenceNames}」上给出了不同前提。选一个符合你处境的条件，看看哪些观点会排到前面。
                </>
              )
            ) : (
              <>
                {isInquiry
                  ? "这批摘要的视角还比较发散。你可以查看原回答，或展开下方关注点继续筛选。"
                  : "这批摘要的前提还不足以形成明确分歧。你可以查看原回答，或展开处境选项继续比较。"}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {prism.topDivergence.map((dimId) => {
            const meta = getDimensionMeta(dimId, prism.dimensionNames);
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
  );

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917]">
      {/* 向下滚动离开顶部大标题后出现的紧凑吸顶栏（~56px） */}
      <PrismStickyHeader
        targetId="prism-hero-card"
        title={prism.title}
        originalQuestionUrl={originalQuestion}
        answerCount={prism.cards.length}
        badge={badge}
      />

      {/* 顶部导航栏 */}
      <header className="border-b border-[#E8E6DF] bg-[#FAFAF7]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              ← 返回首页
            </Link>
            <div className="vp-brand-group hidden items-center gap-2 sm:inline-flex">
              <PrismLogo size="sm" />
              <span className="text-xs font-bold tracking-tight text-[#1A1917]">
                观点棱镜
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6A63]">
                Viewpoint Prism
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              title={badge.hint}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${badge.pillClass}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                aria-hidden="true"
              />
              {badge.label} · {prism.cards.length} 条回答摘要
            </span>
            {badge.hint && (
              <span className="text-[11px] text-amber-800">{badge.hint}</span>
            )}
            <span className="text-[#8A867E]">更新于 {prism.updatedAt}</span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        {/* 四章节分区寻答流：Block 1(标题+选处境) → Block 2(观点分流) → Block 3(覆盖雷达与盲区) → Block 4(收官结论) */}
        <PrismExplorer prism={prism} heroCard={heroCard} />
      </main>
    </div>
  );
}
