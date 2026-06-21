export type CalendarEvent = {
  id: string;
  title: string;
  kind: "meeting" | "deadline" | "observation" | "family" | "training";
  date: string; // ISO date
  start?: string; // HH:MM
  end?: string;
  attendees?: string[];
  studentRef?: string;
  notes?: string;
};

export const events: CalendarEvent[] = [
  { id: "e-1", title: "Annual plan review · Alex R.", kind: "meeting", date: "2026-05-14", start: "16:00", end: "17:00", attendees: ["AR", "SC", "LT", "MJ", "Elena R.", "Marco R."], studentRef: "alex-r" },
  { id: "e-2", title: "Functional assessment summary due · Jordan P.", kind: "deadline", date: "2026-05-22", studentRef: "jordan-p" },
  { id: "e-3", title: "Observation · Jordan P., room 14", kind: "observation", date: "2026-05-15", start: "10:15", end: "11:00", attendees: ["DK"], studentRef: "jordan-p" },
  { id: "e-4", title: "Observation · Jordan P., room 14", kind: "observation", date: "2026-05-17", start: "10:15", end: "11:00", attendees: ["DK"], studentRef: "jordan-p" },
  { id: "e-5", title: "Quarterly progress notes due · all caseload", kind: "deadline", date: "2026-05-28" },
  { id: "e-6", title: "Family call · Rivera (translator-mediated)", kind: "family", date: "2026-05-19", start: "15:30", end: "16:00", attendees: ["AR", "Marco R."] },
  { id: "e-7", title: "Draft plan to family · Noah C.", kind: "deadline", date: "2026-05-18", studentRef: "noah-c" },
  { id: "e-8", title: "District training · de-escalation refresher", kind: "training", date: "2026-05-21", start: "08:00", end: "10:00", attendees: ["AR", "MJ", "PN"] },
  { id: "e-9", title: "Goal review · Inés D.", kind: "meeting", date: "2026-06-02", start: "14:00", end: "14:45", attendees: ["AR", "SC"], studentRef: "ines-d" },
  { id: "e-10", title: "Re-evaluation window opens · Kai W.", kind: "deadline", date: "2026-08-01", studentRef: "kai-w" },
];

export const eventKindStyle: Record<
  CalendarEvent["kind"],
  { dot: string; label: string }
> = {
  meeting: { dot: "#5e6ad2", label: "Meeting" },
  deadline: { dot: "#c4564a", label: "Deadline" },
  observation: { dot: "#3a8e60", label: "Observation" },
  family: { dot: "#b67623", label: "Family" },
  training: { dot: "#6b7280", label: "Training" },
};
