"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "@/components/xray/AppSidebarShell";
import {
  getLocalizedPresetData,
  getXRaySandboxById,
} from "@/components/xray/xray-flagship-mock";
import { XRayLoadingSandbox } from "@/components/xray/XRayLoadingSandbox";
import { XRaySandbox } from "@/components/xray/XRaySandbox";
import type {
  XRayLoadPhase,
  XRaySandboxData,
  XRaySourcePreview,
} from "@/components/xray/xray-types";

const PRESET_INTRO_STORAGE_KEY = "xray_preset_intro_seen_v1";
const HOME_LAUNCH_TS_KEY = "xray_home_launch_ts";

function consumeRecentHomeLaunch(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(HOME_LAUNCH_TS_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(HOME_LAUNCH_TS_KEY);
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < 10000;
  } catch {
    return false;
  }
}

function hasSeenPresetIntro(id: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(PRESET_INTRO_STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.indexOf(id) !== -1;
  } catch {
    return false;
  }
}

function markPresetIntroSeen(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(PRESET_INTRO_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    if (list.indexOf(id) === -1) {
      list.push(id);
      window.sessionStorage.setItem(PRESET_INTRO_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // 忽略隐私模式或受限环境下的 sessionStorage 写入失败
  }
}

function PresetSandboxWithIntro({ data }: { data: XRaySandboxData }) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const localizedData = useMemo(
    () => getLocalizedPresetData(data.id, locale) ?? data,
    [data, locale],
  );
  const realSources = useMemo<XRaySourcePreview[]>(
    () =>
      data.nodes.map((n) => ({
        id: n.id,
        title: n.sourceTitle || n.shortClaim,
        summary: n.summary,
        url: n.url,
        authorName: n.authorName,
        voteupCount: n.voteupCount,
      })),
    [data.nodes],
  );

  const [stage, setStage] = useState<"checking" | "intro" | "ready">("checking");
  const [phase, setPhase] = useState<XRayLoadPhase>("preparing");
  const [elapsed, setElapsed] = useState(0);
  const [sources, setSources] = useState<XRaySourcePreview[]>([]);

  // 首次进入播放 2.6s 完整过场；若本会话从首页再次点进，播放轻快 1.35s 过场；切中英文/直接刷新秒进
  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const seenBefore = hasSeenPresetIntro(data.id);
    const fromHome = consumeRecentHomeLaunch();

    if (reducedMotion || (seenBefore && !fromHome)) {
      setStage("ready");
      return;
    }

    const isQuickReplay = seenBefore && fromHome;
    setStage("intro");
    setPhase("preparing");
    setElapsed(0);
    setSources([]);

    const timers: number[] = [];
    const intervalId = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);

    if (isQuickReplay) {
      timers.push(window.setTimeout(() => setPhase("searching"), 240));
      timers.push(window.setTimeout(() => setSources(realSources), 360));
      timers.push(window.setTimeout(() => setPhase("analyzing"), 640));
      timers.push(window.setTimeout(() => setPhase("verifying"), 980));
      timers.push(
        window.setTimeout(() => {
          setStage("ready");
        }, 1350),
      );
    } else {
      timers.push(window.setTimeout(() => setPhase("searching"), 550));
      timers.push(window.setTimeout(() => setSources(realSources), 850));
      timers.push(window.setTimeout(() => setPhase("analyzing"), 1350));
      timers.push(window.setTimeout(() => setPhase("verifying"), 1950));
      timers.push(
        window.setTimeout(() => {
          markPresetIntroSeen(data.id);
          setStage("ready");
        }, 2600),
      );
    }

    return () => {
      window.clearInterval(intervalId);
      for (let i = 0; i < timers.length; i++) {
        window.clearTimeout(timers[i]);
      }
    };
  }, [data.id, realSources]);

  if (stage === "ready") {
    return <XRaySandbox data={data} />;
  }

  return (
    <AppSidebarShell
      defaultCollapsed={true}
      activeNav="home"
      activeArchiveId={data.id}
    >
      <XRayLoadingSandbox
        query={localizedData.title}
        phase={phase}
        elapsed={elapsed}
        sources={sources}
        isEn={isEn}
      />
    </AppSidebarShell>
  );
}

interface XRayPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function XRaySandboxPage({ params }: XRayPageProps) {
  const { id } = use(params);
  const { locale } = useLocale();
  const isEn = locale === "en";
  const data = getXRaySandboxById(id);

  if (!data) {
    return (
      <AppSidebarShell defaultCollapsed={true} activeNav="home">
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800">
            {isEn ? "Not found" : "未找到该沙盘"}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            {isEn
              ? `No saved sandbox found for "${id}"`
              : `暂未找到编号为「${id}」的沙盘`}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6A63]">
            {isEn
              ? "Try our featured grad-school vs. work sandbox, or head back home to search any Zhihu dilemma live."
              : "可以先体验旗舰示范题「毕业后，考研还是直接工作？」，或返回首页实时搜索任意知乎纠结问题。"}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/xray/kaoyan_2026"
              className="rounded-full bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              {isEn ? "Open featured sandbox →" : "进入旗舰示范沙盘 →"}
            </Link>
            <Link
              href="/"
              className="rounded-full border border-[#E4E2D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#57534E] transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              {isEn ? "Back home" : "返回首页"}
            </Link>
          </div>
        </main>
      </AppSidebarShell>
    );
  }

  return <PresetSandboxWithIntro key={data.id} data={data} />;
}
