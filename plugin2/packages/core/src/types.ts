/**
 * Core types for the plugin framework.
 *
 * The design these come from:
 *   temp/plugin-first-app-design.md — sections 6 (plugin contract) +
 *   13 (cross-plugin coordination) + 1 (scope table).
 *
 * Anything in this file is part of the public contract — it flows from
 * `@plugin/core` to every plugin and to the host. Changes here ripple
 * everywhere.
 */
import type { AccessControlContributions } from "./accessControl.js";
import type { ServerAction } from "./serverAction.js";
import type {
  AnyActorRef,
  EventObject,
  StateMachineContribution,
} from "./stateMachine.js";
import type { TableContribution } from "./tables.js";
import type { RealtimeTopic } from "./realtime.js";
import type { ExtensionDefinition } from "./extensions.js";

 
export interface ApiRef<T> {
  readonly id: string;
   
  readonly _phantom?: T;
}

export interface ActionRef<I, O> {
  readonly id: string;
  readonly _phantomInput?: I;
  readonly _phantomOutput?: O;
}

export interface RouteRef<P extends Record<string, string>> {
  readonly id: string;
  readonly kind: "internal";
   
  readonly params: readonly (keyof P & string)[];
  readonly _phantomParams?: P;
}

export interface ExternalRouteRef<P extends Record<string, string>> {
  readonly id: string;
  readonly kind: "external";
  readonly params: readonly (keyof P & string)[];
  readonly _phantomParams?: P;
}

export interface ExtensionPoint<T> {
  readonly id: string;
  readonly _phantom?: T;
}

 
export interface PluginContributes {
   
  readonly apiRefs?: ReadonlyArray<ApiRef<unknown>>;

  readonly extensionPoints?: ReadonlyArray<ExtensionPoint<unknown>>;

  readonly contributesTo?: ReadonlyArray<ExtensionPoint<unknown>>;

  readonly sections?: Readonly<Record<string, unknown>>;

  readonly routes?: ReadonlyArray<unknown>;

  readonly apiRoutes?: ReadonlyArray<unknown>;

  readonly serverActions?: Readonly<Record<string, ServerAction<unknown, unknown>>>;

  readonly tables?: Readonly<Record<string, TableContribution>>;

  readonly stateMachines?: Readonly<Record<string, StateMachineContribution>>;

  readonly realtime?: ReadonlyArray<RealtimeTopic<unknown>>;

  readonly extensions?: ReadonlyArray<ExtensionDefinition>;

  readonly auditEmitters?: ReadonlyArray<string>;

  readonly accessControl?: AccessControlContributions;

  readonly navItems?: ReadonlyArray<unknown>;

  readonly widgets?: ReadonlyArray<unknown>;

  readonly permissions?: ReadonlyArray<string>;

  readonly migrations?: Readonly<Record<string, unknown>>;

  readonly backgroundJobs?: ReadonlyArray<unknown>;
}

export interface PluginManifest {
  readonly id: string;
  readonly version: string;
  readonly contributes: PluginContributes;
  readonly consumes?: ReadonlyArray<ApiRef<unknown>>;
   
  readonly optionalConsumes?: ReadonlyArray<ApiRef<unknown>>;
  readonly activate?: (ctx: PluginContext) => void | Promise<void>;
   
  readonly extends?: string;
}

export interface Plugin extends PluginManifest {
  readonly __plugin: true;
}

 
export interface PluginContext {
   
  readonly pluginMetadata: PluginMetadata;

  readonly logger: PluginLogger;

  readonly api: PluginApiContext;

  readonly extensionPoints: PluginExtensionPointContext;

  readonly ops: PluginOpsContext;

  readonly lifecycle: PluginLifecycleContext;

  readonly config: PluginConfigContext;

  readonly auditor: PluginAuditorContext;

  readonly db: PluginDbContext;
}

export interface PluginMetadata {
   
  getId(): string;
}

export interface PluginLogger {
  trace(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
   
  child(bindings: Record<string, unknown>): PluginLogger;
}

export interface PluginApiContext {
  register<T>(ref: ApiRef<T>, impl: T): void;
  get<T>(ref: ApiRef<T>): T;
  getOptional<T>(ref: ApiRef<T>): T | undefined;
}

export interface ServerActionApiContext {
  get<T>(ref: ApiRef<T>): T;
  getOptional<T>(ref: ApiRef<T>): T | undefined;
}

export interface PluginExtensionPointContext {
  contribute<T>(point: ExtensionPoint<T>, item: T): void;
  consume<T>(point: ExtensionPoint<T>): readonly T[];
}

export interface PluginOpsContext {
   
  register<TPayload, TResult = void>(
    name: string,
    handler: PluginOpHandler<TPayload, TResult>,
  ): void;
}

export type PluginOpHandler<TPayload, TResult> = (
  payload: TPayload,
  ctx: PluginOpHandlerContext,
) => TResult | Promise<TResult>;

export interface PluginOpHandlerContext {
   
  emit(ops: ReadonlyArray<unknown>): void;
}

export interface PluginLifecycleContext {
   
  addShutdownHook(hook: () => void | Promise<void>): void;
}

export interface PluginConfigContext {
   
  get<T = unknown>(key: string): T;
   
  subscribe(handler: () => void): () => void;
}

export interface PluginAuditorContext {
   
  createEvent(args: {
    eventId: string;
    severityLevel?: "low" | "medium" | "high" | "critical";
    meta?: Record<string, unknown>;
  }): AuditEvent;
}

export interface AuditEvent {
  success(meta?: Record<string, unknown>): Promise<void>;
  fail(error: unknown, meta?: Record<string, unknown>): Promise<void>;
}

 
export interface SnapshotStore {
  get(instanceId: string): Promise<unknown | undefined> | unknown | undefined;
  set(instanceId: string, snapshot: unknown): Promise<void> | void;
}

export interface PluginStateMachineContext {
  createOrRestore(
    qualifiedName: string,
    instanceId: string,
    store: SnapshotStore,
    seedInput?: unknown,
    options?: { readonly initialMachineState?: string },
  ): Promise<AnyActorRef>;
  sendAndPersist<E extends EventObject>(
    actor: AnyActorRef,
    event: E,
    instanceId: string,
    store: SnapshotStore,
  ): Promise<void>;
}

export interface PluginRealtimeContext {
  publish(qualifiedTopicName: string, payload: unknown): void;
}

export interface PluginCrossActionContext {
  run<O = unknown>(
    qualifiedName: string,
    input: unknown,
    options?: { readonly actor?: string },
  ): Promise<
    | { readonly ok: true; readonly value: O }
    | { readonly ok: false; readonly error: string }
  >;
}

export interface PluginDbContext {
   
  readonly tables: Readonly<Record<string, TableContribution>>;
   
  client(): unknown;
}
