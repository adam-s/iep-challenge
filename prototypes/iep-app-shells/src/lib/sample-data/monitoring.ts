// Per-student "vital signs" — the editorial-grid translation of the
// Dalfin ICU patient card. Each vital is a goal-level reading: where the
// student is right now, the tone (good/warn/abnormal), and recent
// trajectory for the overlay chart. Numbers are illustrative; the
// schema matches what a real CBM + service-log + DBR pipeline produces.

export type VitalTone = "good" | "warn" | "abnormal" | "muted";

export type Vital = {
  label: string;
  value: string;
  unit?: string;
  tone: VitalTone;
};

export type GoalSeries = {
  key: string;
  label: string;
  unit: string;
  scale: string; // y-axis label like "60" or "—"
  color: string;
  data: number[]; // 14 weekly points
};

export type StudentMonitor = {
  studentId: string;
  caseNumber: string; // RM-analogue
  shortName: string;
  grade: string;
  planType: string;
  setting: string; // "Resource room" / "Inclusion" / "Self-contained"
  serviceTier: "I" | "II" | "III";
  fundingTag: "IDEA-B" | "504" | "Medicaid" | "—";
  caseload: string; // e.g. "Caseload-3"
  status: "Active" | "Draft" | "Expiring";
  daysOnPlan: number;
  needIntensity: number; // analogue of Apache: 1-10
  referralSource: string;
  abnormalCount: number;
  vitals: Vital[];
  trajectory: GoalSeries[];
};

const indigo = "#5e6ad2";
const slate = "#0f0f14";
const amber = "#c4884a";
const sage = "#3a8e60";

export const monitors: StudentMonitor[] = [
  {
    studentId: "alex-r",
    caseNumber: "CM-26-0114",
    shortName: "Alex R.",
    grade: "Grade 3 · M",
    planType: "IEP",
    setting: "Resource room",
    serviceTier: "II",
    fundingTag: "IDEA-B",
    caseload: "Caseload-3",
    status: "Active",
    daysOnPlan: 287,
    needIntensity: 4,
    referralSource: "Tier-2 reading team",
    abnormalCount: 1,
    vitals: [
      { label: "WCPM", value: "62", unit: "wpm", tone: "good" },
      { label: "Comp.", value: "56", unit: "%", tone: "good" },
      { label: "Math", value: "—", unit: "%", tone: "muted" },
      { label: "On-task", value: "72", unit: "%", tone: "good" },
      { label: "Service", value: "208/240", tone: "warn" },
      { label: "Att.", value: "94", unit: "%", tone: "good" },
    ],
    trajectory: [
      {
        key: "wcpm",
        label: "Reading WCPM",
        unit: "wpm",
        scale: "70",
        color: indigo,
        data: [42, 45, 48, 51, 49, 54, 56, 58, 55, 60, 62, 61, 59, 62],
      },
      {
        key: "comp",
        label: "Comprehension",
        unit: "%",
        scale: "60",
        color: slate,
        data: [38, 40, 42, 42, 44, 46, 47, 48, 50, 52, 54, 53, 55, 56],
      },
      {
        key: "ot",
        label: "On-task",
        unit: "%",
        scale: "80",
        color: amber,
        data: [55, 58, 60, 56, 62, 64, 65, 68, 70, 72, 70, 72, 71, 72],
      },
      {
        key: "err",
        label: "Errors",
        unit: "/min",
        scale: "—",
        color: sage,
        data: [5.4, 5.1, 4.8, 4.6, 4.4, 4.0, 3.9, 3.7, 3.5, 3.3, 3.2, 3.1, 3.1, 3.1],
      },
    ],
  },
  {
    studentId: "maria-s",
    caseNumber: "CM-26-0098",
    shortName: "Maria S.",
    grade: "Grade 5 · F",
    planType: "IEP",
    setting: "Inclusion + pull-out (SLP)",
    serviceTier: "I",
    fundingTag: "IDEA-B",
    caseload: "Caseload-3",
    status: "Active",
    daysOnPlan: 412,
    needIntensity: 3,
    referralSource: "Annual transition",
    abnormalCount: 0,
    vitals: [
      { label: "Articul.", value: "88", unit: "%", tone: "good" },
      { label: "WCPM", value: "112", unit: "wpm", tone: "good" },
      { label: "Math", value: "82", unit: "%", tone: "good" },
      { label: "On-task", value: "85", unit: "%", tone: "good" },
      { label: "Service", value: "90/90", tone: "good" },
      { label: "Att.", value: "97", unit: "%", tone: "good" },
    ],
    trajectory: [
      {
        key: "art",
        label: "Articulation",
        unit: "%",
        scale: "90",
        color: indigo,
        data: [62, 65, 68, 70, 72, 74, 76, 78, 80, 82, 84, 86, 87, 88],
      },
      {
        key: "wcpm",
        label: "Reading WCPM",
        unit: "wpm",
        scale: "120",
        color: slate,
        data: [88, 92, 95, 97, 100, 102, 105, 106, 108, 110, 111, 112, 112, 112],
      },
    ],
  },
  {
    studentId: "jordan-p",
    caseNumber: "CM-26-0142",
    shortName: "Jordan P.",
    grade: "Grade 2 · M",
    planType: "Eval in progress",
    setting: "General ed + FBA",
    serviceTier: "III",
    fundingTag: "IDEA-B",
    caseload: "Caseload-3",
    status: "Draft",
    daysOnPlan: 21,
    needIntensity: 8,
    referralSource: "Teacher referral · behavior",
    abnormalCount: 2,
    vitals: [
      { label: "Behavior", value: "11", unit: "/wk", tone: "abnormal" },
      { label: "On-task", value: "38", unit: "%", tone: "abnormal" },
      { label: "WCPM", value: "44", unit: "wpm", tone: "warn" },
      { label: "Math", value: "68", unit: "%", tone: "good" },
      { label: "Att.", value: "78", unit: "%", tone: "warn" },
      { label: "Tokens", value: "62", unit: "%", tone: "warn" },
    ],
    trajectory: [
      {
        key: "behav",
        label: "Behavior incidents",
        unit: "/wk",
        scale: "15",
        color: "#c4564a",
        data: [4, 5, 6, 7, 8, 9, 9, 10, 11, 11, 10, 11, 12, 11],
      },
      {
        key: "ot",
        label: "On-task",
        unit: "%",
        scale: "60",
        color: amber,
        data: [54, 52, 50, 48, 46, 44, 42, 40, 40, 39, 38, 38, 38, 38],
      },
    ],
  },
  {
    studentId: "rae-l",
    caseNumber: "CM-26-0207",
    shortName: "Rae L.",
    grade: "Grade 4 · F",
    planType: "504 plan",
    setting: "General ed · testing accom.",
    serviceTier: "I",
    fundingTag: "504",
    caseload: "Caseload-3",
    status: "Active",
    daysOnPlan: 168,
    needIntensity: 2,
    referralSource: "Counselor referral",
    abnormalCount: 0,
    vitals: [
      { label: "Anxiety", value: "3.2", unit: "/5", tone: "good" },
      { label: "WCPM", value: "118", unit: "wpm", tone: "good" },
      { label: "Math", value: "91", unit: "%", tone: "good" },
      { label: "On-task", value: "82", unit: "%", tone: "good" },
      { label: "Att.", value: "96", unit: "%", tone: "good" },
      { label: "Accom.", value: "8/8", tone: "good" },
    ],
    trajectory: [
      {
        key: "anx",
        label: "Self-rated anxiety",
        unit: "/5",
        scale: "5",
        color: indigo,
        data: [4.6, 4.4, 4.2, 4.1, 4.0, 3.9, 3.8, 3.6, 3.5, 3.4, 3.3, 3.2, 3.2, 3.2],
      },
    ],
  },
  {
    studentId: "noah-c",
    caseNumber: "CM-26-0188",
    shortName: "Noah C.",
    grade: "Grade 1 · M",
    planType: "IEP (draft)",
    setting: "Self-contained · partial inclusion",
    serviceTier: "III",
    fundingTag: "IDEA-B",
    caseload: "Caseload-3",
    status: "Draft",
    daysOnPlan: 12,
    needIntensity: 7,
    referralSource: "Re-eval · autism support",
    abnormalCount: 1,
    vitals: [
      { label: "Joint att.", value: "8", unit: "/15m", tone: "warn" },
      { label: "Manding", value: "22", unit: "/day", tone: "good" },
      { label: "Echo.", value: "64", unit: "%", tone: "good" },
      { label: "Tokens", value: "78", unit: "%", tone: "good" },
      { label: "Service", value: "450/450", tone: "good" },
      { label: "Trans.", value: "3.4", unit: "min", tone: "warn" },
    ],
    trajectory: [
      {
        key: "ja",
        label: "Joint attention",
        unit: "/15 min",
        scale: "12",
        color: indigo,
        data: [3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 8, 9, 8],
      },
      {
        key: "mand",
        label: "Manding",
        unit: "/day",
        scale: "25",
        color: slate,
        data: [8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21, 22, 22, 22],
      },
    ],
  },
  {
    studentId: "kai-w",
    caseNumber: "CM-26-0061",
    shortName: "Kai W.",
    grade: "Grade 5 · M",
    planType: "IEP",
    setting: "Inclusion + TVI consult",
    serviceTier: "II",
    fundingTag: "IDEA-B",
    caseload: "Caseload-3",
    status: "Active",
    daysOnPlan: 504,
    needIntensity: 4,
    referralSource: "Annual review",
    abnormalCount: 0,
    vitals: [
      { label: "Braille", value: "48", unit: "wpm", tone: "good" },
      { label: "WCPM", value: "92", unit: "wpm", tone: "good" },
      { label: "Math", value: "85", unit: "%", tone: "good" },
      { label: "On-task", value: "88", unit: "%", tone: "good" },
      { label: "Service", value: "180/180", tone: "good" },
      { label: "Att.", value: "98", unit: "%", tone: "good" },
    ],
    trajectory: [
      {
        key: "br",
        label: "Braille rate",
        unit: "wpm",
        scale: "60",
        color: indigo,
        data: [32, 34, 35, 37, 38, 40, 41, 42, 43, 45, 46, 47, 48, 48],
      },
    ],
  },
];

export function getMonitor(studentId: string) {
  return monitors.find((m) => m.studentId === studentId);
}

export const buildingStats = {
  building: "Lincoln Elementary",
  totalSlots: 18,
  activeCases: 17,
  draftCases: 2,
  abnormalThisWeek: 3,
  gradeBands: ["Pre-K", "K–2", "3–5"] as const,
  planTypes: ["IEP", "504", "Eval in progress"] as const,
};
