// Calendar sample events — the week of May 24–30, 2026 (Sun-first). Local ISO
// (no Z) so new Date() reads them in local time. Fictional fixtures. One Thu
// overlap (Annual review + FBA) exercises the lane-packing layout.
import type { CalendarEvent } from "@/lib/calendar";

export const calendarEvents: CalendarEvent[] = [
  { id: "e1", title: "IEP meeting", subtitle: "Alex R.", start: "2026-05-25T09:00:00", end: "2026-05-25T10:00:00", tone: "accent" },
  { id: "e2", title: "CBM-R probes", subtitle: "3 students", start: "2026-05-25T13:00:00", end: "2026-05-25T13:30:00", tone: "neutral" },
  { id: "e3", title: "Eligibility review", subtitle: "Noah C.", start: "2026-05-26T10:30:00", end: "2026-05-26T11:30:00", tone: "accent" },
  { id: "e4", title: "Speech", subtitle: "Maria S.", start: "2026-05-26T14:00:00", end: "2026-05-26T14:30:00", tone: "ok" },
  { id: "e5", title: "Notice due", subtitle: "Theo B.", start: "2026-05-27T08:00:00", end: "2026-05-27T08:30:00", tone: "overdue" },
  { id: "e6", title: "Team prep", subtitle: "Jordan P.", start: "2026-05-27T15:00:00", end: "2026-05-27T16:00:00", tone: "accent" },
  { id: "e7", title: "Annual review", subtitle: "Alex R.", start: "2026-05-28T11:00:00", end: "2026-05-28T12:00:00", tone: "accent" },
  { id: "e8", title: "FBA observation", subtitle: "Jordan P.", start: "2026-05-28T11:30:00", end: "2026-05-28T12:30:00", tone: "warning" },
  { id: "e9", title: "Parent call", subtitle: "Elena Rivera", start: "2026-05-28T16:00:00", end: "2026-05-28T16:30:00", tone: "ok" },
  { id: "e10", title: "Transition planning", subtitle: "Kai W.", start: "2026-05-29T09:30:00", end: "2026-05-29T10:30:00", tone: "accent" },
  { id: "e11", title: "Progress notes", subtitle: "trimester 3", start: "2026-05-29T14:00:00", end: "2026-05-29T15:00:00", tone: "neutral" },
];
