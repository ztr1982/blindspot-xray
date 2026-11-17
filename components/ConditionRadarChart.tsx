import {
  DIMENSION_META,
  DIMENSIONS_8,
  DimensionId,
  PrismCard,
} from "@/components/prism-constants";

interface ConditionRadarChartProps {
  cards: PrismCard[];
  blindSpots: DimensionId[];
  selectedDimensions?: DimensionId[];
  questionTitle: string;
}

export function ConditionRadarChart({
  cards,
  blindSpots,
  selectedDimensions = [],
  questionTitle,
}: ConditionRadarChartProps) {
  const blindSet = new Set(blindSpots);
  const selectedSet = new Set(selectedDimensions);

  const counts = DIMENSIONS_8.map((dim) => {
    const count = cards.filter((card) =>
      card.tags.some((tag) => tag.dimension === dim.id)
    ).length;
    return { ...dim, count };
  });

  const maxCount = Math.max(3, ...counts.map((item) => item.count));
  const cx = 160;
  const cy = 148;
  const maxR = 88;
  const ringRatios = [0.33, 0.66, 1];

  function polarPoint(index: number, radius: number) {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / DIMENSIONS_8.length;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
      cos: Math.cos(angle),
      sin: Math.sin(angle),
    };
  }

  const dataPoints = counts.map((item, idx) => {
    const ratio = item.count / maxCount;
    const r = ratio * maxR;
    return polarPoint(idx, r);
  });

  const dataPolygon = dataPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const hasUserSelection = selectedDimensions.length > 0;
  const userPoints = counts.map((dim, idx) =>
    polarPoint(idx, selectedSet.has(dim.id) ? maxR * 0.9 : 0)
  );
  const userPolygon = userPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const blindSpotNames = blindSpots
    .map((dimId) => DIMENSION_META[dimId]?.name)
    .filter(Boolean)
    .join("、");

  const askZhihuUrl = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(
    `${questionTitle} ${blindSpotNames}`
  )}`;

  const selectedBlindSpots = blindSpots.filter((id) => selectedSet.has(id));

  return (
    <section
      aria-label="Step 3：全局复盘与集体盲区"
      className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-xs sm:p-6"
    >
      {/* Step 3 标题 */}
      <div className="border-b border-[#F0EEE8] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-[#1A1917] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
            Step 3
          </span>
          <h2 className="text-base font-bold text-[#1A1917] sm:text-lg">
            全局复盘：哪些现实维度没人聊？
          </h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-sm">
<<<<<<< HEAD
          对比本批摘要覆盖的维度与你关注的维度。
=======
          蓝线看答主聊了啥，绿框看你选了啥，一眼扫出集体盲区。
>>>>>>> f28bed9e52e3f45b7a34b953dccdddc619d4d87b
        </p>
      </div>

      {/* 底部双栏收尾洞察舱：左侧雷达图 / 右侧 8 维明细与集体盲区 */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* 左栏：纯前端 SVG 8 维条件覆盖雷达图 */}
        <div className="flex flex-col items-center rounded-2xl border border-[#EFECE4] bg-[#FAFAF7] p-4 lg:col-span-5">
          <svg
            viewBox="0 0 320 296"
            className="h-auto w-full max-w-[300px]"
            role="img"
            aria-label="8 维条件覆盖分布雷达图"
          >
            {/* 同心八边形网格 */}
            {ringRatios.map((ratio, rIdx) => {
              const pts = DIMENSIONS_8.map((_, idx) =>
                polarPoint(idx, maxR * ratio)
              )
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(" ");
              return (
                <polygon
                  key={rIdx}
                  points={pts}
                  fill="none"
                  stroke="#E6E4DC"
                  strokeWidth="1"
                  strokeDasharray={rIdx < 2 ? "3 3" : undefined}
                />
              );
            })}

            {/* 8 条辐射轴线 */}
            {DIMENSIONS_8.map((dim, idx) => {
              const outer = polarPoint(idx, maxR);
              const isSelected = selectedSet.has(dim.id);
              return (
                <line
                  key={dim.id}
                  x1={cx}
                  y1={cy}
                  x2={outer.x.toFixed(1)}
                  y2={outer.y.toFixed(1)}
                  stroke={isSelected ? dim.hex : "#EAE7DF"}
                  strokeWidth={isSelected ? "1.8" : "1"}
                  strokeOpacity={isSelected ? "0.75" : "1"}
                />
              );
            })}

            {/* 答主覆盖实线多边形 */}
            <polygon
              points={dataPolygon}
              fill="rgba(0, 102, 255, 0.14)"
              stroke="#0066FF"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* 你的处境虚线叠加图层（仅在已选处境时展示） */}
            {hasUserSelection && (
              <polygon
                points={userPolygon}
                fill="rgba(5, 150, 105, 0.12)"
                stroke="#059669"
                strokeWidth="2"
                strokeDasharray="5 3"
                strokeLinejoin="round"
              />
            )}

            {/* 数据顶点圆点 */}
            {dataPoints.map((pt, idx) => {
              const dim = counts[idx];
              return (
                <circle
                  key={`data-dot-${dim.id}`}
                  cx={pt.x.toFixed(1)}
                  cy={pt.y.toFixed(1)}
                  r={dim.count > 0 ? 4 : 2.5}
                  fill={dim.count > 0 ? dim.hex : "#D6D3C9"}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* 外围 8 维光谱色顶点与中文标签（已选维度同步加粗标签 + 光谱色圆环） */}
            {counts.map((dim, idx) => {
              const outer = polarPoint(idx, maxR + 6);
              const labelPt = polarPoint(idx, maxR + 24);
              const anchor =
                Math.abs(labelPt.cos) < 0.25
                  ? "middle"
                  : labelPt.cos > 0
                    ? "start"
                    : "end";
              const isBlind = blindSet.has(dim.id) || dim.count === 0;
              const isSelected = selectedSet.has(dim.id);

              return (
                <g key={`label-${dim.id}`}>
                  {isSelected && (
                    <circle
                      cx={outer.x.toFixed(1)}
                      cy={outer.y.toFixed(1)}
                      r="7"
                      fill="none"
                      stroke={dim.hex}
                      strokeWidth="2.2"
                    />
                  )}
                  <circle
                    cx={outer.x.toFixed(1)}
                    cy={outer.y.toFixed(1)}
                    r="3.2"
                    fill={dim.hex}
                  />
                  <text
                    x={labelPt.x.toFixed(1)}
                    y={(labelPt.y + 3.5).toFixed(1)}
                    textAnchor={anchor}
                    fontSize={isSelected ? "11.5" : "10.5"}
                    fontWeight={isSelected || isBlind ? "700" : "500"}
                    fill={
                      isSelected ? dim.hex : isBlind ? "#B45309" : "#44403C"
                    }
                  >
                    {dim.name}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* 图例说明 */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#6E6A63]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 border-b-2 border-[#0066FF] bg-[#0066FF]/15" />
              答主覆盖
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-800">
              <span className="h-2.5 w-3.5 border border-dashed border-emerald-600 bg-emerald-500/15" />
              你的处境
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              集体盲区
            </span>
          </div>
        </div>

        {/* 右栏：8 维覆盖明细 + 集体盲区警示 + 去知乎问一下 */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* 集体盲区警示卡片 */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950 sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
                  <span aria-hidden="true">⚠</span>
                  <span>统计式集体盲区（0 篇提及）</span>
                </p>
                {blindSpots.length > 0 ? (
                  <p className="leading-relaxed">
                    本批 {cards.length} 条摘要没有给出「
                    <strong className="underline decoration-amber-400 underline-offset-2">
                      {blindSpotNames}
                    </strong>
                    」维度的明确前提。
                  </p>
                ) : (
                  <p className="leading-relaxed">
                    当前回答摘要已覆盖全部 8 个情境维度，但仍建议结合自身权重做判断。
                  </p>
                )}

                {selectedBlindSpots.length > 0 && (
                  <p className="rounded-lg border border-amber-300 bg-white/80 px-2.5 py-1.5 font-medium text-amber-900">
                    特别提醒：你刚才勾选的「
                    {selectedBlindSpots
                      .map((id) => DIMENSION_META[id]?.name)
                      .join("、")}
                    」恰好处于本题集体盲区中，建议直接去知乎补充提问！
                  </p>
                )}
              </div>

              <a
                href={askZhihuUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 shadow-xs transition-colors hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                去知乎问一下 ↗
              </a>
            </div>
          </div>

          {/* 8 维覆盖明细表 */}
          <div>
            <h3 className="mb-2.5 text-xs font-bold text-[#1A1917]">
              8 维前提提及统计（共 {cards.length} 条回答摘要）
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {counts.map((dim) => {
                const isZero = dim.count === 0;
                const isSelected = selectedSet.has(dim.id);
                return (
                  <div
                    key={`stat-${dim.id}`}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 ${
                      isSelected
                        ? "border-[#0066FF]/50 bg-[#EBF3FF]/70 text-[#0066FF]"
                        : isZero
                          ? "border-amber-200 bg-amber-50/70 text-amber-900"
                          : "border-[#EFECE4] bg-[#FAFAF7] text-[#44403C]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate font-medium">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: dim.hex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{dim.name}</span>
                    </span>
                    <span className="ml-1 shrink-0 font-semibold">
                      {isZero ? "盲区" : `${dim.count}/${cards.length}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
