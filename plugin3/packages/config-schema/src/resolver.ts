/**
 * Resolver — composes the per-plugin sections into one root schema, reads
 * the layered config from a Source, runs the merger, and caches the result
 * by the source's fingerprint. Ported from plugin2's runtime/resolver.ts,
 * decoupled from its Host: `composeSchema` now takes an explicit list of
 * `{ pluginId, schema }` (the backend gathers these from registrations) and
 * keys each section by pluginId — so section names are globally unique by
 * construction (one section per plugin).
 */
import { c, type SchemaNode } from "./schema.js";
import { merge, type Layer, type MergedResult } from "./merger.js";
import type { Source } from "./source.js";

export interface ResolverCache {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T = unknown>(key: string, value: T): Promise<void>;
}

export interface SectionContribution {
  readonly pluginId: string;
  readonly schema: SchemaNode;
}

export class Resolver {
  readonly #source: Source;
  readonly #schema: SchemaNode<Record<string, unknown>>;
  readonly #cache: ResolverCache | undefined;
  readonly #cacheKey: string;
  #localCache: { fingerprint: string; result: MergedResult } | undefined;

  constructor(
    source: Source,
    schema: SchemaNode<Record<string, unknown>>,
    opts: { readonly cache?: ResolverCache; readonly cacheKey?: string } = {},
  ) {
    this.#source = source;
    this.#schema = schema;
    if (opts.cache !== undefined) this.#cache = opts.cache;
    this.#cacheKey = opts.cacheKey ?? "resolver:merged";
  }

  async get(): Promise<Record<string, unknown>> {
    return (await this.layers()).value;
  }

  async layers(): Promise<MergedResult<Record<string, unknown>>> {
    const fp = await this.#source.fingerprint();
    if (this.#cache !== undefined) {
      const hit = await this.#cache.get<{ fingerprint: string; result: MergedResult<Record<string, unknown>> }>(
        this.#cacheKey,
      );
      if (hit?.fingerprint === fp) return hit.result;
    } else if (this.#localCache?.fingerprint === fp) {
      return this.#localCache.result as MergedResult<Record<string, unknown>>;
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

  async reload(): Promise<MergedResult<Record<string, unknown>>> {
    this.#localCache = undefined;
    if (this.#cache !== undefined) await this.#cache.set(this.#cacheKey, undefined as never);
    return this.layers();
  }

  async section<T = unknown>(name: string): Promise<T | undefined> {
    return (await this.get())[name] as T | undefined;
  }
}

/** Build the root schema `{ [pluginId]: section }`, rejecting duplicate plugin ids. */
export function composeSchema(
  sections: ReadonlyArray<SectionContribution>,
): SchemaNode<Record<string, unknown>> {
  const shape: Record<string, SchemaNode> = {};
  const seen = new Set<string>();
  for (const { pluginId, schema } of sections) {
    if (!isSchemaNode(schema)) {
      throw new Error(
        `plugin "${pluginId}" contributed a config schema that is not a SchemaNode — use c.object(...)`,
      );
    }
    if (seen.has(pluginId)) {
      throw new Error(`plugin "${pluginId}" contributed a config section more than once`);
    }
    seen.add(pluginId);
    shape[pluginId] = schema;
  }
  return c.object(shape) as unknown as SchemaNode<Record<string, unknown>>;
}

function isSchemaNode(v: unknown): v is SchemaNode {
  if (typeof v !== "object" || v === null) return false;
  const node = v as Partial<SchemaNode>;
  return (
    typeof node.kind === "string" &&
    typeof node.validate === "function" &&
    typeof node.describe === "function"
  );
}
