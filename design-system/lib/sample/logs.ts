// Logging sample data — the two fast-entry surfaces. Service delivery is the
// workhorse the monitoring "service minutes" vital reads from; behavior A-B-C is
// the workhorse the behavior column reads from. Each row is the kind a teacher
// actually writes; observable, person-first language is canonical.

// ── Service delivery ───────────────────────────────────────────────────────

export type ServiceSetting =
  | "Resource room"
  | "General ed"
  | "Speech room"
  | "Counseling office";

export type ServiceStatus = "planned" | "logged" | "make-up" | "missed";

export type ServiceSession = {
  id: string;
  studentShortName: string;
  service: string; // "Resource room · reading block"
  setting: ServiceSetting;
  startsAt: string; // ISO datetime
  minutesPlanned: number;
  minutesDelivered?: number; // undefined until logged
  status: ServiceStatus;
  notes?: string;
};

const today = "2026-05-14";
const yesterday = "2026-05-13";

export const todayLabel = "Thursday, May 14";
export const weekLabel = "May 12 – May 16";

export const serviceSessions: ServiceSession[] = [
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
    setting: "Speech room",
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
  {
    id: "s-6",
    studentShortName: "Alex R.",
    service: "Resource room · reading",
    setting: "Resource room",
    startsAt: `${yesterday}T09:00:00`,
    minutesPlanned: 60,
    minutesDelivered: 28,
    status: "missed",
    notes: "Cut short by a fire drill. Make-up scheduled Friday.",
  },
];

// The next planned session — the quick-entry panel pre-fills from this.
export const nextPlanned = serviceSessions.find((s) => s.status === "planned");

export const serviceSummary = {
  weekPlanned: 1230,
  weekDelivered: 1146,
  weekOwed: 84,
  studentsServedToday: 5,
  caseloadSize: 7,
};

// Plan-adherence checks — frequency / duration / location, the three things a
// service line commits to. `met` drives the tone; `value` is the plain readout.
export type AdherenceCheck = {
  label: "Frequency" | "Duration" | "Location";
  value: string;
  met: boolean;
};

export const adherenceChecks: AdherenceCheck[] = [
  { label: "Frequency", value: "5/wk planned · 4 logged", met: false },
  { label: "Duration", value: "30 min planned · 28 min average", met: true },
  { label: "Location", value: "Reading lab · 1 session in general ed", met: false },
];

// Weekly grid — student × weekday. A cell is delivered minutes (number), a
// missed session ("missed"), a scheduled make-up ("make-up"), or nothing (null).
export type ServiceCell = number | "missed" | "make-up" | null;

export type ServiceWeekRow = {
  studentShortName: string;
  service: string; // the line this row services
  cells: Record<"Mon" | "Tue" | "Wed" | "Thu" | "Fri", ServiceCell>;
};

export const serviceWeekDays = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;

export const serviceWeek: ServiceWeekRow[] = [
  {
    studentShortName: "Alex R.",
    service: "Reading",
    cells: { Mon: 60, Tue: 28, Wed: 60, Thu: 60, Fri: "make-up" },
  },
  {
    studentShortName: "Maria S.",
    service: "Speech",
    cells: { Mon: 30, Tue: 30, Wed: null, Thu: 30, Fri: null },
  },
  {
    studentShortName: "Inés D.",
    service: "Math",
    cells: { Mon: 45, Tue: 45, Wed: 45, Thu: null, Fri: 45 },
  },
  {
    studentShortName: "Jordan P.",
    service: "Co-teach",
    cells: { Mon: 30, Tue: 30, Wed: 30, Thu: "missed", Fri: 30 },
  },
  {
    studentShortName: "Noah C.",
    service: "Structured",
    cells: { Mon: 90, Tue: 60, Wed: 90, Thu: null, Fri: 90 },
  },
];

// ── Behavior A-B-C ───────────────────────────────────────────────────────────

export type BehaviorIntensity = 1 | 2 | 3 | 4 | 5;

export type BehaviorIncident = {
  id: string;
  studentShortName: string;
  at: string; // ISO datetime
  setting: string; // "General ed · math, period 3"
  antecedent: string; // A — what was happening before
  behavior: string; // B — observable
  consequence: string; // C — what happened next
  durationMinutes: number;
  intensity: BehaviorIntensity;
  observer: string;
  tags: string[];
};

export const behaviorIncidents: BehaviorIncident[] = [
  {
    id: "b-1",
    studentShortName: "Jordan P.",
    at: "2026-05-13T10:14:00",
    setting: "General ed · math, period 3",
    antecedent: "Asked to start independent multi-step word problems.",
    behavior: "Refused verbally; put head down; pushed the paper away.",
    consequence:
      "Teacher offered a 2-minute break and partner work; Jordan returned to task within four minutes.",
    durationMinutes: 4,
    intensity: 2,
    observer: "M. Marsh",
    tags: ["verbal-refusal", "task-avoidance"],
  },
  {
    id: "b-2",
    studentShortName: "Jordan P.",
    at: "2026-05-12T13:42:00",
    setting: "Lunchroom transition",
    antecedent: "Unstructured line-up during the transition to lunch.",
    behavior: "Left the assigned spot and moved toward the outdoor door (about ten feet).",
    consequence:
      "Lead teacher redirected verbally; Jordan returned within thirty seconds. No physical prompt needed.",
    durationMinutes: 1,
    intensity: 3,
    observer: "A. Rivera",
    tags: ["elopement", "transition"],
  },
  {
    id: "b-3",
    studentShortName: "Noah C.",
    at: "2026-05-13T11:08:00",
    setting: "Self-contained · reading time",
    antecedent: "A visual-schedule change — an extra activity added mid-block.",
    behavior: "Vocalized loudly; covered ears; rocked in the chair.",
    consequence:
      "Para offered a weighted lap-pad and the dim-light corner; Noah used the corner for six minutes and rejoined.",
    durationMinutes: 8,
    intensity: 2,
    observer: "Para · K. Doyle",
    tags: ["sensory", "schedule-change"],
  },
];

export const behaviorSummary = {
  todayCount: 1,
  weekCount: 4,
  studentsAffected: 2,
  assessmentInProgress: "Jordan P.",
};

export const behaviorTagPalette = [
  "verbal-refusal",
  "task-avoidance",
  "elopement",
  "transition",
  "sensory",
  "schedule-change",
  "peer-conflict",
  "off-task",
];

// The two purposes the same A-B-C shape can feed.
export const behaviorPurposes = [
  {
    value: "data-collection",
    label: "Data collection",
    routesTo: "active plan",
    hint: "Informs the behavior plan already in place.",
  },
  {
    value: "incident-log",
    label: "Incident log",
    routesTo: "discipline review",
    hint: "Feeds campus tracking and discipline review.",
  },
] as const;

export const intensityScale: { value: BehaviorIntensity; word: string }[] = [
  { value: 1, word: "minor" },
  { value: 2, word: "mild" },
  { value: 3, word: "moderate" },
  { value: 4, word: "significant" },
  { value: 5, word: "safety response" },
];
