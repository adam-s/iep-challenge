import { afterEach, describe, expect, it } from "vitest";
import { hmrSingleton } from "./hmrSingleton.js";

afterEach(() => {
  // Drop every test's slot so cases don't leak into each other via
  // the actual globalThis namespace the helper uses.
  const g = globalThis as {
    __plugin_hmr_singletons__?: Record<string, unknown>;
  };
  g.__plugin_hmr_singletons__ = {};
});

describe("hmrSingleton", () => {
  it("invokes factory once per key", () => {
    let factoryCalls = 0;
    const ref = hmrSingleton("test.calls", () => {
      factoryCalls += 1;
      return { n: 0 };
    });
    ref.read();
    ref.read();
    ref.read();
    expect(factoryCalls).toBe(1);
  });

  it("two refs with the same key share the underlying slot", () => {
    const a = hmrSingleton("test.shared", () => ({ value: "a" }));
    const b = hmrSingleton<{ value: string }>("test.shared", () => ({
      value: "b-factory",
    }));
    expect(a.read()).toBe(b.read());
    // b's factory never ran because a populated the slot first.
    expect(a.read().value).toBe("a");
  });

  it("mutations through one read() are visible through subsequent reads", () => {
    const ref = hmrSingleton<{ count: number }>("test.mutation", () => ({
      count: 0,
    }));
    ref.read().count += 1;
    ref.read().count += 1;
    expect(ref.read().count).toBe(2);
  });

  it("reset() drops the slot so the next read re-invokes the factory", () => {
    let factoryCalls = 0;
    const ref = hmrSingleton("test.reset", () => {
      factoryCalls += 1;
      return { id: factoryCalls };
    });
    expect(ref.read().id).toBe(1);
    ref.reset();
    expect(ref.read().id).toBe(2);
    expect(factoryCalls).toBe(2);
  });

  it("different keys hold independent slots", () => {
    const a = hmrSingleton("test.keyA", () => ({ which: "a" }));
    const b = hmrSingleton("test.keyB", () => ({ which: "b" }));
    expect(a.read().which).toBe("a");
    expect(b.read().which).toBe("b");
    a.reset();
    // b is untouched.
    expect(b.read().which).toBe("b");
  });

  it("supports holding arbitrary value types (Map, array)", () => {
    const mapRef = hmrSingleton("test.map", () => new Map<string, number>());
    mapRef.read().set("alpha", 1);
    expect(mapRef.read().get("alpha")).toBe(1);

    const arrRef = hmrSingleton<string[]>("test.arr", () => []);
    arrRef.read().push("x", "y");
    expect(arrRef.read()).toEqual(["x", "y"]);
  });
});
