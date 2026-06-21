/**
 * Cross-plugin coordination contract tests (Tranche H.1 hardening
 * loop, rotation 4 / iter 42).
 *
 * Pins the framework's behavior when TWO plugins both participate in
 * access-control flows — one with a named policy, the other with an
 * open policy that calls into the gated one via ctx.actions.run.
 *
 * Four properties pinned:
 *
 *   1. Principal propagates across ctx.actions.run — the parent
 *      call's principal becomes the child call's principal for policy
 *      evaluation (no silent persona-swap mid-chain).
 *
 *   2. Denials in the child plugin don't bleed into the parent — the
 *      parent's audit rows stay attributed to the parent's plugin id;
 *      the child's denial row attributes to the child.
 *
 *   3. correlationId threads end-to-end — every audit row produced by
 *      the chain (parent's begin/success, child's denied) shares the
 *      same chain-level correlation id.
 *
 *   4. Denial audit rows land under the gated plugin's namespace —
 *      pluginId on the denial row is the OWNER of the denied action,
 *      not the calling plugin. Forensic queries asking "which actions
 *      did this user fail at?" must scope correctly.
 *
 * These properties were partially exercised in iter 27 (the chained-
 * denial tests use shared registry mechanics). This file adds a
 * cleaner harness-level test that wires real createTestHost with two
 * synthetic plugins — closer to how production composition works.
 */
import { describe, expect, it } from "vitest";
import {
  definePlugin,
  defineServerAction,
  type AccessPrincipal,
  type Plugin,
  type PolicyRef,
  type TargetShape,
} from "@plugin/core";
import { createTestHost } from "../createTestHost.js";

const NO_TARGET: TargetShape = {};
const OPEN: PolicyRef = { kind: "open", reason: "cross-plugin test caller" };
const ALICE: AccessPrincipal = { personId: "alice", kind: "case_manager" };
const BOB: AccessPrincipal = { personId: "bob", kind: "parent" };

/**
 * Gated plugin: contributes a named policy that requires the
 * principal's kind to be "case_manager." Implementation calls
 * canPerform via a stub registered through createTestHost's
 * `apis` override.
 *
 * The plugin's accessControl declares the policy + a single
 * predicate so the boot graph validator accepts the manifest.
 * canPerform delegates to a test-injected stub via the
 * accessControlApiRef override seam.
 */
function gatedPlugin(): Plugin {
  return definePlugin({
    id: "gated",
    version: "1",
    contributes: {
      serverActions: {
        adjustGrade: defineServerAction({
          name: "adjustGrade",
          policy: "gated.adjustGrade",
          targetShape: NO_TARGET,
          validateInput: () => undefined,
          async handler() {
            return "grade-adjusted";
          },
        }),
      },
      accessControl: {
        personaKinds: [{ id: "case_manager" }, { id: "parent" }],
        nodeKinds: [{ id: "person" }],
        predicates: [
          {
            id: "gated.ROLE",
            subjectKind: "person",
            objectKind: "person",
          },
        ],
        policies: [
          {
            id: "gated.adjustGrade",
            requires: { role: "case_manager" },
          },
        ],
      },
    },
  });
}

/**
 * Caller plugin: open-policy action that fans out into the gated
 * plugin via ctx.actions.run. Captures the child's result so the
 * test can assert on bleed-through (or lack thereof).
 */
function callerPlugin(
  capture: (childResult: { ok: boolean; error?: string }) => void,
): Plugin {
  return definePlugin({
    id: "caller",
    version: "1",
    contributes: {
      serverActions: {
        fanout: defineServerAction({
          name: "fanout",
          policy: OPEN,
          targetShape: NO_TARGET,
          validateInput: () => undefined,
          async handler(_input, ctx) {
            const evt = ctx.auditor.createEvent({ eventId: "caller.fanout" });
            const child = await ctx.actions.run("gated.adjustGrade", undefined);
            capture(
              child.ok
                ? { ok: true }
                : { ok: false, error: child.error },
            );
            await evt.success();
            return "caller-ok";
          },
        }),
      },
      auditEmitters: ["caller.fanout"],
    },
  });
}

describe("cross-plugin coordination — access control (rotation 4 / iter 42)", () => {
  it("principal propagates from caller to gated child via ctx.actions.run; case_manager passes the gate", async () => {
    let observed: { ok: boolean; error?: string } | undefined;
    const { host } = await createTestHost({
      plugins: [gatedPlugin(), callerPlugin((c) => { observed = c; })],
      layers: [["base", {}]],
    });

    const result = await host.serverActionRegistry.run<string>(
      "caller.fanout",
      undefined,
      {
        actor: "alice",
        principal: ALICE, // case_manager — passes gate
        callId: "chain-allow",
      },
    );
    expect(result.ok).toBe(true);
    // Child saw the principal and allowed.
    expect(observed).toEqual({ ok: true });
  });

  it("denial in child plugin returns to caller; caller's handler continues; audit row attributes to GATED plugin (not CALLER)", async () => {
    let observed: { ok: boolean; error?: string } | undefined;
    const { host } = await createTestHost({
      plugins: [gatedPlugin(), callerPlugin((c) => { observed = c; })],
      layers: [["base", {}]],
    });

    const result = await host.serverActionRegistry.run<string>(
      "caller.fanout",
      undefined,
      {
        actor: "bob",
        principal: BOB, // parent — does NOT pass gate
        callId: "chain-deny",
      },
    );
    // Caller succeeded (it captured the denial and kept running).
    expect(result.ok).toBe(true);
    // Child returned a denial that the caller observed.
    expect(observed?.ok).toBe(false);
    expect(observed?.error).toMatch(/^policy:/);

    const records = host.auditor.writer.drain();
    // Exactly one denial row, attributed to GATED (the owner of the
    // denied action), not CALLER.
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    expect(denials).toHaveLength(1);
    expect(denials[0]?.pluginId).toBe("gated");
    expect(denials[0]?.meta?.action).toBe("gated.adjustGrade");

    // Caller's own audit rows stay under "caller" — no bleed.
    const callerRows = records.filter((r) => r.eventId === "caller.fanout");
    expect(callerRows.length).toBeGreaterThan(0);
    expect(callerRows.every((r) => r.pluginId === "caller")).toBe(true);
  });

  it("correlationId threads end-to-end across the cross-plugin chain (every row carries the same chain id)", async () => {
    const { host } = await createTestHost({
      plugins: [gatedPlugin(), callerPlugin(() => undefined)],
      layers: [["base", {}]],
    });

    await host.serverActionRegistry.run<string>(
      "caller.fanout",
      undefined,
      {
        actor: "bob",
        principal: BOB, // denies in child
        callId: "chain-correlation",
      },
    );

    const records = host.auditor.writer.drain();
    // Every record (caller's begin/success + gated's denied) shares
    // the parent's chain id.
    expect(records.length).toBeGreaterThan(0);
    expect(
      records.every((r) => r.meta?.correlationId === "chain-correlation"),
    ).toBe(true);
  });

  it("denial in child does NOT halt the caller's subsequent ctx.actions.run calls — second sibling call evaluates independently", async () => {
    // Iter 42 extension: a caller that fans out to TWO gated calls
    // (first denies, second... would also deny here since same
    // policy + same principal). Pin that BOTH denials produce
    // separate audit rows under "gated" and the caller's own
    // execution path survives both.
    let firstChild: { ok: boolean } | undefined;
    let secondChild: { ok: boolean } | undefined;
    const fanoutPlugin = definePlugin({
      id: "twocall",
      version: "1",
      contributes: {
        serverActions: {
          twice: defineServerAction({
            name: "twice",
            policy: OPEN,
            targetShape: NO_TARGET,
            validateInput: () => undefined,
            async handler(_i, ctx) {
              const a = await ctx.actions.run("gated.adjustGrade", undefined);
              firstChild = { ok: a.ok };
              const b = await ctx.actions.run("gated.adjustGrade", undefined);
              secondChild = { ok: b.ok };
              return "two-done";
            },
          }),
        },
      },
    });
    const { host } = await createTestHost({
      plugins: [gatedPlugin(), fanoutPlugin],
      layers: [["base", {}]],
    });

    const result = await host.serverActionRegistry.run<string>(
      "twocall.twice",
      undefined,
      { actor: "bob", principal: BOB, callId: "chain-two-denies" },
    );
    expect(result.ok).toBe(true);
    expect(firstChild?.ok).toBe(false);
    expect(secondChild?.ok).toBe(false);

    const records = host.auditor.writer.drain();
    const denials = records.filter((r) => r.eventId === "access_control.denied");
    // Two separate denial rows — one per call, both attributed to
    // "gated", both sharing the chain correlationId.
    expect(denials).toHaveLength(2);
    expect(denials.every((d) => d.pluginId === "gated")).toBe(true);
    expect(denials.every((d) => d.meta?.action === "gated.adjustGrade")).toBe(
      true,
    );
    expect(denials.every((d) => d.callId === "chain-two-denies")).toBe(true);
  });
});
