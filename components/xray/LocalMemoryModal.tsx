"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/i18n";
import {
  clearTopicMemory,
  getImportOnExampleDefault,
  LOCAL_MEMORY_UPDATED_EVENT,
  listTopicMemoryEntries,
  regenerateTopicMemoryFromArchives,
  saveManualTopicMemory,
  setImportOnExampleDefault,
  type ResolvedMemoryTopic,
} from "./local-memory-store";
import { XRAY_ARCHIVES_UPDATED_EVENT } from "./xray-archive-store";

export interface LocalMemoryModalProps {
  open: boolean;
  onClose: () => void;
  activeTopicTitle?: string;
  activeTopicId?: string;
}

export function LocalMemoryModal({
  open,
  onClose,
  activeTopicTitle,
  activeTopicId,
}: LocalMemoryModalProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [entries, setEntries] = useState<ReturnType<typeof listTopicMemoryEntries>>([]);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [draftText, setDraftText] = useState("");
  const [importOnExample, setImportOnExample] = useState(true);
  const [showIntro, setShowIntro] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved">("idle");

  useEffect(() => {
    if (!open) return;
    setShowIntro(false);

    const refresh = (preferActive = false) => {
      const nextEntries = listTopicMemoryEntries({
        activeTitle: activeTopicTitle,
        activeId: activeTopicId,
        isEn,
      });
      setEntries(nextEntries);
      setImportOnExample(getImportOnExampleDefault());

      const activeEntry = nextEntries.find((e) => e.isActive) ?? nextEntries[0];
      const nextKey =
        !preferActive && selectedKey && nextEntries.some((e) => e.topic.topicKey === selectedKey)
          ? selectedKey
          : activeEntry?.topic.topicKey ?? "";

      if (nextKey) {
        setSelectedKey(nextKey);
        const picked = nextEntries.find((e) => e.topic.topicKey === nextKey);
        setDraftText(picked?.memory?.noteText ?? picked?.derivedPreview ?? "");
      }
    };

    refresh(true);

    const onSync = () => refresh(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        onClose();
      }
    };

    window.addEventListener(LOCAL_MEMORY_UPDATED_EVENT, onSync);
    window.addEventListener(XRAY_ARCHIVES_UPDATED_EVENT, onSync);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(LOCAL_MEMORY_UPDATED_EVENT, onSync);
      window.removeEventListener(XRAY_ARCHIVES_UPDATED_EVENT, onSync);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, activeTopicTitle, activeTopicId, isEn, onClose]);

  if (!open || typeof document === "undefined") return null;

  const currentEntry = entries.find((e) => e.topic.topicKey === selectedKey) ?? entries[0];
  const currentTopic: ResolvedMemoryTopic | null = currentEntry?.topic ?? null;
  const savedMemory = currentEntry?.memory ?? null;
  const derivedPreview = currentEntry?.derivedPreview ?? "";
  const isDirty = draftText.trim() !== (savedMemory?.noteText ?? derivedPreview).trim();

  function handleSelectTopic(topicKey: string) {
    setSelectedKey(topicKey);
    const picked = entries.find((e) => e.topic.topicKey === topicKey);
    setDraftText(picked?.memory?.noteText ?? picked?.derivedPreview ?? "");
    setSaveFeedback("idle");
  }

  function handleSaveManual() {
    if (!currentTopic) return;
    saveManualTopicMemory({ topic: currentTopic, noteText: draftText });
    setSaveFeedback("saved");
    window.setTimeout(() => setSaveFeedback("idle"), 1800);
  }

  function handleResetFromArchives() {
    if (!currentTopic) return;
    const regenerated = regenerateTopicMemoryFromArchives(currentTopic, isEn);
    setDraftText(regenerated?.noteText ?? "");
    setSaveFeedback("saved");
    window.setTimeout(() => setSaveFeedback("idle"), 1500);
  }

  function handleClearCurrent() {
    if (!currentTopic) return;
    clearTopicMemory(currentTopic.topicKey);
    setDraftText("");
    setSaveFeedback("idle");
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-memory-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B1120]/55 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DFDDD3] bg-[#FAFAF7] shadow-2xl dark:border-slate-700/80 dark:bg-[#0f172a]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 极简头部 */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E8E6DF] px-5 py-3.5 dark:border-slate-800">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2
              id="local-memory-modal-title"
              className="text-base font-extrabold tracking-tight text-[#1A1917] dark:text-slate-100"
            >
              {isEn ? "What we remember" : "我们对你的记忆是什么"}
            </h2>
            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {isEn ? "Local only" : "仅存本地"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close" : "关闭弹窗"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DFDDD3] bg-white text-sm font-bold text-[#6E6A63] transition-colors hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            ×
          </button>
        </div>

        {/* 主内容滚动区 */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {/* 默认折叠的极简说明 */}
          <div className="rounded-2xl border border-[#E6E4DC] bg-white/85 px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-slate-900/75">
            <button
              type="button"
              aria-expanded={showIntro}
              onClick={() => setShowIntro((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[#1A1917] dark:text-slate-100"
            >
              <span className="truncate">
                {isEn
                  ? "How memory works: browser-only · per question"
                  : "记忆说明：只存本机 · 按题隔离（筛选与推演通用）"}
              </span>
              <span className="shrink-0 text-[11px] font-medium text-[#0066FF] dark:text-blue-400">
                {showIntro ? (isEn ? "Hide ▴" : "收起 ▴") : (isEn ? "Details ▾" : "展开说明 ▾")}
              </span>
            </button>

            {showIntro && (
              <ul className="mt-2 space-y-1 border-t border-[#ECE9E0] pt-2 text-[11.5px] leading-relaxed text-[#57534E] dark:border-slate-800 dark:text-slate-300">
                <li>
                  {isEn
                    ? "• Saved only in this browser; never uploaded and editable or clearable anytime."
                    : "• 仅保存在当前浏览器的本地存储，不上传长期档案，可随时修改或清空。"}
                </li>
                <li>
                  {isEn
                    ? "• Isolated per question (and close variants), shared between Filter and Rehearsal."
                    : "• 仅针对具体问题及其相似问法生效，并在「建议筛选」与「决策推演」间通用。"}
                </li>
                <li>
                  {isEn
                    ? "• Toggle below whether clicking an example auto-imports its saved memory."
                    : "• 下方开关决定点选示例时是否默认带入该题记忆。"}
                </li>
              </ul>
            )}
          </div>

          {/* 默认导入开关 */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#0066FF]/20 bg-[#0066FF]/[0.04] px-3.5 py-2.5 text-xs dark:border-blue-400/30 dark:bg-blue-500/10">
            <span className="font-semibold text-[#1A1917] dark:text-slate-100">
              {isEn ? "Auto-import saved memory when opening examples" : "点击示例时，默认导入该问题的本地记忆"}
            </span>
            <input
              type="checkbox"
              checked={importOnExample}
              onChange={(e) => {
                setImportOnExample(e.target.checked);
                setImportOnExampleDefault(e.target.checked);
              }}
              className="h-4 w-4 shrink-0 accent-[#0066FF]"
            />
          </label>

          {/* 按问题选择并手动编辑记忆文本 */}
          <div className="rounded-2xl border border-[#DFDDD3] bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900/90">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1A1917] dark:text-slate-100">
                {isEn ? "Edit local memory by question" : "按问题查看并修改记忆"}
              </span>
              {savedMemory?.userEdited && (
                <span className="rounded-full bg-[#0066FF]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#0066FF] dark:bg-blue-500/20 dark:text-blue-300">
                  {isEn ? "Manually edited" : "已手动保存"}
                </span>
              )}
            </div>

            {/* 问题标签切换栏 */}
            <div className="mt-2.5 flex flex-wrap gap-1.5" role="tablist" aria-label={isEn ? "Question topics" : "选择具体问题"}>
              {entries.map((entry) => {
                const selected = entry.topic.topicKey === currentTopic?.topicKey;
                const hasContent = Boolean(entry.memory?.noteText || entry.derivedPreview);
                return (
                  <button
                    key={entry.topic.topicKey}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSelectTopic(entry.topic.topicKey)}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      selected
                        ? "border-[#0066FF] bg-[#0066FF] text-white"
                        : "border-[#E4E2D8] bg-[#FAFAF7] text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        hasContent
                          ? selected
                            ? "bg-white"
                            : "bg-emerald-500"
                          : selected
                            ? "bg-white/50"
                            : "bg-slate-300 dark:bg-slate-600"
                      }`}
                    />
                    <span className="truncate max-w-[200px]">
                      {isEn ? entry.topic.titleEn : entry.topic.titleZh}
                    </span>
                    {entry.isActive && (
                      <span className="shrink-0 opacity-85">
                        {isEn ? "(current)" : "(当前)"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {currentTopic && (
              <p className="mt-2 text-[11px] text-[#6E6A63] dark:text-slate-400">
                {isEn ? currentTopic.derivativeHintEn : currentTopic.derivativeHintZh}
              </p>
            )}

            <textarea
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value.slice(0, 1000));
                if (saveFeedback !== "idle") setSaveFeedback("idle");
              }}
              rows={4}
              maxLength={1000}
              aria-label={isEn ? "Local memory text for this question" : "该问题的本地记忆内容"}
              placeholder={
                isEn
                  ? "Add facts about your situation for this question (device-only, shared across tools)."
                  : "写下针对该问题的实际情况或约束（仅存本机，筛选与推演通用）。"
              }
              className="mt-2.5 w-full resize-y rounded-2xl border border-[#DFDDD3] bg-[#FAFAF7] px-3.5 py-2.5 text-xs leading-relaxed text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none focus:ring-2 focus:ring-[#0066FF]/15 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100"
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveManual}
                  disabled={!currentTopic || (!isDirty && Boolean(savedMemory))}
                  className="inline-flex items-center rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0052CC] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {saveFeedback === "saved"
                    ? (isEn ? "Saved locally ✓" : "已保存到本地 ✓")
                    : (isEn ? "Save memory" : "保存本地记忆")}
                </button>

                {derivedPreview && (savedMemory?.userEdited || draftText.trim() !== derivedPreview.trim()) && (
                  <button
                    type="button"
                    onClick={handleResetFromArchives}
                    className="inline-flex items-center rounded-full border border-[#DFDDD3] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {isEn ? "Sync from filter/rehearsal" : "↻ 按最新筛选/推演记录整理"}
                  </button>
                )}

                {(savedMemory || draftText.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={handleClearCurrent}
                    className="inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/5 px-3 py-1.5 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-500/15 dark:text-rose-400"
                  >
                    {isEn ? "Clear this memory" : "清空此题记忆"}
                  </button>
                )}
              </div>

              <span className="text-[11px] tabular-nums text-[#8A867E]">
                {draftText.length}/1000
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
