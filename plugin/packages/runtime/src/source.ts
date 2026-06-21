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

/**
 * A reference to one layer in the overlay stack. The `id` is the
 * lookup key the host uses to read/write that specific layer. Order
 * across the overlay is established by the host's layer-declaration
 * order, not by the LayerRef itself.
 */
export interface LayerRef {
  readonly id: string;
}

/** Source contract — every implementation must satisfy this. */
export interface Source {
  /**
   * List every layer this source knows about. Ordered as the source
   * defines (typically lowest-precedence first). The host honors that
   * order when computing the overlay.
   */
  list(): Promise<readonly LayerRef[]>;

  /**
   * Read a layer's parsed value. Returns undefined if the layer
   * exists in `list()` but has no content (empty file, missing key,
   * etc.) — the merger treats undefined as "nothing to overlay."
   */
  read(ref: LayerRef): Promise<unknown>;

  /**
   * Write a layer's value back. The Mutator calls this after applying
   * ops + validating the merged result. Implementations may throw if
   * they're read-only (e.g., a future BundledSource that lifts a
   * snapshot at build time).
   */
  write(ref: LayerRef, value: unknown): Promise<void>;

  /**
   * Source-wide fingerprint. Changes whenever any layer changes.
   * The Resolver caches by this — equal fingerprint ⇒ same merged
   * result, no re-read needed.
   */
  fingerprint(): Promise<string>;

  /**
   * Optional push-based invalidation. If present, the Resolver
   * subscribes; each LayerRef yielded means "that layer changed; drop
   * any cached merged result." Filesystem implementations can watch
   * mtime; KV implementations can subscribe to pubsub.
   */
  watch?(): AsyncIterable<LayerRef>;
}
