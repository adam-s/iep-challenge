"use client";

import { useMemo, useState } from "react";
import { extractMachineGraph } from "@/lib/viz/extractMachineGraph";
import { MACHINE_BY_ID, MACHINE_LABEL, MACHINE_LEGAL_ANCHOR, MACHINE_SUMMARY } from "@/lib/viz/machines-registry";
import { layoutStateChart, type LayoutEdge, type LayoutNode } from "./layout/dag";
import { GraphCanvas } from "./GraphCanvas";
import type { StateChartSubject, TrajectoryStep } from "./types";

interface StateChartViewProps {
  subject: StateChartSubject;
}

export function StateChartView({ subject }: StateChartViewProps) {
  const machine = MACHINE_BY_ID[subject.machineId];

  const { graph, layout, visitedStates, visitedEdgeIds, latestEdgeId } = useMemo(() => {
    const graph = extractMachineGraph(machine);
    const layout = layoutStateChart(graph.nodes, graph.edges, graph.initialState);

    // Index trajectory → edge ids (from+to+event). Newest entries last.
    const visitedStates = new Set<string>([graph.initialState]);
    const visitedEdgeIds = new Set<string>();
    let latestEdgeId: string | undefined;
    for (const step of subject.trajectory) {
      visitedStates.add(step.from);
      visitedStates.add(step.to);
      const match = layout.edges.find(
        (e) => e.from === step.from && e.to === step.to && e.event === step.event,
      );
      if (match) {
        visitedEdgeIds.add(match.id);
        latestEdgeId = match.id;
      }
    }

    return { graph, layout, visitedStates, visitedEdgeIds, latestEdgeId };
  }, [machine, subject.trajectory]);

  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);

  const ariaDescription = useMemo(() => {
    const next = layout.edges
      .filter((e) => e.from === subject.currentState)
      .map((e) => `${e.event} → ${e.to}`)
      .join("; ");
    const history = subject.trajectory
      .slice(-5)
      .map((s) => `${s.event} (${s.from} → ${s.to})`)
      .join("; ");
    return [
      `Machine ${graph.machineId}.`,
      `Current state: ${subject.currentState}.`,
      next ? `Available transitions: ${next}.` : "No transitions available.",
      history ? `Recent history: ${history}.` : "No transitions fired yet.",
    ].join(" ");
  }, [graph.machineId, layout.edges, subject.currentState, subject.trajectory]);

  return (
    <div className="grid h-full grid-cols-1 gap-3 md:grid-cols-[1fr_240px]">
      <div className="h-full min-h-[360px]">
        <GraphCanvas
          contentWidth={layout.width}
          contentHeight={layout.height}
          ariaLabel={`State chart: ${MACHINE_LABEL[subject.machineId]}`}
          ariaDescription={ariaDescription}
          overlay={<ChartLegend />}
        >
          {() => (
            <>
              {/* Edges first so nodes paint on top. */}
              {layout.edges.map((edge) => (
                <EdgePath
                  key={edge.id}
                  edge={edge}
                  nodes={layout.nodes}
                  isCurrent={edge.from === subject.currentState}
                  isVisited={visitedEdgeIds.has(edge.id)}
                  isLatest={latestEdgeId === edge.id}
                  isHovered={hoveredEdge === edge.id}
                  onHover={setHoveredEdge}
                />
              ))}
              {layout.nodes.map((node) => (
                <StateNode
                  key={node.id}
                  node={node}
                  isCurrent={node.id === subject.currentState}
                  isVisited={visitedStates.has(node.id)}
                  isInitial={node.id === graph.initialState}
                />
              ))}
            </>
          )}
        </GraphCanvas>
      </div>
      <SideRail
        subject={subject}
        availableTransitions={layout.edges.filter((e) => e.from === subject.currentState)}
      />
    </div>
  );
}

function StateNode({
  node,
  isCurrent,
  isVisited,
  isInitial,
}: {
  node: LayoutNode;
  isCurrent: boolean;
  isVisited: boolean;
  isInitial: boolean;
}) {
  const width = 116;
  const height = 36;
  const x = node.x - width / 2;
  const y = node.y - height / 2;

  let fill = "var(--bg-surface)";
  let stroke = "var(--border-default)";
  let textColor = "var(--fg-muted)";
  if (isCurrent) {
    fill = "var(--status-info-surface)";
    stroke = "var(--status-info-solid)";
    textColor = "var(--status-info-fg)";
  } else if (node.isFinal) {
    fill = "var(--status-warning-surface)";
    stroke = "var(--status-warning-border)";
    textColor = "var(--status-warning-fg)";
  } else if (isVisited) {
    fill = "var(--status-ok-surface)";
    stroke = "var(--status-ok-border)";
    textColor = "var(--status-ok-fg)";
  }

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={isCurrent ? 2 : 1}
      />
      {/* Final-state double border. */}
      {node.isFinal && (
        <rect
          x={x + 3}
          y={y + 3}
          width={width - 6}
          height={height - 6}
          rx={7}
          fill="none"
          stroke={stroke}
          strokeWidth={1}
        />
      )}
      {/* Initial-state marker (small dot to the left). */}
      {isInitial && (
        <circle
          cx={x - 8}
          cy={node.y}
          r={3}
          fill="var(--fg-default)"
        />
      )}
      <text
        x={node.x}
        y={node.y + 4}
        textAnchor="middle"
        fontSize={12}
        fontWeight={isCurrent ? 600 : 500}
        fill={textColor}
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        {node.label}
      </text>
    </g>
  );
}

function EdgePath({
  edge,
  nodes,
  isCurrent,
  isVisited,
  isLatest,
  isHovered,
  onHover,
}: {
  edge: LayoutEdge;
  nodes: LayoutNode[];
  isCurrent: boolean;
  isVisited: boolean;
  isLatest: boolean;
  isHovered: boolean;
  onHover: (id: string | null) => void;
}) {
  const from = nodes.find((n) => n.id === edge.from);
  const to = nodes.find((n) => n.id === edge.to);
  if (!from || !to) return null;

  const path = edgePathD(from, to, edge.backEdge);

  let stroke = "var(--border-default)";
  let strokeWidth = 1;
  let dash: string | undefined;
  if (isCurrent) {
    stroke = "var(--status-info-solid)";
    strokeWidth = 1.5;
    dash = "4 4";
  } else if (isLatest) {
    stroke = "var(--status-ok-solid)";
    strokeWidth = 2;
  } else if (isVisited) {
    stroke = "var(--status-ok-border)";
    strokeWidth = 1.5;
  }
  if (edge.global) dash = dash ?? "2 5";

  const markerId = isCurrent
    ? "viz-arrow-info"
    : isVisited
      ? "viz-arrow-ok"
      : "viz-arrow-default";

  const labelMid = midpoint(from, to, edge.backEdge);

  return (
    <g
      onMouseEnter={() => onHover(edge.id)}
      onMouseLeave={() => onHover(null)}
    >
      <defs>
        <marker
          id={markerId}
          viewBox="0 -4 10 8"
          refX={10}
          refY={0}
          markerWidth={6}
          markerHeight={6}
          orient="auto"
        >
          <path d="M0,-4L10,0L0,4" fill={stroke} />
        </marker>
      </defs>
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
        markerEnd={`url(#${markerId})`}
        opacity={isHovered || isCurrent || isVisited ? 1 : 0.55}
      />
      {(isHovered || isLatest) && (
        <g transform={`translate(${labelMid.x}, ${labelMid.y - 4})`}>
          <rect
            x={-48}
            y={-12}
            width={96}
            height={18}
            rx={4}
            fill="var(--bg-surface)"
            stroke="var(--border-hairline)"
          />
          <text
            x={0}
            y={1}
            textAnchor="middle"
            fontSize={10}
            fill="var(--fg-default)"
          >
            {edge.event}
            {edge.guard ? ` [${edge.guard}]` : ""}
          </text>
        </g>
      )}
    </g>
  );
}

function edgePathD(
  from: { x: number; y: number },
  to: { x: number; y: number },
  back: boolean,
): string {
  if (from.x === to.x && from.y === to.y) {
    // Self-loop (shouldn't happen for our machines today, but be defensive).
    const r = 24;
    return `M${from.x + 12},${from.y} a${r},${r} 0 1 1 -0.1,0`;
  }
  if (back) {
    // Curve back-edges below the column row for visual separation.
    const mx = (from.x + to.x) / 2;
    const my = Math.max(from.y, to.y) + 48;
    return `M${from.x},${from.y} Q${mx},${my} ${to.x},${to.y}`;
  }
  const dx = (to.x - from.x) / 2;
  return `M${from.x},${from.y} C${from.x + dx},${from.y} ${to.x - dx},${to.y} ${to.x},${to.y}`;
}

function midpoint(
  from: { x: number; y: number },
  to: { x: number; y: number },
  back: boolean,
): { x: number; y: number } {
  if (back) {
    return { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + 40 };
  }
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 10 };
}

function ChartLegend() {
  return (
    <div className="pointer-events-auto inline-flex flex-wrap items-center gap-3 rounded-md border border-border-hairline bg-bg-surface/95 px-3 py-1.5 text-microtext text-fg-muted shadow-sm backdrop-blur">
      <LegendDot color="var(--status-info-solid)" label="current" />
      <LegendDot color="var(--status-ok-solid)" label="visited" />
      <LegendDot color="var(--status-warning-solid)" label="final" />
      <span className="hidden text-fg-subtle sm:inline">drag to pan · wheel to zoom · dbl-click to reset</span>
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
  availableTransitions: LayoutEdge[];
}) {
  const recent = subject.trajectory.slice(-8).reverse();
  return (
    <aside className="flex h-full flex-col gap-3 overflow-y-auto rounded-md border border-border-hairline bg-bg-surface p-3 text-label">
      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Machine
        </p>
        <p className="text-fg-default font-medium">
          {MACHINE_LABEL[subject.machineId]}
        </p>
        {MACHINE_LEGAL_ANCHOR[subject.machineId] && (
          <p className="mt-0.5 font-mono text-microtext text-fg-muted">
            {MACHINE_LEGAL_ANCHOR[subject.machineId]}
          </p>
        )}
        <p className="mt-2 text-fg-muted">
          {MACHINE_SUMMARY[subject.machineId]}
        </p>
      </div>

      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Current state
        </p>
        <p className="text-fg-default font-medium">{subject.currentState}</p>
      </div>

      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Available now
        </p>
        {availableTransitions.length === 0 ? (
          <p className="text-fg-muted">No transitions — terminal.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {availableTransitions.map((t) => (
              <li
                key={t.id}
                className="rounded-sm border border-border-hairline bg-bg-surface-muted px-2 py-1 text-fg-default"
              >
                <span className="font-mono">{t.event}</span>
                <span className="text-fg-muted"> → {t.to}</span>
                {t.guard && (
                  <span className="ml-1 text-status-info-fg">
                    [{t.guard}]
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Recent transitions
        </p>
        {recent.length === 0 ? (
          <p className="text-fg-muted">Nothing fired yet.</p>
        ) : (
          <ul className="mt-1 space-y-1">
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
    <li className="rounded-sm border border-border-hairline bg-bg-surface-muted px-2 py-1">
      <p className="font-mono text-fg-default">{step.event}</p>
      <p className="text-fg-muted">
        {step.from} → {step.to}
      </p>
      <p className="text-microtext text-fg-subtle">
        {new Date(step.at).toLocaleString()}
      </p>
    </li>
  );
}
