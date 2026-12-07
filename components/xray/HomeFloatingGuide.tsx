"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/i18n";
import {
  HOME_FLOATING_STEPS,
  TOUR_STORAGE_KEYS,
  hasSeenTour,
  markTourSeen,
} from "./tour-configs";
import {
  computePopoverPosition,
  isMobileViewport,
  isRendered,
  stickyInset,
  visibleBox,
  type Spot,
} from "./SpotlightTour";

/**
 * 首页（`/`）非遮罩 2 步轻量浮标：
 * - 不铺黑幕、不拦阻点击与输入
 * - 入场动画结束后（full ~2.25s，quick/none ~0.35s）展示
 * - 用户聚焦搜索框、输入、悬停/点击示例卡或切换导航，立即静默退场并记已读
 */

interface HomeFloatingGuideProps {
  intro: "full" | "quick" | "none";
  searchFocused: boolean;
  demoHovered?: boolean;
  hasLaunching: boolean;
}

export function HomeFloatingGuide({
  intro,
  searchFocused,
  demoHovered = false,
  hasLaunching,
}: HomeFloatingGuideProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [ring, setRing] = useState<Spot | null>(null);
  const [bubble, setBubble] = useState<{ left: number; top: number } | null>(null);

  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const closedRef = useRef(false);

  const dismiss = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    markTourSeen(TOUR_STORAGE_KEYS.homeFloat);
    setOpen(false);
    setRing(null);
    setBubble(null);
  }, []);

  // 1. 首次入场等待：若已经看过或用户已聚焦/悬停示例卡/正在跳转，绝不弹出
  useEffect(() => {
    if (hasSeenTour(TOUR_STORAGE_KEYS.homeFloat)) return;
    if (searchFocused || demoHovered || hasLaunching) {
      markTourSeen(TOUR_STORAGE_KEYS.homeFloat);
      return;
    }
    const delayMs = intro === "full" ? 2250 : 350;
    const timer = window.setTimeout(() => {
      if (hasSeenTour(TOUR_STORAGE_KEYS.homeFloat)) return;
      if (document.visibilityState === "hidden") return;
      const activeEl = document.activeElement;
      if (activeEl && activeEl.closest('[data-home-tour="search"]')) {
        markTourSeen(TOUR_STORAGE_KEYS.homeFloat);
        return;
      }
      closedRef.current = false;
      setStep(0);
      setOpen(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [intro, searchFocused, demoHovered, hasLaunching]);

  // 2. 静默退场监听：聚焦搜索框 / 悬停或点击示例卡 / 输入 / 切导航
  useEffect(() => {
    if (!open) return;
    if (searchFocused || demoHovered || hasLaunching) {
      dismiss();
      return;
    }

    const onPointerOrFocus = (evt: Event) => {
      const target = evt.target as HTMLElement | null;
      if (!target) return;
      // 点击或操作浮标自己，不触发退场
      if (target.closest('[data-home-floating-guide="true"]')) return;
      // 聚焦/点击搜索框、示例卡、侧栏导航链接等业务区即静默退场
      if (
        target.closest('[data-home-tour="search"]') ||
        target.closest('[data-home-tour="demo"]') ||
        target.closest('nav[aria-label], a[href]')
      ) {
        dismiss();
      }
    };

    const onKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        dismiss();
      }
    };

    document.addEventListener("focusin", onPointerOrFocus, true);
    document.addEventListener("pointerdown", onPointerOrFocus, true);
    document.addEventListener("input", onPointerOrFocus, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("focusin", onPointerOrFocus, true);
      document.removeEventListener("pointerdown", onPointerOrFocus, true);
      document.removeEventListener("input", onPointerOrFocus, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, searchFocused, demoHovered, hasLaunching, dismiss]);

  // 3. 动态测量目标锚点并就近浮标定位
  useEffect(() => {
    if (!open) return;
    const cfg = HOME_FLOATING_STEPS[step];
    if (!cfg) {
      dismiss();
      return;
    }

    let raf = 0;
    const measure = () => {
      if (document.visibilityState === "hidden") return;
      const mobile = isMobileViewport();
      const selectors = cfg.resolveSelectors({ isMobile: mobile, viewMode: "home" });
      let target: HTMLElement | null = null;
      for (let i = 0; i < selectors.length; i++) {
        const cand = document.querySelector<HTMLElement>(selectors[i]);
        if (cand && isRendered(cand)) {
          target = cand;
          break;
        }
      }
      const box = target ? visibleBox(target) : null;
      if (!box) return;

      const pad = 6;
      const left = Math.max(4, box.left - pad);
      const top = Math.max(4, box.top - pad);
      const right = Math.min(window.innerWidth - 4, box.right + pad);
      const bottom = Math.min(window.innerHeight - 4, box.bottom + pad);
      setRing({ left, top, width: right - left, height: bottom - top });

      const el = bubbleRef.current;
      const bw = el?.offsetWidth ?? 316;
      const bh = el?.offsetHeight ?? 138;
      setBubble(computePopoverPosition({ left, top, right, bottom }, bw, bh, stickyInset()));
    };

    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };

    measure();
    const settle = window.setTimeout(measure, 180);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);

    return () => {
      window.clearTimeout(settle);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [open, step, dismiss]);

  if (!open || !ring) return null;
  if (typeof document === "undefined") return null;

  const cfg = HOME_FLOATING_STEPS[step];
  if (!cfg) return null;

  const isLast = step >= HOME_FLOATING_STEPS.length - 1;

  return createPortal(
    <div
      className="xr-float-root"
      data-home-floating-guide="true"
      aria-live="polite"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="xr-float-ring"
        aria-hidden="true"
        style={{
          left: `${ring.left}px`,
          top: `${ring.top}px`,
          width: `${ring.width}px`,
          height: `${ring.height}px`,
        }}
      />

      <div
        ref={bubbleRef}
        role="region"
        aria-label={isEn ? "Quick home tips" : "首页新手引导"}
        className="xr-float-bubble"
        style={{
          left: `${bubble?.left ?? 12}px`,
          top: `${bubble?.top ?? 12}px`,
          visibility: bubble ? "visible" : "hidden",
        }}
      >
        <div className="xr-tour-head">
          <span className="xr-tour-step">
            {isEn
              ? `Tip ${step + 1} / ${HOME_FLOATING_STEPS.length}`
              : `提示 ${step + 1} / ${HOME_FLOATING_STEPS.length}`}
          </span>
          <button type="button" className="xr-tour-skip" onClick={dismiss}>
            {isEn ? "Dismiss" : "跳过"}
          </button>
        </div>

        <h2 className="xr-tour-title">{isEn ? cfg.title.en : cfg.title.zh}</h2>
        <p className="xr-tour-body">{isEn ? cfg.body.en : cfg.body.zh}</p>

        <div className="xr-tour-foot">
          <span className="xr-tour-dots" aria-hidden="true">
            {HOME_FLOATING_STEPS.map((item, idx) => (
              <span
                key={item.id}
                className="xr-tour-dot"
                data-active={idx === step ? "true" : "false"}
              />
            ))}
          </span>
          <span className="xr-tour-actions">
            {step > 0 && (
              <button
                type="button"
                className="xr-tour-prev"
                onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              >
                {isEn ? "Back" : "上一步"}
              </button>
            )}
            <button
              type="button"
              className="xr-tour-next"
              onClick={() => (isLast ? dismiss() : setStep((prev) => prev + 1))}
            >
              {isLast ? (isEn ? "Got it" : "知道了") : isEn ? "Next" : "下一步"}
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
