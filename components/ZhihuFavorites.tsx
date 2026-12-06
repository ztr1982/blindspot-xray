"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { useZhihuAccount, ZhihuSignOutButton } from "@/components/ZhihuAccount";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import type { FavoriteFolder, FavoriteItem } from "@/lib/zhihu-favorites";
import styles from "./ZhihuFavorites.module.css";

function isFavoriteArticle(item: FavoriteItem) {
  return item.type === "article" || item.url.startsWith("https://zhuanlan.zhihu.com/p/");
}

async function readResponse(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.message === "string" ? data.message : "REQUEST_FAILED");
  return data;
}

export function ZhihuFavorites() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const search = useSearchParams();
  const { account, checking, error, refresh, openLogin } = useZhihuAccount();
  const [expired, setExpired] = useState(false);
  const [failedDismissed, setFailedDismissed] = useState(false);
  const userId = account?.user?.id;
  useEffect(() => { if (userId) setExpired(false); }, [userId]);

  return (
    <AppSidebarShell activeNav="favorites">
      <main className={styles.page}>
        <header className={styles.heading}>
          <div>
            <h1>{isEn ? "My Zhihu collections" : "我的知乎收藏夹"}</h1>
            <p>{isEn ? "Browse your saved Zhihu articles and answers." : "浏览你在知乎收藏的文章和回答。"}</p>
          </div>
          {account?.user && <ZhihuSignOutButton className={styles.textButton} />}
        </header>

        {search.get("login") === "failed" && !failedDismissed && <div className={styles.warning} role="alert"><p>{isEn ? "Zhihu authorization was cancelled, expired, or did not finish. Please try again." : "知乎授权未完成，可能已取消或过期。请重新授权。"}</p><button type="button" onClick={() => setFailedDismissed(true)}>{isEn ? "Dismiss" : "知道了"}</button></div>}

        {checking && !account && <div className={styles.loading} role="status"><span className={styles.spinner} />{isEn ? "Checking account status…" : "正在检查账号状态…"}</div>}

        {error && <div className={styles.warning} role="alert"><p>{isEn ? "Unable to read your account status. Your collection has not been loaded." : "暂时无法读取登录状态，尚未加载收藏内容。"}</p><button type="button" disabled={checking} onClick={() => void refresh()}>{isEn ? "Retry" : "重新检查"}</button></div>}

        {!checking && !error && (!account?.user || expired) && (
          <section className={styles.connect}>
            <h2>{expired ? (isEn ? "Reconnect Zhihu" : "请重新连接知乎") : (isEn ? "Sign in to view your collections" : "登录后查看收藏夹")}</h2>
            <p>{expired ? (isEn ? "Your authorization has expired. Reconnect to see your collections." : "当前授权已失效，重新授权后即可查看收藏夹。") : (isEn ? "Authorize on Zhihu to view your public collections." : "在知乎完成授权后，就能浏览自己的公开收藏夹。")}</p>
            <div className={styles.connectActions}><button type="button" className={styles.primary} onClick={() => openLogin(expired)}>{account?.loginReady ? (isEn ? "Connect Zhihu →" : "连接知乎账号 →") : (isEn ? "View sign-in details" : "查看登录说明")}</button></div>
          </section>
        )}

        {!error && account?.user && !account.favoritesReady && <div className={styles.warning} role="status"><p>{isEn ? "You are signed in. Collection access is currently unavailable." : "你已登录，收藏夹暂时无法读取。"}</p></div>}

        {!error && account?.user && account.favoritesReady && !expired && <FavoritesBrowser key={userId} userName={account.user.name} onExpired={() => { setExpired(true); void refresh(); }} />}

        <footer className={styles.privacy}>{isEn ? "Only public collections available through official Zhihu authorization are shown." : "仅展示知乎授权范围内可读取的公开收藏夹。"}</footer>
      </main>
    </AppSidebarShell>
  );
}

function FavoritesBrowser({ userName, onExpired }: { userName: string; onExpired: () => void }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [folders, setFolders] = useState<FavoriteFolder[]>([]);
  const [folder, setFolder] = useState("");
  const [offset, setOffset] = useState("0");
  const [previousPages, setPreviousPages] = useState<string[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [folderError, setFolderError] = useState("");
  const [itemError, setItemError] = useState("");
  const [listReload, setListReload] = useState(0);
  const [itemReload, setItemReload] = useState(0);
  const [filter, setFilter] = useState("all");
  const [folderQuery, setFolderQuery] = useState("");
  const [query, setQuery] = useState("");
  const folderRefresh = useRef(false);
  const itemRefresh = useRef(false);
  const selectedFolder = useRef(folder);
  const expiredRef = useRef(onExpired);
  selectedFolder.current = folder;
  expiredRef.current = onExpired;

  useEffect(() => {
    const controller = new AbortController();
    const refresh = folderRefresh.current;
    folderRefresh.current = false;
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    setLoadingFolders(true); setFolderError("");
    async function load() {
      try {
        const response = await fetch("/api/zhihu/favorites", { method: refresh ? "POST" : "GET", cache: "no-store", signal: controller.signal });
        if (response.status === 401) { if (active) expiredRef.current(); return; }
        const data = await readResponse(response);
        if (!Array.isArray(data.folders)) throw new Error("INVALID_RESPONSE");
        const list: FavoriteFolder[] = data.folders;
        if (!active || controller.signal.aborted) return;
        setFolders(list);
        if (!list.some(({ id }) => id === selectedFolder.current)) chooseFolder(list[0]?.id ?? "");
      } catch {
        if (!active) return;
        setFolderError(isEn ? "Unable to load collections. Check your connection and try again." : "收藏夹列表暂时加载失败，请检查网络后重试。");
      } finally {
        window.clearTimeout(timer);
        if (active) setLoadingFolders(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [isEn, listReload]);

  useEffect(() => {
    if (!folder) return;
    const controller = new AbortController();
    const refresh = itemRefresh.current;
    itemRefresh.current = false;
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    setLoadingItems(true); setItemError(""); setItems([]); setNext(null);
    async function load() {
      try {
        const params = new URLSearchParams({ folder, offset });
        const response = await fetch("/api/zhihu/favorites?" + params, { method: refresh ? "POST" : "GET", cache: "no-store", signal: controller.signal });
        if (response.status === 401) { if (active) expiredRef.current(); return; }
        const data = await readResponse(response);
        if (!Array.isArray(data.items)) throw new Error("INVALID_RESPONSE");
        if (active && !controller.signal.aborted) {
          setItems(data.items);
          setNext(data.nextOffset);
        }
      } catch {
        if (active) setItemError(isEn ? "Unable to load saved items. Please retry." : "收藏内容暂时加载失败，请重试。");
      } finally {
        window.clearTimeout(timer);
        if (active) setLoadingItems(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [folder, offset, isEn, itemReload]);

  function chooseFolder(id: string) {
    if (id === selectedFolder.current) return;
    setFolder(id); setOffset("0"); setPreviousPages([]); setQuery(""); setFilter("all");
    setItems([]); setNext(null); setItemError(""); setLoadingItems(Boolean(id));
  }

  function refreshFolders() {
    folderRefresh.current = true;
    setListReload((n) => n + 1);
  }

  function refreshItems() {
    itemRefresh.current = true;
    setItemReload((n) => n + 1);
  }

  const currentFolder = folders.find((entry) => entry.id === folder);
  const folderTerm = folderQuery.trim().toLocaleLowerCase();
  const visibleFolders = folders.filter(({ title, description }) => `${title} ${description}`.toLocaleLowerCase().includes(folderTerm));
  const itemTerm = query.trim().toLocaleLowerCase();
  const visible = items.filter((item) => (filter === "all" || (filter === "article") === isFavoriteArticle(item)) && `${item.title} ${item.summary}`.toLocaleLowerCase().includes(itemTerm));

  return (
    <section className={styles.workspace} aria-label={isEn ? "Collection workspace" : "收藏夹工作区"}>
      <aside className={styles.folders}>
        <div className={styles.folderHeader}><h2>{isEn ? "Public collections" : "公开收藏夹"}</h2><span>{folders.length}</span></div>
        <p className={styles.muted}>{userName}</p>
        <div className={styles.folderTools}>
          {folders.length > 1 && <input type="search" aria-label={isEn ? "Find a collection" : "搜索收藏夹"} placeholder={isEn ? "Find a collection" : "搜索收藏夹"} value={folderQuery} onChange={(event) => setFolderQuery(event.target.value)} />}
          <button type="button" className={styles.textButton} disabled={loadingFolders} onClick={refreshFolders}>{isEn ? "Sync collections" : "同步收藏夹"}</button>
        </div>
        {loadingFolders && <p role="status" className={styles.loading}>{isEn ? "Loading collections…" : "正在读取收藏夹…"}</p>}
        {folderError && <div className={styles.inlineError} role="alert"><p>{folderError}</p><button type="button" onClick={refreshFolders}>{isEn ? "Retry" : "重新加载"}</button></div>}
        <nav aria-label={isEn ? "Choose a collection" : "选择收藏夹"} className={styles.folderList}>{visibleFolders.map((entry) => <button type="button" key={entry.id} aria-pressed={folder === entry.id} className={styles.folderButton} onClick={() => chooseFolder(entry.id)}><span aria-hidden="true">▱</span><span><strong>{entry.title}</strong>{entry.description && <small>{entry.description}</small>}</span><span aria-hidden="true">›</span></button>)}</nav>
        {folders.length > 0 && !visibleFolders.length && <p className={styles.inlineError} role="status">{isEn ? "No matching collections." : "未找到匹配的收藏夹。"}</p>}
      </aside>

      <div className={styles.contents} aria-busy={loadingItems}>
        {!loadingFolders && !folderError && !folders.length ? <div className={styles.empty}><span aria-hidden="true">▱</span><h2>{isEn ? "No public collections yet" : "还没有可读取的公开收藏夹"}</h2><p>{isEn ? "Create a public collection on Zhihu and save an answer or article, then sync here." : "先在知乎创建公开收藏夹，收藏回答或文章后，再回来同步。"}</p></div> : <>
          <div className={styles.contentHeader}>
            <h2>{currentFolder?.title ?? (isEn ? "Choose a collection" : "选择一个收藏夹")}</h2>
            {currentFolder && <div className={styles.contentActions}>
              <button type="button" className={styles.textButton} disabled={loadingItems} onClick={refreshItems}>{isEn ? "Sync items" : "同步内容"}</button>
              <a href={`https://www.zhihu.com/collection/${currentFolder.id}`} target="_blank" rel="noopener noreferrer" className={styles.secondary}>{isEn ? "Manage on Zhihu ↗" : "在知乎管理 ↗"}</a>
            </div>}
          </div>
          <div className={styles.toolbar}><div className={styles.filters} role="group" aria-label={isEn ? "Content type" : "内容类型"}>{[["all", isEn ? "All" : "全部"], ["answer", isEn ? "Answers" : "回答"], ["article", isEn ? "Articles" : "文章"]].map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div><input type="search" aria-label={isEn ? "Search this page of saves" : "搜索本页收藏"} placeholder={isEn ? "Search this page" : "搜索本页收藏"} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <p className={styles.resultCount}>{isEn ? `${visible.length} items shown · filter applies to this page` : `本页显示 ${visible.length} 条 · 搜索与分类仅作用于当前页`}</p>
          {itemError && <div className={styles.warning} role="alert"><p>{itemError}</p><button type="button" disabled={loadingItems} onClick={refreshItems}>{isEn ? "Reload items" : "重新加载内容"}</button></div>}
          {loadingItems && <div className={styles.skeletons} role="status" aria-label={isEn ? "Loading saved items" : "正在读取收藏内容"}>{[0, 1, 2].map((n) => <div key={n} className={styles.skeleton}><i /><i /><i /></div>)}</div>}
          {!loadingItems && folder && !itemError && !visible.length && <div className={styles.empty}><span aria-hidden="true">⌕</span><h3>{items.length ? (isEn ? "No matching items" : "没有找到符合条件的内容") : (isEn ? "This collection is empty" : "这个收藏夹暂时没有可读取的内容")}</h3><p>{items.length ? (isEn ? "Try another keyword or content type." : "试试其他关键词，或切换为全部内容。") : (isEn ? "Only public answers and articles available through the API appear here." : "这里只展示官方接口可读取的公开回答与文章。")}</p>{items.length > 0 && <button type="button" className={styles.textButton} onClick={() => { setQuery(""); setFilter("all"); }}>{isEn ? "Clear filters" : "清除筛选"}</button>}</div>}
          {!loadingItems && <div className={styles.cards}>{visible.map((item) => (
            <article key={item.id} className={styles.card}>
              <div className={styles.metadata}>
                <span className={styles.kind}>{isFavoriteArticle(item) ? (isEn ? "Article" : "文章") : (isEn ? "Answer" : "回答")}</span>
                {item.author && <span>{item.author}</span>}
                {item.votes !== null && <span>{item.votes} {isEn ? "upvotes" : "赞同"}</span>}
              </div>
              <h3>{item.title}</h3>
              {item.summary && <p className={styles.summary}>{item.summary}</p>}
              <div className={styles.cardActions}>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.textButton}>{isEn ? "Read on Zhihu ↗" : "去知乎看原文 ↗"}</a>
              </div>
            </article>
          ))}</div>}
          {(previousPages.length > 0 || next) && <nav className={styles.pagination} aria-label={isEn ? "Saved item pages" : "收藏内容翻页"}><button type="button" className={styles.secondary} disabled={loadingItems || !previousPages.length} onClick={() => { setOffset(previousPages[previousPages.length - 1]); setPreviousPages((pages) => pages.slice(0, -1)); }}>{isEn ? "Previous page" : "上一页"}</button><span>{isEn ? `Page ${previousPages.length + 1}` : `第 ${previousPages.length + 1} 页`}</span><button type="button" className={styles.secondary} disabled={loadingItems || !next} onClick={() => { if (next) { setPreviousPages((pages) => [...pages, offset]); setOffset(next); } }}>{isEn ? "Next page" : "下一页"}</button></nav>}
        </>}
      </div>
    </section>
  );
}
