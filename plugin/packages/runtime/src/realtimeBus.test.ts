import { describe, expect, it, vi } from "vitest";
import { createRealtimeTopic } from "@plugin/core";
import { RealtimeBus } from "./realtimeBus.js";

describe("RealtimeBus", () => {
  it("declares topics under qualified names and lists them", () => {
    const b = new RealtimeBus();
    const topic = createRealtimeTopic<{ n: number }>({ name: "ping" });
    b.declareTopic("example", topic);
    expect(b.has("example.ping")).toBe(true);
    expect(b.ids()).toEqual(["example.ping"]);
  });

  it("rejects duplicate qualified-name declarations", () => {
    const b = new RealtimeBus();
    const topic = createRealtimeTopic({ name: "ping" });
    b.declareTopic("plug", topic);
    expect(() => b.declareTopic("plug", topic)).toThrowError(
      /duplicate topic/,
    );
  });

  it("subscribers receive publishes synchronously", () => {
    const b = new RealtimeBus();
    const topic = createRealtimeTopic<{ value: string }>({ name: "evt" });
    b.declareTopic("example", topic);
    const handler = vi.fn();
    b.subscribe<{ value: string }>("example.evt", handler);
    const result = b.publish("example.evt", { value: "hi" });
    expect(handler).toHaveBeenCalledWith({ value: "hi" });
    expect(result.delivered).toBe(1);
    expect(result.errors).toEqual([]);
  });

  it("unsubscribe stops further delivery", () => {
    const b = new RealtimeBus();
    b.declareTopic("p", createRealtimeTopic({ name: "t" }));
    const handler = vi.fn();
    const unsub = b.subscribe("p.t", handler);
    b.publish("p.t", 1);
    unsub();
    b.publish("p.t", 2);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("isolates subscriber errors per-publish but still delivers to others", () => {
    const b = new RealtimeBus();
    b.declareTopic("p", createRealtimeTopic({ name: "t" }));
    const ok = vi.fn();
    b.subscribe("p.t", () => {
      throw new Error("boom");
    });
    b.subscribe("p.t", ok);
    const result = b.publish("p.t", "msg");
    expect(ok).toHaveBeenCalledWith("msg");
    expect(result.delivered).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.message).toBe("boom");
  });

  it("publish on unknown topic throws", () => {
    const b = new RealtimeBus();
    expect(() => b.publish("missing.topic", {})).toThrowError(
      /unknown topic/,
    );
  });

  it("subscribe on unknown topic throws", () => {
    const b = new RealtimeBus();
    expect(() => b.subscribe("missing.topic", () => undefined)).toThrowError(
      /unknown topic/,
    );
  });
});
