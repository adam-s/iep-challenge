import { describe, it, expect, vi } from "vitest";
import { c } from "./schema.js";
import { Resolver, composeSchema } from "./resolver.js";
import { staticSource, type Source } from "./source.js";

describe("composeSchema — one section per plugin, keyed by pluginId", () => {
  it("keys sections by pluginId and applies each section's nested defaults", async () => {
    const schema = composeSchema([
      { pluginId: "hello", schema: c.object({ greeting: c.string().default("Hi") }) },
      { pluginId: "iep", schema: c.object({ days: c.number().default(30) }) },
    ]);
    const r = await new Resolver(staticSource([{ id: "base", value: { hello: { greeting: "Yo" } } }]), schema).get();
    expect(r).toEqual({ hello: { greeting: "Yo" }, iep: { days: 30 } });
  });

  it("rejects a duplicate pluginId section", () => {
    expect(() =>
      composeSchema([
        { pluginId: "dup", schema: c.object({ a: c.string() }) },
        { pluginId: "dup", schema: c.object({ b: c.string() }) },
      ]),
    ).toThrow(/more than once/);
  });

  it("rejects a non-SchemaNode contribution", () => {
    expect(() => composeSchema([{ pluginId: "x", schema: { kind: "nope" } as never }])).toThrow(
      /not a SchemaNode/,
    );
  });

  it("F3: a section's list default survives layering through the real resolver path", async () => {
    const schema = composeSchema([
      { pluginId: "hello", schema: c.object({ greetings: c.list(c.string()).default(["Hello from the foundation"]) }) },
    ]);
    const r = await new Resolver(staticSource([{ id: "base", value: {} }]), schema).get();
    expect(r).toEqual({ hello: { greetings: ["Hello from the foundation"] } });
  });

  it("composeSchema([]) resolves to {} (a backend with no config-contributing plugins)", async () => {
    const r = await new Resolver(staticSource([{ id: "base", value: {} }]), composeSchema([])).get();
    expect(r).toEqual({});
  });
});

describe("Resolver — layered resolution + fingerprint cache", () => {
  const schema = composeSchema([{ pluginId: "iep", schema: c.object({ days: c.number().floor() }) }]);

  it("merges layers through the section schema (floor honored across layers)", async () => {
    const src = staticSource([
      { id: "federal", value: { iep: { days: 30 } } },
      { id: "district", value: { iep: { days: 45 } } }, // loosen → rejected
    ]);
    const { value, provenance } = await new Resolver(src, schema).layers();
    expect(value).toEqual({ iep: { days: 30 } });
    expect(provenance.get(".iep.days")).toBe("federal");
  });

  it("re-reads only when the fingerprint changes (caches by fingerprint)", async () => {
    const list = vi.fn(() => Promise.resolve([{ id: "base" }]));
    const read = vi.fn(() => Promise.resolve({ iep: { days: 10 } }));
    let fp = "v1";
    const src: Source = { list, read, fingerprint: () => Promise.resolve(fp) };
    const resolver = new Resolver(src, schema);
    await resolver.get();
    await resolver.get(); // same fingerprint → cached, no second read
    expect(read).toHaveBeenCalledTimes(1);
    fp = "v2";
    await resolver.get(); // fingerprint changed → re-read
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("uses an injected ResolverCache (stores by fingerprint, short-circuits the read); reload() re-merges", async () => {
    const store = new Map<string, unknown>();
    const cache = {
      get: <T>(k: string) => Promise.resolve(store.get(k) as T | undefined),
      set: <T>(k: string, v: T) => {
        store.set(k, v);
        return Promise.resolve();
      },
    };
    const read = vi.fn(() => Promise.resolve({ iep: { days: 10 } }));
    const src: Source = {
      list: () => Promise.resolve([{ id: "base" }]),
      read,
      fingerprint: () => Promise.resolve("v1"),
    };
    const resolver = new Resolver(src, schema, { cache });
    await resolver.get();
    await resolver.get(); // matching fingerprint → served from the injected cache, no second read
    expect(read).toHaveBeenCalledTimes(1);
    expect(store.size).toBe(1);
    await resolver.reload(); // clears the cache → re-merges
    expect(read).toHaveBeenCalledTimes(2);
  });
});
