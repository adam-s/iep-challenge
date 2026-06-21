// Mail sample data — the Inbox the case manager opens. Ported from the
// prototype; fictional fixtures. Label colors map to status tokens (no hex).

export type MailFolder = "Inbox" | "Starred" | "Sent" | "Drafts" | "Trash" | "Archived";
export type MailLabel = "Families" | "Teachers" | "District" | "Compliance" | "Re-evaluations";

// A correspondent — used both as a sender and as a pickable recipient. `family`
// marks a family contact (parent/guardian): the rights model says a family
// can't see staff-only documents, so attachment visibility derives from it.
export type MailContact = {
  id: string;
  initials: string;
  name: string;
  email: string;
  // The role context shown in the recipient picker (e.g. "Parent · Alex Rivera").
  role: string;
  family?: boolean;
};

// A document that can be attached to an outgoing message. `staffOnly` documents
// (evaluations, behavior logs, internal compliance reports) are hidden from
// family recipients — the composer surfaces exactly who can and can't see it.
export type MailAttachable = {
  id: string;
  name: string;
  kind: string;
  size: string;
  staffOnly?: boolean;
};

export type MailMessage = {
  id: string;
  labels: MailLabel[];
  from: MailContact;
  to: string[];
  subject: string;
  preview: string;
  body: string;
  when: string;
  unread: boolean;
  // Thread grouping: a reply points at its root message's id. Root messages
  // leave this undefined. The list groups replies beneath their root.
  threadRootId?: string;
  attachments?: { name: string; size: string }[];
};

// Tailwind bg-* class per label dot — token-driven, no raw hex.
export const labelDot: Record<MailLabel, string> = {
  Families: "bg-primary",
  Teachers: "bg-status-ok",
  District: "bg-status-warning",
  Compliance: "bg-status-overdue",
  "Re-evaluations": "bg-muted-foreground",
};

// The directory of correspondents — the pool the recipient picker draws from,
// and the canonical sender records the inbox messages reference.
export const mailContacts: MailContact[] = [
  { id: "aisha", initials: "AR", name: "Aisha Roberts", email: "aisha.r@district.k12", role: "Case manager" },
  { id: "elena", initials: "ER", name: "Elena Rivera", email: "elena.rivera@gmail.com", role: "Parent · Alex Rivera", family: true },
  { id: "marco", initials: "MR", name: "Marco Rivera", email: "marco.rivera@gmail.com", role: "Co-guardian · Alex Rivera", family: true },
  { id: "sarah", initials: "SC", name: "Sarah Choi", email: "sarah.choi@district.k12", role: "General-ed teacher" },
  { id: "marcus", initials: "MJ", name: "Marcus Jensen", email: "marcus.jensen@district.k12", role: "Special education" },
  { id: "priya", initials: "PC", name: "Dr. Priya Chen", email: "priya.chen@district.k12", role: "School psychologist" },
  { id: "rosa", initials: "RD", name: "Rosa Delgado", email: "rosa.delgado@district.k12", role: "Speech-language pathologist" },
  { id: "rita", initials: "RM", name: "Rita Moreno", email: "rita.moreno@district.k12", role: "District coordinator" },
  { id: "priyaN", initials: "PN", name: "Priya Nair", email: "priya.nair@district.k12", role: "District office" },
  { id: "mei", initials: "MP", name: "Mei Park", email: "mei.park@gmail.com", role: "Parent · Jordan Pike", family: true },
  { id: "avery", initials: "AS", name: "Avery Singh", email: "avery.singh@district.k12", role: "Director of Special Education" },
];

const C = Object.fromEntries(mailContacts.map((c) => [c.id, c])) as Record<string, MailContact>;

// Documents the viewer can attach to an outgoing message. Mirrors the document
// records on the people directory; the staff-only flag drives recipient
// visibility in the composer.
export const mailAttachables: MailAttachable[] = [
  { id: "iep", name: "alex-iep-2025.pdf", kind: "IEP", size: "1.2 MB" },
  { id: "reading", name: "reading-inventory-may.pdf", kind: "Assessment", size: "412 KB" },
  { id: "agenda", name: "annual-review-agenda.pdf", kind: "Agenda", size: "88 KB" },
  { id: "eval", name: "noah-eval-summary.pdf", kind: "Evaluation", size: "640 KB", staffOnly: true },
  { id: "behavior", name: "theo-behavior-log-may.pdf", kind: "Behavior log", size: "210 KB", staffOnly: true },
  { id: "compliance", name: "compliance-summary-q2.pdf", kind: "Internal report", size: "320 KB", staffOnly: true },
];

export const mailMessages: MailMessage[] = [
  {
    id: "m-001",
    labels: ["Families"],
    from: C.elena,
    to: ["aisha.r@district.k12"],
    subject: "Re: Annual plan review for Alex — May options",
    preview: "Thanks for the dates. Either the 12th or the 14th works for us; Marco can also call in if needed…",
    body: "Thanks for the dates. Either the 12th or the 14th works for us; Marco can also call in if needed. Could we also include the speech therapist this time? Alex has been making good progress with her, and Elena and I would love to hear about the plan for next year.",
    when: "8:42 am",
    unread: true,
  },
  // A reply chain under m-001 — Aisha answered, then Elena confirmed. These
  // group beneath the root in the list rather than standing as flat rows.
  {
    id: "m-001-r1",
    labels: ["Families"],
    from: C.aisha,
    to: ["elena.rivera@gmail.com", "marco.rivera@gmail.com"],
    subject: "Re: Annual plan review for Alex — May options",
    preview: "Wonderful — let's hold the 14th at 11:00. I'll add Rosa (speech) to the invite and send the agenda…",
    body: "Wonderful — let's hold the 14th at 11:00. I'll add Rosa (speech) to the invite and send the agenda once it's drafted. Marco is welcome to call in; I'll include a video link either way.",
    when: "9:05 am",
    unread: false,
    threadRootId: "m-001",
  },
  {
    id: "m-001-r2",
    labels: ["Families"],
    from: C.elena,
    to: ["aisha.r@district.k12"],
    subject: "Re: Annual plan review for Alex — May options",
    preview: "Perfect, the 14th is on our calendar. Thank you for including Rosa — that means a lot to us.",
    body: "Perfect, the 14th is on our calendar. Thank you for including Rosa — that means a lot to us. See you then.",
    when: "9:31 am",
    unread: true,
    threadRootId: "m-001",
  },
  {
    id: "m-002",
    labels: ["Teachers"],
    from: C.sarah,
    to: ["aisha.r@district.k12"],
    subject: "Updated reading inventory · Maria S.",
    preview: "Attaching the latest running record. She's reading two levels above winter benchmark…",
    body: "Attaching the latest running record. She's reading two levels above winter benchmark — let me know what you'd like to highlight in the goal review.",
    when: "Yesterday",
    unread: true,
    attachments: [{ name: "maria-running-record-may.pdf", size: "412 KB" }],
  },
  {
    id: "m-003",
    labels: ["Compliance", "Re-evaluations"],
    from: C.rita,
    to: ["aisha.r@district.k12"],
    subject: "Re-evaluation timelines · weekly summary",
    preview: "Three students approaching the three-year re-evaluation window. Jordan P. is the most urgent…",
    body: "Three students approaching the three-year re-evaluation window. Jordan P. is the most urgent — functional assessment summary due Friday.",
    when: "Yesterday",
    unread: false,
  },
  {
    id: "m-004",
    labels: ["District"],
    from: C.priyaN,
    to: ["aisha.r@district.k12"],
    subject: "May staff briefing — agenda items?",
    preview: "Quick reminder: send your agenda items by Wednesday for the all-staff briefing…",
    body: "Quick reminder: send your agenda items by Wednesday for the all-staff briefing. I'm reserving 10 minutes for compliance updates.",
    when: "Mon",
    unread: false,
  },
  {
    id: "m-005",
    labels: ["Families"],
    from: C.mei,
    to: ["aisha.r@district.k12"],
    subject: "Re: Consent forms for Jordan",
    preview: "I dropped the signed forms off at the front office this morning — they should be in your box…",
    body: "I dropped the signed forms off at the front office this morning — they should be in your box. Sorry for the delay; the placement has been a lot.",
    when: "Mon",
    unread: false,
  },
  {
    id: "m-006",
    labels: ["Teachers"],
    from: C.marcus,
    to: ["aisha.r@district.k12"],
    subject: "Behavior log — Theo B., last two weeks",
    preview: "Pulling together the log you asked for. The reset-room visits have dropped from 4× a week to 1×…",
    body: "Pulling together the log you asked for. The reset-room visits have dropped from 4× a week to 1× — I think the front-loading is working.",
    when: "Fri",
    unread: false,
    // A reply on this thread from Aisha — groups under m-006.
  },
  {
    id: "m-006-r1",
    labels: ["Teachers"],
    from: C.aisha,
    to: ["marcus.jensen@district.k12"],
    subject: "Behavior log — Theo B., last two weeks",
    preview: "This is great news. Let's bring it to the team meeting — can you attach the log so I can share it?",
    body: "This is great news. Let's bring it to the team meeting — can you attach the log so I can share it? I'd like the room to see the trend line.",
    when: "Fri",
    unread: false,
    threadRootId: "m-006",
  },
];

// A thread = a root message + its replies (in arrival order). Built once so the
// list and the reader agree on grouping. Root messages keep their inbox order.
export type MailThread = {
  root: MailMessage;
  replies: MailMessage[];
  // The whole thread's messages, root-first — what the reader renders.
  messages: MailMessage[];
};

export function mailThreads(messages: MailMessage[] = mailMessages): MailThread[] {
  const roots = messages.filter((m) => !m.threadRootId);
  return roots.map((root) => {
    const replies = messages.filter((m) => m.threadRootId === root.id);
    return { root, replies, messages: [root, ...replies] };
  });
}

// The folder counts derive from the live messages so a renamed/added thread
// keeps the Inbox count honest. Inbox count = number of threads, not messages.
export const mailFolders: { name: MailFolder; count: number }[] = [
  { name: "Inbox", count: mailThreads().length },
  { name: "Starred", count: 2 },
  { name: "Sent", count: 0 },
  { name: "Drafts", count: 2 },
  { name: "Trash", count: 0 },
  { name: "Archived", count: 0 },
];

export const mailLabels: MailLabel[] = ["Families", "Teachers", "District", "Compliance", "Re-evaluations"];
