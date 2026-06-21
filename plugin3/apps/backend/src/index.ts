/**
 * The backend app entrypoint. This is the whole composition: create the
 * backend, add the hello plugin and its module, start. Every plugin the
 * product grows is one more `backend.add(...)` line.
 */
import { createBackend } from "@keystone/backend-defaults";
import { helloBackendPlugin, helloExtraGreetingsModule } from "@keystone/plugin-hello-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { directoryServiceFactory } from "@keystone/plugin-directory-backend";
import { matterServiceFactory } from "@keystone/plugin-matter-backend";
import { documentServiceFactory } from "@keystone/plugin-document-backend";
import { pwnBackendPlugin } from "@keystone/plugin-pwn-backend";
import { consentBackendPlugin, consentCaseloadModule, consentTimelineModule } from "@keystone/plugin-consent-backend";
import { evaluationCaseloadModule, evaluationTimelineModule } from "@keystone/plugin-evaluation-backend";
import { eligibilityBackendPlugin, eligibilityTimelineModule } from "@keystone/plugin-eligibility-backend";
import { amendmentBackendPlugin, amendmentTimelineModule } from "@keystone/plugin-amendment-backend";
import { manifestationBackendPlugin, manifestationTimelineModule } from "@keystone/plugin-manifestation-backend";
import { evaluationBackendPlugin } from "@keystone/plugin-evaluation-backend";
import { meetingServiceFactory } from "@keystone/plugin-meeting-backend";
import { meetingNoticeBackendPlugin } from "@keystone/plugin-meeting-notice-backend";
import { messagesCoreBackendPlugin, timelineReadServiceFactory } from "@keystone/plugin-messages-core-backend";
import { iepMeetingBackendPlugin, iepMeetingCaseloadModule, iepMeetingTimelineModule } from "@keystone/plugin-iep-meeting-backend";
import { iepBackendPlugin } from "@keystone/plugin-iep-backend";
import { caseloadBackendPlugin } from "@keystone/plugin-caseload-backend";
import { interopBackendPlugin, interopTimelineModule } from "@keystone/plugin-interop-backend";
import { publicApiBackendPlugin } from "@keystone/plugin-public-api-backend";
import { filesBackendPlugin, filesTimelineModule, fileStoreServiceFactory } from "@keystone/plugin-files-backend";
import { progressBackendPlugin, progressTimelineModule } from "@keystone/plugin-progress-backend";
import { milestonesTimelineModule } from "@keystone/plugin-caseload-backend";
import { devSeedPlugin } from "./devSeed.js";
import { devPersonasPlugin } from "./devPersonas.js";

const backend = createBackend({
  config: {
    backend: {
      port: Number(process.env["PORT"] ?? 7007),
      database: { path: process.env["DB_PATH"] ?? "./.data/keystone.sqlite" },
    },
    // The district's OneRoster portal (empty = sync refuses to run). Env-fed in
    // dev so a fixture server can be pointed at without editing code.
    interop: {
      oneRosterBaseUrl: process.env["KS_ONEROSTER_URL"] ?? "",
      oneRosterToken: process.env["KS_ONEROSTER_TOKEN"] ?? "",
    },
  },
});

// The workflow primitive — registered as a backend service (no UI/tRPC yet).
// Lazy: its table is created when the first plugin injects workflowServiceRef
// (pwn-backend, next in the Phase-1 slice). Registered here so it's ready.
backend.add(workflowServiceFactory);
// The directory edge substrate — the production source the access-control
// edge() predicate evaluates against (matter/document/pwn inject it).
backend.add(directoryServiceFactory);
// The matter primitive (the case record workflows/documents hang off).
backend.add(matterServiceFactory);
// The document primitive (typed artifacts on a matter; doc-type plugins build on it).
backend.add(documentServiceFactory);
// PWN — the template doc-type vertical (consumes the three services above).
backend.add(pwnBackendPlugin);
// consent — the FLOW archetype (§300.300; workflow-only, machine-driven).
backend.add(consentBackendPlugin);
// eligibility — §300.306 determination FLOW.
backend.add(eligibilityBackendPlugin);
// amendment — §300.324 IEP-amendment FLOW (branches to an ARD).
backend.add(amendmentBackendPlugin);
// manifestation — §300.530(e) MDR FLOW (two-prong determination floor).
backend.add(manifestationBackendPlugin);
// evaluation — §300.301–306 REED pipeline; hands off to eligibility.
backend.add(evaluationBackendPlugin);
// meeting — the ARD event sidecar (service, no UI/tRPC yet).
backend.add(meetingServiceFactory);
// meeting-notice — §300.322 doc-type (7-field gate). Notify spawns deferred.
backend.add(meetingNoticeBackendPlugin);
// the ONE matter-rail projection (channels → envelope → visibility), shared by
// the SPA's getMatterEvents and the public read API.
backend.add(timelineReadServiceFactory);
// messages-core — the message doc-type + recipients (inbox UI deferred).
backend.add(messagesCoreBackendPlugin);
// …its timeline channels: each flow plugin declares its audit channel so its
// milestones render on the Change/PR rail (the contributed-timeline seam).
backend.add(consentTimelineModule);
backend.add(evaluationTimelineModule);
backend.add(eligibilityTimelineModule);
backend.add(amendmentTimelineModule);
backend.add(manifestationTimelineModule);
backend.add(iepMeetingTimelineModule);
backend.add(interopTimelineModule);
backend.add(filesTimelineModule);
backend.add(progressTimelineModule);
backend.add(milestonesTimelineModule);
// files — the document ARTIFACT layer (P7a): blob store, upload/download/print.
backend.add(fileStoreServiceFactory);
backend.add(filesBackendPlugin);
// progress — §300.320(a)(3) periodic goal-progress reports (recurring clocks).
backend.add(progressBackendPlugin);
// iep-meeting — the ARD lifecycle (§300.322; quorum gate, provisions IEP sigs).
backend.add(iepMeetingBackendPlugin);
// iep — the IEP document + §300.321(a)(4) signing (completes the ARD on all-signed).
backend.add(iepBackendPlugin);

// interop — SIS interoperability (OneRoster roster sync onto directory provenance).
backend.add(interopBackendPlugin);

// public — the versioned open READ surface (/api/public/v1, bearer tokens
// bound to directory people, rights-scoped per request) + token admin tRPC.
backend.add(publicApiBackendPlugin);

// caseload — the cross-plugin aggregation surface (spine + contributor ExtensionPoint).
backend.add(caseloadBackendPlugin);
// …its first contributor: iep-meeting projects the IEP HEAD status onto each row.
backend.add(iepMeetingCaseloadModule);
// …and consent projects the parent-consent status onto each row.
backend.add(consentCaseloadModule);
backend.add(evaluationCaseloadModule);

backend.add(helloBackendPlugin);
backend.add(helloExtraGreetingsModule);

// Dev only: seed a demo caseload on first boot (no-op once data exists, never in prod),
// and serve the impersonation roster for the persona switcher.
if (process.env["NODE_ENV"] !== "production") {
  backend.add(devSeedPlugin);
  backend.add(devPersonasPlugin);
}

backend.start().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error("backend failed to start:", err);
  process.exit(1);
});
