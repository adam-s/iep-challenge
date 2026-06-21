/**
 * The deadlines service (clocks-as-data) + the sweeper's runSweep — the P2
 * compliance-clock foundation. The table IS the queue: a clock is armed with
 * its lapse notice authored up front, satisfied by the transition that stops
 * it, and fired AT MOST ONCE by the sweep (markFired is the one-shot gate;
 * the fired audit row carries the armed notice as a timeline envelope).
 */
import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import { coreServices, type DeadlineSpec } from "@keystone/backend-plugin-api";
import { ServiceRegistry } from "@keystone/backend-app-api";
import { readConfig } from "@keystone/config";
import { defaultServiceFactories } from "./services.js";
import { createRealtimeBus } from "./realtimeBus.js";
import { runSweep } from "./deadlineSweeper.js";

function registry() {
  return new ServiceRegistry(
    defaultServiceFactories({ config: readConfig({}), app: new Hono(), events: createRealtimeBus() }),
  );
}

const T0 = "2026-06-01T00:00:00.000Z";
const T_DUE = "2026-06-30T00:00:00.000Z";
const T_LATE = "2026-07-02T00:00:00.000Z";

function spec(overrides: Partial<DeadlineSpec> = {}): DeadlineSpec {
  return {
    targetId: "wf-1",
    clockId: "response",
    channel: "consent",
    dueAt: T_DUE,
    topic: "consent/notices",
    notice: { visibility: "family", title: "Consent request expired", detail: "No response within 30 days" },
    ...overrides,
  };
}

describe("deadlines service (clocks-as-data)", () => {
  it("arm → due only after dueAt; satisfy stops the clock; both visible via listForTargets", async () => {
    const deadlines = await registry().get(coreServices.deadlines, "consent");
    deadlines.arm(spec());
    expect(deadlines.listDue(T0)).toHaveLength(0); // not due yet
    expect(deadlines.listDue(T_LATE)).toHaveLength(1); // due
    deadlines.satisfy("wf-1", "response", T0);
    expect(deadlines.listDue(T_LATE)).toHaveLength(0); // satisfied → never fires
    const all = deadlines.listForTargets(["wf-1"]);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ clockId: "response", satisfiedAt: T0, firedAt: null });
  });

  it("re-arm updates a PENDING clock; a satisfied clock is history and never mutates", async () => {
    const deadlines = await registry().get(coreServices.deadlines, "consent");
    deadlines.arm(spec());
    deadlines.arm(spec({ dueAt: T_LATE })); // re-arm while pending → new dueAt
    expect(deadlines.listForTargets(["wf-1"])[0]?.dueAt).toBe(T_LATE);
    deadlines.satisfy("wf-1", "response");
    deadlines.arm(spec({ dueAt: T0 })); // arming a satisfied clock → no-op
    const after = deadlines.listForTargets(["wf-1"])[0];
    expect(after?.dueAt).toBe(T_LATE);
    expect(after?.satisfiedAt).not.toBeNull();
  });

  it("markFired is one-shot (idempotence) and the table is shared across plugin instances (restart-safe shape)", async () => {
    const reg = registry();
    const a = await reg.get(coreServices.deadlines, "consent");
    const b = await reg.get(coreServices.deadlines, "iep"); // second instance, same table
    a.arm(spec());
    expect(b.listDue(T_LATE)).toHaveLength(1); // visible across instances
    expect(b.markFired("wf-1", "response", T_LATE)).toBe(true);
    expect(a.markFired("wf-1", "response", T_LATE)).toBe(false); // fired once, ever
    expect(a.listDue(T_LATE)).toHaveLength(0);
  });
});

describe("runSweep (the sweeper's fire path)", () => {
  async function harness() {
    const reg = registry();
    const deadlines = await reg.get(coreServices.deadlines, "sweeper");
    const auditor = await reg.get(coreServices.auditor, "sweeper");
    const db = await (await reg.get(coreServices.database, "sweeper")).getClient();
    const published: string[] = [];
    const events = { publish: (t: string) => void published.push(t), subscribe: () => () => undefined };
    return { deadlines, auditor, db, events, published };
  }

  it("fires a due clock exactly once: audit row carries the armed notice; topic published; double-sweep is a no-op", async () => {
    const h = await harness();
    h.deadlines.arm(spec());
    expect(runSweep(h, T0)).toBe(0); // nothing due yet
    expect(runSweep(h, T_LATE)).toBe(1); // fires
    expect(runSweep(h, T_LATE)).toBe(0); // idempotent
    const rows = h.auditor.byTargets("consent", ["wf-1"]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "deadline_lapsed",
      principalId: "system",
      payload: {
        clockId: "response",
        timeline: { visibility: "family", title: "Consent request expired", detail: "No response within 30 days" },
      },
    });
    expect(h.published).toEqual(["consent/notices"]);
  });

  it("a satisfied clock never fires", async () => {
    const h = await harness();
    h.deadlines.arm(spec());
    h.deadlines.satisfy("wf-1", "response");
    expect(runSweep(h, T_LATE)).toBe(0);
    expect(h.auditor.byTargets("consent", ["wf-1"])).toHaveLength(0);
    expect(h.published).toEqual([]);
  });

  it("a throwing auditor ROLLS BACK the fire — the row stays pending and re-fires next tick", async () => {
    const h = await harness();
    h.deadlines.arm(spec());
    const boom = { ...h, auditor: { ...h.auditor, emit: () => { throw new Error("audit sink down"); } } };
    expect(() => runSweep(boom, T_LATE)).toThrow(/audit sink down/);
    // markFired rolled back with the failed emit: still due+pending, no audit row.
    expect(h.deadlines.listDue(T_LATE)).toHaveLength(1);
    expect(h.auditor.byTargets("consent", ["wf-1"])).toHaveLength(0);
    // The next (healthy) sweep consumes it exactly once.
    expect(runSweep(h, T_LATE)).toBe(1);
    expect(h.auditor.byTargets("consent", ["wf-1"])).toHaveLength(1);
  });

  it("a clock with no topic fires its audit row without publishing", async () => {
    const h = await harness();
    const { topic: _omit, ...rest } = spec();
    h.deadlines.arm(rest);
    expect(runSweep(h, T_LATE)).toBe(1);
    expect(h.published).toEqual([]);
    expect(h.auditor.byTargets("consent", ["wf-1"])).toHaveLength(1);
  });
});
