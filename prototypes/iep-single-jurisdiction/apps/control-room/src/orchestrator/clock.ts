// Per-step deterministic clock. Architecture §17 Batch G:
//   "orchestrator/clock.ts — freeze per step (sets IEP_CLOCK_FREEZE
//    on children before each step)"
//
// The full clock-injection story spans three layers:
//
//   1. THIS MODULE (orchestrator)  — owns the freeze cadence per
//      run + step, exposes the env var(s) the children consume.
//   2. apps/{admin,case} composition root — reads IEP_CLOCK_FREEZE
//      on boot and exposes a `services.config.clock` that returns
//      the frozen timestamp instead of `new Date()`. Deferred.
//   3. @iep/data + @iep/domain — accept a `clock` parameter on
//      time-predicate queries (role-grant windows, audit cursors)
//      and machine guards that branch on time. Deferred.
//
// We ship this module first because the orchestrator's interface to
// the children is the load-bearing contract: once IEP_CLOCK_FREEZE
// has an authoritative producer, the consumers can be wired in any
// order without breaking the producer.
//
// The contract:
//   - IEP_CLOCK_FREEZE absent  → real clock (production behaviour)
//   - IEP_CLOCK_FREEZE present → consumers MUST read this ISO
//     timestamp and return it for any "what time is it now" call.
//   - The value is a JS-compatible ISO 8601 string ("…Z" or with a
//     timezone offset). Tests use `2026-05-15T10:00:00.000Z` shapes.
//
// Restart cost: changing the env var requires restarting the
// children — the value is read at process boot. The orchestrator's
// process manager (separate module) is responsible for the restart
// dance if a workflow needs the clock to advance mid-run.

export class StepClock {
  private frozenAt: string | null = null;

  // Freeze the clock at the given moment (or now, if omitted) and
  // return the ISO string the env var should carry.
  freeze(at: Date = new Date()): string {
    this.frozenAt = at.toISOString();
    return this.frozenAt;
  }

  // Advance the frozen clock by N milliseconds. A workflow author
  // typically calls this between steps so audit timestamps differ
  // step-to-step but stay reproducible. No-op when the clock is
  // not frozen.
  advance(ms: number): string | null {
    if (this.frozenAt === null) return null;
    const next = new Date(new Date(this.frozenAt).getTime() + ms);
    this.frozenAt = next.toISOString();
    return this.frozenAt;
  }

  // Unfreeze — consumers fall back to real time on restart.
  unfreeze(): void {
    this.frozenAt = null;
  }

  // Current frozen value, or null when running on the real clock.
  current(): string | null {
    return this.frozenAt;
  }

  // The env var bag the orchestrator merges into spawn() options
  // when starting / restarting admin + case. Empty object when
  // unfrozen so consumers see no special key.
  env(): Record<string, string> {
    return this.frozenAt === null ? {} : { IEP_CLOCK_FREEZE: this.frozenAt };
  }
}

// Convenience: read the frozen clock from the current process env.
// Consumers (apps/admin, apps/case composition roots) call this once
// at boot. Returns null when no freeze is in effect.
export function readFrozenClock(): Date | null {
  const raw = process.env.IEP_CLOCK_FREEZE;
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}
