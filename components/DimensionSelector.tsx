"use client";

import { CSSProperties, FormEvent, useState } from "react";
import {
  DIMENSIONS_8,
  DimensionId,
  DimensionMeta,
  DimensionOption,
} from "@/components/prism-constants";

interface DimensionSelectorProps {
  topDivergence: DimensionId[];
  dimensionOptions: Record<DimensionId, DimensionOption[]>;
  selectedConditions: Partial<Record<DimensionId, string>>;
  customLabels?: Partial<Record<DimensionId, string>>;
  activeDimensions?: DimensionMeta[];
  coveredDimensionIds?: DimensionId[];
  onToggleOption: (dimension: DimensionId, value: string) => void;
  onSubmitCustomInput?: (dimension: DimensionId, rawText: string) => void;
  onRandomIdentity: () => void;
  onReset: () => void;
}

export function DimensionSelector({
  topDivergence,
  dimensionOptions,
  selectedConditions,
  customLabels = {},
  activeDimensions = DIMENSIONS_8,
  coveredDimensionIds = [],
  onToggleOption,
  onSubmitCustomInput,
  onRandomIdentity,
  onReset,
}: DimensionSelectorProps) {
  const [manualShowAll, setManualShowAll] = useState(false);
  const [draftInputs, setDraftInputs] = useState<Partial<Record<DimensionId, string>>>({});

  const dims = activeDimensions.length > 0 ? activeDimensions : DIMENSIONS_8;
  const activeSet = new Set(dims.map((d) => d.id));
  const coveredSet = new Set(coveredDimensionIds);
  const primarySet = new Set(topDivergence.filter((id) => activeSet.has(id)));

  // 第 1 阶段：核心分歧维度（至少 1 个）
  const stage1Dims = dims.filter((d) => primarySet.has(d.id));
  const effectiveStage1 = stage1Dims.length > 0 ? stage1Dims : [dims[0]];
  const stage1Set = new Set(effectiveStage1.map((d) => d.id));

  // 其余维度：优先把有回答覆盖（count > 0）的维度排在前面
  const restDims = dims
    .filter((d) => !stage1Set.has(d.id))
    .sort((a, b) => {
      const aCov = coveredSet.has(a.id) ? 1 : 0;
      const bCov = coveredSet.has(b.id) ? 1 : 0;
      return bCov - aCov;
    });

  // 第 2 阶段：跳出 2～3 个「推荐回答」维度
  const stage2TargetCount = restDims.length >= 4 ? 3 : Math.min(2, restDims.length);
  const stage2Dims = restDims.slice(0, stage2TargetCount);
  const stage2Set = new Set(stage2Dims.map((d) => d.id));

  // 第 3 阶段：剩余所有问题
  const stage3Dims = restDims.slice(stage2TargetCount);

  const answeredStage1 = effectiveStage1.some((d) => Boolean(selectedConditions[d.id]));
  const answeredStage2 = stage2Dims.some((d) => Boolean(selectedConditions[d.id]));
  const answeredStage3 = stage3Dims.some((d) => Boolean(selectedConditions[d.id]));

  // 自动渐进解锁：答完阶段1 → 自动跳出阶段2（推荐回答）；再答阶段2 → 自动跳出阶段3（剩余问题）
  const showStage2 =
    manualShowAll || answeredStage1 || answeredStage2 || answeredStage3;
  const showStage3 =
    manualShowAll || (answeredStage1 && answeredStage2) || answeredStage3;

  const visibleDims = [
    ...effectiveStage1,
    ...(showStage2 ? stage2Dims : []),
    ...(showStage3 ? stage3Dims : []),
  ];

  const hiddenCount = dims.length - visibleDims.length;
  const selectedCount = Object.keys(selectedConditions).length;
  const isInitialSpotlight = selectedCount === 0 && !manualShowAll;
  const isSingleFocus = visibleDims.length === 1;

  function handleCustomFormSubmit(e: FormEvent<HTMLFormElement>, dimId: DimensionId) {
    e.preventDefault();
    const raw = (draftInputs[dimId] ?? "").trim();
    if (!raw || !onSubmitCustomInput) return;
    onSubmitCustomInput(dimId, raw);
  }

  return (
    <section
      aria-label="Step 1：先锚定你的现实处境"
      className={`vp-enter-step-1 relative overflow-hidden rounded-2xl border bg-white p-5 transition-all duration-300 sm:p-6 ${
        isInitialSpotlight
          ? "vp-spotlight-box border-[#0066FF]/55 shadow-md"
          : "border-[#E6E4DC] shadow-xs"
      }`}
    >
      {/* 顶部聚光灯渐变光带（未答题时醒目高亮，第一时间抓住视线） */}
      <div
        aria-hidden="true"
        className={` inset-x-0 top-0 h-1.5 transition-opacity duration-300 ${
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
              <span>· 互动处境锚定</span>
            </span>
            <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
              先回答你的现实处境，下方观点实时重排
            </h2>
            {dims.length < DIMENSIONS_8.length && (
              <span className="rounded-full border border-[#0066FF]/25 bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-medium text-[#0066FF]">
                已自动收敛为 {dims.length} 维核心问题
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            可直接点选预设回答，或在下方输入框<strong>自行输入你的真实处境</strong>：
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#57534E]">
            已答 <strong className="text-[#0066FF]">{selectedCount}</strong> / {dims.length} 维
          </span>
          <button
            type="button"
            onClick={onRandomIdentity}
            className="inline-flex items-center gap-1 rounded-lg border border-[#0066FF]/35 bg-[#EBF3FF]/80 px-3 py-1 text-xs font-medium text-[#0066FF] transition-colors hover:bg-[#0066FF] hover:text-white"
          >
            <span aria-hidden="true">🎲</span>
            <span>随机身份</span>
          </button>
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setManualShowAll(false);
                setDraftInputs({});
                onReset();
              }}
              className="rounded-lg border border-[#E4E2D8] bg-white px-3 py-1 text-xs font-medium text-[#57534E] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              重置已选处境
            </button>
          )}
        </div>
      </div>

      {/* 阶段引导提示横幅：未答时强聚光引导 → 答完第1题提示跳出推荐回答 → 展开全部 */}
      {selectedCount === 0 ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#0066FF]/30 bg-gradient-to-r from-[#EBF3FF] via-[#F4F9FF] to-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#1A1917] sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0066FF] text-[11px] font-bold text-white">
              1
            </span>
            <span>
              <strong>请先回答下方「核心分歧」问题</strong>（点选或自行输入），完成后将自动跳出{" "}
              <strong className="text-[#0066FF]">{stage2Dims.length} 个推荐回答维度</strong>
            </span>
          </div>
          <span className="hidden shrink-0 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#0066FF] shadow-2xs sm:inline">
            👇 从这里开始
          </span>
        </div>
      ) : showStage2 && !showStage3 && stage3Dims.length > 0 ? (
        <div
          role="status"
          className="vp-conflict-reveal mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2 text-xs text-emerald-950"
        >
          <span>
            ✨ <strong>已解锁 {stage2Dims.length} 个「推荐回答」问题！</strong>
            继续作答任一推荐问题，将自动跳出剩余 {stage3Dims.length} 个补充问题。
          </span>
          <button
            type="button"
            onClick={() => setManualShowAll(true)}
            className="font-semibold text-[#0066FF] hover:underline"
          >
            直接展开全部 →
          </button>
        </div>
      ) : null}

      {/* 自适应卡片网格：1 张时宽幅焦点大卡（告别右侧留白），2 张双列，3 张及以上三列 */}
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
          const customText = customLabels[dim.id];
          const allowCustomInput = Boolean(onSubmitCustomInput) && (isStage1 || isStage2);

          return (
            <div
              key={dim.id}
              style={{ "--dim-idx": idx } as CSSProperties}
              className={`vp-dim-card-in flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                activeValue
                  ? "border-[#0066FF]/50 bg-[#F5F9FF] shadow-xs"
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

                  {activeValue ? (
                    <span className="rounded-full bg-[#0066FF] px-2 py-0.5 text-[10px] font-semibold text-white">
                      {customText ? "已填自定义处境 ✓" : "已选 ✓"}
                    </span>
                  ) : isStage1 ? (
                    <span className="rounded-full border border-[#0066FF]/30 bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0066FF]">
                      🔥 核心分歧 · 必答
                    </span>
                  ) : isStage2 ? (
                    <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      ✨ 推荐回答
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#8A867E]">补充问题</span>
                  )}
                </div>

                {/* 预设回答按钮（单卡焦点态在大屏下横向并排，带高对比单选圆环） */}
                <div
                  className={`mt-3 grid gap-2 ${
                    isSingleFocus ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {options.map((opt) => {
                    const isSelected = activeValue === opt.value && !customText;
                    const isMappedTarget = activeValue === opt.value && Boolean(customText);

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onToggleOption(dim.id, opt.value)}
                        aria-pressed={isSelected}
                        className={`group flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs leading-snug transition-all duration-150 ${
                          isSelected
                            ? "border-[#0066FF] bg-[#0066FF] font-semibold text-white shadow-xs"
                            : isMappedTarget
                              ? "border-[#0066FF]/50 bg-[#EBF3FF]/80 font-medium text-[#0066FF]"
                              : "border-[#DFDCD2] bg-white text-[#1A1917] shadow-2xs hover:-translate-y-0.5 hover:border-[#0066FF] hover:bg-[#F8FBFF] hover:shadow-xs"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isSelected
                                ? "border-white bg-white text-[#0066FF]"
                                : isMappedTarget
                                  ? "border-[#0066FF] bg-[#0066FF] text-white"
                                  : "border-[#C7C3B8] bg-white group-hover:border-[#0066FF]"
                            }`}
                          >
                            {(isSelected || isMappedTarget) && (
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            )}
                          </span>
                          <span className={isSingleFocus ? "sm:text-[13px]" : ""}>
                            {opt.label}
                          </span>
                        </div>
                        {isMappedTarget && (
                          <span className="shrink-0 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#0066FF]">
                            已匹配
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ✍️ 自由输入框（核心分歧与推荐回答均可由用户自行输入回答） */}
              {allowCustomInput && (
                <div className="mt-3 border-t border-[#ECE9E0] pt-2.5">
                  {customText && (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#0066FF]/25 bg-white px-2.5 py-1.5 text-[11px] text-[#1A1917]">
                      <span className="truncate">
                        ✍️ 你的回答：<strong className="text-[#0066FF]">{customText}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeValue) onToggleOption(dim.id, activeValue);
                          setDraftInputs((prev) => ({ ...prev, [dim.id]: "" }));
                        }}
                        className="shrink-0 text-[10px] text-[#8A867E] hover:text-rose-600"
                      >
                        清除
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleCustomFormSubmit(e, dim.id)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={draftInputs[dim.id] ?? ""}
                      onChange={(e) =>
                        setDraftInputs((prev) => ({
                          ...prev,
                          [dim.id]: e.target.value,
                        }))
                      }
                      placeholder="✍️ 或自行输入你的具体处境，回车确认…"
                      aria-label={`自行输入${dim.name}处境回答`}
                      className="w-full flex-1 rounded-lg border border-[#E2DFD5] bg-white px-2.5 py-1.5 text-xs text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!(draftInputs[dim.id] ?? "").trim()}
                      className="shrink-0 rounded-lg bg-[#1A1917] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0066FF] disabled:opacity-40"
                    >
                      填入
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部渐进控制条 */}
      {(hiddenCount > 0 || manualShowAll) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-3.5">
          <span className="text-xs text-[#8A867E]">
            {hiddenCount > 0
              ? `回答上方问题将自动跳出后续问题（尚有 ${hiddenCount} 个问题待展开）`
              : "已展开全部问题；再点一次已选项即可取消"}
          </span>
          <button
            type="button"
            onClick={() => setManualShowAll((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF]"
          >
            <span>
              {manualShowAll
                ? "收起未选补充问题 ↑"
                : `手动展开剩余 ${hiddenCount} 个问题 ↓`}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
