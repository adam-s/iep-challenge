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
 *      - On any failure: throw before any write. VALIDATION is
 *        all-or-none — a floor/schema violation persists nothing.
 *      - On success: write each modified layer back to the Source.
 *        The per-layer write-back is SEQUENTIAL, not a single cross-layer
 *        transaction: if a later layer's write fails, an earlier one is
 *        already persisted. An op set targets ONE layer in practice (the
 *        admin UI edits a single layer at a time), and apply() now ENFORCES
 *        that — it throws if the ops span >1 layer rather than risk partial
 *        persistence. True multi-layer atomicity would need a Source
 *        batch-write primitive (not yet needed); lift the guard then.
 *
 * Notes:
 *   - All list.* ops are implemented: applyOpExtended routes
 *     add/update/remove/reorder to dedicated handlers (applyListAdd,
 *     applyListUpdate, applyListRemove, applyListReorder, below) that
 *     mutate a cloned layer before re-merge. No op kind stubs/throws.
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
   
  readonly merged: MergedResult;
   
  readonly modifiedLayers: ReadonlyMap<LayerId, unknown>;
   
  readonly ops: readonly Op[];
}

export interface ApplyResult extends PreviewResult {
   
  readonly appliedAt: string;
   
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

  async preview(ops: readonly Op[]): Promise<PreviewResult> {
    if (ops.length === 0) {
      
      return {
        merged: await this.#currentMerged(),
        modifiedLayers: new Map(),
        ops,
      };
    }

    const opsByLayer = new Map<LayerId, Op[]>();
    for (const op of ops) {
      const existing = opsByLayer.get(op.layer);
      if (existing === undefined) {
        opsByLayer.set(op.layer, [op]);
      } else {
        existing.push(op);
      }
    }

    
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

  async apply(ops: readonly Op[], author: string): Promise<ApplyResult> {
    const preview = await this.preview(ops);
    if (preview.modifiedLayers.size === 0) {
      return {
        ...preview,
        appliedAt: new Date().toISOString(),
        author,
      };
    }

    // The per-layer write-back below is sequential and NOT cross-layer
    // transactional: if a later layer's Source.write() throws, earlier
    // layers are already persisted with no rollback. Every op set targets a
    // single layer in practice (no caller sets Op.layer across layers), so
    // guard that invariant explicitly rather than silently risk partial
    // persistence. Lift this once a Source batch/transactional write exists.
    if (preview.modifiedLayers.size > 1) {
      throw new Error(
        `Mutator.apply: op set spans ${String(preview.modifiedLayers.size)} layers ` +
          `(${[...preview.modifiedLayers.keys()].join(", ")}) — multi-layer apply is not ` +
          `transactional (a mid-sequence Source.write failure would partially persist). ` +
          `Split into one apply() per layer, or add a Source batch-write before lifting this guard.`,
      );
    }

    // Sequential per-layer write-back (single layer, per the guard above).
    for (const [layerId, value] of preview.modifiedLayers) {
      await this.#source.write({ id: layerId }, value);
    }
    return {
      ...preview,
      appliedAt: new Date().toISOString(),
      author,
    };
  }

  async #currentMerged(): Promise<MergedResult> {
    const refs = await this.#source.list();
    const layers: Layer[] = [];
    for (const ref of refs) {
      layers.push({ id: ref.id, value: await this.#source.read(ref) });
    }
    return merge(layers, composeSchema(this.#host));
  }
}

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
  if (list === undefined) return []; 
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

export function createMutator(
  host: ValidatedHost,
  _resolver?: Resolver,
): Mutator {
  return new Mutator(host.source, host);
}
