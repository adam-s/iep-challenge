import { describe, it, expect } from "vitest";
import { pathKey, parsePathKey } from "./pathUtils.js";

describe("pathKey", () => {
  it("encodes the empty path as the root sentinel", () => {
    expect(pathKey([])).toBe("(root)");
  });

  it("prefixes string segments with `.`", () => {
    expect(pathKey(["a", "b"])).toBe(".a.b");
  });

  it("wraps number segments in `[]`", () => {
    expect(pathKey(["gates", 0, "severity"])).toBe(".gates[0].severity");
  });

  it("handles a leading numeric segment", () => {
    expect(pathKey([0, "x"])).toBe("[0].x");
  });
});

describe("parsePathKey", () => {
  it("returns an empty path for the root sentinel", () => {
    expect(parsePathKey("(root)")).toEqual([]);
  });

  it("inverts a mixed path", () => {
    expect(parsePathKey(".gates[0].severity")).toEqual([
      "gates",
      0,
      "severity",
    ]);
  });

  it("inverts a leading-numeric path", () => {
    expect(parsePathKey("[0].x")).toEqual([0, "x"]);
  });

  it("round-trips for representative paths", () => {
    const cases: ReadonlyArray<readonly (string | number)[]> = [
      [],
      ["a"],
      ["a", "b"],
      ["gates", 0],
      ["gates", 0, "severity"],
      [0, "x", 1, "y"],
    ];
    for (const path of cases) {
      expect(parsePathKey(pathKey(path))).toEqual(path);
    }
  });
});
