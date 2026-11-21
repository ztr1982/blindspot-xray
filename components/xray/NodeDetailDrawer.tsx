"use client";

import React, { useEffect } from "react";
import type { EvaluatedNode, StanceTone, XRayStanceOption } from "./xray-types";

interface NodeDetailDrawerProps {
  evaluatedNode: EvaluatedNode | null;
  stances?: XRayStanceOption[];
  onClose: () => void;
}

function formatVotes(votes: number): string {
  if (votes >= 10000) {
    return `${(votes / 10000).toFixed(1)} 万赞同`;
  }
  return `${votes.toLocaleString("zh-CN")} 赞同`;
}

function getStancePillClass(tone: StanceTone): string {
  if (tone === "positive") {
    return "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]";
  }
  if (tone === "caution") {
    return "border border-amber-400/50 bg-amber-50 text-amber-800";
  }
  return "border border-slate-300/80 bg-slate-100 text-slate-700";
}

export function NodeDetailDrawer({
  evaluatedNode,
  stances,
  onClose,
}: NodeDetailDrawerProps) {
  useEffect(() => {
    if (!evaluatedNode) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [evaluatedNode, onClose]);

  if (!evaluatedNode) return null;

  const { node, status, requirements, failedRequirements } = evaluatedNode;
  const isFit = status === "fit";
  const stance =
    node.stanceId && stances
      ? stances.find((item) => item.id === node.stanceId)
      : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xray-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#141311]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="xray-drawer-in flex h-full w-full max-w-lg flex-col border-l border-[#E4E2D8] bg-[#FAFAF7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 抽屉顶栏 */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E6DF] bg-white/90 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {stance && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getStancePillClass(stance.tone)}`}
                >
                  倾向：{stance.label}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  isFit
                    ? "bg-emerald-500/15 text-emerald-700"
                    : "bg-rose-500/15 text-rose-700"
                }`}
              >
                {isFit
                  ? "✓ 符合你的情况"
                  : `有 ${failedRequirements.length} 项条件不符`}
              </span>
              {node.circuitBreaker && (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  ⚠ 外部最新信息提醒
                </span>
              )}
            </div>
            <h3
              id="xray-drawer-title"
              className="mt-2 text-base font-bold leading-snug text-[#1A1917]"
            >
              {node.shortClaim}
            </h3>
            <p className="mt-1 text-xs text-[#6E6A63]">
              {node.authorName ? `答主：${node.authorName}` : "知乎回答"}
              {node.voteupCount !== null ? ` · ${formatVotes(node.voteupCount)}` : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情抽屉"
            className="rounded-full border border-[#E4E2D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E] transition-colors hover:border-[#1A1917] hover:text-[#1A1917]"
          >
            关闭 ✕
          </button>
        </div>

        {/* 抽屉可滚主体 */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* 1. 外部最新信息提醒（如存在，置顶展示） */}
          {node.circuitBreaker && (
            <section className="rounded-2xl border border-amber-400/70 bg-amber-50/85 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-900">
                  ⚠ 外部最新信息提醒
                </span>
                <span className="rounded-full bg-amber-900/10 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  {node.circuitBreaker.publishedYear} 最新公开信息
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs">
                <div className="rounded-xl border border-amber-200 bg-white/80 p-3">
                  <div className="font-semibold text-[#6E6A63]">这条回答里的说法</div>
                  <p className="mt-1 leading-relaxed text-[#1A1917]">
                    「{node.circuitBreaker.zhihuClaimSnippet}」
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <div className="font-semibold text-rose-700">最新公开情况补充</div>
                  <p className="mt-1 leading-relaxed text-rose-950">
                    {node.circuitBreaker.warningReason}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-2.5 text-[11px] text-amber-900/80">
                <span className="truncate font-medium">
                  来源：{node.circuitBreaker.sourceTitle}（{node.circuitBreaker.sourceHost}）
                </span>
                <a
                  href={node.circuitBreaker.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 font-bold text-[#0066FF] underline-offset-2 hover:underline"
                >
                  查看来源 ↗
                </a>
              </div>
            </section>
          )}

          {/* 2. [知乎摘要] 展示区 */}
          <section className="rounded-2xl border border-[#E4E2D8] bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded bg-[#0066FF]/10 px-2 py-0.5 text-[11px] font-bold text-[#0066FF]">
                [知乎摘要]
              </span>
              <span className="text-[11px] text-[#8A867E]">
                仅展示公开摘要片段
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#2C2A27]">{node.summary}</p>
            {node.sourceTitle && (
              <p className="mt-3 text-xs leading-6 text-[#57534E]">
                原始标题：{node.sourceTitle}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#6E6A63]">
              {node.sourceKind && (
                <span className="rounded bg-[#FAFAF7] px-2 py-1">
                  {node.sourceKind === "article" ? "知乎文章" : "知乎回答"}
                </span>
              )}
              {typeof node.authorityLevel === "number" && (
                <span className="rounded bg-[#FAFAF7] px-2 py-1">
                  平台来源等级 {node.authorityLevel}/4
                </span>
              )}
              {node.authorBadgeText && (
                <span className="rounded bg-[#FAFAF7] px-2 py-1">
                  平台认证：{node.authorBadgeText}
                </span>
              )}
            </div>
          </section>

          {/* 3. 与你的情况对照 */}
          <section>
            <h4 className="mb-2.5 text-xs font-bold text-[#6E6A63]">
              与你的情况对照
            </h4>
            <div className="space-y-2.5">
              {requirements.map((req) => (
                <div
                  key={req.sliderId}
                  className={`rounded-xl border p-3.5 text-xs ${
                    req.passed
                      ? "border-emerald-200 bg-emerald-50/55"
                      : "border-rose-300 bg-rose-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1A1917]">{req.sliderLabel}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        req.passed
                          ? "bg-emerald-600/15 text-emerald-700"
                          : "bg-rose-600 text-white"
                      }`}
                    >
                      {req.passed ? "✓ 符合" : "✕ 不满足"}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#57534E]">
                    <span>
                      你的情况：<strong className="text-[#1A1917]">{req.currentLabel}</strong>
                    </span>
                    <span>
                      回答条件：
                      <strong className={req.passed ? "text-emerald-700" : "text-rose-700"}>
                        {req.requirementText}
                      </strong>
                    </span>
                  </div>

                  <p className="mt-2 rounded-lg bg-white/75 px-2.5 py-1.5 text-[11px] leading-relaxed text-[#57534E]">
                    摘要原句：「{req.evidence}」
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 4. 评论区大家怎么看 */}
          {node.selectedComments.length > 0 && (
            <section>
              <h4 className="mb-2.5 text-xs font-bold text-[#6E6A63]">
                评论区大家怎么看
              </h4>
              <div className="space-y-2">
                {node.selectedComments.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E8E6DF] bg-white px-3.5 py-2.5 text-xs"
                  >
                    <span className="mr-2 inline-block rounded bg-[#F2F0EA] px-1.5 py-0.5 text-[10px] font-bold text-[#57534E]">
                      {c.stance}
                    </span>
                    <span className="leading-relaxed text-[#3A3733]">{c.snippet}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 底部固定操作栏 */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E8E6DF] bg-white px-5 py-3.5">
          <span className="text-[11px] text-[#8A867E]">
            仅整理条件对照 · 具体由你决定
          </span>
          <a
            href={node.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
          >
            <span>去知乎看原回答 ↗</span>
          </a>
        </div>
      </aside>
    </div>
  );
}
