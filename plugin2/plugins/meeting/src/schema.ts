// Drizzle schema for the meetings table.
//
// One row per meeting Event. attendees is a JSON column for
// per-occurrence attendance — kept inline because every read of
// a meeting wants the attendance, and the cardinality is small
// (an IEP meeting is usually 4–8 people).

import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const meetings = sqliteTable("meetings", {
  id: text("id").primaryKey(),
  matterId: text("matter_id").notNull(),
  workflowId: text("workflow_id").notNull(),
  iepDocId: text("iep_doc_id").notNull(),
  iepDocVersionN: integer("iep_doc_version_n"),
  scheduledAt: text("scheduled_at").notNull(),
  location: text("location").notNull().default(""),
  convenedAt: text("convened_at"),
  recessStartedAt: text("recess_started_at"),
  adjournedAt: text("adjourned_at"),
  // JSON-encoded readonly MeetingAttendance[]. Inline because
  // attendance is small + always read with the meeting.
  attendees: text("attendees", { mode: "json" }).notNull().default("[]"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const meetingSchemaTables = [meetings] as const;
