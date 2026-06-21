// Admin sample data — district-altitude. Buildings × obligations for
// the compliance heatmap; case managers × students × minute-load for
// the caseload balancer; open due-process items for the tracker.
//
// Compliance percentages are illustrative. Obligation names come from
// real special-ed regulatory cycles (annual reviews, REED/re-evals,
// progress reports, evaluation timelines, parent notice, FERPA logs,
// service-minute fidelity, transition planning).

export type ObligationKey =
  | "annual-reviews"
  | "reevals"
  | "progress-reports"
  | "eval-timelines"
  | "parent-notice"
  | "ferpa-disclosure"
  | "service-fidelity"
  | "transition-plans";

export type Obligation = {
  key: ObligationKey;
  label: string;
  shortLabel: string;
  citation: { title: string };
};

export const obligations: Obligation[] = [
  {
    key: "annual-reviews",
    label: "Annual plan reviews on time",
    shortLabel: "Annual",
    citation: { title: "34 CFR § 300.324(b)(1)" },
  },
  {
    key: "reevals",
    label: "Re-evaluations every three years",
    shortLabel: "Re-eval",
    citation: { title: "34 CFR § 300.303(b)(2)" },
  },
  {
    key: "progress-reports",
    label: "Quarterly progress reports sent",
    shortLabel: "Progress",
    citation: { title: "34 CFR § 300.320(a)(3)" },
  },
  {
    key: "eval-timelines",
    label: "Initial evaluations within 60 days",
    shortLabel: "Eval 60d",
    citation: { title: "34 CFR § 300.301(c)" },
  },
  {
    key: "parent-notice",
    label: "Prior written notice provided",
    shortLabel: "Notice",
    citation: { title: "34 CFR § 300.503" },
  },
  {
    key: "ferpa-disclosure",
    label: "FERPA disclosure log maintained",
    shortLabel: "FERPA log",
    citation: { title: "34 CFR § 99.32" },
  },
  {
    key: "service-fidelity",
    label: "Service minutes delivered as planned",
    shortLabel: "Svc fidelity",
    citation: { title: "34 CFR § 300.323" },
  },
  {
    key: "transition-plans",
    label: "Transition plans by age 16",
    shortLabel: "Transition",
    citation: { title: "34 CFR § 300.320(b)" },
  },
];

export type Building = {
  id: string;
  name: string;
  level: "Elementary" | "Middle" | "High" | "K-8" | "Pre-K";
  activeCases: number;
  scores: Record<ObligationKey, number>; // 0-100
};

export const buildings: Building[] = [
  {
    id: "lincoln",
    name: "Lincoln Elementary",
    level: "Elementary",
    activeCases: 17,
    scores: {
      "annual-reviews": 98,
      reevals: 94,
      "progress-reports": 100,
      "eval-timelines": 92,
      "parent-notice": 96,
      "ferpa-disclosure": 100,
      "service-fidelity": 89,
      "transition-plans": 100,
    },
  },
  {
    id: "madison",
    name: "Madison Middle",
    level: "Middle",
    activeCases: 42,
    scores: {
      "annual-reviews": 88,
      reevals: 76,
      "progress-reports": 92,
      "eval-timelines": 84,
      "parent-notice": 91,
      "ferpa-disclosure": 98,
      "service-fidelity": 78,
      "transition-plans": 95,
    },
  },
  {
    id: "jefferson",
    name: "Jefferson High",
    level: "High",
    activeCases: 71,
    scores: {
      "annual-reviews": 81,
      reevals: 68,
      "progress-reports": 88,
      "eval-timelines": 72,
      "parent-notice": 89,
      "ferpa-disclosure": 96,
      "service-fidelity": 72,
      "transition-plans": 78,
    },
  },
  {
    id: "washington",
    name: "Washington Elementary",
    level: "Elementary",
    activeCases: 23,
    scores: {
      "annual-reviews": 100,
      reevals: 91,
      "progress-reports": 98,
      "eval-timelines": 89,
      "parent-notice": 100,
      "ferpa-disclosure": 100,
      "service-fidelity": 94,
      "transition-plans": 100,
    },
  },
  {
    id: "roosevelt",
    name: "Roosevelt K-8",
    level: "K-8",
    activeCases: 38,
    scores: {
      "annual-reviews": 92,
      reevals: 82,
      "progress-reports": 94,
      "eval-timelines": 78,
      "parent-notice": 93,
      "ferpa-disclosure": 100,
      "service-fidelity": 86,
      "transition-plans": 88,
    },
  },
  {
    id: "sunrise",
    name: "Sunrise Pre-K Center",
    level: "Pre-K",
    activeCases: 9,
    scores: {
      "annual-reviews": 100,
      reevals: 100,
      "progress-reports": 100,
      "eval-timelines": 95,
      "parent-notice": 100,
      "ferpa-disclosure": 100,
      "service-fidelity": 92,
      "transition-plans": 100,
    },
  },
];

export const districtSummary = {
  district: "Maple Unified · 2025–26",
  totalCases: buildings.reduce((acc, b) => acc + b.activeCases, 0),
  overallCompliance: 89,
  trend: "+2 vs. last quarter",
};

// Caseload balancing — staff and the students they carry.
export type StaffCaseload = {
  staffId: string;
  staffName: string;
  initials: string;
  role: string;
  building: string;
  minutesPerWeek: number;
  cap: number;
  students: Array<{
    studentId: string;
    shortName: string;
    grade: string;
    minutesPerWeek: number;
    needTier: "I" | "II" | "III";
    note?: string;
  }>;
};

export const caseloads: StaffCaseload[] = [
  {
    staffId: "ar",
    staffName: "Aisha Roberts",
    initials: "AR",
    role: "Case manager · Lincoln",
    building: "Lincoln Elementary",
    minutesPerWeek: 1230,
    cap: 1200,
    students: [
      { studentId: "alex-r", shortName: "Alex R.", grade: "3", minutesPerWeek: 240, needTier: "II" },
      { studentId: "maria-s", shortName: "Maria S.", grade: "5", minutesPerWeek: 90, needTier: "I" },
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 180, needTier: "III", note: "Behavior caseload — pull-out + co-teach" },
      { studentId: "rae-l", shortName: "Rae L.", grade: "4", minutesPerWeek: 60, needTier: "I" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 450, needTier: "III" },
      { studentId: "ines-d", shortName: "Inés D.", grade: "3", minutesPerWeek: 150, needTier: "II" },
      { studentId: "theo-b", shortName: "Theo B.", grade: "2", minutesPerWeek: 60, needTier: "I" },
    ],
  },
  {
    staffId: "lt",
    staffName: "Lena Torres",
    initials: "LT",
    role: "Speech-language pathologist",
    building: "Lincoln Elementary",
    minutesPerWeek: 940,
    cap: 1200,
    students: [
      { studentId: "maria-s", shortName: "Maria S.", grade: "5", minutesPerWeek: 60, needTier: "I" },
      { studentId: "kai-w", shortName: "Kai W.", grade: "5", minutesPerWeek: 30, needTier: "II" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 120, needTier: "III" },
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 30, needTier: "III" },
    ],
  },
  {
    staffId: "mj",
    staffName: "Marcus Jensen",
    initials: "MJ",
    role: "Resource teacher · co-teach",
    building: "Lincoln Elementary",
    minutesPerWeek: 1080,
    cap: 1200,
    students: [
      { studentId: "alex-r", shortName: "Alex R.", grade: "3", minutesPerWeek: 120, needTier: "II", note: "Co-teach reading block" },
      { studentId: "kai-w", shortName: "Kai W.", grade: "5", minutesPerWeek: 90, needTier: "II" },
      { studentId: "rae-l", shortName: "Rae L.", grade: "4", minutesPerWeek: 60, needTier: "I" },
      { studentId: "ines-d", shortName: "Inés D.", grade: "3", minutesPerWeek: 120, needTier: "II" },
    ],
  },
  {
    staffId: "dp",
    staffName: "Dr. Park",
    initials: "DP",
    role: "School psychologist · district",
    building: "—",
    minutesPerWeek: 600,
    cap: 1200,
    students: [
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 60, needTier: "III", note: "FBA in progress" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 90, needTier: "III" },
    ],
  },
];

// Due-process tracker items
export type DueProcessKind = "complaint" | "mediation" | "hearing" | "ifsp-dispute";

export type DueProcessItem = {
  id: string;
  kind: DueProcessKind;
  studentShortName: string;
  caseNumber: string;
  building: string;
  openedOn: string; // ISO
  daysOpen: number;
  daysAllowed: number; // statutory clock
  status: "intake" | "resolution-period" | "hearing-scheduled" | "in-mediation" | "closed";
  nextStep: string;
  representedBy?: string; // family advocate or attorney
  internalLead: string;
};

export const dueProcess: DueProcessItem[] = [
  {
    id: "dp-1",
    kind: "complaint",
    studentShortName: "Theo B.",
    caseNumber: "CM-26-0079",
    building: "Lincoln Elementary",
    openedOn: "2026-04-22",
    daysOpen: 22,
    daysAllowed: 60,
    status: "resolution-period",
    nextStep: "Resolution meeting · Mon May 19",
    representedBy: "Family advocate · Maple Parent Center",
    internalLead: "Dr. Park",
  },
  {
    id: "dp-2",
    kind: "mediation",
    studentShortName: "Priya R.",
    caseNumber: "CM-26-0301",
    building: "Madison Middle",
    openedOn: "2026-05-02",
    daysOpen: 12,
    daysAllowed: 30,
    status: "in-mediation",
    nextStep: "Second mediation session · Thu May 22",
    internalLead: "S. Choi",
  },
  {
    id: "dp-3",
    kind: "hearing",
    studentShortName: "Olu K.",
    caseNumber: "CM-26-0204",
    building: "Jefferson High",
    openedOn: "2026-03-08",
    daysOpen: 67,
    daysAllowed: 75,
    status: "hearing-scheduled",
    nextStep: "Hearing · Tue Jun 03 — district counsel briefed",
    representedBy: "Attorney · Henson & Lee",
    internalLead: "District counsel",
  },
  {
    id: "dp-4",
    kind: "complaint",
    studentShortName: "Mei P.",
    caseNumber: "CM-26-0142",
    building: "Roosevelt K-8",
    openedOn: "2026-05-10",
    daysOpen: 4,
    daysAllowed: 60,
    status: "intake",
    nextStep: "Acknowledge in writing · due Fri May 16",
    internalLead: "Aisha R.",
  },
];

export const dueProcessSummary = {
  open: dueProcess.filter((d) => d.status !== "closed").length,
  approachingDeadline: dueProcess.filter(
    (d) => d.status !== "closed" && d.daysAllowed - d.daysOpen < 14,
  ).length,
  ytdClosed: 7,
};
