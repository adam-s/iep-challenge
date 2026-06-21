import { describe, expect, it } from "vitest";
import { stripEmptyOptionals } from "./differentiation-agent";

describe("stripEmptyOptionals", () => {
  it("drops empty-string fields the model emits for missing values", () => {
    const input = {
      id: "c1",
      url: "",
      snippet: "",
      title: "Real",
    };
    const out = stripEmptyOptionals(input) as Record<string, unknown>;
    expect(out).toEqual({ id: "c1", title: "Real" });
  });

  it("keeps null fields (e.g. pageNumber: null is a valid signal)", () => {
    const input = { pageNumber: null, label: "P" };
    const out = stripEmptyOptionals(input) as Record<string, unknown>;
    expect(out).toEqual({ pageNumber: null, label: "P" });
  });

  it("walks nested objects and arrays", () => {
    const input = {
      citations: [
        { id: "a", url: "" },
        { id: "b", url: "https://x" },
      ],
      meta: { snippet: "", note: "kept" },
    };
    expect(stripEmptyOptionals(input)).toEqual({
      citations: [{ id: "a" }, { id: "b", url: "https://x" }],
      meta: { note: "kept" },
    });
  });

  it("does not strip whitespace-only or zero-value fields (only literal empty strings)", () => {
    const input = { a: " ", b: 0, c: false, d: "" };
    const out = stripEmptyOptionals(input) as Record<string, unknown>;
    expect(out).toEqual({ a: " ", b: 0, c: false });
  });

  it("preserves primitives", () => {
    expect(stripEmptyOptionals("hello")).toBe("hello");
    expect(stripEmptyOptionals(42)).toBe(42);
    expect(stripEmptyOptionals(null)).toBe(null);
    expect(stripEmptyOptionals(undefined)).toBe(undefined);
  });
});
