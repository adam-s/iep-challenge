import { describe, it, expect } from "vitest";
import { createApiRef, createApiFactory, isApiRef } from "./apis.js";

interface Greeter {
  greet(name: string): string;
}
const greeterRef = createApiRef<Greeter>().with({ id: "plugin.test.greeter" });

describe("createApiRef", () => {
  it("brands and carries the id", () => {
    expect(isApiRef(greeterRef)).toBe(true);
    expect(greeterRef.id).toBe("plugin.test.greeter");
  });
  it("rejects empty id", () => {
    expect(() => createApiRef<Greeter>().with({ id: "" })).toThrow(/non-empty/);
  });
});

describe("createApiFactory", () => {
  it("instance overload produces a dependency-free factory", () => {
    const f = createApiFactory(greeterRef, { greet: (n) => `hi ${n}` });
    expect(f.api).toBe(greeterRef);
    expect(f.deps).toEqual({});
    expect(f.factory({}).greet("a")).toBe("hi a");
  });

  it("factory overload threads declared deps", () => {
    const depRef = createApiRef<{ prefix: string }>().with({ id: "plugin.test.prefix" });
    const f = createApiFactory({
      api: greeterRef,
      deps: { p: depRef },
      factory: ({ p }) => ({ greet: (n) => `${p.prefix} ${n}` }),
    });
    const impl = f.factory({ p: { prefix: "yo" } });
    expect(impl.greet("b")).toBe("yo b");
  });
});
