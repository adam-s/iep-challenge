import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { FlowStore } from "@keystone/state-machine";
import {
  evaluate,
  type AccessControlService,
  type AuditEvent,
  type AuditorService,
  type DeadlinesService,
  type Principal,
} from "@keystone/backend-plugin-api";
import { createHelloRouter } from "./router.js";
import { greeterMachine } from "./greeterMachine.js";

function setup(opts: { createProjectionTable?: boolean; maxHits?: number; onNoticePosted?: () => void } = {}) {
  const db = drizzle(new Database(":memory:"));
  if (opts.createProjectionTable !== false) {
    db.run(
      sql`CREATE TABLE IF NOT EXISTS hello_greetings (principal_id TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, last_note TEXT)`,
    );
    db.run(
      sql`CREATE TABLE IF NOT EXISTS hello_notices (id INTEGER PRIMARY KEY AUTOINCREMENT, author_id TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL)`,
    );
  }
  const audits: AuditEvent[] = [];
  const accessControl: AccessControlService = {
    // Faithful to the real 4-arg contract: forward edges when present (an
    // edge-gated policy stays fail-closed when they're omitted). hello's own
    // policies are kindIn-only; the edge path's product exemplar is matter.read.
    canPerform: (p, t, principal, edges) =>
      evaluate(p, { principal, target: t, ...(edges !== undefined ? { edges } : {}) }),
  };
  const auditor: AuditorService = {
    emit: (e) => audits.push(e),
    recent: () => [],
    // Faithful to the real contract: targeted rows for the channel, oldest-first.
    byTargets: (channel, targetIds) =>
      audits
        .filter((e) => e.channel === channel && e.targetId !== undefined && targetIds.includes(e.targetId))
        .map((e, i) => ({ ...e, id: i + 1, at: new Date(0).toISOString() })),
  };
  const armed: import("@keystone/backend-plugin-api").StoredDeadline[] = [];
  const deadlines: DeadlinesService = {
    arm: (spec) => {
      const existing = armed.find((d) => d.targetId === spec.targetId && d.clockId === spec.clockId);
      if (existing && (existing.satisfiedAt !== null || existing.firedAt !== null)) return;
      const row = { ...spec, armedAt: new Date(0).toISOString(), satisfiedAt: null, firedAt: null };
      if (existing) armed.splice(armed.indexOf(existing), 1, row);
      else armed.push(row);
    },
    satisfy: (targetId, clockId, at) => {
      const d = armed.find((x) => x.targetId === targetId && x.clockId === clockId && x.satisfiedAt === null && x.firedAt === null);
      if (d) armed.splice(armed.indexOf(d), 1, { ...d, satisfiedAt: at ?? new Date(0).toISOString() });
    },
    listForTargets: (ids) => armed.filter((d) => ids.includes(d.targetId)),
    listDue: (now) => armed.filter((d) => d.dueAt <= now && d.satisfiedAt === null && d.firedAt === null),
    markFired: (targetId, clockId, at) => {
      const d = armed.find((x) => x.targetId === targetId && x.clockId === clockId && x.satisfiedAt === null && x.firedAt === null);
      if (!d) return false;
      armed.splice(armed.indexOf(d), 1, { ...d, firedAt: at });
      return true;
    },
  };
  const flowStore = new FlowStore(db);
  const router = createHelloRouter({
    db,
    flowStore,
    accessControl,
    auditor,
    deadlines,
    greetings: ["Hello from the foundation"],
    maxHits: opts.maxHits ?? 100,
    ...(opts.onNoticePosted !== undefined ? { onNoticePosted: opts.onNoticePosted } : {}),
  });
  return { router, audits, db, flowStore, armed };
}

const staff: Principal = { id: "casey", kind: "case_manager" };
const family: Principal = { id: "pat", kind: "family" };

describe("hello tRPC router (every seam)", () => {
  it("staff greets: policy passes, machine advances, hits bump, audit emitted", async () => {
    const { router, audits } = setup();
    const caller = router.createCaller({ principal: staff });
    expect((await caller.status()).state).toBe("idle");
    const after = await caller.greet({ note: "hi" });
    expect(after.state).toBe("greeted");
    expect(after.hits).toBe(1);
    expect(after.greeting).toContain("hi");
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ channel: "hello", action: "greeted", principalId: "casey" });
  });

  it("family is DENIED by the policy — FORBIDDEN, no audit, machine untouched", async () => {
    const { router, audits } = setup();
    const caller = router.createCaller({ principal: family });
    await expect(caller.greet({ note: "hi" })).rejects.toThrow(/denied/i);
    expect(audits).toHaveLength(0);
    expect((await caller.status()).state).toBe("idle");
  });

  it("greeting twice is a CONFLICT (machine guard: GREET only valid in idle)", async () => {
    const { router } = setup();
    const caller = router.createCaller({ principal: staff });
    await caller.greet({ note: "one" });
    await expect(caller.greet({ note: "two" })).rejects.toThrow(/already greeted/i);
  });

  it("greet is ATOMIC: a failed projection write rolls back the machine advance", async () => {
    // No hello_greetings table → the INSERT inside greet throws mid-transaction.
    const { router, flowStore, audits } = setup({ createProjectionTable: false });
    const caller = router.createCaller({ principal: staff });
    await expect(caller.greet({ note: "hi" })).rejects.toThrow();
    // The machine snapshot write must have rolled back with the failed INSERT:
    // state stays idle, NOT stuck in `greeted`. And no audit row survived.
    expect(flowStore.state(greeterMachine, staff.id)).toBe("idle");
    expect(audits).toHaveLength(0);
  });

  it("reset is policy-guarded: family is DENIED (FORBIDDEN), machine untouched", async () => {
    const { router, flowStore, audits } = setup();
    const caller = router.createCaller({ principal: family });
    await expect(caller.reset()).rejects.toThrow(/denied/i);
    expect(flowStore.state(greeterMachine, family.id)).toBe("idle");
    expect(audits).toHaveLength(0);
  });

  it("reset returns to idle (allowed for staff) AND emits an audit event", async () => {
    const { router, audits } = setup();
    const caller = router.createCaller({ principal: staff });
    await caller.greet({ note: "one" });
    audits.length = 0; // ignore the greet audit
    expect((await caller.reset()).state).toBe("idle");
    expect(audits).toEqual([{ channel: "hello", action: "reset", principalId: "casey", targetId: "casey" }]);
    expect((await caller.greet({ note: "two" })).state).toBe("greeted");
  });

  it("zod rejects an empty note at the boundary", async () => {
    const { router } = setup();
    const caller = router.createCaller({ principal: staff });
    await expect(caller.greet({ note: "" })).rejects.toThrow();
  });

  it("myAuditTrail reads the caller's own trail via auditor.byTargets (the foundation seam, mirrored)", async () => {
    const { router } = setup();
    const caller = router.createCaller({ principal: staff });
    await caller.greet({ note: "hi" });
    await caller.reset();
    // greet + reset target the caller; notice.posted (targetId-less) must not appear.
    await caller.postNotice({ text: "board note" });
    expect((await caller.myAuditTrail()).map((e) => e.action)).toEqual(["greeted", "reset"]);
  });

  it("greet arms the follow-up clock (same transaction); reset satisfies it (the deadlines exemplar)", async () => {
    const { router, armed } = setup();
    const caller = router.createCaller({ principal: staff });
    await caller.greet({ note: "hi" });
    expect(armed).toHaveLength(1);
    expect(armed[0]).toMatchObject({ targetId: "casey", clockId: "follow_up", channel: "hello", satisfiedAt: null });
    await caller.reset();
    expect(armed[0]?.satisfiedAt).not.toBeNull();
  });

  it("a DENIED greet arms nothing (the clock is inside the rolled-back transaction's guard)", async () => {
    const { router, armed } = setup();
    await expect(router.createCaller({ principal: family }).greet({ note: "hi" })).rejects.toThrow(/denied/i);
    expect(armed).toHaveLength(0);
  });

  it("enforces the config maxHits cap (the .floor() field driving behavior)", async () => {
    // maxHits=1: one lifetime greet allowed; the cumulative hits survive reset,
    // so a second greet is blocked by the cap, not the machine guard.
    const { router, armed } = setup({ maxHits: 1 });
    const caller = router.createCaller({ principal: staff });
    expect((await caller.greet({ note: "one" })).hits).toBe(1);
    await caller.reset();
    await expect(caller.greet({ note: "two" })).rejects.toThrow(/limit reached/i);
    // The capped greet's CONFLICT (inside the tx) armed no new clock — the one
    // row is the FIRST greet's, already satisfied by the reset.
    expect(armed).toHaveLength(1);
    expect(armed[0]?.satisfiedAt).not.toBeNull();
  });
});

describe("hello notices (router unit)", () => {
  it("staff posts to the shared board: returns the row, audits, and notifies realtime", async () => {
    let notified = 0;
    const { router, audits } = setup({ onNoticePosted: () => (notified += 1) });
    const caller = router.createCaller({ principal: staff });
    const posted = await caller.postNotice({ text: "Conference Friday" });
    expect(posted).toMatchObject({ authorId: "casey", text: "Conference Friday" });
    expect(typeof posted.id).toBe("number");
    expect(audits).toEqual([
      { channel: "hello", action: "notice.posted", principalId: "casey", payload: { text: "Conference Friday" } },
    ]);
    expect(notified).toBe(1); // realtime fired AFTER commit
    expect((await caller.notices()).map((n) => n.text)).toEqual(["Conference Friday"]);
  });

  it("family is DENIED posting (policy enforced server-side), board untouched, no audit", async () => {
    const { router, audits } = setup();
    const caller = router.createCaller({ principal: family });
    await expect(caller.postNotice({ text: "nope" })).rejects.toThrow(/denied/i);
    expect(audits).toHaveLength(0);
    expect(await caller.notices()).toHaveLength(0);
  });

  it("a throwing onNoticePosted does NOT fail an already-committed post (best-effort realtime)", async () => {
    const { router } = setup({
      onNoticePosted: () => {
        throw new Error("realtime listener boom");
      },
    });
    const caller = router.createCaller({ principal: staff });
    // The post must still succeed — the notice is committed; realtime is fire-and-forget.
    const posted = await caller.postNotice({ text: "still committed" });
    expect(posted.text).toBe("still committed");
    expect((await caller.notices()).map((n) => n.text)).toEqual(["still committed"]);
  });
});
