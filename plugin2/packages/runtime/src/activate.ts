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
import {
  ServerActionRegistry,
  type PrincipalResolver,
} from "./serverActionRegistry.js";
import { StateMachineRegistry } from "./stateMachineRegistry.js";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter, type AuditWriter } from "./auditWriter.js";
import { TableRegistry } from "./tableRegistry.js";
import { RealtimeBus } from "./realtimeBus.js";
import type { ResolverCache } from "./resolver.js";
import { ExtensionRegistry } from "./extensionRegistry.js";
import { AccessControlApiImpl } from "./accessControl/api.js";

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
   
  shutdown(): Promise<void>;
}

export interface ActivateOptions {
   
  readonly auditWriter?: AuditWriter;
   
  readonly resolverCache?: ResolverCache;
   
  readonly dbClient?: unknown;
   
  readonly principalResolver?: PrincipalResolver;
}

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

  

  
  const accessControlApi = new AccessControlApiImpl({
    registry: host.accessControlRegistry,
    tableRegistry,
    ...(options.dbClient !== undefined ? { db: options.dbClient as never } : {}),
  });
  apiRegistry.register(accessControlApiRef, accessControlApi);

  

  const serverActionRegistry = new ServerActionRegistry({
    auditor,
    apiRegistry,
    accessControl: accessControlApi,
    ...(options.principalResolver !== undefined
      ? { principalResolver: options.principalResolver }
      : {}),
    stateMachines: {
      createOrRestore: (name, instanceId, store, seedInput, options) =>
        stateMachineRegistry.createOrRestore(
          name,
          instanceId,
          store,
          seedInput,
          options,
        ),
      sendAndPersist: (actor, event, instanceId, store) =>
        stateMachineRegistry.sendAndPersist(actor, event, instanceId, store),
    },
    realtime: {
      publish: (qualifiedTopicName, payload) => {
        realtimeBus.publish(qualifiedTopicName, payload);
      },
    },
  });

  
  
  const resolver = new Resolver(
    host.source,
    composeSchema(host),
    options.resolverCache !== undefined ? { cache: options.resolverCache } : {},
  );
  const initialMerged = await resolver.layers();
  const mergedSnapshot = initialMerged.value as Record<string, unknown>;

  

  

  const pluginsById = new Map<string, Plugin>();
  for (const plugin of host.plugins) {
    pluginsById.set(plugin.id, plugin);
    for (const point of plugin.contributes.extensionPoints ?? []) {
      extensionPointRegistry.declarePoint(point);
    }

    

    const consumedIds = new Set<string>(
      (plugin.consumes ?? []).map((r) => r.id),
    );

    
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

  const shutdownHooks: Array<{ pluginId: string; hook: () => unknown }> = [];

  // Refuse consume() for the duration of the activation loop: contributesTo
  // creates no ordering edge (D-0014), so an owner that consumes its own
  // point here could see a partial set. Owners defer consume to a
  // post-activation lazy closure. Cleared in finally so a failed activate
  // doesn't leave the registry wedged.
  extensionPointRegistry.beginActivation();
  try {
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
  } finally {
    extensionPointRegistry.endActivation();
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

      for (let i = shutdownHooks.length - 1; i >= 0; i -= 1) {
        const entry = shutdownHooks[i];
        if (entry === undefined) continue;
        try {
          await entry.hook();
        } catch {

        }
      }
    },
  });
}

function computeActivationOrder(host: ValidatedHost): readonly string[] {
  const edges = new Map<string, string[]>();
  for (const plugin of host.plugins) {
    edges.set(plugin.id, []);
  }

  
  
  for (const [consumer, owners] of host.consumerGraph) {
    for (const owner of owners) {
      edges.get(owner)!.push(consumer);
    }
  }

  

  const uniqueEdges = new Map<string, readonly string[]>();
  for (const [k, v] of edges) {
    uniqueEdges.set(k, [...new Set(v)]);
  }

  const ids = host.plugins.map((p) => p.id);
  return topologicalSort(ids, uniqueEdges).order;
}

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

function makeLogger(pluginId: string): PluginLogger {

  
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
  
  return Object.freeze({
    register<TPayload, TResult = void>(
      _name: string,
      _handler: PluginOpHandler<TPayload, TResult>,
    ): void {
      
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

      
      
      return () => {
         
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
