/**
 * Drizzle table schemas owned by plugin-audiences.
 *
 * SQLite-flavored after D-0042.
 *
 * `audiences_broadcasts` records every broadcast send: which
 * audience received what body, when, by whom. The Phase 8
 * `sendBroadcast` server action writes a row here on success and
 * emits a paired audit record.
 */
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const audiencesBroadcasts = sqliteTable("audiences_broadcasts", {
  id: text("id").primaryKey(),
  audienceId: text("audience_id").notNull(),
  body: text("body").notNull(),
  sentAt: text("sent_at").notNull(),
  sentBy: text("sent_by").notNull(),
});

export type AudiencesBroadcast = typeof audiencesBroadcasts.$inferSelect;
export type NewAudiencesBroadcast = typeof audiencesBroadcasts.$inferInsert;
