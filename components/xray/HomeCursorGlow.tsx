"use client";

import React, { useEffect, useRef } from "react";

export interface HomeCursorGlowProps {
  stageRef: React.RefObject<HTMLElement | null>;
  /** 可选：页面上是否有需要「跟着鼠标看」的看山挂件。没有就只做背景光晕。 */
  kanshanRef?: React.RefObject<HTMLElement | null>;
  lookAtSearch?: boolean;
}

const LERP_FACTOR = 0.12;
const GLOW_STOP_DELTA_PX = 0.35;
const NORM_STOP_DELTA = 0.002;
const SEARCH_LOOK_X = -0.82;
const SEARCH_LOOK_Y = 0.32;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function HomeCursorGlow({
  stageRef,
  kanshanRef,
  lookAtSearch = false,
}: HomeCursorGlowProps) {
  const lookAtSearchRef = useRef(lookAtSearch);
  lookAtSearchRef.current = lookAtSearch;

  const wakeLookAtSearchRef = useRef<((looking: boolean) => void) | null>(null);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof window === "undefined") return;

    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!finePointer || reducedMotion) {
      wakeLookAtSearchRef.current = null;
      return;
    }

    const rectCache: {
      stage: DOMRect | null;
      kanshan: DOMRect | null;
    } = {
      stage: stageEl.getBoundingClientRect(),
      kanshan: kanshanRef?.current
        ? kanshanRef.current.getBoundingClientRect()
        : null,
    };

    const refreshRects = () => {
      const sEl = stageRef.current;
      if (sEl) {
        rectCache.stage = sEl.getBoundingClientRect();
      }
      const kEl = kanshanRef?.current;
      if (kEl) {
        rectCache.kanshan = kEl.getBoundingClientRect();
      }
    };

    const initStage = rectCache.stage;
    const initWidth = initStage && initStage.width > 0 ? initStage.width : 0;
    const initHeight = initStage && initStage.height > 0 ? initStage.height : 0;

    let hasGlowCoords = initWidth > 0 && initHeight > 0;
    let curX = hasGlowCoords ? initWidth * 0.72 : 0;
    let curY = hasGlowCoords ? initHeight * 0.48 : 0;
    let targetX = curX;
    let targetY = curY;

    let curNormX = 0;
    let curNormY = 0;
    let targetNormX = lookAtSearchRef.current ? SEARCH_LOOK_X : 0;
    let targetNormY = lookAtSearchRef.current ? SEARCH_LOOK_Y : 0;

    let isPointerInside = false;
    let lastClientX = 0;
    let lastClientY = 0;
    let rafId: number | null = null;

    const computePointerNorm = (clientX: number, clientY: number) => {
      let kRect = rectCache.kanshan;
      if (!kRect || kRect.width <= 0) {
        const kEl = kanshanRef?.current;
        if (kEl) {
          kRect = kEl.getBoundingClientRect();
          rectCache.kanshan = kRect;
        }
      }
      if (!kRect || kRect.width <= 0) {
        return { x: 0, y: 0 };
      }
      const sRect = rectCache.stage;
      const centerX = kRect.left + kRect.width * 0.5;
      const centerY = kRect.top + kRect.height * 0.5;
      const spanX = Math.max(340, (sRect ? sRect.width : 1040) * 0.52);
      const spanY = Math.max(260, (sRect ? sRect.height : 680) * 0.52);
      return {
        x: clamp((clientX - centerX) / spanX, -1, 1),
        y: clamp((clientY - centerY) / spanY, -1, 1),
      };
    };

    const writeStageVars = () => {
      const target = stageRef.current;
      if (!target) return;
      if (hasGlowCoords) {
        target.style.setProperty("--glow-x", `${curX.toFixed(1)}px`);
        target.style.setProperty("--glow-y", `${curY.toFixed(1)}px`);
      }
      target.style.setProperty(
        "--mouse-norm-x",
        clamp(curNormX, -1, 1).toFixed(3),
      );
      target.style.setProperty(
        "--mouse-norm-y",
        clamp(curNormY, -1, 1).toFixed(3),
      );
    };

    const tick = () => {
      curX += (targetX - curX) * LERP_FACTOR;
      curY += (targetY - curY) * LERP_FACTOR;
      curNormX += (targetNormX - curNormX) * LERP_FACTOR;
      curNormY += (targetNormY - curNormY) * LERP_FACTOR;

      const glowDelta = hasGlowCoords
        ? Math.hypot(targetX - curX, targetY - curY)
        : 0;
      const normDelta = Math.hypot(
        targetNormX - curNormX,
        targetNormY - curNormY,
      );

      if (glowDelta < GLOW_STOP_DELTA_PX && normDelta < NORM_STOP_DELTA) {
        curX = targetX;
        curY = targetY;
        curNormX = targetNormX;
        curNormY = targetNormY;
        writeStageVars();
        rafId = null;
        return;
      }

      writeStageVars();
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerEnter = () => {
      refreshRects();
      isPointerInside = true;
      stageRef.current?.style.setProperty("--glow-active", "1");
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!rectCache.stage || rectCache.stage.width <= 0) {
        refreshRects();
      }
      if (!isPointerInside) {
        isPointerInside = true;
        stageRef.current?.style.setProperty("--glow-active", "1");
      }

      lastClientX = e.clientX;
      lastClientY = e.clientY;

      const sRect = rectCache.stage;
      if (sRect && sRect.width > 0) {
        const nextX = e.clientX - sRect.left;
        const nextY = e.clientY - sRect.top;
        if (!hasGlowCoords) {
          hasGlowCoords = true;
          curX = nextX;
          curY = nextY;
        }
        targetX = nextX;
        targetY = nextY;
      }

      if (!lookAtSearchRef.current) {
        const norm = computePointerNorm(e.clientX, e.clientY);
        targetNormX = norm.x;
        targetNormY = norm.y;
      }

      ensureLoop();
    };

    const handlePointerLeave = () => {
      isPointerInside = false;
      stageRef.current?.style.setProperty("--glow-active", "0.6");
      if (!lookAtSearchRef.current) {
        targetNormX = 0;
        targetNormY = 0;
        ensureLoop();
      }
    };

    wakeLookAtSearchRef.current = (looking: boolean) => {
      if (looking) {
        targetNormX = SEARCH_LOOK_X;
        targetNormY = SEARCH_LOOK_Y;
      } else if (isPointerInside) {
        const norm = computePointerNorm(lastClientX, lastClientY);
        targetNormX = norm.x;
        targetNormY = norm.y;
      } else {
        targetNormX = 0;
        targetNormY = 0;
      }
      ensureLoop();
    };

    if (lookAtSearchRef.current) {
      ensureLoop();
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        refreshRects();
      });
      resizeObserver.observe(stageEl);
    }

    stageEl.addEventListener("pointerenter", handlePointerEnter);
    stageEl.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    stageEl.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("resize", refreshRects, { passive: true });
    window.addEventListener("scroll", refreshRects, {
      passive: true,
      capture: true,
    });

    return () => {
      wakeLookAtSearchRef.current = null;
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      stageEl.removeEventListener("pointerenter", handlePointerEnter);
      stageEl.removeEventListener("pointermove", handlePointerMove);
      stageEl.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("resize", refreshRects);
      window.removeEventListener("scroll", refreshRects, true);
    };
  }, [stageRef, kanshanRef]);

  useEffect(() => {
    wakeLookAtSearchRef.current?.(lookAtSearch);
  }, [lookAtSearch]);

  return (
    <div aria-hidden="true" className="xh-cursor-glow pointer-events-none" />
  );
}
