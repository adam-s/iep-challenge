/**
 * Audit-invariant tests for chained denials (Tranche H.1 hardening
 * loop, rotation 7 / framework-integration).
 *
 * Pins three claims the H.1 architecture makes about denied calls
 * across `ctx.actions.run`:
 *
 *   1. EXACTLY ONE `access_control.denied` row per denied call —
 *      not zero, not two. The row is attributed to the plugin that
 *      owns the denied action, NOT the calling plugin.
 *   2. A parent denial short-circuits BEFORE the handler runs, so
 *      no child action gets a chance to fire. Zero downstream
 *      denial rows; zero handler-side audit rows from the parent.
 *   3. A child denial inside `ctx.actions.run` returns the deny to
 *      the parent handler (which is free to continue). The denial
 *      row carries the chain's `correlationId` so investigators can
 *      reconstruct the cascade.
 *
 * These properties weren't pinned by H.1.1's test pass — the
 * existing chain tests in serverActionRegistry.test.ts exercise
 * correlationId + actor propagation under OPEN policies, but not
 * denial behavior in chained scenarios.
 */
import { describe, expect, it } from "vitest";
import {
  defineServerAction,
  type AccessControlApi,
  type AccessPrincipal,
  type CanResult,
  type TargetShape,
} from "@plugin/core";
import { Auditor } from "./auditor.js";
import { InMemoryAuditWriter } from "./auditWriter.js";
import { ServerActionRegistry } from "./serverActionRegistry.js";

const NO_TARGET: TargetShape = {};

/**
 * Stub `AccessControlApi` driven by a map of `{ action → boolean }`.
 * `true` → policy passes; `false` → policy denies with a stable
 * reason. Any action not in the map allows by default — keeps the
 * test setup minimal.
 */
function stubAccessControl(decisions: Record<string, boolean>): AccessControlApi {
  return {
    async canPerform(
      action: string,
      _target: Readonly<Record<string, unknown>>,
      _principal: AccessPrincipal,
    ): Promise<CanResult> {
      const allow = decisions[action] ?? true;
      if (allow) return { ok: true };
      return {
        ok: false,
        reason: `stub deny of "${action}"`,
        policyId: action,
      };
    },
    async loadActiveEdges() {
      return [];
    },
  };
}

const ALICE: AccessPrincipal = { personId: "alice", kind: "person" };

describe("chained denials — audit invariant (H.1 hardening / rotation 7)", () => {
  it("a child denial inside ctx.actions.run produces EXACTLY ONE access_control.denied row, attributed to the child's plugin", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("upstream", ["upstream.fired"]);
    auditor.declareEmitters("downstream", ["downstream.received"]);
    const r = new ServerActionRegistry({
      auditor,
      // Upstream's policy passes; downstream's denies.
      accessControl: stubAccessControl({
        "upstream.fired": true,
        "downstream.received": false,
      }),
    });

    let childResult: unknown;
    const downstream = defineServerAction({
      name: "received",
      policy: "downstream.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        // If this handler ever runs, the test fails: policy should
        // have denied before reaching here.
        ctx.auditor.createEvent({ eventId: "downstream.received" });
        return "should-not-run";
      },
    });
    r.register("downstream", downstream);

    const upstream = defineServerAction({
      name: "fired",
      policy: "upstream.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "upstream.fired" });
        childResult = await ctx.actions.run("downstream.received", undefined);
        await evt.success();
        return "ok";
      },
    });
    r.register("upstream", upstream);

    const result = await r.run("upstream.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-child-deny",
    });

    // The parent succeeded; the child denied.
    expect(result.ok).toBe(true);
    expect(childResult).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^policy:/) as never,
    });

    const records = writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    const denial = denials[0]!;
    // The denial is attributed to DOWNSTREAM — the plugin that owns
    // the denied action — not to the upstream caller.
    expect(denial.pluginId).toBe("downstream");
    expect(denial.outcome).toBe("denied");
    expect(denial.callId).toBe("chain-child-deny");
    expect(denial.meta?.action).toBe("downstream.received");
    expect(denial.meta?.correlationId).toBe("chain-child-deny");
    expect(denial.meta?.policyId).toBe("downstream.received");
    expect(denial.meta?.principalId).toBe("alice");
    // The downstream handler never ran → no begin/success/fail for
    // downstream.received.
    const downstreamHandlerRows = records.filter(
      (r) => r.eventId === "downstream.received",
    );
    expect(downstreamHandlerRows).toHaveLength(0);
  });

  it("a parent denial short-circuits BEFORE the handler runs; zero downstream rows of any kind", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("upstream", ["upstream.fired"]);
    auditor.declareEmitters("downstream", ["downstream.received"]);
    const r = new ServerActionRegistry({
      auditor,
      // Parent denies — child decision doesn't matter; should never
      // be reached.
      accessControl: stubAccessControl({
        "upstream.fired": false,
        "downstream.received": true,
      }),
    });

    let downstreamRan = false;
    const downstream = defineServerAction({
      name: "received",
      policy: "downstream.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        downstreamRan = true;
        ctx.auditor.createEvent({ eventId: "downstream.received" });
        return "ran";
      },
    });
    r.register("downstream", downstream);

    let upstreamRan = false;
    const upstream = defineServerAction({
      name: "fired",
      policy: "upstream.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        upstreamRan = true;
        ctx.auditor.createEvent({ eventId: "upstream.fired" });
        await ctx.actions.run("downstream.received", undefined);
        return "ok";
      },
    });
    r.register("upstream", upstream);

    const result = await r.run("upstream.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-parent-deny",
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected denial");
    expect(result.error).toMatch(/^policy:/);
    expect(upstreamRan).toBe(false);
    expect(downstreamRan).toBe(false);

    const records = writer.drain();
    // Exactly one denial row — for upstream — and zero handler-side
    // audit rows from either plugin.
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    expect(denials[0]?.pluginId).toBe("upstream");
    expect(denials[0]?.meta?.action).toBe("upstream.fired");
    const handlerRows = records.filter(
      (r) =>
        r.eventId === "upstream.fired" || r.eventId === "downstream.received",
    );
    expect(handlerRows).toHaveLength(0);
  });

  it("a three-level chain with denial at the deepest level produces EXACTLY ONE denial, attributed to the deepest plugin", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("a", ["a.fired"]);
    auditor.declareEmitters("b", ["b.fired"]);
    auditor.declareEmitters("c", ["c.received"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: stubAccessControl({
        "a.fired": true,
        "b.fired": true,
        "c.received": false,
      }),
    });

    const c = defineServerAction({
      name: "received",
      policy: "c.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        ctx.auditor.createEvent({ eventId: "c.received" });
        return "c-ran";
      },
    });
    r.register("c", c);

    const b = defineServerAction({
      name: "fired",
      policy: "b.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "b.fired" });
        await ctx.actions.run("c.received", undefined);
        await evt.success();
        return "b-ran";
      },
    });
    r.register("b", b);

    const a = defineServerAction({
      name: "fired",
      policy: "a.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "a.fired" });
        await ctx.actions.run("b.fired", undefined);
        await evt.success();
        return "a-ran";
      },
    });
    r.register("a", a);

    await r.run("a.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-3-level",
    });

    const records = writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    const denial = denials[0]!;
    expect(denial.pluginId).toBe("c");
    expect(denial.meta?.action).toBe("c.received");
    expect(denial.callId).toBe("chain-3-level");
    expect(denial.meta?.correlationId).toBe("chain-3-level");

    // a + b handlers DID run (their policies allowed); their audit
    // rows carry the same correlationId so the investigation can
    // walk the chain from a → b → c.denied.
    const correlationIds = records.map((r) => r.meta?.correlationId);
    expect(correlationIds.every((cid) => cid === "chain-3-level")).toBe(true);

    // No `c.received` handler-side rows.
    const cHandlerRows = records.filter((r) => r.eventId === "c.received");
    expect(cHandlerRows).toHaveLength(0);
  });

  it("principal inheritance — child sees the parent's principal even when actor is overridden (rotation 4)", async () => {
    // The cross-plugin chain's persona-of-record is the chain's
    // persona, NOT the per-call actor. A bridge actor (audit
    // attribution) is separable from the principal (policy
    // decision input). This pins:
    //   parent.principal = ALICE
    //   parent → child: opts.actor = "bridge"
    //   child sees: ctx.actor = "bridge" (overridden)
    //               principal = ALICE (inherited, NOT overridden)
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("upstream", ["upstream.fired"]);
    auditor.declareEmitters("downstream", ["downstream.received"]);

    // Stub access-control that records the principal it saw.
    const observed: AccessPrincipal[] = [];
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform(
          _action: string,
          _target: Readonly<Record<string, unknown>>,
          principal: AccessPrincipal,
        ): Promise<CanResult> {
          observed.push(principal);
          return { ok: true };
        },
        async loadActiveEdges() {
          return [];
        },
      },
    });

    let childActor: string | undefined;
    const downstream = defineServerAction({
      name: "received",
      policy: "downstream.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        childActor = ctx.actor;
        const evt = ctx.auditor.createEvent({ eventId: "downstream.received" });
        await evt.success();
        return "ok";
      },
    });
    r.register("downstream", downstream);

    const upstream = defineServerAction({
      name: "fired",
      policy: "upstream.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_input, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "upstream.fired" });
        await ctx.actions.run("downstream.received", undefined, {
          actor: "bridge",
        });
        await evt.success();
        return "ok";
      },
    });
    r.register("upstream", upstream);

    await r.run("upstream.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-principal-inherit",
    });

    // Both calls saw the SAME principal (ALICE). The actor
    // override only affected ctx.actor + audit attribution.
    expect(observed).toHaveLength(2);
    expect(observed[0]).toEqual(ALICE);
    expect(observed[1]).toEqual(ALICE);

    // ctx.actor inside the child handler IS the overridden bridge.
    expect(childActor).toBe("bridge");

    // Audit rows record the bridge actor for the downstream row,
    // alice for the upstream row.
    const records = writer.drain();
    const downstreamBegin = records.find(
      (r) => r.eventId === "downstream.received" && r.outcome === "begin",
    );
    expect(downstreamBegin?.meta?.actor).toBe("bridge");
    const upstreamBegin = records.find(
      (r) => r.eventId === "upstream.fired" && r.outcome === "begin",
    );
    expect(upstreamBegin?.meta?.actor).toBe("alice");

    // CorrelationId stays one across the chain regardless of
    // actor override.
    expect(downstreamBegin?.meta?.correlationId).toBe(
      "chain-principal-inherit",
    );
    expect(upstreamBegin?.meta?.correlationId).toBe(
      "chain-principal-inherit",
    );
  });

  it("cross-action call site has NO API to override the parent's principal (rotation 4)", async () => {
    // Pinning the contract: opts on ctx.actions.run is typed as
    // { actor?: string }. There is intentionally no `principal`
    // key. The chain's principal is the chain's principal —
    // switching personas mid-chain would defeat the forensic
    // guarantee that one user did one cascade.
    //
    // This test exercises the RUNTIME path: even if a caller
    // sneaks an extra { principal: ... } key past TS via `as`,
    // the registry's crossActions.run helper does NOT forward it.
    // The child's policy still sees the parent's principal.
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("up", ["up.fired"]);
    auditor.declareEmitters("down", ["down.received"]);
    const observed: AccessPrincipal[] = [];
    const r = new ServerActionRegistry({
      auditor,
      accessControl: {
        async canPerform(
          _a: string,
          _t: Readonly<Record<string, unknown>>,
          principal: AccessPrincipal,
        ): Promise<CanResult> {
          observed.push(principal);
          return { ok: true };
        },
        async loadActiveEdges() {
          return [];
        },
      },
    });

    const down = defineServerAction({
      name: "received",
      policy: "down.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        ctx.auditor.createEvent({ eventId: "down.received" });
        return "ok";
      },
    });
    r.register("down", down);

    const up = defineServerAction({
      name: "fired",
      policy: "up.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        ctx.auditor.createEvent({ eventId: "up.fired" });
        // Sneak an extra `principal` key past TS via `as unknown
        // as { actor?: string }`. The registry's crossActions.run
        // accepts only `actor`; any extra fields are dropped.
        await ctx.actions.run("down.received", undefined, {
          actor: "bridge",
          principal: { personId: "evil-impersonator", kind: "admin" },
        } as unknown as { actor?: string });
        return "ok";
      },
    });
    r.register("up", up);

    await r.run("up.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-principal-no-override",
    });

    // Two principal evaluations; BOTH should be ALICE. The smuggled
    // principal in the cross-action call site must NOT propagate.
    expect(observed).toHaveLength(2);
    expect(observed[0]).toEqual(ALICE);
    expect(observed[1]).toEqual(ALICE);
  });

  it("a child denial does NOT contaminate the parent's audit attribution — parent rows stay under the parent's plugin id", async () => {
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("upstream", ["upstream.fired"]);
    auditor.declareEmitters("downstream", ["downstream.received"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: stubAccessControl({
        "upstream.fired": true,
        "downstream.received": false,
      }),
    });

    const downstream = defineServerAction({
      name: "received",
      policy: "downstream.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        return "x";
      },
    });
    r.register("downstream", downstream);

    const upstream = defineServerAction({
      name: "fired",
      policy: "upstream.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "upstream.fired" });
        await ctx.actions.run("downstream.received", undefined);
        await evt.success();
        return "ok";
      },
    });
    r.register("upstream", upstream);

    await r.run("upstream.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-isolation",
    });

    const records = writer.drain();
    const upstreamRows = records.filter((r) => r.eventId === "upstream.fired");
    expect(upstreamRows.length).toBeGreaterThan(0);
    // Every upstream.fired row's pluginId stays "upstream" — no
    // bleed from the downstream denial.
    expect(upstreamRows.every((r) => r.pluginId === "upstream")).toBe(true);
    const denial = records.find((r) => r.eventId === "access_control.denied");
    expect(denial?.pluginId).toBe("downstream");
  });

  it("mid-chain denial in a 3-level cascade: exactly one row attributed to the middle plugin; root continues; leaf never runs (iter 27)", async () => {
    // The existing 3-level test pins denial at the DEEPEST level.
    // This test pins denial at the MIDDLE level — a→b→c where b
    // denies. Three properties asserted together:
    //   1. exactly 1 access_control.denied row across the whole chain
    //   2. that row's meta.action is "b.fired" — not "a.fired" (the
    //      origin) and not "c.received" (the unreached leaf)
    //   3. the root (a) can recover from the child denial and keep
    //      running; its handler completes and its success rows land
    //   4. the leaf (c) handler never runs — no c.* rows at all
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("a", ["a.fired", "a.after"]);
    auditor.declareEmitters("b", ["b.fired"]);
    auditor.declareEmitters("c", ["c.received"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: stubAccessControl({
        "a.fired": true,
        "b.fired": false, // ← middle denies
        "c.received": true, // would allow but never reached
      }),
    });

    let cRan = false;
    const c = defineServerAction({
      name: "received",
      policy: "c.received",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        cRan = true;
        const evt = ctx.auditor.createEvent({ eventId: "c.received" });
        await evt.success();
        return "c-ran";
      },
    });
    r.register("c", c);

    let bRan = false;
    const b = defineServerAction({
      name: "fired",
      policy: "b.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        bRan = true;
        const evt = ctx.auditor.createEvent({ eventId: "b.fired" });
        await ctx.actions.run("c.received", undefined);
        await evt.success();
        return "b-ran";
      },
    });
    r.register("b", b);

    let aChildResult: { ok: boolean } | undefined;
    const a = defineServerAction({
      name: "fired",
      policy: "a.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "a.fired" });
        aChildResult = await ctx.actions.run("b.fired", undefined);
        // Root recovers from child denial and emits a follow-up event.
        ctx.auditor.createEvent({ eventId: "a.after" });
        await evt.success();
        return "a-ran";
      },
    });
    r.register("a", a);

    const result = await r.run("a.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-mid-deny",
    });

    // Root completed.
    expect(result.ok).toBe(true);
    // Root saw the child denial.
    expect(aChildResult?.ok).toBe(false);
    // Middle's handler short-circuited at policy stage — never entered.
    expect(bRan).toBe(false);
    // Leaf never ran (its parent denied).
    expect(cRan).toBe(false);

    const records = writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    // Exactly one denial — the middle one.
    expect(denials).toHaveLength(1);
    const denial = denials[0]!;
    expect(denial.pluginId).toBe("b");
    expect(denial.meta?.action).toBe("b.fired");
    expect(denial.meta?.action).not.toBe("a.fired");
    expect(denial.meta?.action).not.toBe("c.received");
    expect(denial.callId).toBe("chain-mid-deny");
    expect(denial.meta?.correlationId).toBe("chain-mid-deny");
    // No c-handler rows.
    expect(records.filter((r) => r.eventId === "c.received")).toHaveLength(0);
    // No b-handler rows (handler never ran).
    expect(records.filter((r) => r.eventId === "b.fired")).toHaveLength(0);
    // a-handler rows present — including the a.after row emitted AFTER
    // the child denial. Pins that a child denial in the chain doesn't
    // implicitly abort the parent.
    const aRows = records.filter(
      (r) => r.eventId === "a.fired" || r.eventId === "a.after",
    );
    expect(aRows.length).toBeGreaterThan(0);
    // Every row in the chain (denial + a's rows) shares the chain id.
    expect(records.every((r) => r.meta?.correlationId === "chain-mid-deny")).toBe(
      true,
    );
  });

  it("multiple sibling denials under one parent: each gets its own row; all share the parent's correlationId (iter 27)", async () => {
    // Parent makes TWO ctx.actions.run calls. Both children deny.
    // Pins:
    //   - two denial rows, not one (each call audited separately)
    //   - each row's meta.action names the correct child action
    //   - both rows share the parent's chain callId
    //   - parent's pluginId attribution stays "parent" on its own rows
    //     (one denial doesn't contaminate the other's attribution)
    const writer = new InMemoryAuditWriter();
    const auditor = new Auditor(writer);
    auditor.declareEmitters("parent", ["parent.fired"]);
    auditor.declareEmitters("child1", ["child1.act"]);
    auditor.declareEmitters("child2", ["child2.act"]);
    const r = new ServerActionRegistry({
      auditor,
      accessControl: stubAccessControl({
        "parent.fired": true,
        "child1.act": false,
        "child2.act": false,
      }),
    });

    const child1 = defineServerAction({
      name: "act",
      policy: "child1.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        return "1";
      },
    });
    r.register("child1", child1);
    const child2 = defineServerAction({
      name: "act",
      policy: "child2.act",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler() {
        return "2";
      },
    });
    r.register("child2", child2);

    const parent = defineServerAction({
      name: "fired",
      policy: "parent.fired",
      targetShape: NO_TARGET,
      validateInput: () => undefined,
      async handler(_i, ctx) {
        const evt = ctx.auditor.createEvent({ eventId: "parent.fired" });
        await ctx.actions.run("child1.act", undefined);
        await ctx.actions.run("child2.act", undefined);
        await evt.success();
        return "ok";
      },
    });
    r.register("parent", parent);

    await r.run("parent.fired", undefined, {
      actor: "alice",
      principal: ALICE,
      callId: "chain-sibling-denials",
    });

    const records = writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    // Two denials — one per attempted call.
    expect(denials).toHaveLength(2);
    // Each denial names its own action and plugin.
    const byAction = new Map(denials.map((d) => [d.meta?.action, d]));
    expect(byAction.get("child1.act")?.pluginId).toBe("child1");
    expect(byAction.get("child2.act")?.pluginId).toBe("child2");
    // Both share the parent's chain id.
    expect(denials.every((d) => d.callId === "chain-sibling-denials")).toBe(
      true,
    );
    expect(
      denials.every((d) => d.meta?.correlationId === "chain-sibling-denials"),
    ).toBe(true);
    // Parent's own rows stay attributed to "parent".
    const parentRows = records.filter((r) => r.eventId === "parent.fired");
    expect(parentRows.length).toBeGreaterThan(0);
    expect(parentRows.every((r) => r.pluginId === "parent")).toBe(true);
  });
});
