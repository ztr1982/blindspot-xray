import type { Metadata } from "next";
import { PreMortemLab } from "@/components/pre-mortem/PreMortemLab";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "决策推演 · Decision Rehearsal",
  description:
    "在做决定之前，先被问三句，再看见代价。不裁决、不替你选，只把没想清楚的地方问出来。",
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
