/**
 * Typed mutation operations.
 *
 * Per design doc §9: the admin UI emits typed Op objects; the host's
 * Mutator validates, previews, and applies them. Ops are the unit of
 * mutation, not file writes. This unlocks preview, conflict detection,
 * audit log = sequence of ops, undo, floor enforcement at write time.
 *
 * Inspired by RFC 6902 (JSON Patch) but typed for our configuration:
 * identity-keyed lists are first-class (no index-based list mutation in
 * the public surface), and floor enforcement is part of apply (handled
 * by the Mutator in Phase 2, not here).
 *
 * Phase 1 (this file): types + applyOp for set/unset only.
 * Phase 2: list.* ops land alongside the merger and the Mutator class.
 */

import { pathKey as formatPath } from "./pathUtils.js";

/**
 * A path into a nested config value. Strings descend into object
 * properties; numbers index arrays. Empty path `[]` refers to the root.
 *
 * `"0"` (string) and `0` (number) are different segments — `"0"` walks
 * into an object property named "0"; `0` indexes an array. Apply
 * carefully when constructing paths from external sources.
 */
export type Path = readonly (string | number)[];

/**
 * Layer id ops target. Per design doc §9: every op explicitly names
 * the layer it applies to ("add a holiday" is unambiguously a
 * district-layer op, not a federal one). The Mutator extracts this
 * field to find which Source layer to read/clone/write.
 *
 * applyOp() itself is pure (value → value); it doesn't read `layer`.
 * The Mutator picks the right layer value and hands it to applyOp.
 */
export type LayerId = string;

export interface SetOp {
  readonly op: "set";
  readonly layer: LayerId;
  readonly path: Path;
  readonly value: unknown;
}
export interface UnsetOp {
  readonly op: "unset";
  readonly layer: LayerId;
  readonly path: Path;
}
export interface ListAddOp {
  readonly op: "list.add";
  readonly layer: LayerId;
  readonly path: Path;
  readonly item: { id: string } & Record<string, unknown>;
}
export interface ListUpdateOp {
  readonly op: "list.update";
  readonly layer: LayerId;
  readonly path: Path;
  readonly identity: string;
  readonly patch: Record<string, unknown>;
}
export interface ListRemoveOp {
  readonly op: "list.remove";
  readonly layer: LayerId;
  readonly path: Path;
  readonly identity: string;
}
export interface ListReorderOp {
  readonly op: "list.reorder";
  readonly layer: LayerId;
  readonly path: Path;
  readonly identities: readonly string[];
}

export type Op =
  | SetOp
  | UnsetOp
  | ListAddOp
  | ListUpdateOp
  | ListRemoveOp
  | ListReorderOp;

/** Error from a failed op application. Carries the offending op. */
export class OpError extends Error {
  readonly op: Op;
  constructor(message: string, op: Op) {
    super(message);
    this.name = "OpError";
    this.op = op;
  }
}

/**
 * Apply an op to an immutable input, returning a new value. Pure — does
 * not mutate the input.
 *
 * Phase 1 supports `set` and `unset` only. The list.* ops require the
 * merger's identity-aware logic and land in Phase 2.
 *
 * Throws `OpError` for malformed ops (path traverses through a
 * non-container, list.* before Phase 2).
 */
export function applyOp(input: unknown, op: Op): unknown {
  switch (op.op) {
    case "set":
      return setPath(input, op.path, op.value, op);
    case "unset":
      return unsetPath(input, op.path);
    case "list.add":
    case "list.update":
    case "list.remove":
    case "list.reorder":
      throw new OpError(
        `applyOp: ${op.op} is not yet implemented (lands in Phase 2 alongside the merger)`,
        op,
      );
    default: {
      // Exhaustiveness check — if a new variant is added to Op, this
      // line fails typecheck. Better than a runtime cast.
      const _exhaustive: never = op;
      throw new OpError(
        `applyOp: unknown op type "${(_exhaustive as { op: string }).op}"`,
        _exhaustive as Op,
      );
    }
  }
}

// ----------------------------------------------------------------------
// Path-walk helpers (immutable)
// ----------------------------------------------------------------------

function setPath(
  input: unknown,
  path: Path,
  value: unknown,
  op: Op,
  walked: ReadonlyArray<string | number> = [],
): unknown {
  if (path.length === 0) return value;
  const head = path[0] as string | number;
  const rest = path.slice(1);

  if (typeof head === "number") {
    if (!Array.isArray(input)) {
      throw new OpError(
        `applyOp set: path traverses array index ${head} at ${formatPath(walked)} but value is ${describeKind(input)}, not an array`,
        op,
      );
    }
    const arr = [...input];
    arr[head] = setPath(arr[head], rest, value, op, [...walked, head]);
    return arr;
  }

  // string head — must descend into an object (or absent/missing → create)
  if (input === undefined || input === null) {
    // Path doesn't exist yet; create the intermediate object.
    return { [head]: setPath(undefined, rest, value, op, [...walked, head]) };
  }
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new OpError(
      `applyOp set: path traverses object key "${head}" at ${formatPath(walked)} but value is ${describeKind(input)}, not an object`,
      op,
    );
  }
  const obj = input as Record<string, unknown>;
  return {
    ...obj,
    [head]: setPath(obj[head], rest, value, op, [...walked, head]),
  };
}

function unsetPath(input: unknown, path: Path): unknown {
  if (path.length === 0) return undefined;
  const head = path[0] as string | number;
  const rest = path.slice(1);

  if (typeof head === "number") {
    if (!Array.isArray(input)) return input; // no-op on missing array
    if (rest.length === 0) {
      return [...input.slice(0, head), ...input.slice(head + 1)];
    }
    const arr = [...input];
    arr[head] = unsetPath(arr[head], rest);
    return arr;
  }

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input; // no-op on non-object
  }
  const obj = input as Record<string, unknown>;
  if (!(head in obj)) return input; // path doesn't exist, no-op
  if (rest.length === 0) {
    const next: Record<string, unknown> = { ...obj };
    delete next[head];
    return next;
  }
  return { ...obj, [head]: unsetPath(obj[head], rest) };
}

function describeKind(input: unknown): string {
  if (input === null) return "null";
  if (Array.isArray(input)) return "array";
  return typeof input;
}

