// Composer sample data — three surfaces sharing a vocabulary. The doc
// composer is sectioned (PLAAFP / Goals / Services / etc.); the goal
// builder is one goal with a SMART rubric attached; the progress-note
// composer is a per-goal short note grounded in real probe data.

export type ComposerSection = {
  id: string;
  label: string; // plain-language section name
  legalAlias?: string; // "PLAAFP", "PWN" — shown only as muted aside
  status: "draft" | "in-review" | "complete" | "untouched";
  summary: string; // one-line state of the section
  citation?: { title: string; body: string };
};

export const planSections: ComposerSection[] = [
  {
    id: "where-they-are",
    label: "Where Alex is today",
    legalAlias: "PLAAFP",
    status: "draft",
    summary: "Reading levels updated this morning · 2 paragraphs to review",
    citation: {
      title: "34 CFR § 300.320(a)(1)",
      body:
        "A statement of the child's present levels of academic achievement and functional performance, including how the child's disability affects the child's involvement and progress in the general education curriculum…",
    },
  },
  {
    id: "what-we-aim-for",
    label: "Annual goals",
    legalAlias: "Goals",
    status: "in-review",
    summary: "4 goals · 1 awaiting team feedback",
  },
  {
    id: "what-we-give",
    label: "Support and services",
    legalAlias: "Special education and related services",
    status: "complete",
    summary: "4 services, 240 min/week resource room",
  },
  {
    id: "accommodations",
    label: "Accommodations in the regular classroom",
    legalAlias: "Supplementary aids",
    status: "complete",
    summary: "5 accommodations, 1 modification",
  },
  {
    id: "lre",
    label: "Time outside the regular classroom",
    legalAlias: "LRE",
    status: "complete",
    summary: "20% pull-out · the rest in general ed",
    citation: {
      title: "34 CFR § 300.114(a)(2)(i)",
      body:
        "To the maximum extent appropriate, children with disabilities… are educated with children who are nondisabled…",
    },
  },
  {
    id: "transition",
    label: "Looking ahead",
    legalAlias: "Transition planning",
    status: "untouched",
    summary: "Not yet required — Alex turns 14 next year",
  },
  {
    id: "notice",
    label: "What we're telling the family in writing",
    legalAlias: "Prior Written Notice",
    status: "draft",
    summary: "Drafted from this meeting · ready for review",
    citation: {
      title: "34 CFR § 300.503",
      body:
        "Written notice that meets the requirements of paragraph (b) of this section must be given to the parents of a child with a disability a reasonable time before the public agency proposes or refuses to initiate or change the identification, evaluation, or educational placement of the child or the provision of FAPE to the child…",
    },
  },
];

// PLAAFP draft — the section we'll render fully.
export const plaafpDraft = {
  reading: {
    label: "Reading and writing",
    paragraph:
      "Alex reads short third-grade passages aloud at 62 words a minute, up from 48 at the start of the year, with 95% accuracy on familiar texts. He is still working on multi-syllable words. His written sentences carry his ideas; conventional spelling lags by about a year.",
    sources: ["AIMSweb Plus weekly probes", "Mr. M.'s running record", "Aisha's monthly writing sample"],
  },
  math: {
    label: "Math",
    paragraph:
      "Alex solves single-digit addition and subtraction fluently. Multi-step word problems are harder; he benefits from rereading the prompt aloud and from working with a partner. Math computation probes are paused pending the curriculum change next week.",
    sources: ["Pre-curriculum AIMSweb baseline", "Classroom unit assessments"],
  },
  language: {
    label: "Speaking and listening",
    paragraph:
      "Alex's spontaneous speech is intelligible to unfamiliar listeners. Articulation of /r/ and /th/ remains in development; Lena's monthly check-ins are tracking steady progress.",
    sources: ["Speech-language monthly probe", "Classroom observation"],
  },
  socialEmotional: {
    label: "Social, emotional, behavioral",
    paragraph:
      "Alex is on-task 72% of the time during structured reading instruction, up from 55% in February. He works well one-on-one and in pairs; large-group transitions still take a few extra minutes.",
    sources: ["Daily DBR · on-task", "Mr. M.'s morning meeting notes"],
  },
  comments: [
    {
      id: "comment-1",
      author: "Lena T.",
      role: "Speech-language",
      at: "today, 9:42 am",
      body:
        "I'd add a sentence about Alex initiating peer conversations — that's been a big change since January.",
    },
    {
      id: "comment-2",
      author: "Mr. M.",
      role: "Third-grade teacher",
      at: "yesterday, 2:14 pm",
      body: "The 72% figure matches what I'm seeing. Good.",
    },
  ],
  revisions: [
    {
      id: "rev-1",
      author: "Aisha R.",
      at: "today, 8:30 am",
      summary: "Updated reading WCPM from 58 to 62 — May 13 probe.",
    },
    {
      id: "rev-2",
      author: "Aisha R.",
      at: "Mon, 4:18 pm",
      summary: "Pulled language paragraph from Lena's April note.",
    },
    {
      id: "rev-3",
      author: "Lena T.",
      at: "Mon, 11:02 am",
      summary: "Added /th/ to the language paragraph.",
    },
  ],
};

// SMART rubric — the live grader on the goal builder.
export type SmartCriterion = {
  key: "specific" | "measurable" | "achievable" | "relevant" | "time-bound";
  label: string;
  met: boolean;
  hint: string;
};

export const draftGoal = {
  area: "Reading · oral reading fluency",
  textDraft:
    "By June 2026, given grade-level passages from the third-grade benchmark set, Alex will read 70 words correctly per minute on three consecutive weekly probes.",
  baseline: "48 wpm (February 12, 2026)",
  aim: "70 wpm",
  measurementSource: "AIMSweb Plus · CBM-R",
  cadence: "Weekly",
  smart: [
    {
      key: "specific",
      label: "Specific",
      met: true,
      hint: "Names exactly what Alex will do (read passages) under what conditions (grade-level, benchmark set).",
    },
    {
      key: "measurable",
      label: "Measurable",
      met: true,
      hint: "Words per minute is observable and countable; we have a measurement source.",
    },
    {
      key: "achievable",
      label: "Achievable",
      met: true,
      hint:
        "70 wpm is +22 from the baseline. At the current slope (+1.2 wpm/week) this is reachable by June.",
    },
    {
      key: "relevant",
      label: "Relevant",
      met: true,
      hint: "Reading fluency is the area named in the present-levels statement.",
    },
    {
      key: "time-bound",
      label: "Time-bound",
      met: true,
      hint: "June 2026 deadline; weekly probes give us 14 data points to read the trend.",
    },
  ] satisfies SmartCriterion[],
  variants: [
    {
      label: "Less ambitious — 65 wpm by June",
      reason: "Stays above current trajectory but with safer cushion.",
    },
    {
      label: "More ambitious — 75 wpm by June",
      reason: "Stretch goal; would require an additional reading block.",
    },
    {
      label: "Different unit — passages above grade level at 60 wpm",
      reason: "Shifts the measure toward comprehension under load.",
    },
  ],
};

// Progress notes for the trimester report.
export type ProgressNoteDraft = {
  id: string;
  goalArea: string;
  oneLine: string; // headline
  bodyDraft: string; // AI-generated draft, plain-language for family
  evidence: string; // friendly cite
  status: "ai-draft" | "edited" | "confirmed";
  generatedAt?: string;
};

export const progressNoteDrafts: ProgressNoteDraft[] = [
  {
    id: "pn-read",
    goalArea: "Reading fluency",
    oneLine:
      "Alex is reading more confidently than at the start of the year.",
    bodyDraft:
      "On weekly reading probes, Alex has moved from 48 words a minute in February to 62 this week. He's been steady for the last three weeks. We'll keep the same reading support and re-check at the annual meeting.",
    evidence: "12 weekly probes · slope +1.2 wpm/wk",
    status: "ai-draft",
    generatedAt: "today, 7:55 am",
  },
  {
    id: "pn-comp",
    goalArea: "Reading comprehension",
    oneLine: "Comprehension is on track.",
    bodyDraft:
      "Alex is answering about 56% of comprehension questions correctly on third-grade passages, up from 38% in February. Reading group on Wednesdays has been the steady setting for this growth.",
    evidence: "6 maze probes · 14/25 latest",
    status: "ai-draft",
    generatedAt: "today, 7:55 am",
  },
  {
    id: "pn-task",
    goalArea: "Staying on task",
    oneLine: "Big jump in focused work time.",
    bodyDraft:
      "During structured reading, Alex is on-task 72% of the time, up from 55% in February. Mr. M. is now checking in every 10 minutes instead of every 5.",
    evidence: "Daily direct behavior rating · on-task",
    status: "edited",
    generatedAt: "today, 7:55 am",
  },
  {
    id: "pn-math",
    goalArea: "Math facts",
    oneLine: "We're between assessment tools right now.",
    bodyDraft:
      "After the curriculum change earlier this spring, math probes are paused. A fresh baseline is scheduled for Monday and we'll have new data for the annual meeting.",
    evidence: "Curriculum-change pause · re-baseline Mon May 19",
    status: "confirmed",
    generatedAt: "today, 7:55 am",
  },
];

export const composerStudent = {
  shortName: "Alex R.",
  fullName: "Alex Rivera",
  caseNumber: "CM-26-0114",
  grade: "Grade 3",
  setting: "Resource room",
  serviceTier: "II",
  planStatus: "Draft · annual revision",
  planEffective: "September 4, 2025",
  draftSince: "Tuesday, May 12 · Aisha R.",
};
