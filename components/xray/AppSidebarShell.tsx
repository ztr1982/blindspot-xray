"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { XRayLogo } from "./XRayLogo";

interface AppSidebarShellProps {
  defaultCollapsed?: boolean;
  activeNav?: "home" | "favorites";
  children: React.ReactNode;
}

export function AppSidebarShell({
  defaultCollapsed = false,
  activeNav = "home",
  children,
}: AppSidebarShellProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

  function renderNavItems(isCompact: boolean, onNavigate?: () => void) {
    const navClass = (active: boolean) =>
      `group flex items-center rounded-xl py-2 text-xs font-semibold transition-all duration-200 ${
        isCompact ? "justify-center gap-0 px-0" : "gap-2.5 px-2.5"
      } ${
        active
          ? "bg-[#0066FF]/10 text-[#0066FF]"
          : "text-[#57534E] hover:bg-[#F2F0EA] hover:text-[#1A1917]"
      }`;

    return (
      <nav aria-label="主导航" className="space-y-1">
        <Link
          href="/"
          onClick={onNavigate}
          title="开始排查"
          className={navClass(activeNav === "home")}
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
            className="shrink-0"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            className="xray-sidebar-label"
          >
            开始排查
          </span>
        </Link>

        <Link
          href="/favorites"
          onClick={onNavigate}
          title="我的知乎收藏夹"
          className={navClass(activeNav === "favorites")}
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
            className="shrink-0"
            aria-hidden="true"
          >
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            className="xray-sidebar-label"
          >
            我的知乎收藏夹
          </span>
        </Link>
      </nav>
    );
  }

  function renderFooterItems(isCompact: boolean, onNavigate?: () => void) {
    return (
      <div className="space-y-2 border-t border-[#E8E6DF] pt-3">
        <Link
          href="/favorites"
          onClick={onNavigate}
          title="登录知乎账号"
          className={`flex items-center rounded-xl border border-[#E4E2D8] bg-white py-2 text-xs font-semibold text-[#1A1917] transition-all duration-200 hover:border-[#0066FF] hover:text-[#0066FF] ${
            isCompact ? "justify-center gap-0 px-0" : "gap-2.5 px-2.5"
          }`}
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
            className="shrink-0 text-[#0066FF]"
            aria-hidden="true"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span
            data-collapsed={isCompact ? "true" : "false"}
            className="xray-sidebar-label"
          >
            登录知乎账号
          </span>
        </Link>

        <div
          className={
            isCompact
              ? "flex justify-center [&_button]:px-2 [&_button]:py-1.5 [&_span]:hidden"
              : "flex items-center justify-between px-0.5 [&_button]:w-full [&_button]:justify-center"
          }
        >
          <ThemeToggle />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAF7] text-[#1A1917] transition-colors duration-300">
      {/* 桌面端（lg+）：左侧可折叠工具栏（220px 展开 / 60px 图标轨） */}
      <aside
        aria-label="左侧工具栏"
        className={`xray-sidebar-rail sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-hidden border-r border-[#E8E6DF] bg-[#FAFAF7] lg:flex ${
          collapsed ? "w-[60px] px-2 py-3.5" : "w-[220px] px-3.5 py-4"
        }`}
      >
        <div className="space-y-5">
          {/* 品牌与收起/展开按钮 */}
          <div
            className={`flex items-center ${
              collapsed ? "flex-col gap-2.5" : "justify-between gap-2"
            }`}
          >
            <Link
              href="/"
              title="破盲 X-Ray"
              className={`flex min-w-0 items-center ${
                collapsed ? "justify-center gap-0" : "gap-2.5"
              }`}
            >
              <XRayLogo size="sm" />
              <span
                data-collapsed={collapsed ? "true" : "false"}
                className="xray-sidebar-label text-sm font-extrabold tracking-tight text-[#1A1917]"
              >
                破盲 X-Ray
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "展开左侧栏" : "收起左侧栏"}
              title={collapsed ? "展开左侧栏" : "收起左侧栏"}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#6E6A63] transition-colors hover:border-[#E4E2D8] hover:bg-white hover:text-[#1A1917]"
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
                {collapsed ? (
                  <polyline points="14 9 17 12 14 15" />
                ) : (
                  <polyline points="16 9 13 12 16 15" />
                )}
              </svg>
            </button>
          </div>

          {renderNavItems(collapsed)}
        </div>

        {renderFooterItems(collapsed)}
      </aside>

      {/* 移动端（< lg）：滑出式左侧抽屉 */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="导航菜单"
          className="xray-mobile-backdrop fixed inset-0 z-50 flex bg-[#141311]/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="xray-mobile-drawer flex h-full w-[240px] flex-col justify-between border-r border-[#E8E6DF] bg-[#FAFAF7] px-4 py-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <XRayLogo size="sm" />
                  <span className="text-sm font-extrabold tracking-tight text-[#1A1917]">
                    破盲 X-Ray
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="关闭菜单"
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-[#6E6A63] hover:text-[#1A1917]"
                >
                  ✕
                </button>
              </div>
              {renderNavItems(false, () => setMobileOpen(false))}
            </div>

            {renderFooterItems(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* 右侧主内容区（彻底去掉杂乱顶栏；仅移动端左上角保留清爽菜单按钮） */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8E6DF]/80 bg-[#FAFAF7]/92 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="打开左侧菜单"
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
              破盲 X-Ray
            </span>
          </Link>

          <span className="w-8" aria-hidden="true" />
        </div>

        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
