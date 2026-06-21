import {
  date,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./identity";

/**
 * ADR-0002: district instructional calendar.
 *
 * Per-tenant per-school-year boundaries that define what "school day" means
 * for Texas timeline arithmetic. TEC §29.004(a-2) defines "school day" as
 * excluding days between the last spring instructional day and the first
 * fall instructional day — this table captures the operative dates for the
 * deadline calculator.
 *
 * `nonInstructionalDates` lists holidays / breaks / staff-development days
 * that fall within the school year but are not instructional. The calculator
 * subtracts these from school-day counts.
 */
export const districtInstructionalCalendars = pgTable(
  "district_instructional_calendars",
  {
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    schoolYear: text("school_year").notNull(), // e.g. "2025-2026"
    firstInstructionalDay: date("first_instructional_day").notNull(),
    lastInstructionalDay: date("last_instructional_day").notNull(),
    nonInstructionalDates: jsonb("non_instructional_dates")
      .$type<string[]>()
      .notNull()
      .default([]),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.schoolYear] }),
    index("calendars_tenant_idx").on(table.tenantId),
  ],
);
