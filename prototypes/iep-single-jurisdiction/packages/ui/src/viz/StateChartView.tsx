"use client";

import "@xyflow/react/dist/style.css";

import { useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type FitViewOptions,
  type Node,
} from "@xyflow/react";
import { extractMachineGraph, type StateChartEdge } from "./lib/extractMachineGraph";
import { layoutWithElk, type LayoutedEdge } from "./lib/elk-layout";
import { placeEdgeLabels, type EdgeLabelState } from "./lib/edge-label-placement";
import {
  MACHINE_LABEL,
  MACHINE_LEGAL_ANCHOR,
  MACHINE_SUMMARY,
  XSTATE_MACHINE_BY_ID,
} from "@iep/domain/machines";
import { StateNode, type StateNodeData } from "./nodes/StateNode";
import { FinalStateNode, type FinalStateNodeData } from "./nodes/FinalStateNode";
import { CompoundNode, type CompoundNodeData } from "./nodes/CompoundNode";
import {
  StateChartEdge as StateChartEdgeComponent,
  type StateChartEdgeData,
} from "./edges/StateChartEdge";
import { THEME } from "./theme";
import type { StateChartSubject, TrajectoryStep } from "./types";

interface StateChartViewProps {
  subject: StateChartSubject;
}

const nodeTypes = {
  state: StateNode,
  final: FinalStateNode,
  compound: CompoundNode,
};

/**
 * A state node is "current" when the active leaf is it OR a descendant of it
 * — so the compound parent and the deepest active child both light up
 * (matches the Stately visualizer's ancestor-chain highlight).
 */
function isCurrentState(nodeId: string, currentState: string): boolean {
  return currentState === nodeId || currentState.startsWith(`${nodeId}.`);
}

const edgeTypes = {
  statechart: StateChartEdgeComponent,
};

export function StateChartView({ subject }: StateChartViewProps) {
  const machine = XSTATE_MACHINE_BY_ID[subject.machineId];
  if (!machine) {
    throw new Error(
      `StateChartView: machine "${subject.machineId}" is not xstate-backed and can't be rendered as a state chart.`,
    );
  }

  const { graph, visitedStates, visitedEdgeIds, latestEdgeId } = useMemo(() => {
    const graph = extractMachineGraph(machine);
    const visitedStates = new Set<string>([graph.initialState]);
    // Compound parents inherit the visited flag from any visited descendant
    // so the frame stays lit while a child substate has been entered.
    const parentById = new Map(
      graph.nodes
        .filter((n) => n.parentId)
        .map((n) => [n.id, n.parentId as string]),
    );
    const markVisited = (id: string) => {
      visitedStates.add(id);
      const parent = parentById.get(id);
      if (parent) markVisited(parent);
    };
    markVisited(graph.initialState);
    const visitedEdgeIds = new Set<string>();
    let latestEdgeId: string | undefined;
    for (const step of subject.trajectory) {
      markVisited(step.from);
      markVisited(step.to);
      const match = graph.edges.find(
        (e) => e.from === step.from && e.to === step.to && e.event === step.event,
      );
      if (match) {
        visitedEdgeIds.add(match.id);
        latestEdgeId = match.id;
      }
    }
    return { graph, visitedStates, visitedEdgeIds, latestEdgeId };
  }, [machine, subject.trajectory]);

  const [layouted, setLayouted] = useState<{
    nodes: Node[];
    edges: Edge[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void layoutWithElk(graph).then((result) => {
      if (cancelled) return;
      // Sort: compound parents before their children so React Flow paints the
      // frame underneath. Atomic top-level nodes can interleave freely.
      const depthOf = (id: string): number => {
        const node = result.nodes.find((m) => m.id === id);
        const parent = node?.data.parentId;
        return parent ? depthOf(parent) + 1 : 0;
      };
      const sortedNodes = [...result.nodes].sort(
        (a, b) => depthOf(a.id) - depthOf(b.id),
      );
      const flowNodes: Node[] = sortedNodes.map((n) => {
        const shared = {
          node: n.data,
          isCurrent: isCurrentState(n.id, subject.currentState),
          isVisited: visitedStates.has(n.id),
        };
        if (n.data.kind === "compound") {
          const data: CompoundNodeData = { ...shared, variant: "compound" };
          return {
            id: n.id,
            type: "compound",
            position: n.position,
            data: data as unknown as Record<string, unknown>,
            width: n.width,
            height: n.height,
            draggable: false,
            selectable: false,
            connectable: false,
            zIndex: 0,
          };
        }
        if (n.data.kind === "final") {
          const data: FinalStateNodeData = { ...shared };
          return {
            id: n.id,
            type: "final",
            position: n.position,
            data: data as unknown as Record<string, unknown>,
            width: n.width,
            height: n.height,
            draggable: false,
            selectable: false,
            connectable: false,
            zIndex: 1,
          };
        }
        const data: StateNodeData = {
          ...shared,
          isInitial: n.id === graph.initialState,
        };
        return {
          id: n.id,
          type: "state",
          position: n.position,
          data: data as unknown as Record<string, unknown>,
          width: n.width,
          height: n.height,
          draggable: false,
          selectable: false,
          connectable: false,
          zIndex: 1,
        };
      });
      const nodeBounds = new Map(
        result.nodes.map((node) => [
          node.id,
          {
            x: node.position.x,
            y: node.position.y,
            width: node.width,
            height: node.height,
          },
        ]),
      );
      // Compound parents are visual frames that contain their children — they
      // shouldn't act as collision targets for labels routed inside them, nor
      // for the edge-renderer's obstacle list.
      const obstacleBounds = result.nodes
        .filter((node) => node.data.kind !== "compound")
        .map((node) => ({
          x: node.position.x,
          y: node.position.y,
          width: node.width,
          height: node.height,
        }));
      const selfLoopCounts = new Map<string, number>();
      const parallelTotals = new Map<string, number>();
      const parallelCounts = new Map<string, number>();
      for (const edge of result.edges) {
        if (edge.source === edge.target) continue;
        const key = parallelEdgeKey(edge.source, edge.target);
        parallelTotals.set(key, (parallelTotals.get(key) ?? 0) + 1);
      }
      const edgeStates = new Map<string, EdgeRenderState>();
      for (const e of result.edges) {
        const loopKey = e.source === e.target ? e.source : null;
        const loopIndex = loopKey ? (selfLoopCounts.get(loopKey) ?? 0) : 0;
        if (loopKey) selfLoopCounts.set(loopKey, loopIndex + 1);
        const parallelKey = parallelEdgeKey(e.source, e.target);
        const parallelIndex = parallelCounts.get(parallelKey) ?? 0;
        parallelCounts.set(parallelKey, parallelIndex + 1);
        edgeStates.set(e.id, {
          isCurrent: isCurrentState(e.source, subject.currentState),
          isVisited: visitedEdgeIds.has(e.id),
          isLatest: latestEdgeId === e.id,
          loopIndex,
          parallelIndex,
          parallelCount: parallelTotals.get(parallelKey) ?? 1,
        });
      }
      const labelAnchors = placeEdgeLabels(
        result.edges,
        edgeStates,
        nodeBounds,
        obstacleBounds,
      );
      const flowEdges: Edge[] = result.edges.map((e) =>
        toFlowEdge(e, edgeStates.get(e.id)!, nodeBounds, obstacleBounds, labelAnchors.get(e.id)),
      );
      setLayouted({ nodes: flowNodes, edges: flowEdges });
    });
    return () => {
      cancelled = true;
    };
  }, [graph, subject.currentState, visitedStates, visitedEdgeIds, latestEdgeId]);

  const availableTransitions = graph.edges.filter((e) => e.from === subject.currentState);
  const fitViewOptions: FitViewOptions = {
    padding: 0.12,
    minZoom: 0.35,
    maxZoom: 0.9,
    nodes: graph.nodes.map((node) => ({ id: node.id })),
  };

  return (
    <div className="flex flex-col gap-4">
      <ChartLegend />
      <div
        className="relative h-[620px] w-full overflow-hidden rounded-lg border"
        style={{
          background: THEME.background.canvas,
          borderColor: THEME.background.frame,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.82)",
        }}
      >
        {layouted ? (
          <ReactFlowProvider>
            <ReactFlow
              key={`${subject.id}:${subject.currentState}:${subject.trajectory.length}`}
              nodes={layouted.nodes}
              edges={layouted.edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              fitViewOptions={fitViewOptions}
              proOptions={{ hideAttribution: true }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              minZoom={0.3}
              maxZoom={1.6}
              defaultEdgeOptions={{ type: "statechart" }}
              aria-label={`State chart: ${MACHINE_LABEL[subject.machineId]}`}
            >
              <Background
                variant={BackgroundVariant.Lines}
                gap={24}
                size={1}
                color={THEME.background.grid}
              />
              <Controls
                showInteractive={false}
                style={{
                  background: "#FFFFFF",
                  border: `1px solid ${THEME.background.frame}`,
                  boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                }}
              />
              <MiniMap
                pannable
                zoomable
                ariaLabel="State chart minimap"
                nodeColor={(n) => {
                  const data = n.data as StateNodeData | undefined;
                  if (data?.isCurrent) return THEME.current.stroke;
                  if (data?.isVisited) return THEME.visited.stroke;
                  return THEME.default.stroke;
                }}
                nodeStrokeWidth={2}
                maskColor="rgba(248,250,252,0.68)"
                style={{
                  background: "#FFFFFF",
                  border: `1px solid ${THEME.background.frame}`,
                  boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                }}
              />
            </ReactFlow>
          </ReactFlowProvider>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            Laying out state chart…
          </div>
        )}
      </div>
      <SideRail subject={subject} availableTransitions={availableTransitions} />
    </div>
  );
}

type EdgeRenderState = EdgeLabelState;

function toFlowEdge(
  edge: LayoutedEdge,
  state: EdgeRenderState,
  nodeBounds: Map<string, { x: number; y: number; width: number; height: number }>,
  allNodeBounds: Array<{ x: number; y: number; width: number; height: number }>,
  labelAnchor?: { x: number; y: number; width: number; height: number },
): Edge {
  let stroke = THEME.edge.default;
  let strokeWidth = 1.5;
  let strokeDasharray: string | undefined;

  if (state.isLatest) {
    stroke = THEME.edge.latest;
    strokeWidth = 2;
  } else if (state.isCurrent) {
    stroke = THEME.edge.current;
    strokeWidth = 1.75;
  } else if (state.isVisited) {
    stroke = THEME.edge.visited;
    strokeWidth = 1.75;
  }
  // Only project-from-anywhere (machine-level `on`) edges get dashed; the
  // current state's outgoing edges stay solid per Stately convention.
  if (edge.data.global) strokeDasharray = "3 6";

  const data: StateChartEdgeData = {
    edge: edge.data,
    sections: edge.sections,
    label: edge.label,
    labelAnchor,
    sourceBounds: nodeBounds.get(edge.source) ?? { x: 0, y: 0, width: 0, height: 0 },
    targetBounds: nodeBounds.get(edge.target) ?? { x: 0, y: 0, width: 0, height: 0 },
    allNodeBounds,
    ...state,
  };

  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: "statechart",
    style: { stroke, strokeWidth, strokeDasharray },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 16,
      height: 16,
      color: stroke,
    },
    data: data as unknown as Record<string, unknown>,
  } as Edge;
}

function parallelEdgeKey(source: string, target: string): string {
  return `${source}->${target}`;
}

function ChartLegend() {
  return (
    <div
      className="inline-flex w-fit flex-wrap items-center gap-3 rounded-md border bg-white px-3 py-1.5 text-[11px] shadow-sm"
      style={{ color: THEME.default.mutedText, borderColor: THEME.default.stroke }}
    >
      <LegendDot color={THEME.current.stroke} label="current" />
      <LegendDot color={THEME.visited.stroke} label="visited" />
      <LegendDot color={THEME.final.stroke} label="final" />
      <span className="hidden sm:inline" style={{ color: THEME.default.mutedText, opacity: 0.7 }}>
        scroll to zoom · drag to pan
      </span>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span
        aria-hidden
        className="inline-block size-2 rounded-full"
        style={{ background: color }}
      />
      {label}
    </span>
  );
}

function SideRail({
  subject,
  availableTransitions,
}: {
  subject: StateChartSubject;
  availableTransitions: StateChartEdge[];
}) {
  const recent = subject.trajectory.slice(-8).reverse();
  return (
    <aside className="grid gap-4 rounded-lg border bg-card p-4 text-sm md:grid-cols-2 lg:grid-cols-4">
      <div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Machine
        </p>
        <p className="mt-0.5 font-medium">{MACHINE_LABEL[subject.machineId]}</p>
        {MACHINE_LEGAL_ANCHOR[subject.machineId] && (
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            {MACHINE_LEGAL_ANCHOR[subject.machineId]}
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
          {MACHINE_SUMMARY[subject.machineId]}
        </p>
      </div>

      <div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Current state
        </p>
        <p
          className="mt-0.5 inline-flex items-center rounded-md px-2 py-0.5 font-mono text-sm font-semibold"
          style={{
            backgroundColor: THEME.current.titleBar,
            color: THEME.current.text,
            border: `1px solid ${THEME.current.stroke}`,
          }}
        >
          {subject.currentState}
        </p>
      </div>

      <div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Available now
        </p>
        {availableTransitions.length === 0 ? (
          <p className="mt-1 text-xs italic text-muted-foreground">
            No transitions — terminal.
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {availableTransitions.map((t) => (
              <li
                key={t.id}
                className="rounded-md border bg-background px-2.5 py-1.5 text-xs leading-tight"
              >
                <div className="font-mono">{t.event}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  → {t.to}
                  {t.guard && (
                    <span
                      className="ml-1.5 rounded px-1 py-px font-mono"
                      style={{
                        backgroundColor: THEME.current.titleBar,
                        color: THEME.current.text,
                      }}
                    >
                      if {t.guard}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Recent transitions
        </p>
        {recent.length === 0 ? (
          <p className="mt-1 text-xs italic text-muted-foreground">
            Nothing fired yet.
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {recent.map((step, i) => (
              <TrajectoryRow key={`${step.at}-${i}`} step={step} />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function TrajectoryRow({ step }: { step: TrajectoryStep }) {
  return (
    <li className="rounded-md border bg-background px-2.5 py-1.5 text-xs leading-tight">
      <p className="font-mono">{step.event}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {step.from} → {step.to}
      </p>
      <p className="text-[10px] text-muted-foreground/70">
        {new Date(step.at).toLocaleString()}
      </p>
    </li>
  );
}
