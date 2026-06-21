/**
 * Resolves the backend service dependency graph into concrete instances.
 *
 * Two scopes, two lifetimes:
 *   - root   : one instance per backend, memoized. Resolved purely from
 *              other root services.
 *   - plugin : one instance per (factory, pluginId). A `createRootContext`
 *              runs once per factory (from its root deps) to build shared
 *              state; then `factory(deps, context)` runs once per plugin
 *              with the full dep set, the plugin deps resolved for *that*
 *              plugin.
 *
 * `core.pluginMetadata` is special: it carries the plugin's own id, which
 * the registry knows, so it is synthesized rather than factory-built.
 * Cycles are a boot error, not a hang.
 */
import {
  coreServices,
  isServiceRef,
  type AnyServiceFactory,
  type AnyServiceRef,
  type PluginMetadataService,
  type ServiceRef,
} from "@keystone/backend-plugin-api";

export class ServiceRegistry {
  readonly #factories = new Map<string, AnyServiceFactory>();
  readonly #rootInstances = new Map<string, Promise<unknown>>();
  readonly #rootContexts = new Map<string, Promise<unknown>>();
  readonly #pluginInstances = new Map<string, Promise<unknown>>();
  readonly #resolving = new Set<string>();

  constructor(factories: ReadonlyArray<AnyServiceFactory> = []) {
    for (const f of factories) this.add(f);
  }

  /** Register a factory; later registrations override earlier (last wins). */
  add(factory: AnyServiceFactory): void {
    this.#factories.set(factory.service.id, factory);
  }

  has(ref: AnyServiceRef): boolean {
    return ref.id === coreServices.pluginMetadata.id || this.#factories.has(ref.id);
  }

  /** Resolve a service for a given plugin scope (pluginId ignored for root services). */
  async get<T>(ref: ServiceRef<T>, pluginId: string): Promise<T> {
    if (ref.id === coreServices.pluginMetadata.id) {
      return { getId: () => pluginId } satisfies PluginMetadataService as T;
    }
    if (ref.scope === "root") return this.#getRoot(ref);
    return this.#getPlugin(ref, pluginId);
  }

  async #getRoot<T>(ref: ServiceRef<T>): Promise<T> {
    const existing = this.#rootInstances.get(ref.id);
    if (existing !== undefined) return existing as Promise<T>;

    const factory = this.#requireFactory(ref);
    const guard = `root:${ref.id}`;
    const promise = this.#withCycleGuard(guard, async () => {
      const deps = await this.#resolveDeps(factory, "<root>");
      return factory.factory(deps, undefined);
    });
    this.#rootInstances.set(ref.id, promise);
    return promise as Promise<T>;
  }

  async #getPlugin<T>(ref: ServiceRef<T>, pluginId: string): Promise<T> {
    const key = `${ref.id}::${pluginId}`;
    const existing = this.#pluginInstances.get(key);
    if (existing !== undefined) return existing as Promise<T>;

    const factory = this.#requireFactory(ref);
    const guard = `plugin:${key}`;
    const promise = this.#withCycleGuard(guard, async () => {
      const context = await this.#getRootContext(factory);
      const deps = await this.#resolveDeps(factory, pluginId);
      return factory.factory(deps, context);
    });
    this.#pluginInstances.set(key, promise);
    return promise as Promise<T>;
  }

  async #getRootContext(factory: AnyServiceFactory): Promise<unknown> {
    if (factory.createRootContext === undefined) return undefined;
    const existing = this.#rootContexts.get(factory.service.id);
    if (existing !== undefined) return existing;
    const create = factory.createRootContext.bind(factory);
    const promise = (async () => {
      // createRootContext runs once; it may only sensibly use root deps.
      const deps = await this.#resolveDeps(factory, "<root>", true);
      return create(deps);
    })();
    this.#rootContexts.set(factory.service.id, promise);
    return promise;
  }

  async #resolveDeps(
    factory: AnyServiceFactory,
    pluginId: string,
    rootOnly = false,
  ): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = {};
    for (const [name, dep] of Object.entries(factory.deps)) {
      if (!isServiceRef(dep)) continue;
      if (rootOnly && dep.scope !== "root") continue;
      out[name] = await this.get(dep, pluginId);
    }
    return out;
  }

  #requireFactory(ref: AnyServiceRef): AnyServiceFactory {
    const factory = this.#factories.get(ref.id);
    if (factory === undefined) {
      throw new Error(`ServiceRegistry: no factory registered for service "${ref.id}"`);
    }
    return factory;
  }

  async #withCycleGuard<T>(guard: string, run: () => Promise<T>): Promise<T> {
    if (this.#resolving.has(guard)) {
      throw new Error(
        `ServiceRegistry: dependency cycle detected at "${guard}" ` +
          `(chain: ${[...this.#resolving].join(" -> ")} -> ${guard})`,
      );
    }
    this.#resolving.add(guard);
    try {
      return await run();
    } finally {
      this.#resolving.delete(guard);
    }
  }
}
