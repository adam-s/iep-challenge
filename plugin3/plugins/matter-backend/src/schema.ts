/**
 * The `doc_matters` table — the matter (case) record. `identifiers` is a JSON
 * bag of external ids (SIS id, state id, …) defaulting to an empty object.
 * Faithful to plugin2's matter schema.
 */
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const matters = sqliteTable("doc_matters", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  identifiers: text("identifiers", { mode: "json" }).notNull().default("{}"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const matterSchemaTables = [matters] as const;
