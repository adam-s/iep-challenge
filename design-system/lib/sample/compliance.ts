// District compliance sample data — buildings (rows) × regulatory obligations
// (columns), each cell a 0–100 compliance score, plus a district-level summary.
// Ported from the prototype's admin sample data; fictional, illustrative values.
// Obligation names come from real special-ed regulatory cycles (annual reviews,
// REED/re-evals, progress reports, evaluation timelines, parent notice, FERPA
// logs, service-minute fidelity, transition planning).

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
