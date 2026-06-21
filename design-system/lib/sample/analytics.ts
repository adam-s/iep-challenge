// Analytics / operations / pipeline sample data for the dashboard surfaces.
// Display-ready strings (no date formatting at the call site). Ported/adapted
// from the prototype; fictional, ethics-compliant fixtures. Person-first.
// No colors live here — surfaces map `tone` to token classes so the data stays
// presentation-agnostic.

export type Tone = "ok" | "warning" | "overdue" | "default";

export type Kpi = {
  label: string;
  value: number;
  unit?: string;
  delta?: string;
  tone?: Tone;
  spark?: number[];
};

// Headline figures for the analytics StatCard grid. Each carries a trailing
// trend so the inline sparkline reads the same story as the numeral.
export const kpis: Kpi[] = [
  {
    label: "Active caseload",
    value: 38,
    unit: "students",
    delta: "+3 since April",
    tone: "ok",
    spark: [33, 34, 34, 35, 36, 36, 37, 38],
  },
  {
    label: "Compliance rate",
    value: 97,
    unit: "%",
    delta: "↑ 1 vs last month",
    tone: "ok",
    spark: [91, 92, 93, 90, 94, 95, 96, 97],
  },
  {
    label: "Evaluations YTD",
    value: 41,
    unit: "completed",
    delta: "7 in April · highest month",
    tone: "default",
    spark: [3, 4, 5, 2, 6, 4, 5, 7, 5],
  },
  {
    label: "Overdue items",
    value: 3,
    delta: "oldest: 4 days",
    tone: "overdue",
    spark: [1, 2, 2, 4, 3, 5, 4, 3],
  },
];

export type TrendPoint = { label: string; value: number };

// Compliance rate, trailing nine months. The hero line chart on analytics.
export const complianceTrend: TrendPoint[] = [
  { label: "Sep", value: 91 },
  { label: "Oct", value: 92 },
  { label: "Nov", value: 93 },
  { label: "Dec", value: 90 },
  { label: "Jan", value: 94 },
  { label: "Feb", value: 95 },
  { label: "Mar", value: 96 },
  { label: "Apr", value: 96 },
  { label: "May", value: 97 },
];

// Evaluations completed by month, year-to-date — the bar chart on analytics.
export const evaluationsByMonth: TrendPoint[] = [
  { label: "Sep", value: 3 },
  { label: "Oct", value: 4 },
  { label: "Nov", value: 5 },
  { label: "Dec", value: 2 },
  { label: "Jan", value: 6 },
  { label: "Feb", value: 4 },
  { label: "Mar", value: 5 },
  { label: "Apr", value: 7 },
  { label: "May", value: 5 },
];

export type PlanStatus = { label: string; value: number; tone: Tone };

// Plan-status breakdown — a labelled meter list. Tone marks the bands that
// carry a deadline (annual review / re-evaluation) so they read as work, not
// just counts.
export const planStatusBreakdown: PlanStatus[] = [
  { label: "Active", value: 28, tone: "ok" },
  { label: "Annual review due", value: 4, tone: "warning" },
  { label: "Re-evaluation due", value: 2, tone: "overdue" },
  { label: "Draft", value: 3, tone: "default" },
  { label: "504 plan only", value: 1, tone: "default" },
];

// ── Operations ──────────────────────────────────────────────────────────────

export type OverdueRow = {
  id: string;
  title: string;
  detail: string;
  stage: string;
  studentRef: string;
  daysLate: number;
};

// Past-due open work, oldest first. `daysLate` drives the alarm tone in the
// table; never recomputed at render.
export const overdueWork: OverdueRow[] = [
  {
    id: "ov-1",
    title: "Send prior written notice",
    detail: "Eligibility determination not yet noticed to the family.",
    stage: "Notice",
    studentRef: "Jordan P.",
    daysLate: 4,
  },
  {
    id: "ov-2",
    title: "Log speech service minutes",
    detail: "Two sessions unlogged from last week's pull-out.",
    stage: "Service log",
    studentRef: "Maria S.",
    daysLate: 3,
  },
  {
    id: "ov-3",
    title: "Collect re-evaluation consent",
    detail: "Consent packet sent; signature outstanding.",
    stage: "Consent",
    studentRef: "Theo B.",
    daysLate: 1,
  },
];

export type AttentionItem = {
  id: string;
  shortName: string;
  label: string;
  due: string;
  daysOut: number; // negative = late
};

// "Needs your eye" rail — upcoming deadlines, soonest first. `daysOut` drives
// the urgent tint (≤5 days).
export const needsAttention: AttentionItem[] = [
  { id: "alex-r", shortName: "Alex R.", label: "Annual review meeting", due: "Fri May 16", daysOut: 2 },
  { id: "theo-b", shortName: "Theo B.", label: "Re-eval consent", due: "Mon May 19", daysOut: 5 },
  { id: "maria-s", shortName: "Maria S.", label: "Notice to family", due: "Thu May 22", daysOut: 8 },
  { id: "kai-w", shortName: "Kai W.", label: "Transition plan draft", due: "Jun 02", daysOut: 19 },
  { id: "rae-l", shortName: "Rae L.", label: "Progress report", due: "Jun 06", daysOut: 23 },
];

// ── Pipeline ─────────────────────────────────────────────────────────────────

export type PipelineStage = {
  id: string;
  label: string;
  count: number;
  description: string;
  // Statutory clock for the stage's tightest case. Tone is computed upstream
  // from urgency, never invented in the view.
  sla: { label: string; due: string; tone: "neutral" | "warning" | "alarm" } | null;
};

// Referral → evaluation → eligibility → meeting → active, with per-stage counts
// and the next statutory deadline in each stage.
export const pipeline: PipelineStage[] = [
  {
    id: "referral",
    label: "Referral",
    count: 4,
    description: "Concern raised; gathering work samples and screening data.",
    sla: { label: "Review window", due: "3 days left", tone: "warning" },
  },
  {
    id: "evaluation",
    label: "Evaluation",
    count: 6,
    description: "Assessments in progress across the evaluation team.",
    sla: { label: "60-day clock", due: "11 days left", tone: "neutral" },
  },
  {
    id: "eligibility",
    label: "Eligibility",
    count: 2,
    description: "Team meeting scheduled to determine eligibility.",
    sla: { label: "Meeting", due: "2 days left", tone: "alarm" },
  },
  {
    id: "meeting",
    label: "Plan meeting",
    count: 3,
    description: "Drafting the plan; final meeting on the books.",
    sla: { label: "Notice sent", due: "On track", tone: "neutral" },
  },
  {
    id: "active",
    label: "Plan active",
    count: 28,
    description: "In service; annual reviews on the horizon.",
    sla: null,
  },
];
