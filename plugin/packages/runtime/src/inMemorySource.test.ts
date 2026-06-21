import { describe, expect, it } from "vitest";
import { InMemorySource } from "./inMemorySource.js";

describe("InMemorySource", () => {
  it("lists layers in constructor order", async () => {
    const src = new InMemorySource([
      ["federal", { x: 1 }],
      ["state", { x: 2 }],
      ["district", { x: 3 }],
    ]);
    const refs = await src.list();
    expect(refs.map((r) => r.id)).toEqual(["federal", "state", "district"]);
  });

  it("reads a layer value", async () => {
    const src = new InMemorySource([["federal", { foo: "bar" }]]);
    expect(await src.read({ id: "federal" })).toEqual({ foo: "bar" });
  });

  it("read of declared-but-undefined layer returns undefined (not throws)", async () => {
    const src = new InMemorySource([["federal", undefined]]);
    expect(await src.read({ id: "federal" })).toBeUndefined();
  });

  it("read of unknown layer throws (with a useful message)", async () => {
    const src = new InMemorySource([["federal", {}]]);
    await expect(src.read({ id: "missing" })).rejects.toThrow(/unknown layer/);
    await expect(src.read({ id: "missing" })).rejects.toThrow(/missing/);
  });

  it("write updates the layer", async () => {
    const src = new InMemorySource([["federal", { x: 1 }]]);
    await src.write({ id: "federal" }, { x: 2 });
    expect(await src.read({ id: "federal" })).toEqual({ x: 2 });
  });

  it("write of unknown layer throws", async () => {
    const src = new InMemorySource([["federal", {}]]);
    await expect(src.write({ id: "missing" }, {})).rejects.toThrow(
      /unknown layer/,
    );
  });

  it("fingerprint changes on write, stays stable across reads", async () => {
    const src = new InMemorySource([["a", { x: 1 }]]);
    const f1 = await src.fingerprint();
    const f2 = await src.fingerprint();
    expect(f1).toBe(f2); // pure read: same fingerprint

    await src.write({ id: "a" }, { x: 2 });
    const f3 = await src.fingerprint();
    expect(f3).not.toBe(f1);
  });

  it("addLayer appends to the order", async () => {
    const src = new InMemorySource([["a", {}]]);
    src.addLayer("b", {});
    src.addLayer("c", {});
    const refs = await src.list();
    expect(refs.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("addLayer throws on duplicate id", () => {
    const src = new InMemorySource([["a", {}]]);
    expect(() => src.addLayer("a", {})).toThrow(/already exists/);
  });

  it("insertLayer puts the layer at the given index", async () => {
    const src = new InMemorySource([
      ["a", {}],
      ["c", {}],
    ]);
    src.insertLayer(1, "b", {});
    const refs = await src.list();
    expect(refs.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("watch() yields on write", async () => {
    const src = new InMemorySource([["a", {}]]);
    const iter = src.watch()[Symbol.asyncIterator]();

    // Start awaiting next() FIRST — this drives the generator up to the
    // point where it subscribes by pushing onto #watchers. Then trigger
    // the write so the watcher is notified.
    const nextPromise = iter.next();
    // Yield to the microtask queue so the generator can subscribe.
    await new Promise<void>((resolve) => setImmediate(resolve));
    await src.write({ id: "a" }, { v: 1 });
    const result = await nextPromise;
    expect(result.done).toBe(false);
    expect(result.value?.id).toBe("a");
  });

  it("layerCount reflects declared layers", () => {
    const src = new InMemorySource([
      ["a", {}],
      ["b", {}],
    ]);
    expect(src.layerCount()).toBe(2);
    src.addLayer("c", {});
    expect(src.layerCount()).toBe(3);
  });

  it("empty constructor yields zero layers", async () => {
    const src = new InMemorySource();
    expect(await src.list()).toEqual([]);
    expect(src.layerCount()).toBe(0);
  });
});
