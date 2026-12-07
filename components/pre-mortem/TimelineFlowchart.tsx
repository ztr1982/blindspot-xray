"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CheckupBranchChoice } from "./checkup-schema";
import type {
  ChipKey,
  ChipLevel,
  CompletedRunRecord,
  JourneyBundle,
  JourneyCompletion,
  StationVisit,
  TrajectoryChips,
} from "./journey-schema";
import { displaySelectionLabel } from "./journey-schema";
import { deriveInitialJourneyContext, resolveStationCopy } from "./journey-engine";

export interface TimelineFlowchartProps {
  bundle: JourneyBundle | null;
  completion: JourneyCompletion;
  completedRuns: readonly CompletedRunRecord[];
  isEn: boolean;
  onJumpToNode?: (targetStationId: string, runRecord: CompletedRunRecord) => void;
  alternateBranch?: CheckupBranchChoice | null;
  otherBranches?: readonly CheckupBranchChoice[];
  onSwitchMainBranch?: (targetBranch: CheckupBranchChoice) => void;
}

interface FlowNodeItem {
  id: string;
  layer: number;
  col: number;
  row: number;
  timeLabel: string;
  branchTag: string | null;
  riskLabel: string;
}

interface GraphEdge {
  id: string;
  fromId: string;
  toId: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  isCrossTrack: boolean;
  optionLabels: string[];
  inCurrent: boolean;
  currentChoiceLabel: string | null;
  inOtherRun: boolean;
  otherChoiceLabels: string[];
}

interface SvgRenderedEdge extends GraphEdge {
  d: string;
  mx: number;
  my: number;
}

type UnseenReachHint =
  | {
      kind: "fork";
      parentId: string;
      parentTimeLabel: string;
      parentChosenLabel: string;
      triggerLabels: string[];
      isCross: boolean;
      run: CompletedRunRecord;
    }
  | {
      kind: "switch-entry";
      branch: CheckupBranchChoice;
    };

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

function isSecondaryBranchId(id: string): boolean {
  return /-s\d+[b-d]$/i.test(id) || /^live-alt-/i.test(id) || /-alt\d*$/i.test(id);
}

function buildSvgCurve(
  fromRect: DOMRect,
  toRect: DOMRect,
  canvasRect: DOMRect,
  scaleX: number,
  scaleY: number,
  fromRow: number,
  toRow: number,
  hasMultipleOut: boolean,
): { d: string; mx: number; my: number } {
  const portDelta = fromRow === toRow ? 0 : toRow > fromRow ? 8 : -8;
  const x1 = (fromRect.right - canvasRect.left) * scaleX;
  const y1 =
    (fromRect.top + fromRect.height / 2 - canvasRect.top) * scaleY +
    (hasMultipleOut ? portDelta : 0);
  const x2 = (toRect.left - canvasRect.left) * scaleX - 5;
  const y2 = (toRect.top + toRect.height / 2 - canvasRect.top) * scaleY - portDelta * 0.7;

  const span = Math.max(24, x2 - x1);
  const cx1 = x1 + span * 0.48;
  const cx2 = x2 - span * 0.48;
  const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return { d, mx, my };
}

export function TimelineFlowchart({
  bundle,
  completion,
  completedRuns,
  isEn,
  onJumpToNode,
  alternateBranch,
  otherBranches,
  onSwitchMainBranch,
}: TimelineFlowchartProps) {
  const candidateOtherBranches = useMemo<readonly CheckupBranchChoice[]>(() => {
    if (otherBranches && otherBranches.length > 0) return otherBranches;
    return alternateBranch ? [alternateBranch] : [];
  }, [otherBranches, alternateBranch]);
  const [flowOpen, setFlowOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareRunId, setCompareRunId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [svgSize, setSvgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [svgEdges, setSvgEdges] = useState<SvgRenderedEdge[]>([]);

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
            label: v.kind === "choice" ? displaySelectionLabel(v.selection) : (isEn ? "Read" : "已阅"),
          });
        }
      }
    }
    return map;
  }, [completedRuns, isEn]);

  const currentRunRecord = useMemo(() => {
    return (
      completedRuns.find(
        (r) =>
          r.runPathStationIds.join("|") === currentRunPath.join("|") &&
          r.visits.map((v) => (v.kind === "choice" ? v.selection.optionId : "r")).join(",") ===
            completion.visits.map((v) => (v.kind === "choice" ? v.selection.optionId : "r")).join(","),
      ) ||
      completedRuns[completedRuns.length - 1] ||
      null
    );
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

  const { columns, stationPosMap } = useMemo(() => {
    const allStations = bundle?.stations || [];
    const posMap = new Map<string, FlowNodeItem>();
    if (allStations.length === 0) {
      const fallbackCols = completion.visits.map((v, idx) => {
        const item: FlowNodeItem = {
          id: v.stationId,
          layer: idx + 1,
          col: idx,
          row: 0,
          timeLabel: v.kind === "choice" ? v.selection.timeLabel : v.timeLabel,
          branchTag: null,
          riskLabel: completion.coverage.all.find((r) => r.stationId === v.stationId)?.riskLabel || "",
        };
        posMap.set(item.id, item);
        return [item];
      });
      return { columns: fallbackCols, stationPosMap: posMap };
    }

    const grouped = new Map<number, typeof allStations>();
    allStations.forEach((st, idx) => {
      const layer = st.layer ?? (bundle?.topology === "dag" ? Math.min(3, Math.floor(idx / 2) + 1) : idx + 1);
      const list = grouped.get(layer) || [];
      grouped.set(layer, [...list, st]);
    });

    const sortedLayers = [...grouped.entries()].sort((a, b) => a[0] - b[0]);
    const initialFlags = bundle ? deriveInitialJourneyContext(bundle, completion.firstPart).flags : [];
    const builtCols: FlowNodeItem[][] = sortedLayers.map(([layer, rawItems], colIdx) => {
      const ordered = [...rawItems].sort((a, b) => {
        const secA = isSecondaryBranchId(a.id) ? 1 : 0;
        const secB = isSecondaryBranchId(b.id) ? 1 : 0;
        return secA - secB;
      });
      return ordered.map((st, rowIdx) => {
        const copy = resolveStationCopy(st, initialFlags);
        const node: FlowNodeItem = {
          id: st.id,
          layer,
          col: colIdx,
          row: rowIdx,
          timeLabel: st.timeLabel,
          branchTag: st.branchTag || null,
          riskLabel: copy.riskLabel,
        };
        posMap.set(node.id, node);
        return node;
      });
    });

    return { columns: builtCols, stationPosMap: posMap };
  }, [bundle, completion.visits, completion.coverage.all]);

  const { edges, outgoingCurrentMap, incomingCurrentMap, outgoingCountByNode, reachHintMap } = useMemo(() => {
    const edgeMap = new Map<string, GraphEdge>();
    const addEdge = (fromId: string, toId: string, label?: string): GraphEdge | null => {
      const fromPos = stationPosMap.get(fromId);
      const toPos = stationPosMap.get(toId);
      if (!fromPos || !toPos || toPos.col <= fromPos.col) return null;
      const key = `${fromId}->${toId}`;
      let existing = edgeMap.get(key);
      if (!existing) {
        existing = {
          id: key,
          fromId,
          toId,
          fromCol: fromPos.col,
          fromRow: fromPos.row,
          toCol: toPos.col,
          toRow: toPos.row,
          isCrossTrack: fromPos.row !== toPos.row,
          optionLabels: [],
          inCurrent: false,
          currentChoiceLabel: null,
          inOtherRun: false,
          otherChoiceLabels: [],
        };
        edgeMap.set(key, existing);
      }
      if (label && !existing.optionLabels.includes(label)) {
        existing.optionLabels.push(label);
      }
      return existing;
    };

    for (const st of bundle?.stations || []) {
      if (st.mode === "choice") {
        for (const opt of st.options) {
          const targets: string[] = [];
          if (opt.nextStationId) targets.push(opt.nextStationId);
          for (const cond of opt.conditionalNext || []) {
            if (cond.nextStationId && !targets.includes(cond.nextStationId)) {
              targets.push(cond.nextStationId);
            }
          }
          for (const targetId of targets) {
            addEdge(st.id, targetId, opt.label);
          }
        }
      } else if (st.nextStationId) {
        addEdge(st.id, st.nextStationId);
      }
    }

    const markVisits = (visits: readonly StationVisit[], isCurrentRun: boolean) => {
      for (let i = 0; i < visits.length - 1; i++) {
        const fromV = visits[i];
        const toV = visits[i + 1];
        const label = fromV.kind === "choice" ? displaySelectionLabel(fromV.selection) : undefined;
        const edge = addEdge(fromV.stationId, toV.stationId, label);
        if (!edge) continue;
        if (isCurrentRun) {
          edge.inCurrent = true;
          edge.currentChoiceLabel = label || (isEn ? "Continued" : "推进");
        } else {
          edge.inOtherRun = true;
          if (label && !edge.otherChoiceLabels.includes(label)) {
            edge.otherChoiceLabels.push(label);
          }
        }
      }
    };

    for (const run of otherRuns) {
      markVisits(run.visits, false);
    }
    markVisits(completion.visits, true);

    const allEdges = [...edgeMap.values()];
    const outCurrent = new Map<string, GraphEdge>();
    const inCurrent = new Map<string, GraphEdge>();
    const outCounts = new Map<string, number>();

    for (const e of allEdges) {
      outCounts.set(e.fromId, (outCounts.get(e.fromId) || 0) + 1);
      if (e.inCurrent) {
        outCurrent.set(e.fromId, e);
        inCurrent.set(e.toId, e);
      }
    }

    const alternateEntryBranchMap = new Map<string, CheckupBranchChoice>();
    for (const rule of bundle?.entryRules || []) {
      for (const b of candidateOtherBranches) {
        if (rule.branches?.includes(b.id) && !alternateEntryBranchMap.has(rule.entryStationId)) {
          alternateEntryBranchMap.set(rule.entryStationId, b);
        }
      }
    }

    const hints = new Map<string, UnseenReachHint>();
    for (const [nodeId, node] of stationPosMap.entries()) {
      const inCurr = currentPathSet.has(nodeId);
      const hist = historicalVisited.get(nodeId);
      if (inCurr || hist) continue;

      const parentEdges = allEdges.filter(
        (e) => e.toId === nodeId && (currentPathSet.has(e.fromId) || historicalVisited.has(e.fromId)),
      );
      parentEdges.sort((a, b) => (currentPathSet.has(b.fromId) ? 1 : 0) - (currentPathSet.has(a.fromId) ? 1 : 0));

      const bestParentEdge = parentEdges[0];
      if (bestParentEdge && bestParentEdge.optionLabels.length > 0) {
        const parentNode = stationPosMap.get(bestParentEdge.fromId);
        const parentVisit = completion.visits.find((v) => v.stationId === bestParentEdge.fromId);
        const parentHist = historicalVisited.get(bestParentEdge.fromId);
        const parentRun = parentVisit && currentRunRecord ? currentRunRecord : parentHist?.run || currentRunRecord;
        if (parentNode && parentRun) {
          hints.set(nodeId, {
            kind: "fork",
            parentId: bestParentEdge.fromId,
            parentTimeLabel: parentNode.timeLabel,
            parentChosenLabel:
              parentVisit
                ? parentVisit.kind === "choice"
                  ? displaySelectionLabel(parentVisit.selection)
                  : (isEn ? "Read" : "已阅")
                : parentHist?.label || "",
            triggerLabels: bestParentEdge.optionLabels,
            isCross: bestParentEdge.isCrossTrack,
            run: parentRun,
          });
          continue;
        }
      }

      if (node.col === 0) {
        const mappedBranch =
          alternateEntryBranchMap.get(nodeId) ??
          (isSecondaryBranchId(nodeId) ? candidateOtherBranches[0] : undefined);
        if (mappedBranch) {
          hints.set(nodeId, { kind: "switch-entry", branch: mappedBranch });
        }
      }
    }

    return {
      edges: allEdges,
      outgoingCurrentMap: outCurrent,
      incomingCurrentMap: inCurrent,
      outgoingCountByNode: outCounts,
      reachHintMap: hints,
    };
  }, [
    stationPosMap,
    bundle,
    otherRuns,
    completion.visits,
    isEn,
    candidateOtherBranches,
    currentPathSet,
    historicalVisited,
    currentRunRecord,
  ]);

  const measureEdges = useCallback(() => {
    const canvasEl = canvasRef.current;
    if (!flowOpen || !canvasEl) return;
    const canvasRect = canvasEl.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;
    const w = canvasEl.clientWidth || canvasRect.width;
    const h = canvasEl.clientHeight || canvasRect.height;
    const scaleX = w / canvasRect.width;
    const scaleY = h / canvasRect.height;

    const nextEdges: SvgRenderedEdge[] = [];
    for (const edge of edges) {
      const fromEl = nodeRefs.current[edge.fromId];
      const toEl = nodeRefs.current[edge.toId];
      if (!fromEl || !toEl) continue;
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      if (toRect.left <= fromRect.right) continue;
      const geom = buildSvgCurve(
        fromRect,
        toRect,
        canvasRect,
        scaleX,
        scaleY,
        edge.fromRow,
        edge.toRow,
        (outgoingCountByNode.get(edge.fromId) || 1) > 1,
      );
      nextEdges.push({ ...edge, ...geom });
    }
    setSvgSize({ w, h });
    setSvgEdges(nextEdges);
  }, [flowOpen, edges, outgoingCountByNode]);

  useLayoutEffect(() => {
    if (!flowOpen) return;
    measureEdges();
    const rafId = window.requestAnimationFrame(measureEdges);
    return () => window.cancelAnimationFrame(rafId);
  }, [flowOpen, measureEdges, columns, selectedNodeId, compareOpen]);

  useEffect(() => {
    if (!flowOpen || typeof window === "undefined") return;
    const canvasEl = canvasRef.current;
    let observer: ResizeObserver | null = null;
    if (canvasEl && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measureEdges());
      observer.observe(canvasEl);
    }
    window.addEventListener("resize", measureEdges);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measureEdges);
    };
  }, [flowOpen, measureEdges]);

  const stationRiskMap = useMemo(() => {
    const map = new Map<string, string>();
    const initialFlags = bundle ? deriveInitialJourneyContext(bundle, completion.firstPart).flags : [];
    for (const st of bundle?.stations || []) {
      map.set(st.id, resolveStationCopy(st, initialFlags).riskLabel);
    }
    return map;
  }, [bundle, completion.firstPart]);

  const selectedVisitInfo = useMemo(() => {
    if (!selectedNodeId) return null;
    const currentVisit = completion.visits.find((v) => v.stationId === selectedNodeId);
    if (currentVisit && currentRunRecord) {
      return {
        kind: "visited" as const,
        run: currentRunRecord,
        optionLabel: currentVisit.kind === "choice" ? displaySelectionLabel(currentVisit.selection) : (isEn ? "Read" : "已阅"),
        timeLabel: currentVisit.kind === "choice" ? currentVisit.selection.timeLabel : currentVisit.timeLabel,
        snap: currentRunRecord.nodeSnapshots[selectedNodeId],
      };
    }
    const hist = historicalVisited.get(selectedNodeId);
    if (hist) {
      const hitVisit = hist.run.visits.find((v) => v.stationId === selectedNodeId);
      return {
        kind: "visited" as const,
        run: hist.run,
        optionLabel: hist.label,
        timeLabel: hitVisit ? (hitVisit.kind === "choice" ? hitVisit.selection.timeLabel : hitVisit.timeLabel) : "",
        snap: hist.run.nodeSnapshots[selectedNodeId],
      };
    }
    const hint = reachHintMap.get(selectedNodeId);
    const nodeMeta = stationPosMap.get(selectedNodeId);
    if (hint && nodeMeta) {
      return {
        kind: "unvisited" as const,
        timeLabel: nodeMeta.timeLabel,
        hint,
      };
    }
    return null;
  }, [selectedNodeId, completion.visits, currentRunRecord, historicalVisited, isEn, reachHintMap, stationPosMap]);

  const sortedSvgEdges = useMemo(() => {
    const focusId = hoveredNodeId || selectedNodeId;
    return [...svgEdges].sort((a, b) => {
      const rank = (e: SvgRenderedEdge) => {
        if (e.inCurrent) return 4;
        if (focusId && (e.fromId === focusId || e.toId === focusId)) return 3;
        if (e.inOtherRun) return 2;
        return 1;
      };
      return rank(a) - rank(b);
    });
  }, [svgEdges, hoveredNodeId, selectedNodeId]);

  const hasCrossMoveInCurrent = useMemo(
    () => edges.some((e) => e.inCurrent && e.isCrossTrack),
    [edges],
  );

  const focusNodeId = hoveredNodeId || selectedNodeId;

  return (
    <section
      className="jr-flow"
      data-collapsed={!flowOpen ? "true" : "false"}
      aria-label={isEn ? "Decision branching timeline" : "时间线分支切换与回溯"}
    >
      <div className="jr-flow-head" data-summary-tour="flowchart">
        <div>
          <p className="jr-flow-eyebrow">{isEn ? "TIMELINE SWITCHER & BACKTRACK" : "时间线分支切换与回溯"}</p>
          <p className="jr-flow-sub">
            {flowOpen
              ? (isEn
                  ? "Solid blue arrows trace your chosen turns across time; dashed forks show where other directions split off."
                  : "亮蓝实线标出你在每个时间点做出的选择与转向；虚线分叉展现当时还能拐往哪一条路。")
              : (isEn
                  ? "Expand to see how choices at each stage steered your path, rewind any fork, or compare routes."
                  : "展开查看你在各时间点的不同选择与转向轨迹，点击任意节点回溯改选或切换支线。")}
          </p>
        </div>
        <div className="jr-flow-head-actions">
          {flowOpen && candidateOtherBranches.length > 0 && onSwitchMainBranch && candidateOtherBranches.map((branch) => {
            const walked = completedRuns.some((r) => r.chosenBranch === branch.id);
            return (
              <button
                key={branch.id}
                type="button"
                className="jr-btn jr-btn-primary jr-flow-compare-toggle"
                data-switch-branch={branch.id}
                onClick={() => onSwitchMainBranch(branch)}
              >
                {isEn
                  ? `${walked ? "Revisit" : (candidateOtherBranches.length > 1 ? "Switch path" : "Try the other road")}: ${branch.label}`
                  : `${walked ? "重走对照" : (candidateOtherBranches.length > 1 ? "换看路线" : "换走另一大方向")}：${branch.label}`}
              </button>
            );
          })}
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
          {/* ① 你的时间点选择轨迹条：按时间序串联起「起手方向 → 各阶段动作 → 是否跨线转向」 */}
          <div className="jr-flow-trail-wrap">
            <div className="jr-flow-trail-top">
              <span className="jr-flow-trail-title">
                {isEn ? "YOUR CHOICES OVER TIME" : "你在各时间点的方向轨迹"}
                {hasCrossMoveInCurrent && (
                  <em className="jr-flow-cross-note">
                    {isEn ? " · Cross-track pivot taken" : " · 本轮发生跨支线转向"}
                  </em>
                )}
              </span>
              <div className="jr-flow-legend" aria-hidden="true">
                <span className="jr-flow-legend-item" data-kind="current">
                  <i />
                  {isEn ? "Your path" : "本轮真实走向"}
                </span>
                {otherRuns.length > 0 && (
                  <span className="jr-flow-legend-item" data-kind="seen">
                    <i />
                    {isEn ? "Past run" : "曾走支线"}
                  </span>
                )}
                <span className="jr-flow-legend-item" data-kind="potential">
                  <i />
                  {isEn ? "Other forks" : "可选分叉"}
                </span>
              </div>
            </div>

            <div className="jr-flow-trail" role="list" aria-label={isEn ? "Chronological decision path" : "按时间点展开的选择序列"}>
              {completion.firstPart.chosenBranchLabel && (
                <>
                  <div className="jr-flow-trail-step" data-kind="entry" role="listitem">
                    <span className="jr-flow-trail-stage">{isEn ? "Start" : "起点"}</span>
                    <strong className="jr-flow-trail-choice">{completion.firstPart.chosenBranchLabel}</strong>
                  </div>
                  <span className="jr-flow-trail-arrow" aria-hidden="true">→</span>
                </>
              )}

              {completion.visits.map((v, idx) => {
                const timeLabel = v.kind === "choice" ? v.selection.timeLabel : v.timeLabel;
                const actionLabel = v.kind === "choice" ? displaySelectionLabel(v.selection) : (isEn ? "Read only" : "只读过渡");
                const outEdge = outgoingCurrentMap.get(v.stationId);
                const nextVisit = completion.visits[idx + 1];
                const crossedNext = Boolean(outEdge?.isCrossTrack);
                const selected = selectedNodeId === v.stationId;
                return (
                  <React.Fragment key={`trail-${v.stationId}-${idx}`}>
                    <button
                      type="button"
                      className="jr-flow-trail-step"
                      data-kind="node"
                      data-selected={selected ? "true" : "false"}
                      onMouseEnter={() => setHoveredNodeId(v.stationId)}
                      onMouseLeave={() => setHoveredNodeId((prev) => (prev === v.stationId ? null : prev))}
                      onClick={() => setSelectedNodeId((prev) => (prev === v.stationId ? null : v.stationId))}
                    >
                      <span className="jr-flow-trail-stage">
                        {isEn ? `T${idx + 1} · ${timeLabel}` : `节点 ${idx + 1} · ${timeLabel}`}
                      </span>
                      <strong className="jr-flow-trail-choice">
                        {isEn ? `Picked: ${actionLabel}` : `选：${actionLabel}`}
                      </strong>
                    </button>
                    {nextVisit && (
                      <span
                        className="jr-flow-trail-arrow"
                        data-cross={crossedNext ? "true" : "false"}
                        aria-hidden="true"
                      >
                        {crossedNext ? (isEn ? "↗ Pivot" : "↗ 跨线转向") : "→"}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* ② 带真实有向贝塞尔分叉连线的分支画布 */}
          <div className="jr-flow-canvas" ref={canvasRef}>
            {svgSize.w > 0 && svgSize.h > 0 && sortedSvgEdges.length > 0 && (
              <svg
                className="jr-flow-svg"
                width={svgSize.w}
                height={svgSize.h}
                viewBox={`0 0 ${svgSize.w} ${svgSize.h}`}
                aria-hidden="true"
              >
                <defs>
                  <marker id="jr-arrow-current" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" className="jr-flow-marker-current" />
                  </marker>
                  <marker id="jr-arrow-seen" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" className="jr-flow-marker-seen" />
                  </marker>
                  <marker id="jr-arrow-hover" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" className="jr-flow-marker-hover" />
                  </marker>
                </defs>

                {sortedSvgEdges.map((edge) => {
                  const relatedToFocus = Boolean(
                    focusNodeId && (edge.fromId === focusNodeId || edge.toId === focusNodeId),
                  );
                  const kind = edge.inCurrent
                    ? "current"
                    : relatedToFocus
                      ? "hover"
                      : edge.inOtherRun
                        ? "seen"
                        : "potential";
                  const markerUrl =
                    kind === "current"
                      ? "url(#jr-arrow-current)"
                      : kind === "hover"
                        ? "url(#jr-arrow-hover)"
                        : kind === "seen"
                          ? "url(#jr-arrow-seen)"
                          : undefined;
                  return (
                    <g key={edge.id} className="jr-flow-edge-group" data-edge-kind={kind} data-cross={edge.isCrossTrack ? "true" : "false"}>
                      {kind === "current" && (
                        <path className="jr-flow-edge-glow" d={edge.d} />
                      )}
                      <path
                        className="jr-flow-edge-path"
                        d={edge.d}
                        markerEnd={markerUrl}
                      />
                      {(kind === "current" || kind === "hover") && (
                        <circle
                          className="jr-flow-edge-dot"
                          cx={edge.mx}
                          cy={edge.my}
                          r={edge.isCrossTrack ? 5.2 : 4}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            <div
              className="jr-flow-grid"
              style={{ "--jr-flow-cols": Math.max(1, columns.length) } as React.CSSProperties}
            >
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
                      const hovered = hoveredNodeId === node.id;
                      const currentVisit = completion.visits.find((v) => v.stationId === node.id);
                      const pickedLabel = currentVisit
                        ? (currentVisit.kind === "choice" ? displaySelectionLabel(currentVisit.selection) : (isEn ? "Read" : "已阅"))
                        : hist?.label;

                      const incomingEdge = inCurrent ? incomingCurrentMap.get(node.id) : undefined;
                      const incomingFromNode = incomingEdge ? stationPosMap.get(incomingEdge.fromId) : undefined;
                      const outgoingEdge = inCurrent ? outgoingCurrentMap.get(node.id) : undefined;
                      const outgoingToNode = outgoingEdge ? stationPosMap.get(outgoingEdge.toId) : undefined;
                      const reachHint = !visited ? reachHintMap.get(node.id) : undefined;
                      const canClick = Boolean(
                        (visited && onJumpToNode) ||
                          (reachHint?.kind === "fork" && onJumpToNode) ||
                          (reachHint?.kind === "switch-entry" && onSwitchMainBranch),
                      );
                      const highlightedByPeer = Boolean(
                        focusNodeId &&
                          focusNodeId !== node.id &&
                          edges.some(
                            (e) =>
                              (e.fromId === focusNodeId && e.toId === node.id) ||
                              (e.toId === focusNodeId && e.fromId === node.id),
                          ),
                      );

                      return (
                        <button
                          key={node.id}
                          ref={(el) => {
                            nodeRefs.current[node.id] = el;
                          }}
                          type="button"
                          disabled={!canClick}
                          data-state={inCurrent ? "current" : visited ? "seen" : reachHint ? "reachable" : "unseen"}
                          data-selected={selected ? "true" : "false"}
                          data-hovered={hovered ? "true" : "false"}
                          data-peer-lit={highlightedByPeer ? "true" : "false"}
                          className="jr-flow-node"
                          onMouseEnter={() => setHoveredNodeId(node.id)}
                          onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
                          onClick={() => {
                            if (!canClick) return;
                            setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                          }}
                        >
                          <span className="jr-flow-node-top">
                            <span className="jr-flow-node-time">{node.timeLabel}</span>
                            <span className="jr-flow-node-badge">
                              {inCurrent
                                ? (isEn ? "This run" : "本轮所选")
                                : visited
                                  ? (isEn ? "Walked" : "曾走过")
                                  : reachHint?.kind === "fork"
                                    ? (isEn ? "Forkable" : "可拐入")
                                    : reachHint?.kind === "switch-entry"
                                      ? (isEn ? "Alt start" : "另一起点")
                                      : (isEn ? "Untried" : "未走")}
                            </span>
                          </span>

                          {node.branchTag && <span className="jr-flow-node-tag">{node.branchTag}</span>}

                          {incomingEdge && incomingFromNode && (
                            <span className="jr-flow-origin-pill" data-cross={incomingEdge.isCrossTrack ? "true" : "false"}>
                              {incomingEdge.isCrossTrack
                                ? (isEn
                                    ? `↳ Pivoted here from "${incomingEdge.currentChoiceLabel || incomingFromNode.timeLabel}"`
                                    : `↳ 从「${incomingFromNode.timeLabel}」选「${incomingEdge.currentChoiceLabel}」跨线拐入`)
                                : (isEn
                                    ? `← After "${incomingEdge.currentChoiceLabel || incomingFromNode.timeLabel}"`
                                    : `← 接续「${incomingEdge.currentChoiceLabel}」进入`)}
                            </span>
                          )}

                          {node.riskLabel && (
                            <span className="jr-flow-node-risk jr-flow-node-hazard">
                              {isEn ? `Risk: ${node.riskLabel}` : `风险：${node.riskLabel}`}
                            </span>
                          )}

                          {visited ? (
                            <span className="jr-flow-choice-box" data-cross={outgoingEdge?.isCrossTrack ? "true" : "false"}>
                              <span className="jr-flow-choice-k">
                                {inCurrent
                                  ? (isEn ? "Chosen here" : "在此选择了")
                                  : (isEn ? "Walked choice" : "曾选应对")}
                              </span>
                              <strong className="jr-flow-choice-v">{pickedLabel}</strong>
                              {inCurrent && (
                                <span className="jr-flow-choice-dest">
                                  {outgoingEdge && outgoingToNode
                                    ? outgoingEdge.isCrossTrack
                                      ? (isEn ? `↘ Switched track → ${outgoingToNode.timeLabel}` : `↘ 转入另一路：${outgoingToNode.timeLabel}`)
                                      : (isEn ? `→ Led to ${outgoingToNode.timeLabel}` : `→ 通向：${outgoingToNode.timeLabel}`)
                                    : (isEn ? "✦ Reached ending" : "✦ 收口进入本轮结局")}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="jr-flow-choice-box jr-flow-choice-unseen">
                              {reachHint?.kind === "fork" ? (
                                <>
                                  <span className="jr-flow-choice-k">
                                    {reachHint.isCross
                                      ? (isEn ? `Cross-over from ${reachHint.parentTimeLabel}` : `可从「${reachHint.parentTimeLabel}」改选拐入`)
                                      : (isEn ? `Reachable from ${reachHint.parentTimeLabel}` : `可从「${reachHint.parentTimeLabel}」转向至此`)}
                                  </span>
                                  <strong className="jr-flow-choice-v">
                                    {reachHint.triggerLabels.join(isEn ? " / " : " / ")}
                                  </strong>
                                </>
                              ) : reachHint?.kind === "switch-entry" ? (
                                <>
                                  <span className="jr-flow-choice-k">
                                    {isEn ? "Switch starting road" : "切分另一初始大方向"}
                                  </span>
                                  <strong className="jr-flow-choice-v">{reachHint.branch.label}</strong>
                                </>
                              ) : (
                                <span className="jr-flow-choice-k">
                                  {node.col === 0
                                    ? (isEn ? "Alternate opening road" : "另一初始大方向起点")
                                    : (isEn
                                        ? "Switch to the earlier branch at the upstream fork to reach here"
                                        : "沿上一阶段对应支线转向即可走到这里")}
                                </span>
                              )}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedVisitInfo && (
            <div className="jr-flow-jumpbar" role="region" aria-live="polite">
              {selectedVisitInfo.kind === "visited" && onJumpToNode ? (
                <>
                  <div className="jr-flow-jump-meta">
                    <p className="jr-flow-jump-title">
                      {selectedVisitInfo.timeLabel} · {isEn ? "Selected direction:" : "当时选择了："}
                      <strong>{selectedVisitInfo.optionLabel}</strong>
                    </p>
                    {selectedVisitInfo.snap && (
                      <p className="jr-flow-jump-chips">
                        {isEn ? "Margins right before this turn: " : "站在这一时间点时的余地："}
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
                      {isEn ? "Rewind here & try another choice →" : "退回这一时间点重选方向 →"}
                    </button>
                    <button
                      type="button"
                      className="jr-btn jr-btn-text"
                      onClick={() => setSelectedNodeId(null)}
                    >
                      {isEn ? "Close" : "取消"}
                    </button>
                  </div>
                </>
              ) : selectedVisitInfo.kind === "unvisited" ? (
                <>
                  <div className="jr-flow-jump-meta">
                    {selectedVisitInfo.hint.kind === "fork" ? (
                      <>
                        <p className="jr-flow-jump-title">
                          {isEn
                            ? `To reach "${selectedVisitInfo.timeLabel}": rewind to "${selectedVisitInfo.hint.parentTimeLabel}"`
                            : `想改走「${selectedVisitInfo.timeLabel}」？你在「${selectedVisitInfo.hint.parentTimeLabel}」选了「${selectedVisitInfo.hint.parentChosenLabel}」`}
                        </p>
                        <p className="jr-flow-jump-chips">
                          {isEn
                            ? `Pick "${selectedVisitInfo.hint.triggerLabels.join(" / ")}" instead to switch onto this path.`
                            : `回到那一站改为「${selectedVisitInfo.hint.triggerLabels.join(" / ")}」，就会转入这条支线。`}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="jr-flow-jump-title">
                          {isEn
                            ? `"${selectedVisitInfo.timeLabel}" starts from the other opening direction`
                            : `「${selectedVisitInfo.timeLabel}」属于另一大方向起点`}
                        </p>
                        <p className="jr-flow-jump-chips">
                          {selectedVisitInfo.hint.branch.label}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="jr-flow-jump-actions">
                    {selectedVisitInfo.hint.kind === "fork" && onJumpToNode ? (
                      <button
                        type="button"
                        className="jr-btn jr-btn-primary jr-flow-jump-btn"
                        onClick={() =>
                          onJumpToNode(
                            selectedVisitInfo.hint.kind === "fork" ? selectedVisitInfo.hint.parentId : "",
                            selectedVisitInfo.hint.kind === "fork" ? selectedVisitInfo.hint.run : currentRunRecord!,
                          )
                        }
                      >
                        {isEn
                          ? `Rewind to "${selectedVisitInfo.hint.parentTimeLabel}" →`
                          : `回到「${selectedVisitInfo.hint.parentTimeLabel}」重选 →`}
                      </button>
                    ) : selectedVisitInfo.hint.kind === "switch-entry" && onSwitchMainBranch ? (
                      <button
                        type="button"
                        className="jr-btn jr-btn-primary jr-flow-jump-btn"
                        onClick={() =>
                          onSwitchMainBranch(
                            selectedVisitInfo.hint.kind === "switch-entry"
                              ? selectedVisitInfo.hint.branch
                              : alternateBranch!,
                          )
                        }
                      >
                        {isEn
                          ? `Switch to ${selectedVisitInfo.hint.branch.label} →`
                          : `切换至此起点：${selectedVisitInfo.hint.branch.label} →`}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="jr-btn jr-btn-text"
                      onClick={() => setSelectedNodeId(null)}
                    >
                      {isEn ? "Close" : "取消"}
                    </button>
                  </div>
                </>
              ) : null}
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
                        const rRisk =
                          stationRiskMap.get(v.stationId) ||
                          pane.run.coverage.all.find((r) => r.stationId === v.stationId)?.riskLabel ||
                          "";
                        return (
                          <li key={`${pane.run.runId}-${i}`}>
                            <div>
                              <span className="jr-compare-step-time">{v.kind === "choice" ? v.selection.timeLabel : v.timeLabel}</span>
                              {rRisk && <span className="jr-compare-step-risk">{rRisk}</span>}
                            </div>
                            <strong>{v.kind === "choice" ? displaySelectionLabel(v.selection) : (isEn ? "Read only" : "只读参考")}</strong>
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
