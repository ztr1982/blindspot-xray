"use client";

import { useState } from "react";
import {
  DIMENSION_META,
  DIMENSIONS_8,
  DimensionId,
  DimensionOption,
} from "@/components/prism-constants";

interface DimensionSelectorProps {
  topDivergence: DimensionId[];
  dimensionOptions: Record<DimensionId, DimensionOption[]>;
  selectedConditions: Partial<Record<DimensionId, string>>;
  onToggleOption: (dimension: DimensionId, value: string) => void;
  onRandomIdentity: () => void;
  onReset: () => void;
}

export function DimensionSelector({
  topDivergence,
  dimensionOptions,
  selectedConditions,
  onToggleOption,
  onRandomIdentity,
  onReset,
}: DimensionSelectorProps) {
  const [showAll, setShowAll] = useState(false);

  const primarySet = new Set(topDivergence);
  const primaryDims = topDivergence
    .map((id) => DIMENSION_META[id])
    .filter(Boolean);
  const secondaryDims = DIMENSIONS_8.filter((dim) => !primarySet.has(dim.id));
  const selectedSecondaryDims = secondaryDims.filter((dim) =>
    Boolean(selectedConditions[dim.id])
  );
  const hiddenSecondaryCount = secondaryDims.length - selectedSecondaryDims.length;

  const visibleDims = showAll
    ? [...primaryDims, ...secondaryDims]
    : [...primaryDims, ...selectedSecondaryDims];
  const selectedCount = Object.keys(selectedConditions).length;

  return (
    <section
      aria-label="Step 1：先锚定你的现实处境"
      className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
    >
      {/* Step 1 标题栏与重置操作 */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-[#0066FF] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
              Step 1
            </span>
            <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
              先勾选你的现实处境
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
<<<<<<< HEAD
            先勾选符合你当下处境的选项，看看哪些回答提到的前提与你相符。
=======
            点选 1～3 个最像你当下的选项，下方回答立刻重排：
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
          </p>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <span className="rounded-full border border-[#E6E4DC] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#57534E]">
            已选 <strong className="text-[#0066FF]">{selectedCount}</strong> / 8 维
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
              onClick={onReset}
              className="rounded-lg border border-[#E4E2D8] bg-white px-3 py-1 text-xs font-medium text-[#57534E] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              重置已选处境
            </button>
          )}
        </div>
      </div>

      {/* 横向三列二选一卡片网格 */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {visibleDims.map((dim) => {
          const options = dimensionOptions[dim.id] ?? [];
          const isPrimary = primarySet.has(dim.id);
          const activeValue = selectedConditions[dim.id];

          return (
            <div
              key={dim.id}
              className={`rounded-xl border p-3.5 transition-colors ${
                activeValue
                  ? "border-[#0066FF]/40 bg-[#F8FBFF]"
                  : "border-[#EFECE4] bg-[#FAFAF7]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: dim.hex }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[#1A1917]">
                    {dim.name}
                  </span>
                </div>
                {activeValue ? (
                  <span className="rounded bg-[#0066FF] px-1.5 py-0.5 text-[10px] font-medium text-white">
                    已选
                  </span>
                ) : isPrimary ? (
                  <span className="rounded bg-[#EBF3FF] px-1.5 py-0.5 text-[10px] font-medium text-[#0066FF]">
                    核心分歧
                  </span>
                ) : (
                  <span className="text-[10px] text-[#8A867E]">补充维度</span>
                )}
              </div>

              <div className="mt-2.5 flex flex-col gap-1.5">
                {options.map((opt) => {
                  const isSelected = activeValue === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onToggleOption(dim.id, opt.value)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs leading-snug transition-all ${
                        isSelected
                          ? "border-[#0066FF] bg-[#0066FF] font-medium text-white shadow-xs"
                          : "border-[#E2DFD5] bg-white text-[#44403C] hover:border-[#0066FF]/50 hover:bg-[#F8FBFF]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && (
                        <span className="shrink-0 text-[11px]" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 展开其余维度 */}
      {(hiddenSecondaryCount > 0 || showAll) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-3.5">
          <span className="text-xs text-[#8A867E]">
            再点一次即可取消；本地秒算，不调模型
          </span>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF]"
          >
            <span>
              {showAll
                ? `收起其余 ${hiddenSecondaryCount} 个未选维度`
                : `展开其余 ${hiddenSecondaryCount} 个维度（共 8 维）`}
            </span>
            <span aria-hidden="true">{showAll ? "↑" : "↓"}</span>
          </button>
        </div>
      )}
    </section>
  );
}
