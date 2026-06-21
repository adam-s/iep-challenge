/**
 * FilesystemSource — reads YAML layer files from a directory; writes
 * them back. The production Source.
 *
 * Layout convention: `<rootDir>/<layerId>.yml` per layer. The
 * constructor takes the rootDir + the ordered list of layer ids
 * (e.g., ["federal", "state", "district"]). Order = precedence.
 *
 * Fingerprint: concatenated mtime+size of every layer file. Changes
 * whenever any file changes (mtime updates on write; size updates
 * on add/remove). Cheap to compute, deterministic.
 *
 * Missing layer file → read returns undefined (treated by the merger
 * as "no overlay at this layer"). Writing a layer creates the file
 * if missing.
 */
import { promises as fs } from "node:fs";
import { join } from "node:path";
import yaml from "js-yaml";
import type { LayerRef, Source } from "./source.js";

export interface FilesystemSourceOptions {
  readonly rootDir: string;
  readonly layerIds: readonly string[];
  /** File extension. Default ".yml". Set to ".yaml" if you prefer. */
  readonly extension?: string;
}

export class FilesystemSource implements Source {
  readonly #rootDir: string;
  readonly #layerIds: readonly string[];
  readonly #extension: string;

  constructor(options: FilesystemSourceOptions) {
    this.#rootDir = options.rootDir;
    this.#layerIds = options.layerIds;
    this.#extension = options.extension ?? ".yml";
  }

  async list(): Promise<readonly LayerRef[]> {
    return this.#layerIds.map((id) => ({ id }));
  }

  async read(ref: LayerRef): Promise<unknown> {
    if (!this.#layerIds.includes(ref.id)) {
      throw new Error(
        `FilesystemSource: unknown layer "${ref.id}" — not in layerIds option`,
      );
    }
    const path = this.#pathFor(ref.id);
    try {
      const raw = await fs.readFile(path, "utf-8");
      if (raw.trim() === "") return undefined;
      return yaml.load(raw);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return undefined; // missing file = no overlay
      }
      throw err;
    }
  }

  async write(ref: LayerRef, value: unknown): Promise<void> {
    if (!this.#layerIds.includes(ref.id)) {
      throw new Error(
        `FilesystemSource: cannot write unknown layer "${ref.id}"`,
      );
    }
    const path = this.#pathFor(ref.id);
    const yamlString = yaml.dump(value, {
      indent: 2,
      lineWidth: 100,
      noRefs: true,
    });
    // Ensure rootDir exists.
    await fs.mkdir(this.#rootDir, { recursive: true });
    await fs.writeFile(path, yamlString, "utf-8");
  }

  async fingerprint(): Promise<string> {
    const parts: string[] = [];
    for (const id of this.#layerIds) {
      const path = this.#pathFor(id);
      try {
        const s = await fs.stat(path);
        parts.push(`${id}:${String(s.mtimeMs)}:${String(s.size)}`);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") {
          parts.push(`${id}:missing`);
          continue;
        }
        throw err;
      }
    }
    return parts.join("|");
  }

  // No watch() in Phase 5.3 — Phase 5+ adds chokidar/fs.watch when
  // hot reload is wired.

  #pathFor(id: string): string {
    return join(this.#rootDir, `${id}${this.#extension}`);
  }
}
