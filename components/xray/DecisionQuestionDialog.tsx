"use client";

import { useEffect, useId, useRef } from "react";
import { useLocale } from "@/components/i18n";
import { InlineAiWait } from "./InlineAiWait";

interface DecisionQuestionDialogProps {
  query: string;
  reason: string;
  question: string;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function DecisionQuestionDialog({
  query,
  reason,
  question,
  pending,
  onConfirm,
  onClose,
}: DecisionQuestionDialogProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const panelRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const reasonId = useId();

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    confirmRef.current?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex="0"]',
      );
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#141311]/60 px-4 py-6 backdrop-blur-sm">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={reasonId}
        className="my-auto max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E8E6DF] bg-[#FAFAF7] p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0066FF]">
              {isEn ? "Reframed for side-by-side comparison" : "换成更便于比较做法的问题"}
            </p>
            <h2
              id={titleId}
              className="mt-2 text-xl font-extrabold leading-snug text-[#1A1917]"
            >
              {isEn ? "Build the sandbox with this question?" : "用这个问题生成沙盘？"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close suggestion dialog" : "关闭问题建议"}
            className="rounded-full border border-[#DFDDD3] bg-white px-3 py-1 text-lg text-[#57534E]"
          >
            ×
          </button>
        </div>
        <p className="mt-4 break-words text-sm leading-6 text-[#6E6A63]">
          {isEn ? "Original: " : "原问题："}
          {query}
        </p>
        <div className="mt-4 rounded-2xl border border-[#0066FF]/25 bg-[#EBF3FF]/70 p-5">
          <p className="text-xs font-medium text-[#0066FF]">
            {isEn ? "Suggested question" : "建议分析的问题"}
          </p>
          <p className="mt-2 break-words text-xl font-bold leading-8 text-[#1A1917]">
            {question}
          </p>
        </div>
        <p id={reasonId} className="mt-3 text-sm leading-6 text-[#6E6A63]">
          {reason}
        </p>
        <button
          ref={confirmRef}
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className="mt-5 w-full rounded-xl bg-[#0066FF] px-5 py-3 text-sm font-bold text-white hover:bg-[#0052CC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
        >
          {pending
            ? (
                <InlineAiWait label={isEn ? "Opening…" : "正在打开…"} />
              )
            : isEn
              ? "Build sandbox with this question →"
              : "按这个问题生成沙盘 →"}
        </button>
        <p className="mt-3 text-xs leading-6 text-[#8A867E]">
          {isEn
            ? "Confirms fetching public Zhihu summaries to build the quadrant map and condition table."
            : "确认后检索知乎摘要，生成对应的沙盘图和条件对照表。"}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 text-sm font-medium text-[#6E6A63] underline underline-offset-4"
        >
          {isEn ? "Not now" : "暂不转换"}
        </button>
      </div>
    </div>
  );
}
