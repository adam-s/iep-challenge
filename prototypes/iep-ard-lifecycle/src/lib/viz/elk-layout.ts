/**
 * Layered + orthogonal layout for state charts using elkjs.
 *
 * Replaces the previous hand-rolled BFS layered DAG. Async because ELK runs
 * the layout on a JS worker (or main thread via the bundled build).
 *
 * Output shape is tuned for direct consumption by @xyflow/react: each node
 * carries an absolute `position`, and edges carry their full ELK section
 * (startPoint, endPoint, bendPoints) so a custom xyflow edge can draw the
 * orthogonal polyline without recomputing it.
 */
import ELK, { type ElkExtendedEdge, type ElkNode, type ElkPoint } from "elkjs/lib/elk.bundled.js";
import type { StateChartEdge, StateChartGraph, StateChartNode } from "./extractMachineGraph";

// Default node box matches the Stately-style atomic StateNode with a small
// routing margin so ports don't kiss the chrome.
const NODE_WIDTH = 216;
const NODE_HEIGHT = 86;
// Final-state nodes render as a small square + label below; ELK should reserve
// a tighter box.
const FINAL_WIDTH = 96;
const FINAL_HEIGHT = 68;

export interface LayoutedNode {
  id: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  data: StateChartNode;
}

export interface LayoutedEdge {
  id: string;
  source: string;
  target: string;
  sections: ElkEdgeSection[];
  label?: { x: number; y: number; width: number; height: number };
  data: StateChartEdge;
}

export interface ElkEdgeSection {
  startPoint: ElkPoint;
  endPoint: ElkPoint;
  bendPoints: ElkPoint[];
}

export interface LayoutedGraph {
  nodes: LayoutedNode[];
  edges: LayoutedEdge[];
  width: number;
  height: number;
}

const elk = new ELK();

const LAYOUT_OPTIONS: Record<string, string> = {
  "elk.algorithm": "layered",
  "elk.direction": "RIGHT",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.layered.considerModelOrder": "NODES_AND_EDGES",
  "elk.layered.wrapping.strategy": "MULTI_EDGE",
  "elk.aspectRatio": "2",
  "elk.layered.compaction.postCompaction.strategy": "LEFT",
  "elk.layered.spacing.nodeNodeBetweenLayers": "72",
  "elk.spacing.nodeNode": "42",
  "elk.spacing.edgeNode": "22",
  "elk.spacing.edgeEdge": "18",
  "elk.spacing.labelLabel": "10",
  "elk.padding": "[top=48,left=56,bottom=48,right=56]",
  // Lay compound machines out as one diagram with parent + children measured
  // together. Harmless for flat machines; required for the compound refactor.
  "elk.hierarchyHandling": "INCLUDE_CHILDREN",
};

export async function layoutWithElk(graph: StateChartGraph): Promise<LayoutedGraph> {
  // Build the ELK hierarchy: compound nodes carry their children inside
  // `children`, atomic/final nodes are leaves with fixed sizing. ELK measures
  // compound box dimensions from its children once `INCLUDE_CHILDREN` is set.
  const elkById = new Map<string, ElkNode>();
  for (const n of graph.nodes) {
    if (n.kind === "compound") {
      elkById.set(n.id, {
        id: n.id,
        children: [],
        edges: [],
        layoutOptions: {
          // Compound parents stack their children with sensible spacing.
          "elk.padding": "[top=40,left=24,bottom=24,right=24]",
          "elk.spacing.nodeNode": "28",
          "elk.layered.spacing.nodeNodeBetweenLayers": "44",
        },
      });
    } else {
      elkById.set(n.id, {
        id: n.id,
        width: n.kind === "final" ? FINAL_WIDTH : NODE_WIDTH,
        height: n.kind === "final" ? FINAL_HEIGHT : NODE_HEIGHT,
      });
    }
  }

  const rootElkChildren: ElkNode[] = [];
  for (const n of graph.nodes) {
    const elkNode = elkById.get(n.id)!;
    if (n.parentId) {
      const parent = elkById.get(n.parentId);
      if (parent && parent.children) parent.children.push(elkNode);
    } else {
      rootElkChildren.push(elkNode);
    }
  }

  const elkEdges: ElkExtendedEdge[] = graph.edges.map((e) => ({
    id: e.id,
    sources: [e.from],
    targets: [e.to],
    labels: [
      {
        id: `label:${e.id}`,
        width: estimateLabelWidth(e),
        height: 22,
        text: edgeLabel(e),
        layoutOptions: {
          "edgeLabels.inline": e.from !== e.to ? "true" : "false",
          "edgeLabels.placement": "CENTER",
          "edgeLabels.centerLabelPlacementStrategy": "TAIL_LAYER",
        },
      },
    ],
    layoutOptions: {
      // Same idea as xstate-viz: transitions from the initial state should bias
      // forward so the entry point stays visually stable.
      "elk.layered.priority.direction": e.from === graph.initialState ? "1" : "0",
    },
  }));

  const root: ElkNode = {
    id: graph.machineId || "root",
    layoutOptions: LAYOUT_OPTIONS,
    children: rootElkChildren,
    edges: elkEdges,
  };

  const out = await elk.layout(root);

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const edgeById = new Map(graph.edges.map((e) => [e.id, e]));

  // ELK reports child positions relative to their parent. Walk the result
  // tree, accumulate offsets, and emit absolute coordinates. Parents are
  // emitted before their children so React Flow z-ordering paints the
  // compound frame underneath.
  const layoutedNodes: LayoutedNode[] = [];
  const layoutedEdges: LayoutedEdge[] = [];

  const walkOut = (elkNode: ElkNode, offsetX: number, offsetY: number) => {
    for (const c of elkNode.children ?? []) {
      const absX = offsetX + (c.x ?? 0);
      const absY = offsetY + (c.y ?? 0);
      const data = nodeById.get(c.id);
      layoutedNodes.push({
        id: c.id,
        position: { x: absX, y: absY },
        width: c.width ?? NODE_WIDTH,
        height: c.height ?? NODE_HEIGHT,
        data: data ?? {
          id: c.id,
          label: c.id,
          kind: "atomic",
          isFinal: false,
        },
      });
      if (c.children?.length) walkOut(c, absX, absY);
    }
    for (const e of elkNode.edges ?? []) {
      const ext = e as ElkExtendedEdge;
      const sections: ElkEdgeSection[] = (ext.sections ?? []).map((s) => ({
        startPoint: shiftPoint(s.startPoint, offsetX, offsetY),
        endPoint: shiftPoint(s.endPoint, offsetX, offsetY),
        bendPoints: (s.bendPoints ?? []).map((p) =>
          shiftPoint(p, offsetX, offsetY),
        ),
      }));
      const label = ext.labels?.[0];
      const data = edgeById.get(ext.id);
      layoutedEdges.push({
        id: ext.id,
        source: ext.sources[0],
        target: ext.targets[0],
        sections,
        label:
          label && label.x != null && label.y != null
            ? {
                x: offsetX + label.x,
                y: offsetY + label.y,
                width: label.width ?? 0,
                height: label.height ?? 0,
              }
            : undefined,
        data: data ?? {
          id: ext.id,
          from: ext.sources[0],
          to: ext.targets[0],
          event: "",
          global: false,
        },
      });
    }
  };

  walkOut(out, 0, 0);

  return {
    nodes: layoutedNodes,
    edges: layoutedEdges,
    width: out.width ?? 0,
    height: out.height ?? 0,
  };
}

function shiftPoint(p: ElkPoint, dx: number, dy: number): ElkPoint {
  return { x: p.x + dx, y: p.y + dy };
}

function edgeLabel(edge: StateChartEdge): string {
  return edge.guard ? `${edge.event} if ${edge.guard}` : edge.event;
}

function estimateLabelWidth(edge: StateChartEdge): number {
  return Math.min(360, Math.max(82, edgeLabel(edge).length * 7 + 24));
}
