import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { nodeKindEnum } from "./graph-enums";
import { users } from "./user";

// Transactional outbox. Each mutation that warrants an event writes
// one row here in the same db.transaction as the mutation, so the
// JSONB payload + the row-level write can never diverge. Future:
// an outbox processor flips outbox_status to "processed" once a
// downstream consumer (search index, notifications) consumes the row.
// v1 leaves them all at "pending".
export const domainEvents = pgTable(
  "domain_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventType: text("event_type").notNull(),
    aggregateKind: nodeKindEnum("aggregate_kind").notNull(),
    aggregateId: uuid("aggregate_id").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    payload: jsonb("payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    outboxStatus: text("outbox_status").notNull().default("pending"),
  },
  (table) => [
    index("domain_events_aggregate_idx").on(
      table.aggregateKind,
      table.aggregateId,
    ),
    index("domain_events_outbox_idx").on(table.outboxStatus),
  ],
);

export type DomainEvent = typeof domainEvents.$inferSelect;
export type NewDomainEvent = typeof domainEvents.$inferInsert;

// Immutable per-action record. Same shape semantics as domainEvents but
// scoped per actor and never garbage-collected. v1 stores full
// before/after in metadata; SHA tamper-evidence (before_hash /
// after_hash columns from the prototype) is deferred until retention +
// a forensic-evidence story require it.
//
// actor_person_id is `references … onDelete: "set null"` so deleting a
// user doesn't cascade-delete their audit trail — the row stays with
// the actor name resolved at viewer-render time.
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorPersonId: uuid("actor_person_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    resourceKind: nodeKindEnum("resource_kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    // Denormalized student scope. NULL means either:
    //   (a) the row predates the column (no backfill in this cycle), or
    //   (b) the event isn't student-scoped (role grants, district-wide
    //       announcements, session housekeeping).
    // Populated by callers that already know the studentId — feeds
    // `services.feed.listForPersona` so the SQL WHERE clause can do
    // `student_id = ANY($scope)` without a per-row metadata fan-out.
    studentId: uuid("student_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestId: text("request_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("audit_logs_resource_idx").on(table.resourceKind, table.resourceId),
    index("audit_logs_actor_idx").on(table.actorPersonId),
    // Used by services.feed.listForPersona to filter the inbox stream
    // by `student_id = ANY($scope)` + occurred_at DESC. The composite
    // matches the feed query's WHERE/ORDER, keeping the inbox bounded
    // even as audit_logs grows.
    index("audit_logs_student_occurred_idx").on(
      table.studentId,
      table.occurredAt,
    ),
  ],
);

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
