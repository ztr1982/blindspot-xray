import { useId } from "react";

interface PrismLogoProps {
  size?: "sm" | "md";
  className?: string;
}

const SPECTRUM_RAYS = [
  { color: "#E5484D", x1: 23.0, y1: 15.6, x2: 37.2, y2: 9.8 },
  { color: "#F76B15", x1: 23.6, y1: 17.0, x2: 37.5, y2: 13.5 },
  { color: "#D99B00", x1: 24.2, y1: 18.4, x2: 37.6, y2: 17.2 },
  { color: "#2F9E44", x1: 24.8, y1: 19.8, x2: 37.6, y2: 20.8 },
  { color: "#0891B2", x1: 25.4, y1: 21.2, x2: 37.5, y2: 24.5 },
  { color: "#1D6FE8", x1: 26.0, y1: 22.6, x2: 37.2, y2: 28.2 },
  { color: "#7C3AED", x1: 26.6, y1: 24.0, x2: 36.6, y2: 31.8 },
] as const;

export function PrismLogo({ size = "md", className = "" }: PrismLogoProps) {
  const rawId = useId().replace(/:/g, "");
  const id = (name: string) => `vp-logo-${name}-${rawId}`;

  const sizeClasses =
    size === "sm"
      ? "h-7 w-7 rounded-[9px]"
      : "h-10 w-10 rounded-xl";

  return (
    <div
      className={`vp-logo-badge relative inline-flex shrink-0 items-center justify-center overflow-hidden select-none ${sizeClasses} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        className="h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* 深邃光学暗室径向底板渐变 */}
          <radialGradient
            id={id("bg")}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(18 16) rotate(48) scale(28 28)"
          >
            <stop offset="0%" stopColor="#17284A" />
            <stop offset="55%" stopColor="#101B33" />
            <stop offset="100%" stopColor="#0B1120" />
          </radialGradient>

          {/* 内部冰蓝环境辉光 */}
          <radialGradient id={id("core")} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
          </radialGradient>

          {/* 立体三棱镜正面玻璃切面 */}
          <linearGradient id={id("front")} x1="11" y1="8" x2="28" y2="31" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0EDFF" stopOpacity="0.38" />
            <stop offset="48%" stopColor="#60A5FA" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.36" />
          </linearGradient>

          {/* 立体三棱镜右侧厚度切面 */}
          <linearGradient id={id("side")} x1="19" y1="7" x2="31" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#0B1736" stopOpacity="0.78" />
          </linearGradient>

          {/* 左壁高光棱线 */}
          <linearGradient id={id("edge")} x1="19" y1="8" x2="10.5" y2="30.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="60%" stopColor="#DBEAFE" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.1" />
          </linearGradient>

          {/* 棱镜内部连续色散光扇 */}
          <linearGradient id={id("fan")} x1="23" y1="15.5" x2="26.6" y2="24.2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E5484D" stopOpacity="0.85" />
            <stop offset="20%" stopColor="#F76B15" stopOpacity="0.82" />
            <stop offset="40%" stopColor="#D99B00" stopOpacity="0.8" />
            <stop offset="58%" stopColor="#2F9E44" stopOpacity="0.8" />
            <stop offset="76%" stopColor="#0891B2" stopOpacity="0.82" />
            <stop offset="90%" stopColor="#1D6FE8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.88" />
          </linearGradient>

          {/* 入射白光渐变 */}
          <linearGradient id={id("ray-in")} x1="2" y1="22.5" x2="14.2" y2="19.2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </linearGradient>

          {/* 受光点微型耀斑 */}
          <radialGradient id={id("flare")} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="42%" stopColor="#DBEAFE" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </radialGradient>

          {/* 悬停扫光渐变 */}
          <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* ① 深空暗室底板 + 细玻璃内高光边框 */}
        <rect width="40" height="40" rx="10" fill={`url(#${id("bg")})`} />
        <circle cx="21" cy="20" r="13" fill={`url(#${id("core")})`} className="vp-logo-glow" />
        <rect
          x="0.6"
          y="0.6"
          width="38.8"
          height="38.8"
          rx="9.4"
          stroke="#FFFFFF"
          strokeOpacity="0.15"
          strokeWidth="1.2"
        />

        {/* ② 右侧光谱底层柔光扇面 */}
        <polygon
          points="23.0,15.6 37.4,9.8 36.8,31.8 26.6,24.0"
          fill={`url(#${id("fan")})`}
          opacity="0.24"
          className="vp-logo-spectrum"
        />

        {/* ③ 右侧 7 条高辨识光谱射束 */}
        <g className="vp-logo-spectrum">
          {SPECTRUM_RAYS.map((ray) => (
            <line
              key={ray.color}
              x1={ray.x1}
              y1={ray.y1}
              x2={ray.x2}
              y2={ray.y2}
              stroke={ray.color}
              strokeWidth="1.45"
              strokeLinecap="round"
            />
          ))}
        </g>

        {/* ④ 立体晶体三棱镜：右侧厚度面 + 正面主晶体 */}
        <polygon
          points="19.0,7.8 21.4,6.6 30.2,29.2 28.0,30.6"
          fill={`url(#${id("side")})`}
          stroke="#93C5FD"
          strokeOpacity="0.38"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <polygon
          points="19.0,7.8 28.0,30.6 10.0,30.6"
          fill={`url(#${id("front")})`}
          stroke="#DBEAFE"
          strokeOpacity="0.78"
          strokeWidth="1.05"
          strokeLinejoin="round"
        />

        {/* ⑤ 棱镜内部透光色散扇（白光在晶体内部展开为光谱） */}
        <polygon
          points="14.2,19.2 23.0,15.6 26.6,24.0"
          fill={`url(#${id("fan")})`}
          opacity="0.72"
          className="vp-logo-spectrum"
        />
        <polygon
          points="14.2,19.2 20.5,17.2 22.0,21.6"
          fill="#FFFFFF"
          fillOpacity="0.45"
        />

        {/* 晶面左壁高光棱线（specular edge）与顶点星芒 */}
        <line
          x1="18.8"
          y1="8.4"
          x2="10.6"
          y2="29.6"
          stroke={`url(#${id("edge")})`}
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <circle cx="19.0" cy="7.8" r="1.2" fill="#FFFFFF" fillOpacity="0.92" />

        {/* ⑥ 左侧纯白入射光束 + 左壁受光点微型耀斑 */}
        <line
          x1="2.2"
          y1="22.6"
          x2="14.2"
          y2="19.2"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <line
          x1="2.2"
          y1="22.6"
          x2="14.2"
          y2="19.2"
          stroke={`url(#${id("ray-in")})`}
          strokeWidth="1.55"
          strokeLinecap="round"
        />
        <circle
          cx="14.2"
          cy="19.2"
          r="3.6"
          fill={`url(#${id("flare")})`}
          className="vp-logo-flare"
        />
        <circle cx="14.2" cy="19.2" r="1.15" fill="#FFFFFF" />

        {/* 悬停时掠过晶面的柔和流光带 */}
        <polygon
          points="9,6 15,6 27,34 21,34"
          fill={`url(#${id("sheen")})`}
          className="vp-logo-sheen"
        />
      </svg>
    </div>
  );
}
