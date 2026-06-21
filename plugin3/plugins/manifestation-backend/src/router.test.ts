/**
 * The MDR FLOW over a real boot: trigger → schedule → convene → determine (a
 * qualified team) is/not a manifestation. The §300.530(e)(1) two-prong floor
 * rejects an "is" determination with both prongs false (BAD_REQUEST). Floors:
 * family can't act; non-qualified-team can't determine; out-of-order → CONFLICT.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { manifestationBackendPlugin, type ManifestationRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const teacher = { id: "sam", kind: "special_ed_teacher" };
const parent = { id: "pat", kind: "family" };

async function boot(): Promise<TestBackend> {
  let dir: DirectoryService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({ deps: { directory: directoryServiceRef }, init: ({ directory }) => void (dir = directory) });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, manifestationBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.TEACHES, subject: "sam", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return t;
}

describe("manifestation FLOW — full chain over a real boot", () => {
  it("trigger → schedule → convene → determine IS (one prong); floors hold", async () => {
    const t = await boot();
    const staff = t.client<ManifestationRouter>("manifestation", cm);
    const sped = t.client<ManifestationRouter>("manifestation", teacher);
    const family = t.client<ManifestationRouter>("manifestation", parent);
    try {
      const triggered = await staff.trigger.mutate({
        matterId: M,
        disciplineKind: "suspension_over_10_days",
        incidentDate: "2026-05-01",
        summary: "11-day suspension",
      });
      expect(triggered.state).toBe("triggered");
      const workflowId = triggered.id;

      // family cannot trigger/schedule
      await expect(
        family.scheduleMeeting.mutate({ workflowId, scheduledFor: "2026-05-10" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      // cannot convene before scheduling
      await expect(staff.convene.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });

      await staff.scheduleMeeting.mutate({ workflowId, scheduledFor: "2026-05-10" });
      await staff.convene.mutate({ workflowId });

      // §300.530(e)(1) floor: both prongs false → BAD_REQUEST
      await expect(
        sped.determineIsManifestation.mutate({
          workflowId,
          relatednessIsManifestation: false,
          implementationFailureCausedIt: false,
          relatednessBasis: "n/a",
          implementationBasis: "n/a",
        }),
      ).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });

      // a qualified-team member (sped teacher) determines IS with one prong true
      const decided = await sped.determineIsManifestation.mutate({
        workflowId,
        relatednessIsManifestation: true,
        implementationFailureCausedIt: false,
        relatednessBasis: "direct relationship to disability",
        implementationBasis: "IEP implemented",
      });
      expect(decided.state).toBe("is_manifestation");
      expect(decided.relatednessIsManifestation).toBe(true);
    } finally {
      await t.stop();
    }
  });

  it("determine NOT manifestation; a guardian is not on the qualified team", async () => {
    const t = await boot();
    const staff = t.client<ManifestationRouter>("manifestation", cm);
    const family = t.client<ManifestationRouter>("manifestation", parent);
    try {
      const { id: workflowId } = await staff.trigger.mutate({
        matterId: M,
        disciplineKind: "other",
        incidentDate: "2026-05-01",
        summary: "x",
      });
      await staff.scheduleMeeting.mutate({ workflowId, scheduledFor: "2026-05-10" });
      await staff.convene.mutate({ workflowId });
      await expect(
        family.determineNotManifestation.mutate({ workflowId, relatednessBasis: "x", implementationBasis: "y" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      const decided = await staff.determineNotManifestation.mutate({
        workflowId,
        relatednessBasis: "no relationship",
        implementationBasis: "IEP fully implemented",
      });
      expect(decided.state).toBe("not_manifestation");
      expect(decided.relatednessIsManifestation).toBe(false);
    } finally {
      await t.stop();
    }
  });
});
