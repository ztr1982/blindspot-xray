"use client";

import React, { useState } from "react";
import { copyTextToClipboard } from "@/components/clipboard";
import type { XRayBlindSpot } from "./xray-types";

interface BlindSpotPRPanelProps {
  questionUrl: string;
  blindSpots: XRayBlindSpot[];
}

export function BlindSpotPRPanel({ questionUrl, blindSpots }: BlindSpotPRPanelProps) {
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

  return (
    <section
      aria-labelledby="xray-blindspot-heading"
      className="rounded-3xl border border-[#E4E2D8] bg-white p-5 shadow-xs sm:p-7"
    >
      {/* 顶部醒目「AI 禁言协议」声明栏 */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#0F172A]/15 bg-[#0F172A] px-4 py-3.5 text-slate-100 sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-sky-400/20 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300 sm:mt-0">
            AI 禁言协议
          </span>
          <p className="text-xs font-medium leading-relaxed text-slate-100 sm:text-[13px]">
            本工具不输出任何一句 AI 总结或是非裁决，只呈现前提冲突与统计盲区。
          </p>
        </div>
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-slate-400">
          ACT 03 · 社区盲区 PR
        </span>
      </div>

      {/* 标题与说明 */}
      <div className="mt-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            id="xray-blindspot-heading"
            className="text-lg font-bold tracking-tight text-[#1A1917] sm:text-xl"
          >
            全池量化集体盲区象限
          </h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            以下现实维度在本批高赞回答中普遍缺席——不替你拍板，但你可以把盲区直接带回知乎追问或补白创作
          </p>
        </div>
        <a
          href={questionUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-xs font-semibold text-[#0066FF] underline-offset-4 hover:underline"
        >
          打开知乎原问题页 ↗
        </a>
      </div>

      {/* 盲区卡片列表 */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {blindSpots.map((spot) => {
          const pct = Math.round((spot.missingCount / Math.max(spot.totalCount, 1)) * 100);
          const followUpKey = `followup:${spot.id}`;
          const creatorKey = `creator:${spot.id}`;

          return (
            <article
              key={spot.id}
              className="flex flex-col justify-between rounded-2xl border border-amber-300/60 bg-[#FFFDF7] p-4 transition-colors hover:border-amber-400"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-900">
                    ⚠ {spot.missingCount}/{spot.totalCount} 篇高赞未提及
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-amber-800/80">
                    盲区占比 {pct}%
                  </span>
                </div>

                {/* 盲区量化进度条 */}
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

              {/* 双一键复制手动回流知乎按钮（绝不自动发帖） */}
              <div className="mt-4 space-y-2 border-t border-amber-200/70 pt-3.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(followUpKey, spot.followUpTemplate)}
                    className={`flex-1 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      copiedKey === followUpKey
                        ? "bg-emerald-600 text-white"
                        : "bg-[#0066FF] text-white hover:bg-[#0052CC]"
                    }`}
                  >
                    {copiedKey === followUpKey
                      ? "✓ 已复制追问，可去评论区粘贴"
                      : "复制补充追问带回知乎评论区 ↗"}
                  </button>
                  <a
                    href={questionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="打开知乎原问题评论区"
                    className="shrink-0 rounded-xl border border-[#0066FF]/30 bg-white px-2.5 py-2 text-xs font-semibold text-[#0066FF] hover:border-[#0066FF]"
                  >
                    直达
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(creatorKey, spot.creatorPromptTemplate)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      copiedKey === creatorKey
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-[#DFDCD2] bg-white text-[#1A1917] hover:border-[#0066FF] hover:text-[#0066FF]"
                    }`}
                  >
                    {copiedKey === creatorKey
                      ? "✓ 已复制补白选题模板"
                      : "复制空白象限作为知乎创作选题 ↗"}
                  </button>
                  <a
                    href={questionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="打开知乎原问题去写回答"
                    className="shrink-0 rounded-xl border border-[#DFDCD2] bg-white px-2.5 py-2 text-xs font-semibold text-[#57534E] hover:border-[#1A1917] hover:text-[#1A1917]"
                  >
                    去写
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-4 text-center text-[11px] text-[#8A867E]">
        手动回流原则：所有追问与选题模板仅复制到剪贴板，由你本人决定是否粘贴发布至知乎，绝不代发或自动发帖。
      </p>
    </section>
  );
}
