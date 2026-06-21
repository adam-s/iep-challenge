// Action-queue items — the daily-driver stream. Each item is one decision.
// Ported from the prototype; fictional fixtures.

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
  subject: string;
  caseNumber: string;
  context?: string;
  due: string;
  urgency: "today" | "this-week" | "soon" | "watch";
  cta: string;
  origin: string;
};

export const queueItems: QueueItem[] = [
  { id: "q-1", kind: "signature", title: "Sign Alex R.'s annual plan", subject: "Alex R.", caseNumber: "CM-26-0114", context: "Family signed last night. Team signatures next.", due: "May 28 · 3:00 pm", urgency: "today", cta: "Open & sign", origin: "Form · Annual plan" },
  { id: "q-2", kind: "meeting", title: "Team-meeting prep — Jordan P.", subject: "Jordan P.", caseNumber: "CM-26-0142", context: "Tomorrow 2:30. Behavior data pulled. Agenda not sent.", due: "May 29 · 2:30 pm", urgency: "today", cta: "Send agenda", origin: "Calendar · Team meeting" },
  { id: "q-3", kind: "consent-pending", title: "Consent to re-evaluate — Theo B.", subject: "Theo B.", caseNumber: "CM-26-0079", context: "10-day clock starts Friday. Family hasn't opened.", due: "May 16 · 5:00 pm", urgency: "this-week", cta: "Nudge family", origin: "Mail · Consent" },
  { id: "q-4", kind: "draft-review", title: "Notice draft awaiting review", subject: "Maria S.", caseNumber: "CM-26-0098", context: "AI-drafted from Tuesday's meeting. Two passages to check.", due: "May 15 · 4:00 pm", urgency: "this-week", cta: "Review", origin: "Composer · Notice to family" },
  { id: "q-5", kind: "probe-due", title: "CBM-R weekly probes — 3 due", subject: "Caseload", caseNumber: "—", context: "Alex R., Maria S., Inés D. — about 4 minutes total.", due: "May 28 · 4:30 pm", urgency: "today", cta: "Run probes", origin: "Monitoring · CBM-R" },
  { id: "q-6", kind: "service-makeup", title: "Schedule make-up minutes", subject: "Alex R.", caseNumber: "CM-26-0114", context: "32 min owed from snow day Tuesday.", due: "May 29 · 12:00 pm", urgency: "this-week", cta: "Find a slot", origin: "Service log" },
  { id: "q-7", kind: "data-gap", title: "Math probe disconnected · re-baseline", subject: "Alex R.", caseNumber: "CM-26-0114", context: "Curriculum changed. Need a fresh baseline before next data day.", due: "May 19 · 9:00 am", urgency: "this-week", cta: "Re-baseline", origin: "Monitoring · CBM-M" },
  { id: "q-8", kind: "transition", title: "Transition plan — Kai W. turning 14", subject: "Kai W.", caseNumber: "CM-26-0061", context: "Postsecondary interview prompts ready in the composer.", due: "June 2 · 10:00 am", urgency: "soon", cta: "Start interview", origin: "Composer · Transition" },
  { id: "q-9", kind: "draft-review", title: "Progress notes — trimester 3", subject: "8 students", caseNumber: "—", context: "AI drafts ready from probe data. Each note ~30 seconds to confirm.", due: "May 30 · 5:00 pm", urgency: "soon", cta: "Open queue", origin: "Composer · Notes" },
  { id: "q-10", kind: "meeting", title: "Annual review window opens — Rae L.", subject: "Rae L.", caseNumber: "CM-26-0207", context: "Watch only — first invite goes out next month.", due: "September 4 · 8:00 am", urgency: "watch", cta: "Pin", origin: "Calendar · Annual" },
];
