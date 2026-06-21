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
    
    expect(records[0]?.callId).toBe(records[1]?.callId);
    expect(records[0]?.eventId).toBe("example.gate.severity_changed");
    expect(records[0]?.pluginId).toBe("example");
    expect(records[0]?.severityLevel).toBe("medium");

    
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

    

    

    
    
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    expect(() => {
      auditor.declareEmitters("evil", [
        "access_control.denied",
        "evil.legitimate",
      ]);
    }).toThrowError(/access_control\./);

    const facade = auditor.forPlugin("evil");
    expect(() =>
      facade.createEvent({ eventId: "access_control.denied" }),
    ).toThrowError(/access_control\./);
  });

  it("framework-reserved meta keys (actor, correlationId, policy*) are NOT overridable from success/fail extra meta (anti-spoof)", async () => {

    

    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({
      eventId: "plug.x",
      meta: {
        actor: "alice",
        correlationId: "chain-real",
        policyId: "real.policy",
        
        note: "from-begin",
      },
    });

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

    expect(success.meta?.actor).toBe("alice");
    expect(success.meta?.correlationId).toBe("chain-real");
    expect(success.meta?.policyId).toBe("real.policy");

    expect(success.meta?.note).toBe("from-success");

    
    expect(success.meta?.policyMode).toBeUndefined();
    expect(success.meta?.policyReason).toBeUndefined();
    expect(success.meta?.principalId).toBeUndefined();
    expect(success.meta?.principalKind).toBeUndefined();
  });

  it("AuditEvent.success() called twice throws — idempotency guard (iter 43)", async () => {

    

    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const facade = auditor.forPlugin("plug");
    const evt = facade.createEvent({ eventId: "plug.act" });
    await evt.success();
    await expect(evt.success()).rejects.toThrow(/already settled with "success"/);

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
