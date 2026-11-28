"use client";

import Link from "next/link";
import { KanshanXRaySpot } from "./KanshanXRaySpot";
import type { XRayLoadPhase, XRaySourcePreview } from "./xray-types";

const PHASE_ORDER: readonly XRayLoadPhase[] = [
  "preparing",
  "searching",
  "analyzing",
  "verifying",
];

const GHOST_CARDS: ReadonlyArray<{
  pos: string;
  wClass: string;
  barW: string;
}> = [
  { pos: "left-[6%] top-[14%]", wClass: "w-36", barW: "w-4/5" },
  { pos: "right-[6%] top-[16%]", wClass: "w-40", barW: "w-3/4" },
  { pos: "left-[9%] bottom-[15%]", wClass: "w-38", barW: "w-2/3" },
  { pos: "right-[8%] bottom-[14%]", wClass: "w-36", barW: "w-5/6" },
];

export function XRayLoadingSandbox({
  query,
  phase,
  elapsed,
  sources,
  isEn,
  error,
  onRetry,
}: {
  query: string;
  phase: XRayLoadPhase;
  elapsed: number;
  sources: XRaySourcePreview[];
  isEn: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const labels = isEn
    ? {
        preparing: "Understanding your question",
        searching: "Finding public Zhihu sources",
        analyzing: "Extracting conditions from the summaries",
        verifying: "Verifying quotes and applicable conditions",
      }
    : {
        preparing: "正在理解你的问题",
        searching: "正在查找知乎公开来源",
        analyzing: "正在从摘要中提取适用条件",
        verifying: "正在核验引文和适用条件",
      };

  const stepTags = isEn
    ? [
        { key: "preparing" as const, label: "Understand" },
        { key: "searching" as const, label: "Find summaries" },
        { key: "analyzing" as const, label: "Extract conditions" },
        { key: "verifying" as const, label: "Verify quotes" },
      ]
    : [
        { key: "preparing" as const, label: "理解问题" },
        { key: "searching" as const, label: "查找摘要" },
        { key: "analyzing" as const, label: "提取条件" },
        { key: "verifying" as const, label: "核验引文" },
      ];

  const busy = !error;
  const phaseIndex = PHASE_ORDER.indexOf(phase);
  const progressPct = Math.min(96, Math.max(18, (phaseIndex + 1) * 24));

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-7 sm:px-7 lg:px-10">
      <header className="xr-panel rounded-3xl px-5 py-5 sm:px-7">
        <p className="xr-accent-ink text-xs font-semibold">
          {isEn ? "Your question" : "你的问题"}
        </p>
        <h1 className="xr-ink mt-2 break-words text-2xl font-extrabold leading-snug sm:text-3xl">
          {query || (isEn ? "Enter a question to explore" : "请输入想了解的问题")}
        </h1>
        <p className="xr-ink-2 mt-2.5 text-sm leading-6">
          {isEn
            ? "Sources appear first. The board and condition table fill in after verification."
            : "先展示检索到的来源，条件核验完成后，沙盘和对照表会自动填入。"}
        </p>
      </header>

      {error ? (
        <section className="xr-slab-warn rounded-2xl p-5">
          <p role="alert" className="text-sm leading-7">
            {error}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="xr-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
            >
              {isEn ? "Try again" : "重新分析这个问题"}
            </button>
            <Link
              href="/"
              className="xr-btn-ghost rounded-xl px-4 py-2 text-sm font-semibold"
            >
              {isEn ? "Edit question" : "修改问题"}
            </Link>
          </div>
        </section>
      ) : (
        <section
          role="status"
          aria-live="polite"
          className="xr-loading-banner relative overflow-hidden rounded-2xl px-5 pb-4 pt-4"
        >
          {/* 顶部流光进度轨 */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] overflow-hidden"
            style={{ backgroundColor: "var(--xr-accent-soft)" }}
          >
            <div
              className="xr-load-progress h-full rounded-r-full transition-[width] duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center gap-3">
            <KanshanXRaySpot mode="scanning" className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="xr-accent-ink text-sm font-bold">{labels[phase]}…</p>
              <p className="xr-ink-2 mt-0.5 text-xs leading-5">
                {sources.length
                  ? isEn
                    ? `${sources.length} candidate sources are ready to read below; conditions are still being checked.`
                    : `已找到 ${sources.length} 条候选摘要，你可以先阅读下方来源；适用条件仍在核验。`
                  : isEn
                    ? "The framework is ready; real content will appear as it becomes available."
                    : "页面框架已就绪，真实内容会陆续出现。"}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="xr-pill-accent shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums"
            >
              {elapsed}s
            </span>
          </div>

          {/* 4 阶段可视化步骤条 */}
          <div className="xr-divider mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-2.5 text-[11px]">
            {stepTags.map((step, idx) => {
              const isDone = idx < phaseIndex;
              const isCurrent = idx === phaseIndex;
              return (
                <div
                  key={step.key}
                  className="inline-flex items-center gap-1.5"
                >
                  {isDone ? (
                    <span className="xr-fit-ink font-bold">✓</span>
                  ) : isCurrent ? (
                    <span
                      aria-hidden="true"
                      className="xr-load-step-dot h-2 w-2 rounded-full"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full opacity-40"
                      style={{ backgroundColor: "var(--xr-ink-3)" }}
                    />
                  )}
                  <span
                    className={
                      isDone
                        ? "xr-fit-ink font-semibold"
                        : isCurrent
                          ? "xr-accent-ink font-bold"
                          : "xr-ink-3"
                    }
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section
        data-testid="xray-loading-board"
        aria-label={isEn ? "Sandbox framework" : "沙盘框架"}
        aria-busy={busy}
        className="xr-panel overflow-hidden rounded-3xl"
      >
        <div className="xr-divider flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <h2 className="xr-ink font-bold">
            {isEn ? "Sandbox & condition table" : "沙盘与条件对照"}
          </h2>
          <span className="xr-ink-3 text-xs">
            {isEn
              ? "Populated after verification"
              : "核验完成后显示真实位置与分类"}
          </span>
        </div>

        <div className="xr-loading-canvas relative flex min-h-[270px] items-center justify-center overflow-hidden p-7 sm:min-h-[320px]">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 border-t border-dashed"
            style={{ borderColor: "var(--xr-grid-major)" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 border-l border-dashed"
            style={{ borderColor: "var(--xr-grid-major)" }}
          />

          {/* 过场扫描动效：横向 X 光扫频 + 四象限虚影定位卡 */}
          {busy && (
            <>
              <div
                aria-hidden="true"
                className="xr-load-beam pointer-events-none"
              />
              {GHOST_CARDS.map((ghost, idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  data-ghost={idx}
                  className={`xr-load-ghost pointer-events-none absolute hidden rounded-2xl px-3.5 py-3 sm:block ${ghost.pos} ${ghost.wClass}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="xr-load-ghost-dot h-2 w-2 rounded-full" />
                    <div className="xr-shimmer h-2 w-14 rounded-full" />
                  </div>
                  <div className={`xr-shimmer mt-2.5 h-2.5 rounded-full ${ghost.barW}`} />
                  <div className="xr-shimmer mt-1.5 h-2 w-3/5 rounded-full opacity-75" />
                </div>
              ))}
            </>
          )}

          <div className="xr-panel relative z-10 max-w-md rounded-2xl px-6 py-5 text-center">
            <p className="xr-ink font-semibold">
              {isEn ? "Verified advice will appear here" : "核验后的建议会显示在这里"}
            </p>
            <p className="xr-ink-3 mt-2 text-xs leading-6">
              {isEn
                ? "No advice has been classified yet. You can read the retrieved sources while we work."
                : "目前还没有完成分类。你可以先读检索到的来源，不必一直等在加载提示前。"}
            </p>
          </div>
        </div>

        <div
          className="xr-divider grid gap-3 border-t p-4 sm:grid-cols-3"
          aria-hidden="true"
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="xr-slab rounded-2xl p-4">
              <div
                className={`h-3 w-2/3 rounded-full ${
                  busy ? "xr-shimmer" : "xr-slider-track opacity-60"
                }`}
              />
              <div
                className={`mt-4 h-2 w-full rounded-full ${
                  busy ? "xr-shimmer" : "xr-slider-track opacity-45"
                }`}
              />
              <div
                className={`mt-3 h-7 w-full rounded-xl ${
                  busy ? "xr-shimmer" : "xr-slider-track opacity-40"
                }`}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="xr-panel rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="xr-ink font-bold">
            {isEn ? "Sources you can read now" : "可以先读的知乎来源"}
          </h2>
          <span className="xr-ink-3 text-xs">
            {isEn
              ? "Candidate summaries · not final advice"
              : "候选公开摘要 · 尚未完成条件核验"}
          </span>
        </div>
        {sources.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {sources.map((source) => (
              <a
                key={source.id}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="xr-loading-source rounded-2xl p-4"
              >
                <p className="xr-ink text-sm font-semibold leading-6">
                  {source.title} ↗
                </p>
                <p className="xr-ink-2 mt-2 line-clamp-3 whitespace-pre-line text-xs leading-6">
                  {source.summary}
                </p>
                <p className="xr-ink-3 mt-2 text-xs">
                  {source.authorName ||
                    (isEn ? "Author not provided" : "作者信息未提供")}
                  {source.voteupCount !== null
                    ? isEn
                      ? ` · ${source.voteupCount} upvotes`
                      : ` · ${source.voteupCount} 赞同`
                    : ""}
                </p>
              </a>
            ))}
          </div>
        ) : (
          <p className="xr-ink-3 mt-4 text-sm leading-7">
            {isEn
              ? "Retrieved summaries will appear here as soon as they are available."
              : "检索到的真实摘要会先出现在这里。"}
          </p>
        )}
      </section>
    </main>
  );
}
