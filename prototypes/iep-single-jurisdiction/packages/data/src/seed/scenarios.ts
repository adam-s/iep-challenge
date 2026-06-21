/**
 * Twelve real-world ARD scenarios. Each one is a (student, IEP, meeting,
 * audit-event chain) that walks the ARD lifecycle machine to a specific
 * terminal state.
 *
 * Used three places:
 *   1. seed-scenarios.ts inserts each scenario into the DB so the
 *      /scenarios runner has real data to chew on.
 *   2. The /scenarios UI in apps/web consumes this array directly to
 *      render the catalog and step-by-step replay.
 *   3. Future tests can replay each one through replayARDLifecycle() and
 *      assert the terminal state matches `expectedTerminalState`.
 *
 * Adding a scenario means: add it here, that's it. The seed picks it up
 * automatically via deterministicId(slug).
 */

import { createHash } from "node:crypto";
import type {
  ARDParticipant,
  ARDRequiredRole,
  ARDState,
  ARDSubtype,
  AuditReplayEvent,
} from "@iep/domain/machines";

/** A single audit event the seeder will insert + the runner replays. */
export interface ScenarioStep {
  title: string;
  /** What it teaches / why it's interesting. Surfaced in the runner UI. */
  note?: string;
  event: AuditReplayEvent;
}

export interface Scenario {
  slug: string;
  title: string;
  description: string;
  subtype: ARDSubtype;
  /** Initial machine context — participants, required roles, carve-out flags. */
  initialContext: {
    participants: ARDParticipant[];
    requiredRoles: ARDRequiredRole[];
    activePhysicalDanger?: boolean;
    expellableOffense?: boolean;
  };
  steps: ScenarioStep[];
  expectedTerminalState: ARDState;
  legalNotes: string[];
}

/* ============================================================================
 * Reusable participant rosters
 * ========================================================================== */

const NOW = "2026-05-13T10:00:00Z";
const T = (offsetHours: number): string => {
  const base = new Date("2026-05-13T10:00:00Z");
  base.setUTCHours(base.getUTCHours() + offsetHours);
  return base.toISOString();
};

function rosterStandardAttended(): ARDParticipant[] {
  return [
    {
      personId: "p-lea",
      requiredRole: "lea_representative",
      attendedAt: NOW,
    },
    { personId: "p-parent", requiredRole: "parent", attendedAt: NOW },
    {
      personId: "p-gened",
      requiredRole: "gen_ed_teacher",
      attendedAt: NOW,
    },
    {
      personId: "p-sped",
      requiredRole: "special_ed_teacher",
      attendedAt: NOW,
    },
  ];
}

function rosterStandardSignedAgree(): ARDParticipant[] {
  return rosterStandardAttended().map((p) => ({
    ...p,
    signatureAt: NOW,
    agreement: "agree",
  }));
}

function rosterWithExcusedGenEd(): ARDParticipant[] {
  const ps = rosterStandardSignedAgree();
  ps[2] = {
    personId: "p-gened",
    requiredRole: "gen_ed_teacher",
    excused: { excusedAt: NOW, agreementOnFile: true },
  };
  return ps;
}

function rosterTransitionAge14(): ARDParticipant[] {
  return [
    ...rosterStandardSignedAgree(),
    {
      personId: "p-transition",
      requiredRole: "transition_designee",
      attendedAt: NOW,
      signatureAt: NOW,
      agreement: "agree",
    },
  ];
}

function rosterInitialPostFie(): ARDParticipant[] {
  return [
    ...rosterStandardSignedAgree(),
    {
      personId: "p-eval",
      requiredRole: "evaluator",
      attendedAt: NOW,
      signatureAt: NOW,
      agreement: "agree",
    },
  ];
}

const STANDARD_REQUIRED_ROLES: ARDRequiredRole[] = [
  "lea_representative",
  "parent",
  "gen_ed_teacher",
  "special_ed_teacher",
];

const TRANSITION_REQUIRED_ROLES: ARDRequiredRole[] = [
  ...STANDARD_REQUIRED_ROLES,
  "transition_designee",
];

const INITIAL_POST_FIE_REQUIRED_ROLES: ARDRequiredRole[] = [
  ...STANDARD_REQUIRED_ROLES,
  "evaluator",
];

const ALL_SPECIAL_FACTORS = {
  behavior_impedes_learning: false,
  limited_english_proficiency: false,
  blind_or_visually_impaired: false,
  deaf_or_hard_of_hearing: false,
  communication_needs: false,
  assistive_technology: false,
};

/* ============================================================================
 * The twelve scenarios
 * ========================================================================== */

export const SCENARIOS: Scenario[] = [
  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "happy-path-annual",
    title: "Annual review, consensus reached, finalized",
    description:
      "Standard annual ARD. Notice sent → meeting convened with full quorum → consensus → signatures → recorded → finalized.",
    subtype: "annual",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent (5-school-day clock starts)",
        note: "19 TAC §89.1050(c) requires 5 school days minimum before the meeting.",
        event: {
          action: "ard.notice_sent",
          at: T(0),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Meeting convened — quorum present",
        note: "§300.321 roles all attended.",
        event: {
          action: "ard.convened",
          at: T(120),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Consensus reached",
        event: {
          action: "ard.consensus_reached",
          at: T(122),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "All attendees sign",
        event: {
          action: "ard.signed",
          at: T(123),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Special factors considered (six-key checklist)",
        note: "OBL-045 / 19 TAC §89.1050(o).",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Deliberations compiled → finalized",
        event: {
          action: "ard.finalized",
          at: T(126),
          actorPersonId: "p-lea",
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "19 TAC §89.1050(c) — 5-school-day notice",
      "§300.321 — quorum composition",
      "OBL-037 — per-attendee signature",
      "OBL-045 — special-factors checklist",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "happy-path-with-recess",
    title: "Disagreement → 10-day recess → reconvene → consensus",
    description:
      "Team disagrees, recess invoked, team meets again 10 school days later and reaches consensus.",
    subtype: "annual",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Meeting convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Team disagrees on required elements → recess",
        note: "10-school-day window per 19 TAC §89.1050(f).",
        event: {
          action: "ard.disagreed",
          at: T(122),
          actorPersonId: "p-lea",
          metadata: { endsAt: T(122 + 24 * 14) },
        },
      },
      {
        title: "Reconvene after recess",
        event: {
          action: "ard.reconvened",
          at: T(122 + 24 * 14),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Consensus reached on second pass",
        event: {
          action: "ard.consensus_reached",
          at: T(122 + 24 * 14 + 1),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "All attendees sign",
        event: {
          action: "ard.signed",
          at: T(122 + 24 * 14 + 2),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(122 + 24 * 14 + 3),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: {
          action: "ard.finalized",
          at: T(122 + 24 * 14 + 4),
          actorPersonId: "p-lea",
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "19 TAC §89.1050(f) — 10-school-day recess",
      "Texas Mutual Agreement framework — no majority voting",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "five-day-waiver",
    title: "Parent waives 5-day notice, meets immediately",
    description:
      "Parent signs a waiver to skip the 5-school-day notice window. Goes directly proposed → in_meeting.",
    subtype: "annual",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Parent signs 5-day-notice waiver",
        note: "TEA permits the parent waiver per OBL-007.",
        event: {
          action: "ard.notice_waived",
          at: T(0),
          actorPersonId: "p-parent",
        },
      },
      {
        title: "Consensus reached",
        event: {
          action: "ard.consensus_reached",
          at: T(2),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(3), actorPersonId: "p-lea" },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(4),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(5), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: ["OBL-007 — parental waiver of 5-school-day window"],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "recess-blocked-campus-danger",
    title: "Recess attempted but blocked (active physical danger)",
    description:
      "Team disagrees, but the student presents an active physical danger so the recess opportunity is unavailable.",
    subtype: "manifestation_determination",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
      activePhysicalDanger: true,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Meeting convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Disagree — recess GUARD REJECTS (stays in_meeting)",
        note: "19 TAC §89.1055(p)(1) blocks the recess opportunity when a student is an active physical danger.",
        event: {
          action: "ard.disagreed",
          at: T(122),
          actorPersonId: "p-lea",
          metadata: { endsAt: T(122 + 24 * 14) },
        },
      },
      {
        title: "Team waives recess opportunity, proceeds to recording",
        event: {
          action: "ard.recess_waived",
          at: T(123),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(125), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "19 TAC §89.1055(p)(1) — recess carve-out for active physical danger",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "recess-blocked-expellable-offense",
    title: "Recess attempted but blocked (expellable offense)",
    description:
      "Same carve-out shape as campus-danger, but the trigger is an expellable-offense placement.",
    subtype: "manifestation_determination",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
      expellableOffense: true,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Meeting convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Disagree — recess GUARD REJECTS",
        note: "19 TAC §89.1055(p)(1) blocks the recess when the placement is for an expellable offense.",
        event: {
          action: "ard.disagreed",
          at: T(122),
          actorPersonId: "p-lea",
          metadata: { endsAt: T(122 + 24 * 14) },
        },
      },
      {
        title: "Team waives recess opportunity",
        event: {
          action: "ard.recess_waived",
          at: T(123),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(125), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "19 TAC §89.1055(p)(1) — recess carve-out for expellable offense",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "forced-district-implementation",
    title: "Recess expires without agreement → forced implementation",
    description:
      "Team disagrees, takes the full 10-day recess, reconvenes but still no consensus. District implements with PWN + 5-school-day delay.",
    subtype: "annual",
    initialContext: {
      participants: rosterStandardAttended(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Meeting convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Disagreement → recess",
        event: {
          action: "ard.disagreed",
          at: T(122),
          actorPersonId: "p-lea",
          metadata: { endsAt: T(122 + 24 * 14) },
        },
      },
      {
        title: "Recess expires without agreement → force implementation",
        note: "19 TAC §89.1050(g) — district implements; PWN + Notice of Procedural Safeguards issued; 5-school-day implementation delay.",
        event: {
          action: "ard.force_implementation",
          at: T(122 + 24 * 14),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "5-school-day implementation delay elapses, finalized",
        event: {
          action: "ard.finalized_forced",
          at: T(122 + 24 * 14 + 24 * 7),
          actorPersonId: "p-lea",
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "19 TAC §89.1050(g) — district force-implementation path",
      "PWN under §300.503 + Notice of Procedural Safeguards",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "excused-gen-ed-teacher",
    title: "Gen-ed teacher excused with written input — quorum still met",
    description:
      "The general-ed teacher cannot attend; excused in writing with input provided. Quorum guard counts the excusal as covered.",
    subtype: "annual",
    initialContext: {
      participants: rosterWithExcusedGenEd(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Meeting convened — quorum met via excusal-with-input",
        note: "OBL-049 / §300.321(e): excused-with-input on file substitutes for attendance.",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus reached",
        event: {
          action: "ard.consensus_reached",
          at: T(122),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(123), actorPersonId: "p-lea" },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(125), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: ["§300.321(e) / OBL-049 — written excusal with input"],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "amendment-allowed-accommodation",
    title: "Amendment without meeting: add an accommodation (green-zone)",
    description:
      "IEP already finalized. Team agrees to a small accommodation addition via written amendment. Guard admits.",
    subtype: "amendment_without_meeting",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      // Reach finalized first
      {
        title: "Underlying annual ARD finalized",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus",
        event: {
          action: "ard.consensus_reached",
          at: T(121),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(122), actorPersonId: "p-lea" },
      },
      {
        title: "Recorded",
        event: {
          action: "ard.recorded",
          at: T(123),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(124), actorPersonId: "p-lea" },
      },
      {
        title: "Amendment proposed — green-zone accommodation",
        note: "34 CFR §300.324(a)(4) — accommodation addition is amendable without a meeting.",
        event: {
          action: "ard.amendment_proposed",
          at: T(200),
          actorPersonId: "p-sped",
          metadata: {
            scopeDiff: {
              fields: [
                {
                  kind: "accommodation_add",
                  field: "accommodations[3]",
                  from: null,
                  to: "extended time on assignments",
                },
              ],
            },
          },
        },
      },
      {
        title: "Both parties sign amendment",
        event: {
          action: "ard.amendment_signed",
          at: T(204),
          actorPersonId: "p-parent",
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "34 CFR §300.324(a)(4) — amendment without meeting",
      "19 TAC §89.1050(j) — Texas green-zone limits",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "amendment-revoked-mid-draft",
    title: "Amendment proposed then revoked by parent (rollback)",
    description:
      "Amendment drafted, parent revokes mid-draft. IEP stays at the prior locked state; a fresh ARD must be scheduled.",
    subtype: "amendment_without_meeting",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Underlying annual ARD finalized (abbreviated)",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus",
        event: {
          action: "ard.consensus_reached",
          at: T(121),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(122), actorPersonId: "p-lea" },
      },
      {
        title: "Recorded",
        event: {
          action: "ard.recorded",
          at: T(123),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(124), actorPersonId: "p-lea" },
      },
      {
        title: "Amendment proposed — service location",
        event: {
          action: "ard.amendment_proposed",
          at: T(200),
          actorPersonId: "p-sped",
          metadata: {
            scopeDiff: {
              fields: [
                {
                  kind: "service_location",
                  field: "services[0].location",
                  from: "room A",
                  to: "room B",
                },
              ],
            },
          },
        },
      },
      {
        title: "Parent revokes amendment mid-draft",
        note: "Parental override — rollback to status-quo IEP; standard 5-day notice path must be used for any forced change.",
        event: {
          action: "ard.amendment_revoked",
          at: T(202),
          actorPersonId: "p-parent",
          metadata: { reason: "wants discussion at full ARD" },
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "Parental override doctrine — revocable until co-signed",
      "Triggers fresh §300.503 PWN if district pursues change",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "amendment-scope-rejected-placement",
    title: "Amendment attempted for placement change — guard rejects",
    description:
      "Team proposes a placement change as an amendment-without-meeting. Guard rejects (red-zone). Full ARD required.",
    subtype: "amendment_without_meeting",
    initialContext: {
      participants: rosterStandardSignedAgree(),
      requiredRoles: STANDARD_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Underlying annual ARD finalized (abbreviated)",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Convened",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus",
        event: {
          action: "ard.consensus_reached",
          at: T(121),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(122), actorPersonId: "p-lea" },
      },
      {
        title: "Recorded",
        event: {
          action: "ard.recorded",
          at: T(123),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(124), actorPersonId: "p-lea" },
      },
      {
        title: "Amendment attempted — placement change REJECTED",
        note: "§300.324(a)(4)(ii) — placement / LRE changes require an ARD.",
        event: {
          action: "ard.amendment_proposed",
          at: T(200),
          actorPersonId: "p-sped",
          metadata: {
            scopeDiff: {
              fields: [
                {
                  kind: "placement_change",
                  field: "placement",
                  from: "mainstream",
                  to: "self_contained",
                },
              ],
            },
          },
        },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "§300.324(a)(4)(ii) — red-zone fields require an ARD",
      "19 TAC §89.1050(j) — Texas mirror of the federal carve-out",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "initial-post-fie",
    title: "Initial ARD after FIE — evaluator role enforced",
    description:
      "First ARD after a Full Individual Evaluation. Quorum requires an evaluator who can interpret instructional implications.",
    subtype: "initial_post_fie",
    initialContext: {
      participants: rosterInitialPostFie(),
      requiredRoles: INITIAL_POST_FIE_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Convened — evaluator present per §300.321(a)(5)",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus",
        event: {
          action: "ard.consensus_reached",
          at: T(122),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(123), actorPersonId: "p-lea" },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized — services start within 30 calendar days",
        event: { action: "ard.finalized", at: T(125), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "§300.321(a)(5) — evaluator required when new eval data is discussed",
      "§300.323(c) — services start within 30 calendar days",
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: "transition-age-14",
    title: "Annual ARD at age 14 — transition designee required",
    description:
      "Texas extension to §300.321(b): transition designee required at age 14+ per TEC §29.011, earlier than the federal age-16 floor.",
    subtype: "transition",
    initialContext: {
      participants: rosterTransitionAge14(),
      requiredRoles: TRANSITION_REQUIRED_ROLES,
    },
    steps: [
      {
        title: "Notice sent",
        event: { action: "ard.notice_sent", at: T(0), actorPersonId: "p-lea" },
      },
      {
        title: "Convened — transition designee present",
        event: { action: "ard.convened", at: T(120), actorPersonId: "p-lea" },
      },
      {
        title: "Consensus including transition plan",
        event: {
          action: "ard.consensus_reached",
          at: T(122),
          actorPersonId: "p-lea",
        },
      },
      {
        title: "Signed",
        event: { action: "ard.signed", at: T(123), actorPersonId: "p-lea" },
      },
      {
        title: "Special factors considered",
        event: {
          action: "ard.recorded",
          at: T(124),
          actorPersonId: "p-lea",
          metadata: { specialFactors: ALL_SPECIAL_FACTORS },
        },
      },
      {
        title: "Finalized",
        event: { action: "ard.finalized", at: T(125), actorPersonId: "p-lea" },
      },
    ],
    expectedTerminalState: "finalized.locked",
    legalNotes: [
      "TEC §29.011 — Texas transition floor at age 14",
      "§300.321(b) — federal transition role at age 16",
    ],
  },
];

export const SCENARIOS_BY_SLUG: Record<string, Scenario> = Object.fromEntries(
  SCENARIOS.map((s) => [s.slug, s]),
);

// Deterministic UUIDv5-shaped id derived from a slug + tag. The same
// (slug, tag) pair always yields the same uuid — that's what lets the
// /scenarios runner look up the seeded meeting / student / iep_version
// without persisting a slug column anywhere. SHA-1 hash truncated to 32
// hex chars, then formatted with the v5 version + RFC-4122 variant
// marker so Postgres accepts it as a uuid.
export function scenarioId(slug: string, tag: "student" | "iep" | "iep_version" | "meeting"): string {
  const h = createHash("sha1").update(`${slug}::${tag}`).digest("hex");
  const v = `5${h.slice(13, 16)}`; // version 5
  const r = `${(parseInt(h[16], 16) & 0x3 | 0x8).toString(16)}${h.slice(17, 20)}`; // variant 10xx
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${v}-${r}-${h.slice(20, 32)}`;
}
