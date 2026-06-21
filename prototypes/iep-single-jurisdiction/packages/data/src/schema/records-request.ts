import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { students } from "./student";
import { users } from "./user";

// Lifted from prototypes/iep-case-management/src/db/schema/communications.ts.
// OBL-047 parent records-access request under 34 CFR §300.613. The
// 45-day response deadline is recorded server-side; the trigger that
// shortens it for an upcoming meeting lives in the next iteration.
//
// Tenant scoping dropped; persons → users.

export const recordsRequestStatusEnum = pgEnum("records_request_status", [
  "received",
  "producing",
  "delivered",
  "explanation_provided",
  "closed",
]);

export type RecordsRequestStatus =
  (typeof recordsRequestStatusEnum.enumValues)[number];

export const recordsRequests = pgTable(
  "records_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    requestingPartyPersonId: uuid("requesting_party_person_id")
      .notNull()
      .references(() => users.id),
    status: recordsRequestStatusEnum("status").notNull().default("received"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestedRecords: jsonb("requested_records")
      .$type<{
        scope: string;
        description?: string;
        dateRange?: { from: string; to: string };
      }>()
      .notNull(),
    // Computed deadline: min(requestedAt + 45 days, next meeting - 1 day).
    responseDueAt: timestamp("response_due_at", { withTimezone: true }),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    responseRecordsRef: text("response_records_ref"),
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
    index("records_requests_student_idx").on(table.studentId),
    index("records_requests_status_idx").on(table.status),
  ],
);

export type RecordsRequest = typeof recordsRequests.$inferSelect;
export type NewRecordsRequest = typeof recordsRequests.$inferInsert;
