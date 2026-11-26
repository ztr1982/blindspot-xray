"use client";

import React, { useState } from "react";
import { copyTextToClipboard } from "@/components/clipboard";
import { useLocale } from "@/components/i18n";
import type { XRayBlindSpot } from "./xray-types";

interface BlindSpotPRPanelProps {
  questionUrl: string;
  blindSpots: XRayBlindSpot[];
  sampleCount?: number;
}

function formatCompactSpotTitle(title: string): string {
  return title
    .trim()
    .replace(/还需要更多说明$/, "")
    .replace(/\s+needs more context$/i, "")
    .trim();
}

export function BlindSpotPRPanel({
  questionUrl,
  blindSpots,
  sampleCount = 8,
}: BlindSpotPRPanelProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function handleCopy(key: string, text: string) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2400);
    }
  }

  if (!blindSpots.length) return null;

  return (
    <section
      aria-labelledby="xray-blindspot-heading"
      className="rounded-3xl border border-[#E4E2D8] bg-white p-4 shadow-xs sm:p-5"
    >
      {/* 顶部单行紧凑栏（全区仅写 1 次合规边界与 1 个知乎总外链） */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-blindspot-heading"
            className="text-base font-bold tracking-tight text-[#1A1917]"
          >
            {isEn
              ? `${blindSpots.length} conditions to double-check`
              : `还需核对的 ${blindSpots.length} 个条件`}
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            {isEn
              ? `Uncovered in these ${sampleCount} summaries (answers may still discuss them)—copy a follow-up to verify on Zhihu`
              : `以下条件在这 ${sampleCount} 篇摘要中未覆盖（不代表原回答未讨论），可复制追问去知乎核对`}
          </p>
        </div>
        <a
          href={questionUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-xs font-semibold text-[#0066FF] underline-offset-4 hover:underline"
        >
          {isEn ? "Verify on Zhihu ↗" : "去知乎核对 ↗"}
        </a>
      </div>

      {/* 3 张紧凑轻卡：仅保留 2 行（条件名 + 未覆盖计数微标 / 轻量追问复制按钮） */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
        {blindSpots.map((spot) => {
          const followUpKey = `followup:${spot.id}`;
          const copiedFollowUp = copiedKey === followUpKey;
          const compactTitle = formatCompactSpotTitle(spot.title);

          return (
            <article
              key={spot.id}
              className="flex flex-col justify-between rounded-2xl border border-amber-300/60 bg-[#FFFDF7] p-3.5 transition-colors hover:border-amber-400"
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  title={compactTitle}
                  className="truncate text-sm font-bold text-[#1A1917]"
                >
                  {compactTitle}
                </h3>
                <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
                  {isEn
                    ? `${spot.missingCount}/${spot.totalCount} missing`
                    : `${spot.missingCount}/${spot.totalCount} 未覆盖`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(followUpKey, spot.followUpTemplate)}
                className={`mt-3 w-full rounded-xl px-3 py-2 text-center text-xs font-semibold transition-colors ${
                  copiedFollowUp
                    ? "bg-emerald-600 text-white"
                    : "bg-[#0066FF]/10 text-[#0066FF] hover:bg-[#0066FF] hover:text-white"
                }`}
              >
                {copiedFollowUp
                  ? isEn
                    ? "✓ Copied—paste on Zhihu"
                    : "✓ 已复制，去知乎粘贴"
                  : isEn
                    ? "Copy follow-up for Zhihu ↗"
                    : "复制追问去知乎问 ↗"}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
