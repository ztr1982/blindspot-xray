"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import styles from "./XRayLiveLoading.module.css";
import { XRayLoadingPattern } from "./XRayLoadingPattern";
import type { XRayLoadPhase, XRayPreviewNode, XRaySourcePreview, XRayStanceOption } from "./xray-types";

const PHASE_ORDER: readonly XRayLoadPhase[] = ["preparing", "searching", "analyzing", "verifying"];

const TONE_COLOR: Record<string, string> = {
  positive: "#2563eb", option_a: "#2563eb",
  caution: "#ea580c", option_b: "#ea580c",
  option_c: "#7c3aed", option_d: "#0d9488", option_e: "#db2777",
  neutral: "#64748b",
};

/** 散乱堆的初始摆位（百分比），复刻原图左半边那张"答案乱成一团"的构图 */
const PILE_SLOTS = [
  { x: 6, y: 10, r: -9, w: 1.0 },
  { x: 22, y: 2, r: 6, w: 0.92 },
  { x: 2, y: 38, r: 5, w: 1.04 },
  { x: 26, y: 30, r: -4, w: 0.86 },
  { x: 10, y: 66, r: -7, w: 0.96 },
  { x: 28, y: 58, r: 8, w: 0.9 },
  { x: 0, y: 20, r: 12, w: 0.8 },
];

export function XRayLiveLoading({
  query,
  originalQuery,
  phase,
  elapsed,
  sources,
  stances = [],
  previews = [],
  isEn,
  error,
  onRetry,
}: {
  query: string;
  originalQuery?: string;
  phase: XRayLoadPhase;
  elapsed: number;
  sources: XRaySourcePreview[];
  stances?: XRayStanceOption[];
  previews?: XRayPreviewNode[];
  isEn: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const router = useRouter();
  const editableQuery = originalQuery ?? query;
  const [draft, setDraft] = useState(editableQuery);
  useEffect(() => setDraft(editableQuery), [editableQuery]);
  const labels = isEn
    ? {
        preparing: "Reading your question",
        searching: "Scanning public Zhihu summaries",
        analyzing: "Splitting the summaries into standpoints",
        verifying: "Checking quotes and conditions",
      }
    : {
        preparing: "正在读你的问题",
        searching: "正在扫过知乎公开摘要",
        analyzing: "正在把摘要分成不同立场",
        verifying: "正在核对引文与适用条件",
      };

  const steps = isEn
    ? ["Understand", "Find summaries", "Split standpoints", "Verify"]
    : ["理解问题", "查找摘要", "分流立场", "核验引文"];

  const phaseIndex = Math.max(0, PHASE_ORDER.indexOf(phase));
  const stanceById = new Map(stances.map((stance) => [stance.id, stance]));
  const orderedPreviews = previews
    .slice()
    .sort(
      (left, right) =>
        stances.findIndex((stance) => stance.id === left.stanceId) -
        stances.findIndex((stance) => stance.id === right.stanceId),
    );
  const hasPreviews = orderedPreviews.length > 0;
  const filled = sources.slice(0, 5);
  const pileSlots = PILE_SLOTS.slice(0, 5);
  const settled = filled.length > 0;

  const caption = error
    ? ""
    : hasPreviews
      ? isEn
        ? `${orderedPreviews.length} standpoint cards sorted; quotes are still being verified.`
        : `已按立场分出 ${orderedPreviews.length} 张观点卡，引文仍在核验。`
      : settled
        ? isEn
          ? `${filled.length} raw summaries are in — reading them before sorting.`
          : `已到手 ${filled.length} 条原始摘要，正在逐条读完再分流。`
        : isEn
          ? "Raw answers are piling up; content fills in the moment summaries land."
          : "原始回答正在堆积；摘要一到就填进卡里。";

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-6 sm:px-7 lg:px-10">
      <div className={styles.content}>
      <header className="xr-panel rounded-3xl px-5 py-4 sm:px-7">
        <p className="xr-accent-ink text-xs font-semibold">{isEn ? "Your question" : "你的问题"}</p>
        <h1 className="xr-ink mt-1.5 line-clamp-2 break-words text-xl font-extrabold leading-snug sm:text-2xl">
          {query || (isEn ? "Enter a question to explore" : "请输入想了解的问题")}
        </h1>
      </header>

      {error ? (
        <section className="xr-slab-warn rounded-2xl p-5">
          <p role="alert" className="text-sm leading-7">
            {error}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={onRetry} className="xr-btn-primary rounded-xl px-4 py-2 text-sm font-semibold">
              {isEn ? "Try again" : "重新分析这个问题"}
            </button>
            <Link href={`/?q=${encodeURIComponent(editableQuery)}`} className="xr-btn-ghost rounded-xl px-4 py-2 text-sm font-semibold">
              {isEn ? "Edit question" : "修改问题"}
            </Link>
          </div>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={event => {
            event.preventDefault();
            const value = draft.trim();
            if (value.length < 2) return;
            if (value === editableQuery.trim()) onRetry?.();
            else router.push("/xray/search?q=" + encodeURIComponent(value));
          }}>
            <input aria-label={isEn ? "Refine your question" : "补充关键词或修改问题"} value={draft}
              onChange={event => setDraft(event.target.value)} minLength={2} maxLength={200} required
              className="xr-panel min-w-0 flex-1 rounded-xl px-3 py-2 text-base" />
            <button type="submit" className="xr-btn-primary rounded-xl px-4 py-2 text-sm font-semibold">{isEn ? "Search again" : "补充后再检索"}</button>
          </form>
          {sources.length > 0 && <div className="mt-5 space-y-3">
            <h2 className="xr-ink font-bold">{isEn ? `${sources.length} available Zhihu summaries` : `保留已找到的 ${sources.length} 条知乎摘要`}</h2>
            <p className="xr-ink-2 text-xs">{isEn ? "Read-only material. Conditions are not verified, so no filtering conclusion is generated." : "以下仅供阅读；适用条件尚未完成核验，暂不生成筛选结论。"}</p>
            {sources.map(source => <article key={source.id} className="xr-panel rounded-xl p-3">
              <a className="xr-accent-ink text-sm font-semibold" href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>
              <p className="xr-ink-3 mt-1 text-xs">{source.authorName || (isEn ? "Zhihu summary" : "知乎回答摘要")}</p>
              <p className="xr-ink-2 mt-2 whitespace-pre-wrap text-sm leading-relaxed">{source.summary}</p>
            </article>)}
          </div>}
        </section>
      ) : (
        <section className={styles.stage} aria-busy="true">
          <div className={styles.lightSide} aria-hidden="true" />
          <div className={styles.darkSide} aria-hidden="true" />
          <div className={styles.grid} aria-hidden="true" />
          <div className={styles.seam} aria-hidden="true" />
          {/* 与侧栏同源的底纹：左边暖白等高线、右边暗夜同心环 */}
          <div aria-hidden="true" style={{ position: "absolute", inset: "0 52% 0 0", opacity: 0.9 }}>
            <XRayLoadingPattern side="light" />
          </div>
          <div aria-hidden="true" style={{ position: "absolute", inset: "0 0 0 52%", opacity: 0.85 }}>
            <XRayLoadingPattern side="dark" />
          </div>
          <div className={styles.scan} aria-hidden="true" />

          <div className={styles.artwork}>
          <svg className={styles.beam} viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="xr-beam-spectrum" x1="0" y1="0.5" x2="1" y2="0.5">
                <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.9" />
                <stop offset="26%" stopColor="#60a5fa" stopOpacity="0.85" />
                <stop offset="52%" stopColor="#34d399" stopOpacity="0.8" />
                <stop offset="76%" stopColor="#fbbf24" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#f87171" stopOpacity="0.7" />
              </linearGradient>
              <linearGradient id="xr-beam-core" x1="0" y1="0.5" x2="1" y2="0.5">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <polygon points="0,100 400,6 400,194" fill="url(#xr-beam-spectrum)" opacity="0.5" />
            <polygon points="0,100 400,54 400,146" fill="url(#xr-beam-spectrum)" opacity="0.42" />
            <polygon points="0,100 400,88 400,112" fill="url(#xr-beam-core)" opacity="0.75" />
          </svg>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={styles.kanshan}
            src="/kanshan/kanshan-3d.png"
            alt=""
            width={908}
            height={1226}
            aria-hidden="true"
          />

          <div className={styles.prismWrap} aria-hidden="true">
            <svg viewBox="0 0 100 100" className={styles.prismCore}>
              <defs>
                <linearGradient id="xr-prism-a" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#93c5fd" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.7" />
                </linearGradient>
                <linearGradient id="xr-prism-b" x1="1" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.45" />
                </linearGradient>
              </defs>
              <polygon points="50,6 86,50 50,94 14,50" fill="url(#xr-prism-a)" stroke="#e0f2fe" strokeOpacity="0.55" />
              <polygon points="50,6 86,50 50,50" fill="url(#xr-prism-b)" opacity="0.85" />
              <polygon points="50,50 50,94 14,50" fill="#0ea5e9" opacity="0.22" />
            </svg>
          </div>

          {/* 左侧：先是一堆散乱的原始卡（只呼吸浮动、不填字），摘要到手后填字并规整成竖列 */}
          <div
            className={styles.pile}
            data-settled={settled ? "1" : "0"}
            data-dim={hasPreviews ? "1" : "0"}
            aria-hidden="true"
          >
            {pileSlots.map((slot, index) => {
              const source = filled[index];
              const isEmpty = settled && !source;
              return (
                <div
                  key={source ? source.id : "pile" + index}
                  className={styles.pileCard}
                  data-filled={source ? "1" : "0"}
                  data-empty={isEmpty ? "1" : "0"}
                  style={
                    {
                      "--x": settled ? "0px" : slot.x / 0.8 + "%",
                      "--y": settled ? index * 74 + "px" : `calc(var(--xr-art-height) * ${0.86 * slot.y / 100})`,
                      "--r": settled ? 0 : slot.r,
                      "--w": slot.w,
                      "--i": index,
                    } as CSSProperties
                  }
                >
                  <div className={styles.pileHead}>
                    <span className={styles.pileDot} />
                    <span className={styles.pileTag}>{source ? source.authorName || (isEn ? "Source" : "来源") : ""}</span>
                  </div>
                  <p className={styles.pileTitle}>
                    {source ? source.title : isEn ? "Waiting for a summary" : ""}
                  </p>
                  <div className={styles.pileBar} data-long={index % 3 === 0 ? "1" : "0"} />
                  <div className={styles.pileBar} data-short="1" />
                </div>
              );
            })}
          </div>

          {/* 右侧：整理后的结果卡，层叠着被棱镜的光打亮 */}
          <div className={styles.stack} data-visible={hasPreviews ? "1" : "0"} aria-hidden="true">
            {orderedPreviews.slice(0, 4).map((node, index) => {
              const stance = node.stanceId ? stanceById.get(node.stanceId) : undefined;
              const color = stance ? TONE_COLOR[stance.tone] || "#64748b" : "#64748b";
              return (
                <div
                  key={node.id}
                  className={styles.stackCard}
                  style={{ "--i": index, "--accent": color, zIndex: 20 - index } as CSSProperties}
                >
                  <div className={styles.stackHead}>
                    <span className={styles.stanceDot} style={{ backgroundColor: color }} />
                    <span style={{ color }}>{stance ? stance.label : isEn ? "Checking" : "核对中"}</span>
                  </div>
                  <p className={styles.stackTitle}>{node.displayClaim}</p>
                  <span className={styles.stackSheen} />
                </div>
              );
            })}
            {hasPreviews ? null : (
              <div className={styles.stackGhost}>
                {[0, 1, 2].map((index) => (
                  <div key={index} className={styles.slot} style={{ "--i": index } as CSSProperties} />
                ))}
              </div>
            )}
          </div>

          <p className={styles.caption}>{caption}</p>
          </div>
        </section>
      )}

      <section className="xr-panel rounded-2xl px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
          {steps.map((step, index) => {
            const done = index < phaseIndex;
            const current = index === phaseIndex;
            return (
              <div key={step} className="inline-flex items-center gap-1.5">
                {done ? (
                  <span className="xr-fit-ink font-bold">✓</span>
                ) : current ? (
                  <span aria-hidden="true" className="xr-load-step-dot h-2 w-2 rounded-full" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full opacity-40"
                    style={{ backgroundColor: "var(--xr-ink-3)" }}
                  />
                )}
                <span className={done ? "xr-fit-ink font-semibold" : current ? "xr-accent-ink font-bold" : "xr-ink-3"}>
                  {step}
                </span>
              </div>
            );
          })}
          <span className="ml-auto flex items-center gap-3">
            <span className="xr-ink-2 text-xs">{error ? "" : labels[phase] + "…"}</span>
            <span className="xr-pill-accent rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums">
              {elapsed}s
            </span>
          </span>
        </div>
        <p aria-live="polite" className="sr-only">
          {error || (isEn ? labels[phase] : labels[phase] + "，已用时 " + elapsed + " 秒")}
        </p>
      </section>
      </div>
    </main>
  );
}
