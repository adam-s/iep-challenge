/**
 * Drizzle table schemas owned by plugin-example.
 *
 * SQLite-flavored after D-0042. The host binds a better-sqlite3
 * Drizzle client in apps/host/src/boot.ts; queries run against a
 * single file (default `apps/host/.data/plugin_host.sqlite`).
 *
 * Timestamps are stored as ISO 8601 strings (text) — SQLite has no
 * native timestamp type and ISO text is human-inspectable + sorts
 * lexicographically the same as chronologically.
 */
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const meetings = sqliteTable("example_meetings", {
  id: text("id").primaryKey(),
  topic: text("topic").notNull(),
  scheduledAt: text("scheduled_at").notNull(),
  createdBy: text("created_by").notNull(),
});

export type Meeting = typeof meetings.$inferSelect;
export type NewMeeting = typeof meetings.$inferInsert;
