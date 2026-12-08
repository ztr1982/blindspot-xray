"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/i18n";
import { markTourSeen, type SpotlightStepConfig, type TourTargetContext } from "./tour-configs";

/**
 * 通用只读聚光导览组件：
 * - 动态可达步骤序列：仅纳入当前真实渲染可见的目标锚点，连续编号不跳号
 * - 绘制层与点击拦截层分离：box-shadow 只负责挖孔视觉，透明遮罩拦截误触
 * - 容器内与窗口双级最小滚动，兼容内部抽屉滚动且不误触外层弹窗守卫
 * - 记忆只在「走完」或「显式跳过」时写入；被动让位或目标缺失一律不写已读
 */

const READINESS_TIMEOUT_MS = 8000;
const READINESS_TICK_MS = 180;

export type SpotlightTourCloseReason = "complete" | "skip" | "yield";

export interface SpotlightTourProps {
  open: boolean;
  steps: readonly SpotlightStepConfig[];
  storageKey: string;
  ariaLabelZh: string;
  ariaLabelEn: string;
  finishLabelZh?: string;
  finishLabelEn?: string;
  /** 若引导自身位于某固定 dialog 内（例如详情抽屉），传其唯一属性选择器以避免把自己判成外部冲突弹层 */
  allowDialogSelector?: string;
  /** 可选覆盖当前视图标识，缺省从 DOM `[data-xr-view]` 读取 */
  viewMode?: string;
  /** 允许调用方传入额外就绪条件（如等待抽屉进入动画结束） */
  waitUntilReady?: boolean;
  /** 优先将气泡置于高亮区左侧（左侧空间不足时自动回退上下避让） */
  placement?: "auto" | "left";
  onClose: (reason: SpotlightTourCloseReason) => void;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function intersectBox(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right - left < 8 || bottom - top < 8) return null;
  return { left, top, right, bottom };
}

export function toBox(rect: DOMRect): Box {
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

export function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth < 768;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getTourContext(viewModeOverride?: string): TourTargetContext {
  const mobile = isMobileViewport();
  const viewMode =
    viewModeOverride ??
    document.querySelector<HTMLElement>("[data-xr-view]")?.dataset.xrView ??
    "chart";
  return { isMobile: mobile, viewMode };
}

function hasForeignDialog(allowDialogSelector?: string): boolean {
  const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
  for (let i = 0; i < dialogs.length; i++) {
    const el = dialogs[i];
    if (el.closest("[data-xr-tour]")) continue;
    if (allowDialogSelector && el.matches(allowDialogSelector)) continue;
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") continue;
    if (el.getClientRects().length === 0) continue;
    const cs = window.getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 && rect.height < 2) continue;
    return true;
  }
  return false;
}

export function stickyInset(ignoreHeaderOutsideSelector?: string): number {
  let inset = 0;
  const bars = document.querySelectorAll<HTMLElement>('header, [class*="sticky"]');
  for (let i = 0; i < bars.length; i++) {
    const el = bars[i];
    if (el.hasAttribute("data-xr-tour")) continue;
    if (ignoreHeaderOutsideSelector && !el.closest(ignoreHeaderOutsideSelector)) continue;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    if (cs.position !== "sticky" && cs.position !== "fixed") continue;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0 || rect.top > 4) continue;
    if (rect.width < window.innerWidth * 0.5) continue;
    inset = Math.max(inset, rect.bottom);
  }
  return inset;
}

export function isRendered(el: HTMLElement): boolean {
  const cs = window.getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  if (Number(cs.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 8 && rect.height >= 8;
}

export function visibleBox(el: HTMLElement): Box | null {
  if (!isRendered(el)) return null;
  let box = toBox(el.getBoundingClientRect());
  let parent = el.parentElement;
  while (parent && parent !== document.body) {
    const cs = window.getComputedStyle(parent);
    const clips = cs.overflowX !== "visible" || cs.overflowY !== "visible";
    if (clips) {
      const next = intersectBox(box, toBox(parent.getBoundingClientRect()));
      if (!next) return null;
      box = next;
    }
    parent = parent.parentElement;
  }
  return intersectBox(box, {
    left: 0,
    top: 0,
    right: window.innerWidth,
    bottom: window.innerHeight,
  });
}

function isStickyOrFixedToViewport(el: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const pos = window.getComputedStyle(cur).position;
    if (pos === "fixed" || pos === "sticky") return true;
    cur = cur.parentElement;
  }
  return false;
}

export function ensureVisible(
  el: HTMLElement,
  allowDialogSelector?: string,
): void {
  const reduce = prefersReducedMotion();
  const behavior: ScrollBehavior = reduce ? "auto" : "smooth";

  // 1. 先处理最近的内层可滚动祖先（如右侧详情抽屉主体或表格横向容器）
  let parent = el.parentElement;
  let crossedFixedShell = false;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const cs = window.getComputedStyle(parent);
    if (cs.position === "fixed") {
      crossedFixedShell = true;
    }
    if (
      (cs.overflowY === "auto" || cs.overflowY === "scroll" || cs.overflowY === "overlay") &&
      parent.scrollHeight > parent.clientHeight + 4
    ) {
      const pr = parent.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const wantedH = Math.min(er.height, Math.max(80, pr.height - 24));
      let dy = 0;
      if (er.top < pr.top + 12) dy = er.top - (pr.top + 16);
      else if (er.top + wantedH > pr.bottom - 12) dy = er.top + wantedH - (pr.bottom - 16);
      if (Math.abs(dy) > 2) parent.scrollBy({ top: dy, behavior });
    }
    if (
      (cs.overflowX === "auto" || cs.overflowX === "scroll") &&
      parent.scrollWidth > parent.clientWidth + 4
    ) {
      const pr = parent.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      let dx = 0;
      if (er.left < pr.left + 8) dx = er.left - pr.left - 16;
      else if (er.right > pr.right - 8) dx = er.right - pr.right + 16;
      if (Math.abs(dx) > 2) parent.scrollBy({ left: dx, behavior });
    }
    if (crossedFixedShell) break;
    parent = parent.parentElement;
  }

  // 2. 固定容器或 sticky 元素无需滚动浏览器主视口
  if (crossedFixedShell || isStickyOrFixedToViewport(el)) return;

  const inset = stickyInset(allowDialogSelector);
  const safeTop = inset + 12;
  const safeBottom = window.innerHeight - 12;
  const rect = el.getBoundingClientRect();
  const wanted = Math.min(rect.height, Math.max(80, safeBottom - safeTop));

  let dy = 0;
  if (rect.top < safeTop) dy = rect.top - safeTop - 8;
  else if (rect.top + wanted > safeBottom) dy = rect.top + wanted - safeBottom + 8;
  if (Math.abs(dy) > 2) window.scrollBy({ top: dy, behavior });
}

function pickTargetBySelectors(selectors: readonly string[]): HTMLElement | null {
  for (let s = 0; s < selectors.length; s++) {
    const list = document.querySelectorAll<HTMLElement>(selectors[s]);
    for (let i = 0; i < list.length; i++) {
      if (isRendered(list[i])) return list[i];
    }
  }
  return null;
}

function resolveReachableSteps(
  steps: readonly SpotlightStepConfig[],
  ctx: TourTargetContext,
): Array<{ config: SpotlightStepConfig; target: HTMLElement }> {
  const result: Array<{ config: SpotlightStepConfig; target: HTMLElement }> = [];
  for (let i = 0; i < steps.length; i++) {
    const cfg = steps[i];
    const selectors = cfg.resolveSelectors(ctx);
    if (!selectors.length) continue;
    const target = pickTargetBySelectors(selectors);
    if (target) {
      result.push({ config: cfg, target });
    }
  }
  return result;
}

export function computePopoverPosition(
  spot: Box,
  bw: number,
  bh: number,
  inset: number,
  placement: "auto" | "left" = "auto",
): { left: number; top: number; maxWidth?: number } {
  const gap = 12;
  const maxTop = Math.max(inset + 8, window.innerHeight - 12 - bh);
  if (placement === "left") {
    const availLeft = Math.floor(spot.left - 24);
    if (availLeft >= 220) {
      const targetMaxW = Math.min(350, availLeft);
      const effectiveW = Math.min(bw, targetMaxW);
      const nextLeft = Math.max(12, spot.left - 12 - effectiveW);
      const spotMidY = (spot.top + spot.bottom) / 2;
      const nextTop = Math.min(Math.max(inset + 8, spotMidY - bh / 2), maxTop);
      return { left: nextLeft, top: nextTop, maxWidth: targetMaxW };
    }
  }
  let nextTop = spot.bottom + gap;
  if (nextTop > maxTop) {
    const above = spot.top - gap - bh;
    nextTop = above >= inset + 8 ? above : maxTop;
  }
  let nextLeft = spot.left + (spot.right - spot.left) / 2 - bw / 2;
  nextLeft = Math.min(
    Math.max(12, nextLeft),
    Math.max(12, window.innerWidth - 12 - bw),
  );
  return { left: nextLeft, top: nextTop };
}

export function SpotlightTour({
  open,
  steps,
  storageKey,
  ariaLabelZh,
  ariaLabelEn,
  finishLabelZh = "开始使用",
  finishLabelEn = "Start exploring",
  allowDialogSelector,
  viewMode,
  waitUntilReady = true,
  placement = "auto",
  onClose,
}: SpotlightTourProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [ready, setReady] = useState(false);
  const [reachableIds, setReachableIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [bubble, setBubble] = useState<{ left: number; top: number; maxWidth?: number } | null>(null);

  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const finish = useCallback(
    (reason: SpotlightTourCloseReason) => {
      if (closedRef.current) return;
      closedRef.current = true;
      if (reason === "complete" || reason === "skip") {
        markTourSeen(storageKey);
      }
      setReady(false);
      setReachableIds([]);
      setActiveId(null);
      setSpot(null);
      setBubble(null);
      onCloseRef.current(reason);
      const back = restoreFocusRef.current;
      if (back && typeof back.focus === "function" && document.contains(back)) {
        back.focus({ preventScroll: true });
      }
    },
    [storageKey],
  );

  // 1. 启动门槛：外部弹窗不互斥 + 页面可见 + 至多等 8s 找到首个可见步骤
  useEffect(() => {
    if (!open || !waitUntilReady) return;
    closedRef.current = false;
    setReady(false);
    setReachableIds([]);
    setActiveId(null);
    setSpot(null);
    setBubble(null);
    restoreFocusRef.current = document.activeElement as HTMLElement | null;

    const tryInit = () => {
      if (hasForeignDialog(allowDialogSelector) || document.visibilityState === "hidden") {
        return false;
      }
      const ctx = getTourContext(viewMode);
      const list = resolveReachableSteps(stepsRef.current, ctx);
      if (list.length > 0) {
        setReachableIds(list.map((item) => item.config.id));
        setActiveId(list[0].config.id);
        setReady(true);
        return true;
      }
      return false;
    };

    if (tryInit()) return;

    let tries = 0;
    const maxTries = Math.ceil(READINESS_TIMEOUT_MS / READINESS_TICK_MS);
    const timer = window.setInterval(() => {
      tries += 1;
      if (tryInit()) {
        window.clearInterval(timer);
        return;
      }
      if (tries >= maxTries) {
        window.clearInterval(timer);
        finish("yield");
      }
    }, READINESS_TICK_MS);

    return () => window.clearInterval(timer);
  }, [open, waitUntilReady, allowDialogSelector, viewMode, finish]);

  // 2. 逐步测量定位 + 缺失自动顺延下一步
  useEffect(() => {
    if (!open || !ready || !activeId) return;

    let disposed = false;
    let raf = 0;
    let misses = 0;

    const advanceOrYield = () => {
      const ctx = getTourContext(viewMode);
      const nextList = resolveReachableSteps(stepsRef.current, ctx);
      const nextIds = nextList.map((item) => item.config.id);
      if (nextIds.length === 0) {
        finish("yield");
        return;
      }
      const fullOrderIdx = stepsRef.current.findIndex((s) => s.id === activeId);
      const nextReachable = nextList.find((item) => {
        const idx = stepsRef.current.findIndex((s) => s.id === item.config.id);
        return idx > fullOrderIdx;
      });
      setReachableIds(nextIds);
      if (nextReachable) {
        setActiveId(nextReachable.config.id);
      } else {
        finish("yield");
      }
    };

    const currentStepCfg = stepsRef.current.find((s) => s.id === activeId);
    if (!currentStepCfg) {
      advanceOrYield();
      return;
    }

    const ctx = getTourContext(viewMode);
    const target = pickTargetBySelectors(currentStepCfg.resolveSelectors(ctx));
    if (!target) {
      advanceOrYield();
      return;
    }

    ensureVisible(target, allowDialogSelector);
    const scrollGraceUntil = Date.now() + (prefersReducedMotion() ? 120 : 950);
    let lastMissAt = 0;

    const measure = () => {
      if (disposed) return;
      const liveCtx = getTourContext(viewMode);
      const freshTarget = pickTargetBySelectors(currentStepCfg.resolveSelectors(liveCtx));
      const box = freshTarget ? visibleBox(freshTarget) : null;
      if (!box) {
        const now = Date.now();
        if (now < scrollGraceUntil) {
          return;
        }
        if (now - lastMissAt >= 120) {
          misses += 1;
          lastMissAt = now;
          if (misses === 2 && freshTarget) {
            ensureVisible(freshTarget, allowDialogSelector);
          }
          if (misses > 6) {
            advanceOrYield();
          }
        }
        return;
      }
      misses = 0;

      // 若视口改变导致可见步数变化（如桌面<->手机），同步可达 ID 队列以保持连贯计数
      const currentReachable = resolveReachableSteps(stepsRef.current, liveCtx).map(
        (item) => item.config.id,
      );
      setReachableIds((prev) =>
        prev.length === currentReachable.length && prev.every((id, idx) => id === currentReachable[idx])
          ? prev
          : currentReachable,
      );

      const pad = currentStepCfg.pad ?? 6;
      const left = Math.max(4, box.left - pad);
      const top = Math.max(4, box.top - pad);
      const right = Math.min(window.innerWidth - 4, box.right + pad);
      const bottom = Math.min(window.innerHeight - 4, box.bottom + pad);
      setSpot({ left, top, width: right - left, height: bottom - top });

      const el = bubbleRef.current;
      const bw = el?.offsetWidth ?? 320;
      const bh = el?.offsetHeight ?? 150;
      const inset = allowDialogSelector ? 8 : stickyInset();
      setBubble(computePopoverPosition({ left, top, right, bottom }, bw, bh, inset, placement));
    };

    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };

    measure();
    // 兼容左侧收窄换行及平滑滚动落地：先立即校准尺寸，再随滚动落地二次校准
    const settleTimer1 = window.setTimeout(measure, 40);
    const settleTimer2 = window.setTimeout(measure, prefersReducedMotion() ? 60 : 580);

    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    const mutation = new MutationObserver((records) => {
      if (
        records.every((record) => {
          const el = record.target as HTMLElement | null;
          return Boolean(el && typeof el.closest === "function" && el.closest("[data-xr-tour]"));
        })
      ) {
        return;
      }
      schedule();
    });
    mutation.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "data-xr-view"],
    });

    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);

    const guard = window.setInterval(() => {
      if (hasForeignDialog(allowDialogSelector) || document.visibilityState === "hidden") {
        finish("yield");
        return;
      }
      if (Date.now() >= scrollGraceUntil) {
        measure();
      }
    }, 220);

    return () => {
      disposed = true;
      window.clearTimeout(settleTimer1);
      window.clearTimeout(settleTimer2);
      if (raf) window.cancelAnimationFrame(raf);
      observer.disconnect();
      mutation.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.clearInterval(guard);
    };
  }, [open, ready, activeId, allowDialogSelector, viewMode, placement, finish]);

  const activeIndex = reachableIds.indexOf(activeId ?? "");
  const totalSteps = reachableIds.length;
  const isLast = activeIndex >= 0 && activeIndex >= totalSteps - 1;

  const goPrev = useCallback(() => {
    if (activeIndex > 0) setActiveId(reachableIds[activeIndex - 1]);
  }, [activeIndex, reachableIds]);

  const goNext = useCallback(() => {
    if (activeIndex < 0 || activeIndex >= reachableIds.length - 1) {
      finish("complete");
    } else {
      setActiveId(reachableIds[activeIndex + 1]);
    }
  }, [activeIndex, reachableIds, finish]);

  // 3. 焦点约束与键盘操作
  useEffect(() => {
    if (!open || !ready || !activeId) return;
    const el = bubbleRef.current;
    el?.focus({ preventScroll: true });

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish("skip");
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key !== "Tab") return;
      const root = bubbleRef.current;
      if (!root) return;
      const focusables = root.querySelectorAll<HTMLElement>("button");
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === root)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [open, ready, activeId, finish, goNext, goPrev]);

  if (!open || !ready || !spot || !activeId || activeIndex < 0) return null;
  if (typeof document === "undefined") return null;

  const stepConfig = steps.find((s) => s.id === activeId);
  if (!stepConfig) return null;

  const mobile = isMobileViewport();
  const titleObj = mobile && stepConfig.mobileTitle ? stepConfig.mobileTitle : stepConfig.title;
  const bodyObj = mobile && stepConfig.mobileBody ? stepConfig.mobileBody : stepConfig.body;
  const title = isEn ? titleObj.en : titleObj.zh;
  const body = isEn ? bodyObj.en : bodyObj.zh;

  return createPortal(
    <div
      className="xr-tour-root"
      data-xr-tour="true"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="xr-tour-blocker" aria-hidden="true" />
      <div className="xr-tour-visual" aria-hidden="true">
        <div
          className="xr-tour-spot"
          style={{
            left: `${spot.left}px`,
            top: `${spot.top}px`,
            width: `${spot.width}px`,
            height: `${spot.height}px`,
          }}
        />
      </div>

      <div
        ref={bubbleRef}
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? ariaLabelEn : ariaLabelZh}
        tabIndex={-1}
        className="xr-tour-bubble"
        style={{
          left: `${bubble?.left ?? 12}px`,
          top: `${bubble?.top ?? 12}px`,
          ...(bubble?.maxWidth ? { maxWidth: `${bubble.maxWidth}px` } : {}),
          visibility: bubble ? "visible" : "hidden",
        }}
      >
        <div className="xr-tour-head">
          <span className="xr-tour-step">
            {isEn
              ? `Step ${activeIndex + 1} / ${totalSteps}`
              : `第 ${activeIndex + 1} / ${totalSteps} 步`}
          </span>
          <button type="button" className="xr-tour-skip" onClick={() => finish("skip")}>
            {isEn ? "Skip" : "跳过"}
          </button>
        </div>

        <div aria-live="polite">
          <h2 className="xr-tour-title">{title}</h2>
          <p className="xr-tour-body">{body}</p>
        </div>

        <div className="xr-tour-foot">
          <span className="xr-tour-dots" aria-hidden="true">
            {reachableIds.map((id, index) => (
              <span
                key={id}
                className="xr-tour-dot"
                data-active={index === activeIndex ? "true" : "false"}
              />
            ))}
          </span>
          <span className="xr-tour-actions">
            {activeIndex > 0 && (
              <button type="button" className="xr-tour-prev" onClick={goPrev}>
                {isEn ? "Back" : "上一步"}
              </button>
            )}
            <button type="button" className="xr-tour-next" onClick={goNext}>
              {isLast
                ? isEn
                  ? finishLabelEn
                  : finishLabelZh
                : isEn
                  ? "Next"
                  : "下一步"}
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
