/**
 * Directory tables — one polymorphic edge table + one party table.
 *
 * `directory_edges` holds every rights-graph edge regardless of
 * relationship kind. The `predicate` column distinguishes
 * CASE_MANAGES / GUARDIAN_OF / TEACHES / IS_STUDENT (and any future
 * predicate the directory plugin declares). The framework's
 * polymorphic edge projection reads `predicate` per row, so adding
 * a new edge predicate is a one-line manifest contribution — no new
 * table, no new projection, no new code path.
 *
 * Temporal columns: half-open `[startAt, endAt)`. An edge with both
 * bounds null is always active. An edge with startAt in the future
 * or endAt in the past is filtered out at canPerform time.
 *
 * studentId is the Matter.id when the matter is type=student.
 * Directory doesn't import @plugin/document to stay structurally
 * light; the convention is enforced in seed-relationships.ts and at
 * the call site.
 */
import type { TableContribution } from "@plugin/core";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const directoryEdges = sqliteTable(
  "directory_edges",
  {
    id: text("id").primaryKey(),
    predicate: text("predicate").notNull(),
    personId: text("person_id").notNull(),
    studentId: text("student_id").notNull(),
    startAt: text("start_at"),
    endAt: text("end_at"),
    grantedBy: text("granted_by"),
  },
  (t) => ({

    

    
    
    byObject: index("idx_directory_edges_by_object").on(
      t.studentId,
      t.predicate,
    ),
    bySubject: index("idx_directory_edges_by_subject").on(
      t.personId,
      t.predicate,
    ),
  }),
);

export const addedPersons = sqliteTable("directory_added_persons", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  kind: text("kind").notNull(),
  role: text("role").notNull(),
  initials: text("initials").notNull(),
  createdAt: text("created_at").notNull(),
  createdByPartyId: text("created_by_party_id").notNull(),
});

export const directoryTables = [directoryEdges, addedPersons] as const;

export const directoryTableContribution: Readonly<
  Record<string, TableContribution>
> = {
  directoryEdges: directoryEdges as unknown as TableContribution,
  addedPersons: addedPersons as unknown as TableContribution,
};
