import { describe, expect, it } from "vitest";
import { formDataToObject } from "./forms";

// Regression tests for the CLAUDE.md pattern: "HTML form posts empty
// optional fields as ``, not undefined." The helper must drop empty
// string entries before they reach Zod's optional() — otherwise
// `.regex().optional()` on a blank date input fails before the
// optional semantics apply.

describe("formDataToObject", () => {
  it("drops empty-string entries", () => {
    const fd = new FormData();
    fd.set("a", "value");
    fd.set("b", "");
    fd.set("c", "another");
    expect(formDataToObject(fd)).toEqual({ a: "value", c: "another" });
  });

  it("keeps whitespace-only entries (only literal empty strings drop)", () => {
    const fd = new FormData();
    fd.set("space", " ");
    fd.set("empty", "");
    expect(formDataToObject(fd)).toEqual({ space: " " });
  });

  it("returns empty object for fully-empty FormData", () => {
    expect(formDataToObject(new FormData())).toEqual({});
  });

  it("preserves File values", () => {
    const fd = new FormData();
    const file = new File(["x"], "x.txt", { type: "text/plain" });
    fd.set("upload", file);
    const out = formDataToObject(fd);
    expect(out.upload).toBe(file);
  });
});
