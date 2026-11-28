"use client";

import React from "react";
import type { ResolvedMilestone, RiskReading } from "./pre-mortem-types";
import { riskLabelOf } from "./pre-mortem-evidence";

const BAND_COLOR: Record<RiskReading["band"], string> = {
  low: "var(--xr-fit-dot, #10b981)",
  guarded: "var(--xr-accent, #0066ff)",
  high: "var(--xr-warn-ink, #d97706)",
  critical: "var(--xr-conflict-dot, #f43f5e)",
};

const BAND_TEXT: Record<RiskReading["band"], { zh: string; en: string }> = {
  low: { zh: "多数风险已有防备", en: "Most risks are covered" },
  guarded: { zh: "仍有关键项待处理", en: "Key items still open" },
  high: { zh: "存在尚未化解的致命项", en: "Critical items unresolved" },
  critical: { zh: "多个致命项叠加", en: "Multiple critical items stack up" },
};

export interface PreMortemGaugeProps {
  reading: RiskReading;
  milestones: ResolvedMilestone[];
  isEn: boolean;
  onJumpToStation?: (index: 1 | 2 | 3) => void;
}

export function PreMortemGauge({
  reading,
  milestones,
  isEn,
  onJumpToStation,
}: PreMortemGaugeProps) {
  const band = BAND_TEXT[reading.band];
  return (
    <section className="pm-gauge" aria-label={isEn ? "Risk gauge" : "风险仪表"}>
      <div
        className="pm-gauge-ring"
        style={
          {
            "--pm-score": reading.score,
            "--pm-ring-from": BAND_COLOR[reading.band],
          } as React.CSSProperties
        }
        role="img"
        aria-label={
          isEn
            ? `Risk index ${reading.score} out of 100`
            : `崩盘风险指数 ${reading.score}（满分 100）`
        }
      >
        <div>
          <div className="pm-gauge-num">{reading.score}</div>
          <div className="pm-gauge-unit">
            {isEn ? "RISK INDEX" : "崩盘风险指数"}
          </div>
        </div>
      </div>

      <div className="pm-band" data-band={reading.band}>
        {isEn ? band.en : band.zh}
      </div>

      <div className="pm-count">
        <span>
          {isEn ? "Defused" : "已拆雷"}{" "}
          <b>
            {reading.defusedCount}/{reading.totalCount}
          </b>
        </span>
        <span>
          {isEn ? "Fatal left" : "剩余死穴"} <b>{reading.fatalRiskIds.length}</b>
        </span>
      </div>

      <div className="pm-fatal">
        <div className="pm-fatal-title">
          <span aria-hidden="true">●</span>
          {isEn ? "FATAL LOCK" : "死穴锁定"}
        </div>
        {reading.fatalRiskIds.length === 0 ? (
          <p className="pm-hint" style={{ marginTop: 5 }}>
            {isEn
              ? "No fatal item left unguarded at this moment."
              : "当前没有未防备的死穴级风险。"}
          </p>
        ) : (
          <div className="pm-fatal-list">
            {reading.fatalRiskIds.map((key) => {
              const index = Number(key.split(":")[0].replace("m", "")) as 1 | 2 | 3;
              const label = riskLabelOf(key, milestones);
              return (
                <button
                  key={key}
                  type="button"
                  className="pm-fatal-item"
                  style={{
                    textAlign: "left",
                    background: "transparent",
                    border: 0,
                    borderLeft: "2px solid var(--pm-conflict)",
                    cursor: onJumpToStation ? "pointer" : "default",
                  }}
                  onClick={() => onJumpToStation?.(index)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
