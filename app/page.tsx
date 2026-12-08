"use client";

import { CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "@/components/xray/mashanzheng-extra.css";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import { HomeCursorGlow } from "@/components/xray/HomeCursorGlow";
import { HomeHeroSearch } from "@/components/xray/HomeHeroSearch";
import { HomeIntroMode, HomeXRayDemo } from "@/components/xray/HomeXRayDemo";
import { HomeFloatingGuide } from "@/components/xray/HomeFloatingGuide";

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
  const [demoHovered, setDemoHovered] = useState(false);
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

        <div className="xh-zoom relative z-10 mx-auto my-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-10 pb-5 sm:pb-8 lg:grid-cols-12 lg:gap-12">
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
                        真适合你？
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
                ? "Enter a decision question. We will organize the advice, then filter it instantly for your situation."
                : "输入一个决策型问题，我们会先整理建议，再按你的情况即时筛选"}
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
              onPreviewActiveChange={setDemoHovered}
            />
          </aside>
        </div>

        <footer
          className="xh-zoom relative z-10 mt-6 px-2 text-center text-[11px]"
          style={{ color: "var(--xh-subtle)" } as CSSProperties}
        >
          {isEn
            ? "Organizes conditions strictly from public Zhihu answer summaries."
            : "以上内容仅基于知乎公开回答摘要整理条件差异"}
        </footer>

        {null}
        <HomeFloatingGuide
          intro={intro}
          searchFocused={searchFocused}
          demoHovered={demoHovered}
          hasLaunching={Boolean(launching)}
        />
      </main>
    </AppSidebarShell>
  );
}
