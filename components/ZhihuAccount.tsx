"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { XRayLogo } from "@/components/xray/XRayLogo";
import styles from "./ZhihuAccount.module.css";

interface Account {
  user: { id: string; name: string } | null;
  loginReady: boolean;
  loginOrigin?: string | null;
  favoritesReady: boolean;
}

interface AccountContext {
  account: Account | null;
  checking: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  openLogin: (reauthorize?: boolean) => void;
}

const AccountContext = createContext<AccountContext | null>(null);
const welcomeKey = "xray_login_welcome_dismissed_v1";

function dismissWelcome() {
  try { window.sessionStorage.setItem(welcomeKey, "1"); } catch { /* Storage may be unavailable. */ }
}

async function submitSignOut() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    // A CORS-mode fetch preserves the same-origin Origin header under no-referrer.
    const response = await fetch("/api/auth/zhihu/logout", {
      method: "POST",
      mode: "cors",
      credentials: "same-origin",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Zhihu account request failed");
  } finally {
    window.clearTimeout(timeout);
  }
}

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
  const [reauthorize, setReauthorize] = useState(false);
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
      if (event.persisted) void refresh();
    };
    window.addEventListener("pageshow", onReturn);
    return () => {
      request.current?.abort();
      request.current = null;
      window.removeEventListener("pageshow", onReturn);
    };
  }, [refresh]);

  // 不再在首页初访时自动弹出登录框，保持免登录核心链路；登录改由侧栏按钮或收藏夹主动按需唤起。

  function closeLogin() {
    setOpen(false);
    dismissWelcome();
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
    <AccountContext.Provider value={{ account, checking, error, refresh, openLogin: (retry = false) => { setReauthorize(retry); setOpen(true); } }}>
      {children}
      {open && (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby="login-dialog-title" aria-describedby="login-dialog-description"
          onCancel={(event) => { event.preventDefault(); closeLogin(); }}>
          <button type="button" className={styles.close} onClick={closeLogin} aria-label={isEn ? "Close sign-in dialog" : "关闭登录窗口"}>×</button>
          <SignInPanel onClose={closeLogin} reauthorize={reauthorize} />
        </dialog>
      )}
    </AccountContext.Provider>
  );
}

export function ZhihuLoginPage({ reauthorize }: { reauthorize: boolean }) {
  return <main className={styles.page}><section className={styles.card} aria-labelledby="login-page-title"><SignInPanel reauthorize={reauthorize} /></section></main>;
}

export function ZhihuSidebarAccount({ compact, onBeforeLogin }: { compact: boolean; onBeforeLogin?: () => void }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const { account, openLogin } = useZhihuAccount();
  const user = account?.user;
  const label = user?.name || (isEn ? "Sign in with Zhihu" : "登录知乎账号");
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);

  return (
    <div onKeyDown={(event) => {
      if (event.key === "Escape" && menuRef.current?.matches(":popover-open")) event.stopPropagation();
    }}>
      <button
        type="button"
        aria-label={label}
        title={label}
        popoverTarget={user ? menuId : undefined}
        className="flex h-9 w-full items-center justify-start overflow-hidden rounded-xl border border-[#E4E2D8] bg-white text-xs font-semibold text-[#1A1917] transition-colors duration-200 hover:border-[#0066FF] hover:text-[#0066FF]"
        onClick={(event) => {
          if (!user) {
            onBeforeLogin?.();
            openLogin();
            return;
          }
          const menu = menuRef.current;
          if (!menu) return;
          const trigger = event.currentTarget.getBoundingClientRect();
          menu.style.left = `${trigger.left}px`;
          menu.style.bottom = `${window.innerHeight - trigger.top + 6}px`;
          menu.style.width = `${Math.max(trigger.width, 148)}px`;
        }}
      >
        <span className="flex h-9 w-[38px] shrink-0 items-center justify-center">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-[#0066FF]"
            aria-hidden="true"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </span>
        <span data-collapsed={compact ? "true" : "false"} aria-hidden={compact} className="xray-sidebar-label truncate pr-2.5">
          {label}
        </span>
      </button>
      {user && (
        <div ref={menuRef} id={menuId} popover="auto" className={styles.accountMenu}>
          <ZhihuSignOutButton className={styles.accountMenuAction} />
        </div>
      )}
    </div>
  );
}

export function ZhihuSignOutButton({ className }: { className: string }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setSubmitting(true);
    setFailed(false);
    try {
      await submitSignOut();
      window.location.reload();
    } catch {
      setSubmitting(false);
      setFailed(true);
    }
  }

  return <div>
    <button type="button" className={className} disabled={submitting} onClick={() => void signOut()}>
      {submitting ? (isEn ? "Signing out…" : "正在退出…") : (isEn ? "Sign out" : "退出登录")}
    </button>
    {failed && <p className={styles.actionError} role="alert">{isEn ? "Unable to sign out. Try again." : "退出暂未完成，请重试。"}</p>}
  </div>;
}

function SignInPanel({ onClose, reauthorize }: { onClose?: () => void; reauthorize: boolean }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const { account, checking, error, refresh } = useZhihuAccount();
  const [browser, setBrowser] = useState<{ embedded: boolean; origin: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitTimer = useRef<number | undefined>(undefined);
  const id = onClose ? "login-dialog" : "login-page";
  const signedIn = !reauthorize && account?.user;
  const differentHost = browser && Boolean(account?.loginOrigin && account.loginOrigin !== browser.origin);
  const openAuthorizationTab = Boolean(onClose || browser?.embedded);
  const loginHref = (account?.loginOrigin ?? "") + "/login?from=preview" + (reauthorize ? "&reauthorize=1" : "");

  useEffect(() => {
    setBrowser({ embedded: window.self !== window.top, origin: window.location.origin });
    const onReturn = () => setSubmitting(false);
    window.addEventListener("pageshow", onReturn);
    return () => {
      window.removeEventListener("pageshow", onReturn);
      window.clearTimeout(submitTimer.current);
    };
  }, []);

  function onSignIn(event: { preventDefault(): void }) {
    if (submitting) { event.preventDefault(); return; }
    setSubmitting(true);
    if (openAuthorizationTab) submitTimer.current = window.setTimeout(() => setSubmitting(false), 1600);
  }

  return <>
    <div className={styles.brand}><XRayLogo size="lg" /><span>{isEn ? "BlindSpot X-Ray" : "破盲 X-Ray"}</span></div>
    <h1 className={styles.title} id={`${id}-title`}>{isEn ? "Sign in with Zhihu" : "登录知乎账号"}</h1>
    <p id={`${id}-description`} className={styles.description}>{isEn
      ? "Sign in to browse your public Zhihu collections."
      : "登录后即可浏览你的知乎公开收藏夹。"}</p>
    <div className={styles.notice} role="status">
      {checking ? (isEn ? "Checking sign-in…" : "正在检查登录状态…") : error ? (
        <>{isEn ? "Unable to check sign-in." : "暂时无法检查登录状态。"}<button type="button" onClick={() => void refresh()}>{isEn ? "Retry" : "重试"}</button></>
      ) : signedIn ? (isEn ? `Signed in as ${signedIn.name}` : `已登录 · ${signedIn.name}`) : !account?.loginReady ? (
        isEn ? "Zhihu sign-in is currently unavailable." : "知乎登录暂未开通。"
      ) : (
        isEn ? "After authorizing on Zhihu, you’ll return to Filter advice." : "在知乎完成授权后，将返回建议筛选。"
      )}
    </div>
    {signedIn && !checking ? (
      <Link className={styles.primary} href="/" onClick={onClose}>{isEn ? "Open Filter advice" : "进入建议筛选"}</Link>
    ) : differentHost && account?.loginReady && !checking ? (
      <a className={styles.primary} href={loginHref} target={openAuthorizationTab ? "_blank" : undefined}
        rel="noopener" referrerPolicy="origin" aria-disabled={submitting} onClick={onSignIn}>
        {submitting ? (isEn ? "Opening Zhihu…" : "正在前往知乎…") : (isEn ? "Continue with Zhihu" : "使用知乎登录")}
      </a>
    ) : (
      <form action="/api/auth/zhihu/login" method="post" target={openAuthorizationTab ? "_blank" : undefined} rel={openAuthorizationTab ? "noopener" : undefined} onSubmit={onSignIn}>
        <button className={styles.primary} disabled={!browser || checking || !account?.loginReady || submitting}>
          {submitting ? (isEn ? "Opening Zhihu…" : "正在前往知乎…") : (isEn ? "Continue with Zhihu" : "使用知乎登录")}
        </button>
      </form>
    )}
    <div className={styles.secondary}>
      {onClose
        ? <button type="button" onClick={onClose}>{isEn ? "Continue as guest" : "暂不登录"}</button>
        : <Link href="/" onClick={dismissWelcome}>{isEn ? "Continue as guest" : "免登录体验"}</Link>}
    </div>
  </>;
}
