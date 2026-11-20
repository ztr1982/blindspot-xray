"use client";

import { CSSProperties, FormEvent, useState } from "react";
import {
  CustomSituationEntry,
  DIMENSIONS_8,
  DimensionId,
  DimensionMeta,
  DimensionOption,
  QuestionType,
  splitDimensionStages,
} from "@/components/prism-constants";

interface DimensionSelectorProps {
  topDivergence: DimensionId[];
  dimensionOptions: Record<DimensionId, DimensionOption[]>;
  selectedConditions: Partial<Record<DimensionId, string>>;
  customSituations?: Partial<Record<DimensionId, CustomSituationEntry>>;
  loadingCustomDims?: Partial<Record<DimensionId, boolean>>;
  activeDimensions?: DimensionMeta[];
  coveredDimensionIds?: DimensionId[];
  questionType?: QuestionType;
  onToggleOption: (dimension: DimensionId, value: string) => void;
  onSubmitCustomInput?: (
    dimension: DimensionId,
    rawText: string
  ) => void | Promise<void>;
  onClearCustomInput?: (dimension: DimensionId) => void;
  onRandomIdentity: () => void;
  onReset: () => void;
  onManualShowAllChange?: (expanded: boolean) => void;
  onJumpToStep2?: () => void;
}

export function DimensionSelector({
  topDivergence,
  dimensionOptions,
  selectedConditions,
  customSituations = {},
  loadingCustomDims = {},
  activeDimensions = DIMENSIONS_8,
  coveredDimensionIds = [],
  questionType = "decision",
  onToggleOption,
  onSubmitCustomInput,
  onClearCustomInput,
  onRandomIdentity,
  onReset,
  onManualShowAllChange,
  onJumpToStep2,
}: DimensionSelectorProps) {
  const isInquiry = questionType === "inquiry";
  const [manualShowAll, setManualShowAll] = useState(false);
  const [draftInputs, setDraftInputs] = useState<Partial<Record<DimensionId, string>>>({});
  const [expandedRawMap, setExpandedRawMap] = useState<Partial<Record<DimensionId, boolean>>>({});

  const dims = activeDimensions.length > 0 ? activeDimensions : DIMENSIONS_8;
  const {
    stage1Dims: effectiveStage1,
    stage2Dims,
    stage3Dims,
  } = splitDimensionStages(dims, topDivergence, coveredDimensionIds);
  const stage1Set = new Set(effectiveStage1.map((d) => d.id));
  const stage2Set = new Set(stage2Dims.map((d) => d.id));

  const hasAnswer = (dimId: DimensionId) =>
    Boolean(selectedConditions[dimId] || customSituations[dimId]);

  const answeredStage1 = effectiveStage1.some((d) => hasAnswer(d.id));
  const allStage1Answered =
    effectiveStage1.length > 0 && effectiveStage1.every((d) => hasAnswer(d.id));
  const answeredStage2 = stage2Dims.some((d) => hasAnswer(d.id));
  const answeredStage2Count = stage2Dims.filter((d) => hasAnswer(d.id)).length;
  const allStage2Answered =
    stage2Dims.length === 0 || stage2Dims.every((d) => hasAnswer(d.id));
  const answeredStage3 = stage3Dims.some((d) => hasAnswer(d.id));

  // 自动渐进解锁：答完阶段 1「核心分歧」全部维度后自动跳出阶段 2「推荐回答」；阶段 3「补充问题」仅在手动展开或已含阶段 3 答案时显示
  const showStage2 =
    manualShowAll || allStage1Answered || answeredStage2 || answeredStage3;
  const showStage3 = manualShowAll || answeredStage3;

  function handleToggleManualShowAll() {
    setManualShowAll((prev) => {
      const next = !prev;
      onManualShowAllChange?.(next);
      return next;
    });
  }

  const visibleDims = [
    ...effectiveStage1,
    ...(showStage2 ? stage2Dims : []),
    ...(showStage3 ? stage3Dims : []),
  ];

  const hiddenCount = dims.length - visibleDims.length;
  const selectedCount = dims.filter((d) => hasAnswer(d.id)).length;
  const isInitialSpotlight = selectedCount === 0 && !manualShowAll;
  const isSingleFocus = visibleDims.length === 1;

  async function handleCustomFormSubmit(
    e: FormEvent<HTMLFormElement>,
    dimId: DimensionId
  ) {
    e.preventDefault();
    if (loadingCustomDims[dimId]) return;
    const raw = (draftInputs[dimId] ?? "").trim();
    if (!raw || !onSubmitCustomInput) return;
    await onSubmitCustomInput(dimId, raw);
    setDraftInputs((prev) => ({ ...prev, [dimId]: "" }));
  }

  return (
    <section
      aria-label={isInquiry ? "Step 1：先锁定你的阅读意图" : "Step 1：先锚定你的现实处境"}
      className={`vp-enter-step-1 relative overflow-hidden rounded-2xl border bg-white p-5 transition-all duration-300 sm:p-6 ${
        isInitialSpotlight
          ? "vp-spotlight-box border-[#0066FF]/55 shadow-md"
          : "border-[#E6E4DC] shadow-xs"
      }`}
    >
      {/* 顶部聚光灯渐变光带 */}
      <div
        aria-hidden="true"
        className={`inset-x-0 top-0 h-1.5 transition-opacity duration-300 ${
          isInitialSpotlight
            ? "absolute bg-gradient-to-r from-[#0066FF] via-[#0891B2] to-[#10B981] opacity-100"
            : "absolute bg-gradient-to-r from-[#0066FF]/40 to-emerald-500/40 opacity-50"
        }`}
      />

      {/* Step 1 标题栏与重置操作 */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#0066FF] px-2.5 py-0.5 text-xs font-bold tracking-wide text-white shadow-2xs">
              <span>Step 1</span>
              <span>{isInquiry ? "· 阅读意图聚焦" : "· 互动处境锚定"}</span>
            </span>
            <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
              {isInquiry
                ? "先选你最想了解的意图方向，下方观点实时锁定"
                : "先回答你的现实处境，下方观点实时重排"}
            </h2>
            {dims.length < DIMENSIONS_8.length && (
              <span className="rounded-full border border-[#0066FF]/25 bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-medium text-[#0066FF]">
                {isInquiry
                  ? `已按本题聚焦为 ${dims.length} 维核心关注点`
                  : `已自动收敛为 ${dims.length} 维核心问题`}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            {isInquiry ? (
              <>
                可直接点选你关心的阅读视角，或在下方输入框<strong>写下你想了解的具体内容</strong>：
              </>
            ) : (
              <>
                可直接点选预设回答，或在下方输入框<strong>自行输入你的真实处境</strong>：
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#57534E]">
            {isInquiry ? "已选 " : "已答 "}
            <strong className="text-[#0066FF]">{selectedCount}</strong> / {dims.length} 维
          </span>
          <button
            type="button"
            onClick={onRandomIdentity}
            className="inline-flex items-center gap-1 rounded-lg border border-[#0066FF]/35 bg-[#EBF3FF]/80 px-3 py-1 text-xs font-medium text-[#0066FF] transition-colors hover:bg-[#0066FF] hover:text-white"
          >
            <span aria-hidden="true">🎲</span>
            <span>{isInquiry ? "随机视角" : "随机身份"}</span>
          </button>
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setManualShowAll(false);
                onManualShowAllChange?.(false);
                setDraftInputs({});
                setExpandedRawMap({});
                onReset();
              }}
              className="rounded-lg border border-[#E4E2D8] bg-white px-3 py-1 text-xs font-medium text-[#57534E] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              {isInquiry ? "重置所选意图" : "重置已选处境"}
            </button>
          )}
        </div>
      </div>

      {/* 阶段引导提示横幅 */}
      {selectedCount === 0 ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#0066FF]/30 bg-gradient-to-r from-[#EBF3FF] via-[#F4F9FF] to-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#1A1917] sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0066FF] text-[11px] font-bold text-white">
              1
            </span>
            <span>
              <strong>
                {isInquiry
                  ? "请先点选下方「焦点问题」或输入想看的角度"
                  : "请先回答下方「核心分歧」问题"}
              </strong>
              {stage2Dims.length > 0 && (
                <>
                  （点选或自行输入），完成后将自动跳出{" "}
                  <strong className="text-[#0066FF]">
                    {stage2Dims.length} {isInquiry ? "个更多关注角度" : "个推荐回答维度"}
                  </strong>
                </>
              )}
            </span>
          </div>
          <span className="hidden shrink-0 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#0066FF] shadow-2xs sm:inline">
            👇 从这里开始
          </span>
        </div>
      ) : allStage1Answered && showStage2 && stage2Dims.length > 0 && !allStage2Answered ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-300/80 bg-emerald-50/70 px-4 py-2.5 text-xs font-medium text-emerald-950 sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
              2
            </span>
            <span>
              ✨ 已解锁 <strong>{stage2Dims.length}</strong> 个「
              {isInquiry ? "更多视角" : "推荐回答"}」维度（已答{" "}
              <strong className="text-emerald-700">
                {answeredStage2Count}/{stage2Dims.length}
              </strong>
              ），全部答完后将自动跳转到 <strong>Step 2</strong>
            </span>
          </div>
          {onJumpToStep2 && (
            <button
              type="button"
              onClick={onJumpToStep2}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              <span>直接看观点分流 ↓</span>
            </button>
          )}
        </div>
      ) : null}

      {/* 自适应卡片网格：1 张时宽幅焦点大卡，2 张双列，3 张及以上三列 */}
      <div
        className={`mt-4 grid grid-cols-1 gap-3.5 ${
          isSingleFocus
            ? "mx-auto max-w-3xl"
            : visibleDims.length === 2
              ? "md:grid-cols-2"
              : "md:grid-cols-3"
        }`}
      >
        {visibleDims.map((dim, idx) => {
          const options = dimensionOptions[dim.id] ?? [];
          const isStage1 = stage1Set.has(dim.id);
          const isStage2 = stage2Set.has(dim.id);
          const activeValue = selectedConditions[dim.id];
          const customEntry = customSituations[dim.id];
          const isLoadingCustom = Boolean(loadingCustomDims[dim.id]);
          const isRawExpanded = Boolean(expandedRawMap[dim.id]);
          const allowCustomInput =
            Boolean(onSubmitCustomInput) && (isStage1 || isStage2 || Boolean(customEntry));
          const isAnswered = Boolean(activeValue || customEntry);
          const closestValues = customEntry?.closestOptionValues ?? [];

          return (
            <div
              key={dim.id}
              style={{ "--dim-idx": idx } as CSSProperties}
              className={`vp-dim-card-in flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                activeValue
                  ? "border-[#0066FF]/50 bg-[#F5F9FF] shadow-xs"
                  : customEntry
                    ? "border-emerald-300/80 bg-[#F9FDFB] shadow-xs"
                    : isStage1 && selectedCount === 0
                      ? "border-[#0066FF]/45 bg-gradient-to-b from-[#F8FBFF] to-white shadow-sm"
                      : isStage2
                        ? "border-emerald-200/90 bg-[#F9FDFB]"
                        : "border-[#EFECE4] bg-[#FAFAF7]"
              }`}
            >
              <div>
                {/* 维度标题与阶段标签 */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full shadow-2xs"
                      style={{ backgroundColor: dim.hex }}
                      aria-hidden="true"
                    />
                    <span
                      className={`font-bold text-[#1A1917] ${
                        isSingleFocus ? "text-sm sm:text-base" : "text-xs sm:text-sm"
                      }`}
                    >
                      {dim.name}
                    </span>
                  </div>

                  {customEntry ? (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {isInquiry ? "已定自定义意图" : "已填自定义 ✓"}
                    </span>
                  ) : activeValue ? (
                    <span className="rounded-full bg-[#0066FF] px-2 py-0.5 text-[10px] font-semibold text-white">
                      已选 ✓
                    </span>
                  ) : isStage1 ? (
                    <span className="rounded-full border border-[#0066FF]/30 bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0066FF]">
                      {isInquiry ? "🎯 核心焦点 · 必选" : "🔥 核心分歧 · 必答"}
                    </span>
                  ) : isStage2 ? (
                    <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      {isInquiry ? "✨ 更多视角" : "✨ 推荐回答"}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#8A867E]">
                      {isInquiry ? "补充关注点" : "补充问题"}
                    </span>
                  )}
                </div>

                {/* 第一顺位（存在自定义处境时置顶主体）：AI 极简条件总结卡 */}
                {customEntry && (
                  <div className="mt-3 rounded-xl border-2 border-emerald-300 bg-emerald-50/75 p-3 text-xs leading-relaxed text-[#1A1917] shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {customEntry.mode === "llm" ? "AI 提炼" : "本地整理"}
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRawMap((prev) => ({
                              ...prev,
                              [dim.id]: !prev[dim.id],
                            }))
                          }
                          className="text-[#57534E] hover:text-[#0066FF]"
                        >
                          {isRawExpanded ? "收起原输入" : "查看原输入"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClearCustomInput?.(dim.id);
                            setDraftInputs((prev) => ({ ...prev, [dim.id]: "" }));
                            setExpandedRawMap((prev) => ({ ...prev, [dim.id]: false }));
                          }}
                          className="font-medium text-[#6E6A63] hover:text-rose-600"
                        >
                          清除
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 break-words text-[13px] font-bold leading-snug text-emerald-950">
                      ✓ {customEntry.summary}
                    </p>
                    {isRawExpanded && (
                      <p className="mt-2 break-words border-t border-emerald-200 pt-1.5 text-[11px] text-[#57534E]">
                        原输入：{customEntry.rawInput}
                      </p>
                    )}
                  </div>
                )}

                {/* 预设回答按钮（无自定义时正常展示；存在自定义时退居第二顺位淡化对照层） */}
                {customEntry && (
                  <p className="mt-2.5 text-[11px] text-[#8A867E]">
                    预设对照（点击可改回预设）：
                  </p>
                )}
                <div
                  className={`${customEntry ? "mt-1.5" : "mt-3"} grid gap-2 ${
                    isSingleFocus
                      ? options.length >= 3
                        ? "grid-cols-1 sm:grid-cols-3"
                        : "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  {options.map((opt) => {
                    const isSelected = !customEntry && activeValue === opt.value;
                    const closestRank = customEntry ? closestValues.indexOf(opt.value) : -1;

                    const optionButtonClass = customEntry
                      ? closestRank === 0
                        ? "border-[#DFDCD2] bg-white text-[#1A1917] opacity-85 shadow-2xs hover:border-[#0066FF] hover:bg-[#F8FBFF] hover:opacity-100"
                        : closestRank === 1
                          ? "border-[#E6E4DC] bg-white text-[#44403C] opacity-75 hover:border-[#0066FF] hover:bg-[#F8FBFF] hover:opacity-100"
                          : "border-[#ECE9E0] bg-[#FAFAF7] text-[#57534E] opacity-40 hover:border-[#0066FF]/50 hover:bg-white hover:opacity-85"
                      : isSelected
                        ? "border-[#0066FF] bg-[#0066FF] font-semibold text-white shadow-xs"
                        : "border-[#DFDCD2] bg-white text-[#1A1917] shadow-2xs hover:-translate-y-0.5 hover:border-[#0066FF] hover:bg-[#F8FBFF] hover:shadow-xs";

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onToggleOption(dim.id, opt.value)}
                        aria-pressed={isSelected}
                        className={`group flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs leading-snug transition-all duration-150 ${optionButtonClass}`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isSelected
                                ? "border-white bg-white text-[#0066FF]"
                                : "border-[#C7C3B8] bg-white group-hover:border-[#0066FF]"
                            }`}
                          >
                            {isSelected && (
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            )}
                          </span>
                          <span className={isSingleFocus ? "sm:text-[13px]" : ""}>
                            {opt.label}
                          </span>
                        </div>
                        {closestRank === 0 && (
                          <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50/75 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                            最接近
                          </span>
                        )}
                        {closestRank === 1 && (
                          <span className="shrink-0 rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-medium text-[#6E6A63]">
                            较接近
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 第三顺位：底部轻量输入框 */}
              {allowCustomInput && (
                <div className="mt-3 border-t border-[#ECE9E0] pt-2.5">
                  <form
                    onSubmit={(e) => handleCustomFormSubmit(e, dim.id)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={draftInputs[dim.id] ?? ""}
                      disabled={isLoadingCustom}
                      onChange={(e) =>
                        setDraftInputs((prev) => ({
                          ...prev,
                          [dim.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        isInquiry
                          ? isAnswered && customEntry
                            ? "✍️ 可重新输入你想重点看的角度…"
                            : "✍️ 或写下你在这题最想了解的内容，回车确认…"
                          : isAnswered && customEntry
                            ? "✍️ 可重新输入补充你的处境…"
                            : "✍️ 或自行输入你的具体处境，回车确认…"
                      }
                      aria-label={`自行输入${dim.name}${isInquiry ? "阅读意图" : "处境回答"}`}
                      className="w-full flex-1 rounded-lg border border-[#E2DFD5] bg-white px-2.5 py-1.5 text-xs text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={isLoadingCustom || !(draftInputs[dim.id] ?? "").trim()}
                      className="shrink-0 rounded-lg bg-[#1A1917] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0066FF] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isLoadingCustom ? "AI 正在提炼…" : "填入"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部渐进控制条：阶段 2 展开后不再自动弹阶段 3，改为可选展开提示条 */}
      {showStage2 && stage3Dims.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-3.5">
          <span className="text-xs text-[#6E6A63]">
            {!showStage3
              ? answeredStage2
                ? `已完成主要筛选 · 还有 ${stage3Dims.length} 个补充问题可选填写`
                : `推荐回答可按需勾选；还有 ${stage3Dims.length} 个补充问题可选`
              : "已展开全部补充问题；再点一次已选项即可取消"}
          </span>
          {(!showStage3 || !answeredStage3) && (
            <button
              type="button"
              onClick={handleToggleManualShowAll}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF]"
            >
              <span>{showStage3 ? "收起补充问题 ↑" : "展开补充问题 ↓"}</span>
            </button>
          )}
        </div>
      ) : (hiddenCount > 0 || (manualShowAll && stage2Dims.length > 0 && !answeredStage1 && !answeredStage2)) ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-3.5">
          <span className="text-xs text-[#8A867E]">
            {hiddenCount > 0
              ? `回答上方核心问题将自动展开推荐维度（尚有 ${hiddenCount} 个维度暂收起）`
              : "已展开全部维度；再点一次已选项即可取消"}
          </span>
          <button
            type="button"
            onClick={handleToggleManualShowAll}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF]"
          >
            <span>
              {manualShowAll
                ? "收起更多问题 ↑"
                : `手动展开其余 ${hiddenCount} 个问题 ↓`}
            </span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
