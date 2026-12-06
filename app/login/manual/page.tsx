import type { Metadata } from "next";
import { ZhihuLoginPage } from "@/components/ZhihuAccount";

export const metadata: Metadata = { title: "知乎登录 · 破盲 X-Ray" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reauthorize?: string }> }) {
  const { reauthorize } = await searchParams;
  return <ZhihuLoginPage reauthorize={reauthorize === "1"} />;
}
