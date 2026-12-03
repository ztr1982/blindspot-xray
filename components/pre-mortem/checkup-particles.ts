/**
 * 三问收尾粒子动画：
 * 1. 左侧问题气泡像风吹散细沙一样，朝左上角螺旋飘散并淡出；
 * 2. 右侧用户蓝色回答气泡颗粒化爆裂散开，随后跨越舞台中心重新聚合成「重锤」文字形态。
 * 零外部依赖，纯 Canvas 2D + rAF，支持高分屏并附带完整边界兜底。
 */

export interface ParticleBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DisperseAnimationConfig {
  canvas: HTMLCanvasElement;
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

const SCATTER_END_MS = 540;
const COALESCE_START_MS = 460;
const COALESCE_END_MS = 1340;
const TOTAL_MS = 1700;

function easeOutCubic(t: number): number {
  const c = 1 - Math.min(1, Math.max(0, t));
  return 1 - c * c * c;
}

function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text.trim());
  if (!chars.length) return [];
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      // 英文单词尽量在空格处换行
      const lastSpace = line.lastIndexOf(" ");
      if (/^[A-Za-z0-9]/.test(ch) && lastSpace > 0) {
        lines.push(line.slice(0, lastSpace));
        line = line.slice(lastSpace + 1) + ch;
      } else {
        lines.push(line);
        line = ch === " " ? "" : ch;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function sampleCloserGlyphPoints(
  text: string,
  centerX: number,
  centerY: number,
  maxBoxWidth: number,
  fontPx: number,
  fontFamily: string,
): Array<{ x: number; y: number }> {
  const off = document.createElement("canvas");
  const width = Math.max(240, Math.round(maxBoxWidth));
  const lineHeight = Math.round(fontPx * 1.55);
  const ctx = off.getContext("2d");
  if (!ctx) return [{ x: centerX, y: centerY }];

  const fontSpec = `800 ${fontPx}px ${fontFamily || "sans-serif"}`;
  ctx.font = fontSpec;
  const lines = wrapLines(ctx, text, Math.max(180, width - 16));
  const height = Math.max(lineHeight + 24, lines.length * lineHeight + 24);
  off.width = width;
  off.height = height;

  ctx.clearRect(0, 0, width, height);
  ctx.font = fontSpec;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";

  const startY = height / 2 - ((lines.length - 1) * lineHeight) / 2;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], width / 2, startY + i * lineHeight);
  }

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const candidates: Array<{ x: number; y: number }> = [];
  const step = width < 420 ? 3 : 4;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha > 110) {
        candidates.push({
          x: centerX - width / 2 + x,
          y: centerY - height / 2 + y,
        });
      }
    }
  }

  if (candidates.length === 0) {
    return Array.from({ length: 240 }, (_, idx) => ({
      x: centerX + ((idx % 40) - 20) * 8,
      y: centerY + (Math.floor(idx / 40) - 2.5) * 10,
    }));
  }

  const maxPoints = 560;
  if (candidates.length <= maxPoints) return candidates;
  const sampled: Array<{ x: number; y: number }> = [];
  const stride = candidates.length / maxPoints;
  for (let i = 0; i < maxPoints; i++) {
    sampled.push(candidates[Math.floor(i * stride)]);
  }
  return sampled;
}

export function startDisperseAnimation(config: DisperseAnimationConfig): () => void {
  const { canvas, stageRect, topbarBottom, questionRects, answerRects, closerText, fontFamily, isDark } = config;
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    config.onConverged();
    config.onFinished();
    return () => {};
  }

  const safeStageWidth = Math.max(260, stageRect.width || vw);
  const targetCenterX = (stageRect.left || 0) + safeStageWidth / 2;
  const visibleTop = Math.max(48, topbarBottom || 57);
  const targetCenterY = visibleTop + Math.max(120, (vh - visibleTop) * 0.45);
  const maxBoxWidth = Math.min(680, safeStageWidth - (vw < 768 ? 32 : 48));
  const fontPx = vw < 768 ? 21 : Math.round(Math.min(31, Math.max(22, vw * 0.032)));

  const targets = sampleCloserGlyphPoints(
    closerText,
    targetCenterX,
    targetCenterY,
    maxBoxWidth,
    fontPx,
    fontFamily,
  );

  // 1. 左侧问题气泡：暖沙与墨点颗粒，自左上角顺风卷散
  const sandPalette = isDark
    ? ["#334155", "#475569", "#64748b", "#94a3b8", "#e2e8f0"]
    : ["#e2dfd8", "#cbc6bc", "#9c968c", "#686259", "#292524"];
  const sandGrains: SandGrain[] = [];
  const perQuestion = Math.max(120, Math.min(200, Math.floor(720 / Math.max(1, questionRects.length))));

  questionRects.forEach((rect, qi) => {
    const w = Math.max(40, rect.width);
    const h = Math.max(24, rect.height);
    for (let i = 0; i < perQuestion; i++) {
      const rx = Math.random();
      const ry = Math.random();
      const x0 = rect.left + rx * w;
      const y0 = rect.top + ry * h;
      const centerTextBand = rx > 0.06 && rx < 0.9 && ry > 0.22 && ry < 0.78;
      const color = centerTextBand && Math.random() < 0.5
        ? sandPalette[sandPalette.length - 1]
        : sandPalette[Math.floor(Math.random() * (sandPalette.length - 1))];
      sandGrains.push({
        x0,
        y0,
        vx: -(130 + Math.random() * 290),
        vy: -(90 + Math.random() * 220),
        curlAmp: (Math.random() - 0.5) * 38,
        curlFreq: 5 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        delay: qi * 35 + rx * 120 + Math.random() * 60,
        life: 660 + Math.random() * 340,
        size: 1.9 + Math.random() * 2.4,
        color,
      });
    }
  });

  // 2. 右侧蓝色回答胶囊：电光蓝粒子先爆裂散开，随后重新聚合成「重锤」文字
  const bluePalette: Array<[number, number, number]> = isDark
    ? [
        [37, 99, 235],
        [59, 130, 246],
        [96, 165, 250],
        [147, 197, 253],
      ]
    : [
        [0, 102, 255],
        [29, 118, 255],
        [59, 130, 246],
        [96, 165, 250],
      ];
  const finalInk: [number, number, number] = isDark ? [241, 245, 249] : [26, 25, 23];

  const effectiveAnswers = answerRects.length > 0
    ? answerRects
    : [{ left: targetCenterX + 40, top: targetCenterY, width: 120, height: 42 }];

  const blueGrains: BlueGrain[] = targets.map((target, idx) => {
    const src = effectiveAnswers[idx % effectiveAnswers.length];
    const sw = Math.max(40, src.width);
    const sh = Math.max(24, src.height);
    const sx = src.left + 8 + Math.random() * Math.max(12, sw - 16);
    const sy = src.top + 6 + Math.random() * Math.max(10, sh - 12);

    const spreadAngle = Math.random() * Math.PI * 2;
    const spreadDist = 45 + Math.random() * 145;
    const midX = (sx * 0.55 + targetCenterX * 0.45) + Math.cos(spreadAngle) * spreadDist;
    const midY = (sy * 0.58 + targetCenterY * 0.42) + Math.sin(spreadAngle) * (spreadDist * 0.72);
    const rgb = bluePalette[idx % bluePalette.length];

    return {
      sx,
      sy,
      midX,
      midY,
      tx: target.x,
      ty: target.y,
      arcLift: (Math.random() - 0.5) * 64,
      size: 2.0 + Math.random() * 1.9,
      r0: rgb[0],
      g0: rgb[1],
      b0: rgb[2],
      r1: finalInk[0],
      g1: finalInk[1],
      b1: finalInk[2],
      delay: (idx % effectiveAnswers.length) * 35 + Math.random() * 65,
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
  }, COALESCE_END_MS + 60);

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

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    // 淡出阶段：文字渐显出来后，粒子画布柔滑淡去
    const canvasFade = elapsed > COALESCE_END_MS
      ? Math.max(0, 1 - (elapsed - COALESCE_END_MS) / (TOTAL_MS - COALESCE_END_MS))
      : 1;

    // 1) 绘制向左上角吹散的沙砾（问题气泡）
    for (let i = 0; i < sandGrains.length; i++) {
      const g = sandGrains[i];
      const localT = elapsed - g.delay;
      if (localT <= 0) {
        ctx.globalAlpha = 0.82 * canvasFade;
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x0, g.y0, g.size, g.size);
        continue;
      }
      const p = localT / g.life;
      if (p >= 1) continue;
      const move = easeOutCubic(p);
      const x = g.x0 + g.vx * move + Math.sin(p * g.curlFreq + g.phase) * g.curlAmp * p;
      const y = g.y0 + g.vy * move + Math.cos(p * g.curlFreq + g.phase) * (g.curlAmp * 0.65) * p;
      const alpha = (1 - Math.pow(p, 1.35)) * 0.88 * canvasFade;
      if (alpha <= 0.01) continue;
      const radius = Math.max(0.6, g.size * (1 - p * 0.55));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.58, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2) 绘制蓝色回答颗粒：先颗粒散开 → 再聚合为重锤字形
    for (let i = 0; i < blueGrains.length; i++) {
      const b = blueGrains[i];
      const localT = elapsed - b.delay;
      let x = b.sx;
      let y = b.sy;
      let colorBlend = 0;
      let size = b.size;
      let alpha = 0.96 * canvasFade;

      if (localT > 0 && localT < COALESCE_START_MS) {
        const s = easeOutCubic(localT / SCATTER_END_MS);
        x = b.sx + (b.midX - b.sx) * s;
        y = b.sy + (b.midY - b.sy) * s;
        size = b.size * (1 + 0.35 * Math.sin(s * Math.PI));
      } else if (localT >= COALESCE_START_MS) {
        const rawU = (localT - COALESCE_START_MS) / (COALESCE_END_MS - COALESCE_START_MS);
        const u = easeInOutCubic(rawU);
        const s0 = easeOutCubic(COALESCE_START_MS / SCATTER_END_MS);
        const fromX = b.sx + (b.midX - b.sx) * s0;
        const fromY = b.sy + (b.midY - b.sy) * s0;
        const bow = Math.sin(Math.min(1, rawU) * Math.PI) * b.arcLift;
        x = fromX + (b.tx - fromX) * u + bow * 0.45;
        y = fromY + (b.ty - fromY) * u - Math.abs(bow) * 0.35;
        colorBlend = Math.min(1, Math.max(0, (u - 0.52) / 0.48));
        size = b.size * (1.25 - 0.42 * u);
        if (elapsed >= COALESCE_END_MS) {
          alpha = canvasFade * 0.92;
        }
      }

      if (alpha <= 0.01) continue;
      const r = Math.round(b.r0 + (b.r1 - b.r0) * colorBlend);
      const g = Math.round(b.g0 + (b.g1 - b.g0) * colorBlend);
      const bl = Math.round(b.b0 + (b.b1 - b.b0) * colorBlend);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, size * 0.56), 0, Math.PI * 2);
      ctx.fill();
    }

    if (elapsed >= COALESCE_END_MS && !convergedFired) {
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
