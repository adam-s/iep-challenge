import { describe, expect, it } from "vitest";
import { c, definePlugin } from "@plugin/core";
import { Resolver, composeSchema, createResolver } from "./resolver.js";
import { createHost } from "./createHost.js";
import { InMemorySource } from "./inMemorySource.js";

describe("composeSchema", () => {
  it("merges sections from all plugins into a single object schema", () => {
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {
        sections: { alpha: c.object({ name: c.string() }) },
      },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {
        sections: { beta: c.object({ count: c.number() }) },
      },
    });
    const host = createHost({
      plugins: [a, b],
      source: new InMemorySource(),
    });
    const schema = composeSchema(host);
    const desc = schema.describe();
    expect(Object.keys(desc.fields ?? {}).sort()).toEqual(["alpha", "beta"]);
  });

  it("throws on duplicate section name across plugins", () => {
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { sections: { shared: c.object({ x: c.string() }) } },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { sections: { shared: c.object({ y: c.string() }) } },
    });
    const host = createHost({
      plugins: [a, b],
      source: new InMemorySource(),
    });
    expect(() => composeSchema(host)).toThrow(/contributed by both/);
  });

  it("throws when sections contains a non-SchemaNode value", () => {
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { sections: { bad: { not: "a schema node" } } },
    });
    const host = createHost({ plugins: [a], source: new InMemorySource() });
    expect(() => composeSchema(host)).toThrow(/not a SchemaNode/);
  });

  it("plugin with no sections is fine", () => {
    const a = definePlugin({ id: "a", version: "1", contributes: {} });
    const host = createHost({ plugins: [a], source: new InMemorySource() });
    const schema = composeSchema(host);
    expect(Object.keys(schema.describe().fields ?? {})).toEqual([]);
  });
});

describe("Resolver — get / layers / reload", () => {
  it("composes and merges across layers", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: {
          gates: c.object({
            severity: c.enum(["block", "warn", "off"]).floor(),
          }),
        },
      },
    });
    const source = new InMemorySource([
      ["federal", { gates: { severity: "block" } }],
      ["district", { gates: { severity: "off" } }],
    ]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);
    const result = await resolver.layers();

    // Floor enforcement keeps "block" (federal's strictness wins over
    // district's loosening attempt).
    expect(result.value).toEqual({ gates: { severity: "block" } });
    expect(result.provenance.get(".gates.severity")).toBe("federal");
  });

  it("caches by source fingerprint — same fingerprint, no re-merge", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ a: c.string() }) } },
    });
    const source = new InMemorySource([["L", { x: { a: "first" } }]]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const first = await resolver.layers();
    const second = await resolver.layers();
    // Same reference returned (cached).
    expect(second).toBe(first);
  });

  it("invalidates cache when fingerprint changes (after write)", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ a: c.string() }) } },
    });
    const source = new InMemorySource([["L", { x: { a: "first" } }]]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const first = await resolver.layers();
    expect((first.value as { x: { a: string } }).x.a).toBe("first");

    await source.write({ id: "L" }, { x: { a: "second" } });

    const second = await resolver.layers();
    expect(second).not.toBe(first);
    expect((second.value as { x: { a: string } }).x.a).toBe("second");
  });

  it("reload() forces a fresh read regardless of fingerprint", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ a: c.string() }) } },
    });
    const source = new InMemorySource([["L", { x: { a: "first" } }]]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const first = await resolver.layers();
    const reloaded = await resolver.reload();
    expect(reloaded).not.toBe(first); // new reference because cache was cleared
    expect(reloaded.value).toEqual(first.value); // but the value is the same
  });

  it("section() returns a specific plugin's section value", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: {
          alpha: c.object({ value: c.string() }),
          beta: c.object({ count: c.number() }),
        },
      },
    });
    const source = new InMemorySource([
      ["L", { alpha: { value: "hi" }, beta: { count: 7 } }],
    ]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    expect(await resolver.section("alpha")).toEqual({ value: "hi" });
    expect(await resolver.section("beta")).toEqual({ count: 7 });
    expect(await resolver.section("nonexistent")).toBeUndefined();
  });

  it("get() returns the merged value (no provenance)", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ a: c.string() }) } },
    });
    const source = new InMemorySource([["L", { x: { a: "v" } }]]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const value = await resolver.get();
    expect(value).toEqual({ x: { a: "v" } });
  });

  it("works with zero layers (empty config; defaults from schema)", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ name: c.string().optional() }) } },
    });
    const source = new InMemorySource(); // no layers
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const result = await resolver.layers();
    expect(result.value).toEqual({ x: {} });
    expect(result.provenance.size).toBe(0);
  });

  it("merges across 3 layers with provenance per leaf", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: {
          identity: c.object({
            name: c.string(),
            short_code: c.string(),
            locale: c.string(),
          }),
        },
      },
    });
    const source = new InMemorySource([
      ["federal", { identity: { name: "Sample", short_code: "smp", locale: "en-US" } }],
      ["state", { identity: { name: "TX-Sample" } }],
      ["district", { identity: { locale: "en-US" } }],
    ]);
    const host = createHost({ plugins: [plugin], source });
    const resolver = createResolver(host);

    const result = await resolver.layers();
    expect(result.value).toEqual({
      identity: { name: "TX-Sample", short_code: "smp", locale: "en-US" },
    });
    expect(result.provenance.get(".identity.name")).toBe("state");
    expect(result.provenance.get(".identity.short_code")).toBe("federal");
    expect(result.provenance.get(".identity.locale")).toBe("district");
  });

  it("uses an injected CacheService (fingerprint cache) instead of the local Map", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: { sections: { x: c.object({ a: c.string() }) } },
    });
    const source = new InMemorySource([["L", { x: { a: "v" } }]]);
    const host = createHost({ plugins: [plugin], source });

    const stored = new Map<string, unknown>();
    const cache = {
      get: async <T>(key: string) => stored.get(key) as T | undefined,
      set: async (key: string, value: unknown) => {
        stored.set(key, value);
      },
    };

    const resolver = new Resolver(host.source, composeSchema(host), {
      cache,
      cacheKey: "test:merged",
    });
    const first = await resolver.layers();
    // After one call the cache key exists with the result envelope.
    const stashed = stored.get("test:merged") as {
      fingerprint: string;
      result: { value: unknown };
    } | undefined;
    expect(stashed?.fingerprint).toBeDefined();
    expect((stashed?.result.value as Record<string, unknown>)?.x).toEqual({
      a: "v",
    });
    // A second call serves from the cache (fingerprint matches).
    const second = await resolver.layers();
    expect(second).toBe(first);
  });
});
