import { describe, it, expect, vi } from "vitest";
import { createRealtimeBus } from "./realtimeBus.js";

describe("createRealtimeBus", () => {
  it("fans out a publish to every subscriber of the topic, with the payload", () => {
    const bus = createRealtimeBus();
    const a = vi.fn();
    const b = vi.fn();
    const other = vi.fn();
    bus.subscribe("hello/notices", a);
    bus.subscribe("hello/notices", b);
    bus.subscribe("other", other);
    bus.publish("hello/notices", { n: 1 });
    expect(a).toHaveBeenCalledWith({ n: 1 });
    expect(b).toHaveBeenCalledWith({ n: 1 });
    expect(other).not.toHaveBeenCalled(); // only the matching topic fires
  });

  it("stops delivering after unsubscribe", () => {
    const bus = createRealtimeBus();
    const a = vi.fn();
    const off = bus.subscribe("t", a);
    off();
    bus.publish("t", {});
    expect(a).not.toHaveBeenCalled();
  });

  it("isolates a throwing listener — others still get the event and publish never throws", () => {
    const bus = createRealtimeBus();
    const good = vi.fn();
    bus.subscribe("t", () => {
      throw new Error("bad subscriber");
    });
    bus.subscribe("t", good);
    expect(() => bus.publish("t", { n: 1 })).not.toThrow(); // doesn't fail the (committed) publisher
    expect(good).toHaveBeenCalledWith({ n: 1 }); // the later subscriber still got it
  });

  it("a subscriber unsubscribing mid-dispatch doesn't break the fan-out", () => {
    const bus = createRealtimeBus();
    const calls: string[] = [];
    let offB = () => {};
    bus.subscribe("t", () => {
      calls.push("a");
      offB(); // remove b while dispatching
    });
    offB = bus.subscribe("t", () => calls.push("b"));
    bus.publish("t", {}); // copy-before-dispatch → both still fire this round
    expect(calls).toEqual(["a", "b"]);
    calls.length = 0;
    bus.publish("t", {}); // b is gone now
    expect(calls).toEqual(["a"]);
  });
});
