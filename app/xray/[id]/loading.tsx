"use client";

import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import { XRayLoadingSandbox } from "@/components/xray/XRayLoadingSandbox";

export default function XRaySandboxLoading() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  return (
    <AppSidebarShell defaultCollapsed={true} activeNav="home">
      <XRayLoadingSandbox
        query={isEn ? "Preparing your X-Ray sandbox…" : "正在展开透视沙盘…"}
        phase="preparing"
        elapsed={0}
        sources={[]}
        isEn={isEn}
      />
    </AppSidebarShell>
  );
}
