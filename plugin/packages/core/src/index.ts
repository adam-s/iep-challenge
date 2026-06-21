/**
 * `@plugin/core` — the contract package.
 *
 * Every plugin imports from here. Every host implements against the
 * types declared here. Nothing else.
 *
 * ## Factory-function naming convention
 *
 * The package exposes two prefixes for factory functions. The
 * distinction is load-bearing (D-0035):
 *
 *   `create*` — returns a typed REFERENCE, REGISTRY, or RUNTIME
 *               handle. The returned value is an opaque token the
 *               host's registry binds an implementation to.
 *               Examples: `createApiRef`, `createActionRef`,
 *               `createRouteRef`, `createExternalRouteRef`,
 *               `createExtensionDataRef`, `createExtensionPoint`,
 *               `createExtension`, `createRealtimeTopic`,
 *               `createHost`, `createMutator`, `createResolver`.
 *
 *   `define*` — returns a plugin CONTRIBUTION payload. The returned
 *               value plugs into a `contributes.<slot>` field on a
 *               plugin manifest; the host wires it at activation.
 *               Examples: `definePlugin`, `defineServerAction`,
 *               `defineStateMachine`.
 *
 * As a fresh-reader heuristic: if the result has an `.id` and serves
 * as a typed key, it's `create*`. If the result is something the
 * plugin's `contributes` map lists, it's `define*`.
 *
 * ## Registry method naming convention
 *
 * Registry classes (ApiRegistry, ExtensionPointRegistry,
 * ServerActionRegistry, StateMachineRegistry, TableRegistry,
 * RealtimeBus) share a core verb set with lifecycle-specific
 * additions:
 *
 *   `register(...)`      — declare-once write to an ApiRef-style
 *                          single-value registry (ApiRegistry,
 *                          ServerActionRegistry, StateMachineRegistry,
 *                          TableRegistry).
 *   `declarePoint(...)`  — declare-once write to a multi-value
 *                          accumulator (ExtensionPointRegistry).
 *   `declareTopic(...)`  — declare-once write to a pub-sub slot
 *                          (RealtimeBus).
 *   `contribute(...)`    — append to a declared multi-value slot
 *                          (ExtensionPointRegistry).
 *   `publish(...)`       — fan-out to a declared pub-sub slot
 *                          (RealtimeBus).
 *
 * The verbs differ because the lifecycles differ. ApiRefs are
 * register-once, single-value; extension points are
 * declare-once-and-contribute-many; topics are
 * declare-once-and-publish-many. The verbs match the lifecycle, not
 * the implementation type.
 *
 * Secondary introspection (`get`, `has`, `list`, `ids`) is consistent
 * across registries where the lifecycle makes the operation
 * meaningful. Calling `has(qualifiedName)` works on every registry
 * that supports it; `list()` returns the entry array.
 */

export { definePlugin } from "./definePlugin.js";
export { defineModule, type ModuleManifest } from "./defineModule.js";
export { createApiRef } from "./apiRef.js";
export { createActionRef } from "./actionRef.js";
export {
  identityApiRef,
  requestContextApiRef,
  loggerApiRef,
  type IdentityApi,
  type RequestContextApi,
  type LoggerApi,
  type Persona,
  type PersonaKind,
} from "./hostApis.js";
export {
  accessControlApiRef,
  type AccessControlApi,
  type AccessControlContributions,
  type AccessEdge,
  type AccessPrincipal,
  type CanResult,
  type EdgeProjectionDef,
  type NodeKindDef,
  type PersonaKindDef,
  type PolicyDef,
  type PolicyExpression,
  type PolicyRef,
  type PredicateDef,
  type TargetShape,
} from "./accessControl.js";
export { createExternalRouteRef, createRouteRef } from "./routeRef.js";
export { ApiRegistry } from "./apiRegistry.js";
// External review #3 P2/P3 #5: TEST_API_OVERRIDE_TOKEN +
// TestApiOverrideToken are intentionally NOT re-exported here.
// They live behind `@plugin/core/testing` so production callers
// importing from the public barrel cannot reach the override
// path. Test harness code (e.g. createTestHost) imports from
// the testing subpath explicitly.
export { createExtensionPoint } from "./extensionPoint.js";
export { ExtensionPointRegistry } from "./extensionPointRegistry.js";
export { c, SchemaError } from "./schema.js";
export { applyOp, OpError } from "./ops.js";
export { pathKey, parsePathKey } from "./pathUtils.js";
export { defineServerAction } from "./serverAction.js";
export type {
  AnyServerAction,
  ResolvedDeps,
  ServerAction,
  ServerActionContext,
} from "./serverAction.js";
export { defineStateMachine, isStateMachineSpec } from "./stateMachine.js";
export {
  isTableContribution,
  tableSqlName,
  type TableContribution,
  type TableMap,
} from "./tables.js";
export { createRealtimeTopic } from "./realtime.js";
export type {
  RealtimeTopic,
  RealtimeSubscriber,
  RealtimeUnsubscribe,
} from "./realtime.js";
export {
  createExtension,
  createExtensionDataRef,
  createExtensionInput,
  extensionId,
} from "./extensions.js";
export type {
  AttachTo,
  ExtensionDataRef,
  ExtensionDataValue,
  ExtensionDefinition,
  ExtensionFactoryContext,
  ExtensionInput,
  ResolvedInputs,
  ResolvedInputValue,
  ResolvedInputArray,
} from "./extensions.js";
export type {
  StateMachineSpec,
  StateMachineContribution,
  AnyStateMachine,
  AnyActorRef,
  EventObject,
} from "./stateMachine.js";

export type {
  ActionRef,
  ApiRef,
  AuditEvent,
  ExtensionPoint,
  ExternalRouteRef,
  Plugin,
  PluginApiContext,
  PluginAuditorContext,
  PluginConfigContext,
  PluginContext,
  PluginContributes,
  PluginCrossActionContext,
  PluginDbContext,
  PluginExtensionPointContext,
  PluginLifecycleContext,
  PluginLogger,
  PluginManifest,
  PluginMetadata,
  PluginOpHandler,
  PluginOpHandlerContext,
  PluginOpsContext,
  PluginRealtimeContext,
  PluginStateMachineContext,
  ServerActionApiContext,
  RouteRef,
  SnapshotStore,
} from "./types.js";

export type {
  Bindingness,
  FieldMeta,
  FormDescriptor,
  Infer,
  ListMergeStrategy,
  SchemaKind,
  SchemaNode,
} from "./schema.js";

export type {
  LayerId,
  ListAddOp,
  ListRemoveOp,
  ListReorderOp,
  ListUpdateOp,
  Op,
  Path,
  SetOp,
  UnsetOp,
} from "./ops.js";
