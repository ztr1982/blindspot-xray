"use client";

import { useMemo, useState } from "react";
import type { PrismCard, PrismResult } from "@/components/prism-constants";
import type {
  CardFilterStatus,
  ConflictDetail,
  MatchedDetail,
} from "@/components/ViewpointCard";

export interface ConclusionConditionRow {
  dimId: string;
  dimName: string;
  label: string;
}

export interface ConclusionCardItem {
  card: PrismCard;
  status: CardFilterStatus;
  matchedDetails: MatchedDetail[];
  conflictDetails: ConflictDetail[];
}

interface PrismConclusionCardProps {
  prism: PrismResult;
  selectedRows: ConclusionConditionRow[];
  matchedItems: ConclusionCardItem[];
  conflictedItems: ConclusionCardItem[];
  neutralCount: number;
  blindSpotNames: string[];
  askZhihuUrl: string;
  onScrollToStep1: () => void;
  onOpenMemo: () => void;
}

interface AiSummaryState {
  mode: "llm" | "fallback";
  conclusion: string;
  signature: string;
}

function buildClientFallbackConclusion(
  questionType: PrismResult["questionType"],
  selectedRows: ConclusionConditionRow[],
  matchedItems: ConclusionCardItem[],
  conflictedItems: ConclusionCardItem[],
  blindSpotNames: string[]
): string {
  const isInquiry = questionType === "inquiry";
  const condPreview = selectedRows
    .slice(0, 2)
    .map((r) => `${r.dimName}「${r.label}」`)
    .join("与");

  const matchPart =
    matchedItems.length > 0
      ? isInquiry
        ? `当前共有 ${matchedItems.length} 条回答聚焦你关注的方向（如“${matchedItems[0].card.claim}”），可优先研读；`
        : `现有 ${matchedItems.length} 条参考回答与你的现实条件相符（如“${matchedItems[0].card.claim}”），值得重点借鉴；`
      : "当前公开摘要中暂无完全贴合该组合的现成答案，建议结合参考卡与自身条件谨慎评估；";

  const firstConflict = conflictedItems[0]?.conflictDetails[0];
  const conflictPart =
    conflictedItems.length > 0 && firstConflict
      ? `同时注意避开建立在「${firstConflict.cardLabel}」前提上的结论（与你的${firstConflict.dimensionName}不同），切勿直接照搬；`
      : "";

  const blindPart =
    blindSpotNames.length > 0
      ? `拍板前建议再补充核实「${blindSpotNames.slice(0, 3).join("、")}」等未展开维度，`
      : "其余未表态维度仍建议点开原回答确认隐含前提，";

  return `${isInquiry ? "围绕" : "结合"}你所选的${condPreview}，${matchPart}${conflictPart}${blindPart}最终决定权归你。`;
}

export function PrismConclusionCard({
  prism,
  selectedRows,
  matchedItems,
  conflictedItems,
  neutralCount,
  blindSpotNames,
  askZhihuUrl,
  onScrollToStep1,
  onOpenMemo,
}: PrismConclusionCardProps) {
  const isInquiry = prism.questionType === "inquiry";
  const [loading, setLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<AiSummaryState | null>(null);

  const conditionSignature = useMemo(
    () =>
      `${prism.questionId}|${selectedRows
        .map((r) => `${r.dimId}:${r.label}`)
        .join(",")}`,
    [prism.questionId, selectedRows]
  );

  const isStale = Boolean(aiSummary && aiSummary.signature !== conditionSignature);

  // 提炼冲突红线（最多 2 条代表性冲突点）
  const topConflicts = useMemo(() => {
    const items: Array<{ claim: string; detail: ConflictDetail }> = [];
    for (const item of conflictedItems) {
      for (const detail of item.conflictDetails) {
        items.push({ claim: item.card.claim, detail });
        if (items.length >= 2) return items;
      }
    }
    return items;
  }, [conflictedItems]);

  async function handleGenerateConclusion() {
    if (loading || selectedRows.length === 0) return;
    setLoading(true);
    const targetSignature = conditionSignature;

    try {
      const response = await fetch("/api/conclusion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionTitle: prism.title,
          questionType: prism.questionType ?? "decision",
          selectedConditions: selectedRows.map(({ dimName, label }) => ({
            dimName,
            label,
          })),
          matched: matchedItems.slice(0, 5).map((item) => ({
            claim: item.card.claim,
            matchedPoints: item.matchedDetails.map((d) => d.label),
            summary: item.card.summary,
          })),
          conflicted: conflictedItems.slice(0, 5).map((item) => ({
            claim: item.card.claim,
            conflicts: item.conflictDetails.map((c) => ({
              dimName: c.dimensionName,
              userLabel: c.userLabel,
              cardLabel: c.cardLabel,
              reason: c.reason,
            })),
          })),
          blindSpots: blindSpotNames,
        }),
      });

      const data = await response.json();
      if (response.ok && typeof data?.conclusion === "string" && data.conclusion.trim()) {
        setAiSummary({
          mode: data.mode === "llm" ? "llm" : "fallback",
          conclusion: data.conclusion.trim(),
          signature: targetSignature,
        });
        return;
      }
      throw new Error("Invalid conclusion response");
    } catch {
      const fallbackText = buildClientFallbackConclusion(
        prism.questionType,
        selectedRows,
        matchedItems,
        conflictedItems,
        blindSpotNames
      );
      setAiSummary({
        mode: "fallback",
        conclusion: fallbackText,
        signature: targetSignature,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Step 4：收官决策参考结论"
      className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
    >
      {/* 标题栏 */}
      <div className="flex flex-col justify-between gap-2 border-b border-[#F0EEE8] pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-[#0066FF] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
              Step 4
            </span>
            <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
              {isInquiry
                ? "基于你关注焦点的阅读参考结论"
                : "基于你处境的决策参考结论"}
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            {isInquiry
              ? "将上方筛选后的命中观点、视角差异与未覆盖盲区收束为一页结构化总结。"
              : "将上方已选处境、契合共识、冲突避坑与缺失盲区收束为一页收官参考。"}
          </p>
        </div>

        {selectedRows.length > 0 && (
          <span className="shrink-0 self-start rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#57534E] sm:self-auto">
            已收束 <strong className="text-[#0066FF]">{selectedRows.length}</strong> 项条件 ·{" "}
            <strong className="text-emerald-700">{matchedItems.length}</strong> 条优先参考
          </span>
        )}
      </div>

      {/* 未选任何处境时的柔和引导态 */}
      {selectedRows.length === 0 ? (
        <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed border-[#DFDCD2] bg-[#FAFAF7] p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#1A1917]">
              还没有锁定你的具体{isInquiry ? "关注点" : "现实处境"}
            </p>
            <p className="text-xs leading-relaxed text-[#6E6A63] sm:text-sm">
              {isInquiry
                ? "先在上方 Step 1 勾选或输入至少 1 项阅读意图，这里将为你收束出专属的阅读参考结论。"
                : "先在上方 Step 1 勾选或输入至少 1 项处境，这里将为你收束出专属的决策参考结论。"}
            </p>
          </div>
          <button
            type="button"
            onClick={onScrollToStep1}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#0066FF]/35 bg-white px-4 py-2 text-xs font-semibold text-[#0066FF] shadow-2xs transition-colors hover:bg-[#0066FF] hover:text-white"
          >
            回到 Step 1 选{isInquiry ? "意图" : "处境"} ↑
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* 0 延迟结构化三段式收官结论 */}
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
            {/* ① 优先参考方向 */}
            <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-950">
                  <span aria-hidden="true">✓</span>
                  <span>① 优先参考方向</span>
                </h3>
                {matchedItems.length > 0 ? (
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#1A1917]">
                    {matchedItems.slice(0, 2).map((item) => (
                      <li key={item.card.id} className="rounded-xl border border-emerald-200/80 bg-white p-2.5">
                        <p className="font-semibold text-[#1A1917]">{item.card.claim}</p>
                        {item.matchedDetails.length > 0 && (
                          <p className="mt-1 text-[11px] font-medium text-emerald-800">
                            {isInquiry ? "命中：" : "契合："}
                            {item.matchedDetails.map((d) => d.label).join(" · ")}
                          </p>
                        )}
                      </li>
                    ))}
                    {matchedItems.length > 2 && (
                      <li className="text-[11px] text-emerald-800">
                        另有 {matchedItems.length - 2} 条同向回答置顶在 Step 2 供对照。
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#57534E]">
                    当前摘要中暂无完全命中你{isInquiry ? "关注点" : "处境"}的现成答案，建议结合下方{neutralCount} 条参考卡与盲区判断。
                  </p>
                )}
              </div>
            </div>

            {/* ② 需警惕的“别人的经验”（避坑红线） */}
            <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
                  <span aria-hidden="true">⚠</span>
                  <span>
                    {isInquiry
                      ? "② 需留意的另一侧视角"
                      : "② 需警惕的“别人的经验”"}
                  </span>
                </h3>
                {topConflicts.length > 0 ? (
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-amber-950">
                    {topConflicts.map((item, idx) => (
                      <li key={idx} className="rounded-xl border border-amber-200 bg-white p-2.5">
                        <p className="font-semibold text-[#1A1917]">
                          {isInquiry ? "侧重不同：" : "别直接照抄："}「{item.claim}」
                        </p>
                        <p className="mt-1 text-[11px] text-amber-900">
                          你在{item.detail.dimensionName}选了「{item.detail.userLabel}」，而该回答基于「{item.detail.cardLabel}」（{item.detail.reason}）。
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#57534E]">
                    当前已选条件下暂未检测到与你前提直接相反的回答，阅读时可重点关注各卡适用范围。
                  </p>
                )}
              </div>
            </div>

            {/* ③ 拍板前还差一块拼图 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6E4DC] bg-[#FAFAF7] p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#1A1917]">
                  <span aria-hidden="true">🧩</span>
                  <span>③ 拍板前还差一块拼图</span>
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-[#44403C]">
                  {blindSpotNames.length > 0 ? (
                    <>
                      本批公开摘要均未深入覆盖「
                      <strong className="text-amber-900 underline decoration-amber-400 underline-offset-2">
                        {blindSpotNames.join("、")}
                      </strong>
                      」。在最终拍板前，建议针对这几块空白去原讨论区补问，或结合自身真实情况做一次现实核查。
                    </>
                  ) : (
                    "当前聚焦维度的公开摘要已基本齐全，建议点开原回答确认具体细节后独立做决定。"
                  )}
                </p>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                <a
                  href={askZhihuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                >
                  {blindSpotNames.length > 0
                    ? "去知乎追问这块盲区 ↗"
                    : "去知乎原讨论追问 ↗"}
                </a>
                <button
                  type="button"
                  onClick={onOpenMemo}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
                >
                  打开完整备忘录
                </button>
              </div>
            </div>
          </div>

          {/* 按需触发：AI 结合当前处境生成综合小结 */}
          <div className="rounded-2xl border border-[#0066FF]/20 bg-[#F5F9FF] p-4 sm:p-5">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerateConclusion}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0052CC] disabled:cursor-wait disabled:opacity-65"
                >
                  <span>
                    {loading
                      ? "正在综合你的处境与摘要…"
                      : aiSummary
                        ? "✨ 重新生成综合小结"
                        : "✨ 让 AI 结合我的处境写一段综合小结"}
                  </span>
                </button>

                {isStale && (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                    你的处境已更新，可点此重新生成
                  </span>
                )}
              </div>

              {aiSummary && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    aiSummary.mode === "llm"
                      ? "border border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]"
                      : "border border-[#E4E2D8] bg-[#F4F3EE] text-[#6E6A63]"
                  }`}
                >
                  {aiSummary.mode === "llm" ? "✨ AI 综合小结" : "本地综合整理"}
                </span>
              )}
            </div>

            {aiSummary ? (
              <p className="mt-3 text-sm leading-relaxed text-[#1A1917]">
                {aiSummary.conclusion}
              </p>
            ) : (
              <p className="mt-2.5 text-xs leading-relaxed text-[#6E6A63]">
                按需触发，仅在你点击按钮后才结合上述已选条件与精选摘要生成 80～140 字综合建议；未配置模型或离线时自动切换为本地综合整理。
              </p>
            )}
          </div>

          {/* 固定合规声明 */}
          <p className="border-t border-[#F0EEE8] pt-3 text-xs text-[#6E6A63]">
            以上结论仅基于公开回答摘要与你所选处境综合整理，不做是非裁决，最终选择由你决定。
          </p>
        </div>
      )}
    </section>
  );
}
