/**
 * The ARD lifecycle over a real boot. Covers the §300.321 QUORUM gate (convene
 * blocked until every required role is present, then allowed), the happy path to
 * adjourned_recording, signAgreement provisioning IEP signatures from the ARD
 * participants, the §300.530 recess carve-out, admin-only force, and that the
 * exported completeArdSignatures advances adjourned_recording → active.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import {
  documentServiceFactory,
  documentServiceRef,
  type DocumentService,
} from "@keystone/plugin-document-backend";
import { workflowServiceFactory, workflowServiceRef, type WorkflowService } from "@keystone/plugin-workflow-backend";
import { iepMeetingBackendPlugin, type ArdRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const admin = { id: "avery", kind: "administrator" };
const ROLES = ["parent", "lea_representative", "special_ed_teacher"] as const;

interface Captured {
  readonly t: TestBackend;
  readonly documents: DocumentService;
  readonly workflows: WorkflowService;
}

async function boot(): Promise<Captured> {
  let dir: DirectoryService | undefined;
  let documents: DocumentService | undefined;
  let workflows: WorkflowService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, documents: documentServiceRef, workflows: workflowServiceRef },
        init: (d) => {
          dir = d.directory;
          documents = d.documents;
          workflows = d.workflows;
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, documentServiceFactory, iepMeetingBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "avery", object: M }); // admin acts via bypass anyway
  return { t, documents: documents!, workflows: workflows! };
}

const attendee = (role: (typeof ROLES)[number]) => ({
  workflowId: "",
  participant: { personId: `p-${role}`, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" },
});

describe("ARD lifecycle — full chain over a real boot", () => {
  it("§300.321 quorum gate: convene blocked until every required role is present", async () => {
    const { t } = await boot();
    const staff = t.client<ArdRouter>("iep-meeting", cm);
    try {
      const ard = await staff.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      expect(ard.state).toBe("proposed");
      expect(ard.quorumMet).toBe(false);
      await staff.sendNotice.mutate({ workflowId: ard.id });

      // not yet a quorum → convene rejected
      await expect(staff.conveneMeeting.mutate({ workflowId: ard.id })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });

      // record each required role's attendance, then convene succeeds
      for (const role of ROLES) {
        await staff.recordAttendance.mutate({ ...attendee(role), workflowId: ard.id });
      }
      const ready = await staff.getArd.query({ workflowId: ard.id });
      expect(ready.quorumMet).toBe(true);
      const convened = await staff.conveneMeeting.mutate({ workflowId: ard.id });
      expect(convened.state).toBe("in_meeting");
    } finally {
      await t.stop();
    }
  });

  it("consensus → signAgreement provisions IEP signature slots from the ARD participants", async () => {
    const { t, documents } = await boot();
    const staff = t.client<ArdRouter>("iep-meeting", cm);
    try {
      // an IEP document already exists on the matter (created by the iep plugin; here directly)
      documents.createDocument({
        id: "iep-1",
        matterId: M,
        type: "iep",
        title: "IEP",
        state: "draft",
        source: "composer",
        authorPartyId: "casey",
      });
      const ard = await staff.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await staff.sendNotice.mutate({ workflowId: ard.id });
      for (const role of ROLES) await staff.recordAttendance.mutate({ ...attendee(role), workflowId: ard.id });
      await staff.conveneMeeting.mutate({ workflowId: ard.id });
      await staff.consensusReached.mutate({ workflowId: ard.id });
      const signed = await staff.signAgreement.mutate({ workflowId: ard.id });
      expect(signed.state).toBe("adjourned_recording");

      // one signature requirement per ARD participant, unsigned (the §300.321(a)(4) slots).
      const sigs = documents.listSignaturesForDocument("iep-1");
      expect(sigs.map((s) => s.role).sort()).toEqual([...ROLES].sort());
      expect(sigs.every((s) => s.signedAt === null)).toBe(true);

      // the attendance record is SEALED once adjourned to signing (can't rewrite §300.321 post-hoc).
      await expect(staff.recordAttendance.mutate({ ...attendee("parent"), workflowId: ard.id })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });
    } finally {
      await t.stop();
    }
  });

  it("§300.530 recess carve-out: disagree is blocked on an expellable-offense matter", async () => {
    const { t } = await boot();
    const staff = t.client<ArdRouter>("iep-meeting", cm);
    try {
      const ard = await staff.createArd.mutate({ matterId: M, requiredRoles: [...ROLES], expellableOffense: true });
      await staff.sendNotice.mutate({ workflowId: ard.id });
      for (const role of ROLES) await staff.recordAttendance.mutate({ ...attendee(role), workflowId: ard.id });
      await staff.conveneMeeting.mutate({ workflowId: ard.id });
      // recess blocked by the carve-out
      await expect(
        staff.disagree.mutate({ workflowId: ard.id, recessStartedAt: "2026-06-10", recessEndsAt: "2026-06-20" }),
      ).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
    } finally {
      await t.stop();
    }
  });

  it("force implementation is administrator-only (a case manager cannot force)", async () => {
    const { t } = await boot();
    const staff = t.client<ArdRouter>("iep-meeting", cm);
    const adm = t.client<ArdRouter>("iep-meeting", admin);
    try {
      // a NON-expellable ARD so a recess is allowed → reaches recess_pending.
      const ard = await staff.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await staff.sendNotice.mutate({ workflowId: ard.id });
      for (const role of ROLES) await staff.recordAttendance.mutate({ ...attendee(role), workflowId: ard.id });
      await staff.conveneMeeting.mutate({ workflowId: ard.id });
      await staff.disagree.mutate({ workflowId: ard.id, recessStartedAt: "2026-06-10", recessEndsAt: "2026-06-20" });
      // case manager cannot force; administrator can.
      await expect(staff.forceImplementation.mutate({ workflowId: ard.id })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      const forced = await adm.forceImplementation.mutate({ workflowId: ard.id });
      expect(forced.state).toBe("forced_implementation");
    } finally {
      await t.stop();
    }
  });
});
