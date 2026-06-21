// Composer sample data — the plan-editor surfaces. The doc composer is the
// sectioned editor (PLAAFP fully rendered, the rest stubbed); the progress-note
// composer is a set of per-goal short notes grounded in real probe data.
// Plain-language is canonical; the §-citation is an expand-to-read disclosure.

export type SectionStatus = "complete" | "in-review" | "draft" | "untouched";

export type ComposerSection = {
  id: string;
  label: string; // plain-language section name
  legalAlias?: string; // "PLAAFP", "Prior Written Notice" — muted aside only
  status: SectionStatus;
  summary: string; // one-line state of the section
  citation?: { title: string; body: string };
  // Where the rail link goes — a built surface, or a same-page anchor.
  href?: string;
};

export const composerStudent = {
  shortName: "Alex R.",
  fullName: "Alex Rivera",
  caseNumber: "CM-26-0114",
  grade: "Grade 3",
  setting: "Resource room",
  planStatus: "Draft · annual revision",
  planEffective: "September 4 · 8:00 am",
  draftSince: "May 12 · 9:00 am",
  autosavedAgo: "May 28 · 3:30 pm",
};

export const planSections: ComposerSection[] = [
  {
    id: "where-they-are",
    label: "Where Alex is today",
    legalAlias: "Present levels",
    status: "draft",
    summary: "Reading levels updated this morning · 2 paragraphs to review",
    href: "#where-they-are",
    citation: {
      title: "34 CFR § 300.320(a)(1)",
      body:
        "A statement of the child's present levels of academic achievement and functional performance, including how the child's disability affects the child's involvement and progress in the general education curriculum.",
    },
  },
  {
    id: "what-we-aim-for",
    label: "Annual goals",
    legalAlias: "Measurable annual goals",
    status: "in-review",
    summary: "4 goals · 1 awaiting team feedback",
    href: "/composer/goal",
  },
  {
    id: "what-we-give",
    label: "Support and services",
    legalAlias: "Special education and related services",
    status: "complete",
    summary: "4 services · 240 min/week resource room",
    href: "#what-we-give",
  },
  {
    id: "accommodations",
    label: "Accommodations in the regular classroom",
    legalAlias: "Supplementary aids",
    status: "complete",
    summary: "5 accommodations · 1 modification",
    href: "#accommodations",
  },
  {
    id: "lre",
    label: "Time outside the regular classroom",
    legalAlias: "Least restrictive environment",
    status: "complete",
    summary: "20% pull-out · the rest in general ed",
    href: "#lre",
    citation: {
      title: "34 CFR § 300.114(a)(2)(i)",
      body:
        "To the maximum extent appropriate, children with disabilities are educated with children who are nondisabled.",
    },
  },
  {
    id: "transition",
    label: "Looking ahead",
    legalAlias: "Transition planning",
    status: "untouched",
    summary: "Not yet required — Alex turns 14 next year",
    href: "#transition",
  },
  {
    id: "notice",
    label: "What we're telling the family in writing",
    legalAlias: "Prior written notice",
    status: "draft",
    summary: "Drafted from this meeting · ready for review",
    href: "/composer/progress-note",
    citation: {
      title: "34 CFR § 300.503",
      body:
        "Written notice must be given to the parents of a child with a disability a reasonable time before the public agency proposes or refuses to initiate or change the identification, evaluation, or educational placement of the child, or the provision of a free appropriate public education to the child.",
    },
  },
];

// PLAAFP draft — the section rendered fully on the composer index.
export type PlaafpField = {
  id: string;
  label: string;
  paragraph: string;
  sources: string[];
};

export const plaafpFields: PlaafpField[] = [
  {
    id: "reading",
    label: "Reading and writing",
    paragraph:
      "Alex reads short third-grade passages aloud at 62 words a minute, up from 48 at the start of the year, with 95% accuracy on familiar texts. He is still working on multi-syllable words. His written sentences carry his ideas; conventional spelling lags by about a year.",
    sources: ["AIMSweb weekly probes", "Mr. M.'s running record", "Monthly writing sample"],
  },
  {
    id: "math",
    label: "Math",
    paragraph:
      "Alex solves single-digit addition and subtraction fluently. Multi-step word problems are harder; he benefits from rereading the prompt aloud and from working with a partner. Computation probes are paused pending next week's curriculum change.",
    sources: ["Pre-curriculum baseline", "Classroom unit assessments"],
  },
  {
    id: "language",
    label: "Speaking and listening",
    paragraph:
      "Alex's spontaneous speech is intelligible to unfamiliar listeners. Articulation of /r/ and /th/ remains in development; the monthly speech check-ins track steady progress.",
    sources: ["Speech-language monthly probe", "Classroom observation"],
  },
  {
    id: "social-emotional",
    label: "Social, emotional, behavioral",
    paragraph:
      "Alex is on-task 72% of the time during structured reading instruction, up from 55% in February. He works well one-on-one and in pairs; large-group transitions still take a few extra minutes.",
    sources: ["Daily behavior rating · on-task", "Morning-meeting notes"],
  },
];

export type SectionComment = {
  id: string;
  author: string;
  role: string;
  at: string;
  body: string;
  resolved?: boolean;
};

export const plaafpComments: SectionComment[] = [
  {
    id: "comment-1",
    author: "Lena T.",
    role: "Speech-language",
    at: "May 28 · 9:42 am",
    body:
      "I'd add a sentence about Alex initiating peer conversations — that's been a big change since January.",
  },
  {
    id: "comment-2",
    author: "Mr. M.",
    role: "Third-grade teacher",
    at: "May 27 · 2:14 pm",
    body: "The 72% figure matches what I'm seeing. Good.",
    resolved: true,
  },
];

// Revision history for the section — rendered through the Timeline primitive.
export type Revision = {
  id: string;
  author: string;
  at: string; // short, mono-friendly
  summary: string;
  tone?: "default" | "info" | "ok";
};

export const plaafpRevisions: Revision[] = [
  {
    id: "rev-1",
    author: "Aisha R.",
    at: "May 28 · 8:30 am",
    summary: "Updated reading fluency from 58 to 62 words/min — May 13 probe.",
    tone: "info",
  },
  {
    id: "rev-2",
    author: "Aisha R.",
    at: "May 25 · 4:18 pm",
    summary: "Pulled the language paragraph from Lena's April note.",
  },
  {
    id: "rev-3",
    author: "Lena T.",
    at: "May 25 · 11:02 am",
    summary: "Added /th/ to the speaking-and-listening paragraph.",
  },
  {
    id: "rev-4",
    author: "Mr. M.",
    at: "May 22 · 3:05 pm",
    summary: "Confirmed the on-task percentage against morning-meeting notes.",
    tone: "ok",
  },
];

// Progress notes for the trimester report (the progress-note composer).
export type ProgressNoteStatus = "ai-draft" | "edited" | "confirmed";

export type ProgressNoteDraft = {
  id: string;
  goalArea: string;
  oneLine: string; // headline for the family
  bodyDraft: string; // plain-language draft for the family
  evidence: string; // friendly cite
  status: ProgressNoteStatus;
  generatedAt: string;
  trend?: number[]; // small spark of the underlying probe series
};

export const progressNoteDrafts: ProgressNoteDraft[] = [
  {
    id: "pn-read",
    goalArea: "Reading fluency",
    oneLine: "Alex is reading more confidently than at the start of the year.",
    bodyDraft:
      "On weekly reading probes, Alex has moved from 48 words a minute in February to 62 this week, steady for the last three weeks. We'll keep the same reading support and re-check at the annual meeting.",
    evidence: "12 weekly probes · +1.2 words/min each week",
    status: "ai-draft",
    generatedAt: "today, 7:55 am",
    trend: [48, 50, 51, 53, 54, 56, 57, 58, 59, 60, 61, 62],
  },
  {
    id: "pn-comp",
    goalArea: "Reading comprehension",
    oneLine: "Comprehension is on track.",
    bodyDraft:
      "Alex is answering about 56% of comprehension questions correctly on third-grade passages, up from 38% in February. Wednesday reading group has been the steady setting for this growth.",
    evidence: "6 maze probes · 14 of 25 on the latest",
    status: "ai-draft",
    generatedAt: "today, 7:55 am",
    trend: [38, 41, 44, 47, 52, 56],
  },
  {
    id: "pn-task",
    goalArea: "Staying on task",
    oneLine: "A big jump in focused work time.",
    bodyDraft:
      "During structured reading, Alex is on-task 72% of the time, up from 55% in February. Mr. M. now checks in every ten minutes instead of every five.",
    evidence: "Daily behavior rating · on-task",
    status: "edited",
    generatedAt: "today, 7:55 am",
    trend: [55, 58, 60, 63, 66, 69, 72],
  },
  {
    id: "pn-math",
    goalArea: "Math facts",
    oneLine: "We're between assessment tools right now.",
    bodyDraft:
      "After this spring's curriculum change, math probes are paused. A fresh baseline is scheduled for Monday, and we'll have new data ready for the annual meeting.",
    evidence: "Curriculum-change pause · re-baseline Mon May 19",
    status: "confirmed",
    generatedAt: "today, 7:55 am",
  },
];

export const progressNoteCitation = {
  title: "34 CFR § 300.320(a)(3)",
  body:
    "A description of how the child's progress toward meeting the annual goals will be measured, and when periodic reports on that progress will be provided.",
};
