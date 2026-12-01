"use client";

/**
 * 首页「岔路」氛围层（方案书 §4 / §9）。
 *
 * 关键约束：
 *  - 必须跨屏常驻：挂在 PreMortemLab 根上，position: fixed，**不能放进 CheckupStart**
 *    （那个组件会被卸载，"收成竖线"会断）。
 *  - 绝对不进内容栏：线只在「内容栏半宽 + 26px」之外生成。
 *  - 三段状态：spread（首页多条）/ standing（三问：一条竖线）/ hidden（走站与结论）。
 *  - 只动 transform / opacity，不触发重排。
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import "./fork-layer.css";

export type ForkMode = "spread" | "standing" | "hidden";

export interface ForkLayerProps {
  mode: ForkMode;
}

/** 内容栏半宽上限（px）：线永远在这之外。 */
const CONTENT_HALF_MAX = 560;
/** 线与内容栏之间的呼吸距离。 */
const GAP = 26;
/** 视差上限（px），方案书写死 12。 */
const PARALLAX_MAX = 6;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Line {
  d: string;
  dash: string;
  opacity: number;
}

/**
 * 生成一侧的线（确定性种子，不用 Math.random，避免每次渲染都不一样）。
 * 方向：从上部（"现在"）向下散，向外漂移，靠渐变淡出。
 */
function buildLines(params: {
  cx: number;
  half: number;
  w: number;
  h: number;
  side: -1 | 1;
  count: number;
  seed: number;
}): Line[] {
  const { cx, half, w, h, side, count, seed } = params;
  const rnd = makeRng(seed);
  const baseX = cx + side * (half + GAP);
  const lines: Line[] = [];

  for (let i = 0; i < count; i++) {
    const x0 = baseX + side * (i * 16) - side * (rnd() * 10);
    const y0 = 88 + i * 26 + rnd() * 24;
    // 外漂要小：线要沿着两侧往下走，而不是几步就飘出视口（那样只剩一小段像污渍）
    const drift = 12 + rnd() * 34;
    const c1x = x0 + side * (8 + rnd() * 16);
    const c1y = y0 + h * (0.2 + rnd() * 0.1);
    const c2x = baseX + side * (drift * 0.7 + rnd() * 22);
    const c2y = h * (0.55 + rnd() * 0.12);
    const ex = Math.max(10, Math.min(w - 10, baseX + side * (drift + rnd() * 26)));
    const ey = h * (0.74 + rnd() * 0.14);

    // 断口不等距：三条不同长度的实段 + 不同间隔
    const a = 34 + Math.round(rnd() * 30);
    const b = 14 + Math.round(rnd() * 16);
    const c = 46 + Math.round(rnd() * 34);
    const d = 12 + Math.round(rnd() * 18);

    lines.push({
      d: `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      dash: `${a} ${b} ${c} ${d}`,
      opacity: 0.55 + rnd() * 0.45,
    });
  }
  return lines;
}

export function ForkLayer({ mode }: ForkLayerProps) {
  const [size, setSize] = useState<{ w: number; h: number; half: number }>({ w: 0, h: 0, half: 0 });
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [animate, setAnimate] = useState(false);
  const [parallaxOn, setParallaxOn] = useState(false);
  const parallaxRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  /* 尺寸 + 动效能力探测 */
  useEffect(() => {
    // 只认「真正的文本列」（240–820px）。三问视图的容器是全宽的（1189），
    // 若把它当成内容栏，竖线会被推到最左边、还压在导航下面。
    const COLUMN = [".ck-start-inner", ".jr-stage", ".jr-summary-v2", ".jr-summary"];
    let lockedHalf = 0;

    const measure = () => {
      const layer = layerRef.current;
      // 用容器自身尺寸做 viewBox：容器比 window 窄，用 window 会让 SVG 偏移/裁切
      const w = layer ? layer.clientWidth : window.innerWidth;
      const h = layer ? layer.clientHeight : window.innerHeight;

      let half = 0;
      for (const sel of COLUMN) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 240 && r.width <= 820 && r.height > 80) { half = r.width / 2; break; }
      }
      // 量到过真实列就锁定；找不到时沿用锁定值，避免切到全宽视图后被拉走。
      if (half > 0) lockedHalf = half;
      const effective = lockedHalf || Math.min(560, w * 0.42);
      setSize({ w, h, half: Math.min(CONTENT_HALF_MAX, Math.max(240, effective)) });
    };

    const onResize = () => { lockedHalf = 0; measure(); };
    measure();
    window.addEventListener("resize", onResize);
    const timers = [300, 900, 1800].map((d) => window.setTimeout(measure, d));

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    let seen = false;
    try {
      // 只读不写：这个键归 CheckupStart 的 intro 所有（它在播完后写 "1"）。
      // 我们写一次就会把首页 intro 顶掉。首访两边一起播，之后两边一起静。
      seen = window.sessionStorage.getItem("ck_start_intro_seen_v1") === "1";
    } catch {
      seen = false;
    }
    // 「铺开」只在第一次进入且不要求减少动效时播；之后直接给终态。
    setAnimate(!reduced && !seen);
    setParallaxOn(!reduced && finePointer && window.innerWidth >= 1200);

    return () => { window.removeEventListener("resize", onResize); timers.forEach((id) => window.clearTimeout(id)); };
  }, []);

  /* 视差：只跟鼠标，位移 ≤ PARALLAX_MAX */
  useEffect(() => {
    if (!parallaxOn) return;
    const onMove = (event: PointerEvent) => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const node = parallaxRef.current;
        if (!node) return;
        const dx = (event.clientX / window.innerWidth - 0.5) * 2;
        const dy = (event.clientY / window.innerHeight - 0.5) * 2;
        const x = Math.max(-PARALLAX_MAX, Math.min(PARALLAX_MAX, dx * PARALLAX_MAX));
        const y = Math.max(-PARALLAX_MAX, Math.min(PARALLAX_MAX, dy * PARALLAX_MAX));
        node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [parallaxOn]);

  const layout = useMemo(() => {
    const { w, h, half } = size;
    if (w === 0 || half === 0) return null;
    const cx = w / 2;
    // 按「内容栏之外还剩多少留白」决定条数，而不是按窗口宽度——
    // 侧栏折叠/窄屏下窗口可能很宽但留白仍然不够。
    const margin = w / 2 - half - GAP;
    const tiny = margin < 18;
    const left = buildLines({ cx, half, w, h, side: -1, count: tiny ? 0 : margin < 90 ? 1 : margin < 200 ? 2 : 3, seed: 20261201 });
    const right = tiny ? [] : buildLines({ cx, half, w, h, side: 1, count: margin < 90 ? 0 : margin < 200 ? 1 : 2, seed: 20261202 });
    // 窄屏：留白不够，只留一条贴左边缘的极淡线（固定起点，不能沿用按内容栏算的公式，
    // 那会把起点推到视口外变成 -9）。
    const edgeLine: Line[] = tiny
      ? [{
          d: `M 14 96 C 22 ${Math.round(h * 0.3)}, 30 ${Math.round(h * 0.5)}, 24 ${Math.round(h * 0.8)}`,
          dash: "38 20 52 16",
          opacity: 0.7,
        }]
      : [];
    const standX = tiny ? 12 : Math.max(10, cx - half - GAP - 12);
    return { w, h, left, right, edgeLine, standX };
  }, [size]);

  if (!layout) {
    // 首帧不渲染任何东西，避免 SSR/CSR 尺寸不一致导致跳动。
    return <div className="fork-layer" aria-hidden="true" ref={layerRef} />;
  }

  const { w, h, left, right, edgeLine, standX } = layout;
  const spreadOn = mode === "spread";
  const standingOn = mode === "standing";

  return (
    <div className="fork-layer" aria-hidden="true" data-mode={mode} ref={layerRef}>
      <svg
        className="fork-layer-svg"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          {/* userSpaceOnUse：竖直线段的包围盒宽度为 0，objectBoundingBox 渐变在
              这种退化 bbox 上不会绘制（竖线会整个消失）。 */}
          <linearGradient id="forkGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}>
            <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
            <stop offset="45%" stopColor="currentColor" stopOpacity="0.55" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
          <mask id="forkDraw" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <rect
              className={animate ? "fork-draw-rect is-animating" : "fork-draw-rect"}
              x="0"
              y="0"
              width={w}
              height={h}
              fill="#fff"
            />
          </mask>
        </defs>

        {/* 视差只作用于这一组 */}
        <g ref={parallaxRef} className="fork-parallax">
          {/* spread：多条散线 */}
          <g
            className="fork-spread"
            data-on={spreadOn ? "true" : "false"}
            mask={animate ? "url(#forkDraw)" : undefined}
          >
            {[...left, ...right, ...edgeLine].map((line, i) => (
              <path
                key={`f-${i}`}
                className="fork-line"
                d={line.d}
                stroke="url(#forkGrad)"
                strokeWidth="1.25"
                strokeDasharray={line.dash}
                style={{ opacity: line.opacity }}
              />
            ))}
          </g>

          {/* standing：收成一条竖线（三问期间） */}
          <g className="fork-standing" data-on={standingOn ? "true" : "false"}>
            <path
              className="fork-line fork-line-stand"
              d={`M ${standX} 104 L ${standX} ${Math.round(h * 0.78)}`}
              stroke="url(#forkGrad)"
              strokeWidth="1.25"
              strokeDasharray="34 18 52 14"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
