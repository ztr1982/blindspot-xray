import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "破盲 X-Ray · 经验排雷沙盘",
  description: "先给高赞经验照一次 X 光，剥开现实前提与站外实证，在二维沙盘里 0ms 实时排雷。",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("vp-theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#FAFAF7] text-[#1A1917] antialiased selection:bg-[#0066FF]/15 selection:text-[#0066FF]">
        {children}
      </body>
    </html>
  );
}
