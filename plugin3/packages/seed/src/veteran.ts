/**
 * The `veteran` scenario — a student well into special ed (~3 years of running),
 * so the State-timeline tab shows a deep, established history:
 *   Year 1 (initial): consent → evaluation → eligibility → first IEP/ARD
 *   Year 2: annual review ARD (now superseded) + a mid-year amendment (applied)
 *   Year 3: annual review ARD (now superseded)
 *   Year 4 (now): a TRIENNIAL re-evaluation in flight (consent granted, eval +
 *     eligibility running) AND the current annual ARD collecting signatures.
 * Each annual cycle is its own ARD workflow, so three years reads as three ARDs
 * (two completed/superseded, one active) beside the eval/eligibility/amendment
 * lineage. Plus the current IEP doc + conversation + signatures for the Change tab.
 */
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { ARD_MACHINE_ID, ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import { EVALUATION_MACHINE_ID, EVALUATION_WORKFLOW_TYPE } from "@keystone/plugin-evaluation-common";
import { ELIGIBILITY_MACHINE_ID, ELIGIBILITY_WORKFLOW_TYPE } from "@keystone/plugin-eligibility-common";
import { CONSENT_MACHINE_ID, CONSENT_WORKFLOW_TYPE } from "@keystone/plugin-consent-common";
import { AMENDMENT_MACHINE_ID, AMENDMENT_WORKFLOW_TYPE } from "@keystone/plugin-amendment-common";
import { MEETING_NOTICE_DOC_TYPE } from "@keystone/plugin-meeting-notice-common";
import { PWN_DOC_TYPE } from "@keystone/plugin-pwn-common";
import type { SeedDeps } from "./helpers.js";
import { seedComment, seedDocument, seedEdge, seedIep, seedMatter, seedSignature, seedVersion, seedWorkflow } from "./helpers.js";

const M = "m-theo";
const ARD_ROLES = ["parent", "lea_representative", "special_ed_teacher"] as const;
const wf = (deps: SeedDeps, id: string, type: string, machineId: string, state: string, roles = false) =>
  seedWorkflow(deps, { id, matterId: M, type, machineId, state, ...(roles ? { requiredRoles: ARD_ROLES } : {}) });

export function seedVeteran(deps: SeedDeps): void {
  seedMatter(deps, { id: M, title: "Theo Nguyen" });
  seedEdge(deps, { predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  seedEdge(deps, { predicate: DirectoryPredicate.GUARDIAN_OF, subject: "fam-theo", object: M });
  seedEdge(deps, { predicate: DirectoryPredicate.TEACHES, subject: "sam", object: M });
  seedEdge(deps, { predicate: DirectoryPredicate.EVALUATES, subject: "evan", object: M });

  // Year 1 — initial referral → eligibility → first IEP (all completed).
  wf(deps, "consent-theo-init", CONSENT_WORKFLOW_TYPE, CONSENT_MACHINE_ID, "granted");
  wf(deps, "eval-theo-init", EVALUATION_WORKFLOW_TYPE, EVALUATION_MACHINE_ID, "eligibility_handoff");
  wf(deps, "elig-theo-init", ELIGIBILITY_WORKFLOW_TYPE, ELIGIBILITY_MACHINE_ID, "eligible");
  wf(deps, "ard-theo-y1", ARD_WORKFLOW_TYPE, ARD_MACHINE_ID, "superseded", true);

  // Year 2 — annual review + a mid-year amendment.
  wf(deps, "ard-theo-y2", ARD_WORKFLOW_TYPE, ARD_MACHINE_ID, "superseded", true);
  wf(deps, "amend-theo-y2", AMENDMENT_WORKFLOW_TYPE, AMENDMENT_MACHINE_ID, "applied");

  // Year 3 — annual review.
  wf(deps, "ard-theo-y3", ARD_WORKFLOW_TYPE, ARD_MACHINE_ID, "superseded", true);

  // Year 4 (now) — triennial re-evaluation in flight + the current annual ARD.
  wf(deps, "consent-theo-re", CONSENT_WORKFLOW_TYPE, CONSENT_MACHINE_ID, "granted");
  wf(deps, "eval-theo-re", EVALUATION_WORKFLOW_TYPE, EVALUATION_MACHINE_ID, "testing");
  wf(deps, "elig-theo-re", ELIGIBILITY_WORKFLOW_TYPE, ELIGIBILITY_MACHINE_ID, "in_meeting");
  wf(deps, "ard-theo-cur", ARD_WORKFLOW_TYPE, ARD_MACHINE_ID, "adjourned_recording", true);
  wf(deps, "amend-theo-cur", AMENDMENT_WORKFLOW_TYPE, AMENDMENT_MACHINE_ID, "under_review");

  // The current IEP doc + conversation + signatures (Change tab).
  const iep = "iep-m-theo";
  if (seedIep(deps, { id: iep, matterId: M, title: "Theo Nguyen — Annual IEP 2026", authorPartyId: "casey", active: false, openedAt: "2026-04-20T09:00:00.000Z" })) {
    // A few content revisions over the drafting period — each EVOLVES the body, so
    // the IEP's History shows a real chain (Created → two edits) AND each version's
    // diff shows a real redline. The routers record these live; here we backdate.
    seedVersion(deps, {
      documentId: iep,
      changeSummary: "Updated present levels (PLAAFP)",
      createdByPartyId: "casey",
      at: "2026-04-28T11:00:00.000Z",
      body: { presentLevels: "Reads at a mid-Grade-3 level; decoding multisyllabic words remains an area of need." },
    });
    seedVersion(deps, {
      documentId: iep,
      changeSummary: "Revised goals and service minutes",
      createdByPartyId: "casey",
      at: "2026-05-12T16:30:00.000Z",
      body: {
        presentLevels: "Reads at a late-Grade-3 level; growth in decoding; fluency now the priority.",
        goals: "By May 2027, Theo will read grade-level passages at 110 WPM with 95% accuracy.",
        services: "150 min/week specialized reading instruction (resource room).",
      },
    });
    seedComment(deps, { id: `${iep}-m1`, matterId: M, iepId: iep, author: "casey", to: "fam-theo", at: "2026-04-22T14:00:00.000Z", body: "Opening Theo's annual IEP. This year also starts the three-year re-evaluation — I've requested consent and the evaluator is gathering data." });
    seedComment(deps, { id: `${iep}-m2`, matterId: M, iepId: iep, author: "fam-theo", to: "casey", at: "2026-04-24T10:30:00.000Z", body: "Thank you. The reading goals have come a long way over the last two years — happy to review the updates." });
    seedSignature(deps, { iepId: iep, partyId: "fam-theo", role: "parent", at: "2026-05-22T10:00:00.000Z" });
    seedSignature(deps, { iepId: iep, partyId: "casey", role: "case_manager" });
    seedSignature(deps, { iepId: iep, partyId: "avery", role: "lea_representative" });
  }

  // Documents of record beyond the IEP — the formal artifacts sent to the family
  // over three years (the Files tab lists these alongside the IEP). PWN + meeting
  // notices are records, NOT the conversation. States are post-share (sent), so
  // they're family-visible too.
  seedDocument(deps, { id: "notice-theo-y1", matterId: M, type: MEETING_NOTICE_DOC_TYPE, title: "Meeting notice — Initial ARD", state: "sent", authorPartyId: "casey", at: "2023-05-02T09:00:00.000Z" });
  seedDocument(deps, { id: "pwn-theo-y1", matterId: M, type: PWN_DOC_TYPE, title: "Prior written notice — Initial placement", state: "acknowledged", authorPartyId: "casey", at: "2023-05-20T09:00:00.000Z" });
  seedDocument(deps, { id: "notice-theo-re", matterId: M, type: MEETING_NOTICE_DOC_TYPE, title: "Meeting notice — Triennial re-evaluation", state: "sent", authorPartyId: "casey", at: "2026-04-21T09:00:00.000Z" });
  seedDocument(deps, { id: "notice-theo-cur", matterId: M, type: MEETING_NOTICE_DOC_TYPE, title: "Meeting notice — Annual review 2026", state: "sent", authorPartyId: "casey", at: "2026-05-05T09:00:00.000Z" });
}
