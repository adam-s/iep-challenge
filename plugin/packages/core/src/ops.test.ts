import { describe, expect, it } from "vitest";
import { applyOp, OpError, type Op } from "./ops.js";

// All ops carry a `layer` field per design doc §9. applyOp itself
// doesn't use `layer` — that's the Mutator's concern. Tests use a
// consistent "L" layer id for terseness.
const L = "L";

describe("applyOp — set", () => {
  it("sets a top-level value", () => {
    const result = applyOp(
      { a: 1, b: 2 },
      { op: "set", layer: L, path: ["a"], value: 42 },
    );
    expect(result).toEqual({ a: 42, b: 2 });
  });

  it("sets a deeply nested value", () => {
    const result = applyOp(
      { a: { b: { c: 1 } } },
      { op: "set", layer: L, path: ["a", "b", "c"], value: 99 },
    );
    expect(result).toEqual({ a: { b: { c: 99 } } });
  });

  it("creates intermediate objects when path doesn't exist", () => {
    const result = applyOp(
      {},
      { op: "set", layer: L, path: ["a", "b", "c"], value: "leaf" },
    );
    expect(result).toEqual({ a: { b: { c: "leaf" } } });
  });

  it("sets an array index when path component is a number", () => {
    const result = applyOp(
      [1, 2, 3],
      { op: "set", layer: L, path: [1], value: 99 },
    );
    expect(result).toEqual([1, 99, 3]);
  });

  it("sets a value inside an object inside an array", () => {
    const result = applyOp(
      { items: [{ name: "a" }, { name: "b" }] },
      { op: "set", layer: L, path: ["items", 1, "name"], value: "renamed" },
    );
    expect(result).toEqual({ items: [{ name: "a" }, { name: "renamed" }] });
  });

  it("does not mutate the input", () => {
    const input = { a: { b: 1 } };
    applyOp(input, { op: "set", layer: L, path: ["a", "b"], value: 2 });
    expect(input).toEqual({ a: { b: 1 } });
  });

  it("set at root path replaces the whole value", () => {
    const result = applyOp({ old: "value" }, {
      op: "set",
      layer: L,
      path: [],
      value: { brand: "new" },
    });
    expect(result).toEqual({ brand: "new" });
  });

  it("throws when traversing an array index but the value is not an array", () => {
    expect(() =>
      applyOp(
        { a: "scalar" },
        { op: "set", layer: L, path: ["a", 0], value: "x" },
      ),
    ).toThrow(OpError);
  });

  it("throws when traversing an object key but the value is a scalar (no silent clobber)", () => {
    expect(() =>
      applyOp(
        { a: "scalar" },
        { op: "set", layer: L, path: ["a", "b"], value: 1 },
      ),
    ).toThrow(/not an object/);
    expect(() =>
      applyOp(
        { count: 42 },
        { op: "set", layer: L, path: ["count", "subkey"], value: "x" },
      ),
    ).toThrow(/not an object/);
  });

  it("throws when traversing an object key but the value is an array", () => {
    expect(() =>
      applyOp(
        { a: [1, 2, 3] },
        { op: "set", layer: L, path: ["a", "key"], value: "x" },
      ),
    ).toThrow(/not an object/);
  });
});

describe("applyOp — unset", () => {
  it("removes a top-level property", () => {
    const result = applyOp(
      { a: 1, b: 2 },
      { op: "unset", layer: L, path: ["a"] },
    );
    expect(result).toEqual({ b: 2 });
  });

  it("removes a nested property", () => {
    const result = applyOp(
      { a: { b: { c: 1, d: 2 } } },
      { op: "unset", layer: L, path: ["a", "b", "c"] },
    );
    expect(result).toEqual({ a: { b: { d: 2 } } });
  });

  it("removes an array index", () => {
    const result = applyOp(
      [10, 20, 30],
      { op: "unset", layer: L, path: [1] },
    );
    expect(result).toEqual([10, 30]);
  });

  it("unset at root returns undefined", () => {
    expect(
      applyOp({ a: 1 }, { op: "unset", layer: L, path: [] }),
    ).toBeUndefined();
  });

  it("unset of a non-existent path is a no-op (returns input)", () => {
    const input = { a: 1, b: 2 };
    const result = applyOp(input, { op: "unset", layer: L, path: ["c"] });
    expect(result).toEqual({ a: 1, b: 2 });
  });

  it("unset of a non-existent deep path is a no-op", () => {
    const input = { a: { b: 1 } };
    const result = applyOp(input, {
      op: "unset",
      layer: L,
      path: ["a", "missing", "x"],
    });
    expect(result).toEqual({ a: { b: 1 } });
  });

  it("does not mutate the input", () => {
    const input = { a: 1, b: 2 };
    applyOp(input, { op: "unset", layer: L, path: ["a"] });
    expect(input).toEqual({ a: 1, b: 2 });
  });
});

describe("applyOp — list.* (Phase 2.6 stubs)", () => {
  it("list.add throws OpError noting Phase 2.6 implementation", () => {
    const op: Op = {
      op: "list.add",
      layer: L,
      path: ["items"],
      item: { id: "x" },
    };
    expect(() => applyOp([], op)).toThrow(/not yet implemented/);
    expect(() => applyOp([], op)).toThrow(OpError);
  });

  it("list.update / list.remove / list.reorder also throw the Phase 2.6 stub", () => {
    expect(() =>
      applyOp([], {
        op: "list.update",
        layer: L,
        path: ["items"],
        identity: "x",
        patch: {},
      }),
    ).toThrow(/not yet implemented/);
    expect(() =>
      applyOp([], {
        op: "list.remove",
        layer: L,
        path: ["items"],
        identity: "x",
      }),
    ).toThrow(/not yet implemented/);
    expect(() =>
      applyOp([], {
        op: "list.reorder",
        layer: L,
        path: ["items"],
        identities: ["a", "b"],
      }),
    ).toThrow(/not yet implemented/);
  });
});

describe("OpError", () => {
  it("carries the offending op for diagnostics", () => {
    const op: Op = {
      op: "list.add",
      layer: L,
      path: ["items"],
      item: { id: "x" },
    };
    try {
      applyOp([], op);
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(OpError);
      expect((e as OpError).op).toEqual(op);
    }
  });
});

describe("Op type-level union (compile-time check)", () => {
  it("every variant carries the layer field", () => {
    const ops: Op[] = [
      { op: "set", layer: L, path: ["a"], value: 1 },
      { op: "unset", layer: L, path: ["a"] },
      { op: "list.add", layer: L, path: ["items"], item: { id: "x" } },
      {
        op: "list.update",
        layer: L,
        path: ["items"],
        identity: "x",
        patch: { foo: "bar" },
      },
      { op: "list.remove", layer: L, path: ["items"], identity: "x" },
      {
        op: "list.reorder",
        layer: L,
        path: ["items"],
        identities: ["a", "b", "c"],
      },
    ];
    expect(ops).toHaveLength(6);
    for (const op of ops) {
      expect(op.layer).toBe(L);
    }
  });
});
