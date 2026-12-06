"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LanguageToggle, useLocale } from "@/components/i18n";
import { useZhihuAccount } from "@/components/ZhihuAccount";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  clearXRayArchives,
  readXRayArchives,
  removeXRayArchive,
  XRAY_ARCHIVES_STORAGE_KEY,
  XRAY_ARCHIVES_UPDATED_EVENT,
  type LocalXRayArchive,
} from "./xray-archive-store";
import { LocalMemoryModal } from "./LocalMemoryModal";
import {
  LOCAL_TOPIC_MEMORIES_KEY,
  OPEN_LOCAL_MEMORY_MODAL_EVENT,
} from "./local-memory-store";
import { XRayLogo } from "./XRayLogo";
import { SidebarPatternLayer } from "./SidebarPatternLayer";
import type { StanceTone } from "./xray-types";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export interface AppSidebarShellProps {
  activeNav?: "home" | "favorites" | "pre-mortem";
  activeArchiveId?: string;
  activeTopicTitle?: string;
  activeTopicId?: string;
  children: React.ReactNode;
}

function getVerdictToneClasses(tone?: StanceTone | "fit" | "empty"): {
  dot: string;
  text: string;
} {
  switch (tone) {
    case "positive":
    case "option_a":
      return { dot: "bg-[#0066FF]", text: "text-[#0066FF]" };
    case "caution":
    case "option_b":
      return { dot: "bg-amber-500", text: "text-amber-800" };
    case "option_c":
      return { dot: "bg-violet-500", text: "text-violet-800" };
    case "option_d":
      return { dot: "bg-cyan-500", text: "text-cyan-800" };
    case "option_e":
      return { dot: "bg-indigo-500", text: "text-indigo-800" };
    case "fit":
      return { dot: "bg-emerald-500", text: "text-emerald-700" };
    case "empty":
      return { dot: "bg-rose-500", text: "text-rose-700" };
    case "neutral":
    default:
      return { dot: "bg-slate-400", text: "text-slate-700" };
  }
}

export function AppSidebarShell({
  activeNav = "home",
  activeArchiveId,
  activeTopicTitle,
  activeTopicId,
  children,
}: AppSidebarShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [noRailAnim, setNoRailAnim] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [modalTopicOverride, setModalTopicOverride] = useState<{ title?: string; id?: string } | null>(null);
  const closeMemoryModal = useCallback(() => setMemoryModalOpen(false), []);
  const [archives, setArchives] = useState<LocalXRayArchive[]>([]);
  const [archivesOpen, setArchivesOpen] = useState(false);
  const archiveListId = React.useId();
  const { locale } = useLocale();
  const isEn = locale === "en";

  const brandName = isEn ? "BlindSpot X-Ray" : "破盲 X-Ray";
  const navHomeLabel = isEn ? "Filter advice" : "建议筛选";
  const navFavLabel = isEn ? "My Zhihu Saves" : "我的知乎收藏夹";
  const navPreMortemLabel = isEn ? "Decision Rehearsal" : "决策推演";
  const { account, openLogin } = useZhihuAccount();
  const loginLabel = account?.user?.name || (isEn ? "Sign in with Zhihu" : "登录知乎账号");

  function handleToggleArchives(nextOpen: boolean) {
    setArchivesOpen(nextOpen);
    try { window.sessionStorage.setItem("xray_recent_checks_open_v1", nextOpen ? "1" : "0"); } catch { /* Keep the choice in memory when storage is unavailable. */ }
  }

  function handleUserToggleSidebar(nextCollapsed: boolean) {
    try { window.sessionStorage.setItem("xray_sidebar_collapsed_v1", nextCollapsed ? "1" : "0"); } catch { /* Keep the current choice in memory when storage is unavailable. */ }
    setNoRailAnim(false);
    setCollapsed(nextCollapsed);
  }

  useIsomorphicLayoutEffect(() => {
    try {
      setCollapsed(window.sessionStorage.getItem("xray_sidebar_collapsed_v1") === "1");
      setArchivesOpen(window.sessionStorage.getItem("xray_recent_checks_open_v1") === "1");
    } catch { /* Keep the default expanded sidebar and closed history. */ }
    let raf2: number | null = null;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => setNoRailAnim(false));
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2 !== null) window.cancelAnimationFrame(raf2);
    };
  }, []);

  const router = useRouter();
  // 首屏空闲后预热两条导航目标：避免第一次点「决策推演」时现场编译路由 / 下载 chunk 造成卡顿。
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      router.prefetch("/pre-mortem");
      router.prefetch("/favorites");
      const hint = document.createElement("link");
      hint.rel = "prefetch";
      hint.as = "document";
      hint.href = "/pre-mortem";
      document.head.appendChild(hint);
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [router]);

  useEffect(() => {
    const sync = () => setArchives(readXRayArchives());
    sync();

    function handleStorage(e: StorageEvent) {
      if (!e.key || e.key === XRAY_ARCHIVES_STORAGE_KEY || e.key === LOCAL_TOPIC_MEMORIES_KEY) {
        sync();
      }
    }

    function handleOpenMemoryModal(evt: Event) {
      const detail = (evt as CustomEvent<{ title?: string; id?: string }>).detail;
      setModalTopicOverride(detail && (detail.title || detail.id) ? detail : null);
      setMemoryModalOpen(true);
    }

    window.addEventListener(XRAY_ARCHIVES_UPDATED_EVENT, sync);
    window.addEventListener(OPEN_LOCAL_MEMORY_MODAL_EVENT, handleOpenMemoryModal);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(XRAY_ARCHIVES_UPDATED_EVENT, sync);
      window.removeEventListener(OPEN_LOCAL_MEMORY_MODAL_EVENT, handleOpenMemoryModal);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !memoryModalOpen && !e.defaultPrevented) {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen, memoryModalOpen]);

  function renderNavItems(isCompact: boolean, onNavigate?: () => void) {
    const navClass = (active: boolean) =>
      `group flex h-9 w-full items-center justify-start overflow-hidden rounded-xl text-xs font-semibold transition-colors duration-200 ${
        active
          ? "bg-[#0066FF]/10 text-[#0066FF]"
          : "text-[#57534E] hover:bg-[#F2F0EA] hover:text-[#1A1917]"
      }`;

    return (
      <nav aria-label={isEn ? "Primary navigation" : "主导航"} className="space-y-1">
        <Link
          href="/"
          onClick={onNavigate}
          title={navHomeLabel}
          className={navClass(activeNav === "home" && !activeArchiveId)}
        >
          <span className="flex h-9 w-10 shrink-0 items-center justify-center">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            aria-hidden={isCompact}
            className="xray-sidebar-label pr-2.5"
          >
            {navHomeLabel}
          </span>
        </Link>

        <Link
          href="/pre-mortem"
          onClick={() => {
            if (activeNav === "pre-mortem") {
              try {
                window.dispatchEvent(new CustomEvent("vp-reset-premortem"));
              } catch {
                // ignore dispatch error
              }
            }
            onNavigate?.();
          }}
          title={navPreMortemLabel}
          className={navClass(activeNav === "pre-mortem")}
        >
          <span className="flex h-9 w-10 shrink-0 items-center justify-center">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
              aria-hidden="true"
            >
              <path d="M9 3h6v5l3.6 8.2A3.6 3.6 0 0 1 15.3 21H8.7a3.6 3.6 0 0 1-3.3-4.8L9 8z" />
              <line x1="7.6" y1="13" x2="16.4" y2="13" />
              <line x1="12" y1="8" x2="12" y2="13" />
            </svg>
          </span>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            aria-hidden={isCompact}
            className="xray-sidebar-label pr-2.5"
          >
            {navPreMortemLabel}
          </span>
        </Link>

        {/* 固定顺序：建议筛选 → 决策推演 → 我的知乎收藏夹（收藏夹始终置底） */}
        <Link
          href="/favorites"
          onClick={onNavigate}
          title={navFavLabel}
          className={navClass(activeNav === "favorites")}
        >
          <span className="flex h-9 w-10 shrink-0 items-center justify-center">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
              aria-hidden="true"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </span>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            aria-hidden={isCompact}
            className="xray-sidebar-label pr-2.5"
          >
            {navFavLabel}
          </span>
        </Link>
      </nav>
    );
  }

  function renderArchiveSection(
    isCompact: boolean,
    onNavigate?: () => void,
    isMobile = false,
  ) {
    const visibleArchives = archives.slice(0, 12);
    const listId = `${archiveListId}-${isMobile ? "mobile" : "desktop"}`;

    return (
      <div className="relative mt-4 flex min-h-0 flex-1 flex-col border-t border-[#E8E6DF] pt-3.5">
        {!isMobile && (
          <div
            data-collapsed={isCompact ? "true" : "false"}
            className="xray-sidebar-rail-btn absolute left-0 top-3.5 z-10 flex w-10 justify-center"
          >
            <button
              type="button"
              onClick={() => { handleToggleArchives(true); handleUserToggleSidebar(false); }}
              tabIndex={isCompact ? 0 : -1}
              aria-hidden={!isCompact}
              aria-label={isEn ? "Expand to view history" : "展开查看历史记录"}
              title={isEn ? "Expand to view history" : "展开查看历史记录"}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[#57534E] transition-colors hover:border-[#E4E2D8] hover:bg-white hover:text-[#0066FF]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              {archives.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0066FF] px-1 text-[9px] font-bold text-white">
                  {archives.length}
                </span>
              )}
            </button>
          </div>
        )}

        <div
          data-collapsed={isCompact ? "true" : "false"}
          aria-hidden={isCompact}
          className="xray-sidebar-panel flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div
            className={`flex min-h-0 flex-1 flex-col ${
              isMobile ? "w-full" : "w-[200px]"
            }`}
          >
            <div className="mb-2 flex min-h-9 w-full shrink-0 items-center justify-between gap-1 rounded-lg px-2">
              <button
                type="button"
                tabIndex={isCompact ? -1 : 0}
                aria-expanded={archivesOpen}
                aria-controls={listId}
                onClick={() => handleToggleArchives(!archivesOpen)}
                className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg py-1.5 text-left text-[11px] font-bold tracking-wide text-[#6E6A63] transition-colors hover:text-[#0066FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/40"
              >
                <span className="truncate">{isEn ? "History" : "历史记录"}</span>
              </button>
              <button
                type="button"
                tabIndex={isCompact ? -1 : 0}
                onClick={(e) => {
                  e.stopPropagation();
                  setModalTopicOverride(null);
                  setMemoryModalOpen(true);
                }}
                aria-label={isEn ? "What we remember about you (local memory)" : "查看与修改我们对你的本地记忆"}
                title={isEn ? "About local memory" : "本地记忆说明与编辑"}
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#D4D0C5] text-[10px] font-bold leading-none text-[#6E6A63] transition-colors hover:border-[#0066FF] hover:bg-[#0066FF]/10 hover:text-[#0066FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/40 dark:border-slate-600 dark:text-slate-400 dark:hover:border-blue-400 dark:hover:text-blue-300"
              >
                i
              </button>
              <button
                type="button"
                tabIndex={isCompact ? -1 : 0}
                aria-expanded={archivesOpen}
                aria-controls={listId}
                aria-label={isEn ? (archivesOpen ? "Collapse history" : "Expand history") : (archivesOpen ? "收起历史记录" : "展开历史记录")}
                onClick={() => handleToggleArchives(!archivesOpen)}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6E6A63] transition-colors hover:bg-[#0066FF]/5 hover:text-[#0066FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/40"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"
                  className={`h-3 w-3 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${archivesOpen ? "rotate-90" : "rotate-180"}`}>
                  <path d="M5 3 11 8 5 13Z" />
                </svg>
              </button>
            </div>

            <div id={listId} hidden={!archivesOpen} className="xray-enter-panel min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
              {archives.length > 0 && (
                <div className="flex justify-end px-0.5">
                  <button type="button" tabIndex={isCompact ? -1 : 0}
                    onClick={() => clearXRayArchives()}
                    className="text-[11px] font-medium text-[#8A867E] transition-colors hover:text-rose-600">
                    {isEn ? "Clear" : "清空"}
                  </button>
                </div>
              )}
              {visibleArchives.length === 0 ? (
                <div className="xray-archive-empty rounded-xl border border-dashed border-[#DFDDD3] bg-white/50 p-3 text-[11px] leading-relaxed text-[#6E6A63]">
                  {isEn
                    ? "Questions you filter and decision rehearsals you complete are auto-saved locally."
                    : "建议筛选与决策推演的记录会自动保存在本地，方便随时对比回看。"}
                </div>
              ) : (
                visibleArchives.map((item) => {
                  const isPreMortemItem = item.entryType === "pre-mortem";
                  const isCurrent = isPreMortemItem
                    ? activeNav === "pre-mortem" && Boolean(activeArchiveId) && item.id === activeArchiveId
                    : activeNav !== "pre-mortem" &&
                      Boolean(activeArchiveId) &&
                      (item.id === activeArchiveId || item.dataId === activeArchiveId);
                  const hasVerdict =
                    Boolean(item.hasCustomConditions) &&
                    Boolean(item.verdictLabel || item.verdictLabelEn);
                  const verdictText = isEn
                    ? item.verdictLabelEn || item.verdictLabel || ""
                    : item.verdictLabel || item.verdictLabelEn || "";
                  const toneClasses = getVerdictToneClasses(item.verdictTone);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      tabIndex={isCompact ? -1 : undefined}
                      onClick={(e) => {
                        if (isCurrent) {
                          e.preventDefault();
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        } else if (item.entryType === "pre-mortem") {
                          try {
                            window.dispatchEvent(
                              new CustomEvent("vp-open-history", { detail: { id: item.id } }),
                            );
                          } catch {
                            // ignore dispatch error
                          }
                        }
                        onNavigate?.();
                      }}
                      className={`xray-archive-card group relative block overflow-hidden rounded-xl border px-2.5 py-2 transition-colors ${
                        isCurrent
                          ? "xray-archive-card-active border-[#0066FF]/40 bg-[#EBF3FF]/75"
                          : "border-[#E8E6DF] bg-white/80 hover:border-[#0066FF]/40 hover:bg-white"
                      }`}
                    >
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-[#0066FF]"
                        />
                      )}

                      {/* 第 1 行：类型微标 + 标题 + 悬停露出删除按钮 */}
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[9.5px] font-bold leading-none ${
                              item.entryType === "pre-mortem"
                                ? "border border-[#0066FF]/25 bg-[#0066FF]/10 text-[#0066FF]"
                                : "border border-emerald-600/20 bg-emerald-500/10 text-emerald-700"
                            }`}
                          >
                            {item.entryType === "pre-mortem"
                              ? (isEn ? "Rehearsal" : "推演")
                              : (isEn ? "Filter" : "筛选")}
                          </span>
                          <span className="line-clamp-1 text-xs font-bold leading-snug text-[#1A1917] group-hover:text-[#0066FF]">
                            {item.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          tabIndex={isCompact ? -1 : undefined}
                          aria-label={isEn ? "Remove record" : "删除该条记录"}
                          title={isEn ? "Remove" : "删除"}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            removeXRayArchive(item.id);
                          }}
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[11px] text-[#8A867E] opacity-0 transition-opacity hover:bg-rose-500/15 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                        >
                          ×
                        </button>
                      </div>

                      {hasVerdict ? (
                        <>
                          {/* 第 2 行：按用户条件呈现的中立结论 */}
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneClasses.dot}`}
                            />
                            <span className={`truncate ${toneClasses.text}`}>
                              {verdictText}
                            </span>
                          </div>

                          {/* 第 3 行：微缩处境快照 */}
                          {item.conditionSummary && (
                            <p className="mt-0.5 truncate text-[10.5px] text-[#6E6A63]">
                              {item.conditionSummary}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="mt-1 truncate text-[11px] text-[#8A867E]">
                          {isEn ? "Set your conditions" : "待设置你的条件"}
                        </p>
                      )}
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderFooterItems(
    isCompact: boolean,
    onNavigate?: () => void,
    isMobile = false,
  ) {
    return (
      <div className="mt-3 shrink-0 space-y-2 border-t border-[#E8E6DF] pt-3">
        <button
          type="button"
          onClick={() => { onNavigate?.(); if (account?.user) router.push("/favorites"); else openLogin(); }}
          title={loginLabel}
          className="flex h-9 w-full items-center justify-start overflow-hidden rounded-xl border border-[#E4E2D8] bg-white text-xs font-semibold text-[#1A1917] transition-colors duration-200 hover:border-[#0066FF] hover:text-[#0066FF]"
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
          <span
            data-collapsed={isCompact ? "true" : "false"}
            aria-hidden={isCompact}
            className="xray-sidebar-label pr-2.5"
          >
            {loginLabel}
          </span>
        </button>

        {/* 左下角：语言切换（中 / EN）+ 主题切换（双层锁定 h-8，收起/展开 0 垂直弹跳） */}
        <div className="space-y-2">
          <div className="relative h-8 w-full">
            {!isMobile && (
              <div
                data-collapsed={isCompact ? "true" : "false"}
                aria-hidden={!isCompact}
                className="xray-sidebar-rail-btn absolute left-0 top-0 z-10 flex h-8 w-10 items-center justify-center"
              >
                <LanguageToggle compact />
              </div>
            )}
            <div
              data-collapsed={isCompact ? "true" : "false"}
              aria-hidden={isCompact}
              className={`xray-sidebar-panel flex h-8 items-center ${
                isMobile ? "w-full" : "w-[200px]"
              }`}
            >
              <LanguageToggle compact={false} className="h-8" />
            </div>
          </div>

          <div className="relative h-8 w-full">
            {!isMobile && (
              <div
                data-collapsed={isCompact ? "true" : "false"}
                aria-hidden={!isCompact}
                className="xray-sidebar-rail-btn absolute left-0 top-0 z-10 flex h-8 w-10 items-center justify-center"
              >
                <ThemeToggle variant="compact" />
              </div>
            )}
            <div
              data-collapsed={isCompact ? "true" : "false"}
              aria-hidden={isCompact}
              className={`xray-sidebar-panel flex h-8 items-center ${
                isMobile ? "w-full" : "w-[200px]"
              }`}
            >
              <ThemeToggle variant="segmented" className="h-8" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 桌面端（lg+）：左侧可折叠工具栏（220px 展开 / 60px 图标轨） */}
      <aside
        aria-label={isEn ? "Left sidebar" : "左侧工具栏"}
        data-no-rail-anim={noRailAnim ? "true" : undefined}
        className={`xray-sidebar-rail isolate sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-hidden border-r border-[#E8E6DF] bg-[#FAFAF7] px-2.5 py-4 lg:flex ${
          collapsed ? "w-[60px]" : "w-[220px]"
        }`}
      >
        <SidebarPatternLayer compact={collapsed} />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 space-y-5">
            {/* 品牌与收起/展开按钮（锁定 h-10 单行，Logo 中心恒定在 30px） */}
            <div className="relative flex h-10 w-[200px] items-center justify-between">
              <div className="flex min-w-0 items-center">
                {collapsed ? (
                  <button
                    type="button"
                    onClick={() => handleUserToggleSidebar(false)}
                    aria-label={isEn ? "Expand sidebar" : "展开左侧栏"}
                    title={isEn ? "Expand sidebar" : "展开左侧栏"}
                    className="group/expand relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#1A1917] transition-colors hover:bg-[#F2F0EA] hover:text-[#0066FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/40"
                  >
                    <span className="inline-flex items-center justify-center transition-all duration-200 group-hover/expand:scale-90 group-hover/expand:opacity-0 group-focus-visible/expand:scale-90 group-focus-visible/expand:opacity-0">
                      <XRayLogo size="sm" />
                    </span>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex scale-90 items-center justify-center text-[#0066FF] opacity-0 transition-all duration-200 group-hover/expand:scale-100 group-hover/expand:opacity-100 group-focus-visible/expand:scale-100 group-focus-visible/expand:opacity-100"
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="3" />
                        <line x1="9" y1="3" x2="9" y2="21" />
                        <polyline points="14 9 17 12 14 15" />
                      </svg>
                    </span>
                  </button>
                ) : (
                  <Link
                    href="/"
                    title={brandName}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  >
                    <XRayLogo size="sm" />
                  </Link>
                )}

                <Link
                  href="/"
                  tabIndex={collapsed ? -1 : 0}
                  aria-hidden={collapsed}
                  data-collapsed={collapsed ? "true" : "false"}
                  className="xray-sidebar-label ml-1 text-sm font-extrabold tracking-tight text-[#1A1917]"
                >
                  {brandName}
                </Link>
              </div>

              <button
                type="button"
                onClick={() => handleUserToggleSidebar(true)}
                tabIndex={collapsed ? -1 : 0}
                aria-hidden={collapsed}
                data-collapsed={collapsed ? "true" : "false"}
                aria-label={isEn ? "Collapse sidebar" : "收起左侧栏"}
                title={isEn ? "Collapse sidebar" : "收起左侧栏"}
                className="xray-sidebar-panel inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#6E6A63] transition-colors hover:border-[#E4E2D8] hover:bg-white hover:text-[#1A1917]"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                  <polyline points="16 9 13 12 16 15" />
                </svg>
              </button>
            </div>

            {renderNavItems(collapsed)}
          </div>

          {renderArchiveSection(collapsed)}
        </div>

        <div className="relative z-10 shrink-0">{renderFooterItems(collapsed)}</div>
      </aside>

      {/* 移动端（< lg）：滑出式左侧抽屉 */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? "Navigation menu" : "导航菜单"}
          className="xray-mobile-backdrop fixed inset-0 z-50 flex bg-[#141311]/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="xray-mobile-drawer relative isolate flex h-full w-[240px] flex-col justify-between overflow-hidden border-r border-[#E8E6DF] bg-[#FAFAF7] px-4 py-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarPatternLayer compact={false} />
            <div className="relative z-10 flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 space-y-5">
                <div className="flex items-center justify-between">
                  <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5"
                  >
                    <XRayLogo size="sm" />
                    <span className="text-sm font-extrabold tracking-tight text-[#1A1917]">
                      {brandName}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label={isEn ? "Close menu" : "关闭菜单"}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-[#6E6A63] hover:text-[#1A1917]"
                  >
                    ✕
                  </button>
                </div>
                {renderNavItems(false, () => setMobileOpen(false))}
              </div>

              {renderArchiveSection(false, () => setMobileOpen(false), true)}
            </div>

            <div className="relative z-10 shrink-0">
              {renderFooterItems(false, () => setMobileOpen(false), true)}
            </div>
          </aside>
        </div>
      )}

      {/* 右侧主内容区（仅移动端左上角保留清爽菜单按钮） */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8E6DF]/80 bg-[#FAFAF7]/92 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={isEn ? "Open menu" : "打开左侧菜单"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E4E2D8] bg-white text-[#1A1917] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>

          <Link href="/" className="flex items-center gap-2">
            <XRayLogo size="sm" />
            <span className="text-sm font-extrabold tracking-tight text-[#1A1917]">
              {brandName}
            </span>
          </Link>

          <span className="w-8" aria-hidden="true" />
        </div>

        <div className="flex flex-1 flex-col">{children}</div>
      </div>

      <LocalMemoryModal
        open={memoryModalOpen}
        onClose={closeMemoryModal}
        activeTopicTitle={modalTopicOverride?.title ?? activeTopicTitle}
        activeTopicId={modalTopicOverride?.id ?? activeTopicId}
      />
    </div>
  );
}
