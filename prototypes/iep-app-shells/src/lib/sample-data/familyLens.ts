// Family-lens data — same student, very different language. The teacher
// catalog talks about CBM-R, ARDs, OBL-#s. The family lens converts each
// of these to plain English on first read, with an optional "show me the
// regulation" disclosure that surfaces the verbatim citation in
// regulation-citation tone. Acronyms expand on first use.
//
// Every summary here passes the three-tier taxonomy: chrome and labels
// are plain-language; verbatim regulation text lives only in the
// disclosure object beneath each section.

export type PlainGoalSummary = {
  id: string;
  area: string; // "Reading", "Math", "Speaking & listening"
  oneLine: string; // plain-language summary
  thisWeek: string; // what's happening this week, conversational
  progress: "on-track" | "drifting" | "off-track" | "starting";
  evidence: string; // friendly cite (e.g. "62 words a minute, up from 48")
};

export const familyChildSummary = {
  studentShortName: "Alex",
  fullName: "Alex Rivera",
  grade: "Third grade",
  school: "Lincoln Elementary",
  caseManagerShortName: "Aisha",
  caseManagerFull: "Aisha Roberts",
  caseManagerEmail: "aisha.roberts@district.k12",
  caseManagerRole: "Special-education case manager",
  planSummary:
    "Alex has a learning plan — sometimes called an IEP, or Individualized Education Program — that gives him extra reading and math support during the school day.",
  planEffectiveDate: "September 4, 2025",
  planAnnualReview: "June 12, 2026",
  goals: [
    {
      id: "g-read",
      area: "Reading",
      oneLine:
        "Read short third-grade passages out loud, smoothly and accurately, by the end of the year.",
      thisWeek:
        "Reading practice on Tuesday and Thursday. Aisha is tracking how many words Alex reads correctly each week.",
      progress: "on-track",
      evidence: "62 words a minute this week, up from 48 in February.",
    },
    {
      id: "g-comp",
      area: "Comprehension",
      oneLine:
        "Understand what he reads — what happened, who's in the story, why characters do things.",
      thisWeek: "Reading group on Wednesday will work on the 'why' questions.",
      progress: "on-track",
      evidence: "Answering 56% of comprehension questions correctly.",
    },
    {
      id: "g-task",
      area: "Staying on task",
      oneLine:
        "Stay focused on his work during reading and math — without an adult reminder for the whole period.",
      thisWeek:
        "Mr. M is checking in every 10 minutes during math instead of every 5.",
      progress: "on-track",
      evidence: "Focused 72% of the time, up from 55% in February.",
    },
    {
      id: "g-math",
      area: "Math facts",
      oneLine: "Quickly answer addition and subtraction facts up to 20.",
      thisWeek:
        "We're between assessment tools — no new data this week. Fresh check next Monday.",
      progress: "starting",
      evidence: "Re-baseline coming after the curriculum change.",
    },
  ] satisfies PlainGoalSummary[],
  servicesPlainLanguage: [
    {
      label: "Reading and writing support",
      where: "Resource room with Aisha",
      schedule: "4 days a week, 1 hour each",
    },
    {
      label: "Speech-language check-in",
      where: "Speech-language teacher Lena's office",
      schedule: "Once a month, 20 minutes",
    },
    {
      label: "Accommodations in his regular classroom",
      where: "With Mr. M.",
      schedule:
        "Extra time on long writing tasks, quiet seating during reading, and a small-group option for tests.",
    },
  ],
};

// Disclosure cards — the verbatim regulation text we DON'T put in
// chrome. Each is paired with a friendly preview. These render under a
// "Why is this in the plan?" toggle on the family page.
export type FamilyDisclosure = {
  id: string;
  preview: string; // friendly
  citation: {
    title: string; // "Individuals with Disabilities Education Act § 614(d)"
    body: string; // a short verbatim slice
  };
};

export const familyDisclosures: FamilyDisclosure[] = [
  {
    id: "d-iep",
    preview:
      "The plan itself — what schools call an IEP — is a written commitment from the school to provide specific supports and services.",
    citation: {
      title: "Individuals with Disabilities Education Act § 614(d)(1)(A)",
      body:
        "The term 'individualized education program' or 'IEP' means a written statement for each child with a disability that is developed, reviewed, and revised in accordance with this section…",
    },
  },
  {
    id: "d-progress",
    preview:
      "The school is required to tell you, in writing, how Alex is progressing on each goal — at least as often as report cards are sent home.",
    citation: {
      title: "34 CFR § 300.320(a)(3)",
      body:
        "A description of how the child's progress toward meeting the annual goals will be measured; and when periodic reports on the progress the child is making toward meeting the annual goals will be provided…",
    },
  },
];

// Consent inbox items — pending and signed. Each pending item shows
// what's being asked, in plain language, with a deadline clock and a
// "Read & sign" CTA. Signed items collapse into a short history.

export type FamilyConsent = {
  id: string;
  kind: "evaluate" | "re-evaluate" | "placement" | "records" | "medicaid";
  title: string; // friendly
  oneLine: string; // plain-language ask
  body: string; // longer friendly explanation
  signed: boolean;
  signedAt?: string; // ISO if signed
  signedBy?: string;
  deadline?: string; // friendly
  citation?: { title: string; body: string };
};

export const familyConsents: FamilyConsent[] = [
  {
    id: "c-reeval",
    kind: "re-evaluate",
    title: "Permission to re-look at Alex's needs",
    oneLine:
      "The team would like to re-do some assessments to make sure the plan still fits.",
    body:
      "Every three years, the school checks whether the supports in the plan are still the right ones. This is called a re-evaluation. With your written permission, the school's psychologist, reading specialist, and speech-language teacher will each spend some time with Alex. None of it changes his grade or schedule. After the testing, we meet with you to decide what — if anything — should change in the plan.",
    signed: false,
    deadline: "Please sign by May 30",
    citation: {
      title: "34 CFR § 300.300 — Parental consent",
      body:
        "The public agency must obtain informed consent from the parent of the child before conducting an initial evaluation or any reevaluation of a child with a disability…",
    },
  },
  {
    id: "c-records",
    kind: "records",
    title: "Share records with the new pediatrician",
    oneLine:
      "Permission to send Alex's plan and most-recent progress note to Dr. Singh's office.",
    body:
      "Dr. Singh asked for a copy of the plan and the most recent progress note to keep in Alex's medical file. This stays between the school and the doctor's office.",
    signed: false,
    deadline: "Open — no deadline",
  },
  {
    id: "c-medicaid",
    kind: "medicaid",
    title: "Medicaid billing — yearly renewal",
    oneLine:
      "Permission for the school to bill Medicaid for therapy services Alex already receives.",
    body:
      "Some services in Alex's plan can be partly paid by Medicaid. Saying yes doesn't change anything about what Alex gets — it just helps the district keep funding programs like reading support. You can say no, and nothing about Alex's plan will change.",
    signed: true,
    signedAt: "2025-10-04T15:20:00",
    signedBy: "Elena Rivera",
  },
  {
    id: "c-eval-initial",
    kind: "evaluate",
    title: "Initial evaluation (2024)",
    oneLine: "The first set of assessments, signed before Alex started this plan.",
    body: "Signed on file — included for your records.",
    signed: true,
    signedAt: "2024-08-19T11:00:00",
    signedBy: "Elena Rivera",
  },
];

// Meeting prep — what the family reads the night before a meeting. The
// purpose, the people, the agenda, decisions on the table, suggested
// questions, and a "what if I can't make it" affordance.

export type FamilyMeeting = {
  id: string;
  title: string; // friendly title, no jargon
  purpose: string; // plain-language reason
  when: string; // friendly date+time
  whenIso: string;
  where: string; // room + virtual link option
  whoAttending: Array<{
    name: string;
    role: string; // plain-language
    initials: string;
  }>;
  agenda: Array<{
    label: string;
    minutes: number;
    note: string;
  }>;
  decisionsOnTheTable: string[];
  suggestedQuestions: string[];
  preReadDocuments: Array<{
    label: string;
    summary: string;
  }>;
  rightsReminder: string;
  citation?: { title: string; body: string };
};

export const familyMeetings: FamilyMeeting[] = [
  {
    id: "m-annual-2026",
    title: "Alex's annual plan review",
    purpose:
      "Once a year, the team and you look at how Alex is doing and decide whether the plan needs to change for next year. Most of this meeting is about you — your questions, what you're seeing at home, what's working.",
    when: "Friday, June 12 at 2:30 pm",
    whenIso: "2026-06-12T14:30:00",
    where:
      "Lincoln Elementary, Conference room B. Joining online by video is also fine — link below.",
    whoAttending: [
      { name: "Aisha Roberts", role: "Alex's special-education case manager", initials: "AR" },
      { name: "Mr. M.", role: "Third-grade teacher", initials: "MM" },
      { name: "Lena Torres", role: "Speech-language teacher", initials: "LT" },
      { name: "Dr. Park", role: "School psychologist", initials: "DP" },
      { name: "Building principal (optional)", role: "School leadership", initials: "BP" },
    ],
    agenda: [
      {
        label: "Welcome — what you're seeing at home",
        minutes: 10,
        note: "Aisha will ask you to share first. There's no wrong answer.",
      },
      {
        label: "How Alex is doing on each goal",
        minutes: 20,
        note: "Each teacher will share data and stories from this year.",
      },
      {
        label: "What might change next year",
        minutes: 20,
        note:
          "We'll talk about whether to keep the same supports, add anything, or step anything back.",
      },
      {
        label: "Your questions",
        minutes: 10,
        note: "Time set aside — bring anything that's on your mind.",
      },
    ],
    decisionsOnTheTable: [
      "Whether reading support continues at the same hours next year, or goes up or down.",
      "Whether the speech-language check-ins continue monthly, or become quarterly.",
      "Any new accommodations in the regular classroom — for example, audiobook access.",
    ],
    suggestedQuestions: [
      "What is Alex most proud of this year?",
      "What's the one thing the team most wants to work on next year?",
      "Are there things I can do at home that would help most?",
      "What happens if we want to change something later in the year?",
    ],
    preReadDocuments: [
      {
        label: "Quarterly progress note (May)",
        summary:
          "A two-page note from each teacher. The reading and behavior pages will probably be the most useful.",
      },
      {
        label: "Last year's plan (for comparison)",
        summary:
          "What the team agreed to last June. Helpful to compare against what's being proposed.",
      },
    ],
    rightsReminder:
      "You can bring anyone you'd like to the meeting — a friend, an advocate, a translator. You can also ask to reschedule. Nothing has to be decided in this meeting.",
    citation: {
      title: "34 CFR § 300.322 — Parent participation",
      body:
        "Each public agency must take steps to ensure that one or both of the parents of a child with a disability are present at each IEP Team meeting or are afforded the opportunity to participate…",
    },
  },
];

export const familyRecentProgress = [
  {
    id: "p-1",
    at: "2026-05-09",
    headline:
      "Alex's reading is the strongest it's been all year — 62 words a minute on a third-grade passage.",
    body:
      "He's been steady for the last three weeks. We're going to keep the same reading support for now and re-check at the annual meeting.",
    fromName: "Aisha (case manager)",
  },
  {
    id: "p-2",
    at: "2026-05-02",
    headline: "Speech check-in went well in April.",
    body:
      "Lena is hearing fewer of the sound substitutions you mentioned. We're moving from weekly check-ins to once a month for the rest of the year.",
    fromName: "Lena (speech-language)",
  },
];

export const familyRecentMessages = [
  {
    id: "msg-1",
    fromName: "Aisha Roberts",
    fromRole: "Case manager",
    at: "Yesterday, 4:12 pm",
    preview:
      "Hi Elena — sending the meeting prep page now. Take a look when you have time and bring any questions. — A",
  },
  {
    id: "msg-2",
    fromName: "Mr. M.",
    fromRole: "Third-grade teacher",
    at: "Mon, 8:32 am",
    preview:
      "Quick update — Alex had a great group reading day on Friday. He stayed with the group the whole time.",
  },
];
