// Back-of-house sample data — the workhorse data the rest of the
// catalog summarises. Three sources: cumulative file events, service-
// delivery sessions, and behavior incidents (A-B-C). Each entry is the
// kind of row a teacher actually writes; the monitoring vitals, the
// composer evidence, and the family progress notes all read from data
// like this upstream.

export type FileEventKind =
  | "plan-signed"
  | "plan-drafted"
  | "eval-completed"
  | "eval-consent"
  | "reeval-due"
  | "notice-sent"
  | "consent-signed"
  | "meeting-held"
  | "amendment"
  | "transfer"
  | "service-change"
  | "evaluation-report";

export type FileEvent = {
  id: string;
  at: string; // ISO date
  kind: FileEventKind;
  title: string;
  by: string; // staff initials or "Family"
  detail?: string;
  documentLabel?: string; // "PDF · 14 pages"
  signed?: boolean;
};

export const cumulativeFile: FileEvent[] = [
  {
    id: "ev-1",
    at: "2026-05-13",
    kind: "amendment",
    title: "Service amendment — adjusted resource-room minutes",
    by: "AR",
    detail: "240 min/wk after the snow-day make-up cycle.",
  },
  {
    id: "ev-2",
    at: "2026-05-09",
    kind: "meeting-held",
    title: "Trimester data day",
    by: "AR · MM · LT",
    detail: "Reviewed reading + behavior trends. Aim line raised to 70 WCPM.",
  },
  {
    id: "ev-3",
    at: "2026-04-22",
    kind: "notice-sent",
    title: "Prior written notice — plan amendment",
    by: "AR",
    documentLabel: "PDF · 3 pages",
  },
  {
    id: "ev-4",
    at: "2026-03-04",
    kind: "consent-signed",
    title: "Consent to use Medicaid funding for service hours",
    by: "Family",
    signed: true,
  },
  {
    id: "ev-5",
    at: "2025-12-08",
    kind: "evaluation-report",
    title: "Reading specialist progress evaluation",
    by: "MM",
    documentLabel: "PDF · 7 pages",
  },
  {
    id: "ev-6",
    at: "2025-09-04",
    kind: "plan-signed",
    title: "Annual IEP — signed by all parties",
    by: "AR · Family · MM · LT",
    detail: "Effective Sep 4, 2025 through Jun 12, 2026.",
    documentLabel: "PDF · 22 pages",
    signed: true,
  },
  {
    id: "ev-7",
    at: "2025-08-19",
    kind: "plan-drafted",
    title: "Annual IEP draft sent to family",
    by: "AR",
    documentLabel: "PDF · 22 pages",
  },
  {
    id: "ev-8",
    at: "2025-06-12",
    kind: "meeting-held",
    title: "Annual review meeting (last year's)",
    by: "Team",
    detail: "Family attended in person. No translation needed.",
  },
  {
    id: "ev-9",
    at: "2025-05-20",
    kind: "eval-completed",
    title: "Re-evaluation complete — eligibility continues",
    by: "DP",
    documentLabel: "PDF · 18 pages",
  },
  {
    id: "ev-10",
    at: "2025-03-05",
    kind: "eval-consent",
    title: "Consent to re-evaluate",
    by: "Family",
    signed: true,
  },
  {
    id: "ev-11",
    at: "2024-08-21",
    kind: "plan-signed",
    title: "Initial IEP — signed",
    by: "Team · Family",
    documentLabel: "PDF · 20 pages",
    signed: true,
  },
  {
    id: "ev-12",
    at: "2024-06-19",
    kind: "eval-completed",
    title: "Initial evaluation — eligibility established",
    by: "DP",
    documentLabel: "PDF · 24 pages",
  },
  {
    id: "ev-13",
    at: "2024-04-30",
    kind: "eval-consent",
    title: "Consent to evaluate (initial)",
    by: "Family",
    signed: true,
  },
];

export type ServiceSession = {
  id: string;
  studentShortName: string;
  service: string; // "Resource room · reading"
  setting: "Resource room" | "General ed" | "SLP office" | "Counseling office";
  startsAt: string; // ISO datetime
  minutesPlanned: number;
  minutesDelivered?: number; // undefined = not yet logged
  status: "planned" | "logged" | "make-up" | "missed";
  notes?: string;
};

const today = "2026-05-14";
const yesterday = "2026-05-13";

export const serviceSessions: ServiceSession[] = [
  // Today
  {
    id: "s-1",
    studentShortName: "Alex R.",
    service: "Resource room · reading block",
    setting: "Resource room",
    startsAt: `${today}T09:00:00`,
    minutesPlanned: 60,
    minutesDelivered: 60,
    status: "logged",
    notes: "On-track passage; self-corrected twice.",
  },
  {
    id: "s-2",
    studentShortName: "Maria S.",
    service: "Speech-language consult",
    setting: "SLP office",
    startsAt: `${today}T10:15:00`,
    minutesPlanned: 30,
    minutesDelivered: 30,
    status: "logged",
  },
  {
    id: "s-3",
    studentShortName: "Inés D.",
    service: "Resource room · math",
    setting: "Resource room",
    startsAt: `${today}T11:00:00`,
    minutesPlanned: 45,
    status: "planned",
  },
  {
    id: "s-4",
    studentShortName: "Jordan P.",
    service: "Co-teach · reading",
    setting: "General ed",
    startsAt: `${today}T13:30:00`,
    minutesPlanned: 30,
    status: "planned",
  },
  {
    id: "s-5",
    studentShortName: "Noah C.",
    service: "Self-contained · structured time",
    setting: "Resource room",
    startsAt: `${today}T14:15:00`,
    minutesPlanned: 60,
    status: "planned",
  },
  // Yesterday — most logged, one missed
  {
    id: "s-6",
    studentShortName: "Alex R.",
    service: "Resource room · reading",
    setting: "Resource room",
    startsAt: `${yesterday}T09:00:00`,
    minutesPlanned: 60,
    minutesDelivered: 28,
    status: "missed",
    notes: "Cut short — fire drill. Make-up scheduled Friday.",
  },
  {
    id: "s-7",
    studentShortName: "Inés D.",
    service: "Resource room · math",
    setting: "Resource room",
    startsAt: `${yesterday}T11:00:00`,
    minutesPlanned: 45,
    minutesDelivered: 45,
    status: "logged",
  },
  {
    id: "s-8",
    studentShortName: "Alex R.",
    service: "Make-up · reading",
    setting: "Resource room",
    startsAt: `2026-05-16T13:00:00`,
    minutesPlanned: 32,
    status: "make-up",
    notes: "Make-up for Tuesday's snow-day short period.",
  },
];

export const serviceSummary = {
  weekPlanned: 1230,
  weekDelivered: 1146,
  weekOwed: 84,
  studentsServedToday: 5,
};

// Behavior A-B-C log
export type BehaviorIncident = {
  id: string;
  studentShortName: string;
  at: string; // ISO datetime
  setting: string; // "Reading group · period 2"
  antecedent: string;
  behavior: string; // observable
  consequence: string; // what happened after
  durationMinutes: number;
  intensity: 1 | 2 | 3 | 4 | 5;
  observer: string; // initials
  tags: string[]; // "verbal-refusal", "task-avoidance" etc.
};

export const behaviorIncidents: BehaviorIncident[] = [
  {
    id: "b-1",
    studentShortName: "Jordan P.",
    at: "2026-05-13T10:14:00",
    setting: "General ed · math period 3",
    antecedent: "Asked to start independent multi-step word problems",
    behavior: "Refused verbally; put head down; pushed paper away",
    consequence:
      "MM gave a 2-min break + offered partner work; Jordan returned to task with peer.",
    durationMinutes: 4,
    intensity: 2,
    observer: "MM",
    tags: ["verbal-refusal", "task-avoidance"],
  },
  {
    id: "b-2",
    studentShortName: "Jordan P.",
    at: "2026-05-12T13:42:00",
    setting: "Lunchroom transition",
    antecedent: "Unstructured line-up during transition",
    behavior: "Left assigned spot; ran toward outdoor door (~10 feet)",
    consequence:
      "Lead teacher redirected verbally; Jordan returned within 30 seconds. No physical prompt needed.",
    durationMinutes: 1,
    intensity: 3,
    observer: "AR",
    tags: ["elopement", "transition"],
  },
  {
    id: "b-3",
    studentShortName: "Noah C.",
    at: "2026-05-13T11:08:00",
    setting: "Self-contained reading time",
    antecedent: "Visual schedule change (extra activity added mid-block)",
    behavior: "Vocalised loudly; covered ears; rocked in chair",
    consequence:
      "Para offered weighted lap-pad + dim-light corner; Noah used corner for 6 minutes and rejoined.",
    durationMinutes: 8,
    intensity: 2,
    observer: "Para · K.D.",
    tags: ["sensory", "schedule-change"],
  },
];

export const behaviorSummary = {
  todayCount: 1,
  weekCount: 4,
  studentsAffected: 2,
  fbaInProgress: 1,
};

export const behaviorTagPalette = [
  "verbal-refusal",
  "task-avoidance",
  "elopement",
  "transition",
  "sensory",
  "schedule-change",
  "aggression",
  "self-injury",
  "peer-conflict",
  "off-task",
];
