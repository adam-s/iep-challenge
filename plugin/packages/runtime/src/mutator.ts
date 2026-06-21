/**
 * Mutator — preview + apply ops, atomic.
 *
 * Per design doc §9 op-flow:
 *   1. Admin UI emits typed Op[] (set/unset/list.*).
 *   2. preview(ops):
 *      - Group ops by layer.
 *      - For each layer, clone its current value and applyOp() each op
 *        in sequence.
 *      - Run the full merger over all layers (modified + unchanged).
 *      - Validate the merged result (catches floor violations + schema
 *        errors).
 *      - Return PreviewResult with merged value, provenance, and the
 *        would-be new layer values.
 *   3. apply(ops, author):
 *      - Same as preview.
 *      - On success: write modified layer values back to the Source.
 *      - On any failure: throw before any write. Atomic — all-or-none.
 *
 * Notes:
 *   - applyOp's Phase-2 list.* stubs throw — preview will surface that
 *     as a MutatorError until 2.6's list-op implementations land.
 *     (Phase 2.6 is THIS iteration; the list-op apply logic is below.)
 *   - The author field is recorded in the commit metadata when the
 *     Source's write supports it (e.g., GitSource); InMemorySource
 *     ignores it.
 */
import {
  applyOp,
  OpError,
  type LayerId,
  type ListAddOp,
  type ListRemoveOp,
  type ListReorderOp,
  type ListUpdateOp,
  type Op,
} from "@plugin/core";
import { merge, type Layer, type MergedResult } from "./merger.js";
import type { Resolver } from "./resolver.js";
import type { Source } from "./source.js";
import type { ValidatedHost } from "./createHost.js";
import { composeSchema } from "./resolver.js";

export interface PreviewResult {
  /** The would-be merged config if these ops were applied. */
  readonly merged: MergedResult;
  /** The would-be new value of each modified layer (layerId → value). */
  readonly modifiedLayers: ReadonlyMap<LayerId, unknown>;
  /** The input ops (for the audit trail / debugging). */
  readonly ops: readonly Op[];
}

export interface ApplyResult extends PreviewResult {
  /** ISO timestamp of when the apply completed. */
  readonly appliedAt: string;
  /** The author id passed to apply(). */
  readonly author: string;
}

export class MutatorError extends Error {
  override readonly cause: unknown;
  readonly op?: Op;
  constructor(message: string, cause?: unknown, op?: Op) {
    super(message);
    this.name = "MutatorError";
    this.cause = cause;
    if (op !== undefined) this.op = op;
  }
}

export class Mutator {
  readonly #source: Source;
  readonly #host: ValidatedHost;

  constructor(source: Source, host: ValidatedHost) {
    this.#source = source;
    this.#host = host;
  }

  /**
   * Preview the result of applying these ops without persisting.
   * Throws MutatorError if any op fails or the merged result fails
   * validation (including floor enforcement).
   */
  async preview(ops: readonly Op[]): Promise<PreviewResult> {
    if (ops.length === 0) {
      // No-op preview — current merged state.
      return {
        merged: await this.#currentMerged(),
        modifiedLayers: new Map(),
        ops,
      };
    }

    // Group ops by target layer.
    const opsByLayer = new Map<LayerId, Op[]>();
    for (const op of ops) {
      const existing = opsByLayer.get(op.layer);
      if (existing === undefined) {
        opsByLayer.set(op.layer, [op]);
      } else {
        existing.push(op);
      }
    }

    // Read every layer's current value (we'll clone the ones being
    // modified and pass the rest through unchanged).
    const refs = await this.#source.list();
    const knownLayerIds = new Set(refs.map((r) => r.id));
    for (const layerId of opsByLayer.keys()) {
      if (!knownLayerIds.has(layerId)) {
        throw new MutatorError(
          `Mutator: op targets unknown layer "${layerId}" — known layers: ${[...knownLayerIds].join(", ")}`,
        );
      }
    }

    const modifiedLayers = new Map<LayerId, unknown>();
    const layersForMerge: Layer[] = [];
    for (const ref of refs) {
      const current = await this.#source.read(ref);
      const layerOps = opsByLayer.get(ref.id);
      if (layerOps === undefined) {
        layersForMerge.push({ id: ref.id, value: current });
        continue;
      }
      // Apply this layer's ops in sequence, cloning along the way.
      let working: unknown = current;
      for (const op of layerOps) {
        try {
          working = applyOpExtended(working, op);
        } catch (err) {
          if (err instanceof OpError) {
            throw new MutatorError(
              `Mutator: op "${op.op}" failed on layer "${op.layer}" at path ${formatPath(op.path)}: ${err.message}`,
              err,
              op,
            );
          }
          throw err;
        }
      }
      modifiedLayers.set(ref.id, working);
      layersForMerge.push({ id: ref.id, value: working });
    }

    // Re-merge + validate.
    const schema = composeSchema(this.#host);
    let merged: MergedResult;
    try {
      merged = merge(layersForMerge, schema);
    } catch (err) {
      throw new MutatorError(
        `Mutator: merged result failed validation — ${(err as Error).message}`,
        err,
      );
    }

    return { merged, modifiedLayers, ops };
  }

  /**
   * Apply ops to the source. All-or-nothing: if preview() throws, no
   * writes happen. On success, every modified layer is written back.
   */
  async apply(ops: readonly Op[], author: string): Promise<ApplyResult> {
    const preview = await this.preview(ops);
    if (preview.modifiedLayers.size === 0) {
      return {
        ...preview,
        appliedAt: new Date().toISOString(),
        author,
      };
    }
    // Write every modified layer. If a write fails midway, the
    // already-written layers are persisted. That's a known limitation
    // of any non-transactional Source; FilesystemSource is similar.
    // For Phase 2 with InMemorySource this is fine. A future GitSource
    // would wrap the writes in a single commit for atomicity.
    for (const [layerId, value] of preview.modifiedLayers) {
      await this.#source.write({ id: layerId }, value);
    }
    return {
      ...preview,
      appliedAt: new Date().toISOString(),
      author,
    };
  }

  /** Read the current merged state without applying any ops. */
  async #currentMerged(): Promise<MergedResult> {
    const refs = await this.#source.list();
    const layers: Layer[] = [];
    for (const ref of refs) {
      layers.push({ id: ref.id, value: await this.#source.read(ref) });
    }
    return merge(layers, composeSchema(this.#host));
  }
}

/**
 * Extended applyOp that handles list.* operations (Phase 2.6).
 *
 * applyOp() in @plugin/core only handles set/unset; list.add /
 * list.update / list.remove / list.reorder are stubs. The Mutator
 * needs them — that's this iteration.
 */
function applyOpExtended(input: unknown, op: Op): unknown {
  switch (op.op) {
    case "set":
    case "unset":
      return applyOp(input, op);
    case "list.add":
      return applyListAdd(input, op);
    case "list.update":
      return applyListUpdate(input, op);
    case "list.remove":
      return applyListRemove(input, op);
    case "list.reorder":
      return applyListReorder(input, op);
    default: {
      const _exhaustive: never = op;
      throw new OpError(
        `applyOpExtended: unknown op type "${(_exhaustive as { op: string }).op}"`,
        _exhaustive as Op,
      );
    }
  }
}

function navigateToList(
  input: unknown,
  path: readonly (string | number)[],
  op: Op,
): readonly unknown[] {
  const list = pickAtPath(input, path);
  if (list === undefined) return []; // treat absent as empty
  if (!Array.isArray(list)) {
    throw new OpError(
      `op "${op.op}" path ${formatPath(path)} does not point to a list`,
      op,
    );
  }
  return list;
}

function applyListAdd(input: unknown, op: ListAddOp): unknown {
  const list = navigateToList(input, op.path, op);
  // Append. Duplicate-id detection is the merger's job at merge time.
  return setAtPath(input, op.path, [...list, op.item]);
}

function applyListUpdate(input: unknown, op: ListUpdateOp): unknown {
  const list = navigateToList(input, op.path, op);
  const next = list.map((item) => {
    if (
      typeof item === "object" &&
      item !== null &&
      "id" in (item as Record<string, unknown>) &&
      (item as Record<string, unknown>)["id"] === op.identity
    ) {
      return { ...(item as Record<string, unknown>), ...op.patch };
    }
    return item;
  });
  return setAtPath(input, op.path, next);
}

function applyListRemove(input: unknown, op: ListRemoveOp): unknown {
  const list = navigateToList(input, op.path, op);
  const next = list.filter(
    (item) =>
      !(
        typeof item === "object" &&
        item !== null &&
        "id" in (item as Record<string, unknown>) &&
        (item as Record<string, unknown>)["id"] === op.identity
      ),
  );
  return setAtPath(input, op.path, next);
}

function applyListReorder(input: unknown, op: ListReorderOp): unknown {
  const list = navigateToList(input, op.path, op);
  // Index by identity, then emit in the requested order. Items not
  // mentioned in `identities` come AFTER the reordered ones (preserves
  // them but pushes to the end — a deliberate choice; the alternative
  // would be to drop them which is more destructive).
  const byId = new Map<string, unknown>();
  const unmentioned: unknown[] = [];
  for (const item of list) {
    if (
      typeof item === "object" &&
      item !== null &&
      "id" in (item as Record<string, unknown>)
    ) {
      const id = (item as Record<string, unknown>)["id"];
      if (typeof id === "string" && op.identities.includes(id)) {
        byId.set(id, item);
        continue;
      }
    }
    unmentioned.push(item);
  }
  const reordered: unknown[] = [];
  for (const id of op.identities) {
    const item = byId.get(id);
    if (item !== undefined) reordered.push(item);
  }
  return setAtPath(input, op.path, [...reordered, ...unmentioned]);
}

// ----------------------------------------------------------------------
// Pure path helpers (duplicated from @plugin/core/ops.ts internals)
// Kept local to avoid making them public from core.
// ----------------------------------------------------------------------

function pickAtPath(
  root: unknown,
  path: readonly (string | number)[],
): unknown {
  let curr: unknown = root;
  for (const seg of path) {
    if (curr === undefined || curr === null) return undefined;
    if (typeof seg === "number") {
      if (!Array.isArray(curr)) return undefined;
      curr = curr[seg];
    } else {
      if (typeof curr !== "object" || Array.isArray(curr)) return undefined;
      curr = (curr as Record<string, unknown>)[seg];
    }
  }
  return curr;
}

function setAtPath(
  input: unknown,
  path: readonly (string | number)[],
  value: unknown,
): unknown {
  if (path.length === 0) return value;
  const head = path[0] as string | number;
  const rest = path.slice(1);
  if (typeof head === "number") {
    const arr = Array.isArray(input) ? [...input] : [];
    arr[head] = setAtPath(arr[head], rest, value);
    return arr;
  }
  const obj =
    typeof input === "object" && input !== null && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>) }
      : {};
  obj[head] = setAtPath(obj[head], rest, value);
  return obj;
}

function formatPath(path: readonly (string | number)[]): string {
  if (path.length === 0) return "(root)";
  return path
    .map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`))
    .join("");
}

/**
 * Convenience: build a Mutator from a ValidatedHost.
 *
 * Note: the Resolver parameter is unused here — Mutator reads the
 * source directly. Future iteration: have Resolver and Mutator share
 * a unit of caching, but Phase 2.6 keeps them independent.
 */
export function createMutator(
  host: ValidatedHost,
  _resolver?: Resolver,
): Mutator {
  return new Mutator(host.source, host);
}
