/**
 * @plugin/service-scheduler — recurring + delayed task scheduler.
 *
 * Backstage shape: SchedulerService is plugin-scoped; one scheduled
 * task per registered name; the host runs the underlying timer. The
 * framework's first impl is in-process (single Node) with
 * setInterval; a Phase-9 swap-in adds distributed locking + a
 * cron-string parser when the host runs on >1 process.
 *
 * Per the lift inventory: first callers are plugin-messages
 * (stale-thread escalation) and plugin-meetings (PWN delivery
 * deadline). Both need "run every N seconds" semantics, not full
 * cron-string support; the interface accepts cron as a future-friendly
 * string but the in-process impl rejects it.
 */

export type TaskSchedule =
  | { readonly frequency: { readonly seconds: number } }
  | { readonly frequency: { readonly minutes: number } }
  | { readonly frequency: { readonly milliseconds: number } }
  | { readonly cron: string };

export interface TaskContext {
  /** Stable id assigned to this task. */
  readonly id: string;
  /** When the firing started — useful for "since last run" queries. */
  readonly firedAt: string;
  /** Increment per fire; tests assert against this. */
  readonly invocation: number;
}

export interface ScheduledTaskSpec {
  readonly id: string;
  readonly schedule: TaskSchedule;
  fn(ctx: TaskContext): Promise<void> | void;
  /** Reserved for the Phase-9 distributed impl. */
  readonly lock?: "global" | "none";
}

export interface SchedulerService {
  /** Register a recurring task. Idempotent on `id`. */
  scheduleTask(spec: ScheduledTaskSpec): void;
  /** Fire a registered task immediately, outside its normal schedule. */
  triggerNow(id: string): Promise<void>;
  /** Stop one task; the timer is cleared. */
  cancel(id: string): void;
  /** Stop every task (host shutdown). */
  cancelAll(): void;
  /** Currently-registered task ids. */
  ids(): readonly string[];
}

interface RunState {
  readonly spec: ScheduledTaskSpec;
  readonly intervalMs: number;
  invocations: number;
  timer: ReturnType<typeof setInterval> | null;
}

function intervalFromSchedule(s: TaskSchedule): number {
  if ("cron" in s) {
    throw new Error(
      `InProcessScheduler: cron strings are not supported in the in-process impl; use frequency: { seconds | minutes | milliseconds } (got cron: "${s.cron}")`,
    );
  }
  if ("milliseconds" in s.frequency) return s.frequency.milliseconds;
  if ("seconds" in s.frequency) return s.frequency.seconds * 1000;
  return s.frequency.minutes * 60_000;
}

/**
 * In-process scheduler. Backed by setInterval; no persistence, no
 * distributed lock. Per the parent CLAUDE.md "module-scope singletons
 * holding pooled resources leak under HMR" — the host's composition
 * root pins the instance on globalThis. The class itself doesn't pin.
 */
export class InProcessScheduler implements SchedulerService {
  readonly #tasks = new Map<string, RunState>();

  scheduleTask(spec: ScheduledTaskSpec): void {
    this.cancel(spec.id);
    const intervalMs = intervalFromSchedule(spec.schedule);
    const state: RunState = { spec, intervalMs, invocations: 0, timer: null };
    const tick = (): void => {
      state.invocations += 1;
      const ctx: TaskContext = {
        id: spec.id,
        firedAt: new Date().toISOString(),
        invocation: state.invocations,
      };
      void Promise.resolve(spec.fn(ctx)).catch(() => {
        // Per the design's error-isolation rule, scheduled task
        // failures don't crash the host. Caller-side audit is the
        // right place to record the throw.
      });
    };
    state.timer = setInterval(tick, intervalMs);
    if (typeof (state.timer as { unref?: () => void }).unref === "function") {
      (state.timer as { unref: () => void }).unref();
    }
    this.#tasks.set(spec.id, state);
  }

  async triggerNow(id: string): Promise<void> {
    const state = this.#tasks.get(id);
    if (state === undefined) {
      throw new Error(
        `InProcessScheduler.triggerNow: unknown task "${id}" — known: ${[...this.#tasks.keys()].join(", ") || "(none)"}`,
      );
    }
    state.invocations += 1;
    const ctx: TaskContext = {
      id,
      firedAt: new Date().toISOString(),
      invocation: state.invocations,
    };
    await state.spec.fn(ctx);
  }

  cancel(id: string): void {
    const state = this.#tasks.get(id);
    if (state === undefined) return;
    if (state.timer !== null) clearInterval(state.timer);
    this.#tasks.delete(id);
  }

  cancelAll(): void {
    for (const state of this.#tasks.values()) {
      if (state.timer !== null) clearInterval(state.timer);
    }
    this.#tasks.clear();
  }

  ids(): readonly string[] {
    return [...this.#tasks.keys()];
  }
}
