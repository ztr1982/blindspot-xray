import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getXRaySandboxById } from "@/components/xray/xray-flagship-mock";
import { XRayLogo } from "@/components/xray/XRayLogo";
import { XRaySandbox } from "@/components/xray/XRaySandbox";

interface XRayPageProps {
  params: {
    id: string;
  };
}

export default function XRaySandboxPage({ params }: XRayPageProps) {
  const data = getXRaySandboxById(params.id);

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FAFAF7] text-[#1A1917]">
        <header className="border-b border-[#E8E6DF] bg-[#FAFAF7]/90">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <XRayLogo size="md" />
              <span className="text-base font-extrabold tracking-tight">
                破盲 X-Ray · 经验排雷沙盘
              </span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800">
            该样本正在固化中
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            暂未找到编号为「{params.id}」的排雷沙盘
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6A63]">
            实时双搜引擎接入前，可先完整体验旗舰示范题「毕业后，考研还是直接工作？」的三幕排雷流程。
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/xray/kaoyan_2026"
              className="rounded-full bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              进入旗舰示范沙盘 →
            </Link>
            <Link
              href="/"
              className="rounded-full border border-[#E4E2D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              返回首页
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return <XRaySandbox data={data} />;
}
