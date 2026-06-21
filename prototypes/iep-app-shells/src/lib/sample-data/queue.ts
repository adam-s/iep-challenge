// Action queue items — the daily-driver stream a case manager opens each
// morning. Each item is one decision, one click. Sources span the rest of
// the catalog (signatures from forms, probes from monitoring, drafts from
// the IEP composer, replies from mail). The composer is the queue.

export type QueueItemKind =
  | "signature"
  | "probe-due"
  | "meeting"
  | "draft-review"
  | "consent-pending"
  | "data-gap"
  | "service-makeup"
  | "transition";

export type QueueItem = {
  id: string;
  kind: QueueItemKind;
  title: string;
  subject: string; // student short name
  caseNumber: string;
  context?: string;
  due: string; // ISO date or relative ("today 3pm", "Fri")
  urgency: "today" | "this-week" | "soon" | "watch";
  cta: string; // verb on the primary button
  origin: string; // "Mail · Acme Eval Co" / "Form · Re-eval consent" / "Probe · CBM-R"
};

export const queueItems: QueueItem[] = [
  {
    id: "q-1",
    kind: "signature",
    title: "Sign Alex R.'s annual plan",
    subject: "Alex R.",
    caseNumber: "CM-26-0114",
    context: "Family signed last night. Team signatures next.",
    due: "today 3:00 pm",
    urgency: "today",
    cta: "Open & sign",
    origin: "Form · Annual plan",
  },
  {
    id: "q-2",
    kind: "meeting",
    title: "Team-meeting prep — Jordan P.",
    subject: "Jordan P.",
    caseNumber: "CM-26-0142",
    context: "Tomorrow 2:30. Behavior data pulled. Agenda not sent.",
    due: "tomorrow 2:30 pm",
    urgency: "today",
    cta: "Send agenda",
    origin: "Calendar · Team meeting",
  },
  {
    id: "q-3",
    kind: "consent-pending",
    title: "Consent to re-evaluate — Theo B.",
    subject: "Theo B.",
    caseNumber: "CM-26-0079",
    context: "10-day clock starts Friday. Family hasn't opened.",
    due: "Fri May 16",
    urgency: "this-week",
    cta: "Nudge family",
    origin: "Mail · Consent",
  },
  {
    id: "q-4",
    kind: "draft-review",
    title: "Notice draft awaiting review",
    subject: "Maria S.",
    caseNumber: "CM-26-0098",
    context: "AI-drafted from Tuesday's meeting. Two passages to check.",
    due: "Thu May 15",
    urgency: "this-week",
    cta: "Review",
    origin: "Composer · Notice to family",
  },
  {
    id: "q-5",
    kind: "probe-due",
    title: "CBM-R weekly probes — 3 due",
    subject: "Caseload",
    caseNumber: "—",
    context: "Alex R., Maria S., Inés D. — about 4 minutes total.",
    due: "today",
    urgency: "today",
    cta: "Run probes",
    origin: "Monitoring · CBM-R",
  },
  {
    id: "q-6",
    kind: "service-makeup",
    title: "Schedule make-up minutes",
    subject: "Alex R.",
    caseNumber: "CM-26-0114",
    context: "32 min owed from snow day Tuesday.",
    due: "this week",
    urgency: "this-week",
    cta: "Find a slot",
    origin: "Service log",
  },
  {
    id: "q-7",
    kind: "data-gap",
    title: "Math probe disconnected · re-baseline",
    subject: "Alex R.",
    caseNumber: "CM-26-0114",
    context: "Curriculum changed. Need a fresh baseline before next data day.",
    due: "Mon May 19",
    urgency: "this-week",
    cta: "Re-baseline",
    origin: "Monitoring · CBM-M",
  },
  {
    id: "q-8",
    kind: "transition",
    title: "Transition plan — Kai W. turning 14",
    subject: "Kai W.",
    caseNumber: "CM-26-0061",
    context: "Postsecondary interview prompts ready in the composer.",
    due: "Jun 02",
    urgency: "soon",
    cta: "Start interview",
    origin: "Composer · Transition",
  },
  {
    id: "q-9",
    kind: "draft-review",
    title: "Progress notes — trimester 3",
    subject: "8 students",
    caseNumber: "—",
    context: "AI drafts ready from probe data. Each note ~30 seconds to confirm.",
    due: "May 30",
    urgency: "soon",
    cta: "Open queue",
    origin: "Composer · Notes",
  },
  {
    id: "q-10",
    kind: "meeting",
    title: "Annual review window opens — Rae L.",
    subject: "Rae L.",
    caseNumber: "CM-26-0207",
    context: "Watch only — first invite goes out next month.",
    due: "Sep 04",
    urgency: "watch",
    cta: "Pin",
    origin: "Calendar · Annual",
  },
];

// Phase-change markers for the canonical CBM chart. A phase-change is when
// the intervention changes (added tier-2, raised aim, moved setting). The
// chart shows them as vertical dashed lines with a one-line label.

export type PhaseChange = {
  week: number; // 1-indexed
  label: string;
};

export const aimLinePhases: PhaseChange[] = [
  { week: 1, label: "Baseline · resource room" },
  { week: 4, label: "Tier-2 reading block added (15 min/day)" },
  { week: 9, label: "Aim raised to 70 WCPM" },
];
