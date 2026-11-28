import type { Metadata } from "next";
import { PreMortemLab } from "@/components/pre-mortem/PreMortemLab";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "事前验尸实验室 · Pre-Mortem Lab",
  description:
    "选一条你打算走的路，推演它未来三个阶段最可能在哪一步崩。每个崩点配一条真实知乎摘要与一条代价侧证言，风险可勾选拆除。",
};

export default function PreMortemPage() {
  return (
    <AppSidebarShell
      defaultCollapsed={false}
      autoCollapseBelow={1440}
      activeNav="pre-mortem"
    >
      <PreMortemLab />
    </AppSidebarShell>
  );
}
