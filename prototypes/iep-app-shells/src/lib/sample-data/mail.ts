export type MailFolder =
  | "Inbox"
  | "Starred"
  | "Sent"
  | "Drafts"
  | "Trash"
  | "Archived";

export type MailLabel =
  | "Families"
  | "Teachers"
  | "District"
  | "Compliance"
  | "Re-evaluations";

export type MailMessage = {
  id: string;
  folder: MailFolder;
  labels: MailLabel[];
  from: { initials: string; name: string; email: string };
  to: string[];
  subject: string;
  preview: string;
  body: string;
  date: string; // ISO
  unread: boolean;
  starred: boolean;
  attachments?: { name: string; size: string }[];
};

export const mailMessages: MailMessage[] = [
  {
    id: "m-001",
    folder: "Inbox",
    labels: ["Families"],
    from: { initials: "ER", name: "Elena Rivera", email: "elena.r@example.org" },
    to: ["adam.r@district.k12"],
    subject: "Re: Annual plan review for Alex — May options",
    preview:
      "Thanks for the dates. Either the 12th or the 14th works for us; Marco can also call in if needed…",
    body:
      "Thanks for the dates. Either the 12th or the 14th works for us; Marco can also call in if needed. Could we also include the speech therapist this time? Alex has been making good progress with her, and Elena and I would love to hear about the plan for next year.",
    date: "2026-05-13T08:42:00Z",
    unread: true,
    starred: true,
  },
  {
    id: "m-002",
    folder: "Inbox",
    labels: ["Teachers"],
    from: { initials: "SC", name: "Sarah Choi", email: "sarah.c@district.k12" },
    to: ["adam.r@district.k12"],
    subject: "Updated reading inventory · Maria S.",
    preview:
      "Attaching the latest running record. She's reading two levels above winter benchmark — let me know what you'd like to highlight in the goal review…",
    body:
      "Attaching the latest running record. She's reading two levels above winter benchmark — let me know what you'd like to highlight in the goal review.",
    date: "2026-05-12T14:18:00Z",
    unread: true,
    starred: false,
    attachments: [{ name: "maria-running-record-may.pdf", size: "412 KB" }],
  },
  {
    id: "m-003",
    folder: "Inbox",
    labels: ["Compliance", "Re-evaluations"],
    from: { initials: "RM", name: "Rita Moreno", email: "rita.m@district.k12" },
    to: ["adam.r@district.k12"],
    subject: "Re-evaluation timelines · weekly summary",
    preview:
      "Three students approaching the three-year re-evaluation window. Jordan P. is the most urgent — functional assessment summary due Friday…",
    body:
      "Three students approaching the three-year re-evaluation window. Jordan P. is the most urgent — functional assessment summary due Friday.",
    date: "2026-05-12T09:00:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-004",
    folder: "Inbox",
    labels: ["District"],
    from: { initials: "PN", name: "Priya Nair", email: "priya.n@district.k12" },
    to: ["adam.r@district.k12"],
    subject: "May staff briefing — agenda items?",
    preview:
      "Quick reminder: send your agenda items by Wednesday for the all-staff briefing. I'm reserving 10 minutes for compliance updates…",
    body:
      "Quick reminder: send your agenda items by Wednesday for the all-staff briefing. I'm reserving 10 minutes for compliance updates.",
    date: "2026-05-11T16:30:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-005",
    folder: "Inbox",
    labels: ["Families"],
    from: { initials: "MP", name: "Mei Park", email: "mei.p@example.org" },
    to: ["adam.r@district.k12"],
    subject: "Re: Consent forms for Jordan",
    preview:
      "I dropped the signed forms off at the front office this morning — they should be in your box. Sorry for the delay…",
    body:
      "I dropped the signed forms off at the front office this morning — they should be in your box. Sorry for the delay; the placement has been a lot.",
    date: "2026-05-11T11:02:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-006",
    folder: "Inbox",
    labels: ["Teachers"],
    from: { initials: "MJ", name: "Marcus Jensen", email: "marcus.j@district.k12" },
    to: ["adam.r@district.k12"],
    subject: "Behavior log — Theo B., last two weeks",
    preview:
      "Pulling together the log you asked for. The reset-room visits have dropped from 4× a week to 1× — I think the front-loading is working…",
    body:
      "Pulling together the log you asked for. The reset-room visits have dropped from 4× a week to 1× — I think the front-loading is working.",
    date: "2026-05-10T07:45:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-007",
    folder: "Starred",
    labels: ["Compliance"],
    from: { initials: "RM", name: "Rita Moreno", email: "rita.m@district.k12" },
    to: ["adam.r@district.k12"],
    subject: "Year-end compliance checklist (please reply by 5/30)",
    preview:
      "Attached the year-end checklist. Most of it is auto-pulled from your records; I flagged three items that need your sign-off…",
    body:
      "Attached the year-end checklist. Most of it is auto-pulled from your records; I flagged three items that need your sign-off.",
    date: "2026-05-08T10:15:00Z",
    unread: false,
    starred: true,
    attachments: [{ name: "year-end-checklist.pdf", size: "1.2 MB" }],
  },
  {
    id: "m-008",
    folder: "Sent",
    labels: ["Families"],
    from: { initials: "AR", name: "Adam Rosen (you)", email: "adam.r@district.k12" },
    to: ["elena.r@example.org", "marco.r@example.org"],
    subject: "Annual plan review for Alex — proposing May 12 or 14",
    preview:
      "Hi Elena and Marco — I'd like to schedule Alex's annual plan review for either Tuesday May 12 or Thursday May 14, both at 4 pm…",
    body:
      "Hi Elena and Marco — I'd like to schedule Alex's annual plan review for either Tuesday May 12 or Thursday May 14, both at 4 pm. Let me know what works.",
    date: "2026-05-09T15:00:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-009",
    folder: "Drafts",
    labels: ["Families"],
    from: { initials: "AR", name: "Adam Rosen (you)", email: "adam.r@district.k12" },
    to: ["mei.p@example.org"],
    subject: "Re: Jordan — next steps for the functional assessment",
    preview:
      "(draft) Hi Mei — thanks again for the forms. Devon (our school psychologist) will be observing in Jordan's class…",
    body:
      "(draft) Hi Mei — thanks again for the forms. Devon (our school psychologist) will be observing in Jordan's class next Tuesday and Thursday. After that we'll meet to talk about the assessment plan.",
    date: "2026-05-13T11:20:00Z",
    unread: false,
    starred: false,
  },
  {
    id: "m-010",
    folder: "Drafts",
    labels: ["Teachers"],
    from: { initials: "AR", name: "Adam Rosen (you)", email: "adam.r@district.k12" },
    to: ["sarah.c@district.k12"],
    subject: "Maria's goal review — your input",
    preview:
      "(draft) Sarah — based on the new running record, I'm thinking we move the fluency goal from grade 4 to grade 5 norms…",
    body:
      "(draft) Sarah — based on the new running record, I'm thinking we move the fluency goal from grade 4 to grade 5 norms. Want to look at this together Friday?",
    date: "2026-05-12T17:00:00Z",
    unread: false,
    starred: false,
  },
];

export const mailFolders: { name: MailFolder; count: number }[] = [
  { name: "Inbox", count: mailMessages.filter((m) => m.folder === "Inbox").length },
  { name: "Starred", count: mailMessages.filter((m) => m.starred).length },
  { name: "Sent", count: mailMessages.filter((m) => m.folder === "Sent").length },
  { name: "Drafts", count: mailMessages.filter((m) => m.folder === "Drafts").length },
  { name: "Trash", count: 0 },
  { name: "Archived", count: 0 },
];

export const mailLabels: MailLabel[] = [
  "Families",
  "Teachers",
  "District",
  "Compliance",
  "Re-evaluations",
];

export function getMessage(id: string): MailMessage | undefined {
  return mailMessages.find((m) => m.id === id);
}
