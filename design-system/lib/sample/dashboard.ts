// Overview-dashboard sample data. Display-ready strings (no date formatting at
// the call site). Ported/adapted from the prototype; fictional fixtures.

export const kpis = {
  activeCaseload: 24,
  draftsInFlight: 6,
  overdueItems: 3,
  complianceRate: 96,
  newReferrals: 4,
};

export const evaluationsSeven = [3, 4, 2, 5, 4, 6, 5];

export const upcomingDeadlines = [
  { id: "alex-r", shortName: "Alex R.", label: "Annual review", planType: "IEP", day: "May 16 · 5:00 pm" },
  { id: "theo-b", shortName: "Theo B.", label: "Re-eval consent due", planType: "IEP", day: "May 19 · 9:00 am" },
  { id: "maria-s", shortName: "Maria S.", label: "Notice to family", planType: "IEP", day: "May 22 · 3:00 pm" },
  { id: "kai-w", shortName: "Kai W.", label: "Transition plan", planType: "IEP", day: "June 2 · 10:00 am" },
  { id: "rae-l", shortName: "Rae L.", label: "Progress report", planType: "504", day: "June 6 · 2:00 pm" },
];

export const activity = [
  { id: "a-1", when: "May 28 · 9:02 am", actorInitials: "AR", verb: "signed", object: "Alex R.'s annual plan", context: "team signature 3 of 4" },
  { id: "a-2", when: "May 28 · 8:47 am", actorInitials: "LT", verb: "logged", object: "speech minutes", context: "Maria S. · 30 min" },
  { id: "a-3", when: "May 27 · 4:30 pm", actorInitials: "MJ", verb: "drafted", object: "notice to family", context: "Jordan P." },
  { id: "a-4", when: "May 27 · 1:15 pm", actorInitials: "DP", verb: "completed", object: "FBA observation", context: "Jordan P." },
  { id: "a-5", when: "May 25 · 11:00 am", actorInitials: "AR", verb: "ran", object: "CBM-R probes", context: "3 students" },
  { id: "a-6", when: "May 25 · 3:40 pm", actorInitials: "PC", verb: "scheduled", object: "eligibility meeting", context: "Noah C." },
];
