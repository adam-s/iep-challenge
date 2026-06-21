/**
 * Source — the layered raw config the Resolver reads. Ported from
 * plugin2's runtime/source.ts. A Source lists ordered layer refs
 * (lowest-authority first), reads each layer's raw value, and exposes a
 * `fingerprint()` the Resolver caches by (re-resolve only when it changes).
 * The filesystem-backed source lives in `./node`; `staticSource` here is
 * pure (tests, in-memory config) and browser-safe.
 */

export interface LayerRef {
  readonly id: string;
}

export interface Source {
  /** Ordered layers, lowest-authority first (e.g. [federal, state, district]). */
  list(): Promise<readonly LayerRef[]>;
  read(ref: LayerRef): Promise<unknown>;
  /** Changes iff the underlying config changed — the Resolver's cache key. */
  fingerprint(): Promise<string>;
}

/** FNV-1a 32-bit — a tiny, stable, dependency-free string hash for fingerprints. */
export function stableHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** An in-memory Source over a fixed, ordered list of layers. */
export function staticSource(layers: ReadonlyArray<{ id: string; value: unknown }>): Source {
  const refs = layers.map((l) => ({ id: l.id }));
  const byId = new Map(layers.map((l) => [l.id, l.value]));
  const fp = stableHash(JSON.stringify(layers.map((l) => [l.id, l.value])));
  return {
    list: () => Promise.resolve(refs),
    read: (ref) => Promise.resolve(byId.get(ref.id)),
    fingerprint: () => Promise.resolve(fp),
  };
}
