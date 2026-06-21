import { describe, expect, it } from "vitest";
import { defineServerAction, type PolicyRef, type TargetShape } from "@plugin/core";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter } from "./auditWriter.js";
import { ServerActionRegistry } from "./serverActionRegistry.js";

// Every defineServerAction call in this file is a registry-mechanic
// test; the access-control machinery isn't wired (no `accessControl`
// passed to the registry constructor), so every action declares
// itself open. The fields are required by the type but the runtime
// path treats them as no-ops in the absence of an accessControl impl.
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
    // The catch block at serverActionRegistry.ts:284-291 handles
    // both Error and non-Error throws. Pin the non-Error path:
    // validators that `throw "msg"` or `throw 42` or
    // `throw { code: "x" }` produce a stable error message using
    // String(err). Without this pin, a future refactor that
    // assumed err instanceof Error would crash on `.message` of
    // undefined and turn a 4xx into a 500.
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
      // Default Object.prototype.toString() → "[object Object]" —
      // pin the exact stringification so a regression that switched
      // to JSON.stringify or a custom serializer surfaces here.
      expect(objResult.error).toContain("input validation failed");
      expect(objResult.error).toContain("[object Object]");
    }
  });

  it("validateInput throwing does NOT write an access_control.denied audit row (iter 30 contract pin)", async () => {
    // The denial-row channel is for POLICY-stage denials only.
    // validateInput runs BEFORE policy and BEFORE deps resolution
    // (serverActionRegistry.ts:281-292), so a throw here is an
    // operational error, not a security denial. The auditor must
    // NOT write to access_control.denied for it — that channel
    // is the "what did this user try to do that they couldn't"
    // forensic trail, not a generic error log.
    //
    // Pinning this contract guards against a future refactor that
    // "helpfully" routes all run() failures through #recordDenial.
    // Such a refactor would pollute the denial channel with input
    // validation errors and break any audit query that counts
    // denials as security events.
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

    // The parent's callId reaches the child unchanged.
    expect(upstreamCallId).toBe("chain-1");
    expect(downstreamCallId).toBe("chain-1");

    // Every audit record carries the chain's correlationId — both
    // upstream's begin/success and downstream's begin/success.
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
    // The normalize stage is meant to be a pure projection of
    // input + deps into the target bag. Every side-effect surface
    // on the handler's ctx must throw inside normalize so misuse
    // surfaces as a loud error rather than a silent quirk.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          return { ok: true };
        },
        async loadActiveEdges() {
          return [];
        },
      },
    });
    const observed: { surface: string; threw: boolean }[] = [];
    // Named policy (not OPEN) — normalize only runs for named
    // policies (open skips evaluation entirely).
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
            // For async surfaces, the rejection lives on the
            // returned promise — await it to surface.
            if (ret instanceof Promise) await ret;
          } catch {
            threw = true;
          }
          observed.push({ surface, threw });
        }
        // ctx.actor / ctx.callId / ctx.deps / ctx.pluginId stay
        // readable (reads are OK; writes are not). Sanity:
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

    // Every side-effect surface threw. ANY surface that doesn't is
    // a silent fan-out vector during the normalize stage.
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
    // External-review-inspired probe: plugin-A's handler used
    // to be able to publish to plugin-B's realtime topic
    // (qualified-name string was just forwarded). That bypasses
    // policy from a subscriber's POV (the publishing action
    // had a different plugin's gating).
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    // Stub realtime shared bus that records what landed.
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
          // Plugin-A tries to publish to plugin-B's topic.
          ctx.realtime.publish("other-plugin.fake", { spoof: true });
        } catch (err) {
          threw = err instanceof Error ? err : new Error(String(err));
        }
        // Legitimate self-publish — must work.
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
    // Only the legitimate self-publish landed.
    expect(landed).toEqual([
      { name: "plug.legitimate", payload: { ok: true } },
    ]);
  });

  it("calling run() with an unknown action name returns an error without writing an audit row (contract pinned)", async () => {
    // Unknown action → there's no plugin to attribute the
    // audit to. The current contract: return ok:false with an
    // error message; DO NOT write an audit row. An attacker
    // probing action names leaves no audit trace via this path.
    //
    // This is documented as the contract; if a future change
    // adds a framework-level "access_control.unknown_action"
    // event, the contract changes and this test changes with it.
    // For now: pin the silence.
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
    // Audit log is EXACTLY unchanged. No row of any kind landed
    // for this attempt.
    expect(writer.drain().length).toBe(before);
  });

  it("a handler cannot spoof framework-stamped audit meta via ctx.auditor.createEvent (external P1)", async () => {
    // Before the fix, `meta: { actor, correlationId, ...policyMeta,
    // ...handlerMeta }` let handlerMeta win on collision — a
    // malicious handler could rename actor/correlationId/policy*
    // on the BEGIN record. Now framework keys are spread LAST,
    // and the reserved-keys set in auditor.ts strips overrides
    // from success/fail extra meta too.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("plug", ["plug.act"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform() {
          return { ok: true };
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
    // Both the begin AND the success row carry the FRAMEWORK
    // values, not the handler's attempted overrides.
    for (const row of records) {
      expect(row.meta?.actor).toBe("alice");
      expect(row.meta?.correlationId).toBe("chain-real");
      expect(row.meta?.policyId).toBe("plug.act");
      expect(row.meta?.policyMode).toBe("named");
      // Non-reserved key passed through.
      expect(row.meta?.note).toBe("real handler meta");
    }
  });

  it("explicit options.principal wins over principalResolver — resolver never called (iter 40 coverage gap)", async () => {
    // The contract at serverActionRegistry.ts:610-613:
    //   "Explicit `options.principal` wins; otherwise call the
    //    production-side resolver."
    // Pin it: when both are provided, the resolver is NOT invoked
    // and canPerform sees the explicit principal. This matters
    // for tests that explicitly pass a principal (e.g. impersonate
    // a persona) against a host that also has a real resolver
    // wired — the explicit value must override.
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
    // The resolver was never invoked.
    expect(resolverCalls).toBe(0);
    // canPerform saw the EXPLICIT principal, not the resolver's.
    expect(observedPrincipals).toEqual([
      { personId: "explicit-alice", kind: "case_manager" },
    ]);
  });

  it("principalResolver returning undefined → named policy denies fail-closed (iter 40 coverage gap)", async () => {
    // The contract at serverActionRegistry.ts:630-646: a named
    // policy requires a principal. When neither the explicit
    // principal nor the resolver yields one, the registry denies
    // BEFORE canPerform runs. Pin the undefined-from-resolver
    // path specifically — `principalResolver` may legitimately
    // return undefined for anonymous / unauthenticated requests,
    // and that must fail closed under named policies (not silently
    // skip the check).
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
        async loadActiveEdges() {
          return [];
        },
      },
      // Resolver returns undefined — anonymous request.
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

    // Fail closed: deny + audit row.
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected denial");
    expect(result.error).toMatch(/^policy:/);
    expect(result.error).toMatch(/requires a principalResolver/);
    // canPerform was NOT invoked — the deny short-circuits before
    // policy evaluation, so an open canPerform stub cannot
    // accidentally allow.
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
        async loadActiveEdges() {
          return [];
        },
      },
      // Resolver throws — simulates a DB outage / cookie-decrypt
      // failure / any auth-layer hiccup.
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

    // The contract: resolver throws → fail closed → return a deny,
    // do NOT propagate the throw to the caller. Handler must not
    // run. An audit row must capture the failure mode.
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
