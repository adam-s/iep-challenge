/**
 * Resolver — composes plugin sections into a single merged schema,
 * reads the layered config from the Source, runs the merger, caches
 * the result by source fingerprint.
 *
 * Per design doc §9:
 *   - Pure read-side service. Mutations go through the Mutator (2.6).
 *   - Cache invalidates when source.fingerprint() changes.
 *   - Per the hard-learned pattern in CLAUDE.md (HMR-leaking singletons),
 *     resolvers in dev need to be pinned on globalThis. The Resolver
 *     class itself doesn't do that — the host's `createResolver()`
 *     wrapper (lands in Phase 5 when there's an apps/host/) does the
 *     globalThis pinning. For Phase 2 + the test harness, a fresh
 *     instance per createHost is fine.
 */
import { c, type SchemaNode } from "@plugin/core";
import { merge, type Layer, type MergedResult } from "./merger.js";
import type { Source } from "./source.js";
import type { ValidatedHost } from "./createHost.js";

/**
 * Minimal cache shape the Resolver depends on. Structurally
 * compatible with @plugin/service-cache's CacheService — typed as
 * a duck so the Resolver doesn't take a runtime dep on the service
 * package.
 */
export interface ResolverCache {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T = unknown>(key: string, value: T): Promise<void>;
}

export class Resolver {
  readonly #source: Source;
  readonly #schema: SchemaNode<Record<string, unknown>>;
  readonly #cache: ResolverCache | undefined;
  readonly #cacheKey: string;
  /** Local fallback cache when no external CacheService is provided. */
  #localCache: { fingerprint: string; result: MergedResult } | undefined;

  constructor(
    source: Source,
    schema: SchemaNode<Record<string, unknown>>,
    opts: { readonly cache?: ResolverCache; readonly cacheKey?: string } = {},
  ) {
    this.#source = source;
    this.#schema = schema;
    if (opts.cache !== undefined) {
      this.#cache = opts.cache;
    }
    this.#cacheKey = opts.cacheKey ?? "resolver:merged";
  }

  /** Read the merged config. Cached by source fingerprint. */
  async get(): Promise<unknown> {
    return (await this.layers()).value;
  }

  /** Read the merged config + provenance. Cached by source fingerprint. */
  async layers(): Promise<MergedResult> {
    const fp = await this.#source.fingerprint();
    // Prefer the injected CacheService when present; fall back to the
    // local fingerprint cache otherwise. Both keep the same shape so
    // adopting service-cache later didn't change Resolver behavior.
    if (this.#cache !== undefined) {
      const hit = await this.#cache.get<{
        fingerprint: string;
        result: MergedResult;
      }>(this.#cacheKey);
      if (hit?.fingerprint === fp) return hit.result;
    } else if (this.#localCache?.fingerprint === fp) {
      return this.#localCache.result;
    }

    const refs = await this.#source.list();
    const layers: Layer[] = [];
    for (const ref of refs) {
      const value = await this.#source.read(ref);
      layers.push({ id: ref.id, value });
    }
    const result = merge(layers, this.#schema);
    if (this.#cache !== undefined) {
      await this.#cache.set(this.#cacheKey, { fingerprint: fp, result });
    } else {
      this.#localCache = { fingerprint: fp, result };
    }
    return result;
  }

  /** Force a fresh re-read regardless of cache state. */
  async reload(): Promise<MergedResult> {
    this.#localCache = undefined;
    if (this.#cache !== undefined) {
      await this.#cache.set(this.#cacheKey, undefined as never);
    }
    return this.layers();
  }

  /** Read a specific plugin's section by name. */
  async section<T = unknown>(name: string): Promise<T | undefined> {
    const value = (await this.get()) as Record<string, unknown> | undefined;
    if (value === undefined || typeof value !== "object") return undefined;
    return value[name] as T | undefined;
  }
}

/**
 * Compose every plugin's `contributes.sections` into a single merged
 * schema. Two plugins contributing the same section name fails Phase 1
 * (caller validates upstream); this function defensively rejects
 * duplicates with a clearer error.
 */
export function composeSchema(
  host: ValidatedHost,
): SchemaNode<Record<string, unknown>> {
  const shape: Record<string, SchemaNode> = {};
  const ownerByName = new Map<string, string>();

  for (const plugin of host.plugins) {
    const sections = plugin.contributes.sections;
    if (sections === undefined) continue;
    for (const [name, node] of Object.entries(sections)) {
      if (!isSchemaNode(node)) {
        throw new Error(
          `plugin "${plugin.id}" contributed section "${name}" but the value is not a SchemaNode — use c.object/c.list/etc to construct it`,
        );
      }
      if (ownerByName.has(name)) {
        throw new Error(
          `section name "${name}" is contributed by both "${ownerByName.get(name)}" and "${plugin.id}" — section names must be globally unique`,
        );
      }
      ownerByName.set(name, plugin.id);
      shape[name] = node;
    }
  }

  return c.object(shape) as unknown as SchemaNode<Record<string, unknown>>;
}

/** Best-effort SchemaNode check — duck-typed against the public shape. */
function isSchemaNode(v: unknown): v is SchemaNode {
  if (typeof v !== "object" || v === null) return false;
  const node = v as Partial<SchemaNode>;
  return (
    typeof node.kind === "string" &&
    typeof node.validate === "function" &&
    typeof node.describe === "function"
  );
}

/**
 * Convenience: build a Resolver directly from a ValidatedHost.
 * The host's apps/host/ wraps this in a globalThis-pinned singleton
 * for HMR safety in Phase 5.
 */
export function createResolver(host: ValidatedHost): Resolver {
  return new Resolver(host.source, composeSchema(host));
}
