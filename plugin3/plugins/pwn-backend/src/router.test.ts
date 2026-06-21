/**
 * The PWN template vertical, proven end-to-end over a real boot with persona-
 * scoped tRPC clients — the full chain in one test: a case manager creates →
 * fills → sends a PWN (the §300.503 gate blocks a premature send), the FERPA
 * read gate hides the draft from the parent and opens on send, the parent
 * acknowledges, and cross-role / lifecycle floors hold (wrong role → 403, replay
 * → 409). Edges are seeded through the real DirectoryService via a probe plugin.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { PWN_BODY_KEYS } from "@keystone/plugin-pwn-common";
import { pwnBackendPlugin, type PwnRouter } from "./index.js";

const M = "m-9";
const staffPersona = { id: "casey", kind: "case_manager" };
const familyPersona = { id: "pat", kind: "family" };
const fullBody = Object.fromEntries(PWN_BODY_KEYS.map((k) => [k, `value for ${k}`])) as Record<string, string>;

async function boot(): Promise<{ t: TestBackend; dir: DirectoryService; docs: DocumentService }> {
  let dir: DirectoryService | undefined;
  let documents: DocumentService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, documents: documentServiceRef },
        init: ({ directory, documents: d }) => {
          dir = directory;
          documents = d;
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, documentServiceFactory, directoryServiceFactory, pwnBackendPlugin, seed],
  });
  // Seed the caseload: casey case-manages m-9, pat is its guardian.
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return { t, dir: dir!, docs: documents! };
}

describe("PWN vertical — full chain over a real boot", () => {
  it("create → §300.503 gate → fill → FERPA gate → send → acknowledge, with cross-role + lifecycle floors", async () => {
    const { t, docs } = await boot();
    const staff = t.client<PwnRouter>("pwn", staffPersona);
    const parent = t.client<PwnRouter>("pwn", familyPersona);
    try {
      // 1. Staff creates a drafted PWN — all seven fields missing.
      const created = await staff.create.mutate({ matterId: M, title: "PWN for Sam" });
      expect(created.state).toBe("drafted");
      expect(created.missing).toEqual([...PWN_BODY_KEYS]);
      const pwnId = created.id;
      // create recorded v1 of the content history.
      expect(docs.listVersionsForDocument(pwnId).map((v) => v.changeSummary)).toEqual(["Created"]);

      // 2. §300.503 floor: a premature send is rejected (still missing content).
      await expect(staff.send.mutate({ pwnId })).rejects.toThrow(/§300\.503|missing required/i);

      // 3. FERPA read gate: the parent cannot see the DRAFT yet (assert the
      // tRPC code, not message text — proves it's the access denial, not an
      // incidental error whose message happens to contain "denied").
      await expect(parent.getPwn.query({ pwnId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      // but the author (case manager) reads their own draft.
      expect((await staff.getPwn.query({ pwnId })).state).toBe("drafted");

      // 4. Staff fills the body → complete. updateBody appended v2 ("commit").
      const filled = await staff.updateBody.mutate({ pwnId, ...fullBody });
      expect(filled.missing).toEqual([]);
      expect(docs.listVersionsForDocument(pwnId).map((v) => v.changeSummary)).toEqual(["Created", "Updated"]);

      // 5. Cross-role: the parent may not edit or send.
      await expect(parent.updateBody.mutate({ pwnId, proposedAction: "tampered" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
      await expect(parent.send.mutate({ pwnId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // 6. Staff sends → state advances; FERPA gate now OPENS for the parent.
      const sent = await staff.send.mutate({ pwnId });
      expect(sent.state).toBe("sent");
      expect((await parent.getPwn.query({ pwnId })).state).toBe("sent");

      // 7. Lifecycle floor: a sent PWN is locked to edits, and re-send is a conflict.
      await expect(staff.updateBody.mutate({ pwnId, proposedAction: "x" })).rejects.toThrow(/only drafted|CONFLICT/i);
      await expect(staff.send.mutate({ pwnId })).rejects.toThrow(/cannot send|CONFLICT/i);

      // 8. The parent acknowledges; staff cannot (wrong role for acknowledge).
      await expect(staff.acknowledge.mutate({ pwnId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      const ack = await parent.acknowledge.mutate({ pwnId });
      expect(ack.state).toBe("acknowledged");
    } finally {
      await t.stop();
    }
  });

  it("a family member cannot create a PWN (authoring is staff-only)", async () => {
    const { t } = await boot();
    const parent = t.client<PwnRouter>("pwn", familyPersona);
    try {
      await expect(parent.create.mutate({ matterId: M, title: "nope" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
    } finally {
      await t.stop();
    }
  });

  it("an anonymous caller (no persona) is rejected as UNAUTHORIZED (identity, not an incidental error)", async () => {
    const { t } = await boot();
    const anon = t.client<PwnRouter>("pwn", undefined as never);
    try {
      await expect(anon.create.mutate({ matterId: M, title: "x" })).rejects.toMatchObject({
        data: { code: "UNAUTHORIZED" },
      });
    } finally {
      await t.stop();
    }
  });

  it("the parent can object instead of acknowledge (sent → objected)", async () => {
    const { t } = await boot();
    const staff = t.client<PwnRouter>("pwn", staffPersona);
    const parent = t.client<PwnRouter>("pwn", familyPersona);
    try {
      const { id: pwnId } = await staff.create.mutate({ matterId: M, title: "PWN" });
      await staff.updateBody.mutate({ pwnId, ...fullBody });
      await staff.send.mutate({ pwnId });
      const objected = await parent.object.mutate({ pwnId });
      expect(objected.state).toBe("objected");
    } finally {
      await t.stop();
    }
  });

  it("object is family/student-only: a case manager cannot object", async () => {
    const { t } = await boot();
    const staff = t.client<PwnRouter>("pwn", staffPersona);
    try {
      const { id: pwnId } = await staff.create.mutate({ matterId: M, title: "PWN" });
      await staff.updateBody.mutate({ pwnId, ...fullBody });
      await staff.send.mutate({ pwnId });
      await expect(staff.object.mutate({ pwnId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    } finally {
      await t.stop();
    }
  });

  it("void is case-manager-only: the case manager may void a drafted PWN; a parent may not", async () => {
    const { t } = await boot();
    const staff = t.client<PwnRouter>("pwn", staffPersona);
    const parent = t.client<PwnRouter>("pwn", familyPersona);
    try {
      const { id: pwnId } = await staff.create.mutate({ matterId: M, title: "PWN" });
      await expect(parent.void.mutate({ pwnId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      const voided = await staff.void.mutate({ pwnId });
      expect(voided.state).toBe("voided");
      // a voided PWN is terminal — re-voiding is a no-op CONFLICT.
      await expect(staff.void.mutate({ pwnId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    } finally {
      await t.stop();
    }
  });
});
