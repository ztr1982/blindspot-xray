"use client";

import React, { useEffect, useState } from "react";
import { copyTextToClipboard } from "@/components/clipboard";
import { useLocale } from "@/components/i18n";
import type {
  FactBenchExternalSource,
  FactBenchResult,
  XRayAnswerNode,
} from "./xray-types";

interface NodeFactBenchSectionProps {
  nodeId: string;
  node: XRayAnswerNode;
  status: "idle" | "loading" | "ready" | "error";
  result: FactBenchResult | null;
  errorMessage: string | null;
  onRetry: () => void;
}

function getAuthorityLabel(level: 3 | 4 | 5, isEn: boolean): string {
  if (level >= 4) {
    return isEn ? `L${level} Top Authority` : `L${level} 超高权威`;
  }
  return isEn ? "L3 High Authority" : "L3 高权威";
}

export function NodeFactBenchSection({
  nodeId,
  node,
  status,
  result,
  errorMessage,
  onRetry,
}: NodeFactBenchSectionProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [elapsed, setElapsed] = useState(0);
  const [copiedFollowUp, setCopiedFollowUp] = useState(false);

  useEffect(() => {
    setCopiedFollowUp(false);
  }, [nodeId]);

  useEffect(() => {
    if (status !== "loading") {
      setElapsed(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  async function handleCopyFollowUp(text: string) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedFollowUp(true);
      window.setTimeout(() => setCopiedFollowUp(false), 2400);
    }
  }

  // 1. 后台静默核对进行中：仅在用户提前点开抽屉时显示紧凑加载条
  if (status === "idle" || status === "loading") {
    return (
      <section className="xray-fact-card rounded-2xl border border-[#E4E2D8] bg-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1A1917]">
            {isEn
              ? "Checking external L3+ sources for this answer…"
              : "正在后台检索站外权威资料核对本条回答…"}
          </span>
          <span className="shrink-0 rounded-full border border-[#E4E2D8] bg-[#FAFAF7] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#0066FF]">
            {elapsed}s
          </span>
        </div>
        <div className="xray-loading-track mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
          <div className="xray-loading-shimmer-bar h-full w-2/5 rounded-full" />
        </div>
      </section>
    );
  }

  // 2. 失败态：提供重试按钮；若节点本身自带离线标注则先兜底展示
  if (status === "error" && !result && !node.circuitBreaker) {
    return (
      <section className="xray-fact-card rounded-2xl border border-rose-300/70 bg-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#1A1917]">
              {isEn ? "External fact check unavailable" : "站外实证对账暂时不可用"}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#57534E]">
              {errorMessage ||
                (isEn
                  ? "External search failed temporarily."
                  : "站外权威检索暂时波动，不影响本地条件筛选。")}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-full bg-[#0066FF] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0052CC]"
          >
            {isEn ? "Retry ↻" : "重试 ↻"}
          </button>
        </div>
      </section>
    );
  }

  // 3. 解析单卡专属条目
  const entry = result?.nodeBenchById?.[nodeId];
  const sourceById: Record<string, FactBenchExternalSource> = {};
  if (result?.externalSources) {
    for (let i = 0; i < result.externalSources.length; i++) {
      sourceById[result.externalSources[i].id] = result.externalSources[i];
    }
  }
  const boundSource =
    entry?.externalSourceId ? sourceById[entry.externalSourceId] : undefined;

  // 3a. 命中站外佐证（corroborated）或时间/条件变化（context_shift）
  if (
    entry &&
    (entry.verdictType === "corroborated" || entry.verdictType === "context_shift") &&
    boundSource
  ) {
    const isShift = entry.verdictType === "context_shift";
    return (
      <section
        className={`rounded-2xl border p-3.5 ${
          isShift
            ? "border-amber-400/70 bg-amber-50/85"
            : "xray-fact-corroborated-box border-[#0066FF]/30 bg-[#F5F9FF]/90"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-xs font-extrabold ${
              isShift ? "text-amber-900" : "text-[#0066FF]"
            }`}
          >
            {isShift
              ? isEn
                ? "⚠ External time or condition shift"
                : "⚠ 站外最新公开情况对照"
              : isEn
                ? "✓ External public source aligned"
                : "✓ 站外公开资料佐证"}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#0066FF]/12 px-2 py-0.5 text-[10px] font-bold text-[#0066FF]">
              {getAuthorityLabel(boundSource.authorityLevel, isEn)}
            </span>
            {boundSource.publishedLabel && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isShift
                    ? "bg-amber-900/10 text-amber-900"
                    : "bg-[#0066FF]/10 text-[#0066FF]"
                }`}
              >
                {boundSource.publishedLabel}
              </span>
            )}
          </div>
        </div>

        <div className="mt-2.5 rounded-xl border border-black/5 bg-white/85 p-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6E6A63]">
            <span className="rounded bg-[#1A1917]/8 px-1.5 py-0.5 font-bold text-[#1A1917]">
              {isEn ? "[External Authority]" : "[站外权威摘要]"}
            </span>
            <span className="font-semibold text-[#57534E]">{boundSource.host}</span>
            <span>·</span>
            <span className="truncate font-medium">{boundSource.title}</span>
          </div>

          {entry.externalQuote && (
            <blockquote className="mt-2 border-l-2 border-[#0066FF]/45 pl-2.5 leading-relaxed text-[#1A1917]">
              “{entry.externalQuote}”
            </blockquote>
          )}

          <p className="mt-2 leading-relaxed text-[#57534E]">
            {entry.comparisonNote}
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => handleCopyFollowUp(entry.followUpPrompt)}
            className={`rounded-full px-3 py-1 font-semibold transition-colors ${
              copiedFollowUp
                ? "bg-emerald-600 text-white"
                : "bg-[#0066FF]/12 text-[#0066FF] hover:bg-[#0066FF]/20"
            }`}
          >
            {copiedFollowUp
              ? isEn
                ? "✓ Copied follow-up"
                : "✓ 已复制追问"
              : isEn
                ? "Copy follow-up for Zhihu ↗"
                : "复制核对追问去知乎问 ↗"}
          </button>
          <a
            href={boundSource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-bold text-[#0066FF] underline-offset-2 hover:underline"
          >
            {isEn ? "View external source ↗" : "查看站外来源 ↗"}
          </a>
        </div>
      </section>
    );
  }

  // 3b. 暂无站外实证（单卡无匹配 或 整题 0 命中 L3+）：压缩为 1 行安静轻条
  if (
    (entry && entry.verdictType === "no_hard_evidence") ||
    result?.status === "no_authoritative_sources"
  ) {
    const followUp = entry?.followUpPrompt;

    return (
      <section className="xray-fact-none-strip flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE7DF] bg-[#FAFAF7]/80 px-3 py-2 text-[11px] text-[#6E6A63]">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
          />
          <span className="leading-snug">
            {isEn
              ? "No external data yet (doesn't invalidate personal experience)"
              : "站外暂未检出对应实证（不代表个人经验无效）"}
          </span>
        </div>

        {followUp && (
          <button
            type="button"
            onClick={() => handleCopyFollowUp(followUp)}
            className={`shrink-0 font-semibold transition-colors ${
              copiedFollowUp
                ? "text-emerald-700"
                : "text-[#0066FF] underline-offset-2 hover:underline"
            }`}
          >
            {copiedFollowUp
              ? isEn
                ? "✓ Copied"
                : "✓ 已复制"
              : isEn
                ? "Copy follow-up ↗"
                : "复制追问 ↗"}
          </button>
        )}
      </section>
    );
  }

  // 3c. sources_only 降级态（未配 LLM 或模型波动时直接展示高权威站外摘要）
  if (result?.status === "sources_only" && result.externalSources.length > 0) {
    return (
      <section className="xray-fact-card rounded-2xl border border-[#E4E2D8] bg-white p-3.5 text-xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-bold text-[#1A1917]">
            {isEn
              ? "[External Authority] Related public summaries"
              : "[站外权威摘要] 相关高权威公开资料"}
          </span>
          <span className="text-[10px] text-[#8A867E]">
            {isEn ? "Compare on your own" : "供对照参考"}
          </span>
        </div>
        <div className="space-y-2">
          {result.externalSources.slice(0, 2).map((src) => (
            <div
              key={src.id}
              className="xray-fact-pane rounded-xl border border-[#EAE7DF] bg-[#FAFAF7]/80 p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#0066FF]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0066FF]">
                    {getAuthorityLabel(src.authorityLevel, isEn)}
                  </span>
                  <span className="font-semibold text-[#57534E]">{src.host}</span>
                  {src.publishedLabel && (
                    <span className="text-[#8A867E]">· {src.publishedLabel}</span>
                  )}
                </div>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#0066FF] hover:underline"
                >
                  {isEn ? "Open ↗" : "查看 ↗"}
                </a>
              </div>
              <p className="mt-1 font-semibold text-[#1A1917]">{src.title}</p>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#57534E]">
                {src.summary}
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 3d. 离线自带 node.circuitBreaker 兼容兜底
  if (node.circuitBreaker) {
    const isCorroborated = node.circuitBreaker.kind === "corroborated";
    return (
      <section
        className={`rounded-2xl border p-3.5 text-xs ${
          isCorroborated
            ? "xray-fact-corroborated-box border-[#0066FF]/30 bg-[#F5F9FF]/90"
            : "border-amber-400/70 bg-amber-50/85"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`font-extrabold ${
              isCorroborated ? "text-[#0066FF]" : "text-amber-900"
            }`}
          >
            {isCorroborated
              ? isEn
                ? "✓ External public source aligned"
                : "✓ 站外公开资料佐证"
              : isEn
                ? "⚠ Updated external public context"
                : "⚠ 站外最新公开情况对照"}
          </span>
          {node.circuitBreaker.publishedYear.trim().length > 0 && (
            <span className="rounded-full bg-[#0066FF]/10 px-2 py-0.5 text-[10px] font-bold text-[#0066FF]">
              {node.circuitBreaker.publishedYear}
            </span>
          )}
        </div>
        <p className="mt-2 leading-relaxed text-[#1A1917]">
          {node.circuitBreaker.warningReason}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/5 pt-2 text-[11px]">
          <span className="truncate text-[#57534E]">
            {node.circuitBreaker.sourceTitle}（{node.circuitBreaker.sourceHost}）
          </span>
          <a
            href={node.circuitBreaker.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-bold text-[#0066FF] hover:underline"
          >
            {isEn ? "Verify source ↗" : "查看来源 ↗"}
          </a>
        </div>
      </section>
    );
  }

  return null;
}
