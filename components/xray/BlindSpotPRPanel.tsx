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
      className="xr-panel rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            id="xray-blindspot-heading"
            className="xr-ink text-xs font-bold tracking-tight sm:text-sm"
          >
            {isEn
              ? `${blindSpots.length} conditions to verify`
              : `还需核对的 ${blindSpots.length} 个条件`}
          </h2>
          <p className="xr-ink-3 text-[11px]">
            {isEn
              ? `No verifiable prerequisite extracted from some of these ${sampleCount} sources. This does not mean they never discuss it.`
              : `在这 ${sampleCount} 个来源中，部分尚未抽取到该项可核验前提，不代表摘要未提及。点胶囊复制追问。`}
          </p>
        </div>

        <a
          href={questionUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="xr-accent-ink shrink-0 text-[11px] font-semibold underline-offset-4 hover:underline"
        >
          {isEn ? "Verify on Zhihu ↗" : "去知乎核对 ↗"}
        </a>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {blindSpots.map((spot) => {
          const followUpKey = `followup:${spot.id}`;
          const copiedFollowUp = copiedKey === followUpKey;
          const compactTitle = formatCompactSpotTitle(spot.title);

          return (
            <button
              key={spot.id}
              type="button"
              title={compactTitle}
              onClick={() => handleCopy(followUpKey, spot.followUpTemplate)}
              className={`inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-all ${
                copiedFollowUp
                  ? "xr-btn-fit font-semibold"
                  : "xr-blindspot-chip"
              }`}
            >
              {copiedFollowUp ? (
                <span className="truncate">
                  ✓ {compactTitle} ·{" "}
                  {isEn ? "Copied for Zhihu" : "已复制，去知乎粘贴"}
                </span>
              ) : (
                <>
                  <span className="xr-ink max-w-[200px] truncate font-semibold">
                    {compactTitle}
                  </span>
                  <span className="xr-pill-warn shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                    {spot.missingCount}/{spot.totalCount}
                  </span>
                  <span className="xr-accent-ink shrink-0 text-[11px] font-semibold">
                    {isEn ? "Copy ↗" : "复制追问 ↗"}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
