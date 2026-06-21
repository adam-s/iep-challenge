// Matter sample data — a "matter" is a student's case: the spine the whole app
// organizes around. Each matter gathers the student, the team working it (case
// manager + related-service providers + family contacts), the case status and
// next statutory deadline, plus the per-matter files, workflows, and activity
// the workspace renders. Names are reused from the directory (lib/sample/people.ts)
// so a matter and a person resolve to the same real people. Fictional,
// ethics-compliant fixtures; person-first language throughout.

import type { DeadlineTone } from "@/components/ui/deadline-pill";
import type { RibbonStep } from "@/components/ui/state-ribbon";
import type { StateTimelineNode } from "@/components/ui/state-timeline";
import type { TimelineTone } from "@/components/ui/timeline";

// The Badge `tone` prop is a closed inline set in the Badge cva (not exported);
// mirror it here so the fixtures pick a valid tone at authoring time. Used by
// both file-kind tones and workflow status chips.
type BadgeTone = "none" | "ok" | "warning" | "overdue" | "info" | "accent";

// ── Team ──────────────────────────────────────────────────────────────────────
// A person on the matter's team. `kind` drives the role grouping in the identity
// strip; `relation` is the human label under the avatar.
export type MatterTeamKind = "case_manager" | "service" | "family";

export type MatterTeamMember = {
  // Resolves to a directory person id where one exists (so a future link works).
  personId?: string;
  name: string;
  initials: string;
  // Role label shown under the avatar (e.g. "Case manager", "Speech", "Parent").
  relation: string;
  kind: MatterTeamKind;
};

// ── Files ──────────────────────────────────────────────────────────────────────
export type MatterFile = {
  id: string;
  name: string;
  // Document class — drives the Badge tone (IEP/Consent/Evaluation/…).
  kind: MatterFileKind;
  by: string;
  when: string;
};

export type MatterFileKind =
  | "IEP"
  | "Consent"
  | "Evaluation"
  | "Assessment"
  | "Notice"
  | "Behavior log"
  | "Service log"
  | "Report";

// A file kind maps to one Badge tone so the same class always reads the same
// color — derived here, never invented at the call site.
export const FILE_KIND_TONE: Record<MatterFileKind, BadgeTone> = {
  IEP: "accent",
  Consent: "info",
  Evaluation: "info",
  Assessment: "none",
  Notice: "warning",
  "Behavior log": "warning",
  "Service log": "ok",
  Report: "none",
};

// ── Workflows ───────────────────────────────────────────────────────────────────
// A workflow on the matter — an IEP lifecycle, an evaluation pipeline, a PWN.
// `steps` + `current` feed the StateRibbon directly; `waitingOn`/`branches`
// mirror that primitive's optional props. `nextStep` is the one-line "what
// happens next" under the ribbon.
export type MatterWorkflow = {
  id: string;
  title: string;
  steps: RibbonStep[];
  current: string;
  waitingOn?: string;
  branches?: string[];
  nextStep: string;
  // Tone for the workflow's status chip (derived from where it sits).
  statusLabel: string;
  statusTone: BadgeTone;
};

// ── Activity ────────────────────────────────────────────────────────────────────
// One event in the matter's history. Pre-grouped by day for the Timeline.
export type MatterEvent = {
  id: string;
  title: string;
  detail?: string;
  when: string;
  tone?: TimelineTone;
};

export type MatterActivityDay = {
  day: string;
  events: MatterEvent[];
};

// ── Matter ──────────────────────────────────────────────────────────────────────
export type MatterStatus = "active" | "evaluation" | "review" | "monitoring";

// Status → the calm secondary chip on the list + identity strip.
export const STATUS_LABEL: Record<MatterStatus, string> = {
  active: "Active IEP",
  evaluation: "In evaluation",
  review: "Annual review",
  monitoring: "Monitoring",
};

export const STATUS_TONE: Record<MatterStatus, BadgeTone> = {
  active: "ok",
  evaluation: "info",
  review: "accent",
  monitoring: "none",
};

export type Matter = {
  id: string;
  // The student the case is about.
  student: string;
  studentInitials: string;
  grade: string;
  school: string;
  status: MatterStatus;
  // The single next statutory deadline shown on the list + identity strip.
  deadline: { label: string; due: string; tone: DeadlineTone };
  team: MatterTeamMember[];
  files: MatterFile[];
  workflows: MatterWorkflow[];
  // The matter's lifecycle as ONE nested chronology for the Workflows tab —
  // workflows whose steps EMBED child workflows (a reevaluation's Consent step
  // holds the consent workflow, which holds its own steps). Mirrors plugin2's
  // buildMatterStateTree anchoring (a consent nests under its evaluation's
  // consent_pending row). Rendered via StateTimeline.
  stateTree?: StateTimelineNode[];
  activity: MatterActivityDay[];
};

// Convenience accessors for the team groups (the identity strip renders them in
// this order: case manager, then services, then family).
export function caseManager(m: Matter): MatterTeamMember | undefined {
  return m.team.find((t) => t.kind === "case_manager");
}
export function services(m: Matter): MatterTeamMember[] {
  return m.team.filter((t) => t.kind === "service");
}
export function family(m: Matter): MatterTeamMember[] {
  return m.team.filter((t) => t.kind === "family");
}

// ── The fixtures ─────────────────────────────────────────────────────────────────

const aisha: MatterTeamMember = {
  personId: "aisha-roberts",
  name: "Aisha Roberts",
  initials: "AR",
  relation: "Case manager",
  kind: "case_manager",
};

export const matters: Matter[] = [
  {
    id: "alex-rivera",
    student: "Alex Rivera",
    studentInitials: "AR",
    grade: "Grade 4",
    school: "Lincoln Elementary",
    status: "review",
    deadline: { label: "Annual review", due: "due May 14", tone: "warning" },
    team: [
      aisha,
      {
        personId: "rosa-delgado",
        name: "Rosa Delgado",
        initials: "RD",
        relation: "Speech-language",
        kind: "service",
      },
      {
        personId: "marcus-jensen",
        name: "Marcus Jensen",
        initials: "MJ",
        relation: "Resource room",
        kind: "service",
      },
      {
        personId: "elena-rivera",
        name: "Elena Rivera",
        initials: "ER",
        relation: "Parent",
        kind: "family",
      },
      {
        name: "Marco Rivera",
        initials: "MR",
        relation: "Co-guardian",
        kind: "family",
      },
    ],
    files: [
      { id: "f-1", name: "alex-iep-2025.pdf", kind: "IEP", by: "Aisha Roberts", when: "Mar 3" },
      { id: "f-2", name: "reading-inventory-may.pdf", kind: "Assessment", by: "Sarah Choi", when: "May 19" },
      { id: "f-3", name: "consent-reeval-alex.pdf", kind: "Consent", by: "Elena Rivera", when: "May 2" },
      { id: "f-4", name: "annual-review-draft.pdf", kind: "IEP", by: "Aisha Roberts", when: "May 22" },
      { id: "f-5", name: "speech-minutes-q3.pdf", kind: "Service log", by: "Rosa Delgado", when: "May 26" },
    ],
    workflows: [
      {
        id: "w-annual",
        title: "Annual review",
        steps: [
          { state: "draft", label: "Draft" },
          { state: "notice", label: "Notice sent" },
          { state: "scheduled", label: "Meeting scheduled" },
          { state: "held", label: "Meeting held" },
          { state: "finalized", label: "Finalized", kind: "terminal-success" },
        ],
        current: "scheduled",
        waitingOn: "the team meeting on May 28",
        nextStep: "Hold the annual-review meeting, then finalize the plan within the same session.",
        statusLabel: "Meeting scheduled",
        statusTone: "info",
      },
      {
        id: "w-consent",
        title: "Re-evaluation consent",
        steps: [
          { state: "requested", label: "Requested" },
          { state: "sent", label: "Sent to family" },
          { state: "granted", label: "Consent granted", kind: "terminal-success" },
        ],
        current: "sent",
        waitingOn: "Elena Rivera's signature",
        branches: ["Consent refused", "No response → follow-up"],
        nextStep: "Family received the consent request on May 2 — follow up if unsigned by May 16.",
        statusLabel: "Awaiting signature",
        statusTone: "warning",
      },
    ],
    // The lifecycle as one nested chronology — note the embedding: the
    // reevaluation's "Consent" step holds the consent workflow, which holds its
    // own Requested/Granted steps (4 levels deep), and the annual review stacks
    // alongside it. This is the shape plugin2's buildMatterStateTree produces.
    stateTree: [
      {
        id: "reeval",
        title: "Triennial reevaluation",
        status: "active",
        when: "May 27",
        detail: "§300.301–§300.306 · evaluation pipeline",
        children: [
          { id: "reeval:propose", title: "Propose", status: "done", when: "May 12" },
          {
            id: "reeval:reed",
            title: "Review existing data (REED)",
            status: "active",
            when: "May 15",
            actor: "ARD team",
            detail: "Decide what new assessments are needed — or that none are",
          },
          {
            id: "reeval:consent",
            title: "Consent",
            status: "future",
            children: [
              {
                id: "consent-wf",
                title: "Consent to reevaluate Alex — sent May 20",
                status: "active",
                when: "May 20",
                detail: "§300.300 · informed parental consent",
                children: [
                  {
                    id: "consent-wf:requested",
                    title: "Requested",
                    status: "active",
                    when: "May 20",
                    actor: "Elena Rivera",
                    detail: "Grant or refuse in writing — services pause until granted",
                    blockedBy: [{ reason: "parent consent not yet granted" }],
                  },
                  { id: "consent-wf:granted", title: "Granted", status: "future" },
                ],
              },
            ],
          },
          { id: "reeval:test", title: "Test", status: "future" },
          { id: "reeval:report", title: "Report", status: "future" },
          { id: "reeval:handoff", title: "Eligibility →", status: "future" },
        ],
      },
      {
        id: "ard",
        title: "Annual review",
        status: "active",
        when: "May 27",
        detail: "§300.323–§300.324 · stacks with the reevaluation",
        children: [
          { id: "ard:draft", title: "Draft", status: "done", when: "May 2" },
          { id: "ard:notice", title: "Notice sent", status: "done", when: "May 8" },
          {
            id: "ard:scheduled",
            title: "Meeting scheduled",
            status: "active",
            actor: "Case manager",
            detail: "Hold the meeting May 28, then finalize the plan in the same session",
            cta: { label: "Open notice →", href: "/matters/alex-rivera?tab=Workflows" },
          },
          { id: "ard:held", title: "Meeting held", status: "future" },
          { id: "ard:agree", title: "Reconciled", status: "future" },
          { id: "ard:active", title: "Plan active", status: "future" },
        ],
      },
    ],
    activity: [
      {
        day: "Today · May 28",
        events: [
          {
            id: "e-1",
            title: "Annual-review meeting scheduled",
            detail: "Thu, May 28 · 11:00 am — interpreter requested",
            when: "8:42 am",
            tone: "info",
          },
          {
            id: "e-2",
            title: "Elena Rivera replied about timing",
            detail: "“Either the 12th or the 14th works for us.”",
            when: "8:42 am",
          },
        ],
      },
      {
        day: "Yesterday · May 27",
        events: [
          {
            id: "e-3",
            title: "Reading running record uploaded",
            detail: "Sarah Choi — two levels above benchmark",
            when: "3:10 pm",
            tone: "ok",
          },
          {
            id: "e-4",
            title: "Annual-review draft saved",
            detail: "Aisha Roberts revised the present-levels narrative",
            when: "1:24 pm",
          },
        ],
      },
      {
        day: "May 2",
        events: [
          {
            id: "e-5",
            title: "Re-evaluation consent sent to family",
            detail: "Awaiting signature — follow up by May 16",
            when: "9:05 am",
            tone: "warning",
          },
        ],
      },
    ],
  },
  {
    id: "noah-carter",
    student: "Noah Carter",
    studentInitials: "NC",
    grade: "Grade 3",
    school: "Lincoln Elementary",
    status: "evaluation",
    deadline: { label: "Eligibility decision", due: "due May 26", tone: "alarm" },
    team: [
      aisha,
      {
        personId: "priya-chen",
        name: "Dr. Priya Chen",
        initials: "PC",
        relation: "Evaluator",
        kind: "service",
      },
      {
        name: "Tanya Carter",
        initials: "TC",
        relation: "Parent",
        kind: "family",
      },
    ],
    files: [
      { id: "f-1", name: "noah-eval-summary.pdf", kind: "Evaluation", by: "Dr. Priya Chen", when: "May 25" },
      { id: "f-2", name: "consent-eval-noah.pdf", kind: "Consent", by: "Tanya Carter", when: "Apr 14" },
      { id: "f-3", name: "classroom-observation.pdf", kind: "Assessment", by: "Dr. Priya Chen", when: "May 8" },
    ],
    workflows: [
      {
        id: "w-eval",
        title: "Initial evaluation",
        steps: [
          { state: "referral", label: "Referral" },
          { state: "consent", label: "Consent" },
          { state: "assessing", label: "Assessing" },
          { state: "eligibility", label: "Eligibility" },
          { state: "iep", label: "IEP if eligible", kind: "terminal-success" },
        ],
        current: "eligibility",
        waitingOn: "the eligibility meeting on May 26",
        branches: ["Found not eligible"],
        nextStep: "Convene the eligibility team to record the determination — clock runs out May 26.",
        statusLabel: "Eligibility due",
        statusTone: "overdue",
      },
    ],
    activity: [
      {
        day: "Yesterday · May 25",
        events: [
          {
            id: "e-1",
            title: "Evaluation summary completed",
            detail: "Dr. Priya Chen — ready for the eligibility team",
            when: "4:30 pm",
            tone: "ok",
          },
        ],
      },
      {
        day: "May 8",
        events: [
          {
            id: "e-2",
            title: "Classroom observation logged",
            detail: "Dr. Priya Chen observed the morning literacy block",
            when: "10:15 am",
          },
        ],
      },
      {
        day: "Apr 14",
        events: [
          {
            id: "e-3",
            title: "Evaluation consent granted",
            detail: "Tanya Carter signed — 60-school-day clock started",
            when: "2:00 pm",
            tone: "info",
          },
        ],
      },
    ],
  },
  {
    id: "theo-brooks",
    student: "Theo Brooks",
    studentInitials: "TB",
    grade: "Grade 5",
    school: "Lincoln Elementary",
    status: "active",
    deadline: { label: "Quarterly progress", due: "due Jun 6", tone: "neutral" },
    team: [
      aisha,
      {
        personId: "marcus-jensen",
        name: "Marcus Jensen",
        initials: "MJ",
        relation: "Resource room",
        kind: "service",
      },
      {
        name: "Dana Brooks",
        initials: "DB",
        relation: "Parent",
        kind: "family",
      },
    ],
    files: [
      { id: "f-1", name: "theo-iep-2026.pdf", kind: "IEP", by: "Aisha Roberts", when: "Jan 12" },
      { id: "f-2", name: "theo-behavior-log-may.pdf", kind: "Behavior log", by: "Marcus Jensen", when: "May 22" },
      { id: "f-3", name: "bip-theo.pdf", kind: "Report", by: "Marcus Jensen", when: "Feb 3" },
    ],
    workflows: [
      {
        id: "w-bip",
        title: "Behavior support plan",
        steps: [
          { state: "fba", label: "FBA" },
          { state: "bip", label: "BIP in place" },
          { state: "monitoring", label: "Monitoring" },
          { state: "review", label: "Review", kind: "terminal-neutral" },
        ],
        current: "monitoring",
        nextStep: "Reset-room visits dropped from 4× to 1× a week — review the plan at the next check-in.",
        statusLabel: "On track",
        statusTone: "ok",
      },
    ],
    activity: [
      {
        day: "May 22",
        events: [
          {
            id: "e-1",
            title: "Behavior log updated",
            detail: "Marcus Jensen — reset-room visits down to 1× a week",
            when: "11:40 am",
            tone: "ok",
          },
        ],
      },
      {
        day: "Jan 12",
        events: [
          {
            id: "e-2",
            title: "IEP finalized for the year",
            detail: "Aisha Roberts locked the annual plan",
            when: "9:00 am",
            tone: "info",
          },
        ],
      },
    ],
  },
];

// Open-records seed — the matters that start "open" in the workspace RecordTabs
// (the closable folder-tab bar). A subset of the full list.
export const OPEN_MATTER_IDS = ["alex-rivera", "noah-carter", "theo-brooks"] as const;

export const DEFAULT_MATTER_ID = "alex-rivera";

export function getMatter(id: string | undefined): Matter {
  return matters.find((m) => m.id === id) ?? matters[0];
}

// Sub-views of a matter, server-rendered via ?tab=.
export const matterTabs = ["Files", "Workflows", "Timeline"] as const;
export type MatterTab = (typeof matterTabs)[number];
