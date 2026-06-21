/**
 * The cross-persona PROOF harness — boots the WHOLE domain backend (every plugin
 * `apps/backend/src/index.ts` adds, minus the dev-only seed/persona plugins) over an
 * in-memory backend, and hands out persona-scoped tRPC clients. The point: drive the
 * REAL lifecycle through the routers as each persona (consent requested → granted,
 * evaluation proposed → report, …) so every audit event / state transition is produced
 * exactly as it would be in the app — then assert that each SURFACE (the Change/PR
 * timeline, the State timeline, the caseload cells) shows the right thing to the right
 * role, and FERPA holds (a persona with no edge to the matter sees nothing).
 *
 * Seeding here means directory EDGES only (who is on the matter); the workflows/docs
 * are created by the mutations under test, not pre-seeded — that's what makes this a
 * faithful end-to-end proof rather than a fixture check.
 */
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceRef, directoryServiceFactory, type DirectoryService } from "@keystone/plugin-directory-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { matterServiceFactory } from "@keystone/plugin-matter-backend";
import { documentServiceFactory } from "@keystone/plugin-document-backend";
import { meetingServiceFactory } from "@keystone/plugin-meeting-backend";
import { pwnBackendPlugin } from "@keystone/plugin-pwn-backend";
import { consentBackendPlugin, consentCaseloadModule, consentTimelineModule } from "@keystone/plugin-consent-backend";
import { eligibilityBackendPlugin, eligibilityTimelineModule } from "@keystone/plugin-eligibility-backend";
import { amendmentBackendPlugin, amendmentTimelineModule } from "@keystone/plugin-amendment-backend";
import { manifestationBackendPlugin, manifestationTimelineModule } from "@keystone/plugin-manifestation-backend";
import { evaluationBackendPlugin, evaluationCaseloadModule, evaluationTimelineModule } from "@keystone/plugin-evaluation-backend";
import { meetingNoticeBackendPlugin } from "@keystone/plugin-meeting-notice-backend";
import { messagesCoreBackendPlugin, timelineReadServiceFactory } from "@keystone/plugin-messages-core-backend";
import { iepMeetingBackendPlugin, iepMeetingCaseloadModule, iepMeetingTimelineModule } from "@keystone/plugin-iep-meeting-backend";
import { interopBackendPlugin, interopTimelineModule } from "@keystone/plugin-interop-backend";
import { publicApiBackendPlugin } from "@keystone/plugin-public-api-backend";
import { filesBackendPlugin, filesTimelineModule, fileStoreServiceFactory } from "@keystone/plugin-files-backend";
import { progressBackendPlugin, progressTimelineModule } from "@keystone/plugin-progress-backend";
import { iepBackendPlugin } from "@keystone/plugin-iep-backend";
import { caseloadBackendPlugin, milestonesTimelineModule } from "@keystone/plugin-caseload-backend";

export interface ProofBackend {
  readonly t: TestBackend;
  /** The directory service — seed matter membership with `edge` before driving the flow. */
  readonly dir: DirectoryService;
  /** Add a directory edge (matter membership). */
  edge(predicate: DirectoryPredicate, subject: string, object: string): void;
  stop(): Promise<void>;
}

/** Boot the full domain backend with a seed hook that captures the directory service. */
export async function bootProofBackend(): Promise<ProofBackend> {
  let dir: DirectoryService | undefined;
  const capture = createBackendPlugin({
    pluginId: "proof-seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef },
        init: ({ directory }) => void (dir = directory),
      });
    },
  });

  const t = await bootTestBackend({
    features: [
      // Primitives (services).
      workflowServiceFactory,
      directoryServiceFactory,
      matterServiceFactory,
      documentServiceFactory,
      meetingServiceFactory,
      // Doc-type + flow plugins (mirror apps/backend/src/index.ts).
      pwnBackendPlugin,
      consentBackendPlugin,
      eligibilityBackendPlugin,
      amendmentBackendPlugin,
      manifestationBackendPlugin,
      evaluationBackendPlugin,
      meetingNoticeBackendPlugin,
      timelineReadServiceFactory,
      messagesCoreBackendPlugin,
      consentTimelineModule,
      evaluationTimelineModule,
      eligibilityTimelineModule,
      amendmentTimelineModule,
      manifestationTimelineModule,
      iepMeetingTimelineModule,
      interopTimelineModule,
      filesTimelineModule,
      progressTimelineModule,
      milestonesTimelineModule,
      fileStoreServiceFactory,
      filesBackendPlugin,
      progressBackendPlugin,
      iepMeetingBackendPlugin,
      iepBackendPlugin,
      interopBackendPlugin,
      publicApiBackendPlugin,
      // The aggregator + its contributor modules.
      caseloadBackendPlugin,
      iepMeetingCaseloadModule,
      consentCaseloadModule,
      evaluationCaseloadModule,
      // Capture hook.
      capture,
    ],
  });

  return {
    t,
    dir: dir!,
    edge: (predicate, subject, object) => dir!.addEdge({ predicate, subject, object }),
    stop: () => t.stop(),
  };
}

/** The standard cast of personas around a matter — staff, guardian, admin, and the FERPA negatives. */
export const PERSONAS = {
  caseManager: { id: "casey", kind: "case_manager" },
  guardian: { id: "pat", kind: "family" },
  admin: { id: "avery", kind: "administrator" },
  evaluator: { id: "priya", kind: "evaluator" },
  /** A case manager with NO edge to the matter — must see nothing (FERPA negative). */
  otherStaff: { id: "morgan", kind: "case_manager" },
  /** A guardian of a DIFFERENT student — must see nothing (FERPA negative). */
  otherFamily: { id: "fam-other", kind: "family" },
} as const;

export { DirectoryPredicate };
