"use client";

import React, { useMemo, useState } from "react";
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
}: TimelineFlowchartProps) {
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

  const unlockedEndingIds = useMemo(() => {
    const set = new Set<string>();
    for (const run of completedRuns) if (run.endingId) set.add(run.endingId);
    if (completion.outcomeSlice?.id) set.add(completion.outcomeSlice.id);
    return set;
  }, [completedRuns, completion.outcomeSlice]);

  // 将所有站按 layer (1 / 2 / 3) 分列排布，确保线性包与钻石图谱都能清晰渲染
  const columns = useMemo(() => {
    const allStations = bundle?.stations || [];
    if (allStations.length === 0) {
      return [
        completion.visits.map((v, idx) => ({
          id: v.stationId,
          layer: idx + 1,
          timeLabel: v.kind === "choice" ? v.selection.timeLabel : v.timeLabel,
          branchTag: null,
          riskLabel: "",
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
  }, [bundle, completion.visits]);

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

  const totalEndings = bundle?.endings?.length || 0;

  return (
    <section className="jr-flow" aria-label={isEn ? "Decision branching timeline" : "决策岔路时间线"}>
      <div className="jr-flow-head">
        <div>
          <p className="jr-flow-eyebrow">{isEn ? "DECISION TIMELINE" : "决策岔路时间线"}</p>
          <p className="jr-flow-sub">
            {isEn
              ? "Click any walked stop to jump back and try another turn."
              : "亮线为本轮走过的路径；点击任意历史节点，可直接回到那一刻改走另一条岔路。"}
          </p>
        </div>
        {otherRuns.length > 0 && (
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
      </div>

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
                    <span className="jr-flow-node-risk">
                      {visited
                        ? (pickedLabel ? `${isEn ? "Picked: " : "选择："}${pickedLabel}` : node.riskLabel)
                        : (isEn ? "Branch waiting to be walked" : "另一条未走过的支线")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {bundle?.endings && bundle.endings.length > 0 && (
          <div className="jr-flow-col jr-flow-col-endings">
            <p className="jr-flow-col-label">
              {isEn
                ? `Possible outcomes (${unlockedEndingIds.size}/${totalEndings})`
                : `可能走向 (${unlockedEndingIds.size}/${totalEndings})`}
            </p>
            <div className="jr-flow-nodes">
              {bundle.endings.map((ending) => {
                const isCurrent = completion.outcomeSlice?.id === ending.id;
                const isUnlocked = unlockedEndingIds.has(ending.id);
                return (
                  <div
                    key={ending.id}
                    className="jr-flow-ending-node"
                    data-state={isCurrent ? "current" : isUnlocked ? "seen" : "unseen"}
                  >
                    <span className="jr-flow-node-tag">
                      {isUnlocked ? ending.tag : (isEn ? "Unexplored path" : "尚未模拟的走向")}
                    </span>
                    <span className="jr-flow-ending-title">
                      {isUnlocked ? ending.title : (isEn ? "Try another turn to see this path" : "换个抉择试试另一条可能")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {selectedVisitInfo && onJumpToNode && (
        <div className="jr-flow-jumpbar" role="region" aria-live="polite">
          <div className="jr-flow-jump-meta">
            <p className="jr-flow-jump-title">
              {selectedVisitInfo.timeLabel} · {isEn ? "Earlier choice:" : "当时选择："}<strong>{selectedVisitInfo.optionLabel}</strong>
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
              {isEn ? "Jump here & pick another way →" : "回到这一站改选另一条路 →"}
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
            <p className="jr-compare-title">{isEn ? "Parallel Timeline Compare" : "平行时间线左右对照"}</p>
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
                    {r.endingTag || `#${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="jr-compare-cols">
            {[
              { label: isEn ? "This walkthrough" : "本轮路线", run: currentRunRecord, isCurrent: true },
              { label: isEn ? "Earlier walkthrough" : "对照路线", run: selectedCompareRun, isCurrent: false },
            ].map((pane) => (
              <div className="jr-compare-pane" key={pane.run.runId + String(pane.isCurrent)} data-current={pane.isCurrent ? "true" : "false"}>
                <span className="jr-compare-badge">{pane.label} · {pane.run.endingTag}</span>
                <h4 className="jr-compare-ending">{pane.run.endingTitle}</h4>
                <p className="jr-compare-chips">{chipsBadgeText(pane.run.finalChips, family, isEn)}</p>
                <ul className="jr-compare-steps">
                  {pane.run.visits.map((v, i) => (
                    <li key={`${pane.run.runId}-${i}`}>
                      <span>{v.kind === "choice" ? v.selection.timeLabel : v.timeLabel}</span>
                      <strong>{v.kind === "choice" ? v.selection.optionLabel : (isEn ? "Read" : "只读")}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
