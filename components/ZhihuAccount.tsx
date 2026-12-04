"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { XRayLogo } from "@/components/xray/XRayLogo";
import styles from "./ZhihuAccount.module.css";

interface Account {
  user: { id: string; name: string } | null;
  loginReady: boolean;
  favoritesReady: boolean;
}

interface AccountContext {
  account: Account | null;
  checking: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  openLogin: () => void;
}

const AccountContext = createContext<AccountContext | null>(null);
const welcomeKey = "xray_login_welcome_dismissed_v1";

export function useZhihuAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error("ZhihuAccountProvider is required");
  return context;
}

export function ZhihuAccountProvider({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const pathname = usePathname();
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const request = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const welcomed = useRef(false);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    setChecking(true);
    setError(false);
    try {
      const response = await fetch("/api/auth/zhihu/session", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("Session unavailable");
      const data = await response.json() as Account;
      if (typeof data.loginReady !== "boolean" || typeof data.favoritesReady !== "boolean" ||
          (data.user !== null && (typeof data.user?.id !== "string" || typeof data.user?.name !== "string"))) {
        throw new Error("Invalid session response");
      }
      if (!controller.signal.aborted) setAccount(data);
    } catch {
      if (request.current === controller) {
        setAccount(null);
        setError(true);
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted) { setSubmitting(false); void refresh(); }
    };
    window.addEventListener("pageshow", onReturn);
    return () => {
      request.current?.abort();
      request.current = null;
      window.removeEventListener("pageshow", onReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (checking || welcomed.current || pathname !== "/") return;
    welcomed.current = true;
    if (account?.user) return;
    try { if (window.sessionStorage.getItem(welcomeKey) === "1") return; } catch { /* In-memory fallback. */ }
    setOpen(true);
  }, [checking, account, pathname]);

  function closeLogin() {
    setOpen(false);
    setSubmitting(false);
    try { window.sessionStorage.setItem(welcomeKey, "1"); } catch { /* In-memory fallback. */ }
  }

  useEffect(() => {
    if (!open || !dialog.current) return;
    const element = dialog.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  return (
    <AccountContext.Provider value={{ account, checking, error, refresh, openLogin: () => { setSubmitting(false); setOpen(true); } }}>
      {children}
      {open && (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby="zhihu-login-title" aria-describedby="zhihu-login-description"
          onCancel={(event) => { event.preventDefault(); closeLogin(); }}>
          <button type="button" className={styles.close} onClick={closeLogin} aria-label={isEn ? "Close sign-in dialog" : "关闭登录窗口"}>×</button>
          <div className={styles.brand}><XRayLogo size="lg" /><span>{isEn ? "BlindSpot X-Ray" : "破盲 X-Ray"}</span></div>
          <h1 id="zhihu-login-title">{isEn ? "Sign in" : "登录知乎账号"}</h1>
          <p id="zhihu-login-description" className={styles.description}>{isEn
            ? "Connect Zhihu to view your public collections."
            : "连接知乎，查看你的公开收藏夹。"}</p>
          <div className={styles.notice} role="status">
            {checking ? (isEn ? "Checking sign-in…" : "正在检查登录状态…") : error ? (
              <>{isEn ? "Unable to connect right now." : "暂时无法连接。"}<button type="button" onClick={() => void refresh()}>{isEn ? "Retry" : "重试"}</button></>
            ) : !account?.loginReady ? (isEn
              ? "Sign-in is being prepared. You can explore as a guest."
              : "登录功能准备中，可以先免登录体验。") : (isEn
              ? "Authorization takes place on Zhihu’s official page."
              : "授权将在知乎官方页面完成。")}
          </div>
          <form action="/api/auth/zhihu/login" method="post" onSubmit={() => setSubmitting(true)}>
            <button className={styles.primary} disabled={checking || !account?.loginReady || submitting}>
              {submitting ? (isEn ? "Opening Zhihu…" : "正在前往知乎…") : (isEn ? "Continue with Zhihu" : "使用知乎登录")}
            </button>
          </form>
          <div className={styles.secondary}>
            <button type="button" onClick={closeLogin}>{isEn ? "Continue as a guest" : "暂不登录"}</button>
          </div>
        </dialog>
      )}
    </AccountContext.Provider>
  );
}
