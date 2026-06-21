import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, tenants } from "./identity";
import { nodeKindEnum } from "./enums";

export const domainEvents = pgTable(
  "domain_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    aggregateKind: nodeKindEnum("aggregate_kind").notNull(),
    aggregateId: uuid("aggregate_id").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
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

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    actorPersonId: uuid("actor_person_id").references(() => persons.id),
    action: text("action").notNull(),
    resourceKind: nodeKindEnum("resource_kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    beforeHash: text("before_hash"),
    afterHash: text("after_hash"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestId: text("request_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("audit_logs_resource_idx").on(table.resourceKind, table.resourceId),
    index("audit_logs_actor_idx").on(table.actorPersonId),
  ],
);
