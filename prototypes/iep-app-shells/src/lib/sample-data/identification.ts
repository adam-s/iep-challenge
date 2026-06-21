// Identification & lighter-plan sample data — the surfaces that sit
// upstream of the IEP composer. The referral pipeline tracks students
// from initial concern through eligibility. The eligibility decision
// page captures the three required findings. The 504 plan is the
// general-ed cousin of an IEP — accommodations only, simpler shape.

export type ReferralStage =
  | "referred"
  | "screened"
  | "evaluated"
  | "decision"
  | "plan-started";

export type ReferralCandidate = {
  id: string;
  shortName: string;
  grade: string;
  building: string;
  stage: ReferralStage;
  daysInStage: number;
  daysAllowedInStage: number;
  source: string; // teacher / family / MTSS / outside provider
  concernArea: string;
  nextStep: string;
  owner: string;
};

export const referralPipeline: ReferralCandidate[] = [
  {
    id: "p-1",
    shortName: "Eli W.",
    grade: "Grade 2",
    building: "Lincoln Elementary",
    stage: "referred",
    daysInStage: 3,
    daysAllowedInStage: 10,
    source: "Tier-2 reading team",
    concernArea: "Reading fluency · phonemic awareness",
    nextStep: "Acknowledge to family; schedule MTSS data review",
    owner: "Aisha R.",
  },
  {
    id: "p-2",
    shortName: "Sofia M.",
    grade: "Grade 4",
    building: "Washington Elementary",
    stage: "referred",
    daysInStage: 7,
    daysAllowedInStage: 10,
    source: "Family request",
    concernArea: "Math problem-solving",
    nextStep: "Acknowledge in writing · response due Mon",
    owner: "S. Choi",
  },
  {
    id: "p-3",
    shortName: "Andre B.",
    grade: "Grade 1",
    building: "Lincoln Elementary",
    stage: "screened",
    daysInStage: 12,
    daysAllowedInStage: 20,
    source: "Tier-2 reading team",
    concernArea: "Decoding · letter-sound knowledge",
    nextStep: "Convene REED meeting next week",
    owner: "Aisha R.",
  },
  {
    id: "p-4",
    shortName: "Priya R.",
    grade: "Grade 6",
    building: "Madison Middle",
    stage: "evaluated",
    daysInStage: 22,
    daysAllowedInStage: 30,
    source: "Family + teacher",
    concernArea: "Anxiety + attendance",
    nextStep: "Final write-up · Dr. Park",
    owner: "Dr. Park",
  },
  {
    id: "p-5",
    shortName: "Olu K.",
    grade: "Grade 10",
    building: "Jefferson High",
    stage: "evaluated",
    daysInStage: 41,
    daysAllowedInStage: 45,
    source: "Self + family",
    concernArea: "Executive function · transition planning",
    nextStep: "Cognitive battery scheduled Tue",
    owner: "Dr. Park",
  },
  {
    id: "p-6",
    shortName: "Theo B.",
    grade: "Grade 2",
    building: "Lincoln Elementary",
    stage: "decision",
    daysInStage: 4,
    daysAllowedInStage: 14,
    source: "Tier-2 behavior team",
    concernArea: "Attention · OHI suspected",
    nextStep: "Eligibility meeting · Thu",
    owner: "Team",
  },
  {
    id: "p-7",
    shortName: "Rae L.",
    grade: "Grade 4",
    building: "Lincoln Elementary",
    stage: "plan-started",
    daysInStage: 2,
    daysAllowedInStage: 30,
    source: "Counselor referral",
    concernArea: "Anxiety · testing accommodations",
    nextStep: "504 draft on review · sign Thu",
    owner: "S. Choi",
  },
];

export const referralCounts = {
  referred: referralPipeline.filter((p) => p.stage === "referred").length,
  screened: referralPipeline.filter((p) => p.stage === "screened").length,
  evaluated: referralPipeline.filter((p) => p.stage === "evaluated").length,
  decision: referralPipeline.filter((p) => p.stage === "decision").length,
  planStarted: referralPipeline.filter((p) => p.stage === "plan-started").length,
};

// Eligibility decision data — three required findings (category /
// educational impact / need for specialized instruction). Each has an
// answer (yes / no / unknown) and a short evidence summary.

export type EligibilityFinding = {
  id: string;
  number: 1 | 2 | 3;
  label: string;
  question: string;
  answer: "yes" | "no" | "unknown";
  evidence: string[];
  citation: { title: string; body: string };
};

export const eligibilityStudent = {
  shortName: "Theo B.",
  fullName: "Theo Barlow",
  grade: "Grade 2",
  caseNumber: "CM-26-0079",
  building: "Lincoln Elementary",
  meeting: "Thursday, May 22 · Conference room B",
};

export const eligibilityFindings: EligibilityFinding[] = [
  {
    id: "f-1",
    number: 1,
    label: "A disability is present",
    question:
      "Does Theo meet the criteria for one of the named disability categories?",
    answer: "yes",
    evidence: [
      "Cognitive + achievement battery (May 6) shows a profile consistent with Other Health Impairment.",
      "Outside pediatric documentation of attention-related diagnosis on file.",
      "Team consensus reached at evaluation review.",
    ],
    citation: {
      title: "34 CFR § 300.8(c) — Definitions of categories",
      body:
        "As used in this part, the definition of the term 'child with a disability' includes a child with one of the named disabilities…",
    },
  },
  {
    id: "f-2",
    number: 2,
    label: "It affects Theo's education",
    question:
      "Does the disability adversely affect Theo's educational performance?",
    answer: "yes",
    evidence: [
      "Below-grade reading and writing on classroom-based and standardised measures.",
      "Difficulty sustaining attention in general-ed settings; impact across math and reading.",
      "Mr. M's observations corroborate the test profile.",
    ],
    citation: {
      title: "34 CFR § 300.8(a)(1) — Adverse effect",
      body:
        "Child with a disability means a child evaluated… who, by reason thereof, needs special education and related services.",
    },
  },
  {
    id: "f-3",
    number: 3,
    label: "He needs specialised instruction",
    question:
      "Does Theo need specially designed instruction to make adequate progress?",
    answer: "yes",
    evidence: [
      "Tier-2 supplemental instruction over two cycles did not close the gap.",
      "Reading specialist recommends explicit, systematic instruction adapted to need.",
      "Tier-2 supports continued without specialised instruction would not be sufficient.",
    ],
    citation: {
      title: "34 CFR § 300.39(b)(3) — Specially designed instruction",
      body:
        "Specially designed instruction means adapting, as appropriate to the needs of an eligible child… the content, methodology, or delivery of instruction to address the unique needs of the child…",
    },
  },
];

// 504 plan — accommodations-only.
export type Section504Accommodation = {
  id: string;
  label: string;
  where: string;
  detail: string;
};

export const section504Plan = {
  shortName: "Rae L.",
  fullName: "Rae Lin",
  grade: "Grade 4",
  caseNumber: "CM-26-0207",
  building: "Lincoln Elementary",
  effectiveFrom: "Mar 14, 2026",
  reviewOn: "Mar 14, 2027",
  primaryConcern: "Anxiety affecting test performance and class participation",
  majorLifeActivities: ["Concentrating", "Learning", "Test-taking"],
  accommodations: [
    {
      id: "a-1",
      label: "Extended time on assessments",
      where: "All classroom and standardised assessments",
      detail:
        "Time-and-a-half on tests longer than 20 minutes. Stop-the-clock breaks available on student request.",
    },
    {
      id: "a-2",
      label: "Quiet testing environment",
      where: "All summative assessments",
      detail:
        "Move to library or counselor's office. Up to four students; no group passes through during the test.",
    },
    {
      id: "a-3",
      label: "Check-in before high-stakes moments",
      where: "Counselor's office",
      detail:
        "Five-minute pre-test check-in available. Rae initiates by handing the desk card to the teacher.",
    },
    {
      id: "a-4",
      label: "Alternative to oral presentations",
      where: "Whole-class participation",
      detail:
        "Option to record and submit, or to present to the teacher one-on-one for the same credit.",
    },
  ] satisfies Section504Accommodation[],
  reviewNotes:
    "Plan revisited annually. Family or any teacher may request an interim review at any time. If accommodations stop being effective or new needs emerge, the team will consider whether a special-education referral is appropriate.",
};
