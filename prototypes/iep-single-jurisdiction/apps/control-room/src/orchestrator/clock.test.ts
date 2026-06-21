import { afterEach, describe, expect, it } from "vitest";
import { readFrozenClock, StepClock } from "./clock";

afterEach(() => {
  delete process.env.IEP_CLOCK_FREEZE;
});

describe("StepClock", () => {
  it("starts unfrozen with current() === null and env() empty", () => {
    const c = new StepClock();
    expect(c.current()).toBeNull();
    expect(c.env()).toEqual({});
  });

  it("freeze() sets an ISO timestamp + env exposes IEP_CLOCK_FREEZE", () => {
    const c = new StepClock();
    const at = new Date("2026-05-15T10:00:00.000Z");
    const iso = c.freeze(at);
    expect(iso).toBe("2026-05-15T10:00:00.000Z");
    expect(c.current()).toBe("2026-05-15T10:00:00.000Z");
    expect(c.env()).toEqual({ IEP_CLOCK_FREEZE: "2026-05-15T10:00:00.000Z" });
  });

  it("advance() moves the frozen clock by N ms", () => {
    const c = new StepClock();
    c.freeze(new Date("2026-05-15T10:00:00.000Z"));
    expect(c.advance(1_500)).toBe("2026-05-15T10:00:01.500Z");
    expect(c.current()).toBe("2026-05-15T10:00:01.500Z");
  });

  it("advance() is a no-op when the clock is not frozen", () => {
    const c = new StepClock();
    expect(c.advance(5_000)).toBeNull();
    expect(c.current()).toBeNull();
  });

  it("unfreeze() clears the frozen value + env", () => {
    const c = new StepClock();
    c.freeze();
    c.unfreeze();
    expect(c.current()).toBeNull();
    expect(c.env()).toEqual({});
  });
});

describe("readFrozenClock", () => {
  it("returns null when IEP_CLOCK_FREEZE is unset", () => {
    expect(readFrozenClock()).toBeNull();
  });

  it("returns a Date when IEP_CLOCK_FREEZE is a valid ISO string", () => {
    process.env.IEP_CLOCK_FREEZE = "2026-05-15T10:00:00.000Z";
    const d = readFrozenClock();
    expect(d).toBeInstanceOf(Date);
    expect(d?.toISOString()).toBe("2026-05-15T10:00:00.000Z");
  });

  it("returns null for an unparsable IEP_CLOCK_FREEZE", () => {
    process.env.IEP_CLOCK_FREEZE = "not-a-date";
    expect(readFrozenClock()).toBeNull();
  });
});
