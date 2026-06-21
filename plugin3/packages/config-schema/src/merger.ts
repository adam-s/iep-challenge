/**
 * Merger — composes a stack of ordered layers into a single merged config,
 * tracking provenance per leaf. Ported from plugin2's runtime/merger.ts
 * (its floor-loosening bug was already found + fixed there; this carries
 * the fix). Layer order is lowest-authority first: `[federal, state,
 * district]` means district is the highest layer and normally wins
 * (last-write-wins) — EXCEPT where a field is `.floor()`, where a higher
 * layer may TIGHTEN but never LOOSEN:
 *   - enum:   the declared enumValues order is the strictness gradient
 *             (index 0 strictest); a higher layer may move to a LOWER
 *             index, not a higher one.
 *   - number: LOWER is tighter (the deadline/floor semantic — overlays
 *             may lower `days`, never raise it). Reject a higher override.
 *   Any other type carrying `.floor()` THROWS (no protective direction)
 *   rather than silently last-write-wins.
 *
 * Lists merge by the schema's strategy: replace | keyed (by identityField)
 * | union (concat + dedupe). Provenance records which layer wrote each leaf,
 * for the inspect/dev tooling ("from federal / state / district").
 */
import type { FormDescriptor, ListMergeStrategy, SchemaNode } from "./schema.js";

/** Stable string key for a path, e.g. `.iep.timelines[0].days`. */
function pathKey(path: ReadonlyArray<string | number>): string {
  if (path.length === 0) return "(root)";
  return path.map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`)).join("");
}

export type ProvenanceMap = ReadonlyMap<string, string>;

export interface MergedResult<T = unknown> {
  readonly value: T;
  readonly provenance: ProvenanceMap;
}

export interface Layer {
  readonly id: string;
  readonly value: unknown;
}

const NO_DEFAULT = Symbol("noDefault");

/**
 * The schema's defaults, shaped as a config tree, to inject as the
 * lowest-priority layer. This is what makes a `.default()` the floor BASELINE:
 * a `.floor()` field whose value is omitted by every real layer is anchored to
 * its default, so an overlay still cannot loosen past it. It also ensures list
 * defaults survive the merge (a list absent in all real layers merges to `[]`,
 * which would otherwise short-circuit `validate()`'s default).
 */
function extractDefaults(desc: FormDescriptor): unknown | typeof NO_DEFAULT {
  if (desc.defaultValue !== undefined) return desc.defaultValue;
  if (desc.kind === "object") {
    const out: Record<string, unknown> = {};
    let any = false;
    for (const [key, child] of Object.entries(desc.fields ?? {})) {
      const d = extractDefaults(child);
      if (d !== NO_DEFAULT) {
        out[key] = d;
        any = true;
      }
    }
    return any ? out : NO_DEFAULT;
  }
  return NO_DEFAULT;
}

export function merge<T>(layers: readonly Layer[], schema: SchemaNode<T>): MergedResult<T> {
  const provenance = new Map<string, string>();
  // Defaults are the lowest-priority layer (provenance "default"), so floor
  // enforcement and list/scalar defaults all flow through the same merge.
  const defaults = extractDefaults(schema.describe());
  const allLayers: readonly Layer[] =
    defaults === NO_DEFAULT ? layers : [{ id: "default", value: defaults }, ...layers];
  const merged = mergeAtPath(allLayers, schema, [], provenance);
  const value = schema.validate(merged);
  return { value, provenance };
}

function mergeAtPath(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  if (schema.meta.bindingness === "floor" && (schema.kind === "object" || schema.kind === "list")) {
    throw new Error(
      `merger: .floor() is not supported on "${schema.kind}" fields — only enum ` +
        `(ordered) and number (lower = tighter) have a protective direction.`,
    );
  }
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

// Returns true when the candidate override must be REJECTED to honor a
// `.floor()` bindingness (keep the existing, more-protective value).
function floorRejectsOverride(
  kind: string,
  bindingness: string | undefined,
  enumValues: readonly string[] | undefined,
  effectiveValue: unknown,
  candidateValue: unknown,
): boolean {
  if (bindingness !== "floor") return false;
  if (kind === "enum" && enumValues !== undefined) {
    const lowerIdx = enumValues.indexOf(effectiveValue as string);
    const upperIdx = enumValues.indexOf(candidateValue as string);
    // Fail closed: if either value is malformed (not in the enum) we cannot
    // prove the override tightens, so REJECT it — keep the lower-layer value
    // (which then surfaces via validate() if it is the malformed one) rather
    // than silently letting a higher layer loosen past an unverifiable floor.
    if (lowerIdx === -1 || upperIdx === -1) return true;
    return upperIdx > lowerIdx;
  }
  if (kind === "number") {
    // Fail closed: a non-numeric baseline/override can't be proven a tightening.
    if (typeof effectiveValue !== "number" || typeof candidateValue !== "number") return true;
    return candidateValue > effectiveValue;
  }
  throw new Error(
    `merger: .floor() is not supported on "${kind}" fields — only enum ` +
      `(ordered) and number (lower = tighter) have a protective direction. ` +
      `Drop the floor bindingness or use a supported type.`,
  );
}

function mergeScalar(
  layers: readonly Layer[],
  schema: SchemaNode,
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  let effective: { value: unknown; layerId: string } | undefined;
  for (const layer of layers) {
    const v = pickAtPath(layer.value, path);
    // null (e.g. an empty YAML key `banner:`) is treated as absent, so the
    // default applies rather than failing type validation and crashing boot.
    if (v === undefined || v === null) continue;
    if (effective === undefined) {
      effective = { value: v, layerId: layer.id };
      continue;
    }
    if (
      floorRejectsOverride(schema.kind, schema.meta.bindingness, schema.meta.enumValues, effective.value, v)
    ) {
      continue;
    }
    effective = { value: v, layerId: layer.id };
  }
  if (effective !== undefined) {
    provenance.set(pathKey(path), effective.layerId);
    return effective.value;
  }
  return undefined;
}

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
    if (childValue !== undefined) result[key] = childValue;
  }
  return result;
}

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
  const meta: { -readonly [K in keyof SchemaNode["meta"]]: SchemaNode["meta"][K] } = {};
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
      throw new Error(`merger: list strategy "ops" is not implemented`);
  }
}

function mergeListReplace(
  layers: readonly Layer[],
  path: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): readonly unknown[] {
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
  if (identityField === undefined) return mergeListReplace(layers, path, provenance);
  const itemDesc = desc.itemDescriptor;

  const itemsByIdentity = new Map<string, Array<{ id: string; value: Record<string, unknown> }>>();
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
      itemsByIdentity.get(key)!.push({ id: layer.id, value: raw as Record<string, unknown> });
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
      result.push(mergeKeyedItemFields(layerItems, itemDesc, itemPath, provenance));
    } else {
      const last = layerItems[layerItems.length - 1];
      if (last !== undefined) {
        result.push(last.value);
        provenance.set(pathKey(itemPath), last.id);
      }
    }
  }
  return result;
}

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
      if (v === undefined || v === null) continue;
      fieldLayers.push({ id: li.id, value: v });
    }
    if (fieldLayers.length === 0) continue;
    const merged = mergeNestedField(fieldLayers, childDesc, fieldPath, provenance);
    if (merged !== undefined) result[key] = merged;
  }
  return result;
}

function mergeNestedField(
  fieldLayers: ReadonlyArray<{ id: string; value: unknown }>,
  desc: FormDescriptor,
  provenancePath: ReadonlyArray<string | number>,
  provenance: Map<string, string>,
): unknown {
  if (desc.bindingness === "floor" && (desc.kind === "object" || desc.kind === "list")) {
    throw new Error(
      `merger: .floor() is not supported on "${desc.kind}" fields — only enum ` +
        `(ordered) and number (lower = tighter) have a protective direction.`,
    );
  }
  if (desc.kind === "object") return mergeNestedObject(fieldLayers, desc, provenancePath, provenance);
  if (desc.kind === "list") {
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
      if (v === undefined || v === null) continue;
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
    if (floorRejectsOverride(desc.kind, desc.bindingness, desc.enumValues, effective.value, fl.value)) {
      continue;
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
      if (identityField !== undefined && typeof raw === "object" && raw !== null) {
        const id = (raw as Record<string, unknown>)[identityField];
        if (typeof id !== "string" && typeof id !== "number") continue;
        key = String(id);
      } else {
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

function pickAtPath(root: unknown, path: ReadonlyArray<string | number>): unknown {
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
