/**
 * Source — the abstraction over where layered config lives.
 *
 * Per design doc §10: the host reads layers via a Source (filesystem,
 * in-memory for tests, eventually git or KV). The Resolver caches the
 * merged result keyed by `fingerprint()`; when the fingerprint changes
 * (mtime, edit, push), the cache invalidates.
 *
 * Phase 2 ships InMemorySource. FilesystemSource lands in Phase 5
 * (when the host app needs real YAML on disk).
 */

export interface LayerRef {
  readonly id: string;
}

export interface Source {
   
  list(): Promise<readonly LayerRef[]>;

  read(ref: LayerRef): Promise<unknown>;

  write(ref: LayerRef, value: unknown): Promise<void>;

  fingerprint(): Promise<string>;

  watch?(): AsyncIterable<LayerRef>;
}
