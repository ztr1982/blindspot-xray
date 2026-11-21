import React from "react";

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
          <linearGradient id="xray-bg-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#13203A" />
            <stop offset="100%" stopColor="#090E1A" />
          </linearGradient>
          <linearGradient id="xray-beam" x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="52%" stopColor="#0066FF" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9" fill="url(#xray-bg-grad)" stroke="rgba(148,163,184,0.28)" strokeWidth="1" />

        {/* 实验室四角取景标尺 */}
        <path d="M7.5 11.5V8.5C7.5 7.95 7.95 7.5 8.5 7.5H11.5" stroke="#64748B" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M24.5 7.5H27.5C28.05 7.5 28.5 7.95 28.5 8.5V11.5" stroke="#64748B" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M7.5 24.5V27.5C7.5 28.05 7.95 28.5 8.5 28.5H11.5" stroke="#64748B" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M24.5 28.5H27.5C28.05 28.5 28.5 28.05 28.5 27.5V24.5" stroke="#64748B" strokeWidth="1.25" strokeLinecap="round" />

        {/* 同心排雷校准环 */}
        <circle cx="18" cy="18" r="8.5" stroke="rgba(56,189,248,0.42)" strokeWidth="1.1" strokeDasharray="2.5 2.5" />

        {/* X 光透视十字交叉靶 */}
        <line x1="11.5" y1="11.5" x2="24.5" y2="24.5" stroke="url(#xray-beam)" strokeWidth="2.1" strokeLinecap="round" />
        <line x1="24.5" y1="11.5" x2="11.5" y2="24.5" stroke="#E2E8F0" strokeOpacity="0.9" strokeWidth="1.75" strokeLinecap="round" />

        {/* 中心透视焦点 */}
        <circle cx="18" cy="18" r="2.6" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="1" fill="#10B981" />
      </svg>
    </span>
  );
}
