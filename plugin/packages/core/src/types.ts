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

// ----------------------------------------------------------------------
// Typed opaque references
// ----------------------------------------------------------------------

/**
 * A typed cross-plugin reference. Services flow IN to consumers.
 *
 * Lifted from `@backstage/core-plugin-api` (Apache 2.0).
 *
 * Implementation: factory + registry land in iteration 1.2. This file
 * defines only the shape so other types (PluginContributes, etc.) can
 * reference it.
 *
 * @example
 *   export const gatesApiRef = createApiRef<GatesApi>({
 *     id: "plugin.gates",
 *   });
 */
export interface ApiRef<T> {
  readonly id: string;
  /**
   * Phantom type carrier. Never read at runtime — exists so the compiler
   * preserves `T` through the ref. The optional `?` allows the shape to
   * be constructible without supplying the field.
   */
  readonly _phantom?: T;
}

/**
 * A typed reference to a server action (D-0029). Carries the
 * action's qualified id and phantom I/O types. Client components
 * resolve a callable through `useServerAction(ref)` rather than
 * passing the qualified name as a string.
 */
export interface ActionRef<I, O> {
  readonly id: string;
  readonly _phantomInput?: I;
  readonly _phantomOutput?: O;
}

/**
 * A typed reference to a route (D-0030). The ref carries an id +
 * a phantom params type; the host binds each ref to a URL pattern
 * at boot (`host.bindRoutes({ ... })`). Plugins call
 * `useRouteRef(ref)(params)` to render a typed link without
 * hardcoding the URL — the host owns the URL space.
 *
 * Internal route refs name routes the plugin OWNS. External route
 * refs name routes the plugin links TO without knowing which
 * plugin owns them — the host binds external refs to internal
 * refs at boot.
 */
export interface RouteRef<P extends Record<string, string>> {
  readonly id: string;
  readonly kind: "internal";
  /** Required param names in this route (e.g. ["meetingId"]). */
  readonly params: readonly (keyof P & string)[];
  readonly _phantomParams?: P;
}

export interface ExternalRouteRef<P extends Record<string, string>> {
  readonly id: string;
  readonly kind: "external";
  readonly params: readonly (keyof P & string)[];
  readonly _phantomParams?: P;
}

/**
 * A typed contribution slot. Contributions flow OUT from contributors;
 * the owning plugin consumes the aggregated set during activate().
 *
 * Implementation: factory + registry land in iteration 1.3.
 *
 * @example
 *   export const renderersPoint = createExtensionPoint<Renderer>({
 *     id: "meetings.documentRenderer",
 *   });
 */
export interface ExtensionPoint<T> {
  readonly id: string;
  readonly _phantom?: T;
}

// ----------------------------------------------------------------------
// Plugin manifest — the pure-data contract
// ----------------------------------------------------------------------

/**
 * Every plugin's `contributes` slice. Each field corresponds to one row
 * of the design-doc scope table (section 1). Most are typed as opaque
 * `unknown` shapes in Phase 1 and get richer types as later phases
 * implement them:
 *
 *   - `sections` → typed via the schema combinator DSL (iteration 1.4)
 *   - `apiRefs`, `extensionPoints`, `contributesTo` → typed in 1.2/1.3
 *   - `routes`, `apiRoutes`, `serverActions`, `tables`, `stateMachines`,
 *     `realtime`, `widgets`, `navItems`, `migrations`, `backgroundJobs`
 *     → typed in Phase 5 (host integration) or Phase 7 (heavier
 *     contribution types)
 *   - `auditEmitters`, `permissions` → string arrays from day one
 *     (declarative metadata, no runtime shape needed yet)
 *
 * All fields are optional — a plugin contributes only what it needs.
 */
export interface PluginContributes {
  /**
   * Typed cross-plugin interfaces this plugin EXPOSES (services flow
   * OUT to consumers).
   */
  readonly apiRefs?: ReadonlyArray<ApiRef<unknown>>;

  /**
   * Typed slots this plugin DEFINES for other plugins to fill
   * (contributions flow IN to this plugin's activate()).
   */
  readonly extensionPoints?: ReadonlyArray<ExtensionPoint<unknown>>;

  /**
   * Typed slots from OTHER plugins this plugin contributes to.
   * Activation order respects: contributors activate before owners.
   */
  readonly contributesTo?: ReadonlyArray<ExtensionPoint<unknown>>;

  /**
   * Config schema sections this plugin owns. Keys become top-level
   * sections of the merged config; values are SchemaNode instances
   * from the combinator DSL (typed in 1.4).
   */
  readonly sections?: Readonly<Record<string, unknown>>;

  /** Next.js App Router routes (typed in Phase 5). */
  readonly routes?: ReadonlyArray<unknown>;

  /** Plugin-namespaced HTTP endpoints (typed in Phase 5). */
  readonly apiRoutes?: ReadonlyArray<unknown>;

  /**
   * Named server-action functions, registered by local name. The host
   * qualifies them as `${pluginId}.${name}` at boot — collisions
   * across plugins fail manifest validation.
   */
  readonly serverActions?: Readonly<Record<string, ServerAction<unknown, unknown>>>;

  /**
   * Drizzle table schemas this plugin owns, keyed by plugin-local
   * logical name. The SQL table names (via Drizzle's getTableName)
   * must be globally unique across plugins; createHost rejects
   * collisions at Phase-1 validation.
   */
  readonly tables?: Readonly<Record<string, TableContribution>>;

  /**
   * Domain state machines this plugin owns, keyed by local name (the
   * Record key wins as the local name if the value lacks an explicit
   * `name`). The host qualifies as `${pluginId}.${name}`. Each value
   * is either an xstate `AnyStateMachine` or a `{ name, machine }`
   * spec.
   */
  readonly stateMachines?: Readonly<Record<string, StateMachineContribution>>;

  /**
   * Realtime topics this plugin owns. Each topic is qualified as
   * `${pluginId}.${topic.name}` by the host. The host's
   * RealtimeBus wires publish/subscribe; Phase 7.6 is in-process,
   * Phase 8 adds the WebSocket transport.
   */
  readonly realtime?: ReadonlyArray<RealtimeTopic<unknown>>;

  /**
   * UI extensions this plugin contributes (Backstage frontend-system
   * shape). Page extensions attach to the host's `app/routes@routes`
   * input; nav-item extensions attach to `app/nav@items`; layout
   * overrides attach to `app/root@children`. The host's
   * ExtensionRegistry resolves the directed tree at boot.
   */
  readonly extensions?: ReadonlyArray<ExtensionDefinition>;

  /**
   * Named audit-event channels this plugin emits. The host reserves
   * the channel names at validation time; collisions across plugins
   * fail Phase 1.
   */
  readonly auditEmitters?: ReadonlyArray<string>;

  /**
   * Access-control vocabulary this plugin / module contributes
   * (Tranche H, D-0048). The host aggregates `accessControl` across
   * every plugin manifest into a single in-memory access model,
   * validated as a graph at host construction time. See
   * `./accessControl.ts` for the shape of each subfield.
   *
   * The framework declares NO access-control vocabulary itself —
   * every persona kind / predicate / policy in a running host comes
   * from plugin contributions.
   */
  readonly accessControl?: AccessControlContributions;

  /** Navigation entries (typed in Phase 5). */
  readonly navItems?: ReadonlyArray<unknown>;

  /** Form widgets for the admin UI (typed in Phase 4). */
  readonly widgets?: ReadonlyArray<unknown>;

  /**
   * Declared permissions. Per the trust model, these are documentation
   * for reviewers and end-user authz hints — NOT a plugin sandbox.
   */
  readonly permissions?: ReadonlyArray<string>;

  /** Version-to-version data/schema migrations (typed in Phase 7). */
  readonly migrations?: Readonly<Record<string, unknown>>;

  /** Scheduled or queued work (typed in Phase 7). */
  readonly backgroundJobs?: ReadonlyArray<unknown>;
}

/**
 * The full manifest a plugin author writes. Passed to `definePlugin()`.
 *
 * `id` must be globally unique within a deployed host. `version` is
 * informational at our scale (no peer-dependency validation; single
 * workspace, all packages move together — see DECISIONS.md D-0002).
 *
 * `consumes` declares typed cross-plugin deps; the host topologically
 * sorts on this to compute activation order.
 *
 * `activate(ctx)` is called exactly once per plugin, after manifest
 * validation. The plugin receives the typed PluginContext and registers
 * implementations into the host's registries via the ctx methods.
 */
export interface PluginManifest {
  readonly id: string;
  readonly version: string;
  readonly contributes: PluginContributes;
  readonly consumes?: ReadonlyArray<ApiRef<unknown>>;
  /**
   * Like `consumes`, but the provider plugin is allowed to be absent
   * from the installed set without halting boot. Each ref in
   * `optionalConsumes` may be passed to `ctx.api.getOptional(ref)` at
   * runtime; the call returns the impl if registered, otherwise
   * `undefined`. Refs in BOTH lists are an authoring error (the
   * contract is "either the provider is required and present, or it
   * is optional and may be absent" — not both).
   *
   * External review #3 P2 #4: previously `consumes` was the only edge
   * and `createHost` rejected any consumes ref whose owner plugin was
   * absent. `getOptional` required `consumes` declaration but the
   * presence check made "optional" misleading — the provider was
   * still mandatory at the plugin-set level. `optionalConsumes`
   * introduces the genuinely-may-be-absent edge.
   */
  readonly optionalConsumes?: ReadonlyArray<ApiRef<unknown>>;
  readonly activate?: (ctx: PluginContext) => void | Promise<void>;
  /**
   * The id of a host plugin this manifest extends. Set by
   * `defineModule({ extends: hostPluginId, ... })`; undefined for
   * top-level plugins. The host's activation pipeline uses this to
   * validate that the host plugin exists in the activation set;
   * absent host = the module is misconfigured.
   *
   * Plugins and modules share the same `PluginManifest` shape and
   * the same activation lifecycle — `extends` is the only
   * structural difference. See D-0039 §5.
   */
  readonly extends?: string;
}

/**
 * A plugin VALUE — the result of definePlugin(). Carries a `__plugin`
 * brand so the host can refuse anything that wasn't constructed through
 * the factory (defense against accidentally passing in raw objects).
 */
export interface Plugin extends PluginManifest {
  readonly __plugin: true;
}

// ----------------------------------------------------------------------
// PluginContext — what activate() receives
// ----------------------------------------------------------------------

/**
 * The context object the host passes to `activate(ctx)`.
 *
 * The plugin author NEVER imports a runtime service directly — that's
 * the load-bearing rule for cycle prevention (design doc §2 principle
 * 2). Every runtime resource arrives via `ctx`. The host implements
 * each service against the plugin-scoped pluginId and injects.
 *
 * Lifted in shape from Backstage's `@backstage/backend-plugin-api`
 * (Apache 2.0): a context object with named services as fields, each
 * already scoped to the current plugin.
 *
 * Phase 1 (this iteration): the type contract is complete; service
 * interfaces are typed but their RUNTIME implementations land in Phase 2
 * (createHost) and later (auditor in Phase 7, db in Phase 7).
 */
export interface PluginContext {
  /**
   * The owning plugin's metadata. The spine of plugin-scoped services —
   * logger, db, auditor, config namespace all derive from getId().
   */
  readonly pluginMetadata: PluginMetadata;

  /**
   * Plugin-tagged logger. Every log line is automatically labeled with
   * the plugin's id (the host wraps a root logger via pluginMetadata.getId()).
   */
  readonly logger: PluginLogger;

  /**
   * ApiRef registry — register implementations the plugin owns; get
   * implementations the plugin's `consumes:` declared.
   */
  readonly api: PluginApiContext;

  /**
   * Extension-point registry — contribute to points other plugins
   * declared (this plugin's `contributesTo:`); consume points this
   * plugin owns (in `contributes.extensionPoints`).
   */
  readonly extensionPoints: PluginExtensionPointContext;

  /**
   * Mutation-op handler registry. Higher-level ops a plugin contributes
   * (e.g. "gate.setSeverity") are registered here so the admin UI / API
   * can invoke them by name.
   */
  readonly ops: PluginOpsContext;

  /**
   * Shutdown-hook registry. Plugins register cleanup callbacks
   * (close intervals, close db pools, unsubscribe sockets) that the
   * host runs in reverse activation order during shutdown.
   */
  readonly lifecycle: PluginLifecycleContext;

  /**
   * Scoped view of the merged config, restricted to this plugin's
   * declared sections. Reading another plugin's section requires going
   * through that plugin's ApiRef.
   */
  readonly config: PluginConfigContext;

  /**
   * Plugin-scoped audit emitter. Full implementation lands in Phase 7.
   * Phase 1 ships the typed surface so plugins can call it; the host
   * stub throws "not yet implemented" until Phase 7.
   */
  readonly auditor: PluginAuditorContext;

  /**
   * Plugin-scoped Drizzle DB handle. Full implementation lands in
   * Phase 7 (when Drizzle table contribution lands). Phase 1 ships
   * the typed surface; the host stub throws until then.
   */
  readonly db: PluginDbContext;
}

/** The one primitive every plugin-scoped service derives from. */
export interface PluginMetadata {
  /** The plugin's id, as declared in its manifest. */
  getId(): string;
}

/**
 * Plugin-scoped logger. Tag (`pluginId`) is structural — the plugin
 * author can't forget to include it. Levels match the conventional
 * trace/debug/info/warn/error scale.
 */
export interface PluginLogger {
  trace(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  /** Child logger with additional bound context, e.g. requestId. */
  child(bindings: Record<string, unknown>): PluginLogger;
}

/** API-ref subsection of PluginContext. */
export interface PluginApiContext {
  register<T>(ref: ApiRef<T>, impl: T): void;
  get<T>(ref: ApiRef<T>): T;
  getOptional<T>(ref: ApiRef<T>): T | undefined;
}

/**
 * Per-call api accessor exposed on `ServerActionContext.api`.
 *
 * Server-action handlers should normally resolve sibling-plugin
 * implementations via `ctx.deps.<key>` (driven by the action's
 * `deps:` declaration, which is checked against the plugin's
 * `consumes:[]` at registration time).
 *
 * This seam exists for the narrow case where a handler needs an
 * impl that is OPTIONAL across plugin sets — i.e. the ref is
 * declared in the plugin's `optionalConsumes:[]` rather than
 * `consumes:[]`. Those refs cannot appear in `action.deps`
 * (which requires the provider to be present at call time and
 * throws on miss); they must be resolved ad-hoc by the handler,
 * which decides what to do when the impl is absent.
 *
 * Like the activate-time api context, every call is guarded
 * against the plugin's declarations:
 *   - `get(ref)` requires `ref.id ∈ consumes[]`.
 *   - `getOptional(ref)` requires `ref.id ∈ consumes[] ∪ optionalConsumes[]`.
 *
 * `register` is intentionally absent — registration belongs to
 * the activate() lifecycle, not the per-request handler.
 */
export interface ServerActionApiContext {
  get<T>(ref: ApiRef<T>): T;
  getOptional<T>(ref: ApiRef<T>): T | undefined;
}

/** Extension-point subsection of PluginContext. */
export interface PluginExtensionPointContext {
  contribute<T>(point: ExtensionPoint<T>, item: T): void;
  consume<T>(point: ExtensionPoint<T>): readonly T[];
}

/** Op-handler subsection of PluginContext. */
export interface PluginOpsContext {
  /**
   * Register a high-level op handler. Op names are conventionally
   * `<pluginId>.<verb>` (e.g. "gates.setSeverity"). The handler
   * receives the op's payload and a context for emitting primitive
   * Op[] (set/unset/list.*) that the Mutator then applies.
   */
  register<TPayload, TResult = void>(
    name: string,
    handler: PluginOpHandler<TPayload, TResult>,
  ): void;
}

/** A high-level op handler — takes typed payload, returns result. */
export type PluginOpHandler<TPayload, TResult> = (
  payload: TPayload,
  ctx: PluginOpHandlerContext,
) => TResult | Promise<TResult>;

/** What an op handler receives. Full shape in Phase 2 with the Mutator. */
export interface PluginOpHandlerContext {
  /** Emit primitive ops the Mutator should apply. */
  emit(ops: ReadonlyArray<unknown>): void;
}

/** Lifecycle subsection of PluginContext. */
export interface PluginLifecycleContext {
  /**
   * Register a shutdown hook. Runs in reverse activation order during
   * host shutdown. Hooks are error-isolated — one hook throwing does
   * not prevent others from running.
   */
  addShutdownHook(hook: () => void | Promise<void>): void;
}

/** Config subsection of PluginContext. */
export interface PluginConfigContext {
  /**
   * Read this plugin's config section by key. Returns the validated
   * merged value (post-overlay, post-floor-enforcement).
   */
  get<T = unknown>(key: string): T;
  /**
   * Subscribe to config invalidations (a YAML file changed, ops
   * applied, etc.). The handler runs after the new config has been
   * re-merged and validated.
   */
  subscribe(handler: () => void): () => void;
}

/**
 * Plugin-scoped audit emitter. Full implementation in Phase 7 — the
 * type surface is here so plugin code can be written against it from
 * Phase 1 onward.
 */
export interface PluginAuditorContext {
  /**
   * Create a typed audit event handle. Per Backstage's `coreServices.auditor`
   * shape (DECISIONS.md from feature evaluation, ADOPT):
   *   const evt = ctx.auditor.createEvent({ eventId: "gate.severity_changed", ... });
   *   // ... do work ...
   *   await evt.success({ severity: "warn" });
   *   // or on failure:
   *   await evt.fail(err);
   */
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

// ----------------------------------------------------------------------
// Host services exposed on ServerActionContext (D-0027)
//
// These three interfaces are the contracts the host's per-call ctx
// wraps. Plugins call into them through ctx.{stateMachines,realtime,
// actions}; runtime classes (StateMachineRegistry, RealtimeBus, the
// registry itself) implement them. Lives in core so server actions
// can be authored against the shape without depending on @plugin/runtime.
// ----------------------------------------------------------------------

/**
 * Snapshot persistence seam — what a plugin gives to the host so
 * an xstate actor's state survives across server actions (D-0026).
 *
 * `instanceId` identifies one running actor (e.g. one meeting id).
 * `snapshot` is whatever `actor.getPersistedSnapshot()` returns —
 * the registry treats it as opaque and round-trips it back into
 * createActor's `snapshot` option.
 *
 * `get`/`set` may be async to support remote stores.
 */
export interface SnapshotStore {
  get(instanceId: string): Promise<unknown | undefined> | unknown | undefined;
  set(instanceId: string, snapshot: unknown): Promise<void> | void;
}

/**
 * Plugin-scoped surface to the host's StateMachineRegistry. Server
 * actions call createOrRestore + sendAndPersist to drive plugin-owned
 * state machines without reaching for a module-level capture.
 */
export interface PluginStateMachineContext {
  createOrRestore(
    qualifiedName: string,
    instanceId: string,
    store: SnapshotStore,
    seedInput?: unknown,
  ): Promise<AnyActorRef>;
  sendAndPersist<E extends EventObject>(
    actor: AnyActorRef,
    event: E,
    instanceId: string,
    store: SnapshotStore,
  ): Promise<void>;
}

/**
 * Plugin-scoped realtime publisher. Publishes to topics the plugin
 * declared in contributes.realtime; the host enforces topic existence
 * at publish time.
 */
export interface PluginRealtimeContext {
  publish(qualifiedTopicName: string, payload: unknown): void;
}

/**
 * Plugin-scoped cross-action invoker. Used for in-process bridges
 * between plugins (e.g. meetings → messages.ingestEvent). The default
 * actor for the invoked action propagates from the outer call's
 * ctx.actor; callers may override via `options.actor` for explicit
 * bridge attribution.
 *
 * The outer call's `ctx.callId` (the chain's correlation id) ALWAYS
 * propagates to the child call — there is no override. A whole cross-
 * plugin cascade shares one callId so audit projections can query the
 * fanout as one trace. To start a fresh chain, invoke the registry
 * directly (`host.serverActionRegistry.run(...)`) without inheriting
 * a parent ctx.
 */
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

/**
 * Plugin-scoped DB handle. The host gives each plugin a view of ONLY
 * its own contributed tables — cross-plugin queries are an architectural
 * boundary violation and go through ApiRefs (Phase 3), not raw SQL.
 *
 * Phase 7.3: `tables` returns the plugin's scoped table map; the
 * plugin can build Drizzle queries against them. `client()` is deferred
 * to Phase 8 when the host binds a real database connection — until
 * then it throws with an explanatory message, NOT silently returns a
 * stub. Per CLAUDE.md "claims of enforcement can outpace the code":
 * the throw is the honest signal that execution isn't wired yet.
 */
export interface PluginDbContext {
  /**
   * Tables this plugin owns, keyed by the local map name from
   * contributes.tables. Use these to build queries — the plugin
   * cannot reach into another plugin's tables via this surface.
   */
  readonly tables: Readonly<Record<string, TableContribution>>;
  /**
   * Drizzle client bound to this plugin's tables. Throws in
   * Phase 7.3 — Phase 8 wires the real connection.
   */
  client(): unknown;
}
