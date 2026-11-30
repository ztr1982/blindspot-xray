"use client";

import Link from "next/link";
import { use } from "react";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import { getXRaySandboxById } from "@/components/xray/xray-flagship-mock";
import { XRaySandbox } from "@/components/xray/XRaySandbox";

interface XRayPageProps {
  params: Promise<{
    id: string;
  }>;
}

/** 旗舰示例：数据是现成的，直接进沙盘，不再播放任何过场。 */
export default function XRaySandboxPage({ params }: XRayPageProps) {
  const { id } = use(params);
  const { locale } = useLocale();
  const isEn = locale === "en";
  const data = getXRaySandboxById(id);

  if (!data) {
    return (
      <AppSidebarShell defaultCollapsed={true} activeNav="home">
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800">
            {isEn ? "Not found" : "未找到该沙盘"}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            {isEn
              ? `No saved sandbox found for "${id}"`
              : `暂未找到编号为「${id}」的沙盘`}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6A63]">
            {isEn
              ? "Try our featured grad-school vs. work sandbox, or head back home to search any Zhihu dilemma live."
              : "可以先体验旗舰示范题「毕业后，考研还是直接工作？」，或返回首页实时搜索任意知乎纠结问题。"}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/xray/kaoyan_2026"
              className="rounded-full bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              {isEn ? "Open featured sandbox →" : "进入旗舰示范沙盘 →"}
            </Link>
            <Link
              href="/"
              className="rounded-full border border-[#E4E2D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              {isEn ? "Back home" : "返回首页"}
            </Link>
          </div>
        </main>
      </AppSidebarShell>
    );
  }

  return <XRaySandbox data={data} />;
}
