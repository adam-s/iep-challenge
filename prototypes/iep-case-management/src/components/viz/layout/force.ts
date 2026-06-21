/**
 * Frozen d3-force layout for the rights-graph view. We run the simulation
 * headless for a fixed number of ticks, then hand positions back to the
 * renderer; we never animate the simulation in the DOM, because:
 *   - it's expensive on a small canvas with many overlays,
 *   - it makes the chart unreadable for users with reduced-motion preferences,
 *   - the rights graph isn't conveying dynamics — it's a static fact.
 */

import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import type { EdgePredicate, GraphEdge, GraphNode } from "@/types/graph";

export interface ForceLaidNode extends GraphNode {
  x: number;
  y: number;
}

export interface ForceLaidEdge extends GraphEdge {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
}

export interface ForceLayoutResult {
  nodes: ForceLaidNode[];
  edges: ForceLaidEdge[];
  width: number;
  height: number;
}

/**
 * Predicate → preferred link distance. Hierarchical predicates pull tighter so
 * the parent/child structure (IEP → goal/support/service) reads as a cluster.
 */
const LINK_DISTANCE: Partial<Record<EdgePredicate, number>> = {
  CONTAINS: 60,
  HAS_ACTIVE_IEP: 80,
  IS_LEGAL_PARTY_FOR: 100,
  CASE_MANAGES: 90,
  RESPONSIBLE_FOR: 90,
  MUST_BE_INFORMED_OF: 110,
};

const DEFAULT_LINK_DISTANCE = 120;

interface ForceLayoutOptions {
  width?: number;
  height?: number;
  ticks?: number;
  focusNodeId?: string;
}

type SimNode = SimulationNodeDatum & { id: string; node: GraphNode };
type SimLink = SimulationLinkDatum<SimNode> & { edge: GraphEdge };

export function layoutRightsGraph(
  nodes: GraphNode[],
  edges: GraphEdge[],
  opts: ForceLayoutOptions = {},
): ForceLayoutResult {
  const width = opts.width ?? 720;
  const height = opts.height ?? 480;
  const ticks = opts.ticks ?? 300;

  // Deduplicate edges that point to the same pair (we sometimes get both
  // directions stored separately) so the force layout doesn't double-pull.
  const seen = new Set<string>();
  const filteredEdges = edges.filter((e) => {
    const key = `${e.subjectKind}:${e.subjectId}|${e.predicate}|${e.objectKind}:${e.objectId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    // Drop edges whose endpoints aren't in our node set — defensive against
    // the subgraph builder over-filtering nodes.
    return true;
  });
  const nodeIds = new Set(nodes.map((n) => n.id));
  const liveEdges = filteredEdges.filter(
    (e) => nodeIds.has(e.subjectId) && nodeIds.has(e.objectId),
  );

  const simNodes: SimNode[] = nodes.map((n) => ({
    id: n.id,
    node: n,
  }));

  const simLinks: SimLink[] = liveEdges.map((e) => ({
    source: e.subjectId,
    target: e.objectId,
    edge: e,
  }));

  // Pin the focus node near the center so the graph reads outward from it.
  const focusNode = opts.focusNodeId
    ? simNodes.find((n) => n.id === opts.focusNodeId)
    : undefined;
  if (focusNode) {
    focusNode.fx = width / 2;
    focusNode.fy = height / 2;
  }

  const sim = forceSimulation(simNodes)
    .force(
      "link",
      forceLink<SimNode, SimLink>(simLinks)
        .id((d) => d.id)
        .distance((d) => LINK_DISTANCE[d.edge.predicate] ?? DEFAULT_LINK_DISTANCE)
        .strength(0.8),
    )
    .force("charge", forceManyBody().strength(-220))
    .force("center", forceCenter(width / 2, height / 2))
    .force("collide", forceCollide(34))
    .stop();

  for (let i = 0; i < ticks; i++) sim.tick();

  const laidNodes: ForceLaidNode[] = simNodes.map((s) => ({
    ...s.node,
    x: s.x ?? width / 2,
    y: s.y ?? height / 2,
  }));
  const positionById = new Map(laidNodes.map((n) => [n.id, n]));

  const laidEdges: ForceLaidEdge[] = liveEdges.map((e) => {
    const src = positionById.get(e.subjectId)!;
    const tgt = positionById.get(e.objectId)!;
    return {
      ...e,
      sourceX: src.x,
      sourceY: src.y,
      targetX: tgt.x,
      targetY: tgt.y,
    };
  });

  return { nodes: laidNodes, edges: laidEdges, width, height };
}
