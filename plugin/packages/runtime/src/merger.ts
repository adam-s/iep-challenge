/**
 * Merger — composes a stack of ordered layers into a single merged
 * config, tracking provenance per leaf.
 *
 * Per design doc §9 runtime model:
 *   - Scalars and objects: last-write-wins (highest layer overrides)
 *   - Floor-marked fields: higher layers may not LOOSEN — the
 *     merger only accepts overrides that pass the schema's validate()
 *     for floor enforcement. Concretely: if federal sets
 *     severity="block" as a floor, district may set severity="block"
 *     (no-op) but not "off" (loosens — would silently weaken a legal
 *     floor). The schema's enum validator doesn't catch this on its
 *     own; the MERGER does the comparison.
 *   - Lists: strategy declared via the schema's mergeStrategy:
 *       "replace" — higher layer's list replaces lower's
 *       "keyed"   — merge items by identityField (most common)
 *       "union"   — concat + dedupe by identity (or value if scalar)
 *       "ops"     — layer is a list of {add, remove, reorder} ops
 *                   applied to the lower layer's list
 *
 * Provenance is computed during the walk: for every leaf in the
 * merged result, record which layer wrote it. The admin UI uses this
 * to show "from federal / state / district" chips.
 *
 * Floor enforcement in Phase 1 (this iteration): scalar / enum only.
 * For an enum-typed floor field, the merger keeps the LOWER-LAYER
 * (more-strict) value when a higher layer attempts to loosen.
 * "Stricter" is currently defined as "earlier in the enumValues
 * array" — which matches the convention severity = ["block","warn","off"]
 * where index 0 is strictest. Document this in the schema author's
 * guide once it exists; for now, the enum order IS the strictness
 * gradient.
 */
import { pathKey } from "@plugin/core";
import type {
  FormDescriptor,
  ListMergeStrategy,
  SchemaNode,
} from "@plugin/core";

/** Map from path string ("a.b[3].c") to the layer id that wrote it. */
export type ProvenanceMap = ReadonlyMap<string, string>;

export interface MergedResult<T = unknown> {
  readonly value: T;
  readonly provenance: ProvenanceMap;
}

/** One layer in the merger input. Order matters: index 0 is lowest. */
export interface Layer {
  readonly id: string;
  readonly value: unknown;
}

/**
 * Merge a stack of ordered layers under a schema.
 *
 * `schema` describes the shape (and merge metadata) of the top-level
 * value. Lower-indexed layers are overridden by higher-indexed ones
 * EXCEPT where the schema marks a field as `floor` and a higher layer
 * would loosen the value (per the enum-order strictness convention).
 */
export function merge<T>(
  layers: readonly Layer[],
  schema: SchemaNode<T>,
): MergedResult<T> {
  const provenance = new Map<string, string>();
  const merged = mergeAtPath(layers, schema, [], provenance);
  // Final validation: ensure the merged result type-checks. Any floor
  // violation that the per-step merger let through (shouldn't happen,
  // but defense in depth) gets caught here.
  const value = schema.validate(merged);
  return { value, provenance };
}

/**
 * Recursive merge driver. Walks the schema; per-node logic picks the
 * effective value across layers; records provenance for every leaf.
 */
function mergeAtPath(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  switch (schema.kind) {
    case "object":
      return mergeObject(layers, schema, path, provenance);
    case "list":
      return mergeList(layers, schema, path, provenance);
    case "string":
    case "number":
    case "boolean":
    case "enum":
      return mergeScalar(layers, schema, path, provenance);
  }
}

// ----------------------------------------------------------------------
// Scalar merge — last-write-wins, with floor enforcement
// ----------------------------------------------------------------------

function mergeScalar(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  let effective: { value: unknown; layerId: string } | undefined;
  for (const layer of layers) {
    const v = pickAtPath(layer.value, path);
    if (v === undefined) continue;
    if (effective === undefined) {
      effective = { value: v, layerId: layer.id };
      continue;
    }
    // Floor enforcement for enum: don't accept loosening overrides.
    if (
      schema.kind === "enum" &&
      schema.meta.bindingness === "floor" &&
      schema.meta.enumValues !== undefined
    ) {
      const order = schema.meta.enumValues;
      const lowerIdx = order.indexOf(effective.value as string);
      const upperIdx = order.indexOf(v as string);
      if (lowerIdx !== -1 && upperIdx !== -1 && upperIdx > lowerIdx) {
        // Higher layer would loosen — keep the stricter (lower) value.
        // Log? In Phase 2.7 we'd warn via the host logger; for now,
        // silent (caller can detect via provenance).
        continue;
      }
    }
    effective = { value: v, layerId: layer.id };
  }
  if (effective !== undefined) {
    provenance.set(pathKey(path), effective.layerId);
    return effective.value;
  }
  // Nothing in any layer — leave to the schema's default/optional handling.
  return undefined;
}

// ----------------------------------------------------------------------
// Object merge — recurse per field
// ----------------------------------------------------------------------

function mergeObject(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): Record<string, unknown> {
  const desc = schema.describe();
  const fields = desc.fields ?? {};
  const result: Record<string, unknown> = {};
  for (const [key, childDesc] of Object.entries(fields)) {
    const childSchema = childSchemaFromDescriptor(childDesc);
    if (childSchema === undefined) continue;
    const childPath = [...path, key];
    const childValue = mergeAtPath(layers, childSchema, childPath, provenance);
    if (childValue !== undefined) {
      result[key] = childValue;
    }
  }
  return result;
}

/**
 * Reconstruct a minimal SchemaNode-shaped object from a FormDescriptor
 * so the merger can recurse uniformly. The merger walks via descriptors
 * (data) rather than the original SchemaNode tree because the schema's
 * `describe()` is the inspectable surface; we don't want to peek at
 * private fields.
 *
 * For Phase 2, the reconstructed object only needs `kind`, `meta`, and
 * `describe()` returning the original descriptor. validate() is not
 * called recursively (the top-level merge() does a final validate).
 */
function childSchemaFromDescriptor(desc: FormDescriptor): SchemaNode | undefined {
  if (desc === undefined) return undefined;
  return {
    kind: desc.kind,
    meta: descriptorToMeta(desc),
    identityField: null,
    validate: (input: unknown) => input,
    describe: () => desc,
  };
}

function descriptorToMeta(desc: FormDescriptor): SchemaNode["meta"] {
  const meta: { -readonly [K in keyof SchemaNode["meta"]]: SchemaNode["meta"][K] } =
    {};
  if (desc.label !== undefined) meta.label = desc.label;
  if (desc.description !== undefined) meta.description = desc.description;
  if (desc.optional !== undefined) meta.optional = desc.optional;
  if (desc.defaultValue !== undefined) meta.defaultValue = desc.defaultValue;
  if (desc.widget !== undefined) meta.widget = desc.widget;
  if (desc.identity !== undefined) meta.identity = desc.identity;
  if (desc.enumValues !== undefined) meta.enumValues = desc.enumValues;
  if (desc.mergeStrategy !== undefined) meta.mergeStrategy = desc.mergeStrategy;
  if (desc.orderable !== undefined) meta.orderable = desc.orderable;
  if (desc.bindingness !== undefined) meta.bindingness = desc.bindingness;
  return meta;
}

// ----------------------------------------------------------------------
// List merge — strategy-dispatched
// ----------------------------------------------------------------------

function mergeList(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): readonly unknown[] {
  const desc = schema.describe();
  const strategy: ListMergeStrategy = desc.mergeStrategy ?? "replace";

  switch (strategy) {
    case "replace":
      return mergeListReplace(layers, path, provenance);
    case "keyed":
      return mergeListKeyed(layers, desc, path, provenance);
    case "union":
      return mergeListUnion(layers, desc, path, provenance);
    case "ops":
      throw new Error(
        `merger: list strategy "ops" is not yet implemented (lands in Phase 2.6 alongside the Mutator's op-based primitives)`,
      );
  }
}

function mergeListReplace(
  layers: readonly Layer[],
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): readonly unknown[] {
  // Find the highest layer whose list is defined; that's the answer.
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i];
    if (layer === undefined) continue;
    const v = pickAtPath(layer.value, path);
    if (Array.isArray(v)) {
      provenance.set(pathKey(path), layer.id);
      return v;
    }
  }
  return [];
}

function mergeListKeyed(
  layers: readonly Layer[],
  desc: FormDescriptor,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): readonly unknown[] {
  const identityField = desc.identityField;
  if (identityField === undefined) {
    return mergeListReplace(layers, path, provenance);
  }
  const itemDesc = desc.itemDescriptor;

  // For each identity, collect every layer's version of that item in
  // layer order. Then merge field-by-field (D-0012 close: floor
  // enforcement now applies INSIDE list items, not just top-level
  // scalars).
  const itemsByIdentity = new Map<
    string,
    Array<{ id: string; value: Record<string, unknown> }>
  >();
  const order: string[] = [];

  for (const layer of layers) {
    const v = pickAtPath(layer.value, path);
    if (!Array.isArray(v)) continue;
    for (const raw of v) {
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) continue;
      const id = (raw as Record<string, unknown>)[identityField];
      if (typeof id !== "string" && typeof id !== "number") continue;
      const key = String(id);
      if (!itemsByIdentity.has(key)) {
        itemsByIdentity.set(key, []);
        order.push(key);
      }
      itemsByIdentity
        .get(key)!
        .push({ id: layer.id, value: raw as Record<string, unknown> });
    }
  }

  const result: unknown[] = [];
  for (let i = 0; i < order.length; i += 1) {
    const key = order[i];
    if (key === undefined) continue;
    const layerItems = itemsByIdentity.get(key);
    if (layerItems === undefined || layerItems.length === 0) continue;
    const itemPath = [...path, i];
    if (itemDesc?.kind === "object") {
      result.push(
        mergeKeyedItemFields(layerItems, itemDesc, itemPath, provenance),
      );
    } else {
      // No item descriptor or scalar item — last layer wins.
      const last = layerItems[layerItems.length - 1];
      if (last !== undefined) {
        result.push(last.value);
        provenance.set(pathKey(itemPath), last.id);
      }
    }
  }
  return result;
}

/**
 * Per-field merge for a keyed-list item across multiple layer instances.
 * Closes D-0012 (floor at top of item) and D-0016 (floor inside nested
 * objects within items). Walks the item descriptor recursively so a
 * field of any kind — scalar, enum, object, list — gets the merge
 * treatment its kind demands. Without this, nested objects (e.g.
 * `audiences[].predicate`) were stored wholesale and any floor on
 * their child fields was bypassed.
 */
function mergeKeyedItemFields(
  layerItems: ReadonlyArray<{ id: string; value: Record<string, unknown> }>,
  itemDesc: FormDescriptor,
  basePath: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): Record<string, unknown> {
  const fields = itemDesc.fields ?? {};
  const result: Record<string, unknown> = {};
  for (const [key, childDesc] of Object.entries(fields)) {
    const fieldPath = [...basePath, key];
    const fieldLayers: Array<{ id: string; value: unknown }> = [];
    for (const li of layerItems) {
      const v = li.value[key];
      if (v === undefined) continue;
      fieldLayers.push({ id: li.id, value: v });
    }
    if (fieldLayers.length === 0) continue;
    const merged = mergeNestedField(
      fieldLayers,
      childDesc,
      fieldPath,
      provenance,
    );
    if (merged !== undefined) result[key] = merged;
  }
  return result;
}

/**
 * Recursive merge of a single field value across layers, given the
 * field's descriptor. Mirrors `mergeAtPath`'s dispatch but operates on
 * pre-extracted per-layer values rather than re-walking from each
 * layer's root via pickAtPath — the layer values here are already
 * scoped to the field's subtree.
 */
function mergeNestedField(
  fieldLayers: ReadonlyArray<{ id: string; value: unknown }>,
  desc: FormDescriptor,
  provenancePath: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  if (desc.kind === "object") {
    return mergeNestedObject(fieldLayers, desc, provenancePath, provenance);
  }
  if (desc.kind === "list") {
    // Nested lists inside keyed-list items aren't fully merged in this
    // iteration — last-write-wins as a documented limitation. Phase 7
    // will revisit if a real plugin needs deep-nested keyed merging.
    const last = fieldLayers[fieldLayers.length - 1];
    if (last === undefined) return undefined;
    provenance.set(pathKey(provenancePath), last.id);
    return last.value;
  }
  return mergeNestedScalar(fieldLayers, desc, provenancePath, provenance);
}

function mergeNestedObject(
  fieldLayers: ReadonlyArray<{ id: string; value: unknown }>,
  desc: FormDescriptor,
  provenancePath: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): Record<string, unknown> {
  const fields = desc.fields ?? {};
  const result: Record<string, unknown> = {};
  for (const [key, childDesc] of Object.entries(fields)) {
    const childPath = [...provenancePath, key];
    const childLayers: Array<{ id: string; value: unknown }> = [];
    for (const fl of fieldLayers) {
      if (typeof fl.value !== "object" || fl.value === null) continue;
      if (Array.isArray(fl.value)) continue;
      const v = (fl.value as Record<string, unknown>)[key];
      if (v === undefined) continue;
      childLayers.push({ id: fl.id, value: v });
    }
    if (childLayers.length === 0) continue;
    const merged = mergeNestedField(childLayers, childDesc, childPath, provenance);
    if (merged !== undefined) result[key] = merged;
  }
  return result;
}

function mergeNestedScalar(
  fieldLayers: ReadonlyArray<{ id: string; value: unknown }>,
  desc: FormDescriptor,
  provenancePath: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  let effective: { value: unknown; layerId: string } | undefined;
  for (const fl of fieldLayers) {
    if (effective === undefined) {
      effective = { value: fl.value, layerId: fl.id };
      continue;
    }
    if (
      desc.kind === "enum" &&
      desc.bindingness === "floor" &&
      desc.enumValues !== undefined
    ) {
      const order = desc.enumValues;
      const lowerIdx = order.indexOf(effective.value as string);
      const upperIdx = order.indexOf(fl.value as string);
      if (lowerIdx !== -1 && upperIdx !== -1 && upperIdx > lowerIdx) continue;
    }
    effective = { value: fl.value, layerId: fl.id };
  }
  if (effective === undefined) return undefined;
  provenance.set(pathKey(provenancePath), effective.layerId);
  return effective.value;
}

function mergeListUnion(
  layers: readonly Layer[],
  desc: FormDescriptor,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): readonly unknown[] {
  const identityField = desc.identityField;
  const seen = new Set<string>();
  const result: unknown[] = [];

  for (const layer of layers) {
    const v = pickAtPath(layer.value, path);
    if (!Array.isArray(v)) continue;
    for (const raw of v) {
      let key: string;
      if (
        identityField !== undefined &&
        typeof raw === "object" &&
        raw !== null
      ) {
        const id = (raw as Record<string, unknown>)[identityField];
        if (typeof id !== "string" && typeof id !== "number") continue;
        key = String(id);
      } else {
        // Scalar item — use the value itself as the identity.
        key = JSON.stringify(raw);
      }
      if (seen.has(key)) continue;
      seen.add(key);
      const idx = result.length;
      result.push(raw);
      provenance.set(pathKey([...path, idx]), layer.id);
    }
  }
  return result;
}

// ----------------------------------------------------------------------
// Path utilities
// ----------------------------------------------------------------------

/** Pick the value at path in a possibly-nested object. */
function pickAtPath(
  root: unknown,
  path: ReadonlyArray<string | number>,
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

