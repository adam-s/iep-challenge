import { describe, it, expect } from "vitest";
import { staticSource, stableHash } from "./source.js";

describe("staticSource + stableHash", () => {
  it("fingerprint is stable for identical data and differs when layer data changes", async () => {
    const a1 = await staticSource([{ id: "base", value: { x: 1 } }]).fingerprint();
    const a2 = await staticSource([{ id: "base", value: { x: 1 } }]).fingerprint();
    const b = await staticSource([{ id: "base", value: { x: 2 } }]).fingerprint();
    expect(a1).toBe(a2);
    expect(a1).not.toBe(b); // an over-caching bug (fingerprint ignoring data) would fail here
  });

  it("lists layers in order and reads by id (missing id → undefined)", async () => {
    const src = staticSource([
      { id: "federal", value: { a: 1 } },
      { id: "district", value: { a: 2 } },
    ]);
    expect((await src.list()).map((r) => r.id)).toEqual(["federal", "district"]);
    expect(await src.read({ id: "district" })).toEqual({ a: 2 });
    expect(await src.read({ id: "missing" })).toBeUndefined();
  });

  it("stableHash is deterministic and distinguishes different strings", () => {
    expect(stableHash("hello")).toBe(stableHash("hello"));
    expect(stableHash("hello")).not.toBe(stableHash("world"));
  });
});
