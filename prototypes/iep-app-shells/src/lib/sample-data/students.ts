// Mock student data only. CLAUDE.md ethics — fabricated first name + initial,
// no addresses, no real DOBs (year only). Disability framing is person-first.

export type Student = {
  id: string;
  shortName: string; // e.g. "Alex R."
  grade: "Pre-K" | "K" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8";
  school: string;
  planType: "Plan (IEP)" | "504 plan" | "Evaluation in progress";
  planStatus: "Active" | "Draft" | "Annual review due" | "Re-evaluation due";
  primaryNeed: string;
  caseManagerId: string;
  nextDeadline: { label: string; date: string }; // ISO date
  servicesPerWeekMinutes: number;
};

export const students: Student[] = [
  {
    id: "alex-r",
    shortName: "Alex R.",
    grade: "3",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Annual review due",
    primaryNeed: "Specific learning need · reading",
    caseManagerId: "ar",
    nextDeadline: { label: "Annual plan review", date: "2026-06-12" },
    servicesPerWeekMinutes: 240,
  },
  {
    id: "maria-s",
    shortName: "Maria S.",
    grade: "5",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Active",
    primaryNeed: "Speech-language support",
    caseManagerId: "ar",
    nextDeadline: { label: "Quarterly progress note", date: "2026-05-28" },
    servicesPerWeekMinutes: 90,
  },
  {
    id: "jordan-p",
    shortName: "Jordan P.",
    grade: "2",
    school: "Lincoln Elementary",
    planType: "Evaluation in progress",
    planStatus: "Re-evaluation due",
    primaryNeed: "Behavior · functional assessment pending",
    caseManagerId: "ar",
    nextDeadline: { label: "Functional assessment summary due", date: "2026-05-22" },
    servicesPerWeekMinutes: 0,
  },
  {
    id: "rae-l",
    shortName: "Rae L.",
    grade: "4",
    school: "Lincoln Elementary",
    planType: "504 plan",
    planStatus: "Active",
    primaryNeed: "Anxiety · testing accommodations",
    caseManagerId: "ar",
    nextDeadline: { label: "Plan annual check-in", date: "2026-09-04" },
    servicesPerWeekMinutes: 0,
  },
  {
    id: "noah-c",
    shortName: "Noah C.",
    grade: "1",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Draft",
    primaryNeed: "Autism support",
    caseManagerId: "ar",
    nextDeadline: { label: "Draft plan to team", date: "2026-05-18" },
    servicesPerWeekMinutes: 450,
  },
  {
    id: "kai-w",
    shortName: "Kai W.",
    grade: "5",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Active",
    primaryNeed: "Visual impairment support",
    caseManagerId: "ar",
    nextDeadline: { label: "Re-evaluation window opens", date: "2026-08-01" },
    servicesPerWeekMinutes: 180,
  },
  {
    id: "ines-d",
    shortName: "Inés D.",
    grade: "3",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Active",
    primaryNeed: "Specific learning need · math",
    caseManagerId: "ar",
    nextDeadline: { label: "Goal review", date: "2026-06-02" },
    servicesPerWeekMinutes: 150,
  },
  {
    id: "theo-b",
    shortName: "Theo B.",
    grade: "2",
    school: "Lincoln Elementary",
    planType: "Plan (IEP)",
    planStatus: "Annual review due",
    primaryNeed: "Other health · attention",
    caseManagerId: "ar",
    nextDeadline: { label: "Schedule annual meeting", date: "2026-05-19" },
    servicesPerWeekMinutes: 120,
  },
];

export function getStudent(id: string): Student | undefined {
  return students.find((s) => s.id === id);
}
