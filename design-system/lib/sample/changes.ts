// IEP-as-Pull-Request — the product idea, folded in from the proto-dashboard
// sketch and re-grounded on the design system. The conceit (verbatim from the
// prototype):
//
//   pull request                → an IEP revision (a "Change" to the plan)
//   base ← head                 → the active plan (HEAD) ← the proposed revision
//   reviewers                   → the §300.321 IEP team (parent · LEA · sped · gen-ed)
//   approve / request-changes   → sign in agreement / dissent
//   "merge pull request"        → activate the IEP (the last required signature merges)
//   the diff / files            → the plan sections (PLAAFP · goals · services · placement)
//   a dissent                   → triggers a Prior Written Notice (§300.503)
//   an Issue                    → a statutory request that may open a Change
//
// The prototype hard-coded GitHub's open-green / merged-purple hexes; here every
// state maps to a closed Badge tone, so the rainbow collapses onto the single
// accent + the ok/warning/overdue/info status scale (no raw color leaves this file).
import {
  CircleCheck,
  CircleDot,
  GitMerge,
  GitPullRequest,
  GitPullRequestDraft,
  type LucideIcon,
} from "lucide-react";
import type { BadgeTone } from "@/components/ui/badge";

// ── the IEP "change" (pull request) ───────────────────────────────────────────

/** The lifecycle of an IEP revision, framed as a PR. */
export type ChangeState = "draft" | "awaiting" | "ready" | "active";

/** A reviewer's signing posture (§300.321 + §300.300). */
export type Posture = "agreed" | "exceptions" | "dissented" | "pending";

export type Signer = {
  name: string;
  initials: string;
  /** the §300.321 role this person signs as */
  role: string;
  /** required signatures gate activation; optional members attend but don't block */
  required: boolean;
  posture: Posture;
  /** human "signed" date, or null */
  signedAt: string | null;
};

/** One section of the plan — a "file" in the diff, with a change summary. */
export type SectionChange = "added" | "modified" | "unchanged";
export type PlanSection = {
  label: string;
  cite: string;
  change: SectionChange;
  summary: string;
};

/** A timeline event on the change (the PR conversation). */
export type ChangeEvent =
  | { kind: "comment"; author: string; role: string; ago: string; body: string }
  | { kind: "signed"; author: string; role: string; ago: string; posture: Posture }
  | { kind: "opened"; author: string; ago: string };

export type IepChange = {
  /** route slug — /changes/<id> */
  id: string;
  number: number;
  student: string;
  studentInitials: string;
  grade: string;
  school: string;
  title: string;
  state: ChangeState;
  author: string; // the case manager who opened it
  ago: string;
  /** statutory due date (e.g. the ARD meeting / signature window) */
  due: string;
  labels: string[];
  signers: Signer[];
  sections: PlanSection[];
  events: ChangeEvent[];
  /** the statutory request this change resolves, if any */
  linkedRequest?: { id: number; title: string };
  comments: number;
};

// ── per-state metadata — tone replaces the prototype's hard-coded hex ──────────

export const CHANGE_STATE: Record<
  ChangeState,
  { label: string; verb: string; tone: BadgeTone; icon: LucideIcon }
> = {
  draft: { label: "Draft", verb: "drafted", tone: "neutral", icon: GitPullRequestDraft },
  awaiting: { label: "Awaiting signatures", verb: "opened", tone: "warning", icon: GitPullRequest },
  ready: { label: "Ready to activate", verb: "opened", tone: "ok", icon: CircleCheck },
  active: { label: "Active", verb: "activated", tone: "info", icon: GitMerge },
};

export const POSTURE: Record<Posture, { label: string; tone: BadgeTone; icon: LucideIcon }> = {
  agreed: { label: "Agreed", tone: "ok", icon: CircleCheck },
  exceptions: { label: "Agreed with exceptions", tone: "warning", icon: CircleDot },
  dissented: { label: "Dissented", tone: "overdue", icon: CircleDot },
  pending: { label: "Awaiting signature", tone: "neutral", icon: CircleDot },
};

export const SECTION_CHANGE: Record<SectionChange, { sign: string; tone: BadgeTone }> = {
  added: { sign: "+", tone: "ok" },
  modified: { sign: "~", tone: "warning" },
  unchanged: { sign: "=", tone: "neutral" },
};

// ── derived helpers ────────────────────────────────────────────────────────────

export const requiredSigners = (c: IepChange) => c.signers.filter((s) => s.required);
export const signedCount = (c: IepChange) =>
  requiredSigners(c).filter((s) => s.signedAt !== null).length;
export const waitingOn = (c: IepChange) =>
  requiredSigners(c).filter((s) => s.signedAt === null);
export const hasDissent = (c: IepChange) => c.signers.some((s) => s.posture === "dissented");
export const isReady = (c: IepChange) => {
  const need = requiredSigners(c).length;
  return need > 0 && signedCount(c) === need;
};

export const getChange = (id: string) => CHANGES.find((c) => c.id === id);

// ── the caseload of IEP changes (open pull requests) ──────────────────────────

export const CHANGES: IepChange[] = [
  {
    id: "mateo-r",
    number: 1,
    student: "Mateo R.",
    studentInitials: "MR",
    grade: "Grade 4",
    school: "Lincoln Elementary",
    title: "FY26 annual IEP",
    state: "awaiting",
    author: "Casey Liu",
    ago: "3 days ago",
    due: "Jun 24",
    labels: ["annual review", "§300.321"],
    linkedRequest: { id: 9, title: "Reevaluation: three-year window opens this fall" },
    comments: 3,
    signers: [
      { name: "Pat Moreno", initials: "PM", role: "Parent / guardian", required: true, posture: "pending", signedAt: null },
      { name: "Avery Chen", initials: "AC", role: "LEA representative", required: true, posture: "pending", signedAt: null },
      { name: "Sam Ortega", initials: "SO", role: "Special education teacher", required: true, posture: "pending", signedAt: null },
      { name: "Riley Kim", initials: "RK", role: "General education teacher", required: false, posture: "pending", signedAt: null },
    ],
    sections: [
      { label: "Present levels (PLAAFP)", cite: "§300.320(a)(1)", change: "modified", summary: "reading fluency · written expression · peer interaction" },
      { label: "Annual goals", cite: "§300.320(a)(2)", change: "modified", summary: "3 goals — reading goal updated per the May 2 evaluation" },
      { label: "Services", cite: "§300.320(a)(4)", change: "unchanged", summary: "specialized instruction 5×/wk · speech 2×/wk" },
      { label: "Accommodations", cite: "§300.320(a)(6)", change: "unchanged", summary: "extended time · small-group testing · movement breaks" },
      { label: "Placement (LRE)", cite: "§300.320(a)(5)", change: "unchanged", summary: "general education, 80%+ of the day" },
    ],
    events: [
      { kind: "opened", author: "Casey Liu", ago: "3 days ago" },
      { kind: "comment", author: "Casey Liu", role: "Case manager", ago: "3 days ago", body: "Annual review for Mateo. Goals were updated per the May 2 evaluation. @Pat — please look over the new reading goal before signing." },
      { kind: "comment", author: "Sam Ortega", role: "Special education teacher", ago: "2 days ago", body: "Accommodations carry over from last year. The prior IEP had the same testing supports — no change needed." },
    ],
  },
  {
    id: "aisha-t",
    number: 2,
    student: "Aisha T.",
    studentInitials: "AT",
    grade: "Grade 5",
    school: "Lincoln Elementary",
    title: "FY26 annual IEP",
    state: "awaiting",
    author: "Casey Liu",
    ago: "5 days ago",
    due: "Jun 20",
    labels: ["annual review", "dissent"],
    comments: 3,
    signers: [
      { name: "Tomas Rivera", initials: "TR", role: "Parent / guardian", required: true, posture: "dissented", signedAt: "Jun 9" },
      { name: "Avery Chen", initials: "AC", role: "LEA representative", required: true, posture: "agreed", signedAt: "Jun 9" },
      { name: "Sam Ortega", initials: "SO", role: "Special education teacher", required: true, posture: "pending", signedAt: null },
    ],
    sections: [
      { label: "Present levels (PLAAFP)", cite: "§300.320(a)(1)", change: "modified", summary: "reading fluency · written expression · peer interaction" },
      { label: "Annual goals", cite: "§300.320(a)(2)", change: "modified", summary: "3 goals" },
      { label: "Services", cite: "§300.320(a)(4)", change: "modified", summary: "specialized instruction 5×/wk · speech 2×/wk" },
      { label: "Placement (LRE)", cite: "§300.320(a)(5)", change: "modified", summary: "general education, 80%+ of the day — parent requested more general-classroom time" },
    ],
    events: [
      { kind: "opened", author: "Casey Liu", ago: "5 days ago" },
      { kind: "comment", author: "Tomas Rivera", role: "Parent / guardian", ago: "4 days ago", body: "I disagree with the proposed placement — I'd asked for more time in the general classroom." },
      { kind: "signed", author: "Tomas Rivera", role: "Parent / guardian", ago: "4 days ago", posture: "dissented" },
      { kind: "comment", author: "Casey Liu", role: "Case manager", ago: "4 days ago", body: "Understood, and your dissent is recorded. The district will proceed and issue a Prior Written Notice explaining the decision. @Tomas you keep all your dispute-resolution rights." },
      { kind: "signed", author: "Avery Chen", role: "LEA representative", ago: "4 days ago", posture: "agreed" },
    ],
  },
  {
    id: "lena-k",
    number: 3,
    student: "Lena K.",
    studentInitials: "LK",
    grade: "Grade 2",
    school: "Lincoln Elementary",
    title: "FY26 annual IEP",
    state: "active",
    author: "Casey Liu",
    ago: "last week",
    due: "—",
    labels: ["annual review"],
    comments: 2,
    signers: [
      { name: "Lin Zhao", initials: "LZ", role: "Parent / guardian", required: true, posture: "agreed", signedAt: "Jun 1" },
      { name: "Avery Chen", initials: "AC", role: "LEA representative", required: true, posture: "agreed", signedAt: "Jun 2" },
      { name: "Sam Ortega", initials: "SO", role: "Special education teacher", required: true, posture: "exceptions", signedAt: "Jun 2" },
    ],
    sections: [
      { label: "Present levels (PLAAFP)", cite: "§300.320(a)(1)", change: "modified", summary: "reading fluency · written expression · peer interaction" },
      { label: "Annual goals", cite: "§300.320(a)(2)", change: "modified", summary: "3 goals" },
      { label: "Services", cite: "§300.320(a)(4)", change: "modified", summary: "specialized instruction 5×/wk · speech 2×/wk — minutes flagged for September review" },
      { label: "Placement (LRE)", cite: "§300.320(a)(5)", change: "unchanged", summary: "general education, 80%+ of the day" },
    ],
    events: [
      { kind: "opened", author: "Casey Liu", ago: "2 weeks ago" },
      { kind: "comment", author: "Sam Ortega", role: "Special education teacher", ago: "last week", body: "Signing with one exception — I'd like the speech minutes revisited at the next progress check." },
      { kind: "signed", author: "Sam Ortega", role: "Special education teacher", ago: "last week", posture: "exceptions" },
      { kind: "signed", author: "Avery Chen", role: "LEA representative", ago: "last week", posture: "agreed" },
    ],
  },
  {
    id: "noah-p",
    number: 4,
    student: "Noah P.",
    studentInitials: "NP",
    grade: "Grade 9",
    school: "Roosevelt High",
    title: "FY26 annual IEP (transition)",
    state: "awaiting",
    author: "Casey Liu",
    ago: "6 days ago",
    due: "Jun 30",
    labels: ["transition", "§300.320(b)"],
    linkedRequest: { id: 12, title: "Initial evaluation requested before transition planning" },
    comments: 1,
    signers: [
      { name: "Dana Cole", initials: "DC", role: "Parent / guardian", required: true, posture: "pending", signedAt: null },
      { name: "Avery Chen", initials: "AC", role: "LEA representative", required: true, posture: "agreed", signedAt: "Jun 7" },
      { name: "Riley Kim", initials: "RK", role: "General education teacher", required: true, posture: "pending", signedAt: null },
    ],
    sections: [
      { label: "Present levels (PLAAFP)", cite: "§300.320(a)(1)", change: "modified", summary: "reading fluency · written expression · self-advocacy" },
      { label: "Transition goals", cite: "§300.320(b)", change: "added", summary: "postsecondary education · employment · independent living" },
      { label: "Annual goals", cite: "§300.320(a)(2)", change: "modified", summary: "3 goals" },
      { label: "Services", cite: "§300.320(a)(4)", change: "modified", summary: "specialized instruction 5×/wk · transition services" },
      { label: "Placement (LRE)", cite: "§300.320(a)(5)", change: "unchanged", summary: "general education, 80%+ of the day" },
    ],
    events: [
      { kind: "opened", author: "Casey Liu", ago: "6 days ago" },
      { kind: "comment", author: "Casey Liu", role: "Case manager", ago: "6 days ago", body: "Noah is 16 — this plan adds the transition goals. @Dana the transition assessment is attached for reference." },
      { kind: "signed", author: "Avery Chen", role: "LEA representative", ago: "5 days ago", posture: "agreed" },
    ],
  },
  {
    id: "diego-s",
    number: 5,
    student: "Diego S.",
    studentInitials: "DS",
    grade: "Grade 7",
    school: "Jefferson Middle",
    title: "Draft annual IEP",
    state: "draft",
    author: "Casey Liu",
    ago: "yesterday",
    due: "Jul 3",
    labels: ["draft"],
    comments: 0,
    signers: [],
    sections: [
      { label: "Present levels (PLAAFP)", cite: "§300.320(a)(1)", change: "modified", summary: "reading fluency · written expression · peer interaction" },
      { label: "Annual goals", cite: "§300.320(a)(2)", change: "modified", summary: "3 goals" },
      { label: "Services", cite: "§300.320(a)(4)", change: "modified", summary: "still drafting the services section" },
    ],
    events: [
      { kind: "comment", author: "Casey Liu", role: "Case manager", ago: "yesterday", body: "Draft only — still working the services section. Not sent for signatures yet; the meeting is scheduled Jun 24." },
    ],
  },
];

export const FOCUS_CHANGE = CHANGES[0];

// ── statutory requests (issues that may open a change) ────────────────────────

export type RequestKind =
  | "consent"
  | "evaluation"
  | "eligibility"
  | "amendment"
  | "manifestation"
  | "meeting";

/** Stage ladders mirror the real plugins/*-common _STATES happy-paths. */
export const REQUEST_FLOW: Record<RequestKind, { cite: string; stages: string[]; tone: BadgeTone }> = {
  consent: { cite: "§300.300", stages: ["Requested", "Granted"], tone: "info" },
  evaluation: { cite: "§300.301–305", stages: ["Proposed", "Consent", "REED", "Testing", "Report", "→ Eligibility"], tone: "info" },
  eligibility: { cite: "§300.306", stages: ["Pending", "In meeting", "Eligible"], tone: "info" },
  amendment: { cite: "§300.324", stages: ["Requested", "Under review", "Applied"], tone: "warning" },
  manifestation: { cite: "§300.530(e)", stages: ["Triggered", "Scheduled", "In review", "Determined"], tone: "overdue" },
  meeting: { cite: "§300.322", stages: ["Notice sent", "Convened", "Recorded"], tone: "ok" },
};

export type IepRequest = {
  id: number;
  title: string;
  kind: RequestKind;
  student: string;
  openedBy: string;
  openedByInitials: string;
  ago: string;
  /** index into REQUEST_FLOW[kind].stages */
  stage: number;
  spawnsChange: boolean;
  note: string;
};

export const isResolved = (r: IepRequest) =>
  r.stage >= REQUEST_FLOW[r.kind].stages.length - 1;

export const REQUESTS: IepRequest[] = [
  { id: 12, title: "Initial evaluation requested before transition planning", kind: "evaluation", student: "Noah P.", openedBy: "Casey Liu", openedByInitials: "CL", ago: "Jun 5", stage: 4, spawnsChange: true, note: "REED complete; assessments in progress." },
  { id: 11, title: "Parental consent for the transition assessment", kind: "consent", student: "Noah P.", openedBy: "Casey Liu", openedByInitials: "CL", ago: "Jun 4", stage: 1, spawnsChange: false, note: "Consent form sent to Dana Cole; granted." },
  { id: 10, title: "Manifestation determination review (suspension > 10 days)", kind: "manifestation", student: "Diego S.", openedBy: "Avery Chen", openedByInitials: "AC", ago: "Jun 11", stage: 2, spawnsChange: false, note: "Two-prong MDR: conduct-vs-disability + IEP-implementation." },
  { id: 9, title: "Reevaluation: three-year window opens this fall", kind: "evaluation", student: "Mateo R.", openedBy: "Casey Liu", openedByInitials: "CL", ago: "Jun 1", stage: 2, spawnsChange: true, note: "REED review underway; parent consent requested before testing." },
  { id: 8, title: "Teacher flagged speech minutes for review at next check-in", kind: "amendment", student: "Lena K.", openedBy: "Sam Ortega", openedByInitials: "SO", ago: "Jun 2", stage: 1, spawnsChange: true, note: "Amendment to revisit speech service minutes." },
];
