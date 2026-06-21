/**
 * @plugin/service-cache — typed key-value cache with optional TTL.
 *
 * Backstage shape: `CacheService` is plugin-scoped; one instance per
 * plugin, keys are isolated by plugin id. The framework's host
 * constructs one `InMemoryCache` and hands every plugin a
 * `ScopedCache` that prefixes keys with `${pluginId}:` so
 * cross-plugin key collisions are impossible by construction.
 *
 * Backends:
 *   - InMemoryCache — Map + setTimeout for TTL; default
 *   - (future) RedisCache — same CacheService interface
 *
 * The Resolver in @plugin/runtime is the first caller (Tranche 1.4
 * adapts it from its ad-hoc Map cache to this service).
 */

export interface CacheService {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T = unknown>(
    key: string,
    value: T,
    opts?: { readonly ttlMs?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
   
  clear(): Promise<void>;
   
  withTtl(ttlMs: number): CacheService;
}

interface Entry<T = unknown> {
  value: T;
  expiresAt: number | null; 
   
  timer: ReturnType<typeof setTimeout> | null;
}

export class InMemoryCache implements CacheService {
  readonly #defaultTtlMs: number | undefined;
  readonly #store = new Map<string, Entry>();

  constructor(opts: { readonly defaultTtlMs?: number } = {}) {
    if (opts.defaultTtlMs !== undefined) {
      this.#defaultTtlMs = opts.defaultTtlMs;
    }
  }

  async get<T = unknown>(key: string): Promise<T | undefined> {
    const entry = this.#store.get(key) as Entry<T> | undefined;
    if (entry === undefined) return undefined;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.#evict(key);
      return undefined;
    }
    return entry.value;
  }

  async set<T = unknown>(
    key: string,
    value: T,
    opts: { readonly ttlMs?: number } = {},
  ): Promise<void> {
    const existing = this.#store.get(key);
    if (existing?.timer !== null && existing?.timer !== undefined) {
      clearTimeout(existing.timer);
    }
    const ttlMs = opts.ttlMs ?? this.#defaultTtlMs;
    const expiresAt = ttlMs !== undefined ? Date.now() + ttlMs : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (expiresAt !== null) {
      timer = setTimeout(() => {
        this.#evict(key);
      }, ttlMs);
      
      if (typeof (timer as { unref?: () => void }).unref === "function") {
        (timer as { unref: () => void }).unref();
      }
    }
    this.#store.set(key, { value, expiresAt, timer });
  }

  async delete(key: string): Promise<void> {
    this.#evict(key);
  }

  async clear(): Promise<void> {
    for (const entry of this.#store.values()) {
      if (entry.timer !== null) clearTimeout(entry.timer);
    }
    this.#store.clear();
  }

  withTtl(ttlMs: number): CacheService {
    return new TtlWrapper(this, ttlMs);
  }

  #evict(key: string): void {
    const entry = this.#store.get(key);
    if (entry === undefined) return;
    if (entry.timer !== null) clearTimeout(entry.timer);
    this.#store.delete(key);
  }
}

class TtlWrapper implements CacheService {
  readonly #inner: CacheService;
  readonly #ttlMs: number;

  constructor(inner: CacheService, ttlMs: number) {
    this.#inner = inner;
    this.#ttlMs = ttlMs;
  }

  get<T = unknown>(key: string): Promise<T | undefined> {
    return this.#inner.get<T>(key);
  }
  set<T = unknown>(
    key: string,
    value: T,
    opts: { readonly ttlMs?: number } = {},
  ): Promise<void> {
    return this.#inner.set(key, value, { ttlMs: opts.ttlMs ?? this.#ttlMs });
  }
  delete(key: string): Promise<void> {
    return this.#inner.delete(key);
  }
  clear(): Promise<void> {
    return this.#inner.clear();
  }
  withTtl(ttlMs: number): CacheService {
    return new TtlWrapper(this.#inner, ttlMs);
  }
}

export class ScopedCache implements CacheService {
  readonly #inner: CacheService;
  readonly #prefix: string;

  constructor(inner: CacheService, pluginId: string) {
    this.#inner = inner;
    this.#prefix = `${pluginId}:`;
  }

  get<T = unknown>(key: string): Promise<T | undefined> {
    return this.#inner.get<T>(this.#prefix + key);
  }
  set<T = unknown>(
    key: string,
    value: T,
    opts: { readonly ttlMs?: number } = {},
  ): Promise<void> {
    return this.#inner.set(this.#prefix + key, value, opts);
  }
  delete(key: string): Promise<void> {
    return this.#inner.delete(this.#prefix + key);
  }
  async clear(): Promise<void> {

    
    
    throw new Error(
      "ScopedCache.clear() is not implemented — clear the underlying cache directly when needed (tests should use the un-scoped instance)",
    );
  }
  withTtl(ttlMs: number): CacheService {
    return new ScopedTtlWrapper(this.#inner, this.#prefix, ttlMs);
  }
}

class ScopedTtlWrapper implements CacheService {
  readonly #inner: CacheService;
  readonly #prefix: string;
  readonly #ttlMs: number;

  constructor(inner: CacheService, prefix: string, ttlMs: number) {
    this.#inner = inner;
    this.#prefix = prefix;
    this.#ttlMs = ttlMs;
  }

  get<T = unknown>(key: string): Promise<T | undefined> {
    return this.#inner.get<T>(this.#prefix + key);
  }
  set<T = unknown>(
    key: string,
    value: T,
    opts: { readonly ttlMs?: number } = {},
  ): Promise<void> {
    return this.#inner.set(this.#prefix + key, value, {
      ttlMs: opts.ttlMs ?? this.#ttlMs,
    });
  }
  delete(key: string): Promise<void> {
    return this.#inner.delete(this.#prefix + key);
  }
  async clear(): Promise<void> {
    throw new Error("ScopedCache.withTtl().clear() not implemented");
  }
  withTtl(ttlMs: number): CacheService {
    return new ScopedTtlWrapper(this.#inner, this.#prefix, ttlMs);
  }
}
