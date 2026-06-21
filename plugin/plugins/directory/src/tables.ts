/**
 * Drizzle table backing runtime-added persons.
 *
 * Iter 71 (admin provisioning). The directory plugin was YAML-only
 * until now; this table holds people the administrator added through
 * the UI at runtime. `directoryApi.list()` reads the union of YAML
 * config + this table, so a freshly-added teacher appears in the
 * topbar switcher / participant pickers / persona-aware surfaces
 * immediately.
 *
 * Schema mirrors `Person` from schema.ts — id, kind, displayName —
 * plus `createdAt` for audit / sort.
 */
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const addedPersons = sqliteTable("directory_added_persons", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: text("created_at").notNull(),
});
