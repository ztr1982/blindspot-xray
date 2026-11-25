import React, { useId } from "react";

interface XRayLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: 28,
  md: 34,
  lg: 42,
};

export function XRayLogo({ size = "md", className = "" }: XRayLogoProps) {
  const px = SIZE_MAP[size];
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const bgGradId = `xray-logo-bg-${safeId}`;
  const auraGradId = `xray-logo-aura-${safeId}`;
  const headGradId = `xray-logo-head-${safeId}`;
  const visorGradId = `xray-logo-visor-${safeId}`;

  return (
    <span
      className={`xray-logo-badge relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0F172A] ${className}`}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={bgGradId}
            x1="0"
            y1="0"
            x2="36"
            y2="36"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#152442" />
            <stop offset="55%" stopColor="#0D162B" />
            <stop offset="100%" stopColor="#080D1A" />
          </linearGradient>
          <radialGradient
            id={auraGradId}
            cx="50%"
            cy="52%"
            r="50%"
          >
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
            <stop offset="60%" stopColor="#0066FF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0066FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient
            id={headGradId}
            cx="32%"
            cy="26%"
            r="75%"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#F4F6FA" />
            <stop offset="100%" stopColor="#DCE3EF" />
          </radialGradient>
          <linearGradient
            id={visorGradId}
            x1="9"
            y1="16"
            x2="22"
            y2="23"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#0066FF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        {/* 科技深蓝光学实验室圆角底框 */}
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9"
          fill={`url(#${bgGradId})`}
          stroke="rgba(148,163,184,0.32)"
          strokeWidth="1"
        />

        {/* 背后柔和光学辉光 */}
        <circle cx="18" cy="18.8" r="12.5" fill={`url(#${auraGradId})`} />

        {/* 实验室四角极简取景标尺 */}
        <path
          d="M6.5 10.5V7.5C6.5 6.95 6.95 6.5 7.5 6.5H10.5"
          stroke="#64748B"
          strokeOpacity="0.85"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M25.5 6.5H28.5C29.05 6.5 29.5 6.95 29.5 7.5V10.5"
          stroke="#64748B"
          strokeOpacity="0.85"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M6.5 25.5V28.5C6.5 29.05 6.95 29.5 7.5 29.5H10.5"
          stroke="#64748B"
          strokeOpacity="0.85"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M25.5 29.5H28.5C29.05 29.5 29.5 29.05 29.5 28.5V25.5"
          stroke="#64748B"
          strokeOpacity="0.85"
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        {/* 戴 X-Ray 护目镜的刘看山纯白狐狸正侧头像（双尖耳 + 蓝荧光护目镜 + 标志圆黑鼻头） */}
        <path
          d="M 7.8 14.8
             C 8.1 9.6, 9.3 7.6, 10.6 7.6
             C 11.8 7.6, 12.7 10.1, 13.4 12.8
             L 15.6 12.8
             C 16.3 10.0, 17.3 7.8, 18.6 7.8
             C 19.9 7.8, 20.9 10.1, 21.1 15.0
             C 24.7 15.7, 27.4 17.5, 27.4 20.5
             C 27.4 23.5, 24.7 25.2, 21.0 25.8
             L 21.1 28.4
             C 18.0 30.1, 10.7 30.1, 7.6 28.4
             C 7.2 24.2, 7.4 18.6, 7.8 14.8 Z"
          fill={`url(#${headGradId})`}
          stroke="#CBD5E1"
          strokeOpacity="0.55"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* 隐约可见的黑豆眼 */}
        <circle cx="12.6" cy="19.8" r="1.2" fill="#0F172A" />
        <circle cx="18.3" cy="19.8" r="1.2" fill="#0F172A" />

        {/* 知乎蓝荧光 X-Ray 光学护目镜 */}
        <rect
          x="9.3"
          y="16.7"
          width="12.6"
          height="6.2"
          rx="3.1"
          fill={`url(#${visorGradId})`}
          stroke="#BAE6FD"
          strokeWidth="1.05"
        />
        <path
          d="M 11.5 17.3 L 13.4 17.3 L 11.9 22.3 L 10.0 22.3 Z"
          fill="#FFFFFF"
          fillOpacity="0.56"
        />

        {/* 标志性超大圆润黑鼻头 */}
        <ellipse
          cx="26.1"
          cy="20.4"
          rx="3.5"
          ry="3.05"
          fill="#0B0F19"
          stroke="#334155"
          strokeWidth="0.45"
        />
        <ellipse
          cx="25.0"
          cy="19.2"
          rx="1.05"
          ry="0.55"
          fill="#FFFFFF"
          fillOpacity="0.4"
        />
      </svg>
    </span>
  );
}
