import Link from "next/link";
import type { PrismResult } from "@/components/prism-constants";

export type DegradedVariant =
  | "rate_limit"
  | "insufficient"
  | "offline"
  | "analysis_failed";

interface PrismDegradedCardProps {
  variant: DegradedVariant;
  presets: Pick<PrismResult, "questionId" | "title">[];
  zhihuUrl?: string | null;
  titleOverride?: string;
  descriptionOverride?: string;
  showBackHome?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
}

const VARIANT_CONTENT: Record<
  DegradedVariant,
  { badge: string; title: string; description: string; badgeClass: string }
> = {
  rate_limit: {
    badge: "额度保护中",
    title: "月亮棱镜休息中",
    description:
      "今日实时折射额度已用完（或知乎接口暂时限流），棱镜先休息一下。你可以先用下方 3 道完整知乎真题继续体验（0 消耗）。",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
  },
  insufficient: {
    badge: "观点样本不足",
    title: "仅有一束微光，暂未形成分歧",
    description:
      "这道题当前公开回答摘要少于 3 条，还不足以折射出多方条件分歧。建议点击前往知乎原问题查看，或换一题试试。",
    badgeClass: "border-[#0066FF]/25 bg-[#EBF3FF] text-[#0066FF]",
  },
  analysis_failed: {
    badge: "临时解析波动",
    title: "这道题刚刚解析没跑稳，再试一次看看",
    description:
      "网络或大模型输出偶发波动，本次未成功生成卡片。你可以点下方按钮重试，或先体验 3 道离线知乎真题。",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-900",
  },
  offline: {
    badge: "离线保护模式",
    title: "实时通道暂未连接，已切入离线真题",
    description:
      "实时分析通道暂未连接，已为你切换离线保护模式，以下 3 道真实知乎样本依然可以完整秒开与分流。",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
};

function DegradedIllustration({ variant }: { variant: DegradedVariant }) {
  if (variant === "rate_limit") {
    return (
      <svg
        viewBox="0 0 120 92"
        className="h-20 w-28 shrink-0"
        role="img"
        aria-label="月亮棱镜插画"
      >
        <rect x="4" y="4" width="112" height="84" rx="16" fill="#FAFAF7" stroke="#E6E4DC" />
        {/* 休眠三棱镜 */}
        <polygon
          points="52,24 76,68 28,68"
          fill="#EBF3FF"
          stroke="#0066FF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* 一弯新月 */}
        <path
          d="M84 22a13 13 0 1 0 13 18 10 10 0 1 1-13-18Z"
          fill="#F59E0B"
          fillOpacity="0.88"
        />
        <circle cx="96" cy="24" r="1.8" fill="#F59E0B" />
        <circle cx="74" cy="22" r="1.4" fill="#94A3B8" />
      </svg>
    );
  }

  if (variant === "insufficient") {
    return (
      <svg
        viewBox="0 0 120 92"
        className="h-20 w-28 shrink-0"
        role="img"
        aria-label="单束微光插画"
      >
        <rect x="4" y="4" width="112" height="84" rx="16" fill="#FAFAF7" stroke="#E6E4DC" />
        {/* 入射单线 */}
        <line
          x1="14"
          y1="48"
          x2="46"
          y2="48"
          stroke="#64748B"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* 三棱镜 */}
        <polygon
          points="60,22 82,68 38,68"
          fill="#EBF3FF"
          stroke="#0066FF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* 仅一束未散开微光 */}
        <line
          x1="73"
          y1="48"
          x2="104"
          y2="48"
          stroke="#0066FF"
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <circle cx="105" cy="48" r="2.8" fill="#0066FF" fillOpacity="0.65" />
      </svg>
    );
  }

  if (variant === "analysis_failed") {
    return (
      <svg
        viewBox="0 0 120 92"
        className="h-20 w-28 shrink-0"
        role="img"
        aria-label="临时解析波动插画"
      >
        <rect x="4" y="4" width="112" height="84" rx="16" fill="#FAFAF7" stroke="#E6E4DC" />
        {/* 棱镜轮廓 */}
        <polygon
          points="56,22 79,66 33,66"
          fill="#EBF3FF"
          stroke="#0066FF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* 柔和重试环 */}
        <path
          d="M84 34 A13 13 0 1 1 76 56"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M80 30 L86 34 L82 40"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 92"
      className="h-20 w-28 shrink-0"
      role="img"
      aria-label="离线保护模式插画"
    >
      <rect x="4" y="4" width="112" height="84" rx="16" fill="#FAFAF7" stroke="#E6E4DC" />
      {/* 保护盾轮廓 */}
      <path
        d="M60 16 L88 26 V46 C88 61 75 72 60 77 C45 72 32 61 32 46 V26 Z"
        fill="#EBF3FF"
        stroke="#0066FF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* 盾内小棱镜 */}
      <polygon
        points="60,31 74,56 46,56"
        fill="#FFFFFF"
        stroke="#0066FF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* 稳固绿点 */}
      <circle cx="88" cy="24" r="5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
  );
}

export function PrismDegradedCard({
  variant,
  presets,
  zhihuUrl,
  titleOverride,
  descriptionOverride,
  showBackHome = false,
  onRetry,
  retryLabel = "重新折射本题 ↻",
  onDismiss,
}: PrismDegradedCardProps) {
  const copy = VARIANT_CONTENT[variant];

  return (
    <div
      role="status"
      className="rounded-2xl border border-[#E6E4DC] bg-white p-5 text-left shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <DegradedIllustration variant={variant} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${copy.badgeClass}`}
            >
              {copy.badge}
            </span>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="收起提示卡片"
                className="rounded-lg border border-[#E4E2D8] bg-white px-2 py-0.5 text-xs text-[#6E6A63] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                ✕
              </button>
            )}
          </div>

          <h3 className="mt-2 text-base font-bold text-[#1A1917] sm:text-lg">
            {titleOverride ?? copy.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
            {descriptionOverride ?? copy.description}
          </p>

          {/* 动作按钮区：重新折射 / 前往知乎原问题 */}
          {(onRetry || zhihuUrl) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC]"
                >
                  {retryLabel}
                </button>
              )}
              {zhihuUrl && (
                <a
                  href={zhihuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#0066FF] bg-[#EBF3FF]/70 px-3.5 py-1.5 text-xs font-semibold text-[#0066FF] transition-colors hover:bg-[#0066FF] hover:text-white"
                >
                  去知乎原问题看看 ↗
                </a>
              )}
            </div>
          )}

          {/* 3 道完整知乎真题快捷入口 */}
          {presets.length > 0 && (
            <div className="mt-4 border-t border-[#F0EEE8] pt-3.5">
              <p className="mb-2 text-[11px] font-medium text-[#6E6A63]">
                直接体验离线知乎真题（0 消耗秒开）：
              </p>
              <div className="flex flex-wrap gap-2">
                {presets.map((item) => (
                  <Link
                    key={item.questionId}
                    href={`/prism/${encodeURIComponent(item.questionId)}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D8] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#1A1917] transition-colors hover:border-[#0066FF] hover:bg-[#EBF3FF]/60 hover:text-[#0066FF]"
                  >
                    <span>{item.title}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {showBackHome && (
            <div className="mt-4">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline"
              >
                ← 返回首页重新提交链接
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
