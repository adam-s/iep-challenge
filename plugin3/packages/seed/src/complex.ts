/**
 * The `complex` scenario — deliberately rich, to surface every render path. Two
 * matters casey manages:
 *   - m-max: "everything in flight" — concurrent evaluation / consent / eligibility
 *     / amendment workflows, a SUPERSEDED prior ARD + a current ARD in its signing
 *     window, and a multi-message IEP conversation with mixed signature states.
 *   - m-zoe: "off-path terminals" — refused consent, an evaluation halted on refusal,
 *     a not-eligible determination (so NO IEP — exercises the empty-change path).
 * State strings are real machine states; seeded directly (no flow snapshot), which
 * is fine for read/render surfaces like the state timeline.
 */
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { ARD_MACHINE_ID, ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import { EVALUATION_MACHINE_ID, EVALUATION_WORKFLOW_TYPE } from "@keystone/plugin-evaluation-common";
import { ELIGIBILITY_MACHINE_ID, ELIGIBILITY_WORKFLOW_TYPE } from "@keystone/plugin-eligibility-common";
import { CONSENT_MACHINE_ID, CONSENT_WORKFLOW_TYPE } from "@keystone/plugin-consent-common";
import { AMENDMENT_MACHINE_ID, AMENDMENT_WORKFLOW_TYPE } from "@keystone/plugin-amendment-common";
import type { SeedDeps } from "./helpers.js";
import { seedComment, seedEdge, seedIep, seedMatter, seedSignature, seedWorkflow } from "./helpers.js";

const ARD_ROLES = ["parent", "lea_representative", "special_ed_teacher"] as const;

export function seedComplex(deps: SeedDeps): void {
  // ── m-max: everything in flight ────────────────────────────────────────────
  seedMatter(deps, { id: "m-max", title: "Max Mendez" });
  seedEdge(deps, { predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-max" });
  seedEdge(deps, { predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-max" });
  seedEdge(deps, { predicate: DirectoryPredicate.TEACHES, subject: "sam", object: "m-max" });
  seedEdge(deps, { predicate: DirectoryPredicate.EVALUATES, subject: "evan", object: "m-max" });

  seedWorkflow(deps, { id: "eval-m-max", matterId: "m-max", type: EVALUATION_WORKFLOW_TYPE, machineId: EVALUATION_MACHINE_ID, state: "reed_in_progress" });
  seedWorkflow(deps, { id: "consent-m-max", matterId: "m-max", type: CONSENT_WORKFLOW_TYPE, machineId: CONSENT_MACHINE_ID, state: "granted" });
  seedWorkflow(deps, { id: "elig-m-max", matterId: "m-max", type: ELIGIBILITY_WORKFLOW_TYPE, machineId: ELIGIBILITY_MACHINE_ID, state: "eligible" });
  seedWorkflow(deps, { id: "amend-m-max", matterId: "m-max", type: AMENDMENT_WORKFLOW_TYPE, machineId: AMENDMENT_MACHINE_ID, state: "under_review" });
  // A superseded prior ARD + the current one collecting signatures.
  seedWorkflow(deps, { id: "ard-m-max-prior", matterId: "m-max", type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "superseded", requiredRoles: ARD_ROLES });
  seedWorkflow(deps, { id: "ard-m-max", matterId: "m-max", type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "adjourned_recording", requiredRoles: ARD_ROLES });

  const maxIep = "iep-m-max";
  if (seedIep(deps, { id: maxIep, matterId: "m-max", title: "Max Mendez — Annual IEP 2026", authorPartyId: "casey", active: false, openedAt: "2026-05-15T09:00:00.000Z" })) {
    seedComment(deps, { id: `${maxIep}-m1`, matterId: "m-max", iepId: maxIep, author: "casey", to: "pat", at: "2026-05-16T14:00:00.000Z", body: "Opening Max's annual IEP. The re-evaluation is underway and I've drafted updated goals — take a look before the meeting." });
    seedComment(deps, { id: `${maxIep}-m2`, matterId: "m-max", iepId: maxIep, author: "pat", to: "casey", at: "2026-05-17T11:20:00.000Z", body: "Thanks. I have questions about the speech minutes — can we add time at the meeting?" });
    seedComment(deps, { id: `${maxIep}-m3`, matterId: "m-max", iepId: maxIep, author: "casey", to: "pat", at: "2026-05-18T09:30:00.000Z", body: "Absolutely — I've noted it for the agenda. Evaluator's report is in review now." });
    // Signing window: parent signed; case_manager + lea_representative pending.
    seedSignature(deps, { iepId: maxIep, partyId: "pat", role: "parent", at: "2026-05-22T10:00:00.000Z" });
    seedSignature(deps, { iepId: maxIep, partyId: "casey", role: "case_manager" });
    seedSignature(deps, { iepId: maxIep, partyId: "avery", role: "lea_representative" });
  }

  // ── m-zoe: off-path terminals (no IEP — not eligible) ───────────────────────
  seedMatter(deps, { id: "m-zoe", title: "Zoe Quinn" });
  seedEdge(deps, { predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-zoe" });
  seedEdge(deps, { predicate: DirectoryPredicate.GUARDIAN_OF, subject: "fam-zoe", object: "m-zoe" });
  seedWorkflow(deps, { id: "consent-m-zoe", matterId: "m-zoe", type: CONSENT_WORKFLOW_TYPE, machineId: CONSENT_MACHINE_ID, state: "refused" });
  seedWorkflow(deps, { id: "eval-m-zoe", matterId: "m-zoe", type: EVALUATION_WORKFLOW_TYPE, machineId: EVALUATION_MACHINE_ID, state: "consent_refused" });
  seedWorkflow(deps, { id: "elig-m-zoe", matterId: "m-zoe", type: ELIGIBILITY_WORKFLOW_TYPE, machineId: ELIGIBILITY_MACHINE_ID, state: "not_eligible" });
}
