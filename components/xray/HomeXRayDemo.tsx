"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n";
import { KanshanXRaySpot } from "./KanshanXRaySpot";
import {
  formatRequirementText,
  getSliderKind,
  normalizeAllowedLevels,
} from "./xray-engine";
import {
  getLocalizedPresetData,
  getXRaySandboxById,
} from "./xray-flagship-mock";

export type HomeIntroMode = "full" | "quick" | "none";

export interface HomeXRayDemoProps {
  intro: HomeIntroMode;
  searchFocused: boolean;
  kanshanRef: React.RefObject<HTMLDivElement | null>;
  onLaunchStart?: (title: string, href: string) => void;
  onPreviewActiveChange?: (active: boolean) => void;
}

interface StackQuestionConfig {
  id: string;
  nodeId: string;
  sliderId: string;
  href: string;
  dotClass: string;
  stackDelayMs: string;
  slotClass: string;
  floatClass: string;
}

const STACK_CONFIGS: readonly StackQuestionConfig[] = [
  {
    id: "kaoyan_2026",
    nodeId: "answer_2101209289151070468",
    sliderId: "axis_1",
    href: "/xray/kaoyan_2026",
    dotClass: "bg-[#0066FF]",
    stackDelayMs: "1620ms",
    slotClass: "lg:mr-12",
    floatClass: "xh-stack-float-0",
  },
  {
    id: "city_tier_2026",
    nodeId: "answer_2019540255070532576",
    sliderId: "axis_1",
    href: "/xray/city_tier_2026",
    dotClass: "bg-emerald-500",
    stackDelayMs: "1800ms",
    slotClass: "lg:ml-12 lg:-mt-4",
    floatClass: "xh-stack-float-1",
  },
  {
    id: "ai_coding_2026",
    nodeId: "answer_1988198978869819382",
    sliderId: "axis_2",
    href: "/xray/ai_coding_2026",
    dotClass: "bg-indigo-500",
    stackDelayMs: "1980ms",
    slotClass: "lg:ml-3 lg:mr-9 lg:-mt-4",
    floatClass: "xh-stack-float-2",
  },
];

function renderClaimWithMark(
  claim: string,
  evidence: string,
): React.ReactNode {
  const trimmedEvidence = evidence.trim();
  if (trimmedEvidence.length > 0) {
    const exactIdx = claim.indexOf(trimmedEvidence);
    if (exactIdx !== -1) {
      const before = claim.slice(0, exactIdx);
      const match = claim.slice(exactIdx, exactIdx + trimmedEvidence.length);
      const after = claim.slice(exactIdx + trimmedEvidence.length);
      return (
        <>
          {before}
          <mark className="xh-demo-mark">{match}</mark>
          {after}
        </>
      );
    }
  }
  return claim;
}

export function HomeXRayDemo({
  intro,
  searchFocused,
  kanshanRef,
  onLaunchStart,
  onPreviewActiveChange,
}: HomeXRayDemoProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const cards = useMemo(() => {
    return STACK_CONFIGS.map((cfg) => {
      const baseData = getXRaySandboxById(cfg.id);
      const data =
        (locale === "en" ? getLocalizedPresetData(cfg.id, "en") : baseData) ??
        baseData;
      const node = data?.nodes.find((n) => n.id === cfg.nodeId) ?? data?.nodes[0];
      const slider =
        data?.sliders.find((s) => s.id === cfg.sliderId) ?? data?.sliders[0];
      const req =
        node?.requirements.find((r) => r.sliderId === cfg.sliderId) ??
        node?.requirements[0];
      const reqText =
        slider && req
          ? formatRequirementText(
              slider,
              normalizeAllowedLevels(req),
              getSliderKind(slider),
              locale,
            )
          : "";
      const claim =
        isEn && node?.displayClaim
          ? node.displayClaim
          : (node?.shortClaim ?? "");

      return {
        ...cfg,
        title: data?.title ?? "",
        summaryCount: data?.nodes.length ?? 8,
        authorName: node?.authorName ?? null,
        voteupCount: node?.voteupCount ?? null,
        claim,
        evidence: req?.evidence ?? "",
        premiseLabel: slider?.shortLabel ?? "",
        reqText,
      };
    }).filter((item) => item.title.length > 0);
  }, [locale, isEn]);

  const hasActive = activeCardId !== null;
  const perchMood = hasActive ? "scanning" : "default";

  return (
    <div
      role="region"
      data-home-tour="demo"
      aria-label={isEn ? "Featured dilemma sandboxes" : "热门纠结问题示例"}
      data-intro-mode={intro}
      data-has-active={hasActive ? "true" : "false"}
      onMouseLeave={() => {
        setActiveCardId(null);
        onPreviewActiveChange?.(false);
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setActiveCardId(null);
          onPreviewActiveChange?.(false);
        }
      }}
      className="xh-stack-group relative mx-auto flex w-full max-w-[468px] flex-col gap-3.5 lg:ml-auto lg:mr-0 lg:gap-0"
    >
      {cards.map((item, idx) => {
        const isFirst = idx === 0;
        const isExpanded = activeCardId === item.id;
        const isDimmed = hasActive && !isExpanded;

        return (
          <div
            key={item.id}
            data-slot={idx}
            data-active={isExpanded ? "true" : "false"}
            data-dimmed={isDimmed ? "true" : "false"}
            className={`xh-stack-slot relative ${
              isFirst ? "pt-7 sm:pt-8" : ""
            } ${item.slotClass}`}
          >
            <div
              className="xh-stack-card-enter relative"
              style={
                {
                  "--stack-d": item.stackDelayMs,
                } as React.CSSProperties
              }
            >
              <div className={`${item.floatClass} relative`}>
              {isFirst && (
                <div className="pointer-events-none absolute -top-7 left-5 z-30 sm:-top-8">
                  <div ref={kanshanRef} className="xh-kanshan-perch-slot">
                    <KanshanXRaySpot
                      mode="perch"
                      beatMood={perchMood}
                      focused={searchFocused}
                    />
                  </div>
                </div>
              )}

              <Link
                href={item.href}
                data-home-tour={isFirst ? "demo-first" : undefined}
                data-expanded={isExpanded ? "true" : "false"}
                aria-expanded={isExpanded}
                onMouseEnter={() => {
                  setActiveCardId(item.id);
                  onPreviewActiveChange?.(true);
                }}
                onFocus={() => {
                  setActiveCardId(item.id);
                  onPreviewActiveChange?.(true);
                }}
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  onLaunchStart?.(item.title, item.href);
                }}
                className="xh-stack-card group block rounded-2xl px-5 py-4 text-left focus:outline-none"
              >
                {/* Top summary metadata line */}
                <div
                  className={`flex items-center justify-between gap-2 text-[11px] ${
                    isFirst ? "pl-[62px] sm:pl-[68px]" : ""
                  }`}
                >
                  <div className="xh-stack-meta flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    {!isFirst && (
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dotClass}`}
                      />
                    )}
                    <span className="truncate font-medium">
                      {isEn ? "Zhihu" : "知乎摘要"}
                      {item.authorName ? ` · ${item.authorName}` : ""}
                    </span>
                    {typeof item.voteupCount === "number" && (
                      <span className="shrink-0 font-medium opacity-90">
                        {isEn
                          ? `· ${item.voteupCount} upvotes`
                          : `· ${item.voteupCount} 赞同`}
                      </span>
                    )}
                  </div>
                  <span className="xh-stack-count shrink-0 font-mono text-[10.5px] tabular-nums">
                    {isEn
                      ? `${item.summaryCount} summaries`
                      : `${item.summaryCount} 条摘要`}
                  </span>
                </div>

                {/* Hero question title */}
                <h2 className="xh-stack-title mt-2.5 text-[16px] font-extrabold leading-snug tracking-tight sm:text-[17px]">
                  {item.title}
                </h2>

                {/* Compact resting cue */}
                <div
                  data-hidden={isExpanded ? "true" : "false"}
                  className="xh-stack-rest-cue mt-2 flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate">
                    {isEn
                      ? `Premise · ${item.premiseLabel}`
                      : `透视维度 · ${item.premiseLabel}`}
                  </span>
                  <span className="xh-stack-peek shrink-0 font-medium">
                    {isEn ? "Hover for premise ▾" : "悬停看前提 ▾"}
                  </span>
                </div>

                {/* Smooth hover / focus detail expansion */}
                <div
                  data-expanded={isExpanded ? "true" : "false"}
                  className="xh-stack-expand"
                >
                  <div className="xh-stack-expand-inner">
                    <div className="pt-3">
                      <p className="xh-stack-quote line-clamp-2 text-[12.5px] leading-[1.6]">
                        “{renderClaimWithMark(item.claim, item.evidence)}”
                      </p>

                      {item.reqText && (
                        <div className="xh-stack-premise-slab mt-2.5 rounded-xl px-3 py-2">
                          <div className="xh-stack-premise-eyebrow text-[10.5px] font-semibold">
                            {isEn
                              ? "Kanshan X-Ray · Hidden premise"
                              : "看山透视 · 隐藏前提"}
                          </div>
                          <div className="xh-stack-premise-text mt-0.5 line-clamp-1 text-[12px] font-semibold">
                            {isEn
                              ? `${item.premiseLabel}: ${item.reqText}`
                              : `${item.premiseLabel}：${item.reqText}`}
                          </div>
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="xh-demo-cta inline-flex items-center gap-1 text-xs font-semibold">
                          {isEn ? "Open sandbox →" : "进入这道沙盘 →"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
