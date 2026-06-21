import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const workflows = sqliteTable(
  "workflows",
  {
    id: text("id").primaryKey(),
    matterId: text("matter_id").notNull(),
    type: text("type").notNull(),
    // Mirror of the xstate machine snapshot's current state value.
    state: text("state").notNull(),
    // The qualified machine name (e.g. "iep-meeting.ardLifecycle") so
    // the framework knows which machine to hydrate the snapshot
    // against. Required because workflows are keyed by id, not by
    // machine — one matter can have ARD + reevaluation + amendment
    // workflows live at the same time.
    machineId: text("machine_id").notNull(),
    // JSON columns; API guarantees values are always provided at
    // insert time, so no DB-level default is needed.
    requiredRoles: text("required_roles", { mode: "json" })
      .$type<readonly string[]>()
      .notNull(),
    participants: text("participants", { mode: "json" })
      .$type<readonly unknown[]>()
      .notNull(),
    scheduledAt: text("scheduled_at"),
    heldAt: text("held_at"),
    noticeSentAt: text("notice_sent_at"),
    recessStartedAt: text("recess_started_at"),
    recessEndsAt: text("recess_ends_at"),
    finalizedAt: text("finalized_at"),
    metadata: text("metadata", { mode: "json" })
      .$type<Readonly<Record<string, unknown>>>()
      .notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    byMatter: index("idx_workflows_by_matter").on(t.matterId),
    byMatterType: index("idx_workflows_by_matter_type").on(t.matterId, t.type),
    byState: index("idx_workflows_by_state").on(t.type, t.state),
  }),
);

export const workflowSchemaTables = [workflows] as const;
