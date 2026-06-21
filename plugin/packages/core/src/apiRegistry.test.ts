import { describe, expect, it } from "vitest";
import { createApiRef } from "./apiRef.js";
import { ApiRegistry, TEST_API_OVERRIDE_TOKEN } from "./apiRegistry.js";
import type { ApiRef } from "./types.js";

interface GreeterApi {
  greet(name: string): string;
}

interface CounterApi {
  next(): number;
}

describe("createApiRef", () => {
  it("returns a frozen reference with the given id", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.greeter" });
    expect(ref.id).toBe("test.greeter");
    expect(Object.isFrozen(ref)).toBe(true);
  });

  it("rejects missing or empty id", () => {
    expect(() => createApiRef({ id: "" })).toThrow(/id/);
    expect(() =>
      createApiRef({ id: undefined as unknown as string }),
    ).toThrow(/id/);
  });

  it("two refs with the same id are NOT structurally equal references", () => {
    // The id is the lookup key; ref identity itself doesn't matter for
    // registry lookup. This test documents that callers should hold a
    // single ref value and import it, not re-create per call.
    const a = createApiRef<GreeterApi>({ id: "test.greeter" });
    const b = createApiRef<GreeterApi>({ id: "test.greeter" });
    expect(a).not.toBe(b);
    expect(a.id).toBe(b.id);
  });
});

describe("ApiRegistry", () => {
  it("registers and gets an implementation", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.greeter" });
    const reg = new ApiRegistry();
    reg.register(ref, { greet: (name) => `hi ${name}` });
    expect(reg.get(ref).greet("world")).toBe("hi world");
  });

  it("throws on get for an unregistered ref", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.missing" });
    const reg = new ApiRegistry();
    expect(() => reg.get(ref)).toThrow(/no implementation/);
    expect(() => reg.get(ref)).toThrow(/test.missing/);
  });

  it("getOptional returns undefined for an unregistered ref", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.missing" });
    const reg = new ApiRegistry();
    expect(reg.getOptional(ref)).toBeUndefined();
  });

  it("getOptional returns the impl when registered", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.greeter" });
    const reg = new ApiRegistry();
    reg.register(ref, { greet: () => "x" });
    expect(reg.getOptional(ref)?.greet("y")).toBe("x");
  });

  it("throws on duplicate registration", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.greeter" });
    const reg = new ApiRegistry();
    reg.register(ref, { greet: () => "first" });
    expect(() => reg.register(ref, { greet: () => "second" })).toThrow(
      /duplicate/,
    );
  });

  it("two refs with the same id collide on registration (consistent with id-based lookup)", () => {
    const a = createApiRef<GreeterApi>({ id: "test.greeter" });
    const b = createApiRef<GreeterApi>({ id: "test.greeter" });
    const reg = new ApiRegistry();
    reg.register(a, { greet: () => "" });
    // b has the same id; this would collide, proving registration is
    // id-based not reference-identity-based.
    expect(() => reg.register(b, { greet: () => "" })).toThrow(/duplicate/);
  });

  it("has() reports registration state", () => {
    const ref = createApiRef<GreeterApi>({ id: "test.greeter" });
    const reg = new ApiRegistry();
    expect(reg.has(ref)).toBe(false);
    reg.register(ref, { greet: () => "x" });
    expect(reg.has(ref)).toBe(true);
  });

  it("ids() lists registered ids (sorted in the test for determinism)", () => {
    const reg = new ApiRegistry();
    reg.register(createApiRef<GreeterApi>({ id: "alpha" }), {
      greet: () => "",
    });
    reg.register(createApiRef<CounterApi>({ id: "beta" }), {
      next: () => 0,
    });
    expect([...reg.ids()].sort()).toEqual(["alpha", "beta"]);
  });

  it("preserves typed inference at the call site (compile-time check)", () => {
    const greeterRef = createApiRef<GreeterApi>({ id: "g" });
    const counterRef = createApiRef<CounterApi>({ id: "c" });
    const reg = new ApiRegistry();
    reg.register(greeterRef, { greet: (n) => `hi ${n}` });
    reg.register(counterRef, { next: () => 7 });

    // The compiler must infer the correct method per ref:
    const greet: string = reg.get(greeterRef).greet("you");
    const next: number = reg.get(counterRef).next();

    expect(greet).toBe("hi you");
    expect(next).toBe(7);
  });

  it("override() is gated by TEST_API_OVERRIDE_TOKEN — calls without the token throw (Backstage-style isolation)", () => {
    // The external review flagged ApiRegistry.override() as
    // production-reachable despite the test-only comment.
    // Now: token-guarded. A caller without the token throws.
    const reg = new ApiRegistry();
    const ref = createApiRef<GreeterApi>({ id: "guard.greeter" });
    reg.register(ref, { greet: () => "original" });

    // Wrong token (a different symbol).
    const wrongToken = Symbol("not-the-token");
    expect(() => {
      (reg as unknown as {
        override: (t: symbol, r: ApiRef<GreeterApi>, i: GreeterApi) => void;
      }).override(wrongToken, ref, { greet: () => "spoofed" });
    }).toThrow(/test-only/);

    // No token at all.
    expect(() => {
      (reg as unknown as {
        override: (...args: unknown[]) => void;
      }).override(ref, { greet: () => "spoofed" });
    }).toThrow(/test-only/);

    // Production-shaped impl is untouched.
    expect(reg.get(ref).greet("x")).toBe("original");
  });

  it("override() with the correct token replaces the impl (test harness path)", () => {
    const reg = new ApiRegistry();
    const ref = createApiRef<GreeterApi>({ id: "guard.greeter-ok" });
    reg.register(ref, { greet: () => "original" });
    reg.override(TEST_API_OVERRIDE_TOKEN, ref, {
      greet: (name) => `replaced-${name}`,
    });
    expect(reg.get(ref).greet("x")).toBe("replaced-x");
  });
});
