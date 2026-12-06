"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";

export type KanshanXRayMode = "peek" | "scanning" | "mini" | "perch";
export type KanshanXRayMood =
  | "default"
  | "leading"
  | "tied"
  | "empty"
  | "all_fit";
export type KanshanPerchBeatMood = "default" | "scanning" | "fit" | "miss";

export interface KanshanXRaySpotProps {
  mode?: KanshanXRayMode;
  mood?: KanshanXRayMood;
  beatMood?: KanshanPerchBeatMood;
  focused?: boolean;
  isFastMoving?: boolean;
  className?: string;
}

const MINI_USAGE_TIPS: ReadonlyArray<{ zh: string; en: string }> = [
  {
    zh: "点选左侧「你的真实情况」，棋盘会 0 延迟把回答自动分到左右两侧。",
    en: "Pick your real situation on the left to split answers instantly with 0ms delay.",
  },
  {
    zh: "拿不准属于哪一档？点条件卡右上角「不清楚 · 问 AI」用大白话问看山。",
    en: "Unsure which tier fits you? Click 'Ask AI' on a condition card to ask Kanshan.",
  },
  {
    zh: "把鼠标停在左侧红卡上，引发冲突的条件卡会自动亮起红框提示。",
    en: "Hover any red mismatch card to highlight the conflicting condition on the left.",
  },
  {
    zh: "点开任意一张观点卡，可查看知乎摘要高亮、评论区补充与站外交叉佐证。",
    en: "Click any card to view highlighted Zhihu summaries, comment nuance, and external checks.",
  },
  {
    zh: "想一屏横向对比所有前提？点上方「条件对照表」查看打勾打叉矩阵。",
    en: "Want a side-by-side view? Switch to 'Condition Table' above to compare every condition.",
  },
  {
    zh: "有条件在这批摘要里未覆盖？点页面底部胶囊，一键复制追问去知乎核对。",
    en: "Missing context in summaries? Click any bottom chip to copy a follow-up for Zhihu.",
  },
];

/**
 * 严格依据知乎官方《看山三视图》比例绘制的「X-Ray 排雷官 · 刘看山」四态多表情分层组件：
 * - peek：首页搜索框顶边扒边偷看态（44×44px，双黑爪搭边 + 6 层 3D 鼠标视差 + 聚焦聆听态）
 * - scanning：生成沙盘等待卡片左侧 X 光扫描态（44×44px，护目镜内往复激光束 + 呼吸脉冲环）
 * - mini：沙盘结论条旁的五态活表情小徽章（36×36px，悬停渐显使用技巧、每次重划自动换新）
 * - perch：首页透视卡顶边扒边解说态（52×52px / 64×64px，随节拍切换四态表情与 6 层视差）
 */
export function KanshanXRaySpot({
  mode = "peek",
  mood = "default",
  beatMood,
  focused = false,
  isFastMoving = false,
  className = "",
}: KanshanXRaySpotProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const headGradId = `ks-head-${safeId}`;
  const visorGradId = `ks-visor-${safeId}`;
  const scanBeamGradId = `ks-scan-${safeId}`;
  const visorClipId = `ks-visor-clip-${safeId}`;

  const isPeek = mode === "peek";
  const isScanning = mode === "scanning";
  const isMini = mode === "mini";
  const isPerch = mode === "perch";
  const activeMood: KanshanXRayMood = isMini ? mood : "default";
  const effectiveBeatMood: KanshanPerchBeatMood = beatMood ?? "default";

  const tipIdxRef = useRef(-1);
  const typeFrameRef = useRef<number | null>(null);
  const boingTimerRef = useRef<number | null>(null);
  const boingFrameRef = useRef<number | null>(null);
  const [isTipOpen, setIsTipOpen] = useState(false);
  const [activeTipIdx, setActiveTipIdx] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);
  const [isBoinging, setIsBoinging] = useState(false);

  const activeTipObj = MINI_USAGE_TIPS[activeTipIdx] ?? MINI_USAGE_TIPS[0];
  const activeTipText = isEn ? activeTipObj.en : activeTipObj.zh;

  const stopTypewriter = () => {
    if (typeFrameRef.current !== null) {
      window.cancelAnimationFrame(typeFrameRef.current);
      typeFrameRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTypewriter();
      if (boingTimerRef.current !== null) {
        window.clearTimeout(boingTimerRef.current);
      }
      if (boingFrameRef.current !== null) {
        window.cancelAnimationFrame(boingFrameRef.current);
      }
    };
  }, []);

  const triggerBoing = () => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return;

    if (boingTimerRef.current !== null) {
      window.clearTimeout(boingTimerRef.current);
      boingTimerRef.current = null;
    }
    if (boingFrameRef.current !== null) {
      window.cancelAnimationFrame(boingFrameRef.current);
      boingFrameRef.current = null;
    }
    setIsBoinging(false);
    boingFrameRef.current = window.requestAnimationFrame(() => {
      boingFrameRef.current = null;
      setIsBoinging(true);
      boingTimerRef.current = window.setTimeout(() => {
        boingTimerRef.current = null;
        setIsBoinging(false);
      }, 440);
    });
  };

  const handleMiniEnter = () => {
    if (!isMini) return;
    stopTypewriter();
    const nextIdx = (tipIdxRef.current + 1) % MINI_USAGE_TIPS.length;
    tipIdxRef.current = nextIdx;
    setActiveTipIdx(nextIdx);
    setIsTipOpen(true);

    const nextText = isEn
      ? MINI_USAGE_TIPS[nextIdx].en
      : MINI_USAGE_TIPS[nextIdx].zh;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    if (reduced) {
      setVisibleChars(nextText.length);
      return;
    }

    setVisibleChars(0);
    const step = isEn ? 2 : 1;
    let count = 0;
    let startedAt: number | null = null;
    const frame = (now: number) => {
      if (startedAt === null) startedAt = now;
      const next = Math.min(nextText.length, Math.floor((now - startedAt) / 28) * step);
      if (next !== count) { count = next; setVisibleChars(count); }
      if (count >= nextText.length) { typeFrameRef.current = null; return; }
      typeFrameRef.current = window.requestAnimationFrame(frame);
    };
    typeFrameRef.current = window.requestAnimationFrame(frame);
  };

  const handleMiniLeave = () => {
    if (!isMini) return;
    stopTypewriter();
    setIsTipOpen(false);
  };

  const handleMiniClick = () => {
    triggerBoing();
    if (isMini) {
      handleMiniEnter();
    }
  };

  const avatarSizeClass = isScanning
    ? "h-11 w-11 border-[#0066FF]/45 bg-white shadow-sm ring-4 ring-[#0066FF]/12"
    : isMini
      ? "h-9 w-9 cursor-pointer border-[#DFDDD3] bg-[#FAFAF7] shadow-2xs transition-colors group-hover:border-[#0066FF]/55"
      : isPerch
        ? "h-[52px] w-[52px] border-[#DFDDD3] bg-[#FAFAF7] shadow-sm sm:h-[64px] sm:w-[64px]"
        : "h-11 w-11 border-[#DFDDD3] bg-[#FAFAF7] shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[#0066FF]/50";

  const svgSizeClass = isScanning
    ? "h-9 w-9"
    : isMini
      ? "h-7 w-7"
      : isPerch
        ? "h-[42px] w-[42px] sm:h-[52px] sm:w-[52px]"
        : "h-9 w-9";

  const ariaLabel = isScanning
    ? isEn
      ? "Kanshan X-Ray scanning indicator"
      : "刘看山正在 X 光扫描条件"
    : isMini
      ? isEn
        ? "Kanshan X-Ray tips (hover to read)"
        : "刘看山 X-Ray 使用技巧（悬停查看）"
      : isPerch
        ? isEn
          ? "Kanshan X-Ray sample guide"
          : "刘看山 X-Ray 透视解说"
        : isEn
          ? "Kanshan X-Ray prerequisite tip"
          : "刘看山 X-Ray 排雷提示";

  const bubbleLead = isMini
    ? isEn
      ? "Tip:"
      : "看山小技巧："
    : isEn
      ? "Kanshan X-Ray:"
      : "看山排雷官：";

  const bubbleText = isEn
    ? "Check hidden prerequisites before copying top advice 🔎"
    : "别盲抄高赞，先照照答主的隐含前提 🔎";

  const statusDotClass = isScanning
    ? "h-3 w-3 bg-[#0066FF]"
    : isPerch
      ? effectiveBeatMood === "fit"
        ? "h-3 w-3 bg-[#10B981]"
        : effectiveBeatMood === "miss"
          ? "h-3 w-3 bg-[#F43F5E]"
          : "h-3 w-3 bg-[#0066FF]"
      : isMini
        ? activeMood === "leading"
          ? "h-2.5 w-2.5 bg-[#0066FF]"
          : activeMood === "tied"
            ? "h-2.5 w-2.5 bg-[#F59E0B]"
            : activeMood === "empty"
              ? "h-2.5 w-2.5 bg-[#F43F5E]"
              : "h-2.5 w-2.5 bg-[#10B981]"
        : focused
          ? "h-2.5 w-2.5 bg-[#0066FF]"
          : "h-2.5 w-2.5 bg-[#10B981]";

  const showHappyEyes =
    (isMini && activeMood === "all_fit") ||
    (isPerch && effectiveBeatMood === "fit");
  const showSweatDrop =
    (isMini && activeMood === "empty") ||
    (isPerch && effectiveBeatMood === "miss");
  const showLeadingBeam =
    (isMini && activeMood === "leading") ||
    (isPerch && effectiveBeatMood === "fit");
  const showScanBeam =
    isScanning || (isPerch && effectiveBeatMood === "scanning");
  const showPaws = isPeek || isPerch;

  const visorTopOpacity = showScanBeam
    ? "0.92"
    : isMini && activeMood === "leading"
      ? "0.92"
      : showHappyEyes
        ? "0.58"
        : "0.8";
  const visorMidOpacity = showScanBeam
    ? "0.82"
    : isMini && activeMood === "leading"
      ? "0.8"
      : showHappyEyes
        ? "0.48"
        : "0.66";
  const visorBotOpacity = showScanBeam
    ? "0.95"
    : isMini && activeMood === "leading"
      ? "0.94"
      : showHappyEyes
        ? "0.68"
        : "0.86";

  const isTyping = isMini && isTipOpen && visibleChars < activeTipText.length;

  const avatarVisual = (
    <span
      aria-hidden="true"
      className={`xray-kanshan-avatar pointer-events-none relative flex shrink-0 items-center justify-center rounded-full border ${avatarSizeClass}`}
    >
      <svg
        viewBox="0 0 44 44"
        className={`${svgSizeClass} pointer-events-none overflow-visible`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
          <defs>
            <radialGradient id={headGradId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#F6F5F2" />
              <stop offset="100%" stopColor="#E2E0D8" />
            </radialGradient>
            <linearGradient id={visorGradId} x1="0" y1="0" x2="1" y2="1">
              <stop
                offset="0%"
                stopColor={showScanBeam || showLeadingBeam ? "#93C5FD" : "#60A5FA"}
                stopOpacity={visorTopOpacity}
              />
              <stop
                offset="55%"
                stopColor="#0066FF"
                stopOpacity={visorMidOpacity}
              />
              <stop
                offset="100%"
                stopColor="#38BDF8"
                stopOpacity={visorBotOpacity}
              />
            </linearGradient>
            <linearGradient id={scanBeamGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
            <clipPath id={visorClipId}>
              <rect x="11.8" y="16.8" width="19.8" height="9.2" rx="4.6" />
            </clipPath>
          </defs>

          <g className="xray-ks-mood-rig">
            {/* 图层 1：后景双尖耳（peek 模式反向微视差 .xray-ks-ears） */}
            <g className="xray-ks-ears">
              <path
                d="M 10.4 16.5 C 10.8 7.5, 13.2 4.8, 15.2 4.8 C 17 4.8, 18.8 8.4, 19.8 14.5 Z"
                fill={`url(#${headGradId})`}
                stroke="#D6D3C9"
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <path
                d="M 23.0 14.5 C 24.2 8.2, 26.2 5.0, 28.2 5.0 C 30.2 5.0, 32.0 8.2, 32.4 16.5 Z"
                fill={`url(#${headGradId})`}
                stroke="#D6D3C9"
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
            </g>

            {/* 图层 2：纯白圆筒狐狸头与吻部基座（peek 模式随鼠标轻微旋转倾斜 .xray-ks-head） */}
            <g className="xray-ks-head">
              <path
                d="M 9.2 15.2
                   C 10.2 11.4, 14.5 10.6, 21.4 10.6
                   C 28.2 10.6, 31.8 11.8, 32.6 15.6
                   C 36.6 16.6, 39.8 18.8, 39.8 22.8
                   C 39.8 26.8, 36.4 29.2, 32.5 30.0
                   L 32.8 36.8
                   C 28.0 39.4, 14.0 39.4, 9.2 36.8
                   C 8.8 29.8, 8.8 21.0, 9.2 15.2 Z"
                fill={`url(#${headGradId})`}
                stroke="#D6D3C9"
                strokeWidth="1.1"
              />
            </g>

            {/* 图层 3：黑豆眼 / 月牙笑眼（all_fit 切弯弯 ^ ^ 月牙眼，tied 微偏观望） */}
            <g className="xray-ks-eyes">
              {showHappyEyes ? (
                <>
                  <path
                    d="M 14.2 22.2 Q 16.4 19.2 18.6 22.2"
                    stroke="#141413"
                    strokeWidth="2.0"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 24.0 22.2 Q 26.2 19.2 28.4 22.2"
                    stroke="#141413"
                    strokeWidth="2.0"
                    strokeLinecap="round"
                    fill="none"
                  />
                </>
              ) : (
                <>
                  <circle cx="16.4" cy="21.4" r="1.85" fill="#141413" />
                  <circle cx="15.9" cy="20.8" r="0.6" fill="#FFFFFF" />
                  <circle cx="26.2" cy="21.4" r="1.85" fill="#141413" />
                  <circle cx="25.7" cy="20.8" r="0.6" fill="#FFFFFF" />
                </>
              )}
            </g>

            {/* 图层 4：知乎蓝半透明 X-Ray 光学护目镜 + 镜片斜掠高光 + scanning/leading 专属光束 */}
            <g className="xray-ks-visor">
              <g clipPath={`url(#${visorClipId})`}>
                <rect
                  x="11.8"
                  y="16.8"
                  width="19.8"
                  height="9.2"
                  rx="4.6"
                  fill={`url(#${visorGradId})`}
                  className="xray-kanshan-visor"
                />
                {/* 镜片反光斜掠线（peek / perch 模式随鼠标反方向流转 .xray-ks-glint） */}
                <g className="xray-ks-glint">
                  <path
                    d="M 14.8 16.8 L 18.2 16.8 L 16.0 26.0 L 12.6 26.0 Z"
                    fill="#FFFFFF"
                    fillOpacity={showScanBeam || showLeadingBeam ? "0.66" : "0.45"}
                  />
                  <path
                    d="M 19.6 16.8 L 21.0 16.8 L 18.8 26.0 L 17.4 26.0 Z"
                    fill="#FFFFFF"
                    fillOpacity="0.22"
                  />
                </g>
                {/* leading / fit 模式专属：镜片内斜向聚焦亮光 */}
                {showLeadingBeam && (
                  <path
                    d="M 22.8 16.6 L 26.8 16.6 L 23.6 26.2 L 19.6 26.2 Z"
                    fill="#E0F2FE"
                    fillOpacity="0.72"
                    className="xray-ks-leading-focus"
                  />
                )}
                {/* scanning 模式专属：护目镜内左右往复扫掠的亮青蓝 X 光束 */}
                {showScanBeam && (
                  <rect
                    x="11.5"
                    y="16.5"
                    width="6.5"
                    height="9.8"
                    fill={`url(#${scanBeamGradId})`}
                    className="xray-ks-scan-beam"
                  />
                )}
              </g>
              <rect
                x="11.8"
                y="16.8"
                width="19.8"
                height="9.2"
                rx="4.6"
                stroke={showScanBeam || showLeadingBeam ? "#BAE6FD" : "#93C5FD"}
                strokeWidth={showScanBeam || showLeadingBeam ? "1.35" : "1.05"}
              />
            </g>

            {/* 图层 5：标志性凸出超大圆润黑鼻头（peek 模式前景视差位移幅度最大 .xray-ks-nose） */}
            <g className="xray-ks-nose">
              <ellipse cx="38.2" cy="22.6" rx="5.3" ry="4.7" fill="#141413" />
              <ellipse
                cx="36.7"
                cy="20.7"
                rx="1.7"
                ry="0.95"
                fill="#FFFFFF"
                fillOpacity="0.38"
              />
            </g>

            {/* empty（全冲突 0 绿卡）专属：脸颊侧边淡蓝小汗滴 */}
            {showSweatDrop && (
              <g className="xray-ks-sweat">
                <path
                  d="M 12.2 27.6 C 13.3 29.4, 14.1 30.7, 14.1 31.7 A 1.9 1.9 0 1 1 10.3 31.7 C 10.3 30.7, 11.1 29.4, 12.2 27.6 Z"
                  fill="#7DD3FC"
                  stroke="#0284C7"
                  strokeWidth="0.65"
                  strokeLinejoin="round"
                />
                <circle
                  cx="11.6"
                  cy="31.5"
                  r="0.55"
                  fill="#FFFFFF"
                  fillOpacity="0.88"
                />
              </g>
            )}
          </g>

          {/* 图层 6：peek / perch 扒边模式专属 —— 两只搭在边缘的黑色小爪子 */}
          {showPaws && (
            <g className="xray-ks-paws">
              <ellipse
                cx="12.5"
                cy="39.2"
                rx="3.6"
                ry="2.3"
                fill="#18181B"
                stroke="#FFFFFF"
                strokeOpacity="0.25"
                strokeWidth="0.6"
              />
              <ellipse
                cx="28.5"
                cy="39.2"
                rx="3.6"
                ry="2.3"
                fill="#18181B"
                stroke="#FFFFFF"
                strokeOpacity="0.25"
                strokeWidth="0.6"
              />
            </g>
          )}
        </svg>

        {/* 右下角微型 X-Ray 状态指示点 */}
        <span
          aria-hidden="true"
          className={`xray-ks-status-dot pointer-events-none absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white transition-colors duration-200 ${statusDotClass}`}
        />
      </span>
  );

  if (isMini) {
    return (
      <button
        type="button"
        data-mode={mode}
        data-mood={activeMood}
        data-focused={focused ? "true" : "false"}
        data-boing={isBoinging ? "true" : "false"}
        onMouseEnter={handleMiniEnter}
        onMouseLeave={handleMiniLeave}
        onFocus={handleMiniEnter}
        onBlur={handleMiniLeave}
        onClick={handleMiniClick}
        className={`xray-kanshan-spot xray-kanshan-mode-${mode} group relative inline-flex cursor-pointer items-center border-0 bg-transparent p-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/50 ${className}`.trim()}
        aria-label={ariaLabel}
      >
        {isTipOpen && (
          <span
            role="tooltip"
            className="xr-kanshan-tip-bubble pointer-events-none absolute left-0 top-full z-40 mt-2.5 block w-[272px] rounded-2xl px-3.5 py-2.5 text-[11.5px] font-medium leading-relaxed sm:w-[304px]"
          >
            <span className="block">
              <span className="xr-accent-ink font-bold">{bubbleLead}</span>
              <span>{activeTipText.slice(0, visibleChars)}</span>
              {isTyping && (
                <span aria-hidden="true" className="xr-type-cursor" />
              )}
            </span>
            {isFastMoving && !isTyping && (
              <span className="xr-warn-ink mt-1.5 block text-[11px] font-semibold">
                {isEn
                  ? "⏱ Time-sensitive topic—check dates"
                  : "⏱ 本问题需要注意时效性"}
              </span>
            )}
          </span>
        )}
        {avatarVisual}
      </button>
    );
  }

  return (
    <div
      data-mode={mode}
      data-mood={activeMood}
      data-beat-mood={isPerch ? effectiveBeatMood : undefined}
      data-focused={focused ? "true" : "false"}
      data-boing={isBoinging ? "true" : "false"}
      onClick={isPerch ? handleMiniClick : undefined}
      className={`xray-kanshan-spot xray-kanshan-mode-${mode} group relative inline-flex items-center focus:outline-none ${className}`.trim()}
      aria-label={ariaLabel}
    >
      {isPeek && (
        <div
          role="tooltip"
          className="xray-kanshan-bubble pointer-events-none absolute bottom-full right-0 z-30 mb-2 hidden w-max max-w-[280px] rounded-xl border border-[#0066FF]/25 bg-white/95 px-3 py-1.5 text-[11px] font-medium leading-snug text-[#1A1917] shadow-md backdrop-blur-xs sm:block"
        >
          <span className="font-bold text-[#0066FF]">{bubbleLead}</span>
          <span>{bubbleText}</span>
        </div>
      )}
      {avatarVisual}
    </div>
  );
}
