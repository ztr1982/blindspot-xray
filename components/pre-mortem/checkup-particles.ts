/**
 * 三问收尾粒子动画（高精度细沙与字符级聚合）：
 * 1. 左侧问题气泡化作 2400+ 颗超微暖沙尘粒，顺风呈丝带流向左上角飘散消逝；
 * 2. 右侧蓝色回答胶囊碎裂为 2600+ 颗微光蓝尘，先散开成云，再按真实 DOM Range
 *    测量出的每一行字形坐标，1:1 精准聚合成结局页的「重锤」文字。
 */

export interface ParticleBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MeasuredTextLine {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DisperseAnimationConfig {
  canvas: HTMLCanvasElement;
  measureCloserEl: HTMLElement | null;
  stageRect: ParticleBox;
  topbarBottom: number;
  questionRects: readonly ParticleBox[];
  answerRects: readonly ParticleBox[];
  closerText: string;
  fontFamily: string;
  isDark: boolean;
  onConverged: () => void;
  onFinished: () => void;
}

interface SandGrain {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  curlAmp: number;
  curlFreq: number;
  phase: number;
  delay: number;
  life: number;
  size: number;
  alphaMax: number;
  color: string;
}

interface BlueGrain {
  sx: number;
  sy: number;
  midX: number;
  midY: number;
  tx: number;
  ty: number;
  arcLift: number;
  size: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
  delay: number;
}

const SCATTER_END_MS = 580;
const COALESCE_START_MS = 450;
const COALESCE_END_MS = 1480;
const CROSSFADE_START_MS = 1560;
const TOTAL_MS = 1980;

function easeOutCubic(t: number): number {
  const c = 1 - Math.min(1, Math.max(0, t));
  return 1 - c * c * c;
}

function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function measureWrappedLinesFromDom(el: HTMLElement | null): {
  lines: MeasuredTextLine[];
  fontWeight: string;
  fontSizePx: number;
  fontFamily: string;
  letterSpacing: string;
} | null {
  if (!el || typeof document === "undefined") return null;
  const textNode = el.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return null;
  const fullText = textNode.textContent || "";
  if (!fullText.trim()) return null;

  const cs = window.getComputedStyle(el);
  const fontSizePx = Number.parseFloat(cs.fontSize) || 28;
  const fontWeight = cs.fontWeight || "800";
  const fontFamily = cs.fontFamily || "sans-serif";
  const letterSpacing = cs.letterSpacing || "normal";

  const range = document.createRange();
  const lines: MeasuredTextLine[] = [];
  let lineStart = 0;
  let lineTop: number | null = null;
  let cursor = 0;

  while (cursor < fullText.length) {
    const code = fullText.codePointAt(cursor) ?? 0;
    const step = code > 0xffff ? 2 : 1;
    const next = Math.min(fullText.length, cursor + step);
    range.setStart(textNode, cursor);
    range.setEnd(textNode, next);
    const rects = range.getClientRects();
    const r = rects[0];
    if (r && r.height > 0) {
      if (lineTop === null) {
        lineTop = r.top;
      } else if (Math.abs(r.top - lineTop) > Math.max(6, r.height * 0.45)) {
        let sIdx = lineStart;
        let eIdx = cursor;
        while (sIdx < eIdx && /\s/.test(fullText[sIdx])) sIdx += 1;
        while (eIdx > sIdx && /\s/.test(fullText[eIdx - 1])) eIdx -= 1;
        if (sIdx < eIdx) {
          range.setStart(textNode, sIdx);
          range.setEnd(textNode, eIdx);
          const box = range.getBoundingClientRect();
          const sliceText = fullText.slice(sIdx, eIdx);
          if (sliceText && box.width > 0 && box.height > 0) {
            lines.push({
              text: sliceText,
              left: box.left,
              top: box.top,
              width: box.width,
              height: box.height,
            });
          }
        }
        lineStart = cursor;
        lineTop = r.top;
      }
    }
    cursor = next;
  }

  if (lineStart < fullText.length) {
    let sIdx = lineStart;
    let eIdx = fullText.length;
    while (sIdx < eIdx && /\s/.test(fullText[sIdx])) sIdx += 1;
    while (eIdx > sIdx && /\s/.test(fullText[eIdx - 1])) eIdx -= 1;
    if (sIdx < eIdx) {
      range.setStart(textNode, sIdx);
      range.setEnd(textNode, eIdx);
      const box = range.getBoundingClientRect();
      const sliceText = fullText.slice(sIdx, eIdx);
      if (sliceText && box.width > 0 && box.height > 0) {
        lines.push({
          text: sliceText,
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        });
      }
    }
  }

  return lines.length > 0 ? { lines, fontWeight, fontSizePx, fontFamily, letterSpacing } : null;
}

function fallbackWrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text.trim());
  if (!chars.length) return [];
  const out: string[] = [];
  let line = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      out.push(line);
      line = ch === " " ? "" : ch;
    } else {
      line = test;
    }
  }
  if (line) out.push(line);
  return out;
}

function sampleCloserGlyphPoints(config: DisperseAnimationConfig): Array<{ x: number; y: number }> {
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const measured = measureWrappedLinesFromDom(config.measureCloserEl);

  const off = document.createElement("canvas");
  const ctx = off.getContext("2d");
  if (!ctx) return [];

  const rawPoints: Array<{ x: number; y: number }> = [];

  if (measured) {
    const fontSpec = `${measured.fontWeight} ${measured.fontSizePx}px ${measured.fontFamily}`;
    for (const line of measured.lines) {
      const pad = 10;
      const cw = Math.max(40, Math.ceil(line.width) + pad * 2);
      const ch = Math.max(24, Math.ceil(line.height) + pad * 2);
      off.width = cw;
      off.height = ch;
      ctx.clearRect(0, 0, cw, ch);
      ctx.font = fontSpec;
      if ("letterSpacing" in ctx && measured.letterSpacing && measured.letterSpacing !== "normal") {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = measured.letterSpacing;
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(line.text, pad, ch / 2);

      const drawnW = ctx.measureText(line.text).width;
      const xScale = drawnW > 0 && line.width > 0 ? line.width / drawnW : 1;
      const pixels = ctx.getImageData(0, 0, cw, ch).data;

      for (let y = 0; y < ch; y += 2) {
        for (let x = 0; x < cw; x += 2) {
          const alpha = pixels[(y * cw + x) * 4 + 3];
          if (alpha > 105) {
            rawPoints.push({
              x: line.left + (x - pad) * xScale,
              y: line.top + line.height / 2 + (y - ch / 2),
            });
          }
        }
      }
    }
  } else {
    const safeW = Math.max(260, config.stageRect.width || vw);
    const centerX = (config.stageRect.left || 0) + safeW / 2;
    const centerY = config.topbarBottom + Math.max(120, (vh - config.topbarBottom) * 0.43);
    const maxBoxW = Math.min(720, safeW - (vw < 768 ? 32 : 48));
    const fontPx = vw < 768 ? 21 : Math.round(Math.min(31, Math.max(22, vw * 0.032)));
    const lineHeight = Math.round(fontPx * 1.55);
    const fontSpec = `800 ${fontPx}px ${config.fontFamily || "sans-serif"}`;

    off.width = Math.max(240, Math.round(maxBoxW));
    ctx.font = fontSpec;
    const lines = fallbackWrapLines(ctx, config.closerText, off.width - 16);
    off.height = Math.max(lineHeight + 24, lines.length * lineHeight + 24);
    ctx.clearRect(0, 0, off.width, off.height);
    ctx.font = fontSpec;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    const startY = off.height / 2 - ((lines.length - 1) * lineHeight) / 2;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], off.width / 2, startY + i * lineHeight);
    }
    const pixels = ctx.getImageData(0, 0, off.width, off.height).data;
    for (let y = 0; y < off.height; y += 2) {
      for (let x = 0; x < off.width; x += 2) {
        if (pixels[(y * off.width + x) * 4 + 3] > 105) {
          rawPoints.push({
            x: centerX - off.width / 2 + x,
            y: centerY - off.height / 2 + y,
          });
        }
      }
    }
  }

  if (rawPoints.length === 0) return [{ x: vw / 2, y: vh * 0.44 }];

  const targetCount = 2600;
  if (rawPoints.length <= targetCount) return rawPoints;
  const sampled: Array<{ x: number; y: number }> = [];
  const stride = rawPoints.length / targetCount;
  for (let i = 0; i < targetCount; i++) {
    sampled.push(rawPoints[Math.floor(i * stride)]);
  }
  return sampled;
}

export function startDisperseAnimation(config: DisperseAnimationConfig): () => void {
  const { canvas, stageRect, questionRects, answerRects, isDark } = config;
  const cRect = canvas.getBoundingClientRect();
  const cw = Math.max(320, cRect.width || window.innerWidth);
  const ch = Math.max(320, cRect.height || window.innerHeight);
  const originLeft = cRect.width > 0 ? cRect.left : 0;
  const originTop = cRect.height > 0 ? cRect.top : 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    config.onConverged();
    config.onFinished();
    return () => {};
  }

  const targets = sampleCloserGlyphPoints(config);
  const targetBoundsCenter = targets.reduce(
    (acc, pt) => ({ x: acc.x + pt.x / targets.length, y: acc.y + pt.y / targets.length }),
    { x: (stageRect.left || 0) + (stageRect.width || cw) / 2, y: ch * 0.44 },
  );

  // 1. 左侧问题气泡：2400+ 超微暖沙尘粒（0.65–1.4px），成流向左上角飘散消逝
  const sandPalette = isDark
    ? ["#475569", "#64748b", "#94a3b8", "#cbd5e1", "#e2e8f0"]
    : ["#d8d3c9", "#b7b0a4", "#8a8277", "#5c564d", "#312e29"];
  const sandGrains: SandGrain[] = [];
  const perQuestion = Math.max(420, Math.min(720, Math.floor(2500 / Math.max(1, questionRects.length))));

  questionRects.forEach((rect, qi) => {
    const w = Math.max(40, rect.width);
    const h = Math.max(24, rect.height);
    for (let i = 0; i < perQuestion; i++) {
      const rx = Math.random();
      const ry = Math.random();
      const x0 = rect.left + rx * w;
      const y0 = rect.top + ry * h;
      const inTextBand = rx > 0.06 && rx < 0.9 && ry > 0.2 && ry < 0.8;
      const color = inTextBand && Math.random() < 0.58
        ? sandPalette[3 + Math.floor(Math.random() * 2)]
        : sandPalette[Math.floor(Math.random() * 3)];
      // 顺着左上角吹散方向带状剥离：靠近左上角先起风并拉出细长沙尾
      const windSpeedScale = 0.72 + Math.random() * 0.7;
      sandGrains.push({
        x0,
        y0,
        vx: -(220 + Math.random() * 320) * windSpeedScale,
        vy: -(135 + Math.random() * 235) * windSpeedScale,
        curlAmp: (Math.random() - 0.5) * 28,
        curlFreq: 4 + Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
        delay: qi * 32 + rx * 170 + ry * 45 + Math.random() * 85,
        life: 680 + Math.random() * 440,
        size: 0.65 + Math.random() * 0.78,
        alphaMax: 0.68 + Math.random() * 0.28,
        color,
      });
    }
  });

  // 2. 右侧蓝色回答胶囊：2400–2600 颗细蓝微粒（0.85–1.6px）精准汇入真实字形像素
  const bluePalette: Array<[number, number, number]> = isDark
    ? [
        [37, 99, 235],
        [59, 130, 246],
        [96, 165, 250],
        [147, 197, 253],
      ]
    : [
        [0, 102, 255],
        [24, 114, 255],
        [59, 130, 246],
        [96, 165, 250],
      ];
  const finalInk: [number, number, number] = isDark ? [241, 245, 249] : [26, 25, 23];

  const effectiveAnswers = answerRects.length > 0
    ? answerRects
    : [{ left: targetBoundsCenter.x + 60, top: targetBoundsCenter.y, width: 120, height: 42 }];

  const blueGrains: BlueGrain[] = targets.map((target, idx) => {
    const src = effectiveAnswers[idx % effectiveAnswers.length];
    const sw = Math.max(40, src.width);
    const sh = Math.max(24, src.height);
    const sx = src.left + 6 + Math.random() * Math.max(12, sw - 12);
    const sy = src.top + 5 + Math.random() * Math.max(10, sh - 10);

    const spreadAngle = Math.random() * Math.PI * 2;
    const spreadDist = 35 + Math.random() * 115;
    const midX = sx * 0.62 + targetBoundsCenter.x * 0.38 + Math.cos(spreadAngle) * spreadDist;
    const midY = sy * 0.62 + targetBoundsCenter.y * 0.38 + Math.sin(spreadAngle) * (spreadDist * 0.65);
    const rgb = bluePalette[idx % bluePalette.length];

    return {
      sx,
      sy,
      midX,
      midY,
      tx: target.x,
      ty: target.y,
      arcLift: (Math.random() - 0.5) * 48,
      size: 0.9 + Math.random() * 0.72,
      r0: rgb[0],
      g0: rgb[1],
      b0: rgb[2],
      r1: finalInk[0],
      g1: finalInk[1],
      b1: finalInk[2],
      delay: (idx % effectiveAnswers.length) * 28 + Math.random() * 55,
    };
  });

  let rafId = 0;
  let cancelled = false;
  let convergedFired = false;
  const startAt = performance.now();

  const safetyConvergeTimer = window.setTimeout(() => {
    if (!cancelled && !convergedFired) {
      convergedFired = true;
      config.onConverged();
    }
  }, CROSSFADE_START_MS + 60);

  const safetyFinishTimer = window.setTimeout(() => {
    if (!cancelled) {
      if (!convergedFired) {
        convergedFired = true;
        config.onConverged();
      }
      cancelled = true;
      config.onFinished();
    }
  }, TOTAL_MS + 140);

  const frame = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startAt;

    ctx.setTransform(dpr, 0, 0, dpr, -originLeft * dpr, -originTop * dpr);
    ctx.clearRect(originLeft, originTop, cw, ch);

    const canvasFade = elapsed >= CROSSFADE_START_MS
      ? Math.max(0, 1 - (elapsed - CROSSFADE_START_MS) / (TOTAL_MS - CROSSFADE_START_MS))
      : 1;

    // 1) 超微沙砾向左上角风散
    for (let i = 0; i < sandGrains.length; i++) {
      const g = sandGrains[i];
      const localT = elapsed - g.delay;
      if (localT <= 0) {
        ctx.globalAlpha = g.alphaMax * 0.85 * canvasFade;
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x0, g.y0, g.size, g.size);
        continue;
      }
      const p = localT / g.life;
      if (p >= 1) continue;
      // 前半段柔缓起风，后半段随风拉长加速向左上飞散
      const drift = p * p * 0.45 + easeOutCubic(p) * 0.55;
      const x = g.x0 + g.vx * drift + Math.sin(p * g.curlFreq + g.phase) * g.curlAmp * p;
      const y = g.y0 + g.vy * drift + Math.cos(p * g.curlFreq + g.phase) * (g.curlAmp * 0.6) * p;
      const alpha = (1 - Math.pow(p, 1.25)) * g.alphaMax * canvasFade;
      if (alpha <= 0.015) continue;
      const s = Math.max(0.45, g.size * (1 - p * 0.45));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g.color;
      ctx.fillRect(x, y, s, s);
    }

    // 2) 蓝色回答细微颗粒：散开 → 1:1 精确汇聚进重锤笔画像素
    for (let i = 0; i < blueGrains.length; i++) {
      const b = blueGrains[i];
      const localT = elapsed - b.delay;
      let x = b.sx;
      let y = b.sy;
      let colorBlend = 0;
      let size = b.size;
      const alpha = canvasFade * 0.94;

      if (localT > 0 && localT < COALESCE_START_MS) {
        const s = easeOutCubic(localT / SCATTER_END_MS);
        x = b.sx + (b.midX - b.sx) * s;
        y = b.sy + (b.midY - b.sy) * s;
        size = b.size * (1 + 0.18 * Math.sin(s * Math.PI));
      } else if (localT >= COALESCE_START_MS) {
        const rawU = Math.min(1, (localT - COALESCE_START_MS) / (COALESCE_END_MS - COALESCE_START_MS));
        const u = easeInOutCubic(rawU);
        const s0 = easeOutCubic(COALESCE_START_MS / SCATTER_END_MS);
        const fromX = b.sx + (b.midX - b.sx) * s0;
        const fromY = b.sy + (b.midY - b.sy) * s0;
        const bow = Math.sin(rawU * Math.PI) * b.arcLift;
        x = fromX + (b.tx - fromX) * u + bow * 0.35;
        y = fromY + (b.ty - fromY) * u - Math.abs(bow) * 0.25;
        colorBlend = Math.min(1, Math.max(0, (u - 0.72) / 0.28));
        size = b.size * (1.08 - 0.14 * u);
      }

      if (alpha <= 0.015) continue;
      const r = Math.round(b.r0 + (b.r1 - b.r0) * colorBlend);
      const g = Math.round(b.g0 + (b.g1 - b.g0) * colorBlend);
      const bl = Math.round(b.b0 + (b.b1 - b.b0) * colorBlend);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
    }

    if (elapsed >= CROSSFADE_START_MS && !convergedFired) {
      convergedFired = true;
      config.onConverged();
    }

    if (elapsed >= TOTAL_MS) {
      cancelled = true;
      window.clearTimeout(safetyConvergeTimer);
      window.clearTimeout(safetyFinishTimer);
      config.onFinished();
      return;
    }

    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(safetyConvergeTimer);
    window.clearTimeout(safetyFinishTimer);
  };
}

export interface ReceiptWindScatterConfig {
  canvas: HTMLCanvasElement;
  labelEl: HTMLElement | null;
  valueEl: HTMLElement | null;
  isDark: boolean;
  holdMs?: number;
  onDissolveStart: () => void;
  onFinished: () => void;
}

interface ReceiptGrain {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  curlAmp: number;
  curlFreq: number;
  phase: number;
  delay: number;
  life: number;
  size: number;
  alphaMax: number;
  colorIdx: number;
  isLabel: boolean;
}

function sampleElementGlyphGrains(
  el: HTMLElement | null,
  colorOffset: number,
  colorCount: number,
  isLabel: boolean,
  maxPoints: number,
  offCanvas: HTMLCanvasElement,
  offCtx: CanvasRenderingContext2D | null,
): ReceiptGrain[] {
  if (!el || typeof document === "undefined") return [];
  const textNode = el.firstChild;
  const elRect = el.getBoundingClientRect();
  if (elRect.width <= 0 || elRect.height <= 0) return [];

  const cs = window.getComputedStyle(el);
  const fontSizePx = Number.parseFloat(cs.fontSize) || 28;
  const fontWeight = cs.fontWeight || "700";
  const fontFamily = cs.fontFamily || "sans-serif";
  const fullText = textNode && textNode.nodeType === Node.TEXT_NODE ? (textNode.textContent || "") : "";

  const rawPoints: Array<{ x: number; y: number }> = [];
  if (textNode && textNode.nodeType === Node.TEXT_NODE && fullText.trim() && offCtx) {
    const range = document.createRange();
    const boxW = Math.ceil(fontSizePx * 2.2);
    const boxH = boxW;
    if (offCanvas.width !== boxW || offCanvas.height !== boxH) {
      offCanvas.width = boxW;
      offCanvas.height = boxH;
    }
    const fontSpec = `${fontWeight} ${fontSizePx}px ${fontFamily}`;

    let cursor = 0;
    while (cursor < fullText.length) {
      const cp = fullText.codePointAt(cursor) ?? 0;
      const step = cp > 0xffff ? 2 : 1;
      const next = Math.min(fullText.length, cursor + step);
      const ch = fullText.slice(cursor, next);
      cursor = next;
      if (!ch.trim()) continue;

      range.setStart(textNode, cursor - step);
      range.setEnd(textNode, cursor);
      const r = range.getBoundingClientRect();
      if (!r || r.width <= 0 || r.height <= 0) continue;

      offCtx.clearRect(0, 0, boxW, boxH);
      offCtx.font = fontSpec;
      offCtx.fillStyle = "#ffffff";
      offCtx.textAlign = "center";
      const m = offCtx.measureText(ch);
      // 使用字体真实上行/下行偏移与 DOM 单字框中心对齐，消除行框偏移错位
      const hasFontMetrics =
        typeof m.fontBoundingBoxAscent === "number" && typeof m.fontBoundingBoxDescent === "number";
      let baselineY = boxH / 2 + fontSizePx * 0.34;
      if (hasFontMetrics) {
        const glyphSpan = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
        baselineY = boxH / 2 - glyphSpan / 2 + m.fontBoundingBoxAscent;
        offCtx.textBaseline = "alphabetic";
      } else {
        offCtx.textBaseline = "middle";
        baselineY = boxH / 2;
      }
      offCtx.fillText(ch, boxW / 2, baselineY);

      const charCenterX = r.left + r.width / 2;
      const charCenterY = r.top + r.height / 2;
      const pixels = offCtx.getImageData(0, 0, boxW, boxH).data;
      // 采用 2px 采样步进 + 亚像素随机扰动，减少 4x 像素扫描开销同时保持自然手绘质感
      for (let py = 0; py < boxH; py += 2) {
        const rowBase = py * boxW;
        for (let px = 0; px < boxW; px += 2) {
          if (pixels[(rowBase + px) * 4 + 3] > 90) {
            rawPoints.push({
              x: charCenterX - boxW / 2 + px + (Math.random() - 0.5) * 1.3,
              y: charCenterY - boxH / 2 + py + (Math.random() - 0.5) * 1.3,
            });
          }
        }
      }
    }
  }

  if (rawPoints.length === 0) {
    const fallbackCount = Math.min(maxPoints, 260);
    for (let i = 0; i < fallbackCount; i++) {
      rawPoints.push({
        x: elRect.left + Math.random() * elRect.width,
        y: elRect.top + Math.random() * elRect.height,
      });
    }
  }

  // 洗牌后再采样上限，彻底消除规则像素网格/方块块感
  for (let i = rawPoints.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = rawPoints[i];
    rawPoints[i] = rawPoints[j];
    rawPoints[j] = tmp;
  }
  const chosen = rawPoints.length > maxPoints ? rawPoints.slice(0, maxPoints) : rawPoints;

  const minX = elRect.left;
  const minY = elRect.top;
  const spanX = Math.max(40, elRect.width);
  const spanY = Math.max(20, elRect.height);
  const out: ReceiptGrain[] = new Array(chosen.length);
  for (let i = 0; i < chosen.length; i++) {
    const pt = chosen[i];
    const rx = Math.max(0, Math.min(1, (pt.x - minX) / spanX));
    const ry = Math.max(0, Math.min(1, (pt.y - minY) / spanY));
    const windSpeedScale = 0.72 + Math.random() * 0.65;
    out[i] = {
      x0: pt.x,
      y0: pt.y,
      vx: -(125 + Math.random() * 170) * windSpeedScale,
      vy: -(68 + Math.random() * 115) * windSpeedScale,
      curlAmp: (Math.random() - 0.5) * 26,
      curlFreq: 2.1 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      // 由左上向右下方依次剥离起风，轻快散去不拖沓
      delay: (0.7 * rx + 0.3 * ry) * 620 + Math.random() * 115,
      life: 720 + Math.random() * 340,
      size: 1.12 + Math.random() * 0.85,
      alphaMax: 0.84 + Math.random() * 0.16,
      colorIdx: colorOffset + Math.floor(Math.random() * colorCount),
      isLabel,
    };
  }
  return out;
}

/**
 * 图 3 极简双行大字回执风吹粒子：
 * 在静态停留期间提前完成字形离屏采样；起风时按「颜色 + 量化透明度桶」合批绘制并只清脏矩形，
 * 避免开散瞬间主线程卡顿与数千次状态切换。
 */
export function startReceiptWindScatter(config: ReceiptWindScatterConfig): () => void {
  const { canvas, labelEl, valueEl, isDark } = config;
  const holdMs = config.holdMs ?? 780;
  const scatterTotalMs = 1850;
  const cRect = canvas.getBoundingClientRect();
  const cw = Math.max(320, cRect.width || window.innerWidth);
  const ch = Math.max(240, cRect.height || window.innerHeight);
  const originLeft = cRect.width > 0 ? cRect.left : 0;
  const originTop = cRect.height > 0 ? cRect.top : 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const fallbackTimer = window.setTimeout(() => {
      config.onDissolveStart();
      config.onFinished();
    }, holdMs);
    return () => window.clearTimeout(fallbackTimer);
  }

  let cancelled = false;
  let dissolveStarted = false;
  let rafId = 0;
  let sampledLabel: ReceiptGrain[] | null = null;
  let sampledValue: ReceiptGrain[] | null = null;
  const grains: ReceiptGrain[] = [];

  const labelInk = isDark ? "#60a5fa" : "#0066ff";
  const valueInk = isDark ? "#f1f5f9" : "#1a1917";
  const labelPalette = isDark
    ? ["#60a5fa", "#93c5fd", "#cbd5e1"]
    : ["#0066ff", "#3b82f6", "#64748b"];
  const valuePalette = isDark
    ? ["#f1f5f9", "#e2e8f0", "#cbd5e1", "#60a5fa"]
    : ["#1a1917", "#3f3f46", "#52525b", "#0066ff"];
  const allColors = [...labelPalette, ...valuePalette];
  const labelOffset = 0;
  const valueOffset = labelPalette.length;

  const offCanvas = document.createElement("canvas");
  const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });

  const sampleLabel = () => {
    if (cancelled || sampledLabel) return;
    sampledLabel = sampleElementGlyphGrains(
      labelEl,
      labelOffset,
      labelPalette.length,
      true,
      450,
      offCanvas,
      offCtx,
    );
  };

  const sampleValue = () => {
    if (cancelled || sampledValue) return;
    sampledValue = sampleElementGlyphGrains(
      valueEl,
      valueOffset,
      valuePalette.length,
      false,
      1350,
      offCanvas,
      offCtx,
    );
  };

  // 等待进场短动画稳定后在停留窗口拆帧预采样，避免起风一瞬掉帧
  const sampleLabelTimer = window.setTimeout(sampleLabel, Math.min(340, Math.max(40, holdMs - 240)));
  const sampleValueTimer = window.setTimeout(sampleValue, Math.min(400, Math.max(80, holdMs - 160)));

  const safetyFinishTimer = window.setTimeout(() => {
    if (!cancelled) {
      if (!dissolveStarted) {
        dissolveStarted = true;
        config.onDissolveStart();
      }
      cancelled = true;
      ctx.setTransform(dpr, 0, 0, dpr, -originLeft * dpr, -originTop * dpr);
      ctx.clearRect(originLeft, originTop, cw, ch);
      config.onFinished();
    }
  }, holdMs + scatterTotalMs + 240);

  const ALPHA_BUCKETS = 8;
  const restLabelBuf: number[] = [];
  const restValueBuf: number[] = [];
  const movingBuckets: number[][] = Array.from(
    { length: allColors.length * ALPHA_BUCKETS },
    () => [],
  );

  const startTimer = window.setTimeout(() => {
    if (cancelled) return;
    sampleLabel();
    sampleValue();
    if (sampledLabel) {
      for (let i = 0; i < sampledLabel.length; i++) grains.push(sampledLabel[i]);
    }
    if (sampledValue) {
      for (let i = 0; i < sampledValue.length; i++) grains.push(sampledValue[i]);
    }

    const scatterAt = performance.now();
    let hasDirty = false;
    let dirtyMinX = originLeft;
    let dirtyMinY = originTop;
    let dirtyMaxX = originLeft + cw;
    let dirtyMaxY = originTop + ch;
    const viewRight = originLeft + cw;
    const viewBottom = originTop + ch;

    const frame = (now: number) => {
      if (cancelled) return;
      const elapsed = now - scatterAt;
      ctx.setTransform(dpr, 0, 0, dpr, -originLeft * dpr, -originTop * dpr);
      if (hasDirty) {
        const cx0 = Math.max(originLeft, Math.floor(dirtyMinX - 8));
        const cy0 = Math.max(originTop, Math.floor(dirtyMinY - 8));
        const cx1 = Math.min(viewRight, Math.ceil(dirtyMaxX + 8));
        const cy1 = Math.min(viewBottom, Math.ceil(dirtyMaxY + 8));
        if (cx1 > cx0 && cy1 > cy0) {
          ctx.clearRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
        }
      }

      if (elapsed >= scatterTotalMs) {
        cancelled = true;
        window.clearTimeout(safetyFinishTimer);
        ctx.clearRect(originLeft, originTop, cw, ch);
        config.onFinished();
        return;
      }

      restLabelBuf.length = 0;
      restValueBuf.length = 0;
      for (let b = 0; b < movingBuckets.length; b++) {
        movingBuckets[b].length = 0;
      }

      let nextMinX = Infinity;
      let nextMinY = Infinity;
      let nextMaxX = -Infinity;
      let nextMaxY = -Infinity;

      for (let i = 0; i < grains.length; i++) {
        const g = grains[i];
        const localT = elapsed - g.delay;
        if (localT <= 0) {
          const s = g.size * 1.05;
          if (g.x0 + s < originLeft || g.x0 > viewRight || g.y0 + s < originTop || g.y0 > viewBottom) {
            continue;
          }
          if (g.isLabel) {
            restLabelBuf.push(g.x0, g.y0, s);
          } else {
            restValueBuf.push(g.x0, g.y0, s);
          }
          if (g.x0 < nextMinX) nextMinX = g.x0;
          if (g.y0 < nextMinY) nextMinY = g.y0;
          if (g.x0 + s > nextMaxX) nextMaxX = g.x0 + s;
          if (g.y0 + s > nextMaxY) nextMaxY = g.y0 + s;
          continue;
        }
        const p = localT / g.life;
        if (p >= 1) continue;
        const drift = p * p * 0.22 + easeOutCubic(p) * 0.78;
        const angle = p * g.curlFreq + g.phase;
        const x = g.x0 + g.vx * drift + Math.sin(angle) * g.curlAmp * p;
        const y = g.y0 + g.vy * drift + Math.cos(angle) * (g.curlAmp * 0.6) * p;
        const alpha = (1 - p * Math.sqrt(p)) * g.alphaMax;
        if (alpha <= 0.02) continue;
        const s = Math.max(0.55, g.size * (1 - p * 0.4));
        if (x + s < originLeft || x > viewRight || y + s < originTop || y > viewBottom) continue;

        const aIdx = Math.min(ALPHA_BUCKETS - 1, Math.max(0, (alpha * ALPHA_BUCKETS) | 0));
        movingBuckets[g.colorIdx * ALPHA_BUCKETS + aIdx].push(x, y, s);
        if (x < nextMinX) nextMinX = x;
        if (y < nextMinY) nextMinY = y;
        if (x + s > nextMaxX) nextMaxX = x + s;
        if (y + s > nextMaxY) nextMaxY = y + s;
      }

      if (restLabelBuf.length > 0) {
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = labelInk;
        for (let k = 0; k < restLabelBuf.length; k += 3) {
          const s = restLabelBuf[k + 2];
          ctx.fillRect(restLabelBuf[k], restLabelBuf[k + 1], s, s);
        }
      }
      if (restValueBuf.length > 0) {
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = valueInk;
        for (let k = 0; k < restValueBuf.length; k += 3) {
          const s = restValueBuf[k + 2];
          ctx.fillRect(restValueBuf[k], restValueBuf[k + 1], s, s);
        }
      }

      for (let c = 0; c < allColors.length; c++) {
        let colorSet = false;
        const base = c * ALPHA_BUCKETS;
        for (let a = 0; a < ALPHA_BUCKETS; a++) {
          const buf = movingBuckets[base + a];
          if (buf.length === 0) continue;
          if (!colorSet) {
            ctx.fillStyle = allColors[c];
            colorSet = true;
          }
          ctx.globalAlpha = (a + 0.5) / ALPHA_BUCKETS;
          for (let k = 0; k < buf.length; k += 3) {
            const s = buf[k + 2];
            ctx.fillRect(buf[k], buf[k + 1], s, s);
          }
        }
      }
      ctx.globalAlpha = 1;

      if (nextMinX <= nextMaxX) {
        hasDirty = true;
        dirtyMinX = nextMinX;
        dirtyMinY = nextMinY;
        dirtyMaxX = nextMaxX;
        dirtyMaxY = nextMaxY;
      } else {
        hasDirty = false;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    // 先同步落下第 0 帧粒子再隐去 DOM 文字，切换严丝合缝无重叠
    frame(scatterAt);
    if (!dissolveStarted) {
      dissolveStarted = true;
      config.onDissolveStart();
    }
  }, holdMs);

  return () => {
    cancelled = true;
    window.clearTimeout(sampleLabelTimer);
    window.clearTimeout(sampleValueTimer);
    window.clearTimeout(startTimer);
    window.clearTimeout(safetyFinishTimer);
    window.cancelAnimationFrame(rafId);
    ctx.setTransform(dpr, 0, 0, dpr, -originLeft * dpr, -originTop * dpr);
    ctx.clearRect(originLeft, originTop, cw, ch);
  };
}
