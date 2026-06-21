/**
 * pathUtils — canonical conversion between `Path` (typed segments)
 * and the stringified key used as a `ProvenanceMap` lookup.
 *
 * Single source of truth so the merger, the op machinery, the
 * provenance chip, and any host UI all speak the same path language.
 * Before extraction this lived in three places: ops.ts/formatPath,
 * merger.ts/pathKey, AdminFormClient.tsx/parsePath.
 */
import type { Path } from "./ops.js";

/**
 * Format a typed path as a stable string key.
 *
 * Examples:
 *   []                            → "(root)"
 *   ["gates", 0, "severity"]      → ".gates[0].severity"
 *   ["a", "b"]                    → ".a.b"
 *   [0, "x"]                      → "[0].x"
 */
export function pathKey(path: Path): string {
  if (path.length === 0) return "(root)";
  return path
    .map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`))
    .join("");
}

/**
 * Inverse of `pathKey`. Returns an empty path for the `(root)`
 * sentinel; otherwise walks the segment alternation.
 */
export function parsePathKey(key: string): Path {
  if (key === "(root)") return [];
  const segments: Array<string | number> = [];
  const re = /\[(\d+)\]|\.([^\.\[]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(key)) !== null) {
    if (m[1] !== undefined) segments.push(Number(m[1]));
    else if (m[2] !== undefined) segments.push(m[2]);
  }
  return segments;
}
