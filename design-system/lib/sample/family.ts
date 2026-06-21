// Family-lens sample data — the same student the teacher catalog talks about
// in CBM-R / ARD / OBL-# terms, re-told in plain language for the family.
// The three-tier taxonomy is load-bearing here: chrome, headings, labels, and
// buttons stay conversational; verbatim regulation text lives ONLY inside the
// `citation` objects, which surface under an expand-to-read Accordion. Acronyms
// (IEP, PWN) are expanded on first use. Person-first, warm, calm.

import type { DeadlineTone } from "@/components/ui/deadline-pill";

// ── Child header ───────────────────────────────────────────────────────────

export const familyChild = {
  shortName: "Alex",
  fullName: "Alex Rivera",
  initials: "AR",
  grade: "Third grade",
  school: "Lincoln Elementary",
  parentShortName: "Elena",
  caseManagerShortName: "Aisha",
  caseManagerFull: "Aisha Roberts",
  caseManagerRole: "Special-education case manager",
  // First-use expansion of IEP — Individualized Education Program.
  planSummary:
    "Alex has a learning plan — schools call it an IEP, short for Individualized Education Program — that gives him extra reading and math support during the school day.",
  planEffectiveDate: "September 4, 2025",
  planAnnualReview: "June 12, 2026",
};

// ── Plain-language goal summaries ────────────────────────────────────────────

export type GoalProgress = "on-track" | "watching" | "adjusting" | "starting";

export type PlainGoal = {
  id: string;
  area: string; // "Reading", "Comprehension", …
  oneLine: string; // plain-language summary of the goal
  thisWeek: string; // conversational note on what's happening now
  evidence: string; // friendly progress evidence
  progress: GoalProgress;
};

export const familyGoals: PlainGoal[] = [
  {
    id: "g-read",
    area: "Reading",
    oneLine:
      "Read short third-grade passages out loud, smoothly and accurately, by the end of the year.",
    thisWeek:
      "Reading practice on Tuesday and Thursday. Aisha tracks how many words Alex reads correctly each week.",
    evidence: "62 words a minute this week, up from 48 in February.",
    progress: "on-track",
  },
  {
    id: "g-comp",
    area: "Comprehension",
    oneLine:
      "Understand what he reads — what happened, who is in the story, and why characters do things.",
    thisWeek: "Wednesday's reading group will work on the “why” questions.",
    evidence: "Answering 56% of comprehension questions correctly.",
    progress: "on-track",
  },
  {
    id: "g-task",
    area: "Staying on task",
    oneLine:
      "Stay focused during reading and math for a full period without an adult reminder.",
    thisWeek:
      "Mr. Mendez is checking in every 10 minutes during math now, instead of every 5.",
    evidence: "Focused 72% of the time, up from 55% in February.",
    progress: "watching",
  },
  {
    id: "g-math",
    area: "Math facts",
    oneLine: "Quickly answer addition and subtraction facts up to 20.",
    thisWeek:
      "We're between practice tools, so there's no new data this week. A fresh check is set for Monday.",
    evidence: "A new starting point is coming after the curriculum change.",
    progress: "starting",
  },
];

// ── Services, in everyday language ───────────────────────────────────────────

export type PlainService = {
  label: string;
  where: string;
  schedule: string;
};

export const familyServices: PlainService[] = [
  {
    label: "Reading and writing support",
    where: "Resource room, with Aisha",
    schedule: "4 days a week · 1 hour each",
  },
  {
    label: "Speech and language check-in",
    where: "With Lena, the speech-language teacher",
    schedule: "Once a month · 20 minutes",
  },
  {
    label: "Accommodations in his regular classroom",
    where: "With Mr. Mendez",
    schedule:
      "Extra time on long writing tasks, quiet seating during reading, and a small-group option for tests.",
  },
];

// ── Disclosures — “why is this in the plan?” ────────────────────────────────
// `plainText` is the friendly preview shown in chrome; `citation` is the
// verbatim regulation slice, which only ever renders inside the disclosure.

export type Disclosure = {
  id: string;
  plainText: string;
  citation: { title: string; body: string };
};

export const familyDisclosures: Disclosure[] = [
  {
    id: "d-iep",
    plainText:
      "The plan itself — what schools call an IEP — is a written promise from the school to provide specific supports and services.",
    citation: {
      title: "Individuals with Disabilities Education Act § 614(d)(1)(A)",
      body: "The term “individualized education program” or “IEP” means a written statement for each child with a disability that is developed, reviewed, and revised in accordance with this section…",
    },
  },
  {
    id: "d-progress",
    plainText:
      "The school must tell you, in writing, how Alex is doing on each goal — at least as often as report cards go home.",
    citation: {
      title: "34 CFR § 300.320(a)(3)",
      body: "A description of how the child's progress toward meeting the annual goals will be measured; and when periodic reports on the progress the child is making toward meeting the annual goals will be provided…",
    },
  },
  {
    id: "d-notice",
    plainText:
      "Before the school changes anything about the plan, it owes you a written heads-up — schools call it prior written notice, or PWN — that explains what's changing and why.",
    citation: {
      title: "34 CFR § 300.503 — Prior notice by the public agency",
      body: "Written notice that meets the requirements of paragraph (b) of this section must be given to the parents of a child with a disability a reasonable time before the public agency proposes to initiate or change… the educational placement of the child…",
    },
  },
];

// ── Consents (permissions) ───────────────────────────────────────────────────
// Each carries plain-language what/why, an optional friendly deadline, and an
// optional `citation` for the expand-to-read disclosure on the consents page.

export type FamilyConsent = {
  id: string;
  // friendly title — no jargon
  title: string;
  // one-line plain ask
  what: string;
  // longer friendly "why"
  why: string;
  // full plain-language body the parent reads ABOVE the signing affordance
  body: string;
  signed: boolean;
  signedAt?: string; // ISO
  signedBy?: string;
  deadline?: string; // friendly text
  deadlineTone?: DeadlineTone;
  citation?: { title: string; body: string };
};

export const familyConsents: FamilyConsent[] = [
  {
    id: "c-reeval",
    title: "Permission to take a fresh look at Alex's needs",
    what: "The team would like to repeat some assessments to make sure the plan still fits.",
    why: "Every three years the school checks whether the supports in the plan are still the right ones. This is called a re-evaluation.",
    body: "With your written permission, the school psychologist, the reading specialist, and the speech-language teacher will each spend some time with Alex over the next few weeks. None of it changes his grade or his schedule. When the assessments are done, we'll meet with you to decide together what — if anything — should change in the plan. You can say no, and Alex's current plan will stay exactly as it is.",
    signed: false,
    deadline: "Sign by May 30",
    deadlineTone: "warning",
    citation: {
      title: "34 CFR § 300.300(c) — Parental consent for reevaluation",
      body: "Subject to paragraph (c)(2) of this section, each public agency must obtain informed parental consent… prior to conducting any reevaluation of a child with a disability.",
    },
  },
  {
    id: "c-records",
    title: "Share records with Alex's new doctor",
    what: "Permission to send Alex's plan and most recent progress note to Dr. Singh's office.",
    why: "Dr. Singh asked for a copy to keep in Alex's medical file.",
    body: "This sends two documents — the current plan and the most recent progress note — directly to Dr. Singh's office, and nowhere else. It stays between the school and the doctor. You can say no, or ask us to send only one of the two.",
    signed: false,
    deadline: "No deadline",
    deadlineTone: "neutral",
    citation: {
      title: "34 CFR § 300.622 — Consent for disclosure",
      body: "Parental consent must be obtained before personally identifiable information is disclosed to parties, other than officials of participating agencies… unless the information is contained in education records and the disclosure is authorized without parental consent under 34 CFR part 99.",
    },
  },
  {
    id: "c-medicaid",
    title: "Medicaid billing — yearly renewal",
    what: "Permission for the school to bill Medicaid for therapy Alex already receives.",
    why: "Some services in the plan can be partly paid by Medicaid.",
    body: "Saying yes doesn't change anything about what Alex gets — it just helps the district keep funding programs like reading support. Saying no also changes nothing about Alex's plan or services.",
    signed: true,
    signedAt: "2025-10-04T15:20:00",
    signedBy: "Elena Rivera",
  },
  {
    id: "c-eval-initial",
    title: "First evaluation (2024)",
    what: "The first set of assessments, signed before Alex started this plan.",
    why: "On file for your records.",
    body: "Signed on file — included here so you have the full history in one place.",
    signed: true,
    signedAt: "2024-08-19T11:00:00",
    signedBy: "Elena Rivera",
  },
];

// ── Next meeting ─────────────────────────────────────────────────────────────

export const familyNextMeeting = {
  id: "m-annual-2026",
  title: "Alex's yearly plan review",
  when: "Friday, June 12 · 2:30 pm",
  where: "Lincoln Elementary, Conference room B — or join online",
  blurb:
    "Most of the meeting is about you — your questions, and what you're seeing at home.",
};

// ── Recent messages ──────────────────────────────────────────────────────────

export type FamilyMessage = {
  id: string;
  fromName: string;
  fromRole: string;
  when: string;
  preview: string;
};

export const familyMessages: FamilyMessage[] = [
  {
    id: "msg-1",
    fromName: "Aisha Roberts",
    fromRole: "Case manager",
    when: "Yesterday, 4:12 pm",
    preview:
      "Hi Elena — sharing the meeting-prep page now. Take a look when you have time and bring any questions. — A",
  },
  {
    id: "msg-2",
    fromName: "Mr. Mendez",
    fromRole: "Third-grade teacher",
    when: "Mon, 8:32 am",
    preview:
      "Quick update — Alex had a great group reading day on Friday. He stayed with the group the whole time.",
  },
];

// ── Meeting-prep: student-voice prompts ──────────────────────────────────────
// Calm prompts that help Alex (and Elena) prepare. Plain-language; the parent-
// rights reminder carries its citation under a disclosure on the page.

export type StudentVoicePrompt = {
  id: string;
  prompt: string; // the question, in the student's frame
  hint: string; // a gentle nudge on how to think about it
};

export const meetingPrepPrompts: StudentVoicePrompt[] = [
  {
    id: "p-proud",
    prompt: "What are you most proud of this year?",
    hint: "It can be anything — a book you finished, a hard day you got through, a friend you helped.",
  },
  {
    id: "p-hard",
    prompt: "What's been the hardest part of school lately?",
    hint: "Naming it helps the grown-ups make it easier. There's no wrong answer.",
  },
  {
    id: "p-help",
    prompt: "What helps you most when the work gets tricky?",
    hint: "A quiet spot? Extra time? Someone reading it with you? Tell them what works.",
  },
  {
    id: "p-want",
    prompt: "Is there something you'd like to get better at next year?",
    hint: "Big or small — reading chapter books, math facts, raising your hand more.",
  },
  {
    id: "p-say",
    prompt: "Is there anything you want the team to know?",
    hint: "You can come to the meeting and say it yourself, or Elena can share it for you.",
  },
];

export const meetingPrepRights = {
  plainText:
    "You can bring anyone you'd like to the meeting — a friend, an advocate, or a translator. You can ask to reschedule, and nothing has to be decided in the room.",
  citation: {
    title: "34 CFR § 300.322 — Parent participation",
    body: "Each public agency must take steps to ensure that one or both of the parents of a child with a disability are present at each IEP Team meeting or are afforded the opportunity to participate…",
  },
};
