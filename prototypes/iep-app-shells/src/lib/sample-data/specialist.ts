// Specialist sample data — three domain-specific workflows. REED
// (Review of Existing Evaluation Data) is the meeting that scopes a
// re-evaluation. FBA (Functional Behavior Assessment) turns the
// behavior log into a function hypothesis and intervention plan.
// Transition planning, starting around age 14, makes the student the
// protagonist of their own path.

export type ExistingDataItem = {
  id: string;
  source: string; // "AIMSweb Plus weekly probes"
  area: string; // "Reading fluency"
  capturedOn: string;
  by: string;
  judgment: "still-valid" | "supplement" | "outdated" | "unknown";
  note?: string;
};

export const reedExistingData: ExistingDataItem[] = [
  {
    id: "ed-1",
    source: "AIMSweb Plus · CBM-R",
    area: "Reading fluency",
    capturedOn: "Weekly · ongoing",
    by: "Aisha R.",
    judgment: "still-valid",
    note: "Trend established across 14 weeks; aim crossed in W9.",
  },
  {
    id: "ed-2",
    source: "WIAT-4 · Achievement battery",
    area: "Broad academic",
    capturedOn: "2024-06-19",
    by: "Dr. Park",
    judgment: "outdated",
    note: "Approaching the three-year mark; replace this cycle.",
  },
  {
    id: "ed-3",
    source: "WISC-V · Cognitive",
    area: "Cognitive ability",
    capturedOn: "2024-06-19",
    by: "Dr. Park",
    judgment: "still-valid",
    note: "Profile remains a good descriptor; no significant injuries or major events.",
  },
  {
    id: "ed-4",
    source: "DBR-SIS · on-task",
    area: "Behavior / attention",
    capturedOn: "Daily · 2026 trimester",
    by: "Multiple raters",
    judgment: "supplement",
    note: "Rater agreement is decent; add a 2-week structured observation by school psych.",
  },
  {
    id: "ed-5",
    source: "Parent interview · 2024 intake",
    area: "Developmental / family history",
    capturedOn: "2024-04-30",
    by: "Aisha R.",
    judgment: "supplement",
    note: "Update on home routines, supports added since.",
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
    byWhom: "Dr. Park (school psychologist)",
    estMinutes: 120,
  },
  {
    id: "gap-2",
    area: "Behavior across settings",
    whatToAssess:
      "Two-week structured observation across math, reading, and lunch transitions.",
    byWhom: "Dr. Park (school psychologist)",
    estMinutes: 240,
  },
  {
    id: "gap-3",
    area: "Family / home perspective",
    whatToAssess:
      "Updated parent interview — what's working at home, what isn't, what the family wants for next year.",
    byWhom: "Aisha R. (case manager)",
    estMinutes: 60,
  },
];

export const reedTimeline = {
  consentDue: "Send consent to family by Mon May 19",
  windowClose: "60-day evaluation window ends Jul 25, 2026",
  nextMeeting: "Re-eval team meeting · Tue Jul 28",
};

// FBA — functional behavior assessment.
export type FbaPattern = {
  id: string;
  trigger: string;
  count: number;
  topConsequence: string;
};

export const fbaPatterns: FbaPattern[] = [
  {
    id: "p-1",
    trigger: "Independent multi-step work (math)",
    count: 7,
    topConsequence: "Adult-given break + partner work",
  },
  {
    id: "p-2",
    trigger: "Unstructured transitions (lunch line)",
    count: 4,
    topConsequence: "Verbal redirect + structured staging",
  },
  {
    id: "p-3",
    trigger: "Mid-block schedule changes",
    count: 3,
    topConsequence: "Visual schedule preview + sensory break offered",
  },
];

export type FbaHypothesis = {
  function: "escape" | "attention" | "access" | "sensory";
  label: string;
  confidence: "high" | "medium" | "low";
  rationale: string;
};

export const fbaHypothesis: FbaHypothesis = {
  function: "escape",
  label: "Escape demand",
  confidence: "high",
  rationale:
    "Refusal and elopement behaviors consistently arise during independent multi-step demands and lower-structure transitions. Outcomes that reduce the demand (break, partner work) are followed by faster return-to-task. Behavior occurs across days, observers, and content areas.",
};

export type Replacement = {
  id: string;
  request: string; // the replacement behavior we want to teach
  how: string;
  who: string;
};

export const fbaReplacements: Replacement[] = [
  {
    id: "r-1",
    request: "Ask for a 2-minute break using the desk card",
    how: "Mr. M. models 3×/week for two weeks; reinforces use immediately.",
    who: "Mr. M. + Aisha R.",
  },
  {
    id: "r-2",
    request: "Ask for partner work when a task feels too long",
    how: "Pre-teach during reading group; pair with a stable peer; fade after four uses.",
    who: "Aisha R.",
  },
];

export type FbaIntervention = {
  id: string;
  layer: "antecedent" | "teaching" | "consequence" | "data";
  label: string;
  detail: string;
};

export const fbaPlan: FbaIntervention[] = [
  {
    id: "i-1",
    layer: "antecedent",
    label: "Pre-correct before independent work",
    detail:
      "Mr. M. previews the first 1–2 problems with Alex; gives a clear stop point ('after #3 we'll check together').",
  },
  {
    id: "i-2",
    layer: "antecedent",
    label: "Visual schedule with change-warnings",
    detail:
      "Mid-block changes get a 2-minute warning + a visual swap on the strip.",
  },
  {
    id: "i-3",
    layer: "teaching",
    label: "Teach + reinforce break-card use",
    detail: "See replacement behaviors. Two-minute timer. Return after the break.",
  },
  {
    id: "i-4",
    layer: "consequence",
    label: "Honor every appropriate ask",
    detail:
      "Each correct use of the break card is honored for 4 weeks. After that, break length is faded.",
  },
  {
    id: "i-5",
    layer: "data",
    label: "Track frequency + replacement use",
    detail: "Daily DBR adds two items: 'used break card' and 'asked for partner work'.",
  },
];

// Transition planning — student voice.
export type TransitionAnswer = {
  id: string;
  prompt: string;
  byStudent: string;
  followUp?: string;
};

export const transitionStudent = {
  shortName: "Maya O.",
  fullName: "Maya Osei",
  age: 15,
  grade: "Grade 9",
  setting: "Jefferson High · general ed + resource room",
  caseManagerShortName: "Sam",
  meetingDate: "Friday, May 23",
};

export const transitionAnswers: TransitionAnswer[] = [
  {
    id: "t-1",
    prompt: "What do you want to be doing five years from now?",
    byStudent:
      "Studying graphic design or working at a print shop. I like making things you can hold.",
  },
  {
    id: "t-2",
    prompt: "What do you want to do right after high school?",
    byStudent: "Community college, two years. Then transfer if I like it.",
    followUp:
      "Sam: We'll add a college-visit goal and connect with the disability services office at the local CC this summer.",
  },
  {
    id: "t-3",
    prompt: "Where do you want to live?",
    byStudent: "With my family for a while. Maybe a roommate later.",
  },
  {
    id: "t-4",
    prompt: "What helps you do your best work?",
    byStudent:
      "Knowing exactly what's due and when. A quiet room to start. Headphones.",
  },
  {
    id: "t-5",
    prompt: "What gets in your way?",
    byStudent:
      "Long instructions when I'm tired. Lots of people talking at once.",
  },
];

export type TransitionDomain = {
  key: "employment" | "education" | "independent-living" | "community";
  label: string;
  blurb: string;
  goal: string;
  service: string;
  agency: string;
};

export const transitionDomains: TransitionDomain[] = [
  {
    key: "employment",
    label: "Work",
    blurb: "What Maya wants to do for a living, and how we get her there.",
    goal:
      "By the end of grade 11, Maya will complete a 60-hour summer internship in a print or graphic-design setting.",
    service: "Career exploration block + work-experience program (junior year)",
    agency: "Maple Workforce — youth employment liaison",
  },
  {
    key: "education",
    label: "More school",
    blurb: "What kind of training or schooling comes next.",
    goal:
      "By the end of grade 12, Maya will tour two community colleges and complete one application with accommodations documented.",
    service: "College & career counseling · monthly check-ins",
    agency: "Local CC disability services office",
  },
  {
    key: "independent-living",
    label: "Life skills",
    blurb: "Money, transit, cooking, scheduling — life on her own.",
    goal:
      "By the end of grade 11, Maya will ride the city bus to and from a chosen destination independently three times.",
    service: "Independent-living block · once a week",
    agency: "—",
  },
  {
    key: "community",
    label: "Community + recreation",
    blurb: "Connection beyond school.",
    goal:
      "By the end of grade 10, Maya will join one art-related community group and attend at least four sessions.",
    service: "Family + counselor support to identify groups",
    agency: "City rec — Saturday studios",
  },
];

export const transitionCourseOfStudy = [
  { grade: "9 · this year", focus: "Foundations · keyboarding · intro to design" },
  { grade: "10", focus: "Design 1 + algebra · career exploration block" },
  { grade: "11", focus: "Design 2 + work-experience program (summer internship)" },
  { grade: "12", focus: "Senior portfolio · college applications + transition fair" },
];
