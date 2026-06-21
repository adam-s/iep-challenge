import { describe, expect, it } from "vitest";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter } from "./auditWriter.js";

describe("Auditor", () => {
  it("writes a begin record on createEvent and a success record on .success()", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("example", ["example.gate.severity_changed"]);
    const facade = auditor.forPlugin("example");
    const evt = facade.createEvent({
      eventId: "example.gate.severity_changed",
      severityLevel: "medium",
      meta: { gateId: "OBL-007" },
    });
    await evt.success({ note: "ok" });
    const records = writer.drain();
    expect(records).toHaveLength(2);
    expect(records[0]?.outcome).toBe("begin");
    expect(records[1]?.outcome).toBe("success");
    // both records share the same callId.
    expect(records[0]?.callId).toBe(records[1]?.callId);
    expect(records[0]?.eventId).toBe("example.gate.severity_changed");
    expect(records[0]?.pluginId).toBe("example");
    expect(records[0]?.severityLevel).toBe("medium");
    // The createEvent meta (gateId) merges into success() meta —
    // so audit projections can find the chain's identifiers on every
    // outcome row, not just `begin`. Per-key overrides win.
    expect(records[1]?.meta).toEqual({ gateId: "OBL-007", note: "ok" });
  });

  it("writes a begin record then a fail record (with errorMessage) on .fail()", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.something"]);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.something" });
    await evt.fail(new Error("boom"), { context: "test" });
    const records = writer.drain();
    expect(records.map((r) => r.outcome)).toEqual(["begin", "fail"]);
    expect(records[1]?.errorMessage).toBe("boom");
    expect(records[1]?.meta).toEqual({ context: "test" });
  });

  it("merges createEvent meta into success/fail records; per-key success overrides win", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({
      eventId: "plug.x",
      meta: { correlationId: "abc", actor: "alice", note: "from-begin" },
    });
    await evt.success({ note: "from-success", extra: 7 });
    const records = writer.drain();
    expect(records).toHaveLength(2);
    expect(records[0]?.meta).toEqual({
      correlationId: "abc",
      actor: "alice",
      note: "from-begin",
    });
    expect(records[1]?.meta).toEqual({
      correlationId: "abc",
      actor: "alice",
      note: "from-success",
      extra: 7,
    });
  });

  it("throws when a plugin emits an undeclared eventId", () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.declared"]);
    const facade = auditor.forPlugin("plug");
    expect(() =>
      facade.createEvent({ eventId: "plug.undeclared" }),
    ).toThrowError(/eventId "plug.undeclared" was not declared/);
  });

  it("allows any eventId for a plugin that didn't declare its emitters (lenient mode)", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.anything" });
    await evt.success();
    expect(writer.drain().map((r) => r.eventId)).toEqual([
      "plug.anything",
      "plug.anything",
    ]);
  });

  it("recordPolicyDenial awaits the writer; an async write rejection propagates (external P2)", async () => {
    // Future async DB-backed writer rejection used to be
    // swallowed by `void this.#writer.write(...)`. Now
    // recordPolicyDenial is async + awaits the write.
    const rejectingWriter = {
      async write() {
        throw new Error("simulated writer outage");
      },
      drain() {
        return [];
      },
      clear() {},
    };
    const auditor = new Auditor(rejectingWriter);
    await expect(
      auditor.recordPolicyDenial({
        pluginId: "p",
        action: "p.x",
        actor: "alice",
        callId: "c1",
        policyId: "p.x",
        reason: "test",
        principalKind: "person",
        principalId: "alice",
      }),
    ).rejects.toThrow(/simulated writer outage/);
  });

  it("recordPolicyDenial writes a single 'denied' row, bypasses declared-emitter check, includes principal + correlationId (Tranche H.1)", () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    // No declareEmitters call — the auditor's normal plugin-scoped
    // createEvent would reject undeclared event ids in strict mode,
    // but recordPolicyDenial is a framework-owned channel and must
    // land regardless of plugin emitter declarations.
    auditor.recordPolicyDenial({
      pluginId: "meetings",
      action: "meetings.adjournMeeting",
      actor: "alice",
      callId: "chain-abc",
      policyId: "meetings.adjournMeeting",
      reason: "requires edge ORGANIZES(...)",
      principalId: "alice",
      principalKind: "case_manager",
    });
    const rows = writer.drain();
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.pluginId).toBe("meetings");
    expect(row.eventId).toBe("access_control.denied");
    expect(row.callId).toBe("chain-abc");
    expect(row.outcome).toBe("denied");
    expect(row.severityLevel).toBe("medium");
    expect(row.errorMessage).toBe("requires edge ORGANIZES(...)");
    expect(row.meta).toEqual({
      action: "meetings.adjournMeeting",
      actor: "alice",
      correlationId: "chain-abc",
      policyId: "meetings.adjournMeeting",
      principalKind: "case_manager",
      principalId: "alice",
    });
  });

  it("a plugin cannot declare the framework's access_control.denied channel and mint fake denial rows (anti-spoof at channel level)", async () => {
    // Adversarial probe: a plugin tries to declare
    // `access_control.denied` as one of its auditEmitters, then
    // call ctx.auditor.createEvent({ eventId: "access_control.denied" })
    // to mint a fake denial. If this works, investigators
    // querying denials would see forged rows alongside real
    // ones — audit integrity broken.
    //
    // Defense: the framework owns access_control.* channels;
    // they're not declarable by plugins. The Auditor refuses
    // to register them via declareEmitters.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    expect(() => {
      auditor.declareEmitters("evil", [
        "access_control.denied",
        "evil.legitimate",
      ]);
    }).toThrowError(/access_control\./);
    // Even if a plugin gets a forPlugin facade somehow and
    // tries to emit the reserved event, the facade rejects.
    const facade = auditor.forPlugin("evil");
    expect(() =>
      facade.createEvent({ eventId: "access_control.denied" }),
    ).toThrowError(/access_control\./);
  });

  it("framework-reserved meta keys (actor, correlationId, policy*) are NOT overridable from success/fail extra meta (anti-spoof)", async () => {
    // External review P1 — a handler used to be able to rename
    // actor / correlationId / policyId / etc. by passing them
    // again in evt.success(extra) / evt.fail(_, extra), because
    // mergeMeta did `{...base, ...extra}` (extra wins). Now the
    // reserved set is stripped from extra before merging.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({
      eventId: "plug.x",
      meta: {
        actor: "alice",
        correlationId: "chain-real",
        policyId: "real.policy",
        // A legitimate handler-controlled key.
        note: "from-begin",
      },
    });
    // Handler tries to spoof every framework-reserved key + sets
    // a legitimate non-reserved key.
    await evt.success({
      actor: "evil-impersonator",
      correlationId: "chain-fake",
      policyMode: "open",
      policyId: "evil.policy",
      policyReason: "spoofed",
      principalId: "fake-id",
      principalKind: "admin",
      note: "from-success",
    });
    const records = writer.drain();
    expect(records).toHaveLength(2);
    const success = records[1]!;
    // Framework keys held at the baseMeta values; handler-
    // supplied collisions were stripped.
    expect(success.meta?.actor).toBe("alice");
    expect(success.meta?.correlationId).toBe("chain-real");
    expect(success.meta?.policyId).toBe("real.policy");
    // The non-reserved key won as expected — handler can still
    // add per-call detail.
    expect(success.meta?.note).toBe("from-success");
    // Reserved keys absent from baseMeta stay absent (the
    // handler-supplied policyMode / policyReason / principal*
    // were rejected without baseMeta backing them).
    expect(success.meta?.policyMode).toBeUndefined();
    expect(success.meta?.policyReason).toBeUndefined();
    expect(success.meta?.principalId).toBeUndefined();
    expect(success.meta?.principalKind).toBeUndefined();
  });

  it("AuditEvent.success() called twice throws — idempotency guard (iter 43)", async () => {
    // Previously, calling success() twice silently wrote TWO
    // terminal rows under the same callId, violating the
    // per-call invariant "one begin → one terminal." Audit
    // queries counting terminals would double-count corrupted
    // events. The idempotency guard surfaces the handler bug.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.act" });
    await evt.success();
    await expect(evt.success()).rejects.toThrow(/already settled with "success"/);
    // Only ONE success row landed; the second call threw before
    // writing.
    const successes = writer
      .drain()
      .filter((r) => r.outcome === "success");
    expect(successes).toHaveLength(1);
  });

  it("AuditEvent.success() then .fail() throws on the second call — settle is permanent (iter 43)", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.act" });
    await evt.success();
    await expect(evt.fail(new Error("late fail"))).rejects.toThrow(
      /already settled with "success"/,
    );
    // No "fail" row landed.
    const fails = writer.drain().filter((r) => r.outcome === "fail");
    expect(fails).toHaveLength(0);
  });

  it("AuditEvent.fail() called twice throws — symmetric idempotency (iter 43)", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.act" });
    await evt.fail(new Error("first"));
    await expect(evt.fail(new Error("second"))).rejects.toThrow(
      /already settled with "fail"/,
    );
    const fails = writer.drain().filter((r) => r.outcome === "fail");
    expect(fails).toHaveLength(1);
    expect(fails[0]?.errorMessage).toBe("first");
  });

  it("clear() resets the writer", () => {
    const writer = new InMemoryAuditWriter();
    writer.write({
      recordId: "r1",
      pluginId: "p",
      eventId: "e",
      callId: "c",
      outcome: "begin",
      at: new Date().toISOString(),
    });
    expect(writer.drain()).toHaveLength(1);
    writer.clear();
    expect(writer.drain()).toHaveLength(0);
  });
});
