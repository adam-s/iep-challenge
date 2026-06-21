/**
 * `@plugin/runtime` — host services.
 *
 * Phase-by-phase build-out:
 *   Phase 2.1 — Source interface + InMemorySource           (this iteration)
 *   Phase 2.2 — createHost Phase 1 validation               (iteration 2.2)
 *   Phase 2.3 — createHost Phase 2 activation               (iteration 2.3)
 *   Phase 2.4 — Resolver (cache + invalidate)               (iteration 2.4)
 *   Phase 2.5 — Merger (scalars + lists + floor)            (iteration 2.5)
 *   Phase 2.6 — Mutator (preview + apply ops)               (iteration 2.6)
 *   Phase 2.7 — Plugin-scoped services from pluginMetadata  (iteration 2.7)
 *   Phase 2.8 — createTestHost                              (iteration 2.8)
 *
 *   Phase 5 — FilesystemSource (when the host app needs YAML on disk)
 */

export type { LayerRef, Source } from "./source.js";
export { InMemorySource } from "./inMemorySource.js";
export {
  FilesystemSource,
  type FilesystemSourceOptions,
} from "./filesystemSource.js";
export {
  createHost,
  HostValidationError,
  type HostConfig,
  type ValidatedHost,
} from "./createHost.js";
export { activate, type HostInstance } from "./activate.js";
export {
  ServerActionRegistry,
  type RunServerActionOptions,
  type ServerActionEntry,
  type ServerActionInvocationResult,
} from "./serverActionRegistry.js";
export {
  StateMachineRegistry,
  type StateMachineEntry,
} from "./stateMachineRegistry.js";
export {
  TableRegistry,
  type TableEntry,
} from "./tableRegistry.js";
export {
  RealtimeBus,
  type RealtimePublishResult,
  type RealtimeTopicEntry,
} from "./realtimeBus.js";
export { ExtensionRegistry } from "./extensionRegistry.js";
export { Auditor } from "./auditor.js";
export {
  InMemoryAuditWriter,
  type AuditOutcome,
  type AuditRecord,
  type AuditWriter,
} from "./auditWriter.js";
export {
  topologicalSort,
  CycleError,
  type TopoSortResult,
} from "./topologicalSort.js";
export {
  merge,
  type Layer,
  type MergedResult,
  type ProvenanceMap,
} from "./merger.js";
export { Resolver, composeSchema, createResolver } from "./resolver.js";
export {
  Mutator,
  MutatorError,
  createMutator,
  type ApplyResult,
  type PreviewResult,
} from "./mutator.js";
export {
  createTestHost,
  type CreateTestHostOptions,
  type TestHost,
} from "./createTestHost.js";
export { hmrSingleton, type HmrSingleton } from "./hmrSingleton.js";
export {
  getServerApi,
  runWithServerApi,
  tryGetServerApiScope,
  type ServerApiScope,
} from "./serverApi.js";
export {
  notFound,
  NotFoundError,
  isNotFoundError,
} from "./notFound.js";
export { applySqliteSchema } from "./applySqliteSchema.js";
