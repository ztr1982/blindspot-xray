import type { Metadata } from "next";
import { headers } from "next/headers";
import { LanguageProvider } from "@/components/i18n";
import "./globals.css";

function resolveMetadataBase(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // fall back to localhost
    }
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "破盲 X-Ray · BlindSpot X-Ray",
  description: "先给高赞经验照一次 X 光，按你的真实情况筛出能参考的、划掉不适合你的。",
  openGraph: {
    title: "破盲 X-Ray · BlindSpot X-Ray",
    description: "先给高赞经验照一次 X 光，按你的真实情况筛出能参考的、划掉不适合你的。",
    type: "website",
    images: [
      {
        url: "/kanshan/kanshan-xray-cover.jpg",
        width: 1200,
        height: 675,
        alt: "破盲 X-Ray · BlindSpot X-Ray",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/kanshan/kanshan-xray-cover.jpg"],
  },
};

const INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("vp-theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");}var l=localStorage.getItem("xray-locale");if(l==="en"){document.documentElement.setAttribute("data-locale","en");document.documentElement.lang="en";}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 首屏手写强调字用的自托管子集，提前拉取，避免先画系统行楷再切换 */}
        <link
          rel="preload"
          href="/fonts/mashanzheng-9chars.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#FAFAF7] text-[#1A1917] antialiased selection:bg-[#0066FF]/15 selection:text-[#0066FF]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
