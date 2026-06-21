/**
 * The consent FLOW over a real boot with persona-scoped tRPC clients: staff
 * requests consent; the parent grants (or refuses); cross-role + lifecycle floors
 * hold (staff can't grant, a parent can't request, revoke-before-grant → CONFLICT,
 * wrong role → FORBIDDEN). Edges seeded through the real DirectoryService.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { consentBackendPlugin, type ConsentRouter } from "./index.js";

const M = "m-9";
const staffPersona = { id: "casey", kind: "case_manager" };
const familyPersona = { id: "pat", kind: "family" };

/** Read an SSE body stream until `marker` appears (or time out); returns the buffer. */
async function readSSEUntil(reader: ReadableStreamDefaultReader<Uint8Array>, marker: string, budgetMs = 3000): Promise<string> {
  const decoder = new TextDecoder();
  let buf = "";
  const start = performance.now();
  while (performance.now() - start < budgetMs) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    if (buf.includes(marker)) return buf;
  }
  throw new Error(`SSE: never saw "${marker}"; got: ${buf}`);
}

async function boot(): Promise<TestBackend> {
  let dir: DirectoryService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({ deps: { directory: directoryServiceRef }, init: ({ directory }) => void (dir = directory) });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, consentBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return t;
}

describe("consent FLOW — full chain over a real boot", () => {
  it("staff requests; the parent grants; cross-role + lifecycle floors hold", async () => {
    const t = await boot();
    const staff = t.client<ConsentRouter>("consent", staffPersona);
    const parent = t.client<ConsentRouter>("consent", familyPersona);
    try {
      // staff requests consent → requested
      const requested = await staff.request.mutate({ matterId: M, purpose: "initial_evaluation", summary: "Eval consent" });
      expect(requested.state).toBe("requested");
      expect(requested.purpose).toBe("initial_evaluation");
      const workflowId = requested.id;

      // a parent cannot request; staff cannot grant (responder role floor)
      await expect(parent.request.mutate({ matterId: M, purpose: "other", summary: "x" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
      await expect(staff.grant.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // revoke before grant → CONFLICT (machine guard)
      await expect(parent.revoke.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });

      // the parent grants → granted, responder recorded
      const granted = await parent.grant.mutate({ workflowId });
      expect(granted.state).toBe("granted");
      expect(granted.responderPartyId).toBe("pat");

      // both roles with matter access can read the state
      expect((await staff.getConsent.query({ workflowId })).state).toBe("granted");

      // the parent revokes → revoked, original responder preserved
      const revoked = await parent.revoke.mutate({ workflowId });
      expect(revoked.state).toBe("revoked");
      expect(revoked.responderPartyId).toBe("pat");
    } finally {
      await t.stop();
    }
  });

  it("the parent can refuse instead of grant (requested → refused)", async () => {
    const t = await boot();
    const staff = t.client<ConsentRouter>("consent", staffPersona);
    const parent = t.client<ConsentRouter>("consent", familyPersona);
    try {
      const { id: workflowId } = await staff.request.mutate({ matterId: M, purpose: "reevaluation", summary: "s" });
      const refused = await parent.refuse.mutate({ workflowId });
      expect(refused.state).toBe("refused");
      // refused is terminal — revoke is a no-op CONFLICT
      await expect(parent.revoke.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    } finally {
      await t.stop();
    }
  });

  it("listConsents returns the matter's consents; a non-member is denied", async () => {
    const t = await boot();
    const staff = t.client<ConsentRouter>("consent", staffPersona);
    const parent = t.client<ConsentRouter>("consent", familyPersona);
    try {
      await staff.request.mutate({ matterId: M, purpose: "initial_evaluation", summary: "a" });
      await staff.request.mutate({ matterId: M, purpose: "reevaluation", summary: "b" });
      // a member (parent) sees both consents on the matter.
      const list = await parent.listConsents.query({ matterId: M });
      expect(list.map((c) => c.purpose).sort()).toEqual(["initial_evaluation", "reevaluation"]);
      // a stranger (no edge) cannot read the matter's consents.
      await expect(
        t.client<ConsentRouter>("consent", { id: "stranger", kind: "case_manager" }).listConsents.query({ matterId: M }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    } finally {
      await t.stop();
    }
  });

  it("a staff REQUEST pushes a realtime signal on consent/notices (the parent's live cue)", async () => {
    // Regression: a two-context test caught `request` NOT publishing, so a parent's
    // already-open tab never saw the new request. grant/refuse/revoke publish via
    // advance(); request must too.
    const t = await boot();
    const staff = t.client<ConsentRouter>("consent", staffPersona);
    try {
      const res = await t.backend.app.fetch(new Request("http://x/api/events?topics=consent/notices"));
      const reader = res.body?.getReader();
      if (reader === undefined) throw new Error("no SSE body");
      await readSSEUntil(reader, "event: ready"); // subscription live — no publish/subscribe race
      await staff.request.mutate({ matterId: M, purpose: "initial_evaluation", summary: "Eval consent" });
      const frame = await readSSEUntil(reader, "event: consent/notices"); // the push arrived
      expect(frame).toContain("consent/notices");
    } finally {
      await t.stop();
    }
  });

  it("a persona with NO edge to the matter is denied (matter-access floor)", async () => {
    const t = await boot();
    // a case manager who is NOT on this matter's caseload
    const stranger = t.client<ConsentRouter>("consent", { id: "other-cm", kind: "case_manager" });
    try {
      await expect(stranger.request.mutate({ matterId: M, purpose: "other", summary: "x" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
    } finally {
      await t.stop();
    }
  });
});
