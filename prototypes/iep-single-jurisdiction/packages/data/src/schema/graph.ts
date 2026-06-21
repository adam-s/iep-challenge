import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  edgePredicateEnum,
  nodeKindEnum,
  scopeKindEnum,
  sourceBasisEnum,
} from "./graph-enums";

// Typed temporal graph projection. Stored facts (derived = false) are
// populated from canonical relational tables. Derived edges are computed
// by the rights engine and not stored in v1.
//
// Polymorphic: subject_id / object_id are bare UUIDs whose meaning is
// disambiguated by the kind column. The mapping from kind to table is
// asserted at query time, not by FK.
export const graphEdges = pgTable(
  "graph_edges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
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
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("graph_edges_subject_idx").on(
      table.predicate,
      table.subjectKind,
      table.subjectId,
    ),
    index("graph_edges_object_idx").on(
      table.predicate,
      table.objectKind,
      table.objectId,
    ),
    index("graph_edges_scope_idx").on(
      table.scopeKind,
      table.scopeId,
      table.predicate,
    ),
    // Canonical identity. Different start_at rows are allowed
    // (versioned edges); identical rows aren't. drizzle-orm 0.45
    // can't emit NULLS NOT DISTINCT yet, so the migration SQL adds
    // that clause manually — see drizzle/0001_dear_toad_men.sql.
    uniqueIndex("graph_edges_canonical_idx").on(
      table.predicate,
      table.subjectKind,
      table.subjectId,
      table.objectKind,
      table.objectId,
      table.scopeKind,
      table.scopeId,
      table.startAt,
    ),
    check(
      "graph_edges_temporal_validity",
      sql`${table.startAt} IS NULL OR ${table.endAt} IS NULL OR ${table.startAt} <= ${table.endAt}`,
    ),
  ],
);

export type GraphEdgeRow = typeof graphEdges.$inferSelect;
export type NewGraphEdgeRow = typeof graphEdges.$inferInsert;
