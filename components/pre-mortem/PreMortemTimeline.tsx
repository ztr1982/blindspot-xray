"use client";

import React from "react";
import type { ResolvedMilestone } from "./pre-mortem-types";
import { riskKey } from "./pre-mortem-evidence";
import { PreMortemCostSide, PreMortemEvidence } from "./PreMortemEvidence";

export interface PreMortemTimelineProps {
  milestones: ResolvedMilestone[];
  openIndices: ReadonlySet<number>;
  defused: ReadonlySet<string>;
  isEn: boolean;
  droppedEvidenceCount: number;
  onToggleStation: (index: number) => void;
  onToggleRisk: (key: string) => void;
}

function riskIdOf(flag: boolean | undefined): boolean {
  return flag === true;
}

export function PreMortemTimeline({
  milestones,
  openIndices,
  defused,
  isEn,
  droppedEvidenceCount,
  onToggleStation,
  onToggleRisk,
}: PreMortemTimelineProps) {
  return (
    <div className="pm-timeline">
      {droppedEvidenceCount > 0 && (
        <div className="pm-banner" data-tone="warn">
          {isEn
            ? `${droppedEvidenceCount} quoted passage(s) failed verbatim verification and were hidden.`
            : `有 ${droppedEvidenceCount} 条引用未通过逐字核验，已隐藏。`}
        </div>
      )}

      {milestones.map((m) => {
        const open = openIndices.has(m.index);
        return (
          <section
            key={m.index}
            className="pm-station pm-rise"
            data-open={open ? "true" : "false"}
          >
            <button
              type="button"
              className="pm-station-head"
              onClick={() => onToggleStation(m.index)}
              aria-expanded={open}
            >
              <span className="pm-station-dot" aria-hidden="true" />
              <span className="pm-station-label">
                <span style={{ marginRight: 6, opacity: 0.55, fontSize: 11 }}>
                  {String(m.index).padStart(2, "0")}
                </span>
                {m.timeLabel}
              </span>
              {!open && (
                <span className="pm-station-badge">
                  {isEn ? "tap to inspect" : "点开看看"}
                </span>
              )}
              <span aria-hidden="true" style={{ opacity: 0.5 }}>
                {open ? "▴" : "▾"}
              </span>
            </button>

            {open && (
              <div className="pm-station-body pm-rise">
                <div className="pm-chain">
                  <span className="pm-chain-tag">
                    {isEn ? "SIMULATED CHAIN" : "模拟推演 · 崩盘链"}
                  </span>
                  <div>{m.collapseChain}</div>
                </div>

                <PreMortemEvidence milestone={m} isEn={isEn} />
                <PreMortemCostSide milestone={m} isEn={isEn} />

                <div className="pm-risks">
                  {m.risks.map((risk) => {
                    const key = riskKey(m.index, risk.id);
                    const guarded = defused.has(key);
                    return (
                      <div key={key} className="pm-risk" data-defused={guarded ? "true" : "false"}>
                        <div className="pm-risk-main">
                          <div className="pm-risk-label">{risk.label}</div>
                          <div className="pm-risk-sub">{risk.rationale}</div>
                        </div>
                        <span className="pm-sev" data-sev={risk.severity}>
                          {risk.severity === 3
                            ? isEn
                              ? "FATAL"
                              : "死穴级"
                            : isEn
                              ? "HIGH"
                              : "高危"}
                        </span>
                        <button
                          type="button"
                          className="pm-toggle"
                          aria-pressed={guarded}
                          onClick={() => onToggleRisk(key)}
                        >
                          <span className="pm-toggle-box" aria-hidden="true">
                            {guarded ? "✓" : ""}
                          </span>
                          {guarded
                            ? isEn
                              ? "Prepared"
                              : "已做好防备"
                            : isEn
                              ? "I can hold it"
                              : "我有把握扛住"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export { riskIdOf };
