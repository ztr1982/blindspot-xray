import type { Metadata } from "next";
import { LanguageProvider } from "@/components/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "破盲 X-Ray · BlindSpot X-Ray",
  description: "先给高赞经验照一次 X 光，按你的真实情况筛出能参考的、划掉不适合你的。",
};

const INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("vp-theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");}var l=localStorage.getItem("xray-locale");if(l==="en"){document.documentElement.setAttribute("data-locale","en");document.documentElement.lang="en";}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#FAFAF7] text-[#1A1917] antialiased selection:bg-[#0066FF]/15 selection:text-[#0066FF]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
