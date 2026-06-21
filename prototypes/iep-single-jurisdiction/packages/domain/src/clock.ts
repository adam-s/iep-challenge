// Injectable clock primitive. The composition root in each app reads
// IEP_CLOCK_FREEZE (an ISO-8601 string) and constructs either a real
// clock or a frozen clock. Code paths that need reproducible timestamps
// (audit emission, deadline arithmetic) accept the clock via services
// rather than calling `new Date()` directly.
//
// The control room sets IEP_CLOCK_FREEZE when running a workflow step
// so audit timestamps are deterministic; regular dev leaves it unset.

export type Clock = {
  now: () => Date;
};

export const realClock: Clock = {
  now: () => new Date(),
};

export function frozenClock(at: Date): Clock {
  const ms = at.getTime();
  return { now: () => new Date(ms) };
}

// Parses an ISO-8601 timestamp; returns null if the env var is absent
// or invalid so the caller falls back to the real clock.
export function readFrozenClockFromEnv(envValue: string | undefined): Clock | null {
  if (!envValue) return null;
  const ms = Date.parse(envValue);
  if (Number.isNaN(ms)) return null;
  return frozenClock(new Date(ms));
}
