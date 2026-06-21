// Progress-monitoring sample data for the per-student monitor, the aim-line
// chart, the live probe workspace, the tier-review board, and the goal×week
// heatmap. Fictional, ethics-compliant fixtures; person-first throughout.
// No colors live here — surfaces map `tone` to token classes so the data stays
// presentation-agnostic. The schema matches what a real CBM + service-log + DBR
// pipeline produces (DIBELS / AIMSweb / easyCBM / DBR-SIS practice), without
// claiming any vendor integration.

export type Tone = "good" | "warn" | "abnormal" | "muted";

export type ProbeCategory =
  | "reading"
  | "math"
  | "behavior"
  | "speech"
  | "motor"
  | "service";

export type Probe = {
  id: string;
  studentId: string;
  name: string;
  vendor: string;
  probeId: string; // serial-number analogue
  category: ProbeCategory;
  cadence: "Daily" | "Weekly" | "Biweekly" | "Monthly";
  boundGoalLabel: string;
  connected: boolean;
  latestValue: string;
  latestAt: string; // display-ready relative string
  trend: number[]; // recent weekly values, for the inline sparkline
  tone: Tone;
  note?: string;
};

export type ProbeReading = {
  id: string;
  probeId: string;
  when: string; // display-ready
  value: string;
  context?: string;
};

export type StudentProgress = {
  studentId: string;
  caseNumber: string;
  shortName: string;
  grade: string;
  planType: string;
  setting: string;
  serviceTier: "I" | "II" | "III";
  fundingTag: "IDEA-B" | "504" | "Medicaid";
  status: "Active" | "Draft" | "Expiring";
  daysOnPlan: number;
  needIntensity: number; // 1–10
  abnormalCount: number;
  probes: Probe[];
  readings: ProbeReading[];
};

const records: StudentProgress[] = [
  {
    studentId: "alex-r",
    caseNumber: "CM-26-0114",
    shortName: "Alex R.",
    grade: "Grade 3",
    planType: "IEP",
    setting: "Resource room",
    serviceTier: "II",
    fundingTag: "IDEA-B",
    status: "Active",
    daysOnPlan: 287,
    needIntensity: 4,
    abnormalCount: 1,
    probes: [
      {
        id: "alex-r-cbm-r",
        studentId: "alex-r",
        name: "CBM-R · oral reading fluency",
        vendor: "AIMSweb Plus",
        probeId: "AW-OR-3-04",
        category: "reading",
        cadence: "Weekly",
        boundGoalLabel: "Goal #2 — reading fluency",
        connected: true,
        latestValue: "62 WCPM",
        latestAt: "Today, 9:14 am",
        trend: [48, 51, 49, 54, 56, 58, 55, 60, 62, 61, 59, 62],
        tone: "good",
        note: "Trend line crossed the aim line in week 9.",
      },
      {
        id: "alex-r-maze",
        studentId: "alex-r",
        name: "Maze · reading comprehension",
        vendor: "easyCBM",
        probeId: "EC-MZ-3",
        category: "reading",
        cadence: "Biweekly",
        boundGoalLabel: "Goal #3 — comprehension",
        connected: true,
        latestValue: "14 / 25",
        latestAt: "May 9",
        trend: [9, 10, 11, 11, 12, 13, 12, 14, 13, 14],
        tone: "good",
      },
      {
        id: "alex-r-dbr",
        studentId: "alex-r",
        name: "Direct behavior rating · on-task",
        vendor: "DBR-SIS",
        probeId: "DBR-OT-001",
        category: "behavior",
        cadence: "Daily",
        boundGoalLabel: "Goal #4 — task engagement",
        connected: true,
        latestValue: "72%",
        latestAt: "Today, 3:20 pm",
        trend: [55, 58, 60, 56, 62, 64, 65, 68, 70, 72, 70, 72],
        tone: "good",
      },
      {
        id: "alex-r-cbm-m",
        studentId: "alex-r",
        name: "CBM-M · math computation",
        vendor: "AIMSweb Plus",
        probeId: "AW-MC-3-02",
        category: "math",
        cadence: "Weekly",
        boundGoalLabel: "Goal #5 — math facts",
        connected: false,
        latestValue: "—",
        latestAt: "Apr 28",
        trend: [22, 24, 23, 25, 24],
        tone: "muted",
        note: "Paused after a curriculum change; re-baseline next Monday.",
      },
      {
        id: "alex-r-service",
        studentId: "alex-r",
        name: "Service minutes · resource room",
        vendor: "In-house roster",
        probeId: "SVC-RR-040",
        category: "service",
        cadence: "Weekly",
        boundGoalLabel: "Service log — 240 min/wk",
        connected: true,
        latestValue: "208 / 240",
        latestAt: "May 12",
        trend: [240, 240, 220, 240, 240, 220, 200, 240, 240, 208],
        tone: "warn",
        note: "32 minutes owed this week — short Tuesday from a snow day.",
      },
    ],
    readings: [
      { id: "rd-1", probeId: "alex-r-cbm-r", when: "Today, 9:14 am", value: "62 WCPM", context: "passage L3-W14, examiner AR" },
      { id: "rd-2", probeId: "alex-r-dbr", when: "Today, 3:20 pm", value: "72%", context: "rater: JM (gen ed)" },
      { id: "rd-3", probeId: "alex-r-service", when: "May 12", value: "208 / 240", context: "32 min owed; makeup scheduled Friday" },
      { id: "rd-4", probeId: "alex-r-cbm-r", when: "May 6", value: "59 WCPM", context: "passage L3-W13" },
      { id: "rd-5", probeId: "alex-r-maze", when: "May 9", value: "14 / 25" },
      { id: "rd-6", probeId: "alex-r-dbr", when: "May 12", value: "70%", context: "rater: JM" },
    ],
  },
  {
    studentId: "jordan-p",
    caseNumber: "CM-26-0142",
    shortName: "Jordan P.",
    grade: "Grade 2",
    planType: "Evaluation in progress",
    setting: "General ed + FBA",
    serviceTier: "III",
    fundingTag: "IDEA-B",
    status: "Draft",
    daysOnPlan: 21,
    needIntensity: 8,
    abnormalCount: 2,
    probes: [
      {
        id: "jordan-p-dbr",
        studentId: "jordan-p",
        name: "Direct behavior rating · disruption",
        vendor: "DBR-SIS",
        probeId: "DBR-DS-014",
        category: "behavior",
        cadence: "Daily",
        boundGoalLabel: "FBA target — disruption frequency",
        connected: true,
        latestValue: "11 / wk",
        latestAt: "Today, 11:02 am",
        trend: [4, 5, 6, 7, 8, 9, 9, 10, 11, 11, 10, 11],
        tone: "abnormal",
        note: "Trending away from aim — flag for a tier-III look.",
      },
      {
        id: "jordan-p-ot",
        studentId: "jordan-p",
        name: "Momentary time sampling · on-task",
        vendor: "In-house roster",
        probeId: "MTS-OT-007",
        category: "behavior",
        cadence: "Daily",
        boundGoalLabel: "FBA target — task engagement",
        connected: true,
        latestValue: "38%",
        latestAt: "Today, 11:02 am",
        trend: [54, 52, 50, 48, 46, 44, 42, 40, 40, 39, 38, 38],
        tone: "abnormal",
      },
      {
        id: "jordan-p-cbm-r",
        studentId: "jordan-p",
        name: "CBM-R · oral reading fluency",
        vendor: "AIMSweb Plus",
        probeId: "AW-OR-2-09",
        category: "reading",
        cadence: "Weekly",
        boundGoalLabel: "Screening — reading fluency",
        connected: true,
        latestValue: "44 WCPM",
        latestAt: "May 8",
        trend: [38, 39, 40, 41, 42, 43, 43, 44, 44, 44],
        tone: "warn",
      },
    ],
    readings: [
      { id: "jrd-1", probeId: "jordan-p-dbr", when: "Today, 11:02 am", value: "11 / wk", context: "period 2 + lunch transition" },
      { id: "jrd-2", probeId: "jordan-p-ot", when: "Today, 11:02 am", value: "38%", context: "rater: DP (FBA observer)" },
      { id: "jrd-3", probeId: "jordan-p-cbm-r", when: "May 8", value: "44 WCPM", context: "passage L2-W10" },
    ],
  },
];

export const aimProbeStudentId = "alex-r";
export const aimProbeId = "alex-r-cbm-r";

export function allProgress(): StudentProgress[] {
  return records;
}

export function getProgress(studentId: string): StudentProgress | undefined {
  return records.find((r) => r.studentId === studentId);
}

export function getProbe(studentId: string, probeId: string): Probe | undefined {
  return getProgress(studentId)?.probes.find((p) => p.id === probeId);
}

// ── Aim-line chart ───────────────────────────────────────────────────────────

export type AimPoint = {
  week: number; // 1-indexed
  date: string; // display-ready
  value: number; // WCPM
  baseline?: boolean; // pre-intervention point (renders hollow)
};

// Goal-line / aim segments — the indigo dashed target the trend is chased
// against. The aim was raised at week 9 (a phase change), so it bends.
export type AimSegment = { fromWeek: number; toWeek: number; fromValue: number; toValue: number };

export type PhaseChange = { week: number; label: string };

// Alex R., CBM-R fluency, trimester 3. 14 weekly points; the first three are
// baseline. This is the canonical CBM artifact the team reads in two seconds.
export const aimLine = {
  studentName: "Alex R.",
  probeName: "CBM-R · oral reading fluency",
  window: "Trimester 3 · 14 weeks",
  dateRange: "Feb 12 — May 14, 2026",
  unit: "WCPM",
  yMin: 30,
  yMax: 80,
  yTicks: [30, 40, 50, 60, 70, 80],
  aimTargetLabel: "aim → 72 WCPM",
  trend: [
    { week: 1, date: "Feb 12", value: 42, baseline: true },
    { week: 2, date: "Feb 19", value: 45, baseline: true },
    { week: 3, date: "Feb 26", value: 44, baseline: true },
    { week: 4, date: "Mar 5", value: 48 },
    { week: 5, date: "Mar 12", value: 51 },
    { week: 6, date: "Mar 19", value: 49 },
    { week: 7, date: "Mar 26", value: 54 },
    { week: 8, date: "Apr 2", value: 56 },
    { week: 9, date: "Apr 16", value: 58 },
    { week: 10, date: "Apr 23", value: 55 },
    { week: 11, date: "Apr 30", value: 60 },
    { week: 12, date: "May 7", value: 62 },
    { week: 13, date: "May 14", value: 61 },
    { week: 14, date: "May 21", value: 62 },
  ] as AimPoint[],
  // The goal line: 50 → 60 over the intervention, then raised to 72 at week 9.
  aimSegments: [
    { fromWeek: 1, toWeek: 4, fromValue: 50, toValue: 60 },
    { fromWeek: 4, toWeek: 9, fromValue: 60, toValue: 68 },
    { fromWeek: 9, toWeek: 14, fromValue: 68, toValue: 72 },
  ] as AimSegment[],
  phases: [
    { week: 1, label: "Baseline · resource room" },
    { week: 4, label: "Tier-2 reading block added (15 min/day)" },
    { week: 9, label: "Aim raised to 72 WCPM" },
  ] as PhaseChange[],
  stats: [
    { label: "Trend slope", value: "+1.2", unit: "WCPM/wk", tone: "good" as const },
    { label: "Crossed aim", value: "Week 9", unit: "3 weeks above", tone: "good" as const },
    { label: "Decision", value: "Hold", unit: "next review · W14", tone: "default" as const },
  ],
};

// ── Tier-review board ────────────────────────────────────────────────────────

export type Decision = "escalate" | "continue" | "step-down" | "evaluate";

export type TierReviewRow = {
  studentId: string;
  caseNumber: string;
  shortName: string;
  grade: string;
  serviceTier: "I" | "II" | "III";
  setting: string;
  daysOnPlan: number;
  needIntensity: number;
  // Primary goal trend for the inline sparkline + the from→to read.
  series: { label: string; unit: string; data: number[] };
  decision: Decision; // the suggested call, read off the trend
  headline: string;
  rationale: string;
  actions: string[];
};

export const tierReviewRows: TierReviewRow[] = [
  {
    studentId: "jordan-p",
    caseNumber: "CM-26-0142",
    shortName: "Jordan P.",
    grade: "Grade 2",
    serviceTier: "III",
    setting: "General ed + FBA",
    daysOnPlan: 21,
    needIntensity: 8,
    series: { label: "Disruption / wk", unit: "/wk", data: [4, 5, 6, 7, 8, 9, 9, 10, 11, 11, 10, 11] },
    decision: "evaluate",
    headline: "Move toward a re-evaluation.",
    rationale:
      "Multiple goals are off-aim and the current plan isn't catching the trend. A re-evaluation lets the team gather fresh data before another plan cycle.",
    actions: ["Send consent to re-evaluate", "Compile recent probe and behavior data", "Loop the family in on next steps"],
  },
  {
    studentId: "alex-r",
    caseNumber: "CM-26-0114",
    shortName: "Alex R.",
    grade: "Grade 3",
    serviceTier: "II",
    setting: "Resource room",
    daysOnPlan: 287,
    needIntensity: 4,
    series: { label: "Service minutes", unit: "min", data: [240, 240, 220, 240, 240, 220, 200, 240, 240, 208] },
    decision: "escalate",
    headline: "Add intensity on the service-minute gap.",
    rationale:
      "Reading is on aim, but service minutes have dipped below target for several weeks. A short makeup plan course-corrects before the gap compounds.",
    actions: ["Schedule the owed minutes this week", "Re-check the roster after two cycles", "Notify the gen-ed teacher"],
  },
  {
    studentId: "maria-s",
    caseNumber: "CM-26-0098",
    shortName: "Maria S.",
    grade: "Grade 5",
    serviceTier: "I",
    setting: "Inclusion + pull-out (SLP)",
    daysOnPlan: 412,
    needIntensity: 3,
    series: { label: "Articulation", unit: "%", data: [62, 68, 72, 76, 80, 84, 86, 87, 88, 88] },
    decision: "step-down",
    headline: "Consider stepping back to lighter supports.",
    rationale:
      "Goals have held above aim for several weeks. The team can ease back the supplemental block and revisit at the annual review.",
    actions: ["Reduce service minutes to half", "Keep the probe schedule for two more cycles"],
  },
  {
    studentId: "kai-w",
    caseNumber: "CM-26-0061",
    shortName: "Kai W.",
    grade: "Grade 5",
    serviceTier: "II",
    setting: "Inclusion + TVI consult",
    daysOnPlan: 504,
    needIntensity: 4,
    series: { label: "Braille rate", unit: "wpm", data: [32, 35, 38, 41, 43, 45, 46, 47, 48, 48] },
    decision: "continue",
    headline: "Hold the plan — gather more data.",
    rationale: "Trends are stable and on aim. Let the current plan run another cycle before any tier change.",
    actions: ["Continue the current probe cadence", "Revisit at the next data day"],
  },
];

// ── Goal × week heatmap ──────────────────────────────────────────────────────

export type HeatCell = { value: string; unit?: string; tone: Tone } | null;

export const heatmapDomains = [
  "Reading",
  "Comp.",
  "Math",
  "Speech",
  "Behavior",
  "Social",
  "Service",
  "Attend.",
] as const;

export type HeatmapRow = {
  studentId: string;
  shortName: string;
  caseNumber: string;
  grade: string;
  // One cell per domain in `heatmapDomains` order; null = no data / N/A.
  cells: HeatCell[];
};

export const heatmapRows: HeatmapRow[] = [
  {
    studentId: "jordan-p",
    shortName: "Jordan P.",
    caseNumber: "CM-26-0142",
    grade: "Grade 2",
    cells: [
      { value: "44", unit: "wpm", tone: "warn" },
      null,
      { value: "68", unit: "%", tone: "good" },
      null,
      { value: "11", unit: "/wk", tone: "abnormal" },
      { value: "38", unit: "%", tone: "abnormal" },
      null,
      { value: "78", unit: "%", tone: "warn" },
    ],
  },
  {
    studentId: "alex-r",
    shortName: "Alex R.",
    caseNumber: "CM-26-0114",
    grade: "Grade 3",
    cells: [
      { value: "62", unit: "wpm", tone: "good" },
      { value: "56", unit: "%", tone: "good" },
      null,
      null,
      { value: "72", unit: "%", tone: "good" },
      null,
      { value: "208", unit: "/240", tone: "warn" },
      { value: "94", unit: "%", tone: "good" },
    ],
  },
  {
    studentId: "noah-c",
    shortName: "Noah C.",
    caseNumber: "CM-26-0188",
    grade: "Grade 1",
    cells: [
      null,
      null,
      null,
      { value: "64", unit: "%", tone: "good" },
      { value: "78", unit: "%", tone: "good" },
      { value: "8", unit: "/15m", tone: "warn" },
      { value: "450", unit: "/450", tone: "good" },
      { value: "88", unit: "%", tone: "good" },
    ],
  },
  {
    studentId: "maria-s",
    shortName: "Maria S.",
    caseNumber: "CM-26-0098",
    grade: "Grade 5",
    cells: [
      { value: "112", unit: "wpm", tone: "good" },
      { value: "84", unit: "%", tone: "good" },
      { value: "82", unit: "%", tone: "good" },
      { value: "88", unit: "%", tone: "good" },
      { value: "85", unit: "%", tone: "good" },
      null,
      { value: "90", unit: "/90", tone: "good" },
      { value: "97", unit: "%", tone: "good" },
    ],
  },
  {
    studentId: "kai-w",
    shortName: "Kai W.",
    caseNumber: "CM-26-0061",
    grade: "Grade 5",
    cells: [
      { value: "92", unit: "wpm", tone: "good" },
      { value: "80", unit: "%", tone: "good" },
      { value: "85", unit: "%", tone: "good" },
      null,
      { value: "88", unit: "%", tone: "good" },
      null,
      { value: "180", unit: "/180", tone: "good" },
      { value: "98", unit: "%", tone: "good" },
    ],
  },
  {
    studentId: "rae-l",
    shortName: "Rae L.",
    caseNumber: "CM-26-0207",
    grade: "Grade 4",
    cells: [
      { value: "118", unit: "wpm", tone: "good" },
      null,
      { value: "91", unit: "%", tone: "good" },
      null,
      { value: "82", unit: "%", tone: "good" },
      null,
      null,
      { value: "96", unit: "%", tone: "good" },
    ],
  },
];

// ── Live probe workspace ─────────────────────────────────────────────────────

export const liveProbe = {
  studentId: "alex-r",
  caseNumber: "CM-26-0114",
  shortName: "Alex R.",
  probeName: "CBM-R · oral reading fluency",
  vendor: "AIMSweb Plus",
  boundGoalLabel: "Goal #2 — reading fluency",
  passage: "Passage L3-W14",
  durationSeconds: 60,
  targetWcpm: 75,
  // Starting tally the client counters initialize from.
  initialWords: 64,
  initialErrors: 4,
  aimNote: "On pace this would be the third probe at or above aim. The aim line was raised from 70 in week 9.",
  upNext: "DBR · on-task (period 5) · 2 minutes · auto-fills from the seat chart.",
};
