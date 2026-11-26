"use client";

import React, { useEffect, useState } from "react";
import { copyTextToClipboard } from "@/components/clipboard";
import { useLocale } from "@/components/i18n";
import type {
  ExternalSourceCategory,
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

function inferSourceCategoryFromHost(host?: string): ExternalSourceCategory {
  const h = (host ?? "").toLowerCase();
  if (
    /\.(?:gov\.cn|gov|org\.cn)$/.test(h) ||
    /(?:^|\.)(?:who\.int|cdc\.gov|nih\.gov|un\.org|worldbank\.org|oecd\.org|chsi\.com\.cn|neea\.edu\.cn|chinacdc\.cn|cma\.org\.cn|kepuchina\.cn|nhc\.gov\.cn|stats\.gov\.cn|mohrss\.gov\.cn|moe\.gov\.cn)$/.test(
      h,
    )
  ) {
    return "official";
  }
  if (
    /\.(?:edu\.cn|edu|ac\.cn|ac\.uk)$/.test(h) ||
    /(?:^|\.)(?:arxiv\.org|ncbi\.nlm\.nih\.gov|nature\.com|science\.org|thelancet\.com|bmj\.com|nejm\.org|jamanetwork\.com|cell\.com|ieee\.org|acm\.org|springer\.com|sciencedirect\.com|wiley\.com|academic\.oup\.com|cambridge\.org|cnki\.net|wanfangdata\.com\.cn|cas\.cn|mayoclinic\.org|cochranelibrary\.com|pumch\.cn|pkuh6\.cn|dxy\.cn|sciencenet\.cn|wikipedia\.org)$/.test(
      h,
    )
  ) {
    return "academic";
  }
  if (
    /^(?:docs|developer|developers)\./.test(h) ||
    /(?:^|\.)(?:developer\.mozilla\.org|w3\.org|ietf\.org|iso\.org|docs\.python\.org|react\.dev|nextjs\.org|typescriptlang\.org|nodejs\.org|kubernetes\.io|docs\.docker\.com|docs\.github\.com|docs\.anthropic\.com|platform\.openai\.com|ai\.google\.dev|cloud\.google\.com|learn\.microsoft\.com|developer\.apple\.com|developer\.android\.com|docs\.cursor\.com|code\.visualstudio\.com|rust-lang\.org|go\.dev|github\.com|huggingface\.co|openai\.com|anthropic\.com|trae\.ai|trae\.com\.cn|marscode\.cn|codegeex\.cn|lovable\.dev|dify\.ai|coze\.cn|deepseek\.com|cursor\.com|aliyun\.com|cloud\.tencent\.com|vercel\.com)$/.test(
      h,
    )
  ) {
    return "docs";
  }
  return "media";
}

function getSourceCategoryLabel(
  category: ExternalSourceCategory | undefined,
  host: string | undefined,
  isEn: boolean,
): string {
  const resolved = category ?? inferSourceCategoryFromHost(host);
  switch (resolved) {
    case "official":
      return isEn ? "Official" : "官方机构";
    case "academic":
      return isEn ? "Academic" : "学术文献";
    case "docs":
      return isEn ? "Official Docs" : "官方文档";
    case "media":
    default:
      return isEn ? "Major Media" : "权威媒体";
  }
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
  const [quoteOpen, setQuoteOpen] = useState(false);

  useEffect(() => {
    setCopiedFollowUp(false);
    setQuoteOpen(false);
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
              ? "Checking authoritative sources for this answer…"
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

  function renderCompactCard(c: {
    isShift: boolean;
    categoryLabel: string;
    publishedLabel?: string;
    url: string;
    title: string;
    host?: string;
    note?: string;
    quote?: string;
    followUp?: string;
  }) {
    const { isShift } = c;
    const canExpand = Boolean(c.quote || c.followUp);
    return (
      <section
        className={`rounded-2xl border border-l-4 p-3 text-xs shadow-xs ${
          isShift
            ? "border-amber-400/80 border-l-amber-500 bg-amber-50/90"
            : "xray-fact-corroborated-box border-[#0066FF]/35 border-l-[#0066FF] bg-[#F2F7FF]"
        }`}
      >
        {/* 第 1 行：状态 + 分类 + 发布时间 + 查看来源 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[12.5px] font-extrabold ${
                isShift ? "text-amber-900" : "text-[#0066FF]"
              }`}
            >
              {isShift
                ? isEn
                  ? "⚠ External update"
                  : "⚠ 站外提示变化"
                : isEn
                  ? "✓ Authoritative match"
                  : "✓ 站外权威佐证"}
            </span>
            <span className="rounded-full bg-[#0066FF]/10 px-2 py-0.5 text-[10px] font-bold text-[#0066FF]">
              {c.categoryLabel}
            </span>
            {c.publishedLabel && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isShift
                    ? "bg-amber-900/10 text-amber-900"
                    : "bg-[#0066FF]/10 text-[#0066FF]"
                }`}
              >
                {c.publishedLabel}
              </span>
            )}
          </div>
          <a
            href={c.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
              isShift
                ? "border-amber-400/70 bg-white/80 text-amber-900 hover:border-amber-600"
                : "border-[#0066FF]/30 bg-white/80 text-[#0066FF] hover:border-[#0066FF]"
            }`}
          >
            {isEn ? "View source ↗" : "查看来源 ↗"}
          </a>
        </div>

        {/* 第 2 行：一句大白话对照说明 */}
        {c.note && (
          <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-[#3D3A36]">
            {c.note}
          </p>
        )}

        {/* 第 3 行：来源标题 · 域名 + 折叠摘录 */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 flex-1 truncate text-[11px] text-[#6E6A63]">
            <span className="font-semibold text-[#57534E]">{c.title}</span>
            {c.host ? <span> · {c.host}</span> : null}
          </p>
          {canExpand && (
            <button
              type="button"
              aria-expanded={quoteOpen}
              onClick={() => setQuoteOpen((v) => !v)}
              className="shrink-0 text-[11px] font-semibold text-[#0066FF] underline-offset-2 hover:underline"
            >
              {quoteOpen
                ? isEn
                  ? "Hide excerpt ▴"
                  : "收起摘录 ▴"
                : isEn
                  ? "View excerpt ▾"
                  : "查看摘录 ▾"}
            </button>
          )}
        </div>

        {canExpand && quoteOpen && (
          <div className="mt-2 space-y-1.5">
            {c.quote && (
              <blockquote
                className={`rounded-xl border-l-2 bg-white/80 px-3 py-2 text-xs leading-relaxed text-[#3D3A36] ${
                  isShift ? "border-amber-500/70" : "border-[#0066FF]/55"
                }`}
              >
                “{c.quote}”
              </blockquote>
            )}
            {c.followUp && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopyFollowUp(c.followUp as string)}
                  className={`text-[11px] font-semibold transition-colors ${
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
                      ? "Copy check prompt ↗"
                      : "复制核对提问 ↗"}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  // 3a. 命中站外佐证（corroborated）或关键前提变化（context_shift）：紧凑 2–3 行卡片
  if (
    entry &&
    (entry.verdictType === "corroborated" || entry.verdictType === "context_shift") &&
    boundSource
  ) {
    return renderCompactCard({
      isShift: entry.verdictType === "context_shift",
      categoryLabel: getSourceCategoryLabel(
        boundSource.sourceCategory,
        boundSource.host,
        isEn,
      ),
      publishedLabel: boundSource.publishedLabel || undefined,
      url: boundSource.url,
      title: boundSource.title,
      host: boundSource.host,
      note: entry.comparisonNote || undefined,
      quote: entry.externalQuote || undefined,
      followUp: entry.followUpPrompt || undefined,
    });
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
            {isEn ? "Related authoritative summaries" : "相关站外权威资料摘要"}
          </span>
          <span className="text-[10px] text-[#8A867E]">
            {isEn ? "Compare on your own" : "供对照参考"}
          </span>
        </div>
        <div className="space-y-2.5">
          {result.externalSources.slice(0, 2).map((src) => (
            <div
              key={src.id}
              className="border-l-2 border-[#0066FF]/40 pl-3 py-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[#0066FF]/10 px-2 py-0.5 text-[10px] font-bold text-[#0066FF]">
                    {getSourceCategoryLabel(src.sourceCategory, src.host, isEn)}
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
                  {isEn ? "Source ↗" : "来源 ↗"}
                </a>
              </div>
              <p className="mt-1 font-semibold text-[#1A1917]">{src.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#57534E]">
                {src.summary}
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 3d. 离线自带 node.circuitBreaker 兼容兜底（同样使用紧凑 2–3 行卡）
  if (node.circuitBreaker) {
    const cb = node.circuitBreaker;
    return renderCompactCard({
      isShift: cb.kind !== "corroborated",
      categoryLabel: getSourceCategoryLabel(cb.sourceCategory, cb.sourceHost, isEn),
      publishedLabel: cb.publishedYear.trim() || undefined,
      url: cb.sourceUrl,
      title: cb.sourceTitle,
      host: cb.sourceHost,
      note: cb.warningReason || undefined,
      quote: undefined,
      followUp: undefined,
    });
  }

  return null;
}
