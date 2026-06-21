/**
 * The `meetings` table — the ARD event sidecar. Lifecycle timestamps
 * (convened/recess/adjourned) are null until the event occurs; `attendees` is a
 * small inline JSON array. Faithful to plugin2's meeting schema.
 */
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const meetings = sqliteTable(
  "meetings",
  {
    id: text("id").primaryKey(),
    matterId: text("matter_id").notNull(),
    workflowId: text("workflow_id").notNull(),
    iepDocId: text("iep_doc_id").notNull(),
    iepDocVersionN: integer("iep_doc_version_n"),
    scheduledAt: text("scheduled_at").notNull(),
    location: text("location").notNull().default(""),
    convenedAt: text("convened_at"),
    recessStartedAt: text("recess_started_at"),
    adjournedAt: text("adjourned_at"),
    attendees: text("attendees", { mode: "json" }).notNull().default("[]"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    byMatter: index("idx_meetings_by_matter").on(t.matterId),
    byWorkflow: index("idx_meetings_by_workflow").on(t.workflowId),
  }),
);

export const meetingSchemaTables = [meetings] as const;
