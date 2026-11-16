import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "观点棱镜 Viewpoint Prism — 处境化决策罗盘",
  description: "一束争议问题进去，按你的现实处境折射成属于你的那一条。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#FAFAF7] text-[#1A1917] antialiased selection:bg-[#0066FF]/15 selection:text-[#0066FF]">
        {children}
      </body>
    </html>
  );
}
