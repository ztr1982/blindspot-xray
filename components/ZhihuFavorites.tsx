"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { useZhihuAccount, ZhihuSignOutButton } from "@/components/ZhihuAccount";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import type { FavoriteFolder, FavoriteItem } from "@/lib/zhihu-favorites";
import styles from "./ZhihuFavorites.module.css";

type DemoItem = FavoriteItem & { demoPath?: string };

function demoCollections(isEn: boolean): FavoriteFolder[] {
  return [
    { id: "demo-decisions", title: isEn ? "Decisions to revisit" : "想再想想的决定", description: isEn ? "Demo collection" : "演示收藏夹" },
    { id: "demo-learning", title: isEn ? "Learning & growth" : "学习与成长", description: isEn ? "Demo collection" : "演示收藏夹" },
    { id: "demo-empty", title: isEn ? "A new collection" : "新建的收藏夹", description: isEn ? "Empty-state demo" : "空收藏夹演示" },
  ];
}

function demoContents(folder: string, isEn: boolean): DemoItem[] {
  const item = (id: string, title: string, summary: string, type = "answer", demoPath?: string): DemoItem =>
    ({ id, title, summary, type, demoPath, url: "", author: null, votes: null });
  if (folder === "demo-decisions") return [
    item("demo-grad", isEn ? "After graduation: grad school or work?" : "毕业后，考研还是直接工作？",
      isEn ? "Demo description: compare preparation time, financial pressure and career goals in the existing sample sandbox." : "演示说明：从备考时间、经济压力和职业目标出发，体验同一个问题下的建议筛选。", "answer", "/xray/kaoyan_2026"),
    item("demo-city", isEn ? "Stay in a big city or return home?" : "普通家庭该留一线还是回老家？",
      isEn ? "Demo description: explore how work opportunities, living costs and family responsibilities change advice." : "演示说明：看看工作机会、生活成本与家庭责任不同，建议的适用条件会怎样变化。", "answer", "/xray/city_tier_2026"),
    item("demo-article", isEn ? "How to turn saved advice into a next step" : "如何把收藏的经验变成自己的下一步",
      isEn ? "An interface sample, not a Zhihu article. A real authorized article can be analyzed only from the summary the official API provides." : "这是界面样例，不是知乎文章。真实授权后，只能根据官方接口提供的公开摘要分析文章的主张与适用条件。", "article"),
  ];
  if (folder === "demo-learning") return [
    item("demo-learning-item", isEn ? "Should I join a research lab in my first year?" : "大一应不应该进入实验室？",
      isEn ? "An interface sample showing where a saved answer will appear after authorization. No personal collection has been read." : "这是收藏内容的界面样例，用来查看标题、摘要和操作按钮的样式；当前没有读取任何人的收藏。"),
  ];
  return [];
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
  const router = useRouter();
  const demo = search.get("demo") === "1";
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
            <p>{isEn ? "Choose a saved item, then explore the advice in your own situation." : "选一条收藏的内容，带着你的真实情况重新看建议。"}</p>
          </div>
          <div className={styles.headingActions}>
            {!demo && <button type="button" className={styles.secondary} onClick={() => router.replace("/favorites?demo=1")}>{isEn ? "Collection demo" : "收藏夹演示"}</button>}
            {!demo && account?.user && <ZhihuSignOutButton className={styles.textButton} />}
          </div>
        </header>

        {demo && <div className={styles.demoBanner} role="status"><div><strong>{isEn ? "DEMO · Not your personal saves" : "演示模式 · 不是你的真实收藏"}</strong><p>{isEn ? "These interface samples use no account data. Sample sandboxes do not use API quota." : "以下为界面样例，没有读取账号数据；体验预置沙盘不消耗接口额度。"}</p></div><button type="button" onClick={() => router.replace("/favorites")}>{isEn ? "Exit demo" : "退出演示"} ↗</button></div>}

        {!demo && search.get("login") === "failed" && !failedDismissed && <div className={styles.warning} role="alert"><p>{isEn ? "Zhihu authorization was cancelled, expired, or did not finish. You can try again or continue as a guest." : "知乎授权未完成，可能已取消或过期。可以重新授权，也可以继续使用免登录功能。"}</p><button type="button" onClick={() => setFailedDismissed(true)}>{isEn ? "Dismiss" : "知道了"}</button></div>}

        {!demo && checking && !account && <div className={styles.loading} role="status"><span className={styles.spinner} />{isEn ? "Checking account status…" : "正在检查账号状态…"}</div>}

        {!demo && error && <div className={styles.warning} role="alert"><p>{isEn ? "Unable to read your account status. Your collection has not been loaded." : "暂时无法读取登录状态，尚未加载收藏内容。"}</p><button type="button" disabled={checking} onClick={() => void refresh()}>{isEn ? "Retry" : "重新检查"}</button></div>}

        {!demo && !checking && !error && (!account?.user || expired) && (
          <section className={styles.connect}>
            <div className={styles.connectArt} aria-hidden="true">▱</div>
            <h2>{expired ? (isEn ? "Please reconnect Zhihu" : "请重新连接知乎") : (isEn ? "Bring your saved advice here" : "把收藏里的建议带到这里")}</h2>
            <p>{expired ? (isEn ? "Your authorization is no longer available. We have cleared the displayed collection data." : "当前授权已失效，已清除页面上的收藏内容。重新授权后即可继续。") : (isEn ? "Authorize on Zhihu’s official page to browse your public collections. You can preview the interface before sign-in is enabled." : "在知乎官方页面完成授权后，就能浏览自己的公开收藏夹。授权开放前，可以先看看页面演示。")}</p>
            <div className={styles.connectActions}><button type="button" className={styles.primary} onClick={() => openLogin(expired)}>{account?.loginReady ? (isEn ? "Connect Zhihu →" : "连接知乎账号 →") : (isEn ? "View sign-in details" : "查看登录说明")}</button><button type="button" className={styles.secondary} onClick={() => router.replace("/favorites?demo=1")}>{isEn ? "Preview collections" : "先看收藏夹演示"}</button></div>
          </section>
        )}

        {!demo && !error && account?.user && !account.favoritesReady && <div className={styles.warning} role="status"><p>{isEn ? "You are signed in. Collection reading is still being configured; you can explore the demo meanwhile." : "你已登录，收藏夹读取功能仍在配置中，可以先体验演示。"}</p></div>}

        {(demo || (!error && account?.user && account.favoritesReady && !expired)) && <FavoritesBrowser key={demo ? "demo" : userId} demo={demo} userName={demo ? "" : account?.user?.name ?? ""} onExpired={() => { setExpired(true); void refresh(); }} />}

        <footer className={styles.privacy}><span aria-hidden="true">◇</span><p>{isEn ? "Only public collections available through official authorization are shown. Private collections and full articles are not read. Signing in is optional for the main app." : "仅展示官方授权范围内可读取的公开收藏夹，不读取私密收藏夹或他人全文。建议筛选和决策推演仍可免登录使用。"}</p></footer>
      </main>
    </AppSidebarShell>
  );
}

function FavoritesBrowser({ demo, userName, onExpired }: { demo: boolean; userName: string; onExpired: () => void }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const router = useRouter();
  const [folders, setFolders] = useState<FavoriteFolder[]>([]);
  const [folder, setFolder] = useState("");
  const [offset, setOffset] = useState("0");
  const [previousPages, setPreviousPages] = useState<string[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [items, setItems] = useState<DemoItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [folderError, setFolderError] = useState("");
  const [itemError, setItemError] = useState("");
  const [listReload, setListReload] = useState(0);
  const [itemReload, setItemReload] = useState(0);
  const [filter, setFilter] = useState("all");
  const [folderQuery, setFolderQuery] = useState("");
  const [query, setQuery] = useState("");
  const [analyzing, setAnalyzing] = useState("");
  const analysisRequest = useRef<AbortController | null>(null);
  const folderRefresh = useRef(false);
  const itemRefresh = useRef(false);
  const selectedFolder = useRef(folder);
  const expiredRef = useRef(onExpired);
  selectedFolder.current = folder;
  expiredRef.current = onExpired;

  useEffect(() => () => analysisRequest.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = folderRefresh.current;
    folderRefresh.current = false;
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    setLoadingFolders(true); setFolderError("");
    async function load() {
      try {
        let list: FavoriteFolder[];
        if (demo) list = demoCollections(isEn);
        else {
          const response = await fetch("/api/zhihu/favorites", { method: refresh ? "POST" : "GET", cache: "no-store", signal: controller.signal });
          if (response.status === 401) { if (active) expiredRef.current(); return; }
          const data = await readResponse(response);
          if (!Array.isArray(data.folders)) throw new Error("INVALID_RESPONSE");
          list = data.folders;
        }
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
  }, [demo, isEn, listReload]);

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
        let data: { items: DemoItem[]; nextOffset: string | null };
        if (demo) data = { items: demoContents(folder, isEn), nextOffset: null };
        else {
          const response = await fetch("/api/zhihu/favorites?" + new URLSearchParams({ folder, offset }), { method: refresh ? "POST" : "GET", cache: "no-store", signal: controller.signal });
          if (response.status === 401) { if (active) expiredRef.current(); return; }
          data = await readResponse(response);
          if (!Array.isArray(data.items)) throw new Error("INVALID_RESPONSE");
        }
        if (active && !controller.signal.aborted) { setItems(data.items); setNext(data.nextOffset); }
      } catch {
        if (active) setItemError(isEn ? "Unable to load saved items. Please retry." : "收藏内容暂时加载失败，请重试。");
      } finally {
        window.clearTimeout(timer);
        if (active) setLoadingItems(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [demo, folder, offset, isEn, itemReload]);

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

  async function analyze(item: DemoItem) {
    if (demo || analyzing) return;
    const question = item.url.match(/^https:\/\/(?:www\.)?zhihu\.com\/question\/([1-9]\d*)(?:\/answer\/[1-9]\d*)?\/?$/);
    if (question) { router.push("/xray/search?q=" + encodeURIComponent("https://www.zhihu.com/question/" + question[1])); return; }
    const controller = new AbortController();
    analysisRequest.current = controller;
    setAnalyzing(item.id); setItemError("");
    const timer = window.setTimeout(() => controller.abort(), 120000);
    try {
      const response = await fetch("/api/zhihu/favorites/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder, offset, item: item.id }), signal: controller.signal,
      });
      if (response.status === 401) { expiredRef.current(); return; }
      const data = await readResponse(response);
      if (typeof data.questionId !== "string" || !data.questionId) throw new Error("INVALID_RESPONSE");
      if (!controller.signal.aborted) router.push("/prism/" + encodeURIComponent(data.questionId));
    } catch {
      if (analysisRequest.current === controller) setItemError(isEn ? "This summary could not be analyzed. Please try again later or read the original on Zhihu." : "这条摘要暂时无法完成分析，可以稍后重试，或前往知乎阅读原文。");
    } finally {
      window.clearTimeout(timer);
      if (analysisRequest.current === controller) { setAnalyzing(""); analysisRequest.current = null; }
    }
  }

  const currentFolder = folders.find((entry) => entry.id === folder);
  const folderTerm = folderQuery.trim().toLocaleLowerCase();
  const visibleFolders = folders.filter(({ title, description }) => `${title} ${description}`.toLocaleLowerCase().includes(folderTerm));
  const itemTerm = query.trim().toLocaleLowerCase();
  const visible = items.filter((item) => (filter === "all" || (filter === "article" ? item.type === "article" : item.type !== "article")) && `${item.title} ${item.summary}`.toLocaleLowerCase().includes(itemTerm));

  return (
    <section className={styles.workspace} aria-label={isEn ? "Collection workspace" : "收藏夹工作区"}>
      <aside className={styles.folders}>
        <div className={styles.folderHeader}><h2>{isEn ? "Public collections" : "公开收藏夹"}</h2><span>{folders.length}</span></div>
        <p className={styles.muted}>{demo ? (isEn ? "Demo collection list" : "演示收藏夹列表") : userName}</p>
        <div className={styles.folderTools}>
          {folders.length > 1 && <input type="search" aria-label={isEn ? "Find a collection" : "搜索收藏夹"} placeholder={isEn ? "Find a collection" : "搜索收藏夹"} value={folderQuery} onChange={(event) => setFolderQuery(event.target.value)} />}
          {!demo && <button type="button" className={styles.textButton} disabled={loadingFolders || Boolean(analyzing)} onClick={refreshFolders}>{isEn ? "Sync collections" : "同步收藏夹"}</button>}
        </div>
        {loadingFolders && <p role="status" className={styles.loading}>{isEn ? "Loading collections…" : "正在读取收藏夹…"}</p>}
        {folderError && <div className={styles.inlineError} role="alert"><p>{folderError}</p><button type="button" onClick={refreshFolders}>{isEn ? "Retry" : "重新加载"}</button></div>}
        <nav aria-label={isEn ? "Choose a collection" : "选择收藏夹"} className={styles.folderList}>{visibleFolders.map((entry) => <button type="button" key={entry.id} disabled={Boolean(analyzing)} aria-pressed={folder === entry.id} className={styles.folderButton} onClick={() => chooseFolder(entry.id)}><span aria-hidden="true">▱</span><span><strong>{entry.title}</strong>{entry.description && <small>{entry.description}</small>}</span><span aria-hidden="true">›</span></button>)}</nav>
        {folders.length > 0 && !visibleFolders.length && <p className={styles.inlineError} role="status">{isEn ? "No matching collections." : "未找到匹配的收藏夹。"}</p>}
      </aside>

      <div className={styles.contents} aria-busy={loadingItems || Boolean(analyzing)}>
        {!loadingFolders && !folderError && !folders.length ? <div className={styles.empty}><span aria-hidden="true">▱</span><h2>{isEn ? "No public collections yet" : "还没有可读取的公开收藏夹"}</h2><p>{isEn ? "Create a public collection on Zhihu and save an answer or article, then sync here." : "先在知乎创建公开收藏夹，收藏回答或文章后，再回来同步。"}</p></div> : <>
          <div className={styles.contentHeader}>
            <h2>{currentFolder?.title ?? (isEn ? "Choose a collection" : "选择一个收藏夹")}</h2>
            {!demo && currentFolder && <div className={styles.contentActions}>
              <button type="button" className={styles.textButton} disabled={loadingItems || Boolean(analyzing)} onClick={refreshItems}>{isEn ? "Sync items" : "同步内容"}</button>
              <a href={`https://www.zhihu.com/collection/${currentFolder.id}`} target="_blank" rel="noopener noreferrer" className={styles.secondary}>{isEn ? "Manage on Zhihu ↗" : "在知乎管理 ↗"}</a>
            </div>}
          </div>
          <div className={styles.toolbar}><div className={styles.filters} role="group" aria-label={isEn ? "Content type" : "内容类型"}>{[["all", isEn ? "All" : "全部"], ["answer", isEn ? "Answers" : "回答"], ["article", isEn ? "Articles" : "文章"]].map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div><input type="search" aria-label={isEn ? "Search this page of saves" : "搜索本页收藏"} placeholder={isEn ? "Search this page" : "搜索本页收藏"} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <p className={styles.resultCount}>{isEn ? `${visible.length} items shown · filter applies to this page` : `本页显示 ${visible.length} 条 · 搜索与分类仅作用于当前页`}</p>
          {itemError && <div className={styles.warning} role="alert"><p>{itemError}</p><button type="button" disabled={loadingItems || Boolean(analyzing)} onClick={refreshItems}>{isEn ? "Reload items" : "重新加载内容"}</button></div>}
          {loadingItems && <div className={styles.skeletons} role="status" aria-label={isEn ? "Loading saved items" : "正在读取收藏内容"}>{[0, 1, 2].map((n) => <div key={n} className={styles.skeleton}><i /><i /><i /></div>)}</div>}
          {!loadingItems && folder && !itemError && !visible.length && <div className={styles.empty}><span aria-hidden="true">⌕</span><h3>{items.length ? (isEn ? "No matching items" : "没有找到符合条件的内容") : (isEn ? "This collection is empty" : "这个收藏夹暂时没有可读取的内容")}</h3><p>{items.length ? (isEn ? "Try another keyword or content type." : "试试其他关键词，或切换为全部内容。") : (isEn ? "Only public answers and articles available through the API appear here." : "这里只展示官方接口可读取的公开回答与文章。")}</p>{items.length > 0 && <button type="button" className={styles.textButton} onClick={() => { setQuery(""); setFilter("all"); }}>{isEn ? "Clear filters" : "清除筛选"}</button>}</div>}
          {!loadingItems && <div className={styles.cards}>{visible.map((item) => <article key={item.id} className={styles.card}>
            <div className={styles.metadata}><span className={styles.kind}>{item.type === "article" ? (isEn ? "Article" : "文章") : (isEn ? "Answer" : "回答")}</span><span>{demo ? (isEn ? "Interface sample" : "界面样例") : item.author || (isEn ? "Author unavailable" : "未提供作者信息")}</span>{!demo && item.votes !== null && <span>{item.votes} {isEn ? "upvotes" : "赞同"}</span>}</div>
            <h3>{item.title}</h3><p className={styles.summary}>{item.summary || (isEn ? "The official API did not provide a summary for this item." : "官方接口未提供这条内容的摘要。")}</p>
            <div className={styles.cardActions}>{demo ? item.demoPath ? <Link className={styles.primary} href={item.demoPath}>{isEn ? "Try sample sandbox →" : "体验预置沙盘 →"}</Link> : <button type="button" className={styles.primary} disabled>{isEn ? "Available after authorization" : "授权后可分析真实收藏"}</button> : <button type="button" className={styles.primary} disabled={Boolean(analyzing) || (item.type === "article" && item.summary.trim().length < 30)} onClick={() => void analyze(item)}>{analyzing === item.id ? (isEn ? "Analyzing…" : "正在分析…") : item.type === "article" ? (isEn ? "Analyze summary →" : "分析文章摘要 →") : (isEn ? "Filter advice on this question →" : "筛选同题建议 →")}</button>}{!demo && <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.textButton}>{isEn ? "Read on Zhihu ↗" : "去知乎看原文 ↗"}</a>}</div>
            {item.type === "article" && <p className={styles.cardHint}>{!demo && item.summary.trim().length < 30 ? (isEn ? "Summary too short for reliable analysis. Please read the original." : "摘要过短，暂不支持可靠分析，可以先阅读原文。") : (isEn ? "Article analysis uses the available summary, not the full text." : "文章分析仅依据可读取的摘要，不代表通读全文。")}</p>}
          </article>)}</div>}
          {analyzing && <p className={styles.loading} role="status"><span className={styles.spinner} />{isEn ? "Extracting conditions from the summary. You can leave this page to cancel waiting." : "正在从摘要中整理适用条件，离开此页可停止等待。"}</p>}
          {(previousPages.length > 0 || next) && <nav className={styles.pagination} aria-label={isEn ? "Saved item pages" : "收藏内容翻页"}><button type="button" className={styles.secondary} disabled={loadingItems || Boolean(analyzing) || !previousPages.length} onClick={() => { setOffset(previousPages[previousPages.length - 1]); setPreviousPages((pages) => pages.slice(0, -1)); }}>{isEn ? "Previous page" : "上一页"}</button><span>{isEn ? `Page ${previousPages.length + 1}` : `第 ${previousPages.length + 1} 页`}</span><button type="button" className={styles.secondary} disabled={loadingItems || Boolean(analyzing) || !next} onClick={() => { if (next) { setPreviousPages((pages) => [...pages, offset]); setOffset(next); } }}>{isEn ? "Next page" : "下一页"}</button></nav>}
        </>}
      </div>
    </section>
  );
}
