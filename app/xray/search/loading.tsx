"use client";

import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";

/**
 * 路由切换兜底：只做一次极简淡入，不再播完整启动动画。
 * 已经看过的内容会直接命中本地缓存（LiveXRaySandbox 里 0 延迟读取），
 * 所以这里停留通常只有几百毫秒；真正开始检索新问题时才由 XRayLiveLoading 接棒。
 */
export default function XRaySearchLoading() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-7 lg:px-10">
        <header className="xr-panel rounded-3xl px-5 py-4 sm:px-7">
          <p className="xr-accent-ink text-xs font-semibold">{isEn ? "Your question" : "你的问题"}</p>
          <div className="mt-2 h-6 w-2/3 animate-pulse rounded-full" style={{ backgroundColor: "var(--xr-surface-2)" }} />
        </header>

        <section className="xr-panel mt-4 overflow-hidden rounded-3xl">
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full" style={{ backgroundColor: "var(--xr-accent)" }} />
            <span className="xr-ink-2 text-sm">{isEn ? "Opening your saved view…" : "正在打开你已看过的内容…"}</span>
          </div>
          <div className="space-y-3 px-5 pb-6">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="animate-pulse rounded-2xl"
                style={{ backgroundColor: "var(--xr-surface-2)", height: 56 - index * 6 }}
              />
            ))}
          </div>
        </section>
      </main>
    </AppSidebarShell>
  );
}
