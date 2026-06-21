/**
 * xstate v5 → node + edge graph for SVG/React-Flow layout, backed by
 * `@xstate/graph`'s `toDirectedGraph`.
 *
 * Now supports compound states. Each node carries its dotted path as `id`
 * (e.g. `"finalized.locked"`), a `kind`, and an optional `parentId` so
 * downstream layout can build the hierarchy ELK + React Flow expect.
 *
 * Parallel and history states still throw — those land in a later pass.
 */
import { toDirectedGraph, type DirectedGraphNode } from "@xstate/graph";
import type { AnyStateMachine } from "xstate";

export type StateNodeKind = "atomic" | "compound" | "final";

export interface StateChartNode {
  id: string;
  /** Last segment of the dotted id — the local key. */
  label: string;
  kind: StateNodeKind;
  /** Dotted id of the parent state, when nested. Absent for top-level. */
  parentId?: string;
  /** Convenience flag preserved for downstream sizing/styling logic. */
  isFinal: boolean;
}

export interface StateChartEdge {
  id: string;
  from: string;
  to: string;
  event: string;
  guard?: string;
  global: boolean;
}

export interface StateChartGraph {
  machineId: string;
  initialState: string;
  nodes: StateChartNode[];
  edges: StateChartEdge[];
}

type GuardLike = string | { type: string } | undefined;

function resolveGuardName(g: GuardLike): string | undefined {
  if (!g) return undefined;
  return typeof g === "string" ? g : g.type;
}

function nodeIdFromStateNode(sn: { path: string[] }): string {
  return sn.path.join(".");
}

export function extractMachineGraph(machine: AnyStateMachine): StateChartGraph {
  const root = toDirectedGraph(machine);

  const nodes: StateChartNode[] = [];
  const edges: StateChartEdge[] = [];
  let seq = 0;
  const pushEdge = (e: Omit<StateChartEdge, "id">) => {
    edges.push({ ...e, id: `e${seq++}` });
  };

  // Recursive walk: emit nodes (parents before children) and collect edges
  // declared on each state's `on` block.
  const walk = (node: DirectedGraphNode, parentId?: string): void => {
    for (const child of node.children) {
      const sn = child.stateNode;
      if (sn.type === "parallel" || sn.type === "history") {
        throw new Error(
          `extractMachineGraph: ${sn.type} states not yet supported (in ${sn.key}). ` +
            `Parallel/history support will land in a later pass.`,
        );
      }
      const id = nodeIdFromStateNode(sn);
      const kind: StateNodeKind =
        sn.type === "compound"
          ? "compound"
          : sn.type === "final"
            ? "final"
            : "atomic";
      nodes.push({
        id,
        label: sn.key,
        kind,
        parentId,
        isFinal: kind === "final",
      });
      for (const e of child.edges) {
        const target = e.transition.target;
        if (!target || target.length === 0) continue;
        pushEdge({
          from: nodeIdFromStateNode(e.source),
          to: nodeIdFromStateNode(target[0]),
          event: e.transition.eventType,
          guard: resolveGuardName(e.transition.guard as GuardLike),
          global: false,
        });
      }
      if (kind === "compound") {
        walk(child, id);
      }
    }
  };

  walk(root, undefined);

  // Machine-level transitions (declared on the root `on` block) apply to every
  // top-level state unless that state shadows the event with its own handler.
  if (root.edges.length > 0) {
    const topLevel = root.children;
    const shadowed = new Map<string, Set<string>>();
    for (const child of topLevel) {
      const set = new Set<string>();
      for (const e of child.edges) set.add(e.transition.eventType);
      shadowed.set(nodeIdFromStateNode(child.stateNode), set);
    }
    for (const e of root.edges) {
      const target = e.transition.target;
      if (!target || target.length === 0) continue;
      const toKey = nodeIdFromStateNode(target[0]);
      const eventName = e.transition.eventType;
      const guardName = resolveGuardName(e.transition.guard as GuardLike);
      for (const child of topLevel) {
        const fromKey = nodeIdFromStateNode(child.stateNode);
        if (shadowed.get(fromKey)?.has(eventName)) continue;
        if (fromKey === toKey) continue;
        pushEdge({
          from: fromKey,
          to: toKey,
          event: eventName,
          guard: guardName,
          global: true,
        });
      }
    }
  }

  const rootSn = root.stateNode as unknown as {
    id: string;
    initial?: { target?: Array<{ path: string[] }> };
  };
  const initialKey =
    (rootSn.initial?.target?.[0] &&
      nodeIdFromStateNode(rootSn.initial.target[0])) ??
    (root.children[0]
      ? nodeIdFromStateNode(root.children[0].stateNode)
      : "");

  return {
    machineId: rootSn.id,
    initialState: initialKey,
    nodes,
    edges,
  };
}
