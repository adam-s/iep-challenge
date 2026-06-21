/**
 * The deadline sweeper — the backend's ONE clock loop. Every tick it reads the
 * due+pending rows from the deadlines table (the table IS the queue: restart-
 * safe, inspectable) and FIRES each one: stamp firedAt + append the audit row
 * carrying the notice the arming plugin authored (the timeline envelope shape,
 * so the lapse renders on the Change rail with zero extra code), atomically per
 * row; then signal realtime so open views refetch live.
 *
 * Fires are FLAGS, not transitions: no machine event is sent. Promoting a
 * specific clock to an automatic transition is a deliberate, per-clock,
 * human-signed decision (plan Q1) — the seam stays flag-only until then.
 *
 * Auto-added by createBackend. Tick seconds: `backend.deadlines.sweepSeconds`
 * (default 60). The timer is unref'd (never holds the process open) and
 * cleared on shutdown.
 */
import {
  coreServices,
  createBackendPlugin,
  type AuditorService,
  type DatabaseService,
  type DeadlinesService,
  type EventsService,
  type LifecycleService,
  type LoggerService,
} from "@keystone/backend-plugin-api";
import type { Config } from "@keystone/config";

export interface SweepDeps {
  readonly db: { transaction<T>(fn: () => T): T };
  readonly deadlines: DeadlinesService;
  readonly auditor: AuditorService;
  readonly events: EventsService;
}

/**
 * Fire every due+pending deadline as of `now`. Idempotent: markFired is the
 * one-shot gate (a row fires exactly once; satisfy-then-sweep fires nothing).
 * Returns the number fired. Exported so tests drive the sweep deterministically
 * with an injected `now` instead of waiting on the wall clock.
 */
export function runSweep(deps: SweepDeps, now: string): number {
  let fired = 0;
  for (const d of deps.deadlines.listDue(now)) {
    // markFired + the audit row commit or roll back TOGETHER — a lapse can
    // never be consumed without leaving its record.
    const did = deps.db.transaction((): boolean => {
      if (!deps.deadlines.markFired(d.targetId, d.clockId, now)) return false;
      deps.auditor.emit({
        channel: d.channel,
        action: "deadline_lapsed",
        principalId: "system",
        targetId: d.targetId,
        payload: { clockId: d.clockId, timeline: d.notice },
      });
      return true;
    });
    if (!did) continue;
    fired += 1;
    if (d.topic !== undefined) {
      try {
        deps.events.publish(d.topic);
      } catch {
        // committed; realtime is fire-and-forget
      }
    }
  }
  return fired;
}

export const deadlineSweeperPlugin = createBackendPlugin({
  pluginId: "deadline-sweeper",
  register(reg) {
    reg.registerInit({
      deps: {
        database: coreServices.database,
        deadlines: coreServices.deadlines,
        auditor: coreServices.auditor,
        events: coreServices.events,
        lifecycle: coreServices.lifecycle,
        rootConfig: coreServices.rootConfig,
        logger: coreServices.logger,
      },
      async init({ database, deadlines, auditor, events, lifecycle, rootConfig, logger }) {
        const db = await (database as DatabaseService).getClient();
        const log = logger as LoggerService;
        const sweepDeps: SweepDeps = {
          db,
          deadlines: deadlines as DeadlinesService,
          auditor: auditor as AuditorService,
          events: events as EventsService,
        };
        const seconds = (rootConfig as Config).getOptionalNumber("backend.deadlines.sweepSeconds") ?? 60;
        const timer = setInterval(() => {
          try {
            const fired = runSweep(sweepDeps, new Date().toISOString());
            if (fired > 0) log.info(`deadline sweep fired ${fired} clock(s)`);
          } catch (err) {
            log.warn("deadline sweep failed", { error: String(err) });
          }
        }, seconds * 1000);
        timer.unref?.();
        (lifecycle as LifecycleService).addShutdownHook(() => clearInterval(timer));
        log.info(`deadline sweeper ready (every ${seconds}s)`);
      },
    });
  },
});
