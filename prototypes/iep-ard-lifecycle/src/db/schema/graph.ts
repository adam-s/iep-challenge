import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./identity";
import {
  edgePredicateEnum,
  nodeKindEnum,
  scopeKindEnum,
  sourceBasisEnum,
} from "./enums";

/**
 * Typed temporal graph projection.
 *
 * Stored facts (derived = false) are populated from canonical relational tables.
 * Derived edges (derived = true) are computed by the rights engine and cached
 * here only when materialized; v1 computes them on-read and does not insert.
 */
export const graphEdges = pgTable(
  "graph_edges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    predicate: edgePredicateEnum("predicate").notNull(),
    subjectKind: nodeKindEnum("subject_kind").notNull(),
    subjectId: uuid("subject_id").notNull(),
    objectKind: nodeKindEnum("object_kind").notNull(),
    objectId: uuid("object_id").notNull(),
    scopeKind: scopeKindEnum("scope_kind"),
    scopeId: uuid("scope_id"),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    derived: boolean("derived").notNull().default(false),
    sourceBasis: sourceBasisEnum("source_basis").notNull().default("manual"),
    sourceRef: text("source_ref"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("graph_edges_subject_idx").on(
      table.tenantId,
      table.predicate,
      table.subjectId,
    ),
    index("graph_edges_object_idx").on(
      table.tenantId,
      table.predicate,
      table.objectId,
    ),
    index("graph_edges_scope_idx").on(
      table.tenantId,
      table.scopeKind,
      table.scopeId,
      table.predicate,
    ),
  ],
);

/**
 * Materialized derived access — empty in v1; reserved for the rights engine
 * once derived edges become hot enough to precompute.
 */
export const effectiveAccess = pgTable(
  "effective_access",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    resourceKind: nodeKindEnum("resource_kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    canRead: boolean("can_read").notNull().default(false),
    canWrite: boolean("can_write").notNull().default(false),
    derivedFrom: jsonb("derived_from")
      .$type<Array<{ edgeId: string; predicate: string }>>()
      .notNull()
      .default([]),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("effective_access_user_idx").on(table.userId),
    index("effective_access_resource_idx").on(
      table.resourceKind,
      table.resourceId,
    ),
  ],
);
