/**
 * Tiny layered DAG layout for flat xstate machines (≤ ~10 states).
 *
 * Quality > sophistication: assign ranks by BFS from the initial state, then
 * place each rank vertically. Back-edges keep the rank of their source; the
 * renderer curves them around the column to visually separate forward and
 * loop transitions.
 */

import type { StateChartEdge, StateChartNode } from "@/lib/viz/extractMachineGraph";

export interface LayoutNode extends StateChartNode {
  x: number;
  y: number;
  rank: number;
}

export interface LayoutEdge extends StateChartEdge {
  backEdge: boolean;
}

export interface LayoutResult {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
}

interface LayoutOptions {
  /** Approx node footprint used for spacing. */
  nodeWidth?: number;
  nodeHeight?: number;
  rankGap?: number;
  withinRankGap?: number;
}

const DEFAULTS = {
  nodeWidth: 132,
  nodeHeight: 44,
  rankGap: 96,
  withinRankGap: 32,
};

export function layoutStateChart(
  nodes: StateChartNode[],
  edges: StateChartEdge[],
  initialState: string,
  opts: LayoutOptions = {},
): LayoutResult {
  const { nodeWidth, nodeHeight, rankGap, withinRankGap } = {
    ...DEFAULTS,
    ...opts,
  };

  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // Adjacency for forward BFS, ignoring back-edges that would shorten ranks
  // in a way that smooshes the chart.
  const out = new Map<string, string[]>();
  for (const n of nodes) out.set(n.id, []);
  for (const e of edges) {
    if (e.from === e.to) continue;
    out.get(e.from)?.push(e.to);
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  if (nodeById.has(initialState)) {
    rank.set(initialState, 0);
    queue.push(initialState);
  }
  while (queue.length > 0) {
    const id = queue.shift()!;
    const r = rank.get(id)!;
    for (const next of out.get(id) ?? []) {
      const existing = rank.get(next);
      if (existing == null || existing < r + 1) {
        // Only advance forward — don't let cycles inflate ranks unboundedly.
        if (existing == null) {
          rank.set(next, r + 1);
          queue.push(next);
        }
      }
    }
  }
  // Any nodes unreached from the initial state get parked one column past the
  // furthest-reachable rank so they stay visible.
  const maxReachedRank = Math.max(0, ...rank.values());
  for (const n of nodes) {
    if (!rank.has(n.id)) rank.set(n.id, maxReachedRank + 1);
  }

  // Group by rank, then index within rank for vertical position.
  const ranks = new Map<number, string[]>();
  for (const n of nodes) {
    const r = rank.get(n.id)!;
    if (!ranks.has(r)) ranks.set(r, []);
    ranks.get(r)!.push(n.id);
  }
  // Stable sort within rank: keep declaration order so the chart is
  // deterministic across renders.
  const declOrder = new Map(nodes.map((n, i) => [n.id, i]));
  for (const arr of ranks.values()) {
    arr.sort((a, b) => (declOrder.get(a)! - declOrder.get(b)!));
  }

  // Place nodes.
  const padding = 24;
  const laidNodes: LayoutNode[] = [];
  let maxRowCount = 0;
  for (const arr of ranks.values()) {
    maxRowCount = Math.max(maxRowCount, arr.length);
  }
  const rowHeight = nodeHeight + withinRankGap;
  const colWidth = nodeWidth + rankGap;
  const sortedRanks = [...ranks.keys()].sort((a, b) => a - b);
  for (const r of sortedRanks) {
    const arr = ranks.get(r)!;
    const colOffset = (maxRowCount - arr.length) / 2;
    arr.forEach((id, i) => {
      const node = nodeById.get(id)!;
      laidNodes.push({
        ...node,
        rank: r,
        x: padding + r * colWidth + nodeWidth / 2,
        y: padding + (i + colOffset) * rowHeight + nodeHeight / 2,
      });
    });
  }

  // Annotate back-edges so renderer can curve them.
  const rankOf = (id: string) => rank.get(id) ?? 0;
  const laidEdges: LayoutEdge[] = edges.map((e) => ({
    ...e,
    backEdge: e.from !== e.to && rankOf(e.to) <= rankOf(e.from),
  }));

  const width = padding * 2 + sortedRanks.length * colWidth - rankGap;
  const height = padding * 2 + maxRowCount * rowHeight - withinRankGap;

  return { nodes: laidNodes, edges: laidEdges, width, height };
}
