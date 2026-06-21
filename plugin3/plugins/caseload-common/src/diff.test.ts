/**
 * The pure document diff — flattenSnapshot + diffSnapshots. These compute the
 * redline shown for a version (slice c), so the field math is the load-bearing
 * part: added/removed/changed leaves, nested-object flattening, array-as-leaf, the
 * creation version (no base → empty), and stable path ordering.
 */
import { describe, it, expect } from "vitest";
import { flattenSnapshot, diffSnapshots } from "./index.js";

describe("flattenSnapshot", () => {
  it("flattens nested objects to dotted leaf paths; arrays + primitives are leaves", () => {
    const flat = flattenSnapshot({ title: "IEP", profile: { body: { plaafp: "x" }, n: 2 }, tags: ["a", "b"] });
    expect(flat).toEqual({
      title: "IEP",
      "profile.body.plaafp": "x",
      "profile.n": "2", // a number leaf is stringified
      tags: '["a","b"]', // an array is one leaf (JSON), not per-index keys
    });
  });

  it("stringifies non-string leaves stably (numbers, booleans, null)", () => {
    expect(flattenSnapshot({ a: 1, b: true, c: null })).toEqual({ a: "1", b: "true", c: "null" });
  });
});

describe("diffSnapshots", () => {
  const base = { title: "IEP", profile: { body: { plaafp: "old", goals: "keep" } } };

  it("reports added / removed / changed leaves, sorted by path; omits unchanged", () => {
    const next = { title: "IEP", profile: { body: { plaafp: "new", goals: "keep", services: "150 min" } } };
    const fields = diffSnapshots(base, next);
    expect(fields).toEqual([
      { path: "profile.body.plaafp", kind: "changed", before: "old", after: "new" },
      { path: "profile.body.services", kind: "added", before: null, after: "150 min" },
    ]);
    // "goals" unchanged → omitted; "title" unchanged → omitted.
    expect(fields.some((f) => f.path === "profile.body.goals" || f.path === "title")).toBe(false);
  });

  it("a removed leaf reads before→null", () => {
    const next = { title: "IEP", profile: { body: { goals: "keep" } } }; // plaafp gone
    expect(diffSnapshots(base, next)).toEqual([
      { path: "profile.body.plaafp", kind: "removed", before: "old", after: null },
    ]);
  });

  it("the creation version (no base) yields an empty redline", () => {
    expect(diffSnapshots(undefined, base)).toEqual([]);
  });

  it("identical snapshots yield no fields", () => {
    expect(diffSnapshots(base, { ...base })).toEqual([]);
  });
});
