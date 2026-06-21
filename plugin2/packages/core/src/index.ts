/**
 * `@plugin/core` — the contract package.
 *
 * Every plugin imports from here. Every host implements against the
 * types declared here. Nothing else.
 */

export { definePlugin } from "./definePlugin.js";
export { createApiRef } from "./apiRef.js";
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
export { ApiRegistry } from "./apiRegistry.js";

export { createExtensionPoint } from "./extensionPoint.js";
export { ExtensionPointRegistry } from "./extensionPointRegistry.js";
export { c, SchemaError } from "./schema.js";
export { applyOp, OpError } from "./ops.js";
export { pathKey } from "./pathUtils.js";
export { humanizeIdentifier } from "./humanizeIdentifier.js";
export { isDefined, isFamilyReader } from "./typeGuards.js";
export { defineServerAction } from "./serverAction.js";
export type {
  AnyServerAction,
  ResolvedDeps,
  ServerAction,
  ServerActionContext,
} from "./serverAction.js";
export { defineStateMachine, isStateMachineSpec } from "./stateMachine.js";
export {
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
  PluginCrossActionContext,
  PluginDbContext,
  PluginExtensionPointContext,
  PluginLifecycleContext,
  PluginLogger,
  PluginManifest,
  PluginOpHandler,
  PluginOpsContext,
  PluginRealtimeContext,
  PluginStateMachineContext,
  ServerActionApiContext,
  RouteRef,
  SnapshotStore,
} from "./types.js";

export type {
  FormDescriptor,
  Infer,
  ListMergeStrategy,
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
} from "./ops.js";
