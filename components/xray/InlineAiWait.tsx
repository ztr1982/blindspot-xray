"use client";

import React from "react";

/** 建议筛选侧触发 AI 推理（如问看山、转沙盘）的紧凑内联等待动效（尊重 reduced-motion）。 */
export function InlineAiWait({ label }: { label: string }) {
  const clean = label.replace(/[…\.]+$/u, "");
  return (
    <span className="inline-flex items-center justify-center gap-1.5">
      <svg
        className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.9" />
        <path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
      <span>{clean}</span>
      <span className="inline-flex items-end gap-[2.5px] pl-0.5" aria-hidden="true">
        <span className="h-[3px] w-[3px] rounded-full bg-current animate-bounce motion-reduce:animate-none [animation-duration:1.1s]" />
        <span className="h-[3px] w-[3px] rounded-full bg-current animate-bounce motion-reduce:animate-none [animation-delay:160ms] [animation-duration:1.1s]" />
        <span className="h-[3px] w-[3px] rounded-full bg-current animate-bounce motion-reduce:animate-none [animation-delay:320ms] [animation-duration:1.1s]" />
      </span>
    </span>
  );
}
