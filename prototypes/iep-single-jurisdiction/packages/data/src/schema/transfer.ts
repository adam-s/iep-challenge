import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { students } from "./student";
import { users } from "./user";

// ADR-0008 — inter-district transfer lifecycle (34 CFR §300.323(e)–(g),
// 19 TAC §89.1050). One row per (student × transfer episode). The
// machine + deadline math live in @iep/domain/transfer; this layer is
// persistence.
//
// At most one open transfer per student at a time. The partial unique
// index enforces that — a transfer must be `closed` before a new one
// can be opened.

export const transferDirectionEnum = pgEnum("transfer_direction", [
  "in",
  "out",
]);

export const transferStatusEnum = pgEnum("transfer_status", [
  "transfer_pending",
  "records_requested",
  "records_received",
  "comparable_services_in_effect",
  "receiving_ard_held",
  "closed",
]);

export const studentTransfers = pgTable(
  "student_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    direction: transferDirectionEnum("direction").notNull(),
    status: transferStatusEnum("status")
      .notNull()
      .default("records_requested"),
    partnerLea: text("partner_lea"),
    initiatedAt: timestamp("initiated_at", { withTimezone: true }).notNull(),
    initiatedByPersonId: uuid("initiated_by_person_id").references(
      () => users.id,
      { onDelete: "set null" },
    ),
    // Outgoing only: +10 school days from initiate.
    recordsTransmittalDeadlineAt: date("records_transmittal_deadline_at"),
    recordsTransmittedAt: timestamp("records_transmitted_at", {
      withTimezone: true,
    }),
    recordsReceivedAt: timestamp("records_received_at", { withTimezone: true }),
    comparableServicesStartedAt: timestamp("comparable_services_started_at", {
      withTimezone: true,
    }),
    // Incoming only: +30 calendar days from comparable-services-started.
    receivingArdDeadlineAt: date("receiving_ard_deadline_at"),
    receivingArdHeldAt: timestamp("receiving_ard_held_at", {
      withTimezone: true,
    }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    notes: text("notes"),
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
    index("student_transfers_student_idx").on(table.studentId),
    index("student_transfers_status_idx").on(table.status),
    index("student_transfers_initiated_at_idx").on(table.initiatedAt),
    // At most one OPEN transfer per student. Concurrent initiate +
    // intake collide on this index.
    uniqueIndex("student_transfers_one_open_per_student")
      .on(table.studentId)
      .where(sql`status <> 'closed'`),
    // Receiving-ARD deadline can only exist after comparable services
    // started.
    check(
      "student_transfers_receiving_ard_window",
      sql`${table.receivingArdDeadlineAt} IS NULL OR ${table.comparableServicesStartedAt} IS NOT NULL`,
    ),
  ],
);

export type StudentTransfer = typeof studentTransfers.$inferSelect;
export type NewStudentTransfer = typeof studentTransfers.$inferInsert;
