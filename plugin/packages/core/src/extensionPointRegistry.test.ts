import { describe, expect, it } from "vitest";
import { createExtensionPoint } from "./extensionPoint.js";
import { ExtensionPointRegistry } from "./extensionPointRegistry.js";

interface Renderer {
  kind: string;
  render(): string;
}

describe("createExtensionPoint", () => {
  it("returns a frozen reference with the given id", () => {
    const point = createExtensionPoint<Renderer>({ id: "meetings.renderer" });
    expect(point.id).toBe("meetings.renderer");
    expect(Object.isFrozen(point)).toBe(true);
  });

  it("rejects missing or empty id", () => {
    expect(() => createExtensionPoint({ id: "" })).toThrow(/id/);
  });
});

describe("ExtensionPointRegistry", () => {
  it("declares a point and consumes it with no contributions (empty)", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);
    expect(reg.consume(point)).toEqual([]);
    expect(reg.size(point)).toBe(0);
    expect(reg.has(point)).toBe(true);
  });

  it("contributes items and consumes them in insertion order", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);
    reg.contribute(point, { kind: "first", render: () => "1" });
    reg.contribute(point, { kind: "second", render: () => "2" });
    reg.contribute(point, { kind: "third", render: () => "3" });
    const items = reg.consume(point);
    expect(items.map((i) => i.kind)).toEqual(["first", "second", "third"]);
    expect(reg.size(point)).toBe(3);
  });

  it("supports multiple contributors to one point", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);

    // simulate two different plugins contributing
    const pluginA = () => reg.contribute(point, { kind: "a", render: () => "A" });
    const pluginB = () => reg.contribute(point, { kind: "b", render: () => "B" });
    pluginA();
    pluginB();

    expect(reg.consume(point).map((i) => i.kind)).toEqual(["a", "b"]);
  });

  it("throws on duplicate declarePoint", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);
    expect(() => reg.declarePoint(point)).toThrow(/already declared/);
  });

  it("throws on contribute to undeclared point", () => {
    const point = createExtensionPoint<Renderer>({ id: "p.missing" });
    const reg = new ExtensionPointRegistry();
    expect(() =>
      reg.contribute(point, { kind: "x", render: () => "x" }),
    ).toThrow(/undeclared/);
    expect(() =>
      reg.contribute(point, { kind: "x", render: () => "x" }),
    ).toThrow(/p\.missing/);
  });

  it("throws on consume from undeclared point", () => {
    const point = createExtensionPoint<Renderer>({ id: "p.missing" });
    const reg = new ExtensionPointRegistry();
    expect(() => reg.consume(point)).toThrow(/undeclared/);
  });

  it("throws on size of undeclared point", () => {
    const point = createExtensionPoint<Renderer>({ id: "p.missing" });
    const reg = new ExtensionPointRegistry();
    expect(() => reg.size(point)).toThrow(/undeclared/);
  });

  it("consume returns a frozen view (caller cannot mutate)", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);
    reg.contribute(point, { kind: "x", render: () => "x" });
    const items = reg.consume(point);
    expect(Object.isFrozen(items)).toBe(true);
    expect(() => {
      (items as unknown as Renderer[]).push({ kind: "rogue", render: () => "" });
    }).toThrow();
  });

  it("consume returns a snapshot (later contributions don't appear)", () => {
    const point = createExtensionPoint<Renderer>({ id: "p" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(point);
    reg.contribute(point, { kind: "first", render: () => "1" });

    const snap1 = reg.consume(point);

    reg.contribute(point, { kind: "second", render: () => "2" });

    expect(snap1.map((i) => i.kind)).toEqual(["first"]);
    expect(reg.consume(point).map((i) => i.kind)).toEqual(["first", "second"]);
  });

  it("preserves typed inference at consume sites (compile-time check)", () => {
    interface Action { name: string; run(): number }
    const actionPoint = createExtensionPoint<Action>({ id: "actions" });
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(actionPoint);
    reg.contribute(actionPoint, { name: "inc", run: () => 1 });
    reg.contribute(actionPoint, { name: "double", run: () => 2 });

    // The compiler must infer `Action` for each item:
    const total: number = reg
      .consume(actionPoint)
      .reduce((acc, a) => acc + a.run(), 0);

    expect(total).toBe(3);
  });

  it("ids() lists declared points", () => {
    const reg = new ExtensionPointRegistry();
    reg.declarePoint(createExtensionPoint<Renderer>({ id: "alpha" }));
    reg.declarePoint(createExtensionPoint<Renderer>({ id: "beta" }));
    expect([...reg.ids()].sort()).toEqual(["alpha", "beta"]);
  });
});
