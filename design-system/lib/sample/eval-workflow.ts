// Evaluation-workflow fixtures — the three specialist surfaces that sit around
// the IEP composer: the eligibility determination (three findings), the
// re-evaluation scoping worksheet (review existing data → name gaps → consent
// timeline), and the functional behavior assessment (patterns → hypothesis →
// intervention plan). Ported from the prototype's identification + specialist
// sample data and re-typed for the design-system primitives. Fictional, person-
// first, ethics-compliant fixtures — no real student data.

/* ─────────────────────────────────────────────────────────────────────────
   1 · Eligibility — three required findings, one decision.
   ──────────────────────────────────────────────────────────────────────── */

export type FindingAnswer = "yes" | "no" | "unknown";

export type EligibilityFinding = {
  id: string;
  number: 1 | 2 | 3;
  label: string;
  // Short plain-language eyebrow that names the finding in one phrase.
  short: string;
  question: string;
  // The team's default answer (the user can change it on the worksheet).
  answer: FindingAnswer;
  evidence: string[];
  // Statute text lives ONLY inside the expand-to-read disclosure.
  citation: { title: string; body: string };
};

export const eligibilityStudent = {
  shortName: "Theo B.",
  fullName: "Theo Barlow",
  grade: "Grade 2",
  caseNumber: "CM-26-0079",
  building: "Lincoln Elementary",
  meeting: "Thursday, May 22 · Conference room B",
  evaluator: "Dr. Park",
};

export const eligibilityFindings: EligibilityFinding[] = [
  {
    id: "f-1",
    number: 1,
    label: "A disability is present",
    short: "Disability",
    question:
      "Does Theo meet the criteria for one of the named disability categories?",
    answer: "yes",
    evidence: [
      "Cognitive and achievement battery (May 6) shows a profile consistent with Other Health Impairment.",
      "Outside pediatric documentation of an attention-related diagnosis is on file.",
      "Team consensus reached at the evaluation review.",
    ],
    citation: {
      title: "34 CFR § 300.8(c) — Definitions of categories",
      body: "As used in this part, the definition of the term 'child with a disability' includes a child with one of the named disabilities who, by reason thereof, needs special education and related services.",
    },
  },
  {
    id: "f-2",
    number: 2,
    label: "It affects Theo's education",
    short: "Educational need",
    question:
      "Does the disability adversely affect Theo's educational performance?",
    answer: "yes",
    evidence: [
      "Below-grade reading and writing on both classroom-based and standardized measures.",
      "Difficulty sustaining attention in general-education settings, with impact across math and reading.",
      "Mr. M's classroom observations corroborate the test profile.",
    ],
    citation: {
      title: "34 CFR § 300.8(a)(1) — Adverse effect",
      body: "Child with a disability means a child evaluated in accordance with this part who, by reason thereof, needs special education and related services.",
    },
  },
  {
    id: "f-3",
    number: 3,
    label: "He needs specialized instruction",
    short: "Not other factors",
    question:
      "Does Theo need specially designed instruction, and is the need not due to lack of instruction or to language?",
    answer: "yes",
    evidence: [
      "Tier-2 supplemental instruction over two cycles did not close the gap.",
      "The reading specialist recommends explicit, systematic instruction adapted to need.",
      "Appropriate instruction in reading and math has been documented; language is not a determinant factor.",
    ],
    citation: {
      title: "34 CFR § 300.39(b)(3) · § 300.306(b) — Specially designed instruction; determinant factors",
      body: "Specially designed instruction means adapting the content, methodology, or delivery of instruction to address the unique needs of an eligible child. A child must not be determined eligible if the determinant factor is lack of appropriate instruction in reading or math, or limited English proficiency.",
    },
  },
];

// The lifecycle the eligibility determination moves through. Used by StateRibbon.
export const eligibilityLifecycle = {
  steps: [
    { state: "scheduled", label: "Scheduled" },
    { state: "in_meeting", label: "In meeting" },
    { state: "eligible", label: "Eligible", kind: "terminal-success" as const },
  ],
  // Branch states off the happy path the user should know exist.
  branches: ["Not eligible", "More data needed"],
  current: "in_meeting",
  waitingOn: "team agreement on all three findings",
};

/* ─────────────────────────────────────────────────────────────────────────
   2 · Re-evaluation scoping — review existing data, name gaps, consent.
   ──────────────────────────────────────────────────────────────────────── */

export type DataJudgment = "still-valid" | "supplement" | "replace";

export type ExistingDataItem = {
  id: string;
  source: string;
  area: string;
  capturedOn: string;
  by: string;
  judgment: DataJudgment;
  note?: string;
};

export const reedStudent = {
  fullName: "Alex Rivera",
  shortName: "Alex R.",
  lastEvaluation: "Jun 19, 2024",
  nextPlanYear: "Sep 2026",
};

export const reedExistingData: ExistingDataItem[] = [
  {
    id: "ed-1",
    source: "AIMSweb Plus · CBM-R",
    area: "Reading fluency",
    capturedOn: "Weekly · ongoing",
    by: "Aisha R.",
    judgment: "still-valid",
    note: "Trend established across 14 weeks; aim crossed in week 9.",
  },
  {
    id: "ed-2",
    source: "WIAT-4 · Achievement battery",
    area: "Broad academic",
    capturedOn: "Jun 19, 2024",
    by: "Dr. Park",
    judgment: "replace",
    note: "Approaching the three-year mark; replace this cycle.",
  },
  {
    id: "ed-3",
    source: "WISC-V · Cognitive",
    area: "Cognitive ability",
    capturedOn: "Jun 19, 2024",
    by: "Dr. Park",
    judgment: "still-valid",
    note: "Profile remains a good descriptor; no significant events since.",
  },
  {
    id: "ed-4",
    source: "DBR-SIS · on-task",
    area: "Behavior / attention",
    capturedOn: "Daily · 2026 trimester",
    by: "Multiple raters",
    judgment: "supplement",
    note: "Rater agreement is decent; add a two-week structured observation by the school psychologist.",
  },
  {
    id: "ed-5",
    source: "Parent interview · 2024 intake",
    area: "Developmental / family history",
    capturedOn: "Apr 30, 2024",
    by: "Aisha R.",
    judgment: "supplement",
    note: "Update on home routines and supports added since.",
  },
  {
    id: "ed-6",
    source: "Speech-language probe data",
    area: "Articulation",
    capturedOn: "Monthly · ongoing",
    by: "Lena T.",
    judgment: "still-valid",
  },
];

export type DataGap = {
  id: string;
  area: string;
  whatToAssess: string;
  byWhom: string;
  estMinutes: number;
};

export const reedGaps: DataGap[] = [
  {
    id: "gap-1",
    area: "Broad academic achievement",
    whatToAssess: "Re-administer the WIAT-4 (reading, math, written language).",
    byWhom: "Dr. Park · school psychologist",
    estMinutes: 120,
  },
  {
    id: "gap-2",
    area: "Behavior across settings",
    whatToAssess:
      "Two-week structured observation across math, reading, and lunch transitions.",
    byWhom: "Dr. Park · school psychologist",
    estMinutes: 240,
  },
  {
    id: "gap-3",
    area: "Family / home perspective",
    whatToAssess:
      "Updated parent interview — what's working at home, what isn't, what the family wants for next year.",
    byWhom: "Aisha R. · case manager",
    estMinutes: 60,
  },
];

export type ConsentMilestone = {
  id: string;
  kind: "consent" | "window" | "meeting";
  title: string;
  date: string;
  detail: string;
  done: boolean;
};

export const reedTimeline: ConsentMilestone[] = [
  {
    id: "m-1",
    kind: "consent",
    title: "Send the consent request to the family",
    date: "By Mon, May 19",
    detail:
      "Drafted in plain language; appears on the family portal as a short consent request the family can read and sign.",
    done: false,
  },
  {
    id: "m-2",
    kind: "window",
    title: "Evaluation window closes",
    date: "Jul 25, 2026",
    detail: "The 60-day evaluation window starts the day consent is received.",
    done: false,
  },
  {
    id: "m-3",
    kind: "meeting",
    title: "Re-evaluation team meeting",
    date: "Tue, Jul 28",
    detail:
      "The team meets again to read the new data and decide what — if anything — changes in the plan.",
    done: false,
  },
];

export const reedCitation = {
  title: "34 CFR § 300.305(a) — Review of existing evaluation data",
  body: "As part of any reevaluation, the IEP Team and other qualified professionals must review existing evaluation data on the child, including evaluations and information provided by the parents, current classroom-based and local assessments, and observations by teachers and related-services providers. On the basis of that review, the team identifies what additional data, if any, are needed.",
};

/* ─────────────────────────────────────────────────────────────────────────
   3 · Functional behavior assessment — patterns → hypothesis → plan.
   ──────────────────────────────────────────────────────────────────────── */

export type FbaPattern = {
  id: string;
  trigger: string;
  count: number;
  topConsequence: string;
  // Weekly frequency trend for the sparkline (oldest → newest).
  trend: number[];
};

export const fbaStudent = {
  shortName: "Jordan P.",
  fullName: "Jordan Pratt",
  trimesterIncidents: 14,
};

export const fbaPatterns: FbaPattern[] = [
  {
    id: "p-1",
    trigger: "Independent multi-step work (math)",
    count: 7,
    topConsequence: "Adult-given break, then partner work",
    trend: [2, 3, 1, 4, 3, 2, 1],
  },
  {
    id: "p-2",
    trigger: "Unstructured transitions (lunch line)",
    count: 4,
    topConsequence: "Verbal redirect, then structured staging",
    trend: [1, 1, 2, 0, 1, 1, 0],
  },
  {
    id: "p-3",
    trigger: "Mid-block schedule changes",
    count: 3,
    topConsequence: "Visual schedule preview, sensory break offered",
    trend: [0, 1, 1, 0, 1, 0, 1],
  },
];

export type FbaFunction = "escape" | "attention" | "access" | "sensory";

export type FbaHypothesis = {
  function: FbaFunction;
  label: string;
  confidence: "high" | "medium" | "low";
  rationale: string;
};

export const fbaHypothesis: FbaHypothesis = {
  function: "escape",
  label: "Escape a difficult demand",
  confidence: "high",
  rationale:
    "Refusal and elopement consistently arise during independent multi-step demands and lower-structure transitions. Outcomes that reduce the demand (a break, partner work) are followed by faster return-to-task. The pattern holds across days, observers, and content areas.",
};

export const fbaFunctionOptions: { value: FbaFunction; label: string; hint: string }[] = [
  { value: "escape", label: "Escape", hint: "Avoid or end a difficult or aversive demand" },
  { value: "attention", label: "Attention", hint: "Gain adult or peer attention" },
  { value: "access", label: "Access", hint: "Obtain a preferred item or activity" },
  { value: "sensory", label: "Sensory", hint: "Meet an internal sensory need" },
];

export type Replacement = {
  id: string;
  request: string;
  how: string;
  who: string;
};

export const fbaReplacements: Replacement[] = [
  {
    id: "r-1",
    request: "Ask for a two-minute break using the desk card",
    how: "Mr. M models three times a week for two weeks and reinforces use immediately.",
    who: "Mr. M and Aisha R.",
  },
  {
    id: "r-2",
    request: "Ask for partner work when a task feels too long",
    how: "Pre-teach during reading group; pair with a stable peer; fade after four uses.",
    who: "Aisha R.",
  },
];

export type FbaLayer = "antecedent" | "teaching" | "consequence" | "data";

export type FbaIntervention = {
  id: string;
  layer: FbaLayer;
  label: string;
  detail: string;
};

export const fbaPlan: FbaIntervention[] = [
  {
    id: "i-1",
    layer: "antecedent",
    label: "Pre-correct before independent work",
    detail:
      "Mr. M previews the first one or two problems with Jordan and gives a clear stop point ('after #3 we'll check together').",
  },
  {
    id: "i-2",
    layer: "antecedent",
    label: "Visual schedule with change-warnings",
    detail: "Mid-block changes get a two-minute warning and a visual swap on the strip.",
  },
  {
    id: "i-3",
    layer: "teaching",
    label: "Teach and reinforce break-card use",
    detail: "See the replacement behaviors. Two-minute timer; return to task after the break.",
  },
  {
    id: "i-4",
    layer: "consequence",
    label: "Honor every appropriate ask",
    detail:
      "Each correct use of the break card is honored for four weeks. After that, break length is faded.",
  },
  {
    id: "i-5",
    layer: "data",
    label: "Track frequency and replacement use",
    detail: "The daily DBR adds two items: 'used break card' and 'asked for partner work'.",
  },
];

export const fbaLayerMeta: Record<FbaLayer, { label: string; tone: string }> = {
  antecedent: {
    label: "Antecedent",
    tone: "bg-status-info-surface text-status-info-fg border-status-info-border",
  },
  teaching: {
    label: "Teaching",
    tone: "bg-status-ok-surface text-status-ok-fg border-status-ok-border",
  },
  consequence: {
    label: "Consequence",
    tone: "bg-status-warning-surface text-status-warning-fg border-status-warning-border",
  },
  data: {
    label: "Data",
    tone: "bg-secondary text-secondary-foreground border-border",
  },
};

export const fbaCitation = {
  title: "34 CFR § 300.530(f)(1) — Functional behavioral assessment",
  body: "If a determination is made that the conduct was a manifestation of the child's disability, the IEP Team must conduct a functional behavioral assessment (unless one was conducted before the behavior occurred) and implement a behavioral intervention plan for the child.",
};
