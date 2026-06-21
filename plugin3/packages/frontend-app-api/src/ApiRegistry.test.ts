import { describe, it, expect } from "vitest";
import { createApiRef, createApiFactory } from "@keystone/frontend-plugin-api";
import { ApiRegistry } from "./ApiRegistry.js";

const aRef = createApiRef<{ a(): string }>().with({ id: "test.a" });
const bRef = createApiRef<{ b(): string }>().with({ id: "test.b" });

describe("ApiRegistry", () => {
  it("resolves declared deps lazily and memoizes", () => {
    let aBuilds = 0;
    const reg = new ApiRegistry();
    reg.register(
      createApiFactory({
        api: aRef,
        deps: {},
        factory: () => {
          aBuilds += 1;
          return { a: () => "A" };
        },
      }),
    );
    reg.register(
      createApiFactory({
        api: bRef,
        deps: { a: aRef },
        factory: ({ a }) => ({ b: () => `B+${a.a()}` }),
      }),
    );
    expect(reg.get(bRef)?.b()).toBe("B+A");
    expect(reg.get(bRef)?.b()).toBe("B+A");
    expect(aBuilds).toBe(1);
  });

  it("set() seeds a prebuilt impl and has() reports presence", () => {
    const reg = new ApiRegistry();
    expect(reg.has(aRef)).toBe(false);
    reg.set(aRef, { a: () => "seeded" });
    expect(reg.has(aRef)).toBe(true);
    expect(reg.get(aRef)?.a()).toBe("seeded");
  });

  it("throws on a missing dependency factory", () => {
    const reg = new ApiRegistry();
    reg.register(createApiFactory({ api: bRef, deps: { a: aRef }, factory: () => ({ b: () => "" }) }));
    expect(() => reg.get(bRef)).toThrow(/depends on "test.a"/);
  });

  it("detects a dependency cycle", () => {
    const reg = new ApiRegistry();
    reg.register(createApiFactory({ api: aRef, deps: { b: bRef }, factory: () => ({ a: () => "" }) }));
    reg.register(createApiFactory({ api: bRef, deps: { a: aRef }, factory: () => ({ b: () => "" }) }));
    expect(() => reg.get(aRef)).toThrow(/cycle detected/);
  });

  it("returns undefined for an unregistered ref", () => {
    expect(new ApiRegistry().get(aRef)).toBeUndefined();
  });

  it("memoizes a registered factory that returns undefined (runs once, not per get)", () => {
    let builds = 0;
    const reg = new ApiRegistry();
    reg.register(
      createApiFactory({
        api: aRef,
        deps: {},
        factory: () => {
          builds += 1;
          return undefined as unknown as { a(): string };
        },
      }),
    );
    expect(reg.get(aRef)).toBeUndefined();
    expect(reg.get(aRef)).toBeUndefined();
    expect(builds).toBe(1);
  });
});
