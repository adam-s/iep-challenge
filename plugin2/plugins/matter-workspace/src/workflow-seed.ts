// Demo workflow seed — Phase 8 of the state-chart rebuild.
//
// Each demo student in mockData gets the workflow(s) that match their
// status pills, so that opening their matter shows the same lifecycle
// the persona's dashboard implied. The seeder is idempotent per
// workflow id — `createWorkflow` is skipped if the id already exists.
//
// Seed workflows skip the state-machine activate path; they write the
// `state` column directly. The next event (sent by the per-flow
// plugin's action) restores a fresh actor via `initialMachineState`
// fast-forward — no snapshot is required for a freshly-seeded row.

import type {
  ParticipantRecord,
  RequiredRole,
  WorkflowApi,
  WorkflowType,
} from "@plugin/workflow";

interface SeedWorkflow {
  readonly id: string;
  readonly matterId: string;
  readonly type: WorkflowType;
  readonly machineId: string;
  readonly state: string;
  readonly scheduledAt?: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  // §300.321 IEP-team roles + the attendees who fill them. Seeded on
  // ARD workflows so the signing step (iep.openSigning provisions one
  // slot per participant on entry to adjourned_recording) has real
  // signers — without this the chain dead-ends at "nothing to sign".
  readonly requiredRoles?: readonly RequiredRole[];
  readonly participants?: readonly ParticipantRecord[];
}

const SEED: readonly SeedWorkflow[] = [
  // Jasmine — IEP team finalized at the 12/09/2025 ARD; family consent
  // form is out and not yet returned. ARD complete, consent pending.
  {
    id: "wf-jasmine-ard-2025",
    matterId: "demo-001",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state: "active",
    metadata: {
      summary: "Annual review — 2025-26 IEP",
      finalizedAt: "2025-12-10T16:30:00.000Z",
    },
  },
  {
    id: "wf-jasmine-consent-placement",
    matterId: "demo-001",
    type: "consent",
    machineId: "consent.consentFlow",
    state: "requested",
    metadata: {
      purpose: "initial_placement",
      summary: "IEP & placement consent form sent 12/10/2025.",
      sentAt: "2025-12-10T16:35:00.000Z",
    },
  },

  // Ji-min — IEP expired 2026-05-24. ARD not yet proposed; case
  // manager needs to convene. Seed a "proposed" ARD so the overview
  // makes the next step legible.
  {
    id: "wf-jimin-ard-2026",
    matterId: "matter-jimin",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state: "proposed",
    metadata: {
      summary: "Overdue annual review — IEP expired 2026-05-24.",
    },
  },

  // Diego — the full-journey demo student. Notice already sent;
  // meeting on the calendar; the team is seeded so a walker can drive
  // convene → consensus → open signing → each role signs → active.
  // Team: Rosa (parent) / Avery (LEA rep) / Sam (sped teacher) — all
  // switchable personas, so the demo can role-switch through signing.
  {
    id: "wf-diego-ard-2026",
    matterId: "matter-diego",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state: "notice_pending",
    scheduledAt: "2026-06-01T15:00:00.000Z",
    requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
    participants: [
      { personId: "party-rosa", requiredRole: "parent", attendedAt: "2026-06-01T15:00:00.000Z" },
      { personId: "avery-singh", requiredRole: "lea_representative", attendedAt: "2026-06-01T15:00:00.000Z" },
      { personId: "sam-davies", requiredRole: "special_ed_teacher", attendedAt: "2026-06-01T15:00:00.000Z" },
    ],
    metadata: {
      summary: "Annual review — 2026-27 IEP",
      noticeSentAt: "2026-05-18T17:00:00.000Z",
    },
  },

  // Yusuf — annual review approaching; reevaluation already in REED.
  // Stack both: the eval workflow runs in parallel.
  {
    id: "wf-yusuf-ard-2026",
    matterId: "matter-yusuf",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state: "proposed",
    metadata: {
      summary: "Annual review — stack with reeval if possible.",
    },
  },
  {
    id: "wf-yusuf-reeval-2026",
    matterId: "matter-yusuf",
    type: "evaluation",
    machineId: "evaluation.evaluationFlow",
    state: "reed_in_progress",
    metadata: {
      kind: "reevaluation",
      summary: "Triennial reevaluation — REED started 2026-05-15.",
      reedStartedAt: "2026-05-15T14:00:00.000Z",
    },
  },
  {
    // Paired with the reevaluation workflow above; nests under the
    // eval's consent_pending row via metadata.evaluationWorkflowId.
    id: "wf-yusuf-consent-reeval",
    matterId: "matter-yusuf",
    type: "consent",
    machineId: "consent.consentFlow",
    state: "requested",
    metadata: {
      purpose: "reevaluation",
      summary: "Consent to reevaluate Yusuf — sent 2026-05-20.",
      sentAt: "2026-05-20T15:00:00.000Z",
      evaluationWorkflowId: "wf-yusuf-reeval-2026",
    },
  },

  // Aiyana — transfer-in; stopgap services running. Transfer workflow
  // pending adoption decision.
  {
    id: "wf-aiyana-transfer",
    matterId: "matter-aiyana",
    type: "transfer_in",
    machineId: "iep-meeting.ardLifecycle",
    state: "proposed",
    metadata: {
      summary:
        "Transfer-in from Window Rock USD — adopt prior IEP or convene by 2026-06-03.",
      stopgapEndsAt: "2026-06-03",
    },
  },

  // Aaliyah — IEP active; an amendment for college-prep tutoring is
  // under team review.
  {
    id: "wf-aaliyah-ard-active",
    matterId: "matter-aaliyah",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state: "active",
    metadata: {
      summary: "2026-27 IEP active through Feb 2027.",
      finalizedAt: "2026-02-12T17:00:00.000Z",
    },
  },
  {
    id: "wf-aaliyah-amend-tutoring",
    matterId: "matter-aaliyah",
    type: "amendment",
    machineId: "amendment.amendmentFlow",
    state: "under_review",
    metadata: {
      initiator: "parent",
      summary: "Add college-prep tutoring — parent request 2026-05-20.",
      respondedAt: "2026-05-22T17:00:00.000Z",
    },
  },
];

export function seedDemoWorkflows(workflows: WorkflowApi): {
  readonly created: number;
  readonly skipped: number;
} {
  let created = 0;
  let skipped = 0;
  for (const w of SEED) {
    if (workflows.getWorkflow(w.id) !== undefined) {
      skipped += 1;
      continue;
    }
    workflows.createWorkflow({
      id: w.id,
      matterId: w.matterId,
      type: w.type,
      machineId: w.machineId,
      state: w.state,
      requiredRoles: w.requiredRoles ?? [],
      ...(w.participants !== undefined ? { participants: w.participants } : {}),
      ...(w.scheduledAt !== undefined ? { scheduledAt: w.scheduledAt } : {}),
      metadata: w.metadata,
    });
    created += 1;
  }
  return { created, skipped };
}
