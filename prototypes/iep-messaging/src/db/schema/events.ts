import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";
import { privacyTierEnum } from "./enums";

// Append-only event stream. This is the source of truth for "what happened to
// this child's record." UPDATE and DELETE are blocked by a trigger applied in
// drizzle/0001_append_only.sql — never write directly via SQL, always go
// through src/lib/events/append.ts.
//
// FERPA posture: row-level scope tier governs whether the event is rendered
// in family-visible feeds. Per ADR-0008 (case-management-research), these
// rows also serve as the §99.32(d) "school-officials-with-LEI access" log
// for `feed_impression` events.
export const domainEvents = pgTable(
  "domain_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    ts: timestamp("ts", { withTimezone: true }).notNull().defaultNow(),
    actorPersonId: uuid("actor_person_id").references(() => persons.id),
    // e.g. "pwn.drafted", "pwn.delivered", "ack.received",
    // "signature.captured", "discipline.incident_logged", "feed.impression".
    verb: text("verb").notNull(),
    // Polymorphic subject — kind is one of "student", "iep_version",
    // "communication_thread", "notice", "signature_request", "meeting", "feed_row".
    subjectKind: text("subject_kind").notNull(),
    subjectId: uuid("subject_id"),
    // Fast-path scoping: every event records the student it pertains to
    // (when applicable) so deriveVisibility(persona).studentIds can filter
    // with a simple inArray.
    studentId: uuid("student_id").references(() => students.id),
    // Human-readable phrasing for the activity stream. Past-tense, verb-led.
    // e.g. "Yvette acknowledged Riley's placement-change PWN".
    narration: text("narration"),
    privacyTier: privacyTierEnum("privacy_tier")
      .notNull()
      .default("district_internal"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("events_tenant_ts_idx").on(table.tenantId, table.ts),
    index("events_student_ts_idx").on(table.studentId, table.ts),
    index("events_verb_idx").on(table.tenantId, table.verb, table.ts),
    index("events_subject_idx").on(table.subjectKind, table.subjectId),
  ],
);
