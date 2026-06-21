/**
 * Drizzle table schema owned by `@plugin/plugin-feed`.
 *
 * The feed plugin is PURE INFRASTRUCTURE — the schema below
 * has zero knowledge of PWN, consent, meetings, or any IEP-
 * domain concept. `kind` is typed as `text` (free-form
 * string) so each domain plugin can document its own
 * vocabulary without the feed plugin enumerating it.
 *
 * SQLite-flavored after D-0042. JSON-mode columns hold
 * structured arrays (recipientPersonIds, tags, citations,
 * acknowledgedByPersonIds) as JSON text the runtime
 * decodes.
 *
 * Names prefixed `feed_*` so they don't collide with other
 * plugin tables in the host tableRegistry.
 */
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * The unified post store. Every relevant event in the
 * system — a meeting milestone, a decision, a consent
 * decision, a notice, a procedural-safeguards delivery, a
 * signature, an audit-significant action, a human-authored
 * message — is one row in this table.
 *
 * Idempotency: re-publishing the same `(sourcePlugin,
 * sourceId)` updates the row in place. The synthetic `id`
 * column is derived `${sourcePlugin}:${sourceId}` so
 * publishers can compose drill routes against the post-id
 * without first calling publishPost.
 */
// Note: a unique index on (sourcePlugin, sourceId) is
// implicit — the `id` PK is derived `${sourcePlugin}:${sourceId}`,
// so duplicate (sourcePlugin, sourceId) pairs are blocked by the
// PK constraint. No separate uniqueIndex declaration needed.
export const feedPosts = sqliteTable("feed_posts", {
  /** Derived `${sourcePlugin}:${sourceId}`. */
  id: text("id").primaryKey(),
  sourcePlugin: text("source_plugin").notNull(),
  sourceId: text("source_id").notNull(),
  /** CANONICAL anchor — every post belongs to exactly one
   *  student. Enforced by the feed plugin's API contract;
   *  publishers that don't supply a studentId throw. */
  studentId: text("student_id").notNull(),
  /** Free-form domain-token. The feed plugin treats this
   *  as opaque. */
  kind: text("kind").notNull(),
  /** Person id of the human author, null = system. */
  authorPersonId: text("author_person_id"),
  /** Override label when the author is a system actor. */
  authorLabel: text("author_label"),
  /** Optional eyebrow above the body. */
  summary: text("summary"),
  body: text("body").notNull(),
  /** JSON string[] — domain-defined tag chips. */
  tags: text("tags", { mode: "json" }),
  /** JSON string[] — statute / regulation citations. */
  citations: text("citations", { mode: "json" }),
  /** Optional drill target — the route a reader navigates to. */
  drillRoute: text("drill_route"),
  /** JSON string[] — recipient persona ids (DM scoping). */
  recipientPersonIds: text("recipient_person_ids", { mode: "json" }),
  /** JSON string[] — persona-kind visibility allowlist. */
  visibility: text("visibility", { mode: "json" }),
  /** Parent post id for replies. */
  parentPostId: text("parent_post_id"),
  /** Visual tone (free-form for same encapsulation as kind). */
  tone: text("tone").notNull(),
  /** ISO timestamp the post was authored / event occurred. */
  publishedAt: text("published_at").notNull(),
  /** ISO timestamp when the post was pinned. */
  pinnedAt: text("pinned_at"),
  /** ISO timestamp until which the post is snoozed. */
  snoozedUntilAt: text("snoozed_until_at"),
  /** ISO timestamp when the post was archived. */
  archivedAt: text("archived_at"),
  /** JSON string[] — person ids who acknowledged this post. */
  acknowledgedByPersonIds: text("acknowledged_by_person_ids", {
    mode: "json",
  }),
});

export type FeedPostRow = typeof feedPosts.$inferSelect;
export type NewFeedPostRow = typeof feedPosts.$inferInsert;

/**
 * Per-persona, per-thread composition draft (M5c).
 *
 * Keyed by `(personaId, threadId | "new")` so each viewer
 * has at most one in-flight draft per thread + one
 * unstarted-thread draft. Reopening the composer restores
 * the draft; sending clears it.
 */
export const feedDrafts = sqliteTable("feed_drafts", {
  /** Derived `${personaId}:${threadId ?? "new"}:${studentId ?? "new"}`. */
  id: text("id").primaryKey(),
  personaId: text("persona_id").notNull(),
  /** Thread the draft replies into. Null for a brand-new
   *  thread (in which case studentId carries the anchor). */
  threadId: text("thread_id"),
  /** Anchor student for compose drafts; mirrors the parent
   *  post for replies. */
  studentId: text("student_id"),
  body: text("body").notNull(),
  /** JSON string[] — recipient ids the composer captured. */
  recipientPersonIds: text("recipient_person_ids", { mode: "json" }),
  /** Mode the composer was in (compose / reply / reply-all /
   *  forward). Restored as the active mode on reopen. */
  mode: text("mode").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type FeedDraftRow = typeof feedDrafts.$inferSelect;
