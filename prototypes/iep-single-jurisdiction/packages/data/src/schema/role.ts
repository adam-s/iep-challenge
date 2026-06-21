import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { roleEnum, scopeKindEnum, sourceBasisEnum } from "./graph-enums";
import { users } from "./user";

// Role grants — who holds which role, in what scope, when. A row here
// expresses the persona kind (administrator / teacher / case_manager / …)
// and the org/section/student scope it applies in. The rights logic in
// @iep/domain/rights reads these as HAS_ROLE / SCOPED_TO edges via the
// rights queries.
//
// scope_id is polymorphic (FK shape varies by scope_kind) so we do not
// declare a hard FK here — same pattern as graph_edges.
export const roleAssignments = pgTable(
  "role_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    scopeKind: scopeKindEnum("scope_kind").notNull(),
    scopeId: uuid("scope_id"),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    sourceBasis: sourceBasisEnum("source_basis").notNull().default("manual"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("role_assignments_person_idx").on(table.personId, table.role),
    index("role_assignments_scope_idx").on(table.scopeKind, table.scopeId),
    // Canonical identity. A person may hold the same role at the same
    // scope across different temporal windows; identical windows aren't
    // allowed. NULLS NOT DISTINCT applied manually in
    // drizzle/0001_dear_toad_men.sql since drizzle-orm 0.45 can't emit
    // the clause from the schema chain.
    uniqueIndex("role_assignments_canonical_idx").on(
      table.personId,
      table.role,
      table.scopeKind,
      table.scopeId,
      table.startAt,
    ),
    // Temporal validity: start_at must be on or before end_at when both
    // are set. start_at = end_at is allowed (a same-day grant).
    check(
      "role_assignments_temporal_validity",
      sql`${table.startAt} IS NULL OR ${table.endAt} IS NULL OR ${table.startAt} <= ${table.endAt}`,
    ),
    // Polymorphic scope: district-scoped rows may omit scope_id (the
    // district itself is the scope); every other scope_kind must carry
    // a scope_id, otherwise the grant has no scope and is meaningless.
    check(
      "role_assignments_scope_id_required",
      sql`${table.scopeKind} = 'district' OR ${table.scopeId} IS NOT NULL`,
    ),
  ],
);

export type RoleAssignment = typeof roleAssignments.$inferSelect;
export type NewRoleAssignment = typeof roleAssignments.$inferInsert;
