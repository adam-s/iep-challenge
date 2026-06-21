/**
 * createBrowserEventsApi — the production browser SSE client (the inert test stub
 * doesn't exercise it). Covers the load-bearing invariant: ALL topics ride ONE
 * multiplexed EventSource (never one-per-topic — that would exhaust the browser's
 * ~6-per-host connection pool on a topic-heavy page and hang other requests),
 * rebuilt when the topic set changes, closed on the last unsubscribe; plus topic
 * routing, non-JSON tolerance (`undefined`, no throw), and a registered error listener.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createBrowserEventsApi } from "./hooks.js";

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readonly url: string;
  readonly listeners = new Map<string, Set<(e: { data: string }) => void>>();
  closed = false;
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  addEventListener(type: string, listener: (e: { data: string }) => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  emit(type: string, data: string): void {
    this.listeners.get(type)?.forEach((l) => l({ data }));
  }
  close(): void {
    this.closed = true;
  }
}

beforeEach(() => {
  FakeEventSource.instances = [];
  vi.stubGlobal("EventSource", FakeEventSource);
});
afterEach(() => vi.unstubAllGlobals());

/** The connection is (re)built on a microtask to coalesce a render's subscribe burst. */
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const live = (): FakeEventSource[] => FakeEventSource.instances.filter((e) => !e.closed);

describe("createBrowserEventsApi", () => {
  it("multiplexes ALL topics onto ONE EventSource (never one connection per topic)", async () => {
    const api = createBrowserEventsApi();
    api.subscribe("a", () => {});
    api.subscribe("b", () => {});
    api.subscribe("c", () => {});
    await flush();
    // THE invariant: a topic-heavy page (the Change tab) holds ONE connection, so it
    // can't exhaust the ~6-per-host pool and starve a POST (the consent-send hang).
    expect(live()).toHaveLength(1);
    expect(live()[0]?.url).toContain("topics=a%2Cb%2Cc"); // a,b,c — url-encoded comma
  });

  it("rebuilds the single connection when the topic set changes; last unsubscribe closes it", async () => {
    const api = createBrowserEventsApi();
    const offA = api.subscribe("a", () => {});
    await flush();
    expect(live()).toHaveLength(1);
    const offB = api.subscribe("b", () => {});
    await flush();
    expect(live()).toHaveLength(1); // still ONE, now covering both topics
    expect(live()[0]?.url).toContain("topics=a%2Cb");
    offA();
    offB();
    await flush();
    expect(live()).toHaveLength(0); // no topics left → connection closed
  });

  it("routes parsed events to the right topic's listeners; tolerates non-JSON (no throw)", async () => {
    const api = createBrowserEventsApi();
    const a: unknown[] = [];
    const b: unknown[] = [];
    api.subscribe("a", (d) => a.push(d));
    api.subscribe("b", (d) => b.push(d));
    await flush();
    const es = live()[0];
    if (es === undefined) throw new Error("no EventSource");
    es.emit("a", JSON.stringify({ n: 1 }));
    es.emit("a", "not json"); // must not throw
    es.emit("b", JSON.stringify({ n: 2 }));
    expect(a).toEqual([{ n: 1 }, undefined]);
    expect(b).toEqual([{ n: 2 }]); // routing — b didn't receive a's frames
  });

  it("registers an error listener (failures are not silent)", async () => {
    const api = createBrowserEventsApi();
    api.subscribe("t", () => {});
    await flush();
    expect(live()[0]?.listeners.has("error")).toBe(true);
  });
});
