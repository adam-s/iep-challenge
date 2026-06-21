/**
 * @keystone/config — a read-only view over a config tree, shared by the
 * frontend and backend. Modeled on @backstage/config: typed getters,
 * sub-config navigation, and clear errors on type mismatch.
 *
 * This entry is browser-safe (pure): `readConfig(object)` / `emptyConfig()`.
 * The Node-only file loader lives in `@keystone/config/node` so it never
 * pulls `node:fs` into a frontend bundle.
 */

export interface Config {
  /** True if `key` resolves to a non-undefined value. */
  has(key: string): boolean;
  getOptional<T = unknown>(key: string): T | undefined;
  getString(key: string): string;
  getOptionalString(key: string): string | undefined;
  getNumber(key: string): number;
  getOptionalNumber(key: string): number | undefined;
  getBoolean(key: string): boolean;
  getOptionalBoolean(key: string): boolean | undefined;
  /** A sub-view rooted at `key` (throws if present-but-not-an-object). */
  getConfig(key: string): Config;
  getOptionalConfig(key: string): Config | undefined;
  /** Immediate child keys of this config node. */
  keys(): string[];
}

class ObjectConfig implements Config {
  readonly #data: Record<string, unknown>;
  readonly #prefix: string;
  constructor(data: Record<string, unknown>, prefix = "") {
    this.#data = data;
    this.#prefix = prefix;
  }

  #resolve(key: string): unknown {
    let cur: unknown = this.#data;
    for (const part of key.split(".")) {
      if (cur === null || typeof cur !== "object" || Array.isArray(cur)) return undefined;
      cur = (cur as Record<string, unknown>)[part];
    }
    return cur;
  }

  #full(key: string): string {
    return this.#prefix ? `${this.#prefix}.${key}` : key;
  }

  has(key: string): boolean {
    return this.#resolve(key) !== undefined;
  }

  getOptional<T = unknown>(key: string): T | undefined {
    return this.#resolve(key) as T | undefined;
  }

  getOptionalString(key: string): string | undefined {
    const v = this.#resolve(key);
    if (v === undefined) return undefined;
    if (typeof v !== "string") throw new Error(`config: "${this.#full(key)}" must be a string`);
    return v;
  }
  getString(key: string): string {
    return this.#require(key, this.getOptionalString(key), "string");
  }

  getOptionalNumber(key: string): number | undefined {
    const v = this.#resolve(key);
    if (v === undefined) return undefined;
    if (typeof v !== "number") throw new Error(`config: "${this.#full(key)}" must be a number`);
    return v;
  }
  getNumber(key: string): number {
    return this.#require(key, this.getOptionalNumber(key), "number");
  }

  getOptionalBoolean(key: string): boolean | undefined {
    const v = this.#resolve(key);
    if (v === undefined) return undefined;
    if (typeof v !== "boolean") throw new Error(`config: "${this.#full(key)}" must be a boolean`);
    return v;
  }
  getBoolean(key: string): boolean {
    return this.#require(key, this.getOptionalBoolean(key), "boolean");
  }

  getOptionalConfig(key: string): Config | undefined {
    const v = this.#resolve(key);
    if (v === undefined) return undefined;
    if (typeof v !== "object" || v === null || Array.isArray(v)) {
      throw new Error(`config: "${this.#full(key)}" must be an object`);
    }
    return new ObjectConfig(v as Record<string, unknown>, this.#full(key));
  }
  getConfig(key: string): Config {
    return this.#require(key, this.getOptionalConfig(key), "object");
  }

  keys(): string[] {
    return Object.keys(this.#data);
  }

  #require<T>(key: string, value: T | undefined, kind: string): T {
    if (value === undefined) {
      throw new Error(`config: missing required ${kind} at "${this.#full(key)}"`);
    }
    return value;
  }
}

/** Wrap a plain object as a Config. */
export function readConfig(data: Record<string, unknown> = {}): Config {
  return new ObjectConfig(data);
}

/** An empty config (no keys). */
export function emptyConfig(): Config {
  return new ObjectConfig({});
}
