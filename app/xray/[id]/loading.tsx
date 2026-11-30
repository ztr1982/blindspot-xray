"use client";

import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";

/**
 * 旗舰示例路由兜底：静态占位，无任何动画。
 * 页面本身已是现成数据、直接进沙盘，这里只会在路由切换的一瞬间出现。
 */
export default function XRayPresetLoading() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-7 lg:px-10">
        <header className="xr-panel rounded-3xl px-5 py-4 sm:px-7">
          <p className="xr-accent-ink text-xs font-semibold">{isEn ? "Featured case" : "旗舰示例"}</p>
          <div className="mt-2 h-6 w-2/3 rounded-full" style={{ backgroundColor: "var(--xr-surface-2)" }} />
        </header>
        <section className="xr-panel mt-4 overflow-hidden rounded-3xl px-5 py-6">
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="rounded-2xl"
                style={{ backgroundColor: "var(--xr-surface-2)", height: 56 - index * 6 }}
              />
            ))}
          </div>
        </section>
      </main>
    </AppSidebarShell>
  );
}
