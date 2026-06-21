// Record-detail sample data — the content behind the five record surfaces:
// student plan detail, family detail, the cumulative file, the files cabinet,
// and the viewer's own profile. Fictional, ethics-compliant fixtures with
// person-first language. People ids are reused from people.ts where natural
// (alex-rivera, elena-rivera, …) so the surfaces cross-link cleanly.

import { getPerson, people, type Person } from "@/lib/sample/people";

/* ───────────────────────────────────────────────────────────────────────────
   Student plan detail — sections of the plan, evaluations, services, history.
   ─────────────────────────────────────────────────────────────────────────── */

export type StatusTone = "ok" | "info" | "warning" | "overdue";

export type Goal = {
  domain: string;
  statement: string;
  // Progress toward the annual target, 0–100.
  progress: number;
  // Most recent data point, plain language.
  latest: string;
  // Small trend series for the sparkline (oldest → newest).
  trend: number[];
};

export type Accommodation = { label: string; detail: string };

export type Evaluation = {
  id: string;
  name: string;
  area: string;
  status: "Completed" | "In progress" | "Consent pending" | "Scheduled";
  tone: StatusTone;
  examiner: string;
  date: string;
  summary?: string;
};

export type ServiceLine = {
  id: string;
  service: string;
  provider: string;
  setting: string;
  // Minutes delivered this week vs. the minutes the plan calls for.
  deliveredMin: number;
  plannedMin: number;
  frequency: string;
};

export type HistoryEvent = {
  id: string;
  title: string;
  detail?: string;
  when: string;
  tone: "default" | "ok" | "info" | "warning" | "overdue";
};

export type DeadlineTone = "neutral" | "warning" | "alarm";

export type StudentRecord = {
  // The matching Person id from people.ts.
  personId: string;
  planType: string;
  planStatus: string;
  primaryNeed: string;
  // The summary paragraph at the top of the Plan tab.
  planSummary: string;
  nextDeadline: { label: string; due: string; tone: DeadlineTone };
  caseManager: string;
  servicesPerWeek: string;
  goals: Goal[];
  accommodations: Accommodation[];
  evaluations: Evaluation[];
  services: ServiceLine[];
  history: HistoryEvent[];
};

const studentRecords: Record<string, StudentRecord> = {
  "alex-rivera": {
    personId: "alex-rivera",
    planType: "Individualized plan",
    planStatus: "Active · annual review in progress",
    primaryNeed: "reading and written expression",
    planSummary:
      "Alex works in a small group three times a week and uses extended time and a quiet setting for longer tasks. The latest progress note shows steady growth in reading fluency. The team is preparing for the annual review.",
    nextDeadline: { label: "Annual review", due: "Due May 14", tone: "warning" },
    caseManager: "Aisha Roberts",
    servicesPerWeek: "180 min / week",
    goals: [
      {
        domain: "Reading fluency",
        statement:
          "By the next annual review, Alex will read grade-level passages at 95 words per minute with 95% accuracy.",
        progress: 68,
        latest: "82 words / min at last running record",
        trend: [40, 48, 55, 60, 64, 68],
      },
      {
        domain: "Written expression",
        statement:
          "Alex will write a three-paragraph response with a clear topic sentence in each, scoring 3 of 4 on the class rubric.",
        progress: 52,
        latest: "Scored 2 of 4 on the May writing sample",
        trend: [25, 30, 38, 44, 48, 52],
      },
      {
        domain: "Self-advocacy",
        statement:
          "Alex will request a break or accommodation independently in 4 of 5 observed opportunities.",
        progress: 80,
        latest: "Requested extended time without a prompt twice this week",
        trend: [50, 58, 64, 70, 76, 80],
      },
    ],
    accommodations: [
      { label: "Extended time", detail: "1.5× on tests and longer written tasks" },
      { label: "Small-group setting", detail: "For assessments and sustained reading" },
      { label: "Frequent breaks", detail: "Movement break every 20 minutes" },
      { label: "Text-to-speech", detail: "Available for grade-level reading passages" },
    ],
    evaluations: [
      {
        id: "ev-psych",
        name: "Psychoeducational evaluation",
        area: "Cognitive · achievement",
        status: "Completed",
        tone: "ok",
        examiner: "Dr. Priya Chen",
        date: "Apr 6, 2025",
        summary:
          "Average cognitive ability with a relative weakness in processing speed; achievement below grade level in reading fluency.",
      },
      {
        id: "ev-reading",
        name: "Reading inventory",
        area: "Achievement · reading",
        status: "Completed",
        tone: "ok",
        examiner: "Sarah Choi",
        date: "May 19, 2025",
        summary: "Two reading levels above the fall benchmark; fluency still the priority area.",
      },
      {
        id: "ev-speech",
        name: "Speech-language screening",
        area: "Communication",
        status: "In progress",
        tone: "info",
        examiner: "Rosa Delgado",
        date: "Started May 20, 2025",
      },
    ],
    services: [
      {
        id: "svc-reading",
        service: "Specialized reading instruction",
        provider: "Marcus Jensen",
        setting: "Resource room",
        deliveredMin: 90,
        plannedMin: 120,
        frequency: "3× / week · 40 min",
      },
      {
        id: "svc-speech",
        service: "Speech-language consult",
        provider: "Rosa Delgado",
        setting: "General education",
        deliveredMin: 30,
        plannedMin: 30,
        frequency: "1× / week · 30 min",
      },
      {
        id: "svc-counsel",
        service: "Counseling check-in",
        provider: "School counselor",
        setting: "Counselor office",
        deliveredMin: 30,
        plannedMin: 30,
        frequency: "1× / week · 30 min",
      },
    ],
    history: [
      {
        id: "h1",
        title: "Reading inventory recorded",
        detail: "Sarah Choi added the May running record — two levels above benchmark.",
        when: "May 19",
        tone: "ok",
      },
      {
        id: "h2",
        title: "Meeting notice sent to family",
        detail: "Annual review notice delivered to Elena Rivera; interpreter requested.",
        when: "May 12",
        tone: "info",
      },
      {
        id: "h3",
        title: "Goal progress updated",
        detail: "Reading fluency goal moved from 60% to 68%.",
        when: "May 8",
        tone: "default",
      },
      {
        id: "h4",
        title: "Re-evaluation consent on file",
        detail: "Elena Rivera signed the re-evaluation consent.",
        when: "May 2",
        tone: "ok",
      },
      {
        id: "h5",
        title: "Plan drafted",
        detail: "Aisha Roberts drafted the annual-review plan for team review.",
        when: "Apr 28",
        tone: "info",
      },
    ],
  },
  "noah-carter": {
    personId: "noah-carter",
    planType: "Evaluation pipeline",
    planStatus: "Evaluation · eligibility review scheduled",
    primaryNeed: "written output",
    planSummary:
      "Noah is in the evaluation pipeline. Strong verbal reasoning with emerging written-output supports under consideration. The eligibility review is scheduled and the evaluation summary is ready for the team.",
    nextDeadline: { label: "Eligibility review", due: "Due May 26", tone: "alarm" },
    caseManager: "Aisha Roberts",
    servicesPerWeek: "Not yet determined",
    goals: [],
    accommodations: [
      { label: "Scribe (trial)", detail: "Being trialed for longer writing tasks" },
      { label: "Extended time", detail: "Under consideration pending eligibility" },
    ],
    evaluations: [
      {
        id: "ev-noah",
        name: "Psychoeducational evaluation",
        area: "Cognitive · achievement",
        status: "Completed",
        tone: "ok",
        examiner: "Dr. Priya Chen",
        date: "May 25, 2025",
        summary: "Summary ready for the eligibility team; written output the area of concern.",
      },
      {
        id: "ev-noah-ot",
        name: "Occupational therapy screening",
        area: "Fine motor · writing",
        status: "Scheduled",
        tone: "warning",
        examiner: "District OT team",
        date: "May 30, 2025",
      },
    ],
    services: [],
    history: [
      {
        id: "nh1",
        title: "Evaluation summary ready",
        detail: "Dr. Priya Chen marked the psychoeducational summary ready for review.",
        when: "May 25",
        tone: "ok",
      },
      {
        id: "nh2",
        title: "Eligibility review scheduled",
        detail: "Review set for May 26 with the full team.",
        when: "May 20",
        tone: "info",
      },
    ],
  },
};

export function getStudentRecord(id: string | undefined): StudentRecord {
  if (id && studentRecords[id]) return studentRecords[id];
  return studentRecords["alex-rivera"];
}

export const studentTabs = ["Plan", "Evaluations", "Services", "History"] as const;
export type StudentTab = (typeof studentTabs)[number];

/* ───────────────────────────────────────────────────────────────────────────
   Family detail — contacts, consents, linked students, message log.
   ─────────────────────────────────────────────────────────────────────────── */

export type ConsentStatus = "signed" | "pending" | "expired";

export type FamilyContact = {
  // Reuse a Person id where the contact is in the directory.
  personId?: string;
  name: string;
  initials: string;
  relationship: string;
  preferredContact: "Email" | "Phone" | "Text";
  language: string;
  email?: string;
  phone?: string;
  note?: string;
};

export type Consent = {
  id: string;
  label: string;
  status: ConsentStatus;
  detail: string;
  date: string;
};

export type LinkedStudent = {
  personId: string;
  name: string;
  relationship: string;
  context: string;
};

export type FamilyMessage = HistoryEvent;

export type FamilyRecord = {
  id: string;
  displayName: string;
  // Primary contact's Person id, for the header avatar.
  primaryPersonId: string;
  summary: string;
  contacts: FamilyContact[];
  consents: Consent[];
  linkedStudents: LinkedStudent[];
  messages: FamilyMessage[];
};

const familyRecords: Record<string, FamilyRecord> = {
  "elena-rivera": {
    id: "elena-rivera",
    displayName: "Rivera family",
    primaryPersonId: "elena-rivera",
    summary:
      "Alex's family. Elena is the primary contact and prefers email; Marco is the co-guardian and available for calls. A Spanish-language interpreter is requested for all meetings.",
    contacts: [
      {
        personId: "elena-rivera",
        name: "Elena Rivera",
        initials: "ER",
        relationship: "Parent · primary contact",
        preferredContact: "Email",
        language: "Spanish (interpreter requested)",
        email: "elena.rivera@gmail.com",
        phone: "(206) 555-0142",
        note: "Available for calls after 4 pm.",
      },
      {
        name: "Marco Rivera",
        initials: "MR",
        relationship: "Co-guardian",
        preferredContact: "Phone",
        language: "Spanish · English",
        phone: "(206) 555-0188",
        note: "Can call in to meetings when work allows.",
      },
    ],
    consents: [
      {
        id: "c-reeval",
        label: "Re-evaluation consent",
        status: "signed",
        detail: "Signed by Elena Rivera; covers the current evaluation cycle.",
        date: "May 2, 2025",
      },
      {
        id: "c-records",
        label: "Records release",
        status: "signed",
        detail: "Permission to share records with the outside reading clinic.",
        date: "Mar 14, 2025",
      },
      {
        id: "c-services",
        label: "Service plan consent",
        status: "pending",
        detail: "Awaiting signature after the annual review meeting.",
        date: "Requested May 12, 2025",
      },
    ],
    linkedStudents: [
      {
        personId: "alex-rivera",
        name: "Alex Rivera",
        relationship: "Child",
        context: "Grade 4 · Lincoln Elementary · active plan",
      },
    ],
    messages: [
      {
        id: "m1",
        title: "Elena Rivera replied about scheduling",
        detail: "“Either the 12th or the 14th works for us; Marco can call in.”",
        when: "8:42 am",
        tone: "info",
      },
      {
        id: "m2",
        title: "Annual review notice delivered",
        detail: "Notice sent with the interpreter request noted.",
        when: "May 12",
        tone: "ok",
      },
      {
        id: "m3",
        title: "Elena Rivera asked to add the speech therapist",
        detail: "“Could we include the speech therapist this time?”",
        when: "May 9",
        tone: "default",
      },
      {
        id: "m4",
        title: "Re-evaluation consent received",
        detail: "Signed consent uploaded to the family record.",
        when: "May 2",
        tone: "ok",
      },
    ],
  },
};

export function getFamilyRecord(id: string | undefined): FamilyRecord {
  if (id && familyRecords[id]) return familyRecords[id];
  return familyRecords["elena-rivera"];
}

/* ───────────────────────────────────────────────────────────────────────────
   Cumulative file — the student's complete history as dated documents,
   grouped by category. The forensic-replay surface.
   ─────────────────────────────────────────────────────────────────────────── */

export type FileCategoryKey =
  | "all"
  | "plans"
  | "evaluations"
  | "notices"
  | "signatures"
  | "meetings";

export type CumulativeDoc = {
  id: string;
  category: Exclude<FileCategoryKey, "all">;
  label: string;
  title: string;
  detail?: string;
  by: string;
  date: string;
  // ISO year for grouping.
  year: number;
  signed?: boolean;
  documentLabel?: string;
};

export const cumulativeDocs: CumulativeDoc[] = [
  {
    id: "cf1",
    category: "evaluations",
    label: "Evaluation",
    title: "Reading inventory recorded",
    detail: "Two reading levels above the fall benchmark; fluency the priority area.",
    by: "Sarah Choi",
    date: "May 19, 2025",
    year: 2025,
    documentLabel: "reading-inventory-may.pdf",
  },
  {
    id: "cf2",
    category: "notices",
    label: "Notice sent",
    title: "Annual review notice delivered to family",
    detail: "Notice delivered to Elena Rivera with the interpreter request noted.",
    by: "Aisha Roberts",
    date: "May 12, 2025",
    year: 2025,
    documentLabel: "annual-review-notice.pdf",
  },
  {
    id: "cf3",
    category: "signatures",
    label: "Consent signed",
    title: "Re-evaluation consent signed",
    detail: "Elena Rivera signed the re-evaluation consent.",
    by: "Elena Rivera",
    date: "May 2, 2025",
    year: 2025,
    signed: true,
    documentLabel: "consent-reeval-alex.pdf",
  },
  {
    id: "cf4",
    category: "plans",
    label: "Plan drafted",
    title: "Annual-review plan drafted",
    detail: "Draft prepared for team review ahead of the May meeting.",
    by: "Aisha Roberts",
    date: "Apr 28, 2025",
    year: 2025,
    documentLabel: "alex-plan-draft-2025.pdf",
  },
  {
    id: "cf5",
    category: "evaluations",
    label: "Eval report",
    title: "Psychoeducational evaluation completed",
    detail: "Average cognitive ability with a relative weakness in processing speed.",
    by: "Dr. Priya Chen",
    date: "Apr 6, 2025",
    year: 2025,
    documentLabel: "psych-eval-2025.pdf",
  },
  {
    id: "cf6",
    category: "meetings",
    label: "Meeting",
    title: "Eligibility meeting held",
    detail: "Team confirmed continued eligibility and set the reading goals.",
    by: "Full team",
    date: "Apr 6, 2025",
    year: 2025,
  },
  {
    id: "cf7",
    category: "plans",
    label: "Plan signed",
    title: "Prior-year plan signed",
    detail: "Annual plan signed by the family and the team.",
    by: "Elena Rivera",
    date: "May 14, 2024",
    year: 2024,
    signed: true,
    documentLabel: "alex-plan-2024.pdf",
  },
  {
    id: "cf8",
    category: "meetings",
    label: "Meeting",
    title: "Annual review meeting held",
    detail: "Reviewed progress and renewed services for the year.",
    by: "Full team",
    date: "May 14, 2024",
    year: 2024,
  },
  {
    id: "cf9",
    category: "notices",
    label: "Notice sent",
    title: "Prior-year meeting notice sent",
    by: "Prior case manager",
    date: "May 1, 2024",
    year: 2024,
    documentLabel: "notice-2024.pdf",
  },
];

export const fileCategories: { key: FileCategoryKey; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "plans", label: "Plans" },
  { key: "evaluations", label: "Evaluations" },
  { key: "notices", label: "Notices" },
  { key: "signatures", label: "Signatures" },
  { key: "meetings", label: "Meetings" },
];

export function countCategory(key: FileCategoryKey): number {
  if (key === "all") return cumulativeDocs.length;
  return cumulativeDocs.filter((d) => d.category === key).length;
}

export function docsForCategory(key: FileCategoryKey): CumulativeDoc[] {
  const list = key === "all" ? cumulativeDocs : cumulativeDocs.filter((d) => d.category === key);
  return [...list].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function docsByYear(docs: CumulativeDoc[]): { year: number; docs: CumulativeDoc[] }[] {
  const map = new Map<number, CumulativeDoc[]>();
  for (const d of docs) {
    if (!map.has(d.year)) map.set(d.year, []);
    map.get(d.year)!.push(d);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, docs: list }));
}

/* ───────────────────────────────────────────────────────────────────────────
   Files cabinet — folders organized by where documents live in the work,
   plus a flat file list for the active folder.
   ─────────────────────────────────────────────────────────────────────────── */

export type FileKind = "folder" | "pdf" | "doc" | "sheet" | "audio" | "image";

export type CabinetFolder = {
  id: string;
  name: string;
  count: number;
  modified: string;
};

export type CabinetFile = {
  id: string;
  name: string;
  kind: Exclude<FileKind, "folder">;
  tags: string[];
  modified: string;
  modifiedBy: string;
  size: string;
};

export const cabinetFolders: CabinetFolder[] = [
  { id: "f-students", name: "Students", count: 24, modified: "Today" },
  { id: "f-evals", name: "Evaluations", count: 11, modified: "Yesterday" },
  { id: "f-meetings", name: "Meetings", count: 8, modified: "May 19" },
  { id: "f-compliance", name: "Compliance", count: 6, modified: "May 14" },
  { id: "f-templates", name: "Templates", count: 9, modified: "May 2" },
];

export const cabinetFiles: CabinetFile[] = [
  {
    id: "file-1",
    name: "alex-iep-2025.pdf",
    kind: "pdf",
    tags: ["Plan", "Alex Rivera"],
    modified: "Mar 3",
    modifiedBy: "Aisha Roberts",
    size: "1.2 MB",
  },
  {
    id: "file-2",
    name: "reading-inventory-may.pdf",
    kind: "pdf",
    tags: ["Assessment", "Alex Rivera"],
    modified: "May 19",
    modifiedBy: "Sarah Choi",
    size: "640 KB",
  },
  {
    id: "file-3",
    name: "service-minutes-q2.xlsx",
    kind: "sheet",
    tags: ["Service log"],
    modified: "May 26",
    modifiedBy: "Rosa Delgado",
    size: "88 KB",
  },
  {
    id: "file-4",
    name: "annual-review-notes.docx",
    kind: "doc",
    tags: ["Meeting", "Draft"],
    modified: "May 12",
    modifiedBy: "Aisha Roberts",
    size: "42 KB",
  },
  {
    id: "file-5",
    name: "meeting-recording-may.m4a",
    kind: "audio",
    tags: ["Meeting", "Consent on file"],
    modified: "May 14",
    modifiedBy: "Aisha Roberts",
    size: "18.4 MB",
  },
  {
    id: "file-6",
    name: "classroom-work-sample.png",
    kind: "image",
    tags: ["Work sample", "Alex Rivera"],
    modified: "May 7",
    modifiedBy: "Sarah Choi",
    size: "2.1 MB",
  },
];

/* ───────────────────────────────────────────────────────────────────────────
   Profile — the viewer (a case manager), their recent activity, preferences.
   ─────────────────────────────────────────────────────────────────────────── */

export type Preference = {
  label: string;
  value: string;
  description: string;
};

export type ProfileRecord = {
  name: string;
  initials: string;
  role: string;
  school: string;
  email: string;
  activity: HistoryEvent[];
  stats: { label: string; value: string; unit?: string }[];
  preferences: Preference[];
};

export const profile: ProfileRecord = {
  name: "Aisha Roberts",
  initials: "AR",
  role: "Case manager",
  school: "Lincoln Elementary",
  email: "aisha.roberts@district.k12",
  stats: [
    { label: "Active caseload", value: "18", unit: "students" },
    { label: "Reviews this month", value: "4" },
    { label: "Consents pending", value: "2" },
  ],
  activity: [
    {
      id: "p1",
      title: "You recorded a reading inventory",
      detail: "Added the May running record to Alex Rivera's plan.",
      when: "Today",
      tone: "ok",
    },
    {
      id: "p2",
      title: "You sent a meeting notice",
      detail: "Annual review notice delivered to the Rivera family.",
      when: "May 12",
      tone: "info",
    },
    {
      id: "p3",
      title: "You drafted a plan",
      detail: "Prepared the annual-review plan for team review.",
      when: "Apr 28",
      tone: "default",
    },
    {
      id: "p4",
      title: "You logged a consent",
      detail: "Filed the signed re-evaluation consent from Elena Rivera.",
      when: "May 2",
      tone: "ok",
    },
    {
      id: "p5",
      title: "You scheduled a team prep",
      detail: "Set the prep session for the week of the annual review.",
      when: "Apr 25",
      tone: "default",
    },
  ],
  preferences: [
    {
      label: "Weekly digest",
      value: "On · Friday morning",
      description: "A summary of the week's caseload, deadlines, and pending consents.",
    },
    {
      label: "Language",
      value: "English (US)",
      description: "Interface language; family-facing copy follows each family's preference.",
    },
    {
      label: "Time format",
      value: "12-hour",
      description: "How times are shown across the calendar and message log.",
    },
    {
      label: "New-message sound",
      value: "Off",
      description: "Plays a soft chime when a thread you follow updates.",
    },
  ],
};

// Re-export a couple of people helpers so the surfaces can resolve linked
// records without importing two modules.
export { getPerson, people };
export type { Person };
