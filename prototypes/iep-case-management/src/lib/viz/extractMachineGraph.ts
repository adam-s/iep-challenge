/**
 * Tiny xstate v5 machine-introspection helper. Walks `machine.config.states`
 * to produce a flat node + edge graph suitable for SVG layout. Intentionally
 * limited to the shapes our three machines use today (flat states, optional
 * top-level `on` for cross-state transitions, `type: "final"` markers).
 *
 * If a new machine adds nested/parallel states, the unit test covering it
 * should fail loudly so we can decide whether to render compound boundaries
 * or fall back to a flattened representation.
 */

import type { AnyStateMachine } from "xstate";

export interface StateChartNode {
  id: string;
  label: string;
  isFinal: boolean;
}

export interface StateChartEdge {
  /** Stable id for keying SVG elements. */
  id: string;
  from: string;
  to: string;
  event: string;
  /** Guarded transitions show their guard name in the tooltip. */
  guard?: string;
  /** True when the transition came from a machine-level `on` block. */
  global: boolean;
}

export interface StateChartGraph {
  machineId: string;
  initialState: string;
  nodes: StateChartNode[];
  edges: StateChartEdge[];
}

type RawTransition =
  | string
  | {
      target?: string;
      guard?: string | { type: string };
      // We don't render actions.
      actions?: unknown;
    };

type RawOnBlock = Record<string, RawTransition | RawTransition[] | undefined>;

type RawStateConfig = {
  type?: "atomic" | "compound" | "parallel" | "final" | "history";
  on?: RawOnBlock;
  states?: Record<string, RawStateConfig>;
};

function resolveGuardName(
  g: string | { type: string } | undefined,
): string | undefined {
  if (!g) return undefined;
  return typeof g === "string" ? g : g.type;
}

function resolveTarget(target: string | undefined, fallback: string): string {
  if (!target) return fallback;
  // xstate v5 accepts `".child"` for a relative sibling reference at the
  // machine root. Strip a leading dot so we render to the actual state name.
  return target.startsWith(".") ? target.slice(1) : target;
}

function transitionsFor(
  raw: RawTransition | RawTransition[] | undefined,
): Array<{ target?: string; guard?: string }> {
  if (raw == null) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr.map((t) => {
    if (typeof t === "string") return { target: t };
    return {
      target: t.target,
      guard: resolveGuardName(t.guard),
    };
  });
}

export function extractMachineGraph(machine: AnyStateMachine): StateChartGraph {
  // `machine.config` is the original createMachine() input — easier to walk
  // than the parsed `definition` and stable across xstate minor versions.
  const config = machine.config as unknown as {
    id?: string;
    initial?: string;
    states?: Record<string, RawStateConfig>;
    on?: RawOnBlock;
  };

  if (!config.states) {
    throw new Error(
      `extractMachineGraph: machine ${config.id ?? "<anon>"} has no .states`,
    );
  }

  const stateKeys = Object.keys(config.states);
  const nodes: StateChartNode[] = stateKeys.map((key) => {
    const s = config.states![key];
    if (s.states && Object.keys(s.states).length > 0) {
      throw new Error(
        `extractMachineGraph: nested states not supported (in ${key}). ` +
          `Add compound-state handling before introducing one.`,
      );
    }
    if (s.type === "parallel" || s.type === "history") {
      throw new Error(
        `extractMachineGraph: ${s.type} states not supported (in ${key}).`,
      );
    }
    return {
      id: key,
      label: key,
      isFinal: s.type === "final",
    };
  });

  const edges: StateChartEdge[] = [];
  let edgeSeq = 0;
  const pushEdge = (e: Omit<StateChartEdge, "id">) => {
    edges.push({ ...e, id: `e${edgeSeq++}` });
  };

  // Per-state transitions.
  for (const stateKey of stateKeys) {
    const s = config.states![stateKey];
    const on = s.on ?? {};
    for (const eventName of Object.keys(on)) {
      for (const t of transitionsFor(on[eventName])) {
        const to = resolveTarget(t.target, stateKey);
        // Skip purely actions-only entries that the machine treats as a
        // self-loop without a state change — they'd clutter the chart.
        if (!t.target) continue;
        pushEdge({
          from: stateKey,
          to,
          event: eventName,
          guard: t.guard,
          global: false,
        });
      }
    }
  }

  // Top-level `on` block — transitions available from every state.
  const globalOn = config.on ?? {};
  for (const eventName of Object.keys(globalOn)) {
    for (const t of transitionsFor(globalOn[eventName])) {
      if (!t.target) continue;
      for (const stateKey of stateKeys) {
        const to = resolveTarget(t.target, stateKey);
        // Don't duplicate when the same event is already declared on the
        // state — local handlers shadow the global one.
        const localOn = config.states![stateKey].on ?? {};
        if (localOn[eventName] != null) continue;
        if (to === stateKey) continue;
        pushEdge({
          from: stateKey,
          to,
          event: eventName,
          guard: t.guard,
          global: true,
        });
      }
    }
  }

  return {
    machineId: config.id ?? "<anon>",
    initialState: config.initial ?? stateKeys[0],
    nodes,
    edges,
  };
}
