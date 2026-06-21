// Per-workflow-type lifecycle specs. Each spec declares:
//  - the canonical "happy path" sequence of states (rendered as the
//    horizontal lifecycle ribbon),
//  - which metadata key on the workflow row carries the timestamp
//    that marks entry into each state,
//  - which states are terminal (final), and whether each terminal
//    is success / alarm / neutral.
//
// Branch states (states the machine can enter that aren't on the
// happy path — e.g. amendment.withdrawn, evaluation.consent_refused)
// are listed under `branches` so they can replace the current step
// in the ribbon when the workflow lands there.
//
// Specs are pure data; the ribbon component reads them. To add a
// workflow type, add a spec entry — no component changes.

export type StepKind =
  | "linear"
  | "terminal-success"
  | "terminal-neutral"
  | "terminal-alarm";

// One commitment button. Renders in the lifecycle card directly under
// the "Next" callout when the workflow is at the owning state AND the
// viewer's canPerform check passes for the action's policy. Visibility
// is fully derived from the rights engine — no parallel persona-kind
// list. The qualifiedName doubles as the policy id (framework
// invariant: every defineServerAction declares policy ===
// `${pluginId}.${actionName}` which IS the qualified name). The
// button posts a Next.js server action that runs the plugin's
// qualifiedName via the host registry; the same surface that names
// what's next is the surface that fires it.
export interface WorkflowStepAction {
  readonly label: string;
  readonly qualifiedName: string;
}

export interface StepSpec {
  readonly state: string;
  readonly label: string;
  readonly kind: StepKind;
  // metadata key whose ISO timestamp marks ENTRY into this state.
  // The ribbon shows it under the dot for past/current steps.
  readonly stampKey?: string;
  // While the workflow IS in this state, who is responsible for the
  // next move? Rendered as the "Waiting on" line under the ribbon.
  // Use the role kind string (case_manager / family / evaluator /
  // special_ed_teacher / administrator / team / system).
  readonly waitingOn?: string;
  // Plain-language description of the next action expected while in
  // this state. Rendered as the "Next" line under the ribbon.
  readonly nextAction?: string;
  // Persona-gated commit affordances. Only the simple, single-arg
  // (workflowId-only) actions live here; multi-arg flows (route to a
  // specific ARD, attach a report) keep their own composer surfaces
  // and link from this card.
  readonly actions?: readonly WorkflowStepAction[];
}

export interface LifecycleSpec {
  readonly typeLabel: string;
  // Canonical happy-path sequence. The ribbon draws these as a
  // horizontal stepper.
  readonly sequence: readonly StepSpec[];
  // Off-path states. When a workflow lands in one of these, the
  // ribbon renders it as a final tile in place of the rest of the
  // sequence.
  readonly branches: readonly StepSpec[];
  // Description shown in the detail card header.
  readonly subtitle?: string;
}

export const LIFECYCLE_SPECS: Readonly<Record<string, LifecycleSpec>> = {
  ard: {
    typeLabel: "ARD meeting",
    subtitle: "§300.323–§300.324 — annual review",
    sequence: [
      {
        state: "proposed",
        label: "Propose",
        kind: "linear",
        waitingOn: "case_manager",
        // Send-affordance was previously a button HERE — but the
        // workflow detail page doesn't render the §300.322(b)
        // body, so a Send button at this surface violates the
        // MANDATORY-binding-with-body rule. Send now lives on
        // the meeting-notice document page (where the body
        // shows). Casey opens or composes the notice from the
        // matter's Files tab and sends from there.
        nextAction:
          "Compose the meeting notice, then send it from the notice itself.",
      },
      {
        state: "notice_pending",
        label: "Notice",
        kind: "linear",
        stampKey: "noticeSentAt",
        waitingOn: "team",
        nextAction: "Convene the team at the scheduled time",
        actions: [
          {
            label: "Convene meeting",
            qualifiedName: "iep-meeting.conveneMeeting",
          },
          {
            // §300.322(a)(2) — the 5-day-prior notice can be waived by
            // mutual agreement. Audited as a notice-window deviation.
            label: "Waive notice window",
            qualifiedName: "iep-meeting.waiveNoticeWindow",
          },
        ],
      },
      {
        state: "in_meeting",
        label: "Meet",
        kind: "linear",
        waitingOn: "team",
        nextAction: "Reach consensus or recess for disagreement",
        actions: [
          {
            label: "Consensus reached",
            qualifiedName: "iep-meeting.consensusReached",
          },
          {
            label: "Recess — disagreement",
            qualifiedName: "iep-meeting.disagree",
          },
        ],
      },
      {
        state: "reconciled",
        label: "Agree",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction:
          "Open signing — provisions a signature slot per team member on the IEP body",
        actions: [
          {
            // Advances reconciled → adjourned_recording AND provisions
            // the IEP signature requirements (sibling iep.openSigning).
            // The binding act (signing) then happens per-row on the IEP
            // document body via IepSignaturePanel, never from here.
            label: "Open signing",
            qualifiedName: "iep-meeting.signAgreement",
          },
        ],
      },
      {
        state: "adjourned_recording",
        label: "Sign",
        kind: "linear",
        waitingOn: "team",
        nextAction: "Finalize once every required signer has signed",
      },
      {
        state: "active",
        label: "Active",
        kind: "terminal-success",
        stampKey: "finalizedAt",
      },
    ],
    branches: [
      {
        state: "recess_pending",
        label: "Recessed",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Reconvene the team once members can re-attend",
        actions: [
          {
            label: "Reconvene",
            qualifiedName: "iep-meeting.reconvene",
          },
        ],
      },
      {
        state: "forced_implementation",
        label: "Forced",
        kind: "terminal-alarm",
      },
      {
        state: "superseded",
        label: "Superseded",
        kind: "terminal-neutral",
      },
    ],
  },

  amendment: {
    typeLabel: "Amendment",
    subtitle: "§300.324(a)(4) — amendment by agreement",
    sequence: [
      {
        state: "requested",
        label: "Filed",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Read the amendment and respond",
        actions: [
          {
            label: "Respond",
            qualifiedName: "amendment.respond",
          },
        ],
      },
      {
        state: "under_review",
        // The two simple commit-only actions live here. routeToMeeting
        // needs a target ARD workflow id — that's a composer, not a
        // one-click — so it stays linked from a separate surface.
        actions: [
          {
            label: "Record consent",
            qualifiedName: "amendment.consent",
          },
          {
            label: "Withdraw",
            qualifiedName: "amendment.withdraw",
          },
        ],
        label: "Under review",
        kind: "linear",
        stampKey: "respondedAt",
        waitingOn: "case_manager",
        nextAction: "Consent in writing OR route to an ARD meeting",
      },
      {
        state: "applied",
        label: "Applied",
        kind: "terminal-success",
        stampKey: "consentedAt",
      },
    ],
    branches: [
      {
        state: "routed_to_meeting",
        label: "→ ARD meeting",
        kind: "terminal-neutral",
        stampKey: "routedAt",
      },
      {
        state: "withdrawn",
        label: "Withdrawn",
        kind: "terminal-neutral",
        stampKey: "withdrawnAt",
      },
    ],
  },

  consent: {
    typeLabel: "Consent",
    subtitle: "§300.300 — informed parental consent",
    sequence: [
      {
        state: "requested",
        label: "Requested",
        kind: "linear",
        stampKey: "sentAt",
        waitingOn: "family",
        nextAction:
          "Grant or refuse in writing — no deadline; services pause until granted",
        actions: [
          {
            label: "Grant consent",
            qualifiedName: "consent.grant",
          },
          {
            label: "Refuse",
            qualifiedName: "consent.refuse",
          },
        ],
      },
      {
        state: "granted",
        label: "Granted",
        kind: "terminal-success",
        stampKey: "grantedAt",
        actions: [
          {
            label: "Revoke consent",
            qualifiedName: "consent.revoke",
          },
        ],
      },
    ],
    branches: [
      {
        state: "refused",
        label: "Refused",
        kind: "terminal-alarm",
        stampKey: "refusedAt",
      },
      {
        state: "revoked",
        label: "Revoked",
        kind: "terminal-alarm",
        stampKey: "revokedAt",
      },
    ],
  },

  evaluation: {
    typeLabel: "Evaluation",
    subtitle: "§300.301–§300.306 — evaluation pipeline",
    sequence: [
      {
        state: "proposed",
        label: "Propose",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Start REED (reevaluation) or skip REED (initial eval)",
        actions: [
          {
            label: "Start REED",
            qualifiedName: "evaluation.startReed",
          },
          {
            label: "Skip REED",
            qualifiedName: "evaluation.skipReed",
          },
        ],
      },
      {
        state: "reed_in_progress",
        label: "REED",
        kind: "linear",
        stampKey: "reedStartedAt",
        waitingOn: "team",
        nextAction: "Decide what new assessments are needed (or none)",
        actions: [
          {
            label: "New assessments needed",
            qualifiedName: "evaluation.completeReed",
          },
          {
            label: "No new data needed",
            qualifiedName: "evaluation.determineNoMoreData",
          },
        ],
      },
      {
        state: "consent_pending",
        label: "Consent",
        kind: "linear",
        stampKey: "consentRequestedAt",
        waitingOn: "family",
        nextAction: "Parent grants or refuses consent to evaluate",
        actions: [
          {
            label: "Grant consent",
            qualifiedName: "evaluation.consentGranted",
          },
          {
            label: "Refuse",
            qualifiedName: "evaluation.consentRefused",
          },
        ],
      },
      {
        state: "testing",
        label: "Test",
        kind: "linear",
        stampKey: "consentGrantedAt",
        waitingOn: "evaluator",
        nextAction: "Conduct assessments and write the report (60 days)",
        actions: [
          {
            label: "Submit report",
            qualifiedName: "evaluation.submitReport",
          },
        ],
      },
      {
        state: "report_ready",
        label: "Report",
        kind: "linear",
        stampKey: "reportReadyAt",
        waitingOn: "case_manager",
        nextAction: "Open eligibility determination and hand off the report",
      },
      {
        state: "eligibility_handoff",
        label: "Eligibility →",
        kind: "terminal-success",
        stampKey: "handedOffToEligibilityAt",
      },
    ],
    branches: [
      {
        state: "no_additional_data_needed",
        label: "No new data",
        kind: "terminal-success",
      },
      {
        state: "consent_refused",
        label: "Consent refused",
        kind: "terminal-alarm",
      },
      {
        state: "withdrawn",
        label: "Withdrawn",
        kind: "terminal-neutral",
      },
    ],
  },

  eligibility: {
    typeLabel: "Eligibility",
    subtitle: "§300.306 — eligibility determination",
    sequence: [
      {
        state: "pending",
        label: "Pending",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Convene the qualified-staff group + parent",
        actions: [
          {
            label: "Convene",
            qualifiedName: "eligibility.convene",
          },
        ],
      },
      {
        state: "in_meeting",
        label: "In meeting",
        kind: "linear",
        stampKey: "convenedAt",
        waitingOn: "team",
        nextAction: "Determine eligibility — category + basis required",
        // determineEligible / determineNotEligible need disability
        // category + written basis. That's a composer, not a one-arg
        // button — same posture as ARD routeToMeeting. They stay
        // linked from a separate surface so the never-ship-a-
        // binding-button-without-body rule isn't violated by an
        // action bar that'd silently fail on click.
      },
      {
        state: "eligible",
        label: "Eligible",
        kind: "terminal-success",
        stampKey: "determinedAt",
      },
    ],
    branches: [
      {
        state: "not_eligible",
        label: "Not eligible",
        kind: "terminal-neutral",
        stampKey: "determinedAt",
      },
      {
        state: "withdrawn",
        label: "Withdrawn",
        kind: "terminal-neutral",
      },
    ],
  },

  manifestation: {
    typeLabel: "Manifestation review",
    subtitle: "§300.530(e) — manifestation determination",
    sequence: [
      {
        state: "triggered",
        label: "Triggered",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Schedule MDR within 10 school days of the discipline event",
      },
      {
        state: "scheduled",
        label: "Scheduled",
        kind: "linear",
        stampKey: "scheduledFor",
        waitingOn: "team",
        nextAction: "Convene the team at the scheduled time",
        actions: [
          {
            label: "Convene meeting",
            qualifiedName: "manifestation.convene",
          },
        ],
      },
      {
        state: "in_review",
        label: "In review",
        kind: "linear",
        stampKey: "convenedAt",
        waitingOn: "team",
        nextAction: "Decide both §300.530(e)(1) prongs with written basis",
      },
      {
        state: "is_manifestation",
        label: "Manifestation",
        kind: "terminal-alarm",
        stampKey: "determinedAt",
      },
    ],
    branches: [
      {
        state: "not_manifestation",
        label: "Not a manifestation",
        kind: "terminal-neutral",
        stampKey: "determinedAt",
      },
      {
        state: "withdrawn",
        label: "Withdrawn",
        kind: "terminal-neutral",
      },
    ],
  },

  transfer_in: {
    typeLabel: "Transfer-in",
    subtitle: "§300.323(e)–(f) — out-of-state / in-state transfer",
    sequence: [
      {
        state: "proposed",
        label: "Stopgap",
        kind: "linear",
        waitingOn: "case_manager",
        nextAction: "Adopt the prior IEP or convene a team meeting",
      },
      {
        state: "active",
        label: "Adopted",
        kind: "terminal-success",
        stampKey: "finalizedAt",
      },
    ],
    branches: [
      {
        state: "superseded",
        label: "New ARD held",
        kind: "terminal-neutral",
      },
    ],
  },

  annual_review: {
    typeLabel: "Annual review",
    sequence: [],
    branches: [],
  },

  reevaluation: {
    typeLabel: "Reevaluation",
    sequence: [],
    branches: [],
  },
};

// Final states across every spec — used by callers to bucket "open"
// vs "closed" workflows without re-deriving from the spec each time.
export const FINAL_STATES: ReadonlySet<string> = (() => {
  const acc = new Set<string>();
  for (const spec of Object.values(LIFECYCLE_SPECS)) {
    for (const s of [...spec.sequence, ...spec.branches]) {
      if (s.kind.startsWith("terminal-")) acc.add(s.state);
    }
  }
  return acc;
})();
