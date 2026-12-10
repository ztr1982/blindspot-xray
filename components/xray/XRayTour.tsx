"use client";

import React from "react";
import { SpotlightTour, type SpotlightTourCloseReason } from "./SpotlightTour";
import {
  TOUR_STORAGE_KEYS,
  XRAY_OUTER_STEPS,
  hasSeenTour,
} from "./tour-configs";

/**
 * 沙盘新手引导 · 6 步只读聚光导览
 * （条件与看山 AI → 来源过滤 → 个人情况与参考链接 → 画布/表格分流 → 点开卡片 → 观点分布与★最贴近）
 */

export function hasSeenXRayTour(): boolean {
  return hasSeenTour(TOUR_STORAGE_KEYS.xrayOuter);
}

export type XRayTourCloseReason = SpotlightTourCloseReason;

interface XRayTourProps {
  open: boolean;
  onClose: (reason: XRayTourCloseReason) => void;
}

export function XRayTour({ open, onClose }: XRayTourProps) {
  return (
    <SpotlightTour
      open={open}
      steps={XRAY_OUTER_STEPS}
      storageKey={TOUR_STORAGE_KEYS.xrayOuter}
      ariaLabelZh="沙盘新手引导"
      ariaLabelEn="Sandbox quick guide"
      finishLabelZh="开始使用"
      finishLabelEn="Start exploring"
      onClose={onClose}
    />
  );
}
