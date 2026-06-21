/**
 * The `workflows` table — the SQL-queryable projection of every workflow's
 * machine state + timeline. JSON columns (requiredRoles/participants/metadata)
 * are always written by the service, so they carry no DB-level default. The
 * three indexes back the substrate's read paths: by matter, by (matter,type),
 * and by (type,state) for cross-caseload compliance sweeps.
 */
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const workflows = sqliteTable(
  "workflows",
  {
    id: text("id").primaryKey(),
    matterId: text("matter_id").notNull(),
    type: text("type").notNull(),
    state: text("state").notNull(),
    machineId: text("machine_id").notNull(),
    requiredRoles: text("required_roles", { mode: "json" }).$type<readonly string[]>().notNull(),
    participants: text("participants", { mode: "json" }).$type<readonly unknown[]>().notNull(),
    scheduledAt: text("scheduled_at"),
    heldAt: text("held_at"),
    noticeSentAt: text("notice_sent_at"),
    recessStartedAt: text("recess_started_at"),
    recessEndsAt: text("recess_ends_at"),
    finalizedAt: text("finalized_at"),
    metadata: text("metadata", { mode: "json" }).$type<Readonly<Record<string, unknown>>>().notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  // Object form (the form drizzle 0.36.x supports; the IDE may flag a
  // newer-version deprecation, but the array form does not compile here). These
  // index declarations document intent; the live table + indexes are created by
  // ensureWorkflowTables (raw SQL), which this DDL must mirror.
  (t) => ({
    byMatter: index("idx_workflows_by_matter").on(t.matterId),
    byMatterType: index("idx_workflows_by_matter_type").on(t.matterId, t.type),
    byState: index("idx_workflows_by_state").on(t.type, t.state),
  }),
);

export const workflowSchemaTables = [workflows] as const;
