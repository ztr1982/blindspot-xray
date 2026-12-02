"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/i18n";
import styles from "./XRayTour.module.css";

/**
 * 沙盘新手引导 · 3 步只读聚光导览（条件 → 结果 → 摘要）
 * - 只读：不替用户预选条件、不在引导内做任何业务交互、不打开详情抽屉
 * - 绘制与拦截分离：box-shadow 只画聚光，另设全视口拦截层吃点击
 * - 记忆只在「走完」或「显式跳过」时写；找不到目标 / 切走页面一律不写
 */

const SEEN_KEY = "xray_tour_seen_v1";
const READINESS_TIMEOUT_MS = 8000;
const READINESS_TICK_MS = 200;

/** localStorage → sessionStorage → 本次会话内存，逐级降级 */
let sessionSeen = false;

export function hasSeenXRayTour(): boolean {
  if (sessionSeen) return true;
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(SEEN_KEY) === "1") return true;
  } catch {
    // 隐私模式或配额异常，继续降级
  }
  try {
    if (window.sessionStorage.getItem(SEEN_KEY) === "1") return true;
  } catch {
    // 忽略
  }
  return false;
}

function markTourSeen(): void {
  sessionSeen = true;
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
    return;
  } catch {
    // 降级到会话存储
  }
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // 再降级：仅靠 sessionSeen 变量兜底
  }
}

export type XRayTourCloseReason = "complete" | "skip" | "yield";

interface XRayTourProps {
  open: boolean;
  onClose: (reason: XRayTourCloseReason) => void;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}

function intersect(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right - left < 8 || bottom - top < 8) return null;
  return { left, top, right, bottom };
}

function toBox(rect: DOMRect): Box {
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth < 768;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** 引导之外的浮层（详情抽屉 / 条件 sheet / 侧栏抽屉 / 追问弹窗）都带 role="dialog"。
 *  引导气泡自身也是 role="dialog"，必须按「整棵引导子树」排除，否则守卫会把自己当外部浮层而闪退；
 *  同时忽略隐藏浮层，避免未打开的弹层误阻塞引导。 */
function hasForeignDialog(): boolean {
  const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
  for (let i = 0; i < dialogs.length; i++) {
    const el = dialogs[i];
    if (el.closest("[data-xr-tour]")) continue;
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

/** 实测吸顶栏底边，不硬编码 52 / 40 */
function stickyInset(): number {
  let inset = 0;
  const bars = document.querySelectorAll<HTMLElement>('header, [class*="sticky"]');
  for (let i = 0; i < bars.length; i++) {
    const el = bars[i];
    if (el.hasAttribute("data-xr-tour")) continue;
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

/** 元素是否真的渲染出来了（不含视口判断） */
function isRendered(el: HTMLElement): boolean {
  const cs = window.getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  if (Number(cs.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 8 && rect.height >= 8;
}

/** 与所有裁切祖先 + 视口求交，得到真正可见的矩形 */
function visibleBox(el: HTMLElement): Box | null {
  if (!isRendered(el)) return null;
  let box = toBox(el.getBoundingClientRect());
  let parent = el.parentElement;
  while (parent && parent !== document.body) {
    const cs = window.getComputedStyle(parent);
    const clips =
      cs.overflowX !== "visible" || cs.overflowY !== "visible";
    if (clips) {
      const next = intersect(box, toBox(parent.getBoundingClientRect()));
      if (!next) return null;
      box = next;
    }
    parent = parent.parentElement;
  }
  return intersect(box, {
    left: 0,
    top: 0,
    right: window.innerWidth,
    bottom: window.innerHeight,
  });
}

/** 最小必要滚动：纵向避开吸顶，横向只滚到目标刚好进入可视区 */
function ensureVisible(el: HTMLElement): void {
  const reduce = prefersReducedMotion();
  const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
  const inset = stickyInset();
  const safeTop = inset + 12;
  const safeBottom = window.innerHeight - 12;
  const rect = el.getBoundingClientRect();
  const wanted = Math.min(rect.height, Math.max(80, safeBottom - safeTop));

  let dy = 0;
  if (rect.top < safeTop) dy = rect.top - safeTop - 8;
  else if (rect.top + wanted > safeBottom) dy = rect.top + wanted - safeBottom + 8;
  if (Math.abs(dy) > 2) window.scrollBy({ top: dy, behavior });

  let parent = el.parentElement;
  while (parent && parent !== document.body) {
    const cs = window.getComputedStyle(parent);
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
      break;
    }
    parent = parent.parentElement;
  }
}

/** 按当前视口与图/表视图选锚点；取第一个真正渲染出来的候选 */
function pickTarget(step: number): HTMLElement | null {
  const mobile = isMobileViewport();
  const view =
    document.querySelector<HTMLElement>("[data-xr-view]")?.dataset.xrView ?? "chart";

  let selectors: string[];
  if (step === 0) {
    selectors = mobile
      ? ['[data-tour="conditions-mobile"]']
      : ['[data-tour="conditions"]'];
  } else if (step === 1) {
    selectors = mobile
      ? ['[data-tour="results-head-mobile"]']
      : view === "table"
        ? ['[data-tour="table"]']
        : ['[data-tour="board"]'];
  } else {
    selectors =
      !mobile && view === "table" ? ["[data-tour-row]"] : ["[data-tour-card]"];
  }

  for (let s = 0; s < selectors.length; s++) {
    const list = document.querySelectorAll<HTMLElement>(selectors[s]);
    for (let i = 0; i < list.length; i++) {
      if (isRendered(list[i])) return list[i];
    }
  }
  return null;
}

export function XRayTour({ open, onClose }: XRayTourProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [bubble, setBubble] = useState<{ left: number; top: number } | null>(null);

  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const finish = useCallback((reason: XRayTourCloseReason) => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (reason === "complete" || reason === "skip") markTourSeen();
    setReady(false);
    setSpot(null);
    setBubble(null);
    onCloseRef.current(reason);
    const back = restoreFocusRef.current;
    if (back && typeof back.focus === "function" && document.contains(back)) {
      back.focus({ preventScroll: true });
    }
  }, []);

  // 1. 启动门槛：无其它浮层 + 页面可见 + 第 1 步目标已挂载可见，最多等 8s
  useEffect(() => {
    if (!open) return;
    closedRef.current = false;
    setStep(0);
    setReady(false);
    setSpot(null);
    setBubble(null);
    restoreFocusRef.current = document.activeElement as HTMLElement | null;

    let tries = 0;
    const maxTries = Math.ceil(READINESS_TIMEOUT_MS / READINESS_TICK_MS);
    const timer = window.setInterval(() => {
      tries += 1;
      const blocked = hasForeignDialog() || document.visibilityState === "hidden";
      if (!blocked) {
        const target = pickTarget(0);
        if (target && visibleBox(target)) {
          window.clearInterval(timer);
          setReady(true);
          return;
        }
      }
      if (tries >= maxTries) {
        window.clearInterval(timer);
        finish("yield");
      }
    }, READINESS_TICK_MS);

    return () => window.clearInterval(timer);
  }, [open, finish]);

  // 2. 逐步定位：选目标 → 最小必要滚动 → 求交测量 → 气泡避让
  useEffect(() => {
    if (!open || !ready) return;

    let raf = 0;
    let misses = 0;
    let disposed = false;
    const target = pickTarget(step);

    if (!target) {
      if (step >= 2) finish("yield");
      else setStep((prev) => prev + 1);
      return;
    }

    ensureVisible(target);

    const measure = () => {
      if (disposed) return;
      const box = visibleBox(target);
      if (!box) {
        misses += 1;
        if (misses > 12) {
          if (step >= 2) finish("yield");
          else setStep((prev) => prev + 1);
        }
        return;
      }
      misses = 0;

      const pad = 6;
      const left = Math.max(4, box.left - pad);
      const top = Math.max(4, box.top - pad);
      const right = Math.min(window.innerWidth - 4, box.right + pad);
      const bottom = Math.min(window.innerHeight - 4, box.bottom + pad);
      setSpot({ left, top, width: right - left, height: bottom - top });

      const el = bubbleRef.current;
      const bw = el?.offsetWidth ?? 320;
      const bh = el?.offsetHeight ?? 150;
      const inset = stickyInset();
      const gap = 12;
      const maxTop = window.innerHeight - 12 - bh;

      let nextTop = bottom + gap;
      if (nextTop > maxTop) {
        const above = top - gap - bh;
        nextTop = above >= inset + 8 ? above : Math.max(inset + 8, maxTop);
      }
      let nextLeft = left + (right - left) / 2 - bw / 2;
      nextLeft = Math.min(
        Math.max(12, nextLeft),
        Math.max(12, window.innerWidth - 12 - bw),
      );
      setBubble({ left: nextLeft, top: nextTop });
    };

    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };

    measure();

    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    const mutation = new MutationObserver(schedule);
    mutation.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "data-xr-view"],
    });

    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);

    const guard = window.setInterval(() => {
      if (hasForeignDialog() || document.visibilityState === "hidden") finish("yield");
    }, 300);

    return () => {
      disposed = true;
      if (raf) window.cancelAnimationFrame(raf);
      observer.disconnect();
      mutation.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.clearInterval(guard);
    };
  }, [open, ready, step, finish]);

  // 3. 焦点落位与键盘操作
  useEffect(() => {
    if (!open || !ready) return;
    const el = bubbleRef.current;
    el?.focus({ preventScroll: true });

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        finish("skip");
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (step >= 2) finish("complete");
        else setStep((prev) => prev + 1);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setStep((prev) => Math.max(0, prev - 1));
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

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, ready, step, finish]);

  if (!open || !ready || !spot) return null;
  if (typeof document === "undefined") return null;

  const mobile = isMobileViewport();
  const titles = isEn
    ? [
        "Your situation is set — adjust anytime",
        "Then see what you can use",
        "Open a card to check the basis",
      ]
    : ["你的情况已带入，可随时调整", "选完条件，再看哪些能参考", "点开卡片核对依据"];
  const bodies = isEn
    ? [
        mobile
          ? 'Your choices are applied. Tap "Tune" to adjust them, or "Not sure" for help.'
          : 'Your choices are applied on the left. Adjust them anytime, or tap "Not sure" for help.',
        "Answers are split by your conditions, with reasons shown for mismatches.",
        "Read the Zhihu summary and its preconditions. When external sources are available, a cross-check is shown too.",
      ]
    : [
        mobile
          ? "刚才的选择已带入；之后可点「调条件」修改，拿不准可点「不清楚」。"
          : "刚才的选择已带入左侧；你可以随时修改，拿不准可点「不清楚」。",
        "回答会按当前条件分流，条件不合的会标出原因。",
        "查看知乎摘要与适用前提；有可用站外资料时，也会展示核对信息。",
      ];

  const isLast = step >= 2;

  return createPortal(
    <div className={styles.root} data-xr-tour="true">
      <div className={styles.blocker} aria-hidden="true" />
      <div className={styles.visual} aria-hidden="true">
        <div
          className={styles.spot}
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
        aria-label={isEn ? "Sandbox quick guide" : "沙盘新手引导"}
        tabIndex={-1}
        className={styles.bubble}
        style={{
          left: `${bubble?.left ?? 12}px`,
          top: `${bubble?.top ?? 12}px`,
          visibility: bubble ? "visible" : "hidden",
        }}
      >
        <div className={styles.head}>
          <span className={styles.step}>
            {isEn ? `Step ${step + 1} / 3` : `第 ${step + 1} / 3 步`}
          </span>
          <button type="button" className={styles.skip} onClick={() => finish("skip")}>
            {isEn ? "Skip" : "跳过"}
          </button>
        </div>

        <div aria-live="polite">
          <h2 className={styles.title}>{titles[step]}</h2>
          <p className={styles.body}>{bodies[step]}</p>
        </div>

        <div className={styles.foot}>
          <span className={styles.dots} aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className={styles.dot}
                data-active={index === step ? "true" : "false"}
              />
            ))}
          </span>
          <span className={styles.actions}>
            {step > 0 && (
              <button
                type="button"
                className={styles.prev}
                onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              >
                {isEn ? "Back" : "上一步"}
              </button>
            )}
            <button
              type="button"
              className={styles.next}
              onClick={() => (isLast ? finish("complete") : setStep((prev) => prev + 1))}
            >
              {isLast ? (isEn ? "Start exploring" : "开始使用") : isEn ? "Next" : "下一步"}
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
