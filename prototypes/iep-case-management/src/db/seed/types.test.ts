import { describe, expect, it } from "vitest";
import { stableId } from "./types";

describe("stableId", () => {
  it("returns the same UUID for the same namespace + key", () => {
    expect(stableId("students", "Maya Hernández")).toBe(
      stableId("students", "Maya Hernández"),
    );
  });

  it("returns different UUIDs for different keys", () => {
    expect(stableId("students", "Maya Hernández")).not.toBe(
      stableId("students", "Aiden Trần"),
    );
  });

  it("returns different UUIDs across namespaces with the same key", () => {
    expect(stableId("students", "Maya")).not.toBe(stableId("staff", "Maya"));
  });

  it("formats as a valid v5 UUID", () => {
    const uuid = stableId("students", "Maya Hernández");
    // 8-4-4-4-12 hex chars, version 5 in position 14, variant 8|9|a|b in position 19.
    expect(uuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("survives unicode and special characters in the key", () => {
    const u1 = stableId("students", "Sofía Reyes Hernández");
    const u2 = stableId("students", "Sofía Reyes Hernández");
    expect(u1).toBe(u2);
    expect(u1).toMatch(/^[0-9a-f-]{36}$/);
  });
});
