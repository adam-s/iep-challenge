/**
 * @plugin/plugin-feed store — SQLite-backed CRUD against
 * the `feed_posts` table.
 *
 * The store implements the FeedApi contract, plus the
 * persona-visibility filtering rules:
 *
 *   - Admin + auditor personas see every post (universal
 *     visibility).
 *   - For every other persona kind, a post is visible iff:
 *     (a) The post has no `recipientPersonIds` set, AND no
 *         `visibility` allowlist OR the viewer's
 *         personaKind is in `visibility`, AND the viewer
 *         has access to the post's `studentId` (the caller
 *         scopes this via `studentIds` or `studentId`); OR
 *     (b) The post's `recipientPersonIds` includes the
 *         viewer's `personaId`.
 *
 * Threading: the store provides `getThread(rootPostId)`
 * which walks the `parentPostId` lineage in BOTH
 * directions — from the root descending through replies
 * and (for safety) from the queried id ascending to the
 * actual root in case the caller passed a leaf id.
 */
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { hmrSingleton } from "@plugin/runtime";
import {
  feedDrafts,
  feedPosts,
  type FeedDraftRow,
  type FeedPostRow,
} from "./tables.js";
import type {
  FeedApi,
  FeedDraft,
  FeedPost,
  FeedPostTone,
  ListPostsOptions,
  PublishPostInput,
} from "./apiRefs.js";

// ── DB binding ─────────────────────────────────────────────────

interface DbSlot {
  db: BetterSQLite3Database | undefined;
}

const slot = hmrSingleton<DbSlot>("plugin-feed.store-db", () => ({
  db: undefined,
}));

export function bindFeedStoreDb(db: BetterSQLite3Database): void {
  slot.read().db = db;
}

function requireDb(): BetterSQLite3Database {
  const db = slot.read().db;
  if (db === undefined) {
    throw new Error(
      "feed store: no SQLite client bound. Call bindFeedStoreDb(db) from " +
        "plugin activate() before invoking getFeedStore().",
    );
  }
  return db;
}

// ── Mapping ────────────────────────────────────────────────────

function postIdFor(sourcePlugin: string, sourceId: string): string {
  return `${sourcePlugin}:${sourceId}`;
}

function isKnownTone(value: string): value is FeedPostTone {
  return (
    value === "neutral" ||
    value === "accent" ||
    value === "success" ||
    value === "warn" ||
    value === "danger" ||
    value === "info"
  );
}

function readStringArray(v: unknown): readonly string[] | undefined {
  if (Array.isArray(v)) return v as readonly string[];
  return undefined;
}

function mapRow(r: FeedPostRow): FeedPost {
  const tone: FeedPostTone = isKnownTone(r.tone) ? r.tone : "neutral";
  const tags = readStringArray(r.tags);
  const citations = readStringArray(r.citations);
  const recipientPersonIds = readStringArray(r.recipientPersonIds);
  const visibility = readStringArray(r.visibility);
  const acknowledgedByPersonIds = readStringArray(r.acknowledgedByPersonIds);
  return {
    id: r.id,
    sourcePlugin: r.sourcePlugin,
    sourceId: r.sourceId,
    studentId: r.studentId,
    kind: r.kind,
    authorPersonId: r.authorPersonId ?? null,
    body: r.body,
    tone,
    publishedAt: r.publishedAt,
    ...(r.authorLabel !== null ? { authorLabel: r.authorLabel } : {}),
    ...(r.summary !== null ? { summary: r.summary } : {}),
    ...(tags !== undefined ? { tags } : {}),
    ...(citations !== undefined ? { citations } : {}),
    ...(r.drillRoute !== null ? { drillRoute: r.drillRoute } : {}),
    ...(recipientPersonIds !== undefined ? { recipientPersonIds } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
    ...(r.parentPostId !== null ? { parentPostId: r.parentPostId } : {}),
    ...(r.pinnedAt !== null ? { pinnedAt: r.pinnedAt } : {}),
    ...(r.snoozedUntilAt !== null
      ? { snoozedUntilAt: r.snoozedUntilAt }
      : {}),
    ...(r.archivedAt !== null ? { archivedAt: r.archivedAt } : {}),
    ...(acknowledgedByPersonIds !== undefined
      ? { acknowledgedByPersonIds }
      : {}),
  };
}

function isUniversal(personaKind: string): boolean {
  return personaKind === "administrator" || personaKind === "auditor";
}

function isVisibleToPersona(
  post: FeedPost,
  personaId: string,
  personaKind: string,
): boolean {
  if (isUniversal(personaKind)) return true;
  // Direct-recipient channel: if the viewer is listed, the
  // post is visible regardless of other gates.
  if (
    post.recipientPersonIds !== undefined &&
    post.recipientPersonIds.includes(personaId)
  ) {
    return true;
  }
  // Persona-kind allowlist gate: if the post has a
  // visibility list, the viewer's kind must be on it.
  if (post.visibility !== undefined && post.visibility.length > 0) {
    if (!post.visibility.includes(personaKind)) return false;
  }
  return true;
}

// ── Public store ───────────────────────────────────────────────

/**
 * Helper: set one of the global lifecycle fields
 * (pinnedAt / snoozedUntilAt / archivedAt) on a post.
 * `value = null` clears the field. Bypasses the
 * sourcePlugin gate on `updatePost` because these are
 * inbox-side metadata gestures owned by the viewer, not by
 * the publishing plugin.
 */
function setLifecycleField(
  id: string,
  field: "pinnedAt" | "snoozedUntilAt" | "archivedAt",
  value: string | null,
): FeedPost | undefined {
  const db = requireDb();
  const exists = db
    .select({ id: feedPosts.id })
    .from(feedPosts)
    .where(eq(feedPosts.id, id))
    .all() as Array<{ id: string }>;
  if (exists.length === 0) return undefined;
  db.update(feedPosts)
    .set({ [field]: value } as Record<string, string | null>)
    .where(eq(feedPosts.id, id))
    .run();
  const updated = db
    .select()
    .from(feedPosts)
    .where(eq(feedPosts.id, id))
    .all()[0] as FeedPostRow | undefined;
  return updated === undefined ? undefined : mapRow(updated);
}

function draftIdFor(
  personaId: string,
  threadId: string | null,
  studentId: string | null,
): string {
  return `${personaId}:${threadId ?? "new"}:${studentId ?? "new"}`;
}

function mapDraftRow(row: {
  readonly id: string;
  readonly personaId: string;
  readonly threadId: string | null;
  readonly studentId: string | null;
  readonly body: string;
  readonly recipientPersonIds: unknown;
  readonly mode: string;
  readonly updatedAt: string;
}): FeedDraft {
  const recipients = readStringArray(row.recipientPersonIds);
  const mode = (
    ["compose", "reply", "reply-all", "forward"].includes(row.mode)
      ? row.mode
      : "compose"
  ) as FeedDraft["mode"];
  return {
    id: row.id,
    personaId: row.personaId,
    threadId: row.threadId,
    studentId: row.studentId,
    body: row.body,
    ...(recipients !== undefined ? { recipientPersonIds: recipients } : {}),
    mode,
    updatedAt: row.updatedAt,
  };
}

export function getFeedStore(): FeedApi {
  return {
    postIdFor,

    publishPost(input: PublishPostInput): FeedPost {
      const db = requireDb();
      const id = postIdFor(input.sourcePlugin, input.sourceId);
      const values = {
        id,
        sourcePlugin: input.sourcePlugin,
        sourceId: input.sourceId,
        studentId: input.studentId,
        kind: input.kind,
        authorPersonId: input.authorPersonId ?? null,
        authorLabel: input.authorLabel ?? null,
        summary: input.summary ?? null,
        body: input.body,
        tags: input.tags !== undefined ? [...input.tags] : null,
        citations:
          input.citations !== undefined ? [...input.citations] : null,
        drillRoute: input.drillRoute ?? null,
        recipientPersonIds:
          input.recipientPersonIds !== undefined
            ? [...input.recipientPersonIds]
            : null,
        visibility:
          input.visibility !== undefined ? [...input.visibility] : null,
        parentPostId: input.parentPostId ?? null,
        tone: input.tone,
        publishedAt: input.publishedAt,
        pinnedAt: input.pinnedAt ?? null,
        snoozedUntilAt: input.snoozedUntilAt ?? null,
        archivedAt: input.archivedAt ?? null,
        acknowledgedByPersonIds:
          input.acknowledgedByPersonIds !== undefined
            ? [...input.acknowledgedByPersonIds]
            : null,
      };
      db.insert(feedPosts)
        .values(values)
        .onConflictDoUpdate({ target: feedPosts.id, set: values })
        .run();
      const row = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      if (row === undefined) {
        throw new Error(
          `feed.publishPost: failed to read back inserted post ${id}`,
        );
      }
      return mapRow(row);
    },

    updatePost(id, patch, fromSourcePlugin) {
      const db = requireDb();
      const existingRow = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      if (existingRow === undefined) return undefined;
      if (existingRow.sourcePlugin !== fromSourcePlugin) {
        throw new Error(
          `feed.updatePost: plugin "${fromSourcePlugin}" cannot update ` +
            `post owned by "${existingRow.sourcePlugin}"`,
        );
      }
      const setValues: Partial<typeof existingRow> = {};
      // Only the patchable fields — sourcePlugin / sourceId
      // / id are immutable on update.
      if (patch.studentId !== undefined) setValues.studentId = patch.studentId;
      if (patch.kind !== undefined) setValues.kind = patch.kind;
      if (patch.authorPersonId !== undefined) {
        setValues.authorPersonId = patch.authorPersonId;
      }
      if (patch.authorLabel !== undefined) {
        setValues.authorLabel = patch.authorLabel;
      }
      if (patch.summary !== undefined) setValues.summary = patch.summary;
      if (patch.body !== undefined) setValues.body = patch.body;
      if (patch.tags !== undefined) {
        setValues.tags = patch.tags === null ? null : [...patch.tags];
      }
      if (patch.citations !== undefined) {
        setValues.citations =
          patch.citations === null ? null : [...patch.citations];
      }
      if (patch.drillRoute !== undefined) {
        setValues.drillRoute = patch.drillRoute;
      }
      if (patch.recipientPersonIds !== undefined) {
        setValues.recipientPersonIds =
          patch.recipientPersonIds === null
            ? null
            : [...patch.recipientPersonIds];
      }
      if (patch.visibility !== undefined) {
        setValues.visibility =
          patch.visibility === null ? null : [...patch.visibility];
      }
      if (patch.parentPostId !== undefined) {
        setValues.parentPostId = patch.parentPostId;
      }
      if (patch.tone !== undefined) setValues.tone = patch.tone;
      if (patch.publishedAt !== undefined) {
        setValues.publishedAt = patch.publishedAt;
      }
      // The lifecycle flags can be set OR cleared (null).
      if ("pinnedAt" in patch) setValues.pinnedAt = patch.pinnedAt ?? null;
      if ("snoozedUntilAt" in patch) {
        setValues.snoozedUntilAt = patch.snoozedUntilAt ?? null;
      }
      if ("archivedAt" in patch) {
        setValues.archivedAt = patch.archivedAt ?? null;
      }
      if (patch.acknowledgedByPersonIds !== undefined) {
        setValues.acknowledgedByPersonIds =
          patch.acknowledgedByPersonIds === null
            ? null
            : [...patch.acknowledgedByPersonIds];
      }
      db.update(feedPosts)
        .set(setValues)
        .where(eq(feedPosts.id, id))
        .run();
      const updatedRow = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      return updatedRow === undefined ? undefined : mapRow(updatedRow);
    },

    deletePost(id, fromSourcePlugin) {
      const db = requireDb();
      const existing = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      if (existing === undefined) return false;
      if (existing.sourcePlugin !== fromSourcePlugin) {
        throw new Error(
          `feed.deletePost: plugin "${fromSourcePlugin}" cannot delete ` +
            `post owned by "${existing.sourcePlugin}"`,
        );
      }
      db.delete(feedPosts).where(eq(feedPosts.id, id)).run();
      return true;
    },

    deletePostsBySource(sourcePlugin, sourceIds) {
      const db = requireDb();
      if (sourceIds.length === 0) return 0;
      const ids = sourceIds.map((sid) => postIdFor(sourcePlugin, sid));
      const before = db
        .select({ id: feedPosts.id })
        .from(feedPosts)
        .where(
          and(
            eq(feedPosts.sourcePlugin, sourcePlugin),
            inArray(feedPosts.id, ids),
          ),
        )
        .all() as Array<{ id: string }>;
      if (before.length === 0) return 0;
      db.delete(feedPosts)
        .where(
          and(
            eq(feedPosts.sourcePlugin, sourcePlugin),
            inArray(feedPosts.id, ids),
          ),
        )
        .run();
      return before.length;
    },

    resetSourcePlugin(sourcePlugin) {
      const db = requireDb();
      const before = db
        .select({ id: feedPosts.id })
        .from(feedPosts)
        .where(eq(feedPosts.sourcePlugin, sourcePlugin))
        .all() as Array<{ id: string }>;
      if (before.length === 0) return 0;
      db.delete(feedPosts)
        .where(eq(feedPosts.sourcePlugin, sourcePlugin))
        .run();
      return before.length;
    },

    listPosts(opts: ListPostsOptions): readonly FeedPost[] {
      const db = requireDb();
      // Drizzle SQLite can't easily express the persona-
      // visibility predicate (JSON-array contains check),
      // so the strategy is: filter the cheap predicates in
      // SQL, then post-filter the visibility + recipient
      // checks in JS. The expected row count is small
      // (per-student, per-meeting, or capped at limit),
      // so this is fine.
      const where = [];
      if (opts.studentId !== undefined) {
        where.push(eq(feedPosts.studentId, opts.studentId));
      }
      if (
        opts.studentIds !== undefined &&
        opts.studentIds.length > 0
      ) {
        where.push(inArray(feedPosts.studentId, [...opts.studentIds]));
      }
      if (opts.kinds !== undefined && opts.kinds.length > 0) {
        where.push(inArray(feedPosts.kind, [...opts.kinds]));
      }
      if (opts.sourcePlugin !== undefined) {
        where.push(eq(feedPosts.sourcePlugin, opts.sourcePlugin));
      }
      if (opts.rootPostsOnly === true) {
        where.push(isNull(feedPosts.parentPostId));
      }
      const baseQuery = db
        .select()
        .from(feedPosts)
        .orderBy(desc(feedPosts.publishedAt));
      const rows = (
        where.length === 0
          ? baseQuery.all()
          : baseQuery.where(and(...where)).all()
      ) as FeedPostRow[];

      const nowMs = Date.now();
      const out: FeedPost[] = [];
      for (const row of rows) {
        const post = mapRow(row);
        // Persona visibility.
        if (!isVisibleToPersona(post, opts.personaId, opts.personaKind)) {
          continue;
        }
        // recipientPersonId filter (only return posts addressed
        // to this person OR posts on a student in the
        // viewer's scope — the latter is covered by the
        // caller passing `studentIds`).
        if (opts.recipientPersonId !== undefined) {
          const isRecipient =
            post.recipientPersonIds !== undefined &&
            post.recipientPersonIds.includes(opts.recipientPersonId);
          const isOnViewerStudent =
            opts.studentIds !== undefined &&
            opts.studentIds.includes(post.studentId);
          if (!isRecipient && !isOnViewerStudent) continue;
        }
        // replies-only filter.
        if (opts.repliesOnly === true && post.parentPostId === undefined) {
          continue;
        }
        // Time-window filter.
        if (opts.from !== undefined) {
          const fromMs = Date.parse(opts.from);
          if (
            !Number.isNaN(fromMs) &&
            Date.parse(post.publishedAt) < fromMs
          ) {
            continue;
          }
        }
        if (opts.to !== undefined) {
          const toMs = Date.parse(opts.to);
          if (
            !Number.isNaN(toMs) &&
            Date.parse(post.publishedAt) >= toMs
          ) {
            continue;
          }
        }
        // Archive filter.
        if (
          opts.includeArchived !== true &&
          post.archivedAt !== undefined
        ) {
          continue;
        }
        // Snooze filter.
        if (
          opts.includeSnoozed !== true &&
          post.snoozedUntilAt !== undefined
        ) {
          const untilMs = Date.parse(post.snoozedUntilAt);
          if (!Number.isNaN(untilMs) && untilMs > nowMs) continue;
        }
        // Search filter (case-insensitive substring on
        // body + summary + authorLabel).
        if (opts.search !== undefined && opts.search.length > 0) {
          const needle = opts.search.toLowerCase();
          const haystack =
            `${post.body} ${post.summary ?? ""} ${post.authorLabel ?? ""}`.toLowerCase();
          if (!haystack.includes(needle)) continue;
        }
        out.push(post);
        const limit = opts.limit ?? 200;
        if (out.length >= limit) break;
      }
      return out;
    },

    pinPost(id, pinnedAt) {
      return setLifecycleField(id, "pinnedAt", pinnedAt);
    },
    snoozePost(id, snoozedUntilAt) {
      return setLifecycleField(id, "snoozedUntilAt", snoozedUntilAt);
    },
    archivePost(id, archivedAt) {
      return setLifecycleField(id, "archivedAt", archivedAt);
    },
    saveDraft(input) {
      const db = requireDb();
      const id = draftIdFor(input.personaId, input.threadId, input.studentId);
      const recipients =
        input.recipientPersonIds !== undefined
          ? [...input.recipientPersonIds]
          : null;
      const row = {
        id,
        personaId: input.personaId,
        threadId: input.threadId,
        studentId: input.studentId,
        body: input.body,
        recipientPersonIds: recipients,
        mode: input.mode,
        updatedAt: input.updatedAt,
      };
      db.insert(feedDrafts)
        .values(row)
        .onConflictDoUpdate({ target: feedDrafts.id, set: row })
        .run();
      return mapDraftRow({ ...row, recipientPersonIds: recipients });
    },
    listDraftsForPersona(personaId) {
      const db = requireDb();
      const rows = db
        .select()
        .from(feedDrafts)
        .where(eq(feedDrafts.personaId, personaId))
        .orderBy(desc(feedDrafts.updatedAt))
        .all() as FeedDraftRow[];
      return rows.map(mapDraftRow);
    },
    readDraft(personaId, threadId, studentId) {
      const db = requireDb();
      const id = draftIdFor(personaId, threadId, studentId);
      const row = db
        .select()
        .from(feedDrafts)
        .where(eq(feedDrafts.id, id))
        .all()[0] as FeedDraftRow | undefined;
      return row === undefined ? undefined : mapDraftRow(row);
    },
    deleteDraft(personaId, threadId, studentId) {
      const db = requireDb();
      const id = draftIdFor(personaId, threadId, studentId);
      const before = db
        .select({ id: feedDrafts.id })
        .from(feedDrafts)
        .where(eq(feedDrafts.id, id))
        .all() as Array<{ id: string }>;
      if (before.length === 0) return false;
      db.delete(feedDrafts).where(eq(feedDrafts.id, id)).run();
      return true;
    },

    markPostRead(id, personaId) {
      const db = requireDb();
      const row = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      if (row === undefined) return undefined;
      const existing = readStringArray(row.acknowledgedByPersonIds) ?? [];
      if (existing.includes(personaId)) return mapRow(row);
      const next = [...existing, personaId];
      db.update(feedPosts)
        .set({ acknowledgedByPersonIds: next })
        .where(eq(feedPosts.id, id))
        .run();
      const updated = db
        .select()
        .from(feedPosts)
        .where(eq(feedPosts.id, id))
        .all()[0] as FeedPostRow | undefined;
      return updated === undefined ? undefined : mapRow(updated);
    },

    getThread(rootPostId: string): readonly FeedPost[] {
      const db = requireDb();
      // Walk up to the actual root in case the caller
      // passed a leaf id.
      let cursor = rootPostId;
      const seen = new Set<string>();
      while (!seen.has(cursor)) {
        seen.add(cursor);
        const row = db
          .select()
          .from(feedPosts)
          .where(eq(feedPosts.id, cursor))
          .all()[0] as FeedPostRow | undefined;
        if (row === undefined) return [];
        if (row.parentPostId === null) break;
        cursor = row.parentPostId;
      }
      const trueRootId = cursor;
      // Now walk descending: BFS through children.
      const queue = [trueRootId];
      const visited = new Set<string>();
      const collected: FeedPostRow[] = [];
      while (queue.length > 0) {
        const id = queue.shift();
        if (id === undefined || visited.has(id)) continue;
        visited.add(id);
        const row = db
          .select()
          .from(feedPosts)
          .where(eq(feedPosts.id, id))
          .all()[0] as FeedPostRow | undefined;
        if (row === undefined) continue;
        collected.push(row);
        const children = db
          .select()
          .from(feedPosts)
          .where(eq(feedPosts.parentPostId, id))
          .all() as FeedPostRow[];
        for (const c of children) queue.push(c.id);
      }
      collected.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
      return collected.map(mapRow);
    },
  };
}

export { feedPosts } from "./tables.js";
export type { FeedPostRow } from "./tables.js";
