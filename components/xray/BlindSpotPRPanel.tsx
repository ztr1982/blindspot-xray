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
      }, 2600);
    }
  }

  if (!blindSpots.length) return null;

  return (
    <section
      aria-labelledby="xray-blindspot-heading"
      className="rounded-3xl border border-[#E4E2D8] bg-white p-5 shadow-xs sm:p-7"
    >
      {/* 直白标题与副标题 */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-blindspot-heading"
            className="text-lg font-bold tracking-tight text-[#1A1917] sm:text-xl"
          >
            {isEn
              ? `${blindSpots.length} conditions still worth double-checking`
              : `还需进一步核对的 ${blindSpots.length} 个条件`}
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            {isEn
              ? `These ${sampleCount} summaries left gaps on the conditions below—bring a follow-up question back to Zhihu to verify.`
              : `本批 ${sampleCount} 条摘要的条件信息仍有缺口，可以带着问题回知乎进一步核对`}
          </p>
        </div>
        <a
          href={questionUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-xs font-semibold text-[#0066FF] underline-offset-4 hover:underline"
        >
          {isEn ? "Verify on Zhihu ↗" : "去知乎核对来源 ↗"}
        </a>
      </div>

      {/* 盲区卡片列表：每卡只留 1 主按钮 + 1 轻文字链 */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {blindSpots.map((spot) => {
          const pct = Math.round((spot.missingCount / Math.max(spot.totalCount, 1)) * 100);
          const followUpKey = `followup:${spot.id}`;
          const creatorKey = `creator:${spot.id}`;
          const copiedFollowUp = copiedKey === followUpKey;
          const copiedCreator = copiedKey === creatorKey;

          return (
            <article
              key={spot.id}
              className="flex flex-col justify-between rounded-2xl border border-amber-300/60 bg-[#FFFDF7] p-4 transition-colors hover:border-amber-400"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    {isEn
                      ? `${spot.missingCount}/${spot.totalCount} summaries missing context`
                      : `${spot.missingCount}/${spot.totalCount} 条摘要待补充条件`}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/60">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <h3 className="mt-3 text-sm font-bold leading-snug text-[#1A1917]">
                  {spot.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{spot.detail}</p>
              </div>

              {/* 精简按钮：1 枚清晰主按钮 + 1 条轻文字链（纯手动复制，绝不代发） */}
              <div className="mt-4 space-y-2.5 border-t border-amber-200/70 pt-3.5">
                <button
                  type="button"
                  onClick={() => handleCopy(followUpKey, spot.followUpTemplate)}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-center text-xs font-semibold transition-colors ${
                    copiedFollowUp
                      ? "bg-emerald-600 text-white"
                      : "bg-[#0066FF] text-white hover:bg-[#0052CC]"
                  }`}
                >
                  {copiedFollowUp
                    ? isEn
                      ? "✓ Copied—paste it in Zhihu comments"
                      : "✓ 已复制问题，去知乎评论区粘贴吧"
                    : isEn
                      ? "Copy follow-up for Zhihu comments ↗"
                      : "复制问题，去知乎评论区问 ↗"}
                </button>

                <div className="flex items-center justify-between gap-2 px-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleCopy(creatorKey, spot.creatorPromptTemplate)}
                    className={`font-medium underline-offset-4 transition-colors hover:underline ${
                      copiedCreator
                        ? "text-emerald-700"
                        : "text-[#6E6A63] hover:text-[#1A1917]"
                    }`}
                  >
                    {copiedCreator
                      ? isEn
                        ? "✓ Prompt copied"
                        : "✓ 已复制创作选题"
                      : isEn
                        ? "Copy as writing prompt"
                        : "作为创作选题复制"}
                  </button>
                  <a
                    href={questionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0066FF] underline-offset-4 hover:underline"
                  >
                    {isEn ? "Open source ↗" : "查看知乎来源 ↗"}
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
