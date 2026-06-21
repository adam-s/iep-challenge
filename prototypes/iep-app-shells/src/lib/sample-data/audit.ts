export type AuditEvent = {
  id: string;
  at: string; // ISO
  actorInitials: string;
  actorRole: string;
  verb: string; // past tense — "drafted", "sent", "received", "viewed"
  object: string; // "Annual plan for Alex R."
  context?: string;
};

export const audit: AuditEvent[] = [
  { id: "a-1", at: "2026-05-13T09:14:00Z", actorInitials: "MJ", actorRole: "General-ed teacher", verb: "added a note to", object: "Theo B.'s behavior log" },
  { id: "a-2", at: "2026-05-13T08:51:00Z", actorInitials: "AR", actorRole: "Case manager", verb: "shifted the fluency goal target in", object: "Alex R.'s draft plan" },
  { id: "a-3", at: "2026-05-13T08:00:00Z", actorInitials: "AR", actorRole: "Case manager", verb: "drafted", object: "Noah C.'s plan", context: "version 3" },
  { id: "a-4", at: "2026-05-12T16:30:00Z", actorInitials: "AR", actorRole: "Case manager", verb: "replied to", object: "Elena Rivera" },
  { id: "a-5", at: "2026-05-12T14:22:00Z", actorInitials: "DK", actorRole: "School psychologist", verb: "completed observation 1 for", object: "Jordan P." },
  { id: "a-6", at: "2026-05-12T14:18:00Z", actorInitials: "SC", actorRole: "Special-ed teacher", verb: "shared running record for", object: "Maria S." },
  { id: "a-7", at: "2026-05-11T11:02:00Z", actorInitials: "MP", actorRole: "Foster parent", verb: "submitted consent forms for", object: "Jordan P." },
  { id: "a-8", at: "2026-05-09T15:00:00Z", actorInitials: "AR", actorRole: "Case manager", verb: "sent meeting notice to", object: "Rivera family", context: "annual review" },
  { id: "a-9", at: "2026-05-08T10:00:00Z", actorInitials: "RM", actorRole: "District coordinator", verb: "published", object: "year-end compliance checklist" },
];
