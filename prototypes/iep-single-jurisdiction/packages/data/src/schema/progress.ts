import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { goals, iepVersions } from "./iep";
import { users } from "./user";

// Progress reports — the most-quoted parent-facing artifact, per
// 34 CFR §300.320(a)(3) / OBL-009. One report per IEP version per
// window. Status moves draft → finalized → delivered; the case manager
// picks Met / Continued / Modified / Discontinued per goal and writes a
// narrative; the parent receives the printable artifact.
//
// Lifted from prototypes/iep-case-management/src/db/schema/iep.ts
// (progressReports + progressReportEntries) without the per-tenant
// scoping. Measurements + service-session evidence inputs are deferred
// to a follow-up block; the entries carry an explicit per-goal
// narrative now and join richer rubric data later when that surface
// lifts.

export const progressReportStatusEnum = pgEnum("progress_report_status", [
  "draft",
  "finalized",
  "delivered",
]);

export type ProgressReportStatus =
  (typeof progressReportStatusEnum.enumValues)[number];

export const progressReportEntryStatusEnum = pgEnum(
  "progress_report_entry_status",
  ["met", "continued", "modified", "discontinued"],
);

export type ProgressReportEntryStatus =
  (typeof progressReportEntryStatusEnum.enumValues)[number];

export const progressReports = pgTable(
  "progress_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
    status: progressReportStatusEnum("status").notNull().default("draft"),
    narrative: text("narrative"),
    draftedByPersonId: uuid("drafted_by_person_id").references(() => users.id),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    finalizedByPersonId: uuid("finalized_by_person_id").references(
      () => users.id,
    ),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("progress_reports_iep_version_idx").on(table.iepVersionId),
    index("progress_reports_status_idx").on(table.status),
  ],
);

export type ProgressReport = typeof progressReports.$inferSelect;
export type NewProgressReport = typeof progressReports.$inferInsert;

export const progressReportEntries = pgTable(
  "progress_report_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    progressReportId: uuid("progress_report_id")
      .notNull()
      .references(() => progressReports.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    status: progressReportEntryStatusEnum("status").notNull(),
    narrative: text("narrative"),
    decidedByPersonId: uuid("decided_by_person_id").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("progress_report_entries_report_idx").on(table.progressReportId),
    index("progress_report_entries_goal_idx").on(table.goalId),
  ],
);

export type ProgressReportEntry = typeof progressReportEntries.$inferSelect;
export type NewProgressReportEntry =
  typeof progressReportEntries.$inferInsert;
