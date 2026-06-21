import { afterEach, describe, expect, it, vi } from "vitest";
import { InProcessScheduler } from "./index.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("InProcessScheduler — basic lifecycle", () => {
  it("fires the task at the configured interval", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const fn = vi.fn();
    s.scheduleTask({
      id: "ticker",
      schedule: { frequency: { milliseconds: 100 } },
      fn,
    });
    expect(fn).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(250);
    expect(fn).toHaveBeenCalledTimes(2);
    s.cancelAll();
  });

  it("provides ctx with id + invocation counter to the handler", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const observed: number[] = [];
    s.scheduleTask({
      id: "ticker",
      schedule: { frequency: { milliseconds: 50 } },
      fn(ctx) {
        observed.push(ctx.invocation);
      },
    });
    vi.advanceTimersByTime(175);
    expect(observed).toEqual([1, 2, 3]);
    s.cancelAll();
  });

  it("cancel stops further firings", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const fn = vi.fn();
    s.scheduleTask({
      id: "ticker",
      schedule: { frequency: { milliseconds: 100 } },
      fn,
    });
    vi.advanceTimersByTime(150);
    expect(fn).toHaveBeenCalledTimes(1);
    s.cancel("ticker");
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("scheduleTask is idempotent on id (re-registers)", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const first = vi.fn();
    const second = vi.fn();
    s.scheduleTask({
      id: "x",
      schedule: { frequency: { milliseconds: 100 } },
      fn: first,
    });
    s.scheduleTask({
      id: "x",
      schedule: { frequency: { milliseconds: 100 } },
      fn: second,
    });
    vi.advanceTimersByTime(150);
    expect(first).toHaveBeenCalledTimes(0);
    expect(second).toHaveBeenCalledTimes(1);
    s.cancelAll();
  });
});

describe("InProcessScheduler — triggerNow + errors", () => {
  it("triggerNow fires immediately without waiting for the interval", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const fn = vi.fn();
    s.scheduleTask({
      id: "x",
      schedule: { frequency: { seconds: 60 } },
      fn,
    });
    await s.triggerNow("x");
    expect(fn).toHaveBeenCalledTimes(1);
    s.cancelAll();
  });

  it("triggerNow rejects when the id isn't registered", async () => {
    const s = new InProcessScheduler();
    await expect(s.triggerNow("missing")).rejects.toThrowError(/unknown task/);
  });

  it("cron-string schedules throw at register time", () => {
    const s = new InProcessScheduler();
    expect(() =>
      s.scheduleTask({
        id: "x",
        schedule: { cron: "0 0 * * *" },
        fn: () => undefined,
      }),
    ).toThrowError(/cron strings are not supported/);
  });

  it("a throwing handler doesn't stop the timer", async () => {
    vi.useFakeTimers();
    const s = new InProcessScheduler();
    const calls: number[] = [];
    s.scheduleTask({
      id: "flaky",
      schedule: { frequency: { milliseconds: 100 } },
      async fn(ctx) {
        calls.push(ctx.invocation);
        if (ctx.invocation === 1) throw new Error("boom");
      },
    });
    vi.advanceTimersByTime(350);
    // Let the catch() microtasks settle without scheduling new timers.
    await Promise.resolve();
    expect(calls.length).toBeGreaterThanOrEqual(2);
    s.cancelAll();
  });
});

describe("InProcessScheduler — ids + cancelAll", () => {
  it("ids() lists registered tasks", () => {
    const s = new InProcessScheduler();
    s.scheduleTask({
      id: "a",
      schedule: { frequency: { seconds: 60 } },
      fn: () => undefined,
    });
    s.scheduleTask({
      id: "b",
      schedule: { frequency: { seconds: 60 } },
      fn: () => undefined,
    });
    expect([...s.ids()].sort()).toEqual(["a", "b"]);
    s.cancelAll();
  });

  it("cancelAll clears every task", () => {
    const s = new InProcessScheduler();
    s.scheduleTask({
      id: "a",
      schedule: { frequency: { seconds: 60 } },
      fn: () => undefined,
    });
    s.cancelAll();
    expect(s.ids()).toEqual([]);
  });
});
