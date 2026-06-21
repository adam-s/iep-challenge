import { describe, expect, it, vi } from "vitest";
import { InMemoryCache, ScopedCache } from "./index.js";

describe("InMemoryCache", () => {
  it("get returns undefined for an unset key", async () => {
    const c = new InMemoryCache();
    expect(await c.get("missing")).toBeUndefined();
  });

  it("set + get round-trips arbitrary values", async () => {
    const c = new InMemoryCache();
    await c.set("k", { a: 1 });
    expect(await c.get("k")).toEqual({ a: 1 });
  });

  it("overwrites a previous value at the same key", async () => {
    const c = new InMemoryCache();
    await c.set("k", "first");
    await c.set("k", "second");
    expect(await c.get("k")).toBe("second");
  });

  it("delete removes a value", async () => {
    const c = new InMemoryCache();
    await c.set("k", 1);
    await c.delete("k");
    expect(await c.get("k")).toBeUndefined();
  });

  it("clear drops every key", async () => {
    const c = new InMemoryCache();
    await c.set("a", 1);
    await c.set("b", 2);
    await c.clear();
    expect(await c.get("a")).toBeUndefined();
    expect(await c.get("b")).toBeUndefined();
  });

  it("respects per-set TTL — value expires", async () => {
    vi.useFakeTimers();
    try {
      const c = new InMemoryCache();
      await c.set("k", "v", { ttlMs: 1000 });
      expect(await c.get("k")).toBe("v");
      vi.advanceTimersByTime(1001);
      expect(await c.get("k")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("respects default TTL when no per-set ttlMs is provided", async () => {
    vi.useFakeTimers();
    try {
      const c = new InMemoryCache({ defaultTtlMs: 500 });
      await c.set("k", 1);
      expect(await c.get("k")).toBe(1);
      vi.advanceTimersByTime(600);
      expect(await c.get("k")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("withTtl returns a cache that applies the TTL by default", async () => {
    vi.useFakeTimers();
    try {
      const c = new InMemoryCache();
      const ttlCache = c.withTtl(2000);
      await ttlCache.set("k", "v");
      vi.advanceTimersByTime(2100);
      expect(await c.get("k")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("set without TTL keeps the value indefinitely", async () => {
    vi.useFakeTimers();
    try {
      const c = new InMemoryCache();
      await c.set("k", "v");
      vi.advanceTimersByTime(60_000_000);
      expect(await c.get("k")).toBe("v");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-setting cancels the old TTL timer", async () => {
    vi.useFakeTimers();
    try {
      const c = new InMemoryCache();
      await c.set("k", "first", { ttlMs: 1000 });
      vi.advanceTimersByTime(500);
      // Re-set without TTL — old timer should be cleared.
      await c.set("k", "second");
      vi.advanceTimersByTime(2000);
      expect(await c.get("k")).toBe("second");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("ScopedCache", () => {
  it("scopes keys by plugin id so two plugins don't collide", async () => {
    const inner = new InMemoryCache();
    const a = new ScopedCache(inner, "plugin-a");
    const b = new ScopedCache(inner, "plugin-b");
    await a.set("greeting", "hi from a");
    await b.set("greeting", "hi from b");
    expect(await a.get("greeting")).toBe("hi from a");
    expect(await b.get("greeting")).toBe("hi from b");
    // Sanity: the inner store actually has two distinct keys.
    expect(await inner.get("plugin-a:greeting")).toBe("hi from a");
    expect(await inner.get("plugin-b:greeting")).toBe("hi from b");
  });

  it("delete only affects this plugin's keyspace", async () => {
    const inner = new InMemoryCache();
    const a = new ScopedCache(inner, "plugin-a");
    const b = new ScopedCache(inner, "plugin-b");
    await a.set("k", "a");
    await b.set("k", "b");
    await a.delete("k");
    expect(await a.get("k")).toBeUndefined();
    expect(await b.get("k")).toBe("b");
  });

  it("clear throws (the surface intentionally fails loud)", async () => {
    const inner = new InMemoryCache();
    const a = new ScopedCache(inner, "p");
    await expect(a.clear()).rejects.toThrowError(/not implemented/);
  });

  it("withTtl applies the TTL within the scope", async () => {
    vi.useFakeTimers();
    try {
      const inner = new InMemoryCache();
      const ttlScope = new ScopedCache(inner, "p").withTtl(500);
      await ttlScope.set("k", "v");
      vi.advanceTimersByTime(600);
      expect(await inner.get("p:k")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
