/**
 * InMemorySource — the test-and-dev Source implementation.
 *
 * Layer values live in a Map<id, unknown>; reads / writes hit the map
 * directly. Fingerprint is a monotonic counter bumped on every write —
 * cheaper and more reliable than hashing the values.
 *
 * Used by:
 *   - createTestHost (the test harness)
 *   - dev-mode hosts running without a filesystem
 *   - any test that needs a deterministic, in-process source
 */
import type { LayerRef, Source } from "./source.js";

export class InMemorySource implements Source {
  readonly #layers: Map<string, unknown>;
  readonly #order: string[];
  readonly #watchers: Array<{ resolve: (ref: LayerRef) => void }> = [];
  #counter = 0;

  /**
   * Construct from an ordered list of `[id, value]` pairs. Order
   * matters — it's the layer precedence the merger applies (lowest
   * first in our convention; the host honors `list()` order).
   *
   * @example
   *   new InMemorySource([
   *     ["federal",  federalDefaults],
   *     ["state",    stateOverlay],
   *     ["district", districtOverlay],
   *   ]);
   */
  constructor(initial: ReadonlyArray<readonly [string, unknown]> = []) {
    this.#layers = new Map(initial);
    this.#order = initial.map(([id]) => id);
  }

  async list(): Promise<readonly LayerRef[]> {
    return this.#order.map((id) => ({ id }));
  }

  async read(ref: LayerRef): Promise<unknown> {
    if (!this.#layers.has(ref.id)) {
      throw new Error(
        `InMemorySource: unknown layer "${ref.id}" — was it in the constructor list?`,
      );
    }
    return this.#layers.get(ref.id);
  }

  async write(ref: LayerRef, value: unknown): Promise<void> {
    if (!this.#layers.has(ref.id)) {
      throw new Error(
        `InMemorySource: cannot write to unknown layer "${ref.id}"`,
      );
    }
    this.#layers.set(ref.id, value);
    this.#bumpFingerprint();
    this.#notifyWatchers(ref);
  }

  async fingerprint(): Promise<string> {
    return `inmem:${this.#counter}`;
  }

  /**
   * Push invalidation. Async iterator yields the LayerRef each time a
   * layer changes; the iterator ends if `close()` is called externally
   * (not needed in tests — let the iterator be GC'd).
   */
  async *watch(): AsyncIterable<LayerRef> {
    while (true) {
      const ref = await new Promise<LayerRef>((resolve) => {
        this.#watchers.push({ resolve });
      });
      yield ref;
    }
  }

  // ---- Test-only helpers ------------------------------------------------

  /** Insert a new layer at the end of the precedence order. Tests only. */
  addLayer(id: string, value: unknown): void {
    if (this.#layers.has(id)) {
      throw new Error(`InMemorySource: layer "${id}" already exists`);
    }
    this.#layers.set(id, value);
    this.#order.push(id);
    this.#bumpFingerprint();
  }

  /** Insert a new layer at a specific position. Tests only. */
  insertLayer(index: number, id: string, value: unknown): void {
    if (this.#layers.has(id)) {
      throw new Error(`InMemorySource: layer "${id}" already exists`);
    }
    this.#layers.set(id, value);
    this.#order.splice(index, 0, id);
    this.#bumpFingerprint();
  }

  /** Number of layers known. Tests only. */
  layerCount(): number {
    return this.#layers.size;
  }

  // ---- Private ----------------------------------------------------------

  #bumpFingerprint(): void {
    this.#counter += 1;
  }

  #notifyWatchers(ref: LayerRef): void {
    const pending = this.#watchers.splice(0);
    for (const w of pending) w.resolve(ref);
  }
}
