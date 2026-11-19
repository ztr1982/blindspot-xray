"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { FavoriteFolder, FavoriteItem } from "@/lib/zhihu-favorites";

interface Account { user: { id: string; name: string } | null; loginReady: boolean; favoritesReady: boolean }

export function ZhihuFavorites() {
  const router = useRouter();
  const search = useSearchParams();
  const [account, setAccount] = useState<Account | null>(null);
  const [folders, setFolders] = useState<FavoriteFolder[]>([]);
  const [folder, setFolder] = useState("");
  const [offset, setOffset] = useState("0");
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [error, setError] = useState(search.get("login") === "failed"
    ? "知乎授权未完成。请重新登录，若重复失败，需要维护者核对回调地址和 state 回传。" : "");
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function initialize() {
      try {
        const response = await fetch("/api/auth/zhihu/session", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        setAccount(data);
        if (data.user && data.favoritesReady) {
          const response = await fetch("/api/zhihu/favorites", { cache: "no-store", signal: controller.signal });
          const favorites = await response.json();
          if (!response.ok) throw new Error(favorites.message);
          setFolders(favorites.folders);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "暂时无法连接，请刷新后重试。");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void initialize();
    return () => { controller.abort(); requestRef.current?.abort(); };
  }, []);

  async function openFolder(id: string, page: string) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    setFolder(id);
    setOffset(page);
    setItems([]);
    setNext(null);
    try {
      const response = await fetch("/api/zhihu/favorites?" + new URLSearchParams({ folder: id, offset: page }), { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) setAccount((previous) => previous ? { ...previous, user: null } : null);
        throw new Error(data.message);
      }
      setItems(data.items);
      setNext(data.nextOffset);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "收藏夹加载失败，请重试。");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function refract(item: FavoriteItem) {
    if (analyzing) return;
    setAnalyzing(item.id);
    setError("");
    try {
      const response = await fetch("/api/zhihu/favorites/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder, offset, item: item.id }), signal: AbortSignal.timeout(120000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      router.push("/prism/" + encodeURIComponent(data.questionId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "暂时无法折射，请稍后重试。");
      setAnalyzing(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1A1917]">
      <header className="border-b border-[#E8E6DF]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="text-sm font-medium text-[#0066FF]">返回观点棱镜首页</Link>
          <div className="flex items-center gap-4">
            {account?.user && <span className="text-sm">{account.user.name}</span>}
            {account?.user && <form action="/api/auth/zhihu/logout" method="post"><button className="text-sm underline">退出登录</button></form>}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="text-2xl font-bold">我的知乎收藏夹</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#6E6A63]">登录知乎后，选择自己的公开收藏夹。回答可比较同题观点，文章可分析当前公开摘要中的主张与适用条件。</p>
        {error && <div role="alert" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{error}</div>}
        {busy && !folder && <p role="status" className="mt-8">正在读取账号状态…</p>}
        {!busy && !account && <button onClick={() => window.location.reload()} className="mt-6 rounded-lg border p-3 text-sm">重新加载</button>}
        {account && !account.user && (
          <section className="mt-8 rounded-2xl border border-[#E8E6DF] bg-white p-6">
            <h2 className="text-lg font-semibold">连接你的知乎账号</h2>
            <p className="mt-3 text-sm leading-7 text-[#6E6A63]">{account.loginReady
              ? "接下来将跳转到知乎，由你登录并确认授权。授权有效期结束后可再次登录。"
              : "项目正在配置知乎应用授权。配置完成后，可在这里登录并读取自己的公开收藏夹。"}</p>
            <form action="/api/auth/zhihu/login" method="post" className="mt-5">
              <button disabled={!account.loginReady} className="rounded-xl bg-[#0066FF] px-5 py-3 text-sm font-medium text-white disabled:opacity-50">使用知乎登录</button>
            </form>
          </section>
        )}
        {account?.user && !account.favoritesReady && <p className="mt-8">收藏夹读取尚待维护者完成配置，请稍后再试。</p>}
        {account?.user && account.favoritesReady && (
          <div className="mt-8 grid gap-6 md:grid-cols-[220px_1fr]">
            <nav aria-label="收藏夹" className="flex flex-col gap-2">
              {folders.map((entry) => <button key={entry.id} disabled={Boolean(analyzing)}
                onClick={() => openFolder(entry.id, "0")} aria-pressed={folder === entry.id}
                className={"rounded-xl border px-4 py-3 text-left text-sm " + (folder === entry.id ? "border-[#0066FF] bg-[#EBF3FF] text-[#0066FF]" : "border-[#E8E6DF] bg-white")}>
                {entry.title}
              </button>)}
              {!folders.length && !busy && <p className="text-sm leading-7 text-[#6E6A63]">尚无可读取的公开收藏夹。可以先在知乎创建公开收藏夹并收藏内容。</p>}
            </nav>
            <section aria-label="收藏内容" aria-busy={busy || Boolean(analyzing)}>
              {!folder && folders.length > 0 && <p className="text-sm text-[#6E6A63]">选择一个收藏夹查看内容。</p>}
              {busy && folder && <p role="status" className="text-sm">正在读取收藏内容…</p>}
              {!busy && folder && !items.length && !error && <p className="text-sm">这个收藏夹暂时没有可读取的公开回答或文章。</p>}
              <div className="space-y-4">
                {items.map((item) => <article key={item.id} className="rounded-2xl border border-[#E8E6DF] bg-white p-5">
                  <p className="text-xs text-[#6E6A63]">{item.type === "article" ? "文章摘要" : "知乎问题与回答"}{item.author ? " · " + item.author : ""}</p>
                  <h2 className="mt-2 text-lg font-semibold">{item.title}</h2>
                  <p className="mt-3 line-clamp-4 text-sm leading-7 text-[#6E6A63]">{item.summary || "该内容未提供摘要。"}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <button disabled={Boolean(analyzing) || (item.type === "article" && item.summary.trim().length < 30)}
                      onClick={() => refract(item)} className="rounded-lg bg-[#0066FF] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                      {analyzing === item.id ? "正在折射…" : item.type === "article" ? "折射文章摘要" : "折射同题观点"}
                    </button>
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-[#0066FF] underline">在知乎打开</a>
                  </div>
                </article>)}
              </div>
              {analyzing && <p role="status" className="mt-4 text-sm">正在读取摘要并分析适用条件，首次分析可能需要几十秒。</p>}
              <div className="mt-5 flex gap-3">
                {offset !== "0" && <button disabled={busy || Boolean(analyzing)} onClick={() => openFolder(folder, "0")} className="rounded-lg border px-4 py-2 text-sm">回到第一页</button>}
                {next && <button disabled={busy || Boolean(analyzing)} onClick={() => openFolder(folder, next)} className="rounded-lg border px-4 py-2 text-sm">下一页</button>}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
