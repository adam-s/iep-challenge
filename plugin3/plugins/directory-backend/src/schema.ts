/**
 * The `directory_edges` table — relationship triples (subject → predicate →
 * object) with temporal validity. subject is a person (party id), object is a
 * matter/student id. `start_at`/`end_at` bound the edge's active window (null =
 * open); revocation sets `end_at`. Two indexes back the read paths: by subject
 * (load a principal's edges for a decision) and by object (who relates to a
 * matter). Faithful to plugin2's directory_edges, with generalized
 * subject/object column names that match the rights Edge triple.
 */
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const directoryEdges = sqliteTable(
  "directory_edges",
  {
    id: text("id").primaryKey(),
    predicate: text("predicate").notNull(),
    subjectId: text("subject_id").notNull(),
    objectId: text("object_id").notNull(),
    startAt: text("start_at"),
    endAt: text("end_at"),
    grantedBy: text("granted_by"),
    // Editable per-relationship detail (JSON RelationshipAttributes); "{}" when none.
    attributes: text("attributes").notNull().default("{}"),
    // Provenance: 'manual' rows are human-authored and never touched by a sync;
    // source-owned rows are reconciled (updated/soft-ended) against the source.
    source: text("source").notNull().default("manual"),
    externalId: text("external_id"),
    syncedAt: text("synced_at"),
  },
  (t) => ({
    bySubject: index("idx_directory_edges_by_subject").on(t.subjectId, t.predicate),
    byObject: index("idx_directory_edges_by_object").on(t.objectId, t.predicate),
    bySource: index("idx_directory_edges_by_source").on(t.source),
  }),
);

/**
 * The `directory_people` table — the person registry (the SUBJECTS of edges as
 * first-class records). `active` is the soft-delete flag (0/1); a deactivated
 * person is retained so existing edges + history never dangle. Indexed by
 * display_name for the admin table's name-ordered paging.
 */
export const directoryPeople = sqliteTable(
  "directory_people",
  {
    id: text("id").primaryKey(),
    displayName: text("display_name").notNull(),
    kind: text("kind").notNull(),
    email: text("email"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    // Provenance (see directory_edges): sync matches its own rows by
    // (source, external_id) and never touches manual ones.
    source: text("source").notNull().default("manual"),
    externalId: text("external_id"),
    syncedAt: text("synced_at"),
  },
  (t) => ({
    byName: index("idx_directory_people_by_name").on(t.displayName),
    byExternal: index("idx_directory_people_by_external").on(t.source, t.externalId),
  }),
);

export const directorySchemaTables = [directoryEdges, directoryPeople] as const;
