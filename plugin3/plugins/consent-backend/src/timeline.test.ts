/**
 * The contributed Change timeline over a real boot — the P1 (timeline-spine)
 * capstone. Flow plugins register their audit channel via the timelineChannels
 * ExtensionPoint and author a TimelineEnvelope at emit time; getMatterEvents
 * renders ONLY enveloped rows on registered channels, scoped to the matter's
 * workflows, with FAIL-CLOSED visibility:
 *   - a family viewer sees only `visibility: "family"` events;
 *   - a staff-only envelope (manifestation — §300.530(e) discipline) never
 *     reaches a family/student client;
 *   - a row with no envelope is not a timeline fact (renders for no one);
 *   - a valid envelope on an UNREGISTERED channel does not render.
 */
import { describe, it, expect } from "vitest";
import { coreServices, createBackendPlugin, type AuditorService, type DatabaseService, type DeadlinesService, type DrizzleClient } from "@keystone/backend-plugin-api";
import { runSweep } from "@keystone/backend-defaults";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory } from "@keystone/plugin-document-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { manifestationBackendPlugin, manifestationTimelineModule, type ManifestationRouter } from "@keystone/plugin-manifestation-backend";
import { messagesCoreBackendPlugin, timelineReadServiceFactory, type MessagesRouter } from "@keystone/plugin-messages-core-backend";
import { consentBackendPlugin, consentTimelineModule, type ConsentRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const parent = { id: "pat", kind: "family" };
// A kind on NO allowlist — fail-closed at BOTH moats: matter.read denies the
// unknown kind outright; were it ever admitted, the visibility filter defaults
// non-staff kinds to the family view (STAFF_KINDS is the only allowlist).
const advocate = { id: "ada", kind: "advocate" };

async function boot(): Promise<{ t: TestBackend; auditor: AuditorService; deadlines: DeadlinesService; db: DrizzleClient }> {
  let dir: DirectoryService | undefined;
  let auditor: AuditorService | undefined;
  let deadlines: DeadlinesService | undefined;
  let db: DrizzleClient | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: {
          directory: directoryServiceRef,
          auditor: coreServices.auditor,
          deadlines: coreServices.deadlines,
          database: coreServices.database,
        },
        init: async ({ directory, auditor: a, deadlines: d, database }) => {
          dir = directory;
          auditor = a;
          deadlines = d;
          db = await (database as DatabaseService).getClient();
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [
      documentServiceFactory,
      directoryServiceFactory,
      workflowServiceFactory,
      timelineReadServiceFactory,
      messagesCoreBackendPlugin,
      consentTimelineModule,
      manifestationTimelineModule,
      consentBackendPlugin,
      manifestationBackendPlugin,
      seed,
    ],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "ada", object: M }); // matter access, unknown kind
  return { t, auditor: auditor!, deadlines: deadlines!, db: db! };
}

describe("the contributed Change timeline (cross-role, over a real boot)", () => {
  it("renders enveloped milestones on registered channels; visibility is fail-closed for family", async () => {
    const { t, auditor } = await boot();
    const consentStaff = t.client<ConsentRouter>("consent", cm);
    const consentFamily = t.client<ConsentRouter>("consent", parent);
    const mdr = t.client<ManifestationRouter>("manifestation", cm);
    const messagesStaff = t.client<MessagesRouter>("messages", cm);
    const messagesFamily = t.client<MessagesRouter>("messages", parent);
    try {
      // The lifecycle writes that should surface as milestones:
      const consent = await consentStaff.request.mutate({ matterId: M, purpose: "initial_evaluation", summary: "Please approve testing" });
      await consentFamily.grant.mutate({ workflowId: consent.id });
      // A staff-only stage (discipline record) on the same matter:
      const review = await mdr.trigger.mutate({
        matterId: M,
        disciplineKind: "suspension_over_10_days",
        incidentDate: "2026-06-01",
        summary: "10-day removal review",
      });

      // Two rows that must NEVER render (fail-closed):
      // 1. a registered channel, but NO envelope — not a timeline fact;
      auditor.emit({ channel: "consent", action: "legacy_row", principalId: "casey", targetId: consent.id });
      // 2. a valid envelope on an UNREGISTERED channel.
      auditor.emit({
        channel: "ghost",
        action: "spooky",
        principalId: "casey",
        targetId: consent.id,
        payload: { timeline: { title: "Should not render", visibility: "family" } },
      });

      // STAFF view: consent (family-visible) + manifestation (staff-only), nothing else.
      const staffEvents = await messagesStaff.getMatterEvents.query({ matterId: M });
      expect(staffEvents.map((e) => e.title)).toEqual([
        "Consent requested",
        "Consent granted",
        "Manifestation review opened",
      ]);
      expect(staffEvents[0]).toMatchObject({ kind: "milestone", actor: "casey", detail: "Please approve testing" });

      // FAMILY view: the discipline record is NOT there; the consent story is.
      const familyEvents = await messagesFamily.getMatterEvents.query({ matterId: M });
      expect(familyEvents.map((e) => e.title)).toEqual(["Consent requested", "Consent granted"]);

      // An UNKNOWN persona kind is DENIED at the access moat (matterAccessExpr is
      // a kind-allowlist), even WITH a directory edge — it never even reaches the
      // visibility filter, whose STAFF_KINDS allowlist is the second fail-closed
      // moat for any kind admitted in the future.
      const messagesAdvocate = t.client<MessagesRouter>("messages", advocate);
      await expect(messagesAdvocate.getMatterEvents.query({ matterId: M })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });

      // The staff-only milestone targets the review workflow — prove it exists
      // server-side (the family absence above is filtering, not a missing write).
      expect(staffEvents.some((e) => e.title === "Manifestation review opened")).toBe(true);
      expect(review.state).toBe("triggered");
    } finally {
      await t.stop();
    }
  });

  it("a lapsed consent clock FLAGS the timeline: the sweep fires once, family-visible, no state change", async () => {
    const { t, deadlines, auditor, db } = await boot();
    const consentStaff = t.client<ConsentRouter>("consent", cm);
    const consentFamily = t.client<ConsentRouter>("consent", parent);
    const messagesFamily = t.client<MessagesRouter>("messages", parent);
    try {
      // One ANSWERED consent (clock satisfied) and one UNANSWERED (clock runs).
      const answered = await consentStaff.request.mutate({ matterId: M, purpose: "initial_evaluation", summary: "Will be granted" });
      await consentFamily.grant.mutate({ workflowId: answered.id });
      const unanswered = await consentStaff.request.mutate({ matterId: M, purpose: "release_of_records", summary: "Never answered" });

      // 31 days later the sweep fires EXACTLY the unanswered clock — once.
      const sweep = { db, deadlines, auditor, events: { publish: () => undefined, subscribe: () => () => undefined } };
      const lateNow = new Date(Date.now() + 31 * 86_400_000).toISOString();
      expect(runSweep(sweep, lateNow)).toBe(1);
      expect(runSweep(sweep, lateNow)).toBe(0); // idempotent

      // The lapse is a FLAG on the Change timeline (family-visible — it's their
      // clock), authored at arm time; the workflow state did NOT change.
      const events = await messagesFamily.getMatterEvents.query({ matterId: M });
      const lapse = events.filter((e) => e.title === "Consent request expired");
      expect(lapse).toHaveLength(1);
      expect(lapse[0]?.detail).toBe("No response within 30 days");
      expect((await consentStaff.getConsent.query({ workflowId: unanswered.id })).state).toBe("requested");
      expect((await consentStaff.getConsent.query({ workflowId: answered.id })).state).toBe("granted");
    } finally {
      await t.stop();
    }
  });
});
