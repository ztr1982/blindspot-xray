"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { copyTextToClipboard } from "@/components/clipboard";
import {
  DimensionId,
  getDimensionMeta,
  PrismCard,
  QuestionType,
} from "@/components/prism-constants";
import type {
  BoundaryDetail,
  CardFilterStatus,
  ConflictDetail,
  MatchedDetail,
} from "@/components/ViewpointCard";

interface CardDetailDrawerProps {
  card: PrismCard;
  status: CardFilterStatus;
  matchedDetails: MatchedDetail[];
  conflictDetails: ConflictDetail[];
  boundaryDetails?: BoundaryDetail[];
  dimensionNames?: Partial<Record<DimensionId, string>>;
  questionType?: QuestionType;
  onClose: () => void;
}

type CopyState = "idle" | "copied" | "failed";

function formatAuthorMeta(card: PrismCard): string {
  const hasAuthor = Boolean(card.authorName && card.authorName.trim());
  const hasVoteup =
    typeof card.voteupCount === "number" && Number.isFinite(card.voteupCount);

  if (hasAuthor && hasVoteup) {
    return `${card.authorName} · ${card.voteupCount!.toLocaleString("zh-CN")} 赞同`;
  }
  if (hasAuthor) {
    return `${card.authorName} · 知乎回答`;
  }
  return "知乎回答";
}

export function CardDetailDrawer({
  card,
  status,
  matchedDetails,
  conflictDetails,
  boundaryDetails = [],
  dimensionNames,
  questionType = "decision",
  onClose,
}: CardDetailDrawerProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [mounted, setMounted] = useState(false);
  const isInquiry = questionType === "inquiry";

  useEffect(() => {
    setMounted(true);
  }, []);

  // Esc 关闭 + 锁定背景滚动
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // 切换卡片时重置复制状态
  useEffect(() => {
    setCopyState("idle");
  }, [card.id]);

  async function handleCopy() {
    const ok = await copyTextToClipboard(card.followUpQuestion);
    setCopyState(ok ? "copied" : "failed");
    if (ok) {
      window.setTimeout(() => setCopyState("idle"), 2000);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="观点卡详情与追问话术"
    >
      {/* 遮罩：点击关闭 */}
      <button
        type="button"
        aria-label="关闭详情"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/35"
      />

      {/* 抽屉主体：移动端全宽，桌面端右侧定宽 */}
      <aside className="relative flex h-full w-full flex-col bg-[#FAFAF7] shadow-xl sm:max-w-lg">
        {/* 抽屉头部 */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E6DF] bg-white px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#6E6A63]">观点卡详情</p>
            <p className="mt-0.5 text-sm font-semibold text-[#1A1917]">
              {formatAuthorMeta(card)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-lg border border-[#E4E2D8] bg-white px-2.5 py-1 text-sm text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            ✕
          </button>
        </div>

        {/* 抽屉内容（可滚动） */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {/* 分流状态条 */}
          {status === "matched" && matchedDetails.length > 0 && (
            <div className="rounded-xl border border-emerald-200 border-l-[6px] border-l-emerald-500 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              {isInquiry ? "✓ 命中你的关注焦点：" : "✓ 契合你的处境："}
              {matchedDetails.map((item) => item.label).join(" · ")}
            </div>
          )}
          {status === "neutral" && boundaryDetails.length === 0 && (
            <div className="rounded-xl border-2 border-dashed border-[#CFCBC0] bg-[#F4F3EE] px-3.5 py-2.5 text-xs font-medium text-[#57534E]">
              {isInquiry
                ? "⚪ 未在已选关注点直接表态 · 可作补充参考"
                : "⚪ 未在已选维度表态 · 可作补充参考"}
            </div>
          )}
          {status !== "conflicted" && boundaryDetails.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800">
              {boundaryDetails.map((b, idx) => (
                <p key={idx}>
                  <strong className="font-semibold text-sky-900">
                    💡 边界参考（{b.dimensionName}）：
                  </strong>
                  你选了「{b.userLabel}」，该答主侧重「{b.cardLabel}」，建议结合实际对照参考
                </p>
              ))}
            </div>
          )}
          {status === "conflicted" && conflictDetails.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
              {conflictDetails.map((conflict, idx) => (
                <p key={idx}>
                  <strong className="font-semibold">
                    {isInquiry
                      ? `⚠ 视角差异（${conflict.dimensionName}）：`
                      : `⚠ 前提冲突（${conflict.dimensionName}）：`}
                  </strong>
                  你选了「{conflict.userLabel}」，该答主主要讨论「{conflict.cardLabel}」
                  <span>（原因：{conflict.reason}）</span>
                </p>
              ))}
            </div>
          )}
          {status === "default" && (
            <div className="rounded-xl border border-[#EFECE4] bg-white px-3.5 py-2.5 text-xs text-[#57534E]">
              {isInquiry
                ? "还没选关注点，去上方 Step 1 点选后，这里会显示是否命中你想看的内容。"
                : "还没选处境，去上方 Step 1 点选后，这里会显示是否适合你。"}
            </div>
          )}

          {/* 一句话主张 */}
          <h2 className="text-lg font-bold leading-snug text-[#1A1917]">
            {card.claim}
          </h2>

          {/* 摘要 */}
          <div className="rounded-xl border border-[#EFECE4] bg-white p-3.5 text-sm leading-relaxed text-[#44403C]">
            <span className="mr-2 inline-block rounded bg-[#EBF3FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#0066FF]">
              [摘要]
            </span>
            <span>{card.summary}</span>
          </div>

          {/* 维度标签明细 */}
          <section>
            <h3 className="mb-2 text-xs font-bold text-[#1A1917]">
              {isInquiry
                ? `该回答涵盖的关注视角（${card.tags.length} 项）`
                : `该回答成立的适用前提（${card.tags.length} 项）`}
            </h3>
            <ul className="space-y-2">
              {card.tags.map((tag, idx) => {
                const meta = getDimensionMeta(tag.dimension, dimensionNames);
                return (
                  <li
                    key={`${tag.dimension}-${tag.value}-${idx}`}
                    className="rounded-xl border border-[#EFECE4] bg-white p-3 text-xs leading-relaxed text-[#44403C]"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-bold text-[#1A1917]">{meta.name}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.pillClass}`}
                      >
                        {tag.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#57534E]">{tag.reason}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 追问话术 */}
          <section className="rounded-xl border border-[#0066FF]/25 bg-[#EBF3FF]/60 p-4">
            <h3 className="text-xs font-bold text-[#1A1917]">可复制的追问话术</h3>
            <p className="mt-2 rounded-lg bg-white px-3 py-2.5 text-sm leading-relaxed text-[#1A1917]">
              {card.followUpQuestion}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
              >
                {copyState === "copied" ? "已复制 ✓" : "复制话术"}
              </button>
              <a
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#0066FF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#EBF3FF]"
              >
                去评论区问 ↗
              </a>
            </div>
            {copyState === "failed" && (
              <p role="status" className="mt-2 text-xs text-rose-700">
                自动复制失败，请手动选中上方话术复制。
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-[#6E6A63]">
              点击「去评论区问」会打开该回答页，到页面底部评论区粘贴话术即可追问答主。
            </p>
          </section>

          {/* 溯源链接 */}
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline"
          >
            去知乎看原回答 ↗
          </a>
        </div>
      </aside>
    </div>,
    document.body
  );
}
