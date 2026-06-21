import { createHash } from "node:crypto";
import type { DerivedView } from "./derive";

// Stable hash of a derived view, used by the snapshotter to decide
// whether a persona's screenshot needs to be re-captured this step.
// If the hash matches the prior step, the persona's view didn't
// change in a way the operator can see → skip the Playwright render
// + JPG write. The journey loop in
// .claude/reference/iteration-loop.md depends on this being affordable.
//
// The hash reflects what a persona can see, not the full DB row:
// derived already filters by rights + scope. A timestamp that
// updated without changing any queueable item or visible student
// will not flip the hash, which is what we want — the operator
// can't perceive it.
//
// Canonical form is required because the underlying queries may
// return items in different orders across runs (depending on query
// planner choices, parallel execution, etc.). We sort arrays by the
// canonical string representation of their elements before hashing.

export function hashDerived(view: DerivedView): string {
  return createHash("sha256")
    .update(canonicalize(view))
    .digest("hex")
    .slice(0, 16);
}

// Canonical JSON-like encoding. Sorts object keys lexicographically
// and sorts array elements by their own canonical encoding. Result
// is a string suitable for hashing — two values with the same
// content but different in-memory order produce the same canonical
// string.
function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    // JSON.stringify handles edge cases (NaN, Infinity → null) we
    // don't expect here, but defer to it for consistency.
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    const parts = value.map(canonicalize);
    parts.sort();
    return `[${parts.join(",")}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    const parts = keys.map(
      (k) =>
        `${JSON.stringify(k)}:${canonicalize((value as Record<string, unknown>)[k])}`,
    );
    return `{${parts.join(",")}}`;
  }
  // Functions, symbols, BigInt: never expected here, but if they
  // appear, render them deterministically as their tag so the hash
  // doesn't silently match across structurally different inputs.
  return JSON.stringify(`[unhashable:${typeof value}]`);
}
