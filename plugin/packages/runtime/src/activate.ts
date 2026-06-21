/**
 * Phase 2 activation — the second half of the createHost lifecycle.
 *
 *   1. Compute activation order via topological sort on
 *      (consumes ↔ apiRef-owner) edges. ONLY these edges constrain
 *      order — contributesTo intentionally does NOT (see the
 *      detailed rationale on computeActivationOrder below).
 *   2. For each plugin in order: build its PluginContext, call
 *      plugin.activate(ctx) exactly once.
 *
 * Activation-order constraint:
 *   - if A consumes B's ApiRef, B activates first (so B has registered
 *     the impl by the time A's activate() asks for it via ctx.api.get)
 *   - optionalConsumes (when the provider plugin IS present) also
 *     contributes to ordering, same rule as consumes.
 *
 * contributesTo does NOT create an activation-order edge — that was
 * the original design but cycles of length 2 surfaced immediately
 * (a plugin that both consumes an ApiRef AND contributes to an
 * extension point of the same upstream plugin formed an unsolvable
 * cycle). The trade-off: contributions accrue in the shared
 * extension-point registry regardless of activation order, and
 * owners that consume during activate() may see a partial set. See
 * computeActivationOrder for the full rationale.
 *
 * The PluginContext built for each plugin scopes:
 *   - pluginMetadata.getId() returns this plugin's id (the spine)
 *   - api.register / api.get / api.getOptional → shared ApiRegistry
 *   - extensionPoints.contribute / .consume → shared ExtensionPointRegistry
 *     but with declarePoint already invoked for every plugin's owned
 *     points (so contributors can write before owners have activated)
 *   - The rest (logger, ops, lifecycle, config, auditor, db) are
 *     Phase-2.7 / Phase-7 stubs that throw "not implemented" if a
 *     plugin tries to use them this iteration.
 */
import {
  accessControlApiRef,
  ApiRegistry,
  ExtensionPointRegistry,
  type ApiRef,
  type ExtensionPoint,
  type Plugin,
  type PluginApiContext,
  type PluginConfigContext,
  type PluginContext,
  type PluginDbContext,
  type PluginExtensionPointContext,
  type PluginLifecycleContext,
  type PluginLogger,
  type PluginOpHandler,
  type PluginOpsContext,
  type TableContribution,
} from "@plugin/core";
import { topologicalSort } from "./topologicalSort.js";
import type { ValidatedHost } from "./createHost.js";
import { Resolver, composeSchema } from "./resolver.js";
import { ServerActionRegistry } from "./serverActionRegistry.js";
import { StateMachineRegistry } from "./stateMachineRegistry.js";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter, type AuditWriter } from "./auditWriter.js";
import { TableRegistry } from "./tableRegistry.js";
import { RealtimeBus } from "./realtimeBus.js";
import type { ResolverCache } from "./resolver.js";
import { ExtensionRegistry } from "./extensionRegistry.js";
import { AccessControlApiImpl } from "./accessControl/api.js";

/**
 * The live host after activation. Carries the populated registries +
 * the activated plugins + the Resolver that backs ctx.config.
 */
export interface HostInstance {
  readonly plugins: readonly Plugin[];
  readonly apiRegistry: ApiRegistry;
  readonly extensionPointRegistry: ExtensionPointRegistry;
  readonly serverActionRegistry: ServerActionRegistry;
  readonly stateMachineRegistry: StateMachineRegistry;
  readonly tableRegistry: TableRegistry;
  readonly realtimeBus: RealtimeBus;
  readonly extensionRegistry: ExtensionRegistry;
  readonly auditor: Auditor;
  readonly resolver: Resolver;
  readonly activationOrder: readonly string[];
  /** Shutdown hooks registered during activation, in REVERSE activation order. */
  shutdown(): Promise<void>;
}

export interface ActivateOptions {
  /** Override the default in-memory audit writer (e.g. tests, Phase 7.2 Drizzle writer). */
  readonly auditWriter?: AuditWriter;
  /**
   * Inject a CacheService-compatible cache for the Resolver's
   * fingerprint-keyed merged result. When omitted, the Resolver uses
   * its built-in local Map cache (same shape, single-process).
   */
  readonly resolverCache?: ResolverCache;
  /**
   * Live database client exposed via `ctx.db.client()` to every
   * plugin. The host constructs it from `host.tableRegistry`'s union
   * schema. When omitted (tests, the in-memory path that D-0023
   * covers), ctx.db.client() throws — same shape as before, just
   * keeps the deferral explicit per-call.
   */
  readonly dbClient?: unknown;
}

/** Activate a ValidatedHost — runs every plugin's activate() in dependency order. */
export async function activate(
  host: ValidatedHost,
  options: ActivateOptions = {},
): Promise<HostInstance> {
  const order = computeActivationOrder(host);
  const apiRegistry = new ApiRegistry();
  const extensionPointRegistry = new ExtensionPointRegistry();
  const stateMachineRegistry = new StateMachineRegistry();
  const tableRegistry = new TableRegistry();
  const realtimeBus = new RealtimeBus();
  const extensionRegistry = new ExtensionRegistry();
  const auditWriter = options.auditWriter ?? new InMemoryAuditWriter();
  const auditor = new Auditor(auditWriter);
  // Build the access-control runtime from the createHost-validated
  // model + the table registry that we're about to populate. The
  // registry is frozen post-construction; the impl reads projections
  // through the (still-empty) tableRegistry — tables register below
  // before any handler runs so projection queries always see the
  // current state.
  const accessControlApi = new AccessControlApiImpl({
    registry: host.accessControlRegistry,
    tableRegistry,
    ...(options.dbClient !== undefined ? { db: options.dbClient as never } : {}),
  });
  apiRegistry.register(accessControlApiRef, accessControlApi);
  // Server-action ctx wires four host surfaces directly: the
  // ApiRegistry (for declared `deps`), the StateMachineRegistry, the
  // RealtimeBus, and the registry itself (for cross-action runs).
  // Per D-0027: plugins access these through ctx, not through a
  // module-level capture.
  const serverActionRegistry = new ServerActionRegistry({
    auditor,
    apiRegistry,
    accessControl: accessControlApi,
    stateMachines: {
      createOrRestore: (name, instanceId, store, seedInput) =>
        stateMachineRegistry.createOrRestore(name, instanceId, store, seedInput),
      sendAndPersist: (actor, event, instanceId, store) =>
        stateMachineRegistry.sendAndPersist(actor, event, instanceId, store),
    },
    realtime: {
      publish: (qualifiedTopicName, payload) => {
        realtimeBus.publish(qualifiedTopicName, payload);
      },
    },
  });

  // Resolver is built from the composed schema; it loads the merged
  // config from the source on first .layers() call. We pre-load it so
  // ctx.config.get() during activate() sees a real value.
  const resolver = new Resolver(
    host.source,
    composeSchema(host),
    options.resolverCache !== undefined ? { cache: options.resolverCache } : {},
  );
  const initialMerged = await resolver.layers();
  const mergedSnapshot = initialMerged.value as Record<string, unknown>;

  // Declare every plugin's owned points UP FRONT — so contributors can
  // write to a point before the owner has activated. (The
  // topological-sort order guarantees contributors run before owners,
  // but declaration must precede contribution, not activation.)
  // Server actions also register here: they're pure-data registrations
  // that don't depend on activation order, and Phase-1 validation
  // already caught cross-plugin name collisions.
  const pluginsById = new Map<string, Plugin>();
  for (const plugin of host.plugins) {
    pluginsById.set(plugin.id, plugin);
    for (const point of plugin.contributes.extensionPoints ?? []) {
      extensionPointRegistry.declarePoint(point);
    }
    // Consumed-ApiRef whitelist for this plugin — passed to the
    // ServerActionRegistry so it can validate at registration that
    // every action's declared `deps` ref is also in consumes:[].
    // Per D-0027: deps must be explicitly consumed; the registry
    // surfaces a missing declaration before the action ever runs.
    const consumedIds = new Set<string>(
      (plugin.consumes ?? []).map((r) => r.id),
    );
    // Iter 44: pass optionalConsumes too so the registry can produce
    // a specific authoring-error message when a dep ref is in
    // optionalConsumes (wrong presence contract for action.deps).
    const optionalConsumedIds = new Set<string>(
      (plugin.optionalConsumes ?? []).map((r) => r.id),
    );
    for (const action of Object.values(plugin.contributes.serverActions ?? {})) {
      serverActionRegistry.register(
        plugin.id,
        action,
        consumedIds,
        optionalConsumedIds,
      );
    }
    for (const [mapKey, contribution] of Object.entries(
      plugin.contributes.stateMachines ?? {},
    )) {
      stateMachineRegistry.register(plugin.id, mapKey, contribution);
    }
    for (const [mapKey, table] of Object.entries(
      plugin.contributes.tables ?? {},
    )) {
      tableRegistry.register(plugin.id, mapKey, table);
    }
    for (const topic of plugin.contributes.realtime ?? []) {
      realtimeBus.declareTopic(plugin.id, topic);
    }
    if (plugin.contributes.extensions !== undefined) {
      extensionRegistry.registerFromPlugin(
        plugin.id,
        plugin.contributes.extensions,
      );
    }
    auditor.declareEmitters(plugin.id, plugin.contributes.auditEmitters ?? []);
  }

  // Shutdown hooks: LIFO order on shutdown (reverse of activation order).
  const shutdownHooks: Array<{ pluginId: string; hook: () => unknown }> = [];

  // Activate each plugin in topo order.
  for (const id of order) {
    const plugin = pluginsById.get(id);
    if (plugin === undefined) {
      throw new Error(`activate: unknown plugin "${id}" in topo order — internal bug`);
    }
    const ctx = buildPluginContext({
      plugin,
      apiRegistry,
      extensionPointRegistry,
      shutdownHooks,
      mergedSnapshot,
      auditor,
      tableRegistry,
      dbClient: options.dbClient,
    });
    if (plugin.activate !== undefined) {
      await plugin.activate(ctx);
    }
  }

  return Object.freeze({
    plugins: host.plugins,
    apiRegistry,
    extensionPointRegistry,
    serverActionRegistry,
    stateMachineRegistry,
    tableRegistry,
    realtimeBus,
    extensionRegistry,
    auditor,
    resolver,
    activationOrder: Object.freeze(order),
    async shutdown(): Promise<void> {
      // Reverse activation order — error-isolated (one hook throwing
      // doesn't stop others).
      for (let i = shutdownHooks.length - 1; i >= 0; i -= 1) {
        const entry = shutdownHooks[i];
        if (entry === undefined) continue;
        try {
          await entry.hook();
        } catch {
          // Per design doc §9: hooks are error-isolated. Future
          // iteration: emit to ctx.logger.error.
        }
      }
    },
  });
}

/**
 * Build the activation-order edge set from the ValidatedHost graphs.
 * Edge X → Y means "X activates before Y."
 *
 * IMPORTANT: only `consumes` creates ordering edges. `contributesTo`
 * does NOT — and intentionally so. If both created edges, a plugin
 * that both consumes an ApiRef AND contributes to an extension point
 * of the same upstream plugin would form a cycle of length 2 (the
 * common case the Phase-3 plugin-consumer hit).
 *
 * The trade-off: extension-point contributions accrue in the shared
 * registry regardless of activation order. If the owning plugin's
 * activate() calls consume(), it may see a PARTIAL set (just the
 * contributors that already ran). Owners that need the complete set
 * should either (a) not consume during activate, deferring to a
 * later "ready" lifecycle hook (when one exists), or (b) read from
 * host.extensionPointRegistry directly post-activation.
 */
function computeActivationOrder(host: ValidatedHost): readonly string[] {
  const edges = new Map<string, string[]>();
  for (const plugin of host.plugins) {
    edges.set(plugin.id, []);
  }

  // consumerGraph: pluginId → ApiRef-owning pluginIds.
  // A consumes from B → B must activate before A → edge B → A.
  // This IS a hard ordering constraint (get throws if unregistered).
  for (const [consumer, owners] of host.consumerGraph) {
    for (const owner of owners) {
      edges.get(owner)!.push(consumer);
    }
  }

  // contributorGraph (NOT an ordering edge) — contributions accrue in
  // the shared registry; see header note above.

  const uniqueEdges = new Map<string, readonly string[]>();
  for (const [k, v] of edges) {
    uniqueEdges.set(k, [...new Set(v)]);
  }

  const ids = host.plugins.map((p) => p.id);
  return topologicalSort(ids, uniqueEdges).order;
}

// ----------------------------------------------------------------------
// PluginContext construction
// ----------------------------------------------------------------------

interface ContextDeps {
  plugin: Plugin;
  apiRegistry: ApiRegistry;
  extensionPointRegistry: ExtensionPointRegistry;
  shutdownHooks: Array<{ pluginId: string; hook: () => unknown }>;
  mergedSnapshot: Record<string, unknown>;
  auditor: Auditor;
  tableRegistry: TableRegistry;
  dbClient?: unknown;
}

function buildPluginContext(deps: ContextDeps): PluginContext {
  const {
    plugin,
    apiRegistry,
    extensionPointRegistry,
    shutdownHooks,
    mergedSnapshot,
    auditor,
    tableRegistry,
    dbClient,
  } = deps;
  const pluginId = plugin.id;

  return Object.freeze({
    pluginMetadata: Object.freeze({ getId: () => pluginId }),

    logger: makeLogger(pluginId),
    api: makeApiContext(apiRegistry, plugin),
    extensionPoints: makeExtensionPointContext(extensionPointRegistry, plugin),
    ops: makeOpsContext(pluginId),
    lifecycle: makeLifecycleContext(pluginId, shutdownHooks),
    config: makeConfigContext(plugin, mergedSnapshot),
    auditor: auditor.forPlugin(pluginId),
    db: makeDbContext(pluginId, tableRegistry, dbClient),
  });
}

// ----------------------------------------------------------------------
// Sub-context factories (most are Phase-2.7+ stubs at this iteration)
// ----------------------------------------------------------------------

function makeLogger(pluginId: string): PluginLogger {
  // Stub for Phase 2.3 — real pino-backed logger lands in 2.7.
  // Outputs to console.log with the pluginId tag so plugins can write
  // log lines that show up in test output.
  const tag = `[${pluginId}]`;
  const log =
    (level: string) =>
    (msg: string, meta?: Record<string, unknown>): void => {
      console.log(
        `${tag} ${level}: ${msg}${meta !== undefined ? " " + JSON.stringify(meta) : ""}`,
      );
    };
  const logger: PluginLogger = Object.freeze({
    trace: log("trace"),
    debug: log("debug"),
    info: log("info"),
    warn: log("warn"),
    error: log("error"),
    child: (bindings: Record<string, unknown>) =>
      makeLoggerWithBindings(pluginId, bindings),
  });
  return logger;
}

function makeLoggerWithBindings(
  pluginId: string,
  bindings: Record<string, unknown>,
): PluginLogger {
  const tag = `[${pluginId}] ${JSON.stringify(bindings)}`;
  const log =
    (level: string) =>
    (msg: string, meta?: Record<string, unknown>): void => {
      console.log(
        `${tag} ${level}: ${msg}${meta !== undefined ? " " + JSON.stringify(meta) : ""}`,
      );
    };
  return Object.freeze({
    trace: log("trace"),
    debug: log("debug"),
    info: log("info"),
    warn: log("warn"),
    error: log("error"),
    child: (more: Record<string, unknown>) =>
      makeLoggerWithBindings(pluginId, { ...bindings, ...more }),
  });
}

function makeApiContext(
  apiRegistry: ApiRegistry,
  plugin: Plugin,
): PluginApiContext {
  // Authorization: a plugin can register only its own ApiRefs and can
  // get only the refs it declared in `consumes`.
  const ownedIds = new Set<string>(
    (plugin.contributes.apiRefs ?? []).map((r) => r.id),
  );
  const consumedIds = new Set<string>((plugin.consumes ?? []).map((r) => r.id));
  const optionalConsumedIds = new Set<string>(
    (plugin.optionalConsumes ?? []).map((r) => r.id),
  );
  return Object.freeze({
    register<T>(ref: ApiRef<T>, impl: T): void {
      if (!ownedIds.has(ref.id)) {
        throw new Error(
          `plugin "${plugin.id}" tried to register ApiRef "${ref.id}" that it does not own — add it to contributes.apiRefs`,
        );
      }
      apiRegistry.register(ref, impl);
    },
    get<T>(ref: ApiRef<T>): T {
      if (!consumedIds.has(ref.id)) {
        throw new Error(
          `plugin "${plugin.id}" tried to get ApiRef "${ref.id}" without declaring it in consumes:[] — add it to the manifest`,
        );
      }
      return apiRegistry.get(ref);
    },
    getOptional<T>(ref: ApiRef<T>): T | undefined {
      // External review #3 P2 #4: getOptional now accepts refs in
      // EITHER consumes:[] OR optionalConsumes:[]. The two edges
      // have different presence semantics:
      //   - consumes — required; createHost halts boot if the
      //     provider is absent. getOptional may still return
      //     undefined here if the owner plugin exists but did not
      //     call ctx.api.register() during its activate().
      //   - optionalConsumes — provider plugin may be absent
      //     entirely; createHost does not halt. Genuinely optional
      //     across plugin sets.
      // Either way the contribution graph sees the relationship at
      // boot, so activation ordering is deterministic.
      if (!consumedIds.has(ref.id) && !optionalConsumedIds.has(ref.id)) {
        throw new Error(
          `plugin "${plugin.id}" called ctx.api.getOptional("${ref.id}") ` +
            `without declaring it in consumes:[] or optionalConsumes:[]. ` +
            `Optional deps are still deps — declare the ref so the ` +
            `contribution graph sees the relationship. Use ` +
            `optionalConsumes:[] when the provider plugin may be ` +
            `entirely absent from the installed set.`,
        );
      }
      return apiRegistry.getOptional(ref);
    },
  });
}

function makeExtensionPointContext(
  registry: ExtensionPointRegistry,
  plugin: Plugin,
): PluginExtensionPointContext {
  // Authorization: a plugin can contribute only to points it declared
  // in contributesTo, and consume only points it owns (extensionPoints).
  const contributableIds = new Set<string>(
    (plugin.contributes.contributesTo ?? []).map((p) => p.id),
  );
  const consumableIds = new Set<string>(
    (plugin.contributes.extensionPoints ?? []).map((p) => p.id),
  );
  return Object.freeze({
    contribute<T>(point: ExtensionPoint<T>, item: T): void {
      if (!contributableIds.has(point.id)) {
        throw new Error(
          `plugin "${plugin.id}" tried to contribute to ExtensionPoint "${point.id}" without declaring it in contributesTo:[] — add it to the manifest`,
        );
      }
      registry.contribute(point, item);
    },
    consume<T>(point: ExtensionPoint<T>): readonly T[] {
      if (!consumableIds.has(point.id)) {
        throw new Error(
          `plugin "${plugin.id}" tried to consume ExtensionPoint "${point.id}" that it does not own — only the owning plugin may consume`,
        );
      }
      return registry.consume(point);
    },
  });
}

function makeOpsContext(pluginId: string): PluginOpsContext {
  // Stub for Phase 2.3 — real op-handler registry lands in 2.6 (Mutator).
  return Object.freeze({
    register<TPayload, TResult = void>(
      _name: string,
      _handler: PluginOpHandler<TPayload, TResult>,
    ): void {
      // No-op for now; in 2.6 these get stored and Mutator can invoke them.
      void pluginId;
    },
  });
}

function makeLifecycleContext(
  pluginId: string,
  shutdownHooks: Array<{ pluginId: string; hook: () => unknown }>,
): PluginLifecycleContext {
  return Object.freeze({
    addShutdownHook(hook: () => void | Promise<void>): void {
      shutdownHooks.push({ pluginId, hook });
    },
  });
}

function makeConfigContext(
  plugin: Plugin,
  mergedSnapshot: Record<string, unknown>,
): PluginConfigContext {
  // Scoped view: plugins may only read their OWN declared sections.
  // Cross-plugin reads go through that plugin's ApiRef.
  const ownedSectionNames = new Set<string>(
    Object.keys(plugin.contributes.sections ?? {}),
  );
  return Object.freeze({
    get<T = unknown>(key: string): T {
      if (!ownedSectionNames.has(key)) {
        throw new Error(
          `plugin "${plugin.id}": ctx.config.get("${key}") is not allowed — "${key}" is not in this plugin's contributes.sections (read another plugin's data via its ApiRef instead)`,
        );
      }
      return mergedSnapshot[key] as T;
    },
    subscribe(_handler: () => void): () => void {
      // Subscription-based change notifications land in Phase 5 when
      // the host wires the Source's watch() into the Resolver.
      // For Phase 2.7 the snapshot is captured at activation time;
      // mutations after activate() don't notify subscribers yet.
      return () => {
        /* unsubscribe noop */
      };
    },
  });
}

function makeDbContext(
  pluginId: string,
  tableRegistry: TableRegistry,
  dbClient: unknown,
): PluginDbContext {
  const scopedTables: Record<string, TableContribution> = {};
  for (const entry of tableRegistry.forPlugin(pluginId)) {
    scopedTables[entry.localName] = entry.table;
  }
  return Object.freeze({
    tables: Object.freeze(scopedTables),
    client(): unknown {
      if (dbClient === undefined) {
        throw new Error(
          `plugin "${pluginId}": ctx.db.client() requires a live database connection — pass options.dbClient to activate() to bind one`,
        );
      }
      return dbClient;
    },
  });
}
