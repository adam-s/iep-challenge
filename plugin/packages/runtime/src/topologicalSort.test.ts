import { describe, expect, it } from "vitest";
import { CycleError, topologicalSort } from "./topologicalSort.js";

describe("topologicalSort", () => {
  it("returns nodes in dependency order (deterministic for parallel branches)", () => {
    const { order } = topologicalSort(
      ["a", "b", "c"],
      new Map([
        ["a", ["b"]],
        ["b", ["c"]],
      ]),
    );
    expect(order).toEqual(["a", "b", "c"]);
  });

  it("handles a node with no edges", () => {
    const { order } = topologicalSort(["a"], new Map());
    expect(order).toEqual(["a"]);
  });

  it("handles disconnected components — alphabetical for determinism", () => {
    const { order } = topologicalSort(["c", "a", "b"], new Map());
    expect(order).toEqual(["a", "b", "c"]);
  });

  it("handles a diamond dependency", () => {
    //   a → b → d
    //    ↘ c ↗
    const { order } = topologicalSort(
      ["a", "b", "c", "d"],
      new Map([
        ["a", ["b", "c"]],
        ["b", ["d"]],
        ["c", ["d"]],
      ]),
    );
    expect(order[0]).toBe("a");
    expect(order[order.length - 1]).toBe("d");
    // b and c can be in either order, but both before d.
    const idx = (id: string) => order.indexOf(id);
    expect(idx("a")).toBeLessThan(idx("b"));
    expect(idx("a")).toBeLessThan(idx("c"));
    expect(idx("b")).toBeLessThan(idx("d"));
    expect(idx("c")).toBeLessThan(idx("d"));
  });

  it("throws CycleError on a 2-node cycle", () => {
    expect(() =>
      topologicalSort(
        ["a", "b"],
        new Map([
          ["a", ["b"]],
          ["b", ["a"]],
        ]),
      ),
    ).toThrow(CycleError);
  });

  it("throws CycleError on a longer cycle, identifying members", () => {
    try {
      topologicalSort(
        ["a", "b", "c"],
        new Map([
          ["a", ["b"]],
          ["b", ["c"]],
          ["c", ["a"]],
        ]),
      );
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(CycleError);
      const cycle = (e as CycleError).cycle;
      expect(cycle.length).toBe(3);
      // Should contain all three nodes (order can rotate).
      expect([...cycle].sort()).toEqual(["a", "b", "c"]);
    }
  });

  it("a node depending on its own predecessor (chain) sorts cleanly", () => {
    const { order } = topologicalSort(
      ["x", "y", "z"],
      new Map([
        ["x", ["y"]],
        ["y", ["z"]],
      ]),
    );
    expect(order).toEqual(["x", "y", "z"]);
  });

  it("empty input returns empty order", () => {
    expect(topologicalSort([], new Map()).order).toEqual([]);
  });
});
