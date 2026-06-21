// Activity / audit-feed sample data — the chronological record of what happened
// on a student's plan, and the viewer's own week. Fictional, ethics-compliant,
// person-first. Actor names are reused from the directory (lib/sample/people.ts)
// so a feed row cross-references the same people the rest of the app shows.
//
// Entries are authored newest-first; ActivityFeed groups consecutive entries by
// their `day` field, so the order here IS the order on screen.

import type { ActivityEntry } from "@/components/ui/activity-feed";

/* ───────────────────────────────────────────────────────────────────────────
   Per-student audit trail — keyed by student id (matches lib/sample/records.ts).
   The full life of the plan: notes, inventories, consent, notices, goals,
   eligibility, services, meetings.
   ─────────────────────────────────────────────────────────────────────────── */

const ALEX_ACTIVITY: ActivityEntry[] = [
  {
    id: "alex-a1",
    actor: "Aisha Roberts",
    verb: "added a note to",
    object: "Alex’s plan",
    detail:
      "Confirmed the interpreter is booked for the annual review and noted Elena’s preferred contact time.",
    when: "9:24 am",
    day: "Today",
    tone: "default",
  },
  {
    id: "alex-a2",
    actor: "Sarah Choi",
    verb: "recorded a reading inventory for",
    object: "Alex",
    detail: "May running record came in two levels above benchmark.",
    when: "8:10 am",
    day: "Today",
    tone: "ok",
  },
  {
    id: "alex-a3",
    actor: "Rosa Delgado",
    verb: "logged a speech-language session for",
    object: "Alex",
    detail: "30 of 30 minutes delivered; articulation goal targeted.",
    when: "3:42 pm",
    day: "Yesterday",
    tone: "ok",
  },
  {
    id: "alex-a4",
    actor: "Aisha Roberts",
    verb: "updated the reading-fluency goal on",
    object: "Alex’s plan",
    detail: "Progress moved from 60% to 68% toward the annual target.",
    when: "11:05 am",
    day: "Yesterday",
    tone: "info",
  },
  {
    id: "alex-a5",
    actor: "Aisha Roberts",
    verb: "sent a meeting notice to",
    object: "the Rivera family",
    detail: "Annual review notice delivered to Elena Rivera; interpreter requested.",
    when: "2:18 pm",
    day: "May 19",
    tone: "info",
  },
  {
    id: "alex-a6",
    actor: "Marcus Jensen",
    verb: "shared draft accommodations for",
    object: "Alex",
    detail: "Proposed extended time and a quiet testing space for team review.",
    when: "10:30 am",
    day: "May 19",
    tone: "default",
  },
  {
    id: "alex-a7",
    actor: "Elena Rivera",
    verb: "signed the re-evaluation consent for",
    object: "Alex",
    detail: "Consent returned in the family portal; filed to the plan.",
    when: "4:50 pm",
    day: "May 12",
    tone: "ok",
  },
  {
    id: "alex-a8",
    actor: "Aisha Roberts",
    verb: "drafted the annual-review plan for",
    object: "Alex",
    detail: "Prepared the plan for team review ahead of the May meeting.",
    when: "1:15 pm",
    day: "Apr 28",
    tone: "info",
  },
];

const NOAH_ACTIVITY: ActivityEntry[] = [
  {
    id: "noah-a1",
    actor: "Dr. Priya Chen",
    verb: "determined eligibility for",
    object: "Noah",
    detail:
      "Recorded the eligibility decision for the team; summary attached for the review meeting.",
    when: "10:40 am",
    day: "Today",
    tone: "ok",
  },
  {
    id: "noah-a2",
    actor: "Dr. Priya Chen",
    verb: "completed the psychoeducational evaluation for",
    object: "Noah",
    detail: "Cognitive and achievement battery scored; written-output supports flagged.",
    when: "3:05 pm",
    day: "Yesterday",
    tone: "info",
  },
  {
    id: "noah-a3",
    actor: "Aisha Roberts",
    verb: "scheduled an eligibility review for",
    object: "Noah",
    detail: "Set for Tue, May 26 at 10:30 am with the full team.",
    when: "9:12 am",
    day: "May 20",
    tone: "info",
  },
  {
    id: "noah-a4",
    actor: "Marcus Jensen",
    verb: "trialed a scribe accommodation with",
    object: "Noah",
    detail: "Noted stronger written output during longer tasks with scribe support.",
    when: "1:55 pm",
    day: "May 18",
    tone: "default",
  },
  {
    id: "noah-a5",
    actor: "Elena Rivera",
    verb: "granted consent to evaluate",
    object: "Noah",
    detail: "Initial evaluation consent returned and filed.",
    when: "5:20 pm",
    day: "May 5",
    tone: "ok",
  },
];

const ACTIVITY_BY_STUDENT: Record<string, ActivityEntry[]> = {
  "alex-rivera": ALEX_ACTIVITY,
  "noah-carter": NOAH_ACTIVITY,
};

// Audit trail for a student's plan, newest-first. Empty for students with no
// recorded events yet (the surface shows an EmptyState).
export function getStudentActivity(studentId: string): ActivityEntry[] {
  return ACTIVITY_BY_STUDENT[studentId] ?? [];
}

/* ───────────────────────────────────────────────────────────────────────────
   The viewer's own week — "Your week" on the profile. Same shape; the actor is
   the profile owner (a case manager), so the feed reads as a personal log.
   ─────────────────────────────────────────────────────────────────────────── */

export const VIEWER_ACTIVITY: ActivityEntry[] = [
  {
    id: "me-1",
    actor: "Aisha Roberts",
    verb: "recorded a reading inventory for",
    object: "Alex Rivera",
    detail: "Added the May running record to Alex’s plan.",
    when: "9:24 am",
    day: "Today",
    tone: "ok",
  },
  {
    id: "me-2",
    actor: "Aisha Roberts",
    verb: "left a note on",
    object: "Theo Marsh’s plan",
    detail: "Flagged the behavior log for review with the SPED team.",
    when: "8:05 am",
    day: "Today",
    tone: "default",
  },
  {
    id: "me-3",
    actor: "Aisha Roberts",
    verb: "sent a meeting notice to",
    object: "the Rivera family",
    detail: "Annual review notice delivered with an interpreter request.",
    when: "2:18 pm",
    day: "Yesterday",
    tone: "info",
  },
  {
    id: "me-4",
    actor: "Aisha Roberts",
    verb: "filed a signed consent for",
    object: "Alex Rivera",
    detail: "Logged the re-evaluation consent returned by Elena Rivera.",
    when: "4:50 pm",
    day: "May 12",
    tone: "ok",
  },
  {
    id: "me-5",
    actor: "Aisha Roberts",
    verb: "scheduled a team prep for",
    object: "the annual review",
    detail: "Set the prep session for the week of the meeting.",
    when: "11:30 am",
    day: "Apr 25",
    tone: "default",
  },
];
