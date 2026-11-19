"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { copyTextToClipboard } from "@/components/clipboard";
import {
  CustomSituationEntry,
  DimensionId,
  getDimensionMeta,
  getDimensionsList,
  PrismCard,
  PrismResult,
} from "@/components/prism-constants";
import type {
  CardFilterStatus,
  ConflictDetail,
  MatchedDetail,
} from "@/components/ViewpointCard";

export interface MemoCardEntry {
  card: PrismCard;
  status: CardFilterStatus;
  matchedDetails: MatchedDetail[];
  conflictDetails: ConflictDetail[];
}

interface PrismMemoModalProps {
  prism: PrismResult;
  selectedConditions: Partial<Record<DimensionId, string>>;
  customSituations?: Partial<Record<DimensionId, CustomSituationEntry>>;
  matchedItems: MemoCardEntry[];
  neutralItems: MemoCardEntry[];
  conflictedItems: MemoCardEntry[];
  onClose: () => void;
}

type CopyFeedback = "idle" | "copied" | "failed";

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

function buildPlainTextMemo(
  prism: PrismResult,
  selectedRows: Array<{ dimName: string; optionLabel: string }>,
  matchedItems: MemoCardEntry[],
  conflictedItems: MemoCardEntry[],
  followUpItems: Array<{ groupLabel: string; claim: string; question: string }>,
  blindSpotNames: string[],
  shareUrl: string
): string {
  const isInquiry = prism.questionType === "inquiry";
  const lines: string[] = [
    `【观点棱镜 · ${isInquiry ? "我的阅读意图备忘录" : "我的处境备忘录"}】${prism.title}`,
    isInquiry
      ? "声明：这是基于公开回答摘要与你所选阅读关注点的整理，不做是非裁决，也不替代你的独立判断。"
      : "声明：这是基于公开回答摘要与你所选处境的整理，不做是非裁决，也不替你做决定。",
    "",
    isInquiry ? "一、我的关注焦点与阅读意图" : "一、我的现实处境",
    ...(selectedRows.length > 0
      ? selectedRows.map((row) => `- ${row.dimName}：${row.optionLabel}`)
      : [isInquiry ? "- 暂未勾选关注焦点" : "- 暂未勾选具体处境"]),
    "",
    isInquiry
      ? `二、重点回应参考（${matchedItems.length} 条）`
      : `二、契合建议清单（${matchedItems.length} 条）`,
    ...(matchedItems.length > 0
      ? matchedItems.flatMap((item, idx) => [
          `${idx + 1}. ${item.card.claim}（${formatAuthorMeta(item.card)}）`,
          `   ${isInquiry ? "命中焦点" : "契合点"}：${item.matchedDetails.map((d) => d.label).join(" · ")}`,
          `   [摘要] ${item.card.summary}`,
          `   链接：${item.card.url}`,
        ])
      : [isInquiry ? "- 当前关注点下暂无直接命中的回答" : "- 当前处境下暂无直接契合条目"]),
    "",
    isInquiry
      ? `三、侧重其他视角的内容（${conflictedItems.length} 条）`
      : `三、需警惕的“别人的经验”（冲突排雷 ${conflictedItems.length} 条）`,
    ...(conflictedItems.length > 0
      ? conflictedItems.flatMap((item, idx) => [
          `${idx + 1}. ${item.card.claim}`,
          ...item.conflictDetails.map(
            (c) =>
              `   ${isInquiry ? "⚠ 视角不同" : "⚠ 冲突"}（${c.dimensionName}）：你选了「${c.userLabel}」，答主侧重「${c.cardLabel}」（${c.reason}）`
          ),
          `   链接：${item.card.url}`,
        ])
      : [isInquiry ? "- 暂未发现明显聚焦在另一侧的条目" : "- 暂未发现前提直接冲突的条目"]),
    "",
    isInquiry ? "四、内容盲区（本批摘要无人重点提及的角度）" : "四、集体盲区（本批摘要无人提及的维度）",
    blindSpotNames.length > 0
      ? `- 缺失维度：${blindSpotNames.join("、")}`
      : "- 已覆盖当前展示的核心维度",
    "",
    `五、待追问话术汇总（${followUpItems.length} 条）`,
    ...(followUpItems.length > 0
      ? followUpItems.map(
          (item, idx) => `${idx + 1}. [${item.groupLabel}] ${item.question}`
        )
      : ["- 暂无待追问话术"]),
  ];

  if (shareUrl) {
    lines.push("", `筛选链接：${shareUrl}`);
  }

  return lines.join("\n");
}

export function PrismMemoModal({
  prism,
  selectedConditions,
  customSituations = {},
  matchedItems,
  neutralItems,
  conflictedItems,
  onClose,
}: PrismMemoModalProps) {
  const [memoCopyState, setMemoCopyState] = useState<CopyFeedback>("idle");
  const [linkCopyState, setLinkCopyState] = useState<CopyFeedback>("idle");
  const [mounted, setMounted] = useState(false);
  const isInquiry = prism.questionType === "inquiry";

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const selectedRows = useMemo(() => {
    return getDimensionsList(prism.dimensionNames).flatMap((dim) => {
      const customEntry = customSituations[dim.id];
      if (customEntry) {
        return [
          {
            dimId: dim.id,
            dimName: dim.name,
            hex: dim.hex,
            optionLabel: `${customEntry.summary}（${isInquiry ? "自定义意图" : "自定义处境"}）`,
          },
        ];
      }
      const value = selectedConditions[dim.id];
      if (!value) return [];
      const option = prism.dimensionOptions[dim.id]?.find(
        (opt) => opt.value === value
      );
      return [
        {
          dimId: dim.id,
          dimName: dim.name,
          hex: dim.hex,
          optionLabel: option?.label ?? value,
        },
      ];
    });
  }, [customSituations, isInquiry, prism.dimensionNames, prism.dimensionOptions, selectedConditions]);

  const blindSpotMetas = useMemo(
    () =>
      prism.blindSpots
        .map((id) => getDimensionMeta(id, prism.dimensionNames))
        .filter(Boolean),
    [prism.blindSpots, prism.dimensionNames]
  );

  const followUpItems = useMemo(() => {
    const items: Array<{
      id: string;
      groupLabel: string;
      claim: string;
      question: string;
      url: string;
    }> = [];
    for (const item of matchedItems) {
      if (item.card.followUpQuestion?.trim()) {
        items.push({
          id: item.card.id,
          groupLabel: isInquiry ? "重点参考" : "契合建议",
          claim: item.card.claim,
          question: item.card.followUpQuestion,
          url: item.card.url,
        });
      }
    }
    for (const item of neutralItems) {
      if (item.card.followUpQuestion?.trim()) {
        items.push({
          id: item.card.id,
          groupLabel: "补充参考",
          claim: item.card.claim,
          question: item.card.followUpQuestion,
          url: item.card.url,
        });
      }
    }
    return items;
  }, [matchedItems, neutralItems]);

  const askZhihuUrl = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(
    `${prism.title} ${blindSpotMetas.map((m) => m.name).join(" ")}`
  )}`;

  async function handleCopyMemo() {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const text = buildPlainTextMemo(
      prism,
      selectedRows,
      matchedItems,
      conflictedItems,
      followUpItems,
      blindSpotMetas.map((m) => m.name),
      shareUrl
    );
    const ok = await copyTextToClipboard(text);
    setMemoCopyState(ok ? "copied" : "failed");
    if (ok) {
      window.setTimeout(() => setMemoCopyState("idle"), 2200);
    }
  }

  async function handleCopyLink() {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const ok = await copyTextToClipboard(shareUrl);
    setLinkCopyState(ok ? "copied" : "failed");
    if (ok) {
      window.setTimeout(() => setLinkCopyState("idle"), 2200);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isInquiry ? "我的阅读意图备忘录" : "我的处境备忘录"}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"
    >
      {/* 背景遮罩 */}
      <button
        type="button"
        aria-label="关闭备忘录"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/45 backdrop-blur-xs"
      />

      {/* 全屏/居中整理视图 */}
      <div className="relative flex h-full w-full flex-col bg-[#FAFAF7] shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl sm:border sm:border-[#E6E4DC]">
        {/* 头部栏 */}
        <header className="flex items-start justify-between gap-4 border-b border-[#E8E6DF] bg-white px-5 py-4 sm:rounded-t-3xl sm:px-6">
          <div>
            <span className="inline-flex items-center rounded-md bg-[#0066FF] px-2 py-0.5 text-[11px] font-bold text-white">
              {isInquiry ? "我的阅读意图备忘录" : "我的处境备忘录"}
            </span>
            <h2 className="mt-1.5 text-base font-bold text-[#1A1917] sm:text-lg">
              {prism.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-xl border border-[#E4E2D8] bg-white px-3 py-1.5 text-sm font-medium text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            ✕
          </button>
        </header>

        {/* 可滚动主体 */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* 顶部醒目声明条 */}
          <div className="rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/80 px-4 py-3 text-xs font-medium leading-relaxed text-[#1A1917] sm:text-sm">
            {isInquiry
              ? "这是基于公开回答摘要与你所选阅读意图的整理，不做是非裁决，也不替代你的独立判断。"
              : "这是基于公开回答摘要与你所选处境的整理，不做是非裁决，也不替你做决定。"}
          </div>

          {/* ① 我的现实处境 / 阅读意图 */}
          <section className="rounded-2xl border border-[#E6E4DC] bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-[#1A1917]">
              {isInquiry
                ? `① 我的关注焦点与阅读意图（已选 ${selectedRows.length} 项）`
                : `① 我的现实处境（已选 ${selectedRows.length} 项）`}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedRows.map((row) => (
                <span
                  key={row.dimId}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#1A1917]"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.hex }}
                    aria-hidden="true"
                  />
                  <span className="text-[#6E6A63]">{row.dimName}：</span>
                  <span className="font-semibold">{row.optionLabel}</span>
                </span>
              ))}
            </div>
          </section>

          {/* ② 契合建议清单 */}
          <section className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-emerald-900">
              {isInquiry
                ? `② 重点回应参考（${matchedItems.length} 条）`
                : `② 契合建议清单（${matchedItems.length} 条）`}
            </h3>
            {matchedItems.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {matchedItems.map((item) => (
                  <li
                    key={item.card.id}
                    className="rounded-xl border border-emerald-200 border-l-4 border-l-emerald-500 bg-emerald-50/25 p-3.5 text-xs leading-relaxed"
                  >
                    <p className="text-sm font-bold text-[#1A1917]">{item.card.claim}</p>
                    <p className="mt-1 font-medium text-emerald-800">
                      {isInquiry ? "✓ 命中焦点：" : "✓ 契合点："}
                      {item.matchedDetails.map((d) => d.label).join(" · ")}
                    </p>
                    <p className="mt-2 text-[#44403C]">
                      <span className="mr-1.5 inline-block rounded bg-[#EBF3FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#0066FF]">
                        [摘要]
                      </span>
                      {item.card.summary}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[#6E6A63]">
                      <span>{formatAuthorMeta(item.card)}</span>
                      <a
                        href={item.card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0066FF] hover:underline"
                      >
                        去知乎看原回答 ↗
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-[#6E6A63]">
                {isInquiry
                  ? "当前所选关注点下暂无直接命中的回答，你可以切换关注角度后再观察。"
                  : "当前已选条件下暂无直接契合的回答，你可以参考补充维度的建议，或调整处境后再观察。"}
              </p>
            )}
          </section>

          {/* ③ 需警惕的“别人的经验”（冲突排雷） */}
          <section className="rounded-2xl border border-amber-200 bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-amber-950">
              {isInquiry
                ? `③ 侧重其他视角的回答（${conflictedItems.length} 条）`
                : `③ 需警惕的“别人的经验”（冲突排雷 ${conflictedItems.length} 条）`}
            </h3>
            <p className="mt-1 text-xs text-[#6E6A63]">
              {isInquiry
                ? "这些回答在对应维度上主要展开了另一侧的分析角度，阅读时可先避开干扰或对照对比："
                : "这些高赞结论建立在与你相反的前提上，直接照抄容易踩坑："}
            </p>
            {conflictedItems.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {conflictedItems.map((item) => (
                  <li
                    key={item.card.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs leading-relaxed"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#1A1917]">{item.card.claim}</p>
                      <a
                        href={item.card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 font-semibold text-[#0066FF] hover:underline"
                      >
                        去知乎看原回答 ↗
                      </a>
                    </div>
                    <div className="mt-2 space-y-1 text-amber-950">
                      {item.conflictDetails.map((c, idx) => (
                        <p key={idx}>
                          {isInquiry ? "⚠ 视角差异" : "⚠ 冲突"}（{c.dimensionName}）：你选了「{c.userLabel}」，答主{isInquiry ? "侧重" : "基于"}「
                          {c.cardLabel}」（{c.reason}）
                        </p>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#6E6A63]">
                {isInquiry
                  ? "当前所选关注点下，未发现明显聚焦在另一侧的条目。"
                  : "当前已选处境下，未检测到前提直接冲突的高赞经验。"}
              </p>
            )}
          </section>

          {/* ④ 集体盲区与去提问 */}
          <section className="rounded-2xl border border-[#E6E4DC] bg-white p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-bold text-[#1A1917]">
                  ④ 集体盲区与去提问
                </h3>
                {blindSpotMetas.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span>本批摘要均未提及：</span>
                    {blindSpotMetas.map((meta) => (
                      <span
                        key={meta.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium ${meta.pillClass}`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.hex }}
                          aria-hidden="true"
                        />
                        {meta.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-[#6E6A63]">
                    {isInquiry ? "本批摘要已覆盖当前聚焦的各个关注视角。" : "本批摘要已覆盖全部 8 个情境维度。"}
                  </p>
                )}
              </div>
              <a
                href={askZhihuUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                去知乎问一下 ↗
              </a>
            </div>
          </section>

          {/* ⑤ 待追问话术汇总 */}
          <section className="rounded-2xl border border-[#E6E4DC] bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-[#1A1917]">
              ⑤ 待追问话术汇总（来自契合与补充参考卡，共 {followUpItems.length} 条）
            </h3>
            {followUpItems.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {followUpItems.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#EFECE4] bg-[#FAFAF7] p-3 text-xs leading-relaxed"
                  >
                    <div className="flex items-center justify-between gap-2 text-[#6E6A63]">
                      <span className="font-medium text-[#0066FF]">[{item.groupLabel}]</span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:text-[#0066FF] hover:underline"
                      >
                        去对应回答评论区 ↗
                      </a>
                    </div>
                    <p className="mt-1 font-semibold text-[#1A1917]">{item.question}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#8A867E]">
                      对应主张：{item.claim}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#6E6A63]">
                暂无来自契合或补充参考卡的待追问话术。
              </p>
            )}
          </section>
        </div>

        {/* 底部操作区 */}
        <footer className="flex flex-col justify-between gap-2.5 border-t border-[#E8E6DF] bg-white px-5 py-4 sm:flex-row sm:items-center sm:rounded-b-3xl sm:px-6">
          <div className="text-xs text-[#6E6A63]">
            {(memoCopyState === "failed" || linkCopyState === "failed") && (
              <span className="font-medium text-rose-700">
                自动复制失败，请手动选中文本或地址栏链接复制。
              </span>
            )}
            {memoCopyState !== "failed" && linkCopyState !== "failed" && (
              <span>可将纯文本备忘录保存到笔记，或复制链接直接还原当前筛选</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-xl border border-[#E4E2D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              {linkCopyState === "copied" ? "已复制筛选链接 ✓" : "复制当前筛选链接"}
            </button>
            <button
              type="button"
              onClick={handleCopyMemo}
              className="rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              {memoCopyState === "copied"
                ? "已复制完整备忘录 ✓"
                : "一键复制完整备忘录（纯文本）"}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
