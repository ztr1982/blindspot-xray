"use client";

import React, { useId } from "react";
import styles from "./DecisionRoadScene.module.css";

export interface DecisionRoadSceneProps {
  instant?: boolean;
  departing?: boolean;
}

// One continuous outline, including the two rounded inlets between branches.
// There are no overlapping branch plates or separate shadows at the junction.
const ROAD = "M -220 900 L 900 620 L 1400 450 L 1403 452 L 1068 607 Q 1038 627 1090 617 L 2000 455 L 2004 457 L 1125 641 Q 1097 650 1153 643 L 2600 460 L 2604 462 L 1003 680 L -220 1230 Z";
const BLUE_EDGE = "M -220 900 L 900 620 L 915 630 L -220 936 Z";

export function DecisionRoadScene({ instant = false, departing = false }: DecisionRoadSceneProps) {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `decision-road-${uid}-${name}`;

  return (
    <div className={styles.scene} aria-hidden="true" data-instant={instant ? "true" : "false"} data-departing={departing ? "true" : "false"}>
      <svg className={styles.canvas} viewBox="0 0 1600 1000" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={id("surface")} x1="180" y1="1050" x2="1550" y2="450" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--dr-road-dark)" />
            <stop offset="0.48" stopColor="var(--dr-road-mid)" />
            <stop offset="0.77" stopColor="var(--dr-road-dark)" />
            <stop offset="1" stopColor="var(--dr-road-mid)" />
          </linearGradient>
          <linearGradient id={id("blue")} x1="-200" y1="930" x2="940" y2="620" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--dr-blue-start)" />
            <stop offset="0.78" stopColor="var(--dr-blue-end)" />
            <stop offset="1" stopColor="var(--dr-blue-start)" />
          </linearGradient>
          <radialGradient id={id("light")} cx="0.42" cy="0.3" r="0.72">
            <stop offset="0" stopColor="var(--dr-light)" stopOpacity="0.24" />
            <stop offset="0.48" stopColor="var(--dr-light)" stopOpacity="0.04" />
            <stop offset="1" stopColor="var(--dr-light)" stopOpacity="0" />
          </radialGradient>
          <filter id={id("shadow")} x="-8%" y="-12%" width="116%" height="130%" colorInterpolationFilters="sRGB">
            <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="var(--dr-shadow)" floodOpacity="0.18" />
          </filter>
          <clipPath id={id("growth")} clipPathUnits="userSpaceOnUse">
            {/* One oblique advancing front drives trunk and branches at the same
                projected speed. No branch delay or easing restarts at the fork. */}
            <path className={styles.growthFront} data-road-growth d="M -5000 -1200 L -1100 -1200 L -100 1800 L -5000 1800 Z" />
          </clipPath>
        </defs>
        <g clipPath={departing ? undefined : `url(#${id("growth")})`}>
          <g className={styles.camera} filter={`url(#${id("shadow")})`}>
            <path className={styles.roadSurface} data-road-surface d={ROAD} fill={`url(#${id("surface")})`} />
            <path className={styles.roadSurface} d={ROAD} fill={`url(#${id("light")})`} />
            <path className={styles.blueSurface} d={BLUE_EDGE} fill={`url(#${id("blue")})`} />
            <path className={styles.blueSurface} d={BLUE_EDGE} fill="none" stroke="var(--dr-blue-highlight)" strokeWidth="0.8" />
          </g>
        </g>
      </svg>
      <div className={styles.horizonMist} />
    </div>
  );
}
