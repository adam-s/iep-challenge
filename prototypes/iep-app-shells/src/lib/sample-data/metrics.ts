export type KpiPoint = { label: string; value: number };
export type TrendPoint = { month: string; value: number };
export type PipelineStage = {
  id: string;
  label: string;
  count: number;
  description: string;
};

export const kpis = {
  activeCaseload: 38,
  draftsInFlight: 6,
  meetingsThisMonth: 9,
  overdueItems: 3,
  complianceRate: 97,
  newReferrals: 4,
};

export const complianceTrend: TrendPoint[] = [
  { month: "Sep", value: 91 },
  { month: "Oct", value: 92 },
  { month: "Nov", value: 93 },
  { month: "Dec", value: 90 },
  { month: "Jan", value: 94 },
  { month: "Feb", value: 95 },
  { month: "Mar", value: 96 },
  { month: "Apr", value: 96 },
  { month: "May", value: 97 },
];

export const planStatusBreakdown: KpiPoint[] = [
  { label: "Active", value: 28 },
  { label: "Annual review due", value: 4 },
  { label: "Re-evaluation due", value: 2 },
  { label: "Draft", value: 3 },
  { label: "504 plan only", value: 1 },
];

export const evaluationsByMonth: TrendPoint[] = [
  { month: "Sep", value: 3 },
  { month: "Oct", value: 4 },
  { month: "Nov", value: 5 },
  { month: "Dec", value: 2 },
  { month: "Jan", value: 6 },
  { month: "Feb", value: 4 },
  { month: "Mar", value: 5 },
  { month: "Apr", value: 7 },
  { month: "May", value: 5 },
];

export const pipeline: PipelineStage[] = [
  { id: "referral", label: "Referral", count: 4, description: "Initial concern raised; gathering work samples." },
  { id: "evaluation", label: "Evaluation", count: 6, description: "Assessments in progress." },
  { id: "eligibility", label: "Eligibility", count: 2, description: "Team meeting scheduled to determine eligibility." },
  { id: "meeting", label: "Plan meeting", count: 3, description: "Drafting plan; final meeting on the books." },
  { id: "active", label: "Plan active", count: 28, description: "Annual reviews on the horizon." },
];

export const sparklineSeven: number[] = [3, 5, 4, 7, 6, 9, 8];
