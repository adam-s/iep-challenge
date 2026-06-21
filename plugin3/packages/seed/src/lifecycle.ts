/**
 * The IEP LIFECYCLE as an ordered list of cumulative steps — the spine behind the
 * `stage:*` scenarios. One canonical student (Quinn Rivera) is walked from referral
 * to an active IEP (and a mid-year amendment), one small step at a time, with each
 * step parked at a real machine state. "Seed to stage k" runs steps 0..k, so every
 * stage is a true PREFIX of the next (no divergent hand-authored fixtures) — boot
 * into any point of the workflow with `KS_SEED=stage:<key> pnpm dev` and develop /
 * test that point as the role whose turn it is.
 *
 * Faithful to the real flows (the `state` values mirror each plugin's xstate
 * machine): consent requested→granted, evaluation testing→eligibility_handoff,
 * eligibility in_meeting→eligible, ARD notice_pending→adjourned_recording→active,
 * amendment under_review→routed_to_meeting → a SECOND ARD cycle that re-opens
 * signing on the amended (stale-signature) IEP. Every step composes the
 * idempotent helpers, so the whole prefix self-heals on a dev restart.
 */
import { DirectoryPredicate, type PersonaKind } from "@keystone/plugin-directory-common";
import { CONSENT_MACHINE_ID, CONSENT_WORKFLOW_TYPE } from "@keystone/plugin-consent-common";
import { EVALUATION_MACHINE_ID, EVALUATION_WORKFLOW_TYPE } from "@keystone/plugin-evaluation-common";
import { ELIGIBILITY_MACHINE_ID, ELIGIBILITY_WORKFLOW_TYPE } from "@keystone/plugin-eligibility-common";
import {
  ANNUAL_REVIEW_CLOCK,
  ARD_MACHINE_ID,
  ARD_TOPIC,
  ARD_WORKFLOW_TYPE,
  PARENT_RESPONSE_CLOCK,
} from "@keystone/plugin-iep-meeting-common";
import { AMENDMENT_MACHINE_ID, AMENDMENT_WORKFLOW_TYPE } from "@keystone/plugin-amendment-common";
import type { Scenario } from "./index.js";
import type { SeedDeps } from "./helpers.js";
import { seedComment, seedEdge, seedIep, seedMatter, seedPerson, seedSignature, seedVersion, setWorkflow } from "./helpers.js";

/** A single point in the IEP lifecycle. `apply` is run for this step AND every step before it. */
export interface LifecycleStep {
  /** Stable key — the `stage:<key>` scenario name and the `seedToStage` argument. */
  readonly key: string;
  /** Human stage label (the manifest column). */
  readonly stage: string;
  /** Whose action comes next here — log in as this persona to drive it. */
  readonly turn: PersonaKind;
  /** The UI area this stage is built to develop / test. */
  readonly surfaces: string;
  /** Mutate the world UP TO this stage (composed cumulatively with earlier steps). */
  readonly apply: (deps: SeedDeps) => void;
}

// The canonical lifecycle student + its (minimal) team — reusing the dev personas so
// every role can log in: casey (case_manager) runs the case, pat (family) is the
// guardian, avery (administrator) is the LEA representative on the signature line.
const M = "m-quinn";
const STUDENT = "Quinn Rivera";
const CM = "casey";
const GUARDIAN = "pat";
const LEA = "avery";
const IEP = "iep-m-quinn";
const ARD = "ard-m-quinn";
const ARD2 = "ard2-m-quinn";
const CONSENT = "consent-m-quinn";
const EVAL = "eval-m-quinn";
const ELIG = "elig-m-quinn";
const AMEND = "amend-m-quinn";
const ARD_ROLES = ["parent", "lea_representative", "special_ed_teacher"] as const;

export const IEP_LIFECYCLE: readonly LifecycleStep[] = [
  {
    key: "referral",
    stage: "Referral received",
    turn: "case_manager",
    surfaces: "The new student dashboard — a case exists, nothing has started yet.",
    apply: (deps) => {
      // Foundation — the people + matter + team edges every later step assumes.
      seedPerson(deps, { id: CM, displayName: "Casey Brooks", kind: "case_manager", email: "casey.brooks@lincoln.k12" });
      seedPerson(deps, { id: GUARDIAN, displayName: "Pat Nguyen", kind: "family", email: "pat.nguyen@gmail.com" });
      seedPerson(deps, { id: LEA, displayName: "Avery Diaz", kind: "administrator", email: "avery.diaz@lincoln.k12" });
      // The SIS link: interop's roster sync matches this matter to its OneRoster
      // student by identifiers.onerosterSourcedId (the district sets it up).
      seedMatter(deps, { id: M, title: STUDENT, identifiers: { onerosterSourcedId: "stu-quinn" } });
      seedEdge(deps, { predicate: DirectoryPredicate.CASE_MANAGES, subject: CM, object: M });
      seedEdge(deps, { predicate: DirectoryPredicate.GUARDIAN_OF, subject: GUARDIAN, object: M });
    },
  },
  {
    key: "consent_pending",
    stage: "Consent requested",
    turn: "family",
    surfaces: "The evaluation-consent request, awaiting the parent's signature.",
    apply: (deps) => setWorkflow(deps, { id: CONSENT, matterId: M, type: CONSENT_WORKFLOW_TYPE, machineId: CONSENT_MACHINE_ID, state: "requested" }),
  },
  {
    key: "consent_granted",
    stage: "Consent granted",
    turn: "case_manager",
    surfaces: "Consent is in hand; the evaluation can begin.",
    apply: (deps) => setWorkflow(deps, { id: CONSENT, matterId: M, type: CONSENT_WORKFLOW_TYPE, machineId: CONSENT_MACHINE_ID, state: "granted" }),
  },
  {
    key: "evaluation",
    stage: "Evaluation in progress",
    turn: "case_manager",
    surfaces: "Assessments underway — the evaluation tracker.",
    apply: (deps) => setWorkflow(deps, { id: EVAL, matterId: M, type: EVALUATION_WORKFLOW_TYPE, machineId: EVALUATION_MACHINE_ID, state: "testing" }),
  },
  {
    key: "eligibility_meeting",
    stage: "Eligibility meeting",
    turn: "case_manager",
    surfaces: "The eligibility determination — the team is meeting on the report.",
    apply: (deps) => {
      setWorkflow(deps, { id: EVAL, matterId: M, type: EVALUATION_WORKFLOW_TYPE, machineId: EVALUATION_MACHINE_ID, state: "eligibility_handoff" });
      setWorkflow(deps, { id: ELIG, matterId: M, type: ELIGIBILITY_WORKFLOW_TYPE, machineId: ELIGIBILITY_MACHINE_ID, state: "in_meeting" });
    },
  },
  {
    key: "eligible",
    stage: "Found eligible",
    turn: "case_manager",
    surfaces: "Eligibility is decided; the IEP can be drafted.",
    apply: (deps) => setWorkflow(deps, { id: ELIG, matterId: M, type: ELIGIBILITY_WORKFLOW_TYPE, machineId: ELIGIBILITY_MACHINE_ID, state: "eligible" }),
  },
  {
    key: "iep_drafting",
    stage: "IEP drafting",
    turn: "case_manager",
    surfaces: "The IEP draft + the opening conversation (the Change tab).",
    apply: (deps) => {
      setWorkflow(deps, { id: ARD, matterId: M, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "notice_pending", requiredRoles: ARD_ROLES });
      if (seedIep(deps, { id: IEP, matterId: M, title: `${STUDENT} — Initial IEP 2026`, authorPartyId: CM, active: false, openedAt: "2026-05-18T09:00:00.000Z" })) {
        seedComment(deps, { id: `${IEP}-m1`, matterId: M, iepId: IEP, author: CM, to: GUARDIAN, at: "2026-05-20T15:00:00.000Z", body: `Opening ${STUDENT}'s first IEP for review. I've drafted goals — please take a look before we meet.` });
        seedComment(deps, { id: `${IEP}-m2`, matterId: M, iepId: IEP, author: GUARDIAN, to: CM, at: "2026-05-21T16:30:00.000Z", body: "Thanks — I read through them. I'd like to talk through services at the meeting." });
      }
    },
  },
  {
    key: "ard_signatures",
    stage: "ARD — collecting signatures",
    turn: "family",
    surfaces: "The signing window — parent signed; case manager + LEA pending (the merge box).",
    apply: (deps) => {
      setWorkflow(deps, { id: ARD, matterId: M, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "adjourned_recording", requiredRoles: ARD_ROLES });
      // Parent has signed; the other two slots are provisioned but pending.
      seedSignature(deps, { iepId: IEP, partyId: GUARDIAN, role: "parent", at: "2026-05-22T10:00:00.000Z" });
      seedSignature(deps, { iepId: IEP, partyId: CM, role: "case_manager" });
      seedSignature(deps, { iepId: IEP, partyId: LEA, role: "lea_representative" });
      // Adjournment shared the document with the family (the live signAgreement
      // path flips it) — the parent must be able to READ what they sign.
      deps.documents.updateDocumentState(IEP, "pending_signatures", "2026-05-21T16:00:00.000Z");
      // The §300.300 sign-and-return clock signAgreement arms with the
      // adjournment — satisfied here because the parent's response (their
      // signature, above) already landed. Mirroring BOTH keeps the deadlines
      // table identical to the live path's.
      deps.deadlines.arm({
        targetId: ARD,
        clockId: PARENT_RESPONSE_CLOCK,
        channel: "iep-meeting",
        dueAt: "2026-06-20T16:00:00.000Z",
        topic: ARD_TOPIC,
        notice: { visibility: "family", title: "IEP response overdue", detail: "The IEP was not signed and returned within 30 days" },
      });
      deps.deadlines.satisfy(ARD, PARENT_RESPONSE_CLOCK);
    },
  },
  {
    key: "active",
    stage: "IEP active",
    turn: "case_manager",
    surfaces: "The signed, in-force IEP + the compliance timeline (annual-review clock).",
    apply: (deps) => {
      setWorkflow(deps, { id: ARD, matterId: M, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "active", requiredRoles: ARD_ROLES });
      // The remaining slots sign (parent already did) and the document goes active.
      seedSignature(deps, { iepId: IEP, partyId: CM, role: "case_manager", at: "2026-05-23T09:00:00.000Z" });
      seedSignature(deps, { iepId: IEP, partyId: LEA, role: "lea_representative", at: "2026-05-23T11:00:00.000Z" });
      deps.documents.updateDocumentState(IEP, "active", "2026-05-23T11:00:00.000Z");
      // The §300.324(b) annual-review clock advanceArd would have armed at
      // activation — seeds mirror it (idempotent: arm() is an upsert-on-pending),
      // so the caseload's review cell reads the same table as the live path.
      deps.deadlines.arm({
        targetId: ARD,
        clockId: ANNUAL_REVIEW_CLOCK,
        channel: "iep-meeting",
        dueAt: "2027-05-23T11:00:00.000Z",
        topic: ARD_TOPIC,
        notice: { visibility: "family", title: "Annual review due", detail: "An IEP must be reviewed at least once a year" },
      });
    },
  },
  {
    key: "amendment",
    stage: "Amendment under review",
    turn: "case_manager",
    surfaces: "A mid-year amendment opened on the active IEP.",
    apply: (deps) => setWorkflow(deps, { id: AMEND, matterId: M, type: AMENDMENT_WORKFLOW_TYPE, machineId: AMENDMENT_MACHINE_ID, state: "under_review" }),
  },
  {
    key: "amendment_routed",
    stage: "Amendment routed to a meeting",
    turn: "case_manager",
    surfaces: "The amendment meeting cycle — the in-force IEP is editable again; the redline marks every prior signature stale (the merge box reads 'cover an earlier version').",
    apply: (deps) => {
      // The amendment needs a meeting: a SECOND ARD cycle on the matter takes
      // over (the live routeToMeeting mirrors the ARD id into metadata).
      setWorkflow(deps, { id: ARD2, matterId: M, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "in_meeting", requiredRoles: ARD_ROLES });
      setWorkflow(deps, {
        id: AMEND,
        matterId: M,
        type: AMENDMENT_WORKFLOW_TYPE,
        machineId: AMENDMENT_MACHINE_ID,
        state: "routed_to_meeting",
        metadata: { routedToArdWorkflowId: ARD2 },
      });
      // The amendment's redline: a NEW VERSION of the active IEP — every prior
      // signature now covers a superseded version (derived `stale`, never mutated).
      seedVersion(deps, {
        documentId: IEP,
        changeSummary: "Amendment — speech services increased to 2×/week",
        createdByPartyId: CM,
        at: "2026-06-03T10:00:00.000Z",
        body: { services: "Speech-language therapy 2×/week, 30 minutes" },
      });
    },
  },
  {
    key: "amendment_signing",
    stage: "Amendment — re-signing",
    turn: "family",
    surfaces: "The re-sign window: every signature covers the pre-amendment version — stale rows + the re-sign affordance; completing it supersedes the first cycle live.",
    apply: (deps) => {
      setWorkflow(deps, { id: ARD2, matterId: M, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "adjourned_recording", requiredRoles: ARD_ROLES });
      // Adjournment re-shares the proposal (the live signAgreement path flips
      // the doc back to pending_signatures; stay-put rides on ARD1 staying
      // operative until the new cycle completes). Slots already exist — the
      // same (doc, party, role) ids — so no re-provisioning is needed.
      deps.documents.updateDocumentState(IEP, "pending_signatures", "2026-06-05T15:00:00.000Z");
      deps.deadlines.arm({
        targetId: ARD2,
        clockId: PARENT_RESPONSE_CLOCK,
        channel: "iep-meeting",
        dueAt: "2026-07-05T15:00:00.000Z",
        topic: ARD_TOPIC,
        notice: { visibility: "family", title: "IEP response overdue", detail: "The IEP was not signed and returned within 30 days" },
      });
    },
  },
];

/** Seed the canonical student UP TO (and including) the named lifecycle stage. */
export function seedToStage(deps: SeedDeps, stageKey: string): void {
  const idx = IEP_LIFECYCLE.findIndex((s) => s.key === stageKey);
  if (idx < 0) throw new Error(`unknown lifecycle stage: ${stageKey}`);
  for (let i = 0; i <= idx; i++) IEP_LIFECYCLE[i]!.apply(deps);
}

/** One `stage:<key>` scenario per lifecycle step, for the SCENARIOS registry. */
export function lifecycleScenarios(): Record<string, Scenario> {
  return Object.fromEntries(
    IEP_LIFECYCLE.map((step) => [
      `stage:${step.key}`,
      {
        name: `stage:${step.key}`,
        description: step.surfaces,
        stage: step.stage,
        turn: step.turn,
        surfaces: step.surfaces,
        seed: (deps: SeedDeps) => seedToStage(deps, step.key),
      } satisfies Scenario,
    ]),
  );
}
