/**
 * @keystone/config-schema — per-plugin config contribution. This entry is
 * browser-safe (pure): the `c` builder, the layered merger, the Resolver,
 * the in-memory Source, the frontend-visibility projector, and the
 * JSON-schema exporter. The filesystem-backed Source is on `./node`.
 */
export {
  c,
  SchemaError,
  type Infer,
  type SchemaNode,
  type SchemaKind,
  type FieldMeta,
  type FormDescriptor,
  type Bindingness,
  type ListMergeStrategy,
  type Visibility,
} from "./schema.js";
export {
  merge,
  type Layer,
  type MergedResult,
  type ProvenanceMap,
} from "./merger.js";
export {
  Resolver,
  composeSchema,
  type ResolverCache,
  type SectionContribution,
} from "./resolver.js";
export { staticSource, stableHash, type Source, type LayerRef } from "./source.js";
export { projectFrontend } from "./visibility.js";
export { toJsonSchema } from "./jsonSchema.js";
