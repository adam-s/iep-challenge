/**
 * Topological sort for plugin activation order.
 *
 * Kahn's algorithm — O(V + E). Returns the activation order if the
 * dependency graph is a DAG; throws if there's a cycle, identifying
 * the cycle members in the error message.
 *
 * Edge semantics: `edges[X] = [Y1, Y2, ...]` means "X must come BEFORE
 * each Yi in the activation order." Equivalently, Yi has X as a
 * prerequisite.
 */

export interface TopoSortResult {
  /** Activation order — prerequisites first. */
  readonly order: readonly string[];
}

export class CycleError extends Error {
  readonly cycle: readonly string[];
  constructor(cycle: readonly string[]) {
    super(
      `Plugin activation cycle detected: ${cycle.join(" → ")} → ${cycle[0] ?? "(unknown)"}`,
    );
    this.name = "CycleError";
    this.cycle = cycle;
  }
}

/**
 * @param nodes — every node id (some may have no edges).
 * @param edges — adjacency list: `edges.get(x)` = nodes that come AFTER x.
 */
export function topologicalSort(
  nodes: readonly string[],
  edges: ReadonlyMap<string, readonly string[]>,
): TopoSortResult {
  // In-degree count: how many predecessors each node has.
  const inDegree = new Map<string, number>();
  for (const n of nodes) inDegree.set(n, 0);
  for (const [, successors] of edges) {
    for (const s of successors) {
      inDegree.set(s, (inDegree.get(s) ?? 0) + 1);
    }
  }

  // Queue of zero-indegree nodes — sorted by id for deterministic output.
  const queue: string[] = [];
  for (const [n, deg] of inDegree) {
    if (deg === 0) queue.push(n);
  }
  queue.sort();

  const order: string[] = [];
  while (queue.length > 0) {
    const n = queue.shift()!;
    order.push(n);
    for (const s of edges.get(n) ?? []) {
      const newDeg = (inDegree.get(s) ?? 0) - 1;
      inDegree.set(s, newDeg);
      if (newDeg === 0) {
        // Maintain deterministic order — re-sort when adding to a non-empty queue.
        let i = 0;
        while (i < queue.length && (queue[i] ?? "") < s) i += 1;
        queue.splice(i, 0, s);
      }
    }
  }

  if (order.length !== nodes.length) {
    // Cycle detected — find one to report.
    const remaining = new Set<string>();
    for (const [n, deg] of inDegree) {
      if (deg > 0) remaining.add(n);
    }
    throw new CycleError(extractCycle(remaining, edges));
  }

  return { order };
}

/**
 * Find one cycle in the residual graph. Walks from any remaining node,
 * following edges, until it revisits a node — that's the cycle.
 */
function extractCycle(
  remaining: Set<string>,
  edges: ReadonlyMap<string, readonly string[]>,
): readonly string[] {
  const start = remaining.values().next().value as string | undefined;
  if (start === undefined) return [];

  const visited: string[] = [];
  let current: string | undefined = start;
  const seenIndex = new Map<string, number>();

  while (current !== undefined) {
    if (seenIndex.has(current)) {
      const idx = seenIndex.get(current)!;
      return visited.slice(idx);
    }
    seenIndex.set(current, visited.length);
    visited.push(current);
    const successors: readonly string[] = edges.get(current) ?? [];
    const next: string | undefined = successors.find((s: string) =>
      remaining.has(s),
    );
    current = next;
  }
  return visited;
}
