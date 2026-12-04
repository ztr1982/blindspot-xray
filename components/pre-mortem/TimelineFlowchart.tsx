"use client";

import React, { useMemo, useState } from "react";
import type { CheckupBranchChoice } from "./checkup-schema";
import type {
  ChipKey,
  ChipLevel,
  CompletedRunRecord,
  JourneyBundle,
  JourneyCompletion,
  TrajectoryChips,
} from "./journey-schema";

export interface TimelineFlowchartProps {
  bundle: JourneyBundle | null;
  completion: JourneyCompletion;
  completedRuns: readonly CompletedRunRecord[];
  isEn: boolean;
  onJumpToNode?: (targetStationId: string, runRecord: CompletedRunRecord) => void;
  alternateBranch?: CheckupBranchChoice | null;
  onSwitchMainBranch?: (targetBranch: CheckupBranchChoice) => void;
}

function chipWord(level: ChipLevel, key: ChipKey, isEn: boolean): string {
  if (isEn) {
    if (level === "wide") return key === "stamina" ? "Steady" : "Open";
    if (level === "tight") return key === "stamina" ? "Strained" : "Tight";
    return key === "stamina" ? "Drained" : "Depleted";
  }
  if (level === "wide") return key === "stamina" ? "平稳" : "尚宽";
  if (level === "tight") return key === "stamina" ? "紧绷" : "吃紧";
  return key === "stamina" ? "耗竭" : "见底";
}

function chipsBadgeText(chips: TrajectoryChips, family: "resource" | "general", isEn: boolean): string {
  const rLabel = isEn ? (family === "general" ? "Bond" : "Cash") : (family === "general" ? "关系" : "现金");
  const wLabel = isEn ? (family === "general" ? "Exit" : "Window") : (family === "general" ? "转身" : "窗口");
  const sLabel = isEn ? "Stamina" : "心力";
  return `${rLabel}:${chipWord(chips.runway, "runway", isEn)} · ${wLabel}:${chipWord(chips.window, "window", isEn)} · ${sLabel}:${chipWord(chips.stamina, "stamina", isEn)}`;
}

export function TimelineFlowchart({
  bundle,
  completion,
  completedRuns,
  isEn,
  onJumpToNode,
  alternateBranch,
  onSwitchMainBranch,
}: TimelineFlowchartProps) {
  const [flowOpen, setFlowOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareRunId, setCompareRunId] = useState<string | null>(null);

  const family = completion.firstPart.family;
  const currentRunPath = completion.runPathStationIds || completion.visits.map((v) => v.stationId);
  const currentPathSet = useMemo(() => new Set(currentRunPath), [currentRunPath]);

  const historicalVisited = useMemo(() => {
    const map = new Map<string, { run: CompletedRunRecord; label: string }>();
    for (const run of completedRuns) {
      for (const v of run.visits) {
        if (!map.has(v.stationId)) {
          map.set(v.stationId, {
            run,
            label: v.kind === "choice" ? v.selection.optionLabel : (isEn ? "Read" : "已阅"),
          });
        }
      }
    }
    return map;
  }, [completedRuns, isEn]);

  const currentRunRecord = useMemo(() => {
    return completedRuns.find(
      (r) =>
        r.runPathStationIds.join("|") === currentRunPath.join("|") &&
        r.visits.map((v) => (v.kind === "choice" ? v.selection.optionId : "r")).join(",") ===
          completion.visits.map((v) => (v.kind === "choice" ? v.selection.optionId : "r")).join(","),
    ) || completedRuns[completedRuns.length - 1] || null;
  }, [completedRuns, currentRunPath, completion.visits]);

  const otherRuns = useMemo(
    () => completedRuns.filter((r) => !currentRunRecord || r.runId !== currentRunRecord.runId),
    [completedRuns, currentRunRecord],
  );

  const selectedCompareRun = useMemo(() => {
    if (otherRuns.length === 0) return null;
    if (compareRunId) {
      const hit = otherRuns.find((r) => r.runId === compareRunId);
      if (hit) return hit;
    }
    return otherRuns[0];
  }, [otherRuns, compareRunId]);

  const columns = useMemo(() => {
    const allStations = bundle?.stations || [];
    if (allStations.length === 0) {
      return [
        completion.visits.map((v, idx) => ({
          id: v.stationId,
          layer: idx + 1,
          timeLabel: v.kind === "choice" ? v.selection.timeLabel : v.timeLabel,
          branchTag: null,
          riskLabel: completion.coverage.all.find((r) => r.stationId === v.stationId)?.riskLabel || "",
        })),
      ];
    }
    const grouped = new Map<number, Array<{
      id: string;
      layer: number;
      timeLabel: string;
      branchTag: string | null;
      riskLabel: string;
    }>>();
    allStations.forEach((st, idx) => {
      const layer = st.layer ?? (bundle?.topology === "dag" ? Math.min(3, Math.floor(idx / 2) + 1) : idx + 1);
      const list = grouped.get(layer) || [];
      list.push({
        id: st.id,
        layer,
        timeLabel: st.timeLabel,
        branchTag: st.branchTag || null,
        riskLabel: st.risk.label,
      });
      grouped.set(layer, list);
    });
    return [...grouped.entries()].sort((a, b) => a[0] - b[0]).map(([, items]) => items);
  }, [bundle, completion.visits, completion.coverage.all]);

  const stationRiskMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of bundle?.stations || []) map.set(st.id, st.risk.label);
    return map;
  }, [bundle]);

  const selectedVisitInfo = useMemo(() => {
    if (!selectedNodeId) return null;
    const currentVisit = completion.visits.find((v) => v.stationId === selectedNodeId);
    if (currentVisit && currentRunRecord) {
      return {
        run: currentRunRecord,
        optionLabel: currentVisit.kind === "choice" ? currentVisit.selection.optionLabel : (isEn ? "Read" : "已阅"),
        timeLabel: currentVisit.kind === "choice" ? currentVisit.selection.timeLabel : currentVisit.timeLabel,
        snap: currentRunRecord.nodeSnapshots[selectedNodeId],
      };
    }
    const hist = historicalVisited.get(selectedNodeId);
    if (hist) {
      const hitVisit = hist.run.visits.find((v) => v.stationId === selectedNodeId);
      return {
        run: hist.run,
        optionLabel: hist.label,
        timeLabel: hitVisit ? (hitVisit.kind === "choice" ? hitVisit.selection.timeLabel : hitVisit.timeLabel) : "",
        snap: hist.run.nodeSnapshots[selectedNodeId],
      };
    }
    return null;
  }, [selectedNodeId, completion.visits, currentRunRecord, historicalVisited, isEn]);

  return (
    <section
      className="jr-flow"
      data-collapsed={!flowOpen ? "true" : "false"}
      aria-label={isEn ? "Decision branching timeline" : "时间线分支切换与回溯"}
    >
      <div className="jr-flow-head">
        <div>
          <p className="jr-flow-eyebrow">{isEn ? "TIMELINE SWITCHER & BACKTRACK" : "时间线分支切换与回溯"}</p>
          <p className="jr-flow-sub">
            {flowOpen
              ? (isEn
                  ? "Click any walked stage below to revisit that fork and test a different coping strategy."
                  : "亮线为本轮时间线；点击任意历史节点可退回那一站重选应对策略，或切换大方向对照不同风险。")
              : (isEn
                  ? "Expand to backtrack walked nodes or compare alternate branches side by side."
                  : "点击展开查看可回溯的分支节点，或切换不同路线对照风险。")}
          </p>
        </div>
        <div className="jr-flow-head-actions">
          {flowOpen && alternateBranch && onSwitchMainBranch && (
            <button
              type="button"
              className="jr-btn jr-btn-primary jr-flow-compare-toggle"
              data-switch-branch={alternateBranch.id}
              onClick={() => onSwitchMainBranch(alternateBranch)}
            >
              {isEn
                ? `Try the other road: ${alternateBranch.label}`
                : `换走另一大方向：${alternateBranch.label}`}
            </button>
          )}
          {flowOpen && otherRuns.length > 0 && (
            <button
              type="button"
              className="jr-btn jr-btn-ghost jr-flow-compare-toggle"
              onClick={() => setCompareOpen((v) => !v)}
            >
              {compareOpen
                ? (isEn ? "Hide parallel compare" : "收起平行对照")
                : (isEn ? `Compare simulated paths (${completedRuns.length})` : `左右对照已推演路线 (${completedRuns.length})`)}
            </button>
          )}
          <button
            type="button"
            className="jr-collapse-btn"
            aria-expanded={flowOpen}
            onClick={() => setFlowOpen((v) => !v)}
          >
            <span>{flowOpen ? (isEn ? "Collapse" : "收起") : (isEn ? "Expand" : "展开")}</span>
            <svg
              className="jr-collapse-chevron"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="4 6 8 10 12 6" />
            </svg>
          </button>
        </div>
      </div>

      {flowOpen && (
        <div className="jr-collapse-body">
          <div className="jr-flow-grid">
            {columns.map((col, colIdx) => (
              <div className="jr-flow-col" key={`col-${colIdx}`}>
                <p className="jr-flow-col-label">
                  {isEn ? `Stage ${colIdx + 1}` : `第 ${colIdx + 1} 阶段`}
                </p>
                <div className="jr-flow-nodes">
                  {col.map((node) => {
                    const inCurrent = currentPathSet.has(node.id);
                    const hist = historicalVisited.get(node.id);
                    const visited = inCurrent || Boolean(hist);
                    const selected = selectedNodeId === node.id;
                    const currentVisit = completion.visits.find((v) => v.stationId === node.id);
                    const pickedLabel = currentVisit
                      ? (currentVisit.kind === "choice" ? currentVisit.selection.optionLabel : (isEn ? "Read" : "已阅"))
                      : hist?.label;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        disabled={!visited || !onJumpToNode}
                        data-state={inCurrent ? "current" : visited ? "seen" : "unseen"}
                        data-selected={selected ? "true" : "false"}
                        className="jr-flow-node"
                        onClick={() => {
                          if (!visited) return;
                          setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                        }}
                      >
                        <span className="jr-flow-node-top">
                          <span className="jr-flow-node-time">{node.timeLabel}</span>
                          <span className="jr-flow-node-badge">
                            {inCurrent ? (isEn ? "This run" : "本轮") : visited ? (isEn ? "Walked" : "走过") : (isEn ? "Untried" : "未试")}
                          </span>
                        </span>
                        {node.branchTag && <span className="jr-flow-node-tag">{node.branchTag}</span>}
                        {node.riskLabel && (
                          <span className="jr-flow-node-risk jr-flow-node-hazard">
                            {isEn ? `Risk: ${node.riskLabel}` : `风险：${node.riskLabel}`}
                          </span>
                        )}
                        <span className="jr-flow-node-choice">
                          {visited
                            ? (pickedLabel ? `${isEn ? "Strategy: " : "应对："}${pickedLabel}` : (isEn ? "Walked" : "已走过"))
                            : (isEn ? "Switch branch or retry to inspect this stage" : "未走支线（回溯改选可切换至此）")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {selectedVisitInfo && onJumpToNode && (
            <div className="jr-flow-jumpbar" role="region" aria-live="polite">
              <div className="jr-flow-jump-meta">
                <p className="jr-flow-jump-title">
                  {selectedVisitInfo.timeLabel} · {isEn ? "Selected strategy:" : "所选应对："}<strong>{selectedVisitInfo.optionLabel}</strong>
                </p>
                {selectedVisitInfo.snap && (
                  <p className="jr-flow-jump-chips">
                    {isEn ? "Margins right before this turn: " : "抉择前局面："}
                    {chipsBadgeText(selectedVisitInfo.snap.chipsBefore, family, isEn)}
                  </p>
                )}
              </div>
              <div className="jr-flow-jump-actions">
                <button
                  type="button"
                  className="jr-btn jr-btn-primary jr-flow-jump-btn"
                  onClick={() => onJumpToNode(selectedNodeId!, selectedVisitInfo.run)}
                >
                  {isEn ? "Jump here & pick another strategy →" : "退回这一站重选应对策略 →"}
                </button>
                <button
                  type="button"
                  className="jr-btn jr-btn-text"
                  onClick={() => setSelectedNodeId(null)}
                >
                  {isEn ? "Close" : "取消"}
                </button>
              </div>
            </div>
          )}

          {compareOpen && selectedCompareRun && currentRunRecord && (
            <div className="jr-compare" role="region" aria-label={isEn ? "Parallel timeline comparison" : "平行时间线对比"}>
              <div className="jr-compare-head">
                <p className="jr-compare-title">{isEn ? "Parallel Risk & Strategy Comparison" : "不同路线「风险 × 应对」左右对照"}</p>
                {otherRuns.length > 1 && (
                  <div className="jr-compare-tabs">
                    {otherRuns.map((r, idx) => (
                      <button
                        key={r.runId}
                        type="button"
                        className="jr-compare-tab"
                        data-active={selectedCompareRun.runId === r.runId ? "true" : "false"}
                        onClick={() => setCompareRunId(r.runId)}
                      >
                        {r.branchLabel || (isEn ? `Route #${idx + 1}` : `路线 #${idx + 1}`)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="jr-compare-cols">
                {[
                  { label: currentRunRecord.branchLabel || (isEn ? "Current timeline" : "本轮时间线"), run: currentRunRecord, isCurrent: true },
                  { label: selectedCompareRun.branchLabel || (isEn ? "Compared timeline" : "对照时间线"), run: selectedCompareRun, isCurrent: false },
                ].map((pane) => (
                  <div className="jr-compare-pane" key={pane.run.runId + String(pane.isCurrent)} data-current={pane.isCurrent ? "true" : "false"}>
                    <span className="jr-compare-badge">
                      {pane.label} · {isEn ? `Covered ${pane.run.coverage.defused}/${pane.run.coverage.counted}` : `已应对 ${pane.run.coverage.defused}/${pane.run.coverage.counted}`}
                    </span>
                    <p className="jr-compare-chips">{chipsBadgeText(pane.run.finalChips, family, isEn)}</p>
                    <ul className="jr-compare-steps">
                      {pane.run.visits.map((v, i) => {
                        const rRisk = stationRiskMap.get(v.stationId)
                          || pane.run.coverage.all.find((r) => r.stationId === v.stationId)?.riskLabel
                          || "";
                        return (
                          <li key={`${pane.run.runId}-${i}`}>
                            <div>
                              <span className="jr-compare-step-time">{v.kind === "choice" ? v.selection.timeLabel : v.timeLabel}</span>
                              {rRisk && <span className="jr-compare-step-risk">{rRisk}</span>}
                            </div>
                            <strong>{v.kind === "choice" ? v.selection.optionLabel : (isEn ? "Read only" : "只读参考")}</strong>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
