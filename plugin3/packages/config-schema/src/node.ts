/**
 * Filesystem-backed Source — Node-only (uses node:fs). Reads an ordered
 * list of layer files (YAML or JSON), lowest-authority first. A missing
 * layer file contributes nothing (its value is undefined) rather than
 * throwing, so `state.yml` / `district.yml` overlays are optional. The
 * fingerprint is derived from each file's existence + mtime + size, so the
 * Resolver re-reads only when a file actually changes.
 */
import { readFileSync, statSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { stableHash, type Source } from "./source.js";

export interface FileLayer {
  readonly id: string;
  readonly path: string;
}

export function fileSource(layers: ReadonlyArray<FileLayer>): Source {
  const refs = layers.map((l) => ({ id: l.id }));
  const byId = new Map(layers.map((l) => [l.id, l.path]));

  return {
    list: () => Promise.resolve(refs),
    read: (ref) => {
      const path = byId.get(ref.id);
      if (path === undefined) return Promise.resolve(undefined);
      return Promise.resolve(readLayerFile(path));
    },
    fingerprint: () => {
      const parts = layers.map((l) => {
        try {
          const s = statSync(l.path);
          return `${l.id}:${s.mtimeMs}:${s.size}`;
        } catch {
          return `${l.id}:absent`;
        }
      });
      return Promise.resolve(stableHash(parts.join("|")));
    },
  };
}

function readLayerFile(path: string): unknown {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return undefined; // absent overlay → contributes nothing
  }
  if (path.endsWith(".json")) return JSON.parse(raw) as unknown;
  return parseYaml(raw) as unknown;
}
