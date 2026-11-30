"use client";

/**
 * 启动场景的底纹层：左侧暖白等高线 / 右侧暗夜同心环 + 点阵。
 * 与侧栏底纹（SidebarPatternLayer）同一套视觉语言，但**独立实现、不引用也不修改**那份文件。
 * 左侧参照原图刻意压到很低，只保留一点点"纸面纹理"，不再有横贯的强调线。
 */
export function XRayLoadingPattern({ side }: { side: "light" | "dark" }) {
  if (side === "light") {
    // 只留 6 条极淡的横向等高线，保留真实弧度（不做拉伸），像纸面压痕
    const rows = 6;
    const paths: string[] = [];
    for (let row = 0; row < rows; row += 1) {
      const base = 38 + row * 46;
      const amp = 9 + (row % 3) * 3;
      const freq = 0.013 + (row % 3) * 0.002;
      const phase = row * 1.25;
      let d = "";
      for (let x = 0; x <= 420; x += 6) {
        const y = base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 0.45 + phase * 1.9) * (amp * 0.5);
        d += (x === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1) + " ";
      }
      paths.push(d.trim());
    }
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 420 360"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        {paths.map((d, index) => (
          <path
            key={index}
            d={d}
            fill="none"
            stroke="#8d7a62"
            strokeWidth={0.8}
            strokeOpacity={0.05 + (index % 2) * 0.02}
          />
        ))}
      </svg>
    );
  }

  const rings = [0.5, 0.66, 0.82, 0.98, 1.14];
  const ticks = Array.from({ length: 48 }, (_, index) => (index * 360) / 48);
  const dots = Array.from({ length: 42 }, (_, index) => ({
    x: 14 + (index % 7) * 32,
    y: 18 + Math.floor(index / 7) * 52,
  }));
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 360"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <g transform="translate(150 170)">
        {rings.map((scale, index) => (
          <circle
            key={index}
            r={72 * scale}
            fill="none"
            stroke="#60a5fa"
            strokeWidth={0.8}
            strokeOpacity={0.16 - index * 0.018}
          />
        ))}
        {ticks.map((deg, index) => (
          <line
            key={index}
            x1={0}
            y1={-84}
            x2={0}
            y2={index % 4 === 0 ? -76 : -80}
            stroke="#7dd3fc"
            strokeWidth={0.7}
            strokeOpacity={index % 4 === 0 ? 0.34 : 0.16}
            transform={"rotate(" + deg + ")"}
          />
        ))}
        <circle r={2.4} fill="#38bdf8" fillOpacity="0.6" />
      </g>
      {dots.map((dot, index) => (
        <rect key={index} x={dot.x} y={dot.y} width="1.6" height="1.6" fill="#7dd3fc" fillOpacity="0.18" />
      ))}
    </svg>
  );
}
