"use client";

import { useMemo, useState } from "react";
import type { EdgePredicate, NodeKind } from "@/types/graph";
import { layoutRightsGraph, type ForceLaidEdge, type ForceLaidNode } from "./layout/force";
import { GraphCanvas } from "./GraphCanvas";
import type { RightsGraphSubject } from "./types";

interface RightsGraphViewProps {
  subject: RightsGraphSubject;
}

/**
 * Predicates that anchor to a specific statute/regulation. Surfaced on hover
 * so the rights model isn't just abstract — every visible edge can be traced
 * back to a legal source.
 */
const PREDICATE_ANCHOR: Partial<Record<EdgePredicate, string>> = {
  MUST_BE_INFORMED_OF: "34 CFR §300.323(d)",
  IS_LEGAL_PARTY_FOR: "34 CFR §300.30 (parent definition)",
  HAS_ACTIVE_IEP: "34 CFR §300.323(a)",
  CONTAINS: "IEP plan content (34 CFR §300.320(a))",
  RESPONSIBLE_FOR: "IEP implementation (34 CFR §300.323(c)-(d))",
  CASE_MANAGES: "19 TAC §89.1011 (case manager assignment)",
  PROVIDES_SERVICE_TO: "Service plan §300.320(a)(4)",
  TEACHES: "Section / roster (SIS-derived)",
  ENROLLED_IN: "Student-section enrollment (SIS-derived)",
  AUTHORIZES: "Consent record §300.300",
  PROVES_NOTICE_FOR: "PWN delivery §300.503",
};

const PREDICATE_LABEL: Partial<Record<EdgePredicate, string>> = {
  HAS_ROLE: "has role",
  SCOPED_TO: "scoped to",
  IS_LEGAL_PARTY_FOR: "legal party for",
  TEACHES: "teaches",
  ENROLLED_IN: "enrolled in",
  MEMBER_OF: "member of",
  PROVIDES_SERVICE_TO: "provides service to",
  CASE_MANAGES: "case manages",
  HAS_ACTIVE_IEP: "has active IEP",
  CONTAINS: "contains",
  RESPONSIBLE_FOR: "responsible for",
  MUST_BE_INFORMED_OF: "must be informed of",
  OWNS: "owns",
  ESCALATES_TO: "escalates to",
  PROVES_NOTICE_FOR: "proves notice for",
  EVIDENCES: "evidences",
  ABOUT: "about",
  AUTHORIZES: "authorizes",
  LIMITS: "limits",
  MAY_VIEW: "may view",
  MAY_MESSAGE_ABOUT: "may message about",
  MAY_RETRIEVE: "may retrieve",
};

export function RightsGraphView({ subject }: RightsGraphViewProps) {
  const layout = useMemo(
    () =>
      layoutRightsGraph(subject.nodes, subject.edges, {
        focusNodeId: subject.focusNodeId,
      }),
    [subject.nodes, subject.edges, subject.focusNodeId],
  );

  // Snapshot "now" once per opened subject so the per-edge expired check
  // doesn't churn on every hover. Wall-clock time is intrinsically impure;
  // capturing it in useState's lazy initializer is the standard escape hatch.
  const [nowMs] = useState(() => Date.now());

  const [hoveredEdge, setHoveredEdge] = useState<ForceLaidEdge | null>(null);
  const [hoveredNode, setHoveredNode] = useState<ForceLaidNode | null>(null);

  const ariaDescription = useMemo(() => {
    const counts = new Map<NodeKind, number>();
    for (const n of subject.nodes) counts.set(n.kind, (counts.get(n.kind) ?? 0) + 1);
    const summary = [...counts.entries()]
      .map(([k, c]) => `${c} ${k}${c === 1 ? "" : "s"}`)
      .join(", ");
    return [
      `Rights subgraph centered on ${subject.focusNodeId}.`,
      `Scope: ${subject.personaKind} persona.`,
      `Includes ${summary}.`,
      `${subject.edges.length} edges total.`,
    ].join(" ");
  }, [subject]);

  return (
    <div className="grid h-full grid-cols-1 gap-3 md:grid-cols-[1fr_260px]">
      <div className="h-full min-h-[360px]">
        <GraphCanvas
          contentWidth={layout.width}
          contentHeight={layout.height}
          ariaLabel={`Rights graph: ${subject.label}`}
          ariaDescription={ariaDescription}
          overlay={<GraphLegend />}
        >
          {() => (
            <>
              {layout.edges.map((edge) => (
                <RightsEdge
                  key={edge.id}
                  edge={edge}
                  isHovered={hoveredEdge?.id === edge.id}
                  onHover={(e) => setHoveredEdge(e)}
                  nowMs={nowMs}
                />
              ))}
              {layout.nodes.map((node) => (
                <RightsNode
                  key={node.id}
                  node={node}
                  isFocus={node.id === subject.focusNodeId}
                  isPersona={subject.personaNodeId === node.id}
                  isHovered={hoveredNode?.id === node.id}
                  onHover={(n) => setHoveredNode(n)}
                />
              ))}
            </>
          )}
        </GraphCanvas>
      </div>
      <RightsSideRail subject={subject} hoveredEdge={hoveredEdge} hoveredNode={hoveredNode} />
    </div>
  );
}

function nodeShape(kind: NodeKind): "circle" | "rect" | "diamond" | "pill" {
  switch (kind) {
    case "person":
    case "student":
      return "circle";
    case "iep_version":
    case "meeting":
    case "communication_thread":
    case "evidence":
      return "rect";
    case "goal":
    case "support":
    case "service_plan":
      return "diamond";
    case "consent_record":
    case "task":
      return "pill";
    default:
      return "rect";
  }
}

function nodeFill(kind: NodeKind, focus: boolean, persona: boolean): string {
  if (focus) return "var(--status-info-surface)";
  if (persona) return "var(--status-ok-surface)";
  switch (kind) {
    case "student":
    case "person":
      return "var(--bg-surface)";
    case "iep_version":
    case "meeting":
      return "var(--bg-surface-muted)";
    default:
      return "var(--bg-surface)";
  }
}

function nodeStroke(focus: boolean, persona: boolean): string {
  if (focus) return "var(--status-info-solid)";
  if (persona) return "var(--status-ok-solid)";
  return "var(--border-default)";
}

function RightsNode({
  node,
  isFocus,
  isPersona,
  isHovered,
  onHover,
}: {
  node: ForceLaidNode;
  isFocus: boolean;
  isPersona: boolean;
  isHovered: boolean;
  onHover: (n: ForceLaidNode | null) => void;
}) {
  const shape = nodeShape(node.kind);
  const fill = nodeFill(node.kind, isFocus, isPersona);
  const stroke = nodeStroke(isFocus, isPersona);
  const strokeWidth = isFocus || isPersona ? 2 : 1;

  let shapeEl: React.ReactElement;
  if (shape === "circle") {
    shapeEl = (
      <circle
        cx={node.x}
        cy={node.y}
        r={18}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  } else if (shape === "diamond") {
    const r = 18;
    shapeEl = (
      <polygon
        points={`${node.x},${node.y - r} ${node.x + r},${node.y} ${node.x},${node.y + r} ${node.x - r},${node.y}`}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  } else if (shape === "pill") {
    shapeEl = (
      <rect
        x={node.x - 22}
        y={node.y - 12}
        width={44}
        height={24}
        rx={12}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  } else {
    shapeEl = (
      <rect
        x={node.x - 22}
        y={node.y - 14}
        width={44}
        height={28}
        rx={4}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }

  return (
    <g
      onMouseEnter={() => onHover(node)}
      onMouseLeave={() => onHover(null)}
      style={{ cursor: "pointer" }}
    >
      {shapeEl}
      {isHovered && (
        <g transform={`translate(${node.x}, ${node.y - 26})`}>
          <rect
            x={-72}
            y={-12}
            width={144}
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
            {truncate(node.label, 22)}
          </text>
        </g>
      )}
      {!isHovered && (
        <text
          x={node.x}
          y={node.y + 30}
          textAnchor="middle"
          fontSize={9}
          fill="var(--fg-muted)"
          style={{ pointerEvents: "none", userSelect: "none" }}
        >
          {truncate(node.label, 18)}
        </text>
      )}
    </g>
  );
}

function RightsEdge({
  edge,
  isHovered,
  onHover,
  nowMs,
}: {
  edge: ForceLaidEdge;
  isHovered: boolean;
  onHover: (e: ForceLaidEdge | null) => void;
  nowMs: number;
}) {
  const expired =
    edge.endAt != null && new Date(edge.endAt).getTime() <= nowMs;
  const opacity = expired ? 0.35 : isHovered ? 1 : 0.7;
  const stroke = isHovered
    ? "var(--status-info-solid)"
    : "var(--fg-muted)";
  const dash = edge.derived ? "4 4" : undefined;

  // Trim path to node edges so arrowheads don't disappear inside the shape.
  const angle = Math.atan2(
    edge.targetY - edge.sourceY,
    edge.targetX - edge.sourceX,
  );
  const trim = 20;
  const x1 = edge.sourceX + Math.cos(angle) * trim;
  const y1 = edge.sourceY + Math.sin(angle) * trim;
  const x2 = edge.targetX - Math.cos(angle) * trim;
  const y2 = edge.targetY - Math.sin(angle) * trim;

  return (
    <g
      onMouseEnter={() => onHover(edge)}
      onMouseLeave={() => onHover(null)}
    >
      {/* Wide invisible hit-target for hover. */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="transparent"
        strokeWidth={14}
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={stroke}
        strokeWidth={isHovered ? 2 : 1}
        strokeDasharray={dash}
        opacity={opacity}
        markerEnd="url(#viz-rights-arrow)"
      />
      <defs>
        <marker
          id="viz-rights-arrow"
          viewBox="0 -4 10 8"
          refX={10}
          refY={0}
          markerWidth={5}
          markerHeight={5}
          orient="auto"
        >
          <path d="M0,-4L10,0L0,4" fill={stroke} opacity={opacity} />
        </marker>
      </defs>
      {isHovered && (
        <g transform={`translate(${(x1 + x2) / 2}, ${(y1 + y2) / 2 - 6})`}>
          <rect
            x={-60}
            y={-10}
            width={120}
            height={16}
            rx={4}
            fill="var(--bg-surface)"
            stroke="var(--border-hairline)"
          />
          <text
            x={0}
            y={2}
            textAnchor="middle"
            fontSize={9}
            fill="var(--fg-default)"
          >
            {PREDICATE_LABEL[edge.predicate] ?? edge.predicate}
          </text>
        </g>
      )}
    </g>
  );
}

function GraphLegend() {
  return (
    <div className="pointer-events-auto inline-flex flex-wrap items-center gap-3 rounded-md border border-border-hairline bg-bg-surface/95 px-3 py-1.5 text-microtext text-fg-muted shadow-sm backdrop-blur">
      <LegendShape kind="circle" label="person / student" />
      <LegendShape kind="rect" label="IEP / meeting" />
      <LegendShape kind="diamond" label="goal / support / service" />
      <LegendShape kind="pill" label="consent / task" />
      <span className="hidden text-fg-subtle md:inline">
        solid = stored · dashed = derived · dim = expired
      </span>
    </div>
  );
}

function LegendShape({
  kind,
  label,
}: {
  kind: "circle" | "rect" | "diamond" | "pill";
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <svg width={14} height={14} aria-hidden viewBox="-7 -7 14 14">
        {kind === "circle" ? (
          <circle cx={0} cy={0} r={5} fill="var(--bg-surface)" stroke="var(--fg-muted)" />
        ) : kind === "diamond" ? (
          <polygon points="0,-5 5,0 0,5 -5,0" fill="var(--bg-surface)" stroke="var(--fg-muted)" />
        ) : kind === "pill" ? (
          <rect x={-6} y={-3} width={12} height={6} rx={3} fill="var(--bg-surface)" stroke="var(--fg-muted)" />
        ) : (
          <rect x={-5} y={-4} width={10} height={8} rx={1.5} fill="var(--bg-surface)" stroke="var(--fg-muted)" />
        )}
      </svg>
      {label}
    </span>
  );
}

function RightsSideRail({
  subject,
  hoveredEdge,
  hoveredNode,
}: {
  subject: RightsGraphSubject;
  hoveredEdge: ForceLaidEdge | null;
  hoveredNode: ForceLaidNode | null;
}) {
  const counts = useMemo(() => {
    const m = new Map<NodeKind, number>();
    for (const n of subject.nodes) m.set(n.kind, (m.get(n.kind) ?? 0) + 1);
    return [...m.entries()];
  }, [subject.nodes]);

  return (
    <aside className="flex h-full flex-col gap-3 overflow-y-auto rounded-md border border-border-hairline bg-bg-surface p-3 text-label">
      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Subgraph
        </p>
        <p className="text-fg-default font-medium">{subject.label}</p>
        <p className="mt-1 text-fg-muted">
          Scope: {subject.personaKind}
        </p>
      </div>

      <div>
        <p className="text-microtext uppercase tracking-wide text-fg-subtle">
          Counts
        </p>
        <ul className="mt-1 space-y-0.5 text-fg-muted">
          {counts.map(([kind, count]) => (
            <li key={kind}>
              <span className="text-fg-default">{count}</span> {kind}
              {count === 1 ? "" : "s"}
            </li>
          ))}
          <li>
            <span className="text-fg-default">{subject.edges.length}</span> edge
            {subject.edges.length === 1 ? "" : "s"}
          </li>
        </ul>
      </div>

      {hoveredEdge && (
        <div>
          <p className="text-microtext uppercase tracking-wide text-fg-subtle">
            Edge
          </p>
          <p className="font-mono text-fg-default">
            {hoveredEdge.predicate}
          </p>
          <p className="text-fg-muted">
            {hoveredEdge.subjectKind}:{shortId(hoveredEdge.subjectId)} →{" "}
            {hoveredEdge.objectKind}:{shortId(hoveredEdge.objectId)}
          </p>
          <p className="text-microtext text-fg-subtle">
            source: {hoveredEdge.sourceBasis}
            {hoveredEdge.derived ? " · derived" : " · stored"}
          </p>
          {hoveredEdge.startAt && (
            <p className="text-microtext text-fg-subtle">
              valid from {hoveredEdge.startAt.slice(0, 10)}
              {hoveredEdge.endAt
                ? ` until ${hoveredEdge.endAt.slice(0, 10)}`
                : ""}
            </p>
          )}
          {PREDICATE_ANCHOR[hoveredEdge.predicate] && (
            <p className="mt-1 font-mono text-microtext text-status-info-fg">
              {PREDICATE_ANCHOR[hoveredEdge.predicate]}
            </p>
          )}
        </div>
      )}

      {hoveredNode && !hoveredEdge && (
        <div>
          <p className="text-microtext uppercase tracking-wide text-fg-subtle">
            Node
          </p>
          <p className="text-fg-default font-medium">{hoveredNode.label}</p>
          <p className="text-fg-muted">
            kind: <span className="font-mono">{hoveredNode.kind}</span>
          </p>
          <p className="text-microtext text-fg-subtle font-mono">
            {shortId(hoveredNode.id)}
          </p>
        </div>
      )}
    </aside>
  );
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
