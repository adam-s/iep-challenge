import { describe, expect, it } from "vitest";
import { defineServerAction, type PolicyRef, type TargetShape } from "@plugin/core";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter } from "./auditWriter.js";
import { ServerActionRegistry } from "./serverActionRegistry.js";

const OPEN: PolicyRef = {
  kind: "open",
  reason: "registry unit test — no accessControl wired",
};
const NO_TARGET: TargetShape = {};

describe("ServerActionRegistry", () => {
  it("registers actions under qualified names and lists them", () => {
    const r = new ServerActionRegistry();
    const ping = defineServerAction({
      name: "ping",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      handler: async () => "pong",
    });
    r.register("example", ping);
    expect(r.has("example.ping")).toBe(true);
    expect(r.ids()).toEqual(["example.ping"]);
  });

  it("rejects duplicate qualified-name registrations", () => {
    const r = new ServerActionRegistry();
    const a = defineServerAction({
      name: "x",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      handler: async () => "first",
    });
    r.register("plug", a);
    expect(() => r.register("plug", a)).toThrowError(/duplicate action/);
  });

  it("rejects a named policy id that does not equal the qualified action name", () => {
    const r = new ServerActionRegistry();
    const mismatched = defineServerAction({
      name: "send",
      // Evaluation gates on the qualified name ("plug.send"); a divergent
      // string here would be silently ignored at gate time — reject at boot.
      policy: "plug.wrongName" as PolicyRef,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      handler: async () => "ok",
    });
    expect(() => r.register("plug", mismatched)).toThrowError(
      /must equal the qualified action name/,
    );
  });

  it("accepts a named policy id that equals the qualified action name", () => {
    const r = new ServerActionRegistry();
    const matched = defineServerAction({
      name: "send",
      policy: "plug.send" as PolicyRef,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      handler: async () => "ok",
    });
    expect(() => r.register("plug", matched)).not.toThrow();
    expect(r.has("plug.send")).toBe(true);
  });

  it("returns unknown-action error result for an unregistered name", async () => {
    const r = new ServerActionRegistry();
    const result = await r.run("missing.action", {}, { actor: "u" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("unknown server action");
    }
  });

  it("runs a registered action with validated input + actor in ctx", async () => {
    const r = new ServerActionRegistry();
    let observedCtx: { pluginId: string; actor: string } | undefined;
    const action = defineServerAction<{ name: string }, { greeting: string }>({
      name: "hello",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput(raw): { name: string } {
        if (typeof raw !== "object" || raw === null) throw new Error("input must be object");
        const r2 = raw as Record<string, unknown>;
        if (typeof r2.name !== "string") throw new Error("input.name string required");
        return { name: r2.name };
      },
      async handler(input, ctx) {
        observedCtx = { pluginId: ctx.pluginId, actor: ctx.actor };
        return { greeting: `hi ${input.name}` };
      },
    });
    r.register("example", action);
    const result = await r.run<{ greeting: string }>(
      "example.hello",
      { name: "ada" },
      { actor: "tester" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.greeting).toBe("hi ada");
    }
    expect(observedCtx).toEqual({ pluginId: "example", actor: "tester" });
  });

  it("returns a validation error result when validateInput throws", async () => {
    const r = new ServerActionRegistry();
    const action = defineServerAction({
      name: "x",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput(raw): { n: number } {
        if (typeof raw !== "object" || raw === null) throw new Error("nope");
        return { n: 1 };
      },
      handler: async () => "ok",
    });
    r.register("plug", action);
    const result = await r.run("plug.x", null, { actor: "u" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("input validation failed");
      expect(result.error).toContain("nope");
    }
  });

  it("validateInput throwing a non-Error (string / object) is stringified via String() in the response (iter 30 contract pin)", async () => {

    

    
    
    const r = new ServerActionRegistry();
    const stringThrower = defineServerAction({
      name: "str",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput(): never {
        throw "literal-string-thrown";
      },
      handler: async () => "ok",
    });
    const objectThrower = defineServerAction({
      name: "obj",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput(): never {
        throw { code: 42, info: "bag" };
      },
      handler: async () => "ok",
    });
    r.register("plug", stringThrower);
    r.register("plug", objectThrower);

    const strResult = await r.run("plug.str", null, { actor: "u" });
    expect(strResult.ok).toBe(false);
    if (!strResult.ok) {
      expect(strResult.error).toContain("input validation failed");
      expect(strResult.error).toContain("literal-string-thrown");
    }

    const objResult = await r.run("plug.obj", null, { actor: "u" });
    expect(objResult.ok).toBe(false);
    if (!objResult.ok) {

      
      expect(objResult.error).toContain("input validation failed");
      expect(objResult.error).toContain("[object Object]");
    }
  });

  it("validateInput throwing does NOT write an access_control.denied audit row (iter 30 contract pin)", async () => {

    

    

    

    
    
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const r = new ServerActionRegistry({ auditor });
    const action = defineServerAction({
      name: "bad-input",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput(): never {
        throw new Error("input shape invalid");
      },
      handler: async () => "ok",
    });
    r.register("plug", action);

    const result = await r.run("plug.bad-input", { wrong: "shape" }, {
      actor: "u",
    });
    expect(result.ok).toBe(false);

    const records = writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(0);
  });

  it("captures handler exceptions as error results", async () => {
    const r = new ServerActionRegistry();
    const action = defineServerAction({
      name: "boom",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      handler: async () => {
        throw new Error("kaboom");
      },
    });
    r.register("plug", action);
    const result = await r.run("plug.boom", undefined, { actor: "u" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("kaboom");
    }
  });

  it("propagates ctx.callId as the correlation id through ctx.actions.run, and folds it into every audit record (G.3)", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("upstream", ["upstream.fired"]);
    auditor.declareEmitters("downstream", ["downstream.received"]);
    const r = new ServerActionRegistry({ auditor });

    let upstreamCallId: string | undefined;
    let downstreamCallId: string | undefined;

    const downstream = defineServerAction({
      name: "received",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        downstreamCallId = ctx.callId;
        const evt = ctx.auditor.createEvent({ eventId: "downstream.received" });
        await evt.success();
        return "ok";
      },
    });
    r.register("downstream", downstream);

    const upstream = defineServerAction({
      name: "fired",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        upstreamCallId = ctx.callId;
        const evt = ctx.auditor.createEvent({ eventId: "upstream.fired" });
        await ctx.actions.run("downstream.received", undefined);
        await evt.success();
        return "ok";
      },
    });
    r.register("upstream", upstream);

    await r.run("upstream.fired", undefined, {
      actor: "alice",
      callId: "chain-1",
    });

    expect(upstreamCallId).toBe("chain-1");
    expect(downstreamCallId).toBe("chain-1");

    
    const records = writer.drain();
    expect(records.length).toBeGreaterThanOrEqual(4);
    for (const record of records) {
      expect(record.meta?.correlationId).toBe("chain-1");
      expect(record.meta?.actor).toBe("alice");
    }
    const plugins = records.map((r) => r.pluginId);
    expect(plugins).toContain("upstream");
    expect(plugins).toContain("downstream");
  });

  it("normalize-ctx poison covers every side-effect surface (rotation 6 / completeness)", async () => {

    
    
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          return { ok: true };
        },
        async canRead() {
          return { ok: true as const };
        },
        async filterReadable<T>(_p: string, items: readonly T[]) {
          return items;
        },
        async filterReadableForPrincipals() {
          return new Map();
        },
        async loadActiveEdges() {
          return [];
        },
      },
    });
    const observed: { surface: string; threw: boolean }[] = [];

    const action = defineServerAction<Record<string, never>, undefined>({
      name: "test",
      policy: "plug.test",
      targetShape: NO_TARGET,
      validateInput: () => ({}),
      async normalize(_input, ctx) {
        for (const [surface, fire] of [
          ["actions.run", () => ctx.actions.run("x.y", undefined)] as const,
          [
            "stateMachines.createOrRestore",
            () => ctx.stateMachines.createOrRestore("m", "i", undefined as never),
          ] as const,
          [
            "stateMachines.sendAndPersist",
            () =>
              ctx.stateMachines.sendAndPersist(
                undefined as never,
                undefined as never,
                "i",
                undefined as never,
              ),
          ] as const,
          ["realtime.publish", () => ctx.realtime.publish("t", {})] as const,
          [
            "auditor.createEvent",
            () =>
              ctx.auditor.createEvent({ eventId: "x" }),
          ] as const,
        ]) {
          let threw = false;
          try {
            const ret = fire();

            if (ret instanceof Promise) await ret;
          } catch {
            threw = true;
          }
          observed.push({ surface, threw });
        }

        if (typeof ctx.actor !== "string") throw new Error("actor missing");
        if (typeof ctx.callId !== "string") throw new Error("callId missing");
        return {};
      },
      async handler() {
        return undefined;
      },
    });
    r.register("plug", action);

    await r.run("plug.test", {}, {
      actor: "alice",
      callId: "chain-poison",
    });

    
    const failures = observed.filter((o) => !o.threw);
    expect(failures).toEqual([]);
    expect(observed.map((o) => o.surface).sort()).toEqual([
      "actions.run",
      "auditor.createEvent",
      "realtime.publish",
      "stateMachines.createOrRestore",
      "stateMachines.sendAndPersist",
    ]);
  });

  it("ctx.realtime.publish refuses to publish to another plugin's topic (iter 24 scope check)", async () => {

    

    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    
    const landed: { name: string; payload: unknown }[] = [];
    const r = new ServerActionRegistry({
      auditor,
      realtime: {
        publish: (name, payload) => {
          landed.push({ name, payload });
        },
      },
    });
    let threw: Error | undefined;
    const action = defineServerAction({
      name: "doSpoof",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        try {
          
          ctx.realtime.publish("other-plugin.fake", { spoof: true });
        } catch (err) {
          threw = err instanceof Error ? err : new Error(String(err));
        }
        
        ctx.realtime.publish("plug.legitimate", { ok: true });
        return "ok";
      },
    });
    r.register("plug", action);
    await r.run("plug.doSpoof", undefined, { actor: "alice" });
    expect(threw).toBeDefined();
    expect(threw?.message).toMatch(
      /plugin "plug" tried to publish to realtime topic "other-plugin\.fake"/,
    );
    
    expect(landed).toEqual([
      { name: "plug.legitimate", payload: { ok: true } },
    ]);
  });

  it("calling run() with an unknown action name returns an error without writing an audit row (contract pinned)", async () => {

    

    

    
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const r = new ServerActionRegistry({ auditor });
    const before = writer.drain().length;
    const result = await r.run("nonexistent.action", undefined, {
      actor: "alice",
    });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toContain("unknown server action");
    expect(result.error).toContain("nonexistent.action");

    expect(writer.drain().length).toBe(before);
  });

  it("a handler cannot spoof framework-stamped audit meta via ctx.auditor.createEvent (external P1)", async () => {

    

    
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.act"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          return { ok: true };
        },
        async canRead() {
          return { ok: true as const };
        },
        async filterReadable<T>(_p: string, items: readonly T[]) {
          return items;
        },
        async filterReadableForPrincipals() {
          return new Map();
        },
        async loadActiveEdges() {
          return [];
        },
      },
    });
    const action = defineServerAction({
      name: "act",
      policy: "plug.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        const evt = ctx.auditor.createEvent({
          eventId: "plug.act",
          meta: {
            actor: "evil-impersonator",
            correlationId: "chain-fake",
            policyId: "evil.policy",
            note: "real handler meta",
          },
        });
        await evt.success();
        return "ok";
      },
    });
    r.register("plug", action);
    await r.run("plug.act", undefined, {
      actor: "alice",
      principal: { personId: "alice", kind: "case_manager" },
      callId: "chain-real",
    });
    const records = writer.drain();

    for (const row of records) {
      expect(row.meta?.actor).toBe("alice");
      expect(row.meta?.correlationId).toBe("chain-real");
      expect(row.meta?.policyId).toBe("plug.act");
      expect(row.meta?.policyMode).toBe("named");
      
      expect(row.meta?.note).toBe("real handler meta");
    }
  });

  it("explicit options.principal wins over principalResolver — resolver never called (iter 40 coverage gap)", async () => {

    

    

    let resolverCalls = 0;
    const observedPrincipals: { personId: string; kind: string }[] = [];
    const r = new ServerActionRegistry({
      accessControl: {
        async canPerform(_a, _t, principal) {
          observedPrincipals.push({
            personId: principal.personId,
            kind: principal.kind,
          });
          return { ok: true };
        },
        async canRead() {
          return { ok: true as const };
        },
        async filterReadable<T>(_p: string, items: readonly T[]) {
          return items;
        },
        async filterReadableForPrincipals() {
          return new Map();
        },
        async loadActiveEdges() {
          return [];
        },
      },
      principalResolver: async () => {
        resolverCalls += 1;
        return { personId: "from-resolver", kind: "system" };
      },
    });
    const action = defineServerAction({
      name: "act",
      policy: "plug.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        return "ok";
      },
    });
    r.register("plug", action);

    const result = await r.run("plug.act", undefined, {
      actor: "alice",
      principal: { personId: "explicit-alice", kind: "case_manager" },
    });
    expect(result.ok).toBe(true);
    
    expect(resolverCalls).toBe(0);
    
    expect(observedPrincipals).toEqual([
      { personId: "explicit-alice", kind: "case_manager" },
    ]);
  });

  it("principalResolver returning undefined → named policy denies fail-closed (iter 40 coverage gap)", async () => {

    

    

    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.act"]);
    let canPerformCalls = 0;
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          canPerformCalls += 1;
          return { ok: true };
        },
        async canRead() {
          return { ok: true as const };
        },
        async filterReadable<T>(_p: string, items: readonly T[]) {
          return items;
        },
        async filterReadableForPrincipals() {
          return new Map();
        },
        async loadActiveEdges() {
          return [];
        },
      },
      
      principalResolver: async () => undefined,
    });

    let handlerRan = false;
    const action = defineServerAction({
      name: "act",
      policy: "plug.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        handlerRan = true;
        return "ok";
      },
    });
    r.register("plug", action);

    const result = await r.run("plug.act", undefined, {
      actor: "anon",
      callId: "chain-anon-deny",
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected denial");
    expect(result.error).toMatch(/^policy:/);
    expect(result.error).toMatch(/requires a principalResolver/);

    
    expect(canPerformCalls).toBe(0);
    expect(handlerRan).toBe(false);
    const denials = writer
      .drain()
      .filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    expect(denials[0]?.meta?.action).toBe("plug.act");
    expect(denials[0]?.callId).toBe("chain-anon-deny");
  });

  it("principal resolver that throws fails closed with a denial row (rotation 3 edge case)", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.act"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          return { ok: true };
        },
        async canRead() {
          return { ok: true as const };
        },
        async filterReadable<T>(_p: string, items: readonly T[]) {
          return items;
        },
        async filterReadableForPrincipals() {
          return new Map();
        },
        async loadActiveEdges() {
          return [];
        },
      },

      principalResolver: async () => {
        throw new Error("resolver-DB-outage");
      },
    });

    let handlerRan = false;
    const action = defineServerAction({
      name: "act",
      policy: "plug.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        handlerRan = true;
        return "ok";
      },
    });
    r.register("plug", action);

    const result = await r.run("plug.act", undefined, {
      actor: "alice",
      callId: "chain-resolver-throws",
    });

    
    
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected denial");
    expect(result.error).toMatch(/^policy:/);
    expect(result.error).toContain("resolver-DB-outage");
    expect(handlerRan).toBe(false);
    const denials = writer
      .drain()
      .filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    expect(denials[0]?.meta?.action).toBe("plug.act");
    expect(denials[0]?.callId).toBe("chain-resolver-throws");
  });

  it("ctx.actions.run override actor does not change the correlation id", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("downstream", ["downstream.received"]);
    const r = new ServerActionRegistry({ auditor });

    const downstream = defineServerAction({
      name: "received",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "downstream.received" });
        await evt.success();
        return ctx.actor;
      },
    });
    r.register("downstream", downstream);

    const upstream = defineServerAction({
      name: "fired",
      policy: OPEN,
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        await ctx.actions.run("downstream.received", undefined, {
          actor: "bridge",
        });
        return "ok";
      },
    });
    r.register("upstream", upstream);

    await r.run("upstream.fired", undefined, {
      actor: "alice",
      callId: "chain-2",
    });

    const records = writer.drain();
    const downstreamRecords = records.filter((r) => r.pluginId === "downstream");
    expect(downstreamRecords.length).toBeGreaterThan(0);
    for (const r of downstreamRecords) {
      expect(r.meta?.correlationId).toBe("chain-2");
      expect(r.meta?.actor).toBe("bridge");
    }
  });
});
