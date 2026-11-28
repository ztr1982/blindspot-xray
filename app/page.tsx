"use client";

import { CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import { HomeCursorGlow } from "@/components/xray/HomeCursorGlow";
import { HomeHeroSearch } from "@/components/xray/HomeHeroSearch";
import { HomeIntroMode, HomeXRayDemo } from "@/components/xray/HomeXRayDemo";
import { KanshanXRaySpot } from "@/components/xray/KanshanXRaySpot";

let hasPlayedHomeIntroInMemory = false;
const HOME_INTRO_KEY = "xray_home_intro_played_v1";
const HOME_LAUNCH_TS_KEY = "xray_home_launch_ts";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function HomePage() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const stageRef = useRef<HTMLElement | null>(null);
  const kanshanRef = useRef<HTMLDivElement | null>(null);
  const introResolvedRef = useRef<HomeIntroMode | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [launching, setLaunching] = useState<{
    title: string;
    href: string;
  } | null>(null);
  const [intro, setIntro] = useState<HomeIntroMode>(() =>
    hasPlayedHomeIntroInMemory ? "quick" : "full",
  );

  const handleLaunchStart = useCallback((title: string, href: string) => {
    setLaunching({ title, href });
    try {
      window.sessionStorage.setItem(HOME_LAUNCH_TS_KEY, String(Date.now()));
    } catch {
      // Ignore storage write errors in restricted environments
    }
  }, []);

  useEffect(() => {
    if (!launching) return;
    const timeoutId = window.setTimeout(() => {
      setLaunching(null);
    }, 8000);
    return () => window.clearTimeout(timeoutId);
  }, [launching]);

  useIsomorphicLayoutEffect(() => {
    const mql = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mql?.matches) {
      introResolvedRef.current = "none";
      setIntro("none");
    } else if (introResolvedRef.current === null) {
      let playedBefore = hasPlayedHomeIntroInMemory;
      if (!playedBefore) {
        try {
          playedBefore = window.sessionStorage.getItem(HOME_INTRO_KEY) === "1";
        } catch {
          // Ignore storage errors in restricted environments
        }
      }

      if (playedBefore) {
        hasPlayedHomeIntroInMemory = true;
        introResolvedRef.current = "quick";
        setIntro("quick");
      } else {
        hasPlayedHomeIntroInMemory = true;
        introResolvedRef.current = "full";
        try {
          window.sessionStorage.setItem(HOME_INTRO_KEY, "1");
        } catch {
          // Ignore storage write errors
        }
      }
    }

    if (!mql) return;
    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIntro("none");
      }
    };
    mql.addEventListener("change", handleMotionChange);
    return () => {
      mql.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <AppSidebarShell
      defaultCollapsed={false}
      autoCollapseBelow={1440}
      activeNav="home"
    >
      <main
        ref={stageRef}
        data-intro={intro}
        className="xh-stage relative isolate flex flex-1 flex-col justify-center overflow-hidden px-5 pb-5 pt-8 sm:px-8 sm:pb-6 sm:pt-12 lg:px-10"
      >
        <HomeCursorGlow
          stageRef={stageRef}
          kanshanRef={kanshanRef}
          lookAtSearch={searchFocused}
        />

        <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-10 pb-5 sm:pb-8 lg:grid-cols-12 lg:gap-12">
          <section className="text-left lg:col-span-7">
            <h1 className="xh-hero-title text-[30px] font-extrabold leading-[1.2] tracking-tight sm:text-[42px] xl:text-[48px]">
              <span className="xh-line">
                <span
                  className="xh-line-inner"
                  style={{ "--line-d": "0ms" } as CSSProperties}
                >
                  {isEn ? "Which top Zhihu advice" : "知乎高赞，"}
                </span>
              </span>
              <span className="xh-line">
                <span
                  className="xh-line-inner"
                  style={{ "--line-d": "260ms" } as CSSProperties}
                >
                  {isEn ? (
                    <>
                      <span className="xh-highlight-word">
                        actually fits you
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 180 18"
                          preserveAspectRatio="none"
                          className="xh-brush-arc"
                        >
                          <path
                            pathLength={1}
                            d="M4 13.5 C 46 5.5, 132 4.5, 176 12"
                          />
                        </svg>
                      </span>
                      ?
                    </>
                  ) : (
                    <>
                      哪条
                      <span className="xh-highlight-word">
                        真适合你
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 180 18"
                          preserveAspectRatio="none"
                          className="xh-brush-arc"
                        >
                          <path
                            pathLength={1}
                            d="M4 13.5 C 46 5.5, 132 4.5, 176 12"
                          />
                        </svg>
                      </span>
                      ？
                    </>
                  )}
                </span>
              </span>
            </h1>

            <p
              className="xh-reveal mt-4 max-w-lg text-sm leading-relaxed sm:text-base"
              style={{ "--d": "1140ms" } as CSSProperties}
            >
              {isEn
                ? "Dial in your real situation to see in 0s what fits you—and what not to copy."
                : "调出你的真实情况，0 秒看出哪些能参考、哪些别照抄。"}
            </p>

            <HomeHeroSearch
              onFocusChange={setSearchFocused}
              onLaunchStart={handleLaunchStart}
            />
          </section>

          <aside className="lg:col-span-5">
            <HomeXRayDemo
              intro={intro}
              searchFocused={searchFocused}
              kanshanRef={kanshanRef}
              onLaunchStart={handleLaunchStart}
            />
          </aside>
        </div>

        <footer
          className="relative z-10 mt-6 px-2 text-center text-[11px]"
          style={{ color: "var(--xh-subtle)" } as CSSProperties}
        >
          {isEn
            ? "Organizes conditions strictly from public Zhihu answer summaries."
            : "以上内容仅基于知乎公开回答摘要整理条件差异"}
        </footer>

        {launching && (
          <div
            role="status"
            aria-live="polite"
            className="xh-launch-overlay fixed inset-0 z-[60] flex items-center justify-center px-5"
          >
            <div className="xh-launch-card relative w-full max-w-md overflow-hidden rounded-3xl p-6 sm:p-7">
              <div
                aria-hidden="true"
                className="xh-launch-beam pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              />
              <div className="flex items-center gap-3.5">
                <KanshanXRaySpot mode="scanning" className="shrink-0" />
                <div className="min-w-0 flex-1 text-left">
                  <p className="xr-accent-ink text-xs font-bold tracking-wide">
                    {isEn ? "Opening X-Ray Sandbox" : "正在展开透视沙盘"}
                  </p>
                  <h2 className="xr-ink mt-1 line-clamp-2 text-base font-extrabold leading-snug sm:text-lg">
                    {launching.title}
                  </h2>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="mt-4 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--xr-accent-soft)" }}
              >
                <div className="xh-launch-progress h-full rounded-full" />
              </div>
              <p className="xr-ink-2 mt-3 text-left text-xs leading-5">
                {isEn
                  ? "Loading public Zhihu answer summaries and applicable conditions…"
                  : "正在加载知乎公开回答摘要与适用条件…"}
              </p>
            </div>
          </div>
        )}
      </main>
    </AppSidebarShell>
  );
}
