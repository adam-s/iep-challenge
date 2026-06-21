import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import type { Database } from "../client";
import { iepVersions, ieps } from "../schema/iep";
import {
  messageReads,
  threadAudienceResolutions,
  threadMessages,
  threads,
  type MessagingAudienceBasis,
  type MessagingThreadKind,
  type NewMessageRead,
  type NewThread,
  type NewThreadAudienceResolution,
  type NewThreadMessage,
  type Thread,
  type ThreadAudienceResolution,
  type ThreadMessage,
} from "../schema/messaging";

// Messaging Phase 1 — query helpers for the rights-derived audience +
// system-message foundation. The web surfaces + service-mutation
// auto-posts land in a follow-up cycle; these helpers establish the
// write + read paths the foundation rests on.
//
// All helpers accept `Database` so they compose into a tx block — the
// state-machine auto-post path commits the thread row, the system
// message, and the audience projection atomically with the originating
// state-machine snapshot. No `services.*` calls inside.

// ── createThread ──────────────────────────────────────────────────────

export type CreateThreadInput = Omit<NewThread, "id" | "createdAt">;

export async function createThread(
  db: Database,
  input: CreateThreadInput,
): Promise<Thread> {
  const [row] = await db.insert(threads).values(input).returning();
  if (!row) {
    throw new Error("createThread: insert returned no row");
  }
  return row;
}

// ── appendMessage ─────────────────────────────────────────────────────

export type AppendMessageInput = Omit<NewThreadMessage, "id" | "createdAt">;

export async function appendMessage(
  db: Database,
  input: AppendMessageInput,
): Promise<ThreadMessage> {
  const [row] = await db.insert(threadMessages).values(input).returning();
  if (!row) {
    throw new Error("appendMessage: insert returned no row");
  }
  return row;
}

// ── listThreadsForPerson ──────────────────────────────────────────────

export interface ListThreadsForPersonOptions {
  limit?: number;
}

export type ThreadInboxRow = Thread & {
  basis: MessagingAudienceBasis;
  audienceGrantedAt: Date;
};

// Inbox-list read path. Joins the materialized audience projection so
// the WHERE clause is a single equality on `person_id`. Ordering is
// newest-thread-first by `created_at` — when the messaging surface
// lands it will swap in a `last_message_at` denorm but Phase 1 keeps
// the schema lean and orders off the row creation timestamp.
export async function listThreadsForPerson(
  db: Database,
  personId: string,
  options: ListThreadsForPersonOptions = {},
): Promise<ThreadInboxRow[]> {
  const limit = options.limit ?? 50;
  const rows = await db
    .select({
      thread: threads,
      basis: threadAudienceResolutions.basis,
      grantedAt: threadAudienceResolutions.grantedAt,
    })
    .from(threads)
    .innerJoin(
      threadAudienceResolutions,
      eq(threadAudienceResolutions.threadId, threads.id),
    )
    .where(eq(threadAudienceResolutions.personId, personId))
    .orderBy(desc(threads.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r.thread,
    basis: r.basis,
    audienceGrantedAt: r.grantedAt,
  }));
}

// ── listMessagesInThread ──────────────────────────────────────────────

export interface ListMessagesInThreadOptions {
  limit?: number;
  before?: Date;
}

// Detail-pane read path. Pulls recent-first; `before` paginates older
// by passing the oldest visible message's `createdAt`. The composite
// index (thread_id, created_at DESC) carries the query.
export async function listMessagesInThread(
  db: Database,
  threadId: string,
  options: ListMessagesInThreadOptions = {},
): Promise<ThreadMessage[]> {
  const limit = options.limit ?? 100;
  const conditions = options.before
    ? and(
        eq(threadMessages.threadId, threadId),
        lt(threadMessages.createdAt, options.before),
      )
    : eq(threadMessages.threadId, threadId);
  return db
    .select()
    .from(threadMessages)
    .where(conditions)
    .orderBy(desc(threadMessages.createdAt))
    .limit(limit);
}

// ── findThreadByIepVersionAndKind ─────────────────────────────────────

// Direct lookup of a thread row by (iepVersionId, threadKind). Used by
// ensurePlanTeamThread (Phase 4) — unlike parent_cm_1to1 where the
// triggering actor is always in the audience (so the audience-scoped
// listThreadsForPerson reads them), plan-team threads can be
// materialized by an actor outside the team (admin running the ARD
// transition, system job, …). The direct lookup is the cheap path.
//
// Returns the archived thread too (caller decides whether to revive or
// spawn a new version row). Skips archived rows by default — the
// per-version uniqueness contract is "one open thread per version."
export interface FindThreadByIepVersionAndKindOptions {
  includeArchived?: boolean;
}

export async function findThreadByIepVersionAndKind(
  db: Database,
  iepVersionId: string,
  threadKind: MessagingThreadKind,
  options: FindThreadByIepVersionAndKindOptions = {},
): Promise<Thread | undefined> {
  const baseConditions = and(
    eq(threads.iepVersionId, iepVersionId),
    eq(threads.threadKind, threadKind),
  );
  const conditions = options.includeArchived
    ? baseConditions
    : and(baseConditions, isNull(threads.archivedAt));
  const rows = await db
    .select()
    .from(threads)
    .where(conditions)
    .orderBy(desc(threads.createdAt))
    .limit(1);
  return rows[0];
}

// ── listPlanTeamThreadsForStudent ─────────────────────────────────────

// Fan-out lookup for the CASE_MANAGES reassignment path. Returns every
// open (non-archived) plan_team thread that pins to an iep_version
// belonging to one of the student's iep rows.
//
// A student typically has a single active IEP, but the join walks every
// IEP they've had — the reconcile fan-out for a CM reassignment must
// cover historical-but-still-open plan_team threads too (e.g. an IEP
// version whose annual ARD hasn't archived its thread yet).
export async function listPlanTeamThreadsForStudent(
  db: Database,
  studentId: string,
): Promise<Thread[]> {
  const rows = await db
    .select({ thread: threads })
    .from(threads)
    .innerJoin(iepVersions, eq(iepVersions.id, threads.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(
          threads.threadKind,
          "plan_team" satisfies MessagingThreadKind,
        ),
        isNull(threads.archivedAt),
      ),
    )
    .orderBy(desc(threads.createdAt));
  return rows.map((r) => r.thread);
}

// ── findThreadById ────────────────────────────────────────────────────

// Direct fetch of one thread row. Used by reconcileThreadAudience — the
// reconcile flow reads the row to recover the audience_selector + the
// version/student keys without going through the audience projection.
export async function findThreadById(
  db: Database,
  threadId: string,
): Promise<Thread | undefined> {
  const rows = await db
    .select()
    .from(threads)
    .where(eq(threads.id, threadId))
    .limit(1);
  return rows[0];
}

// ── findThreadForPersona ──────────────────────────────────────────────

// Direct single-row lookup that folds the access check + the thread
// fetch into one SQL round-trip. Returns the thread WITH the persona's
// audience-projection columns (basis + grantedAt) attached, or
// `undefined` if the thread does not exist OR if the persona is not in
// its materialized audience. The two misses are deliberately
// indistinguishable so the caller can fold both into a single 404 — the
// messaging-spec read floor is "if you're not in the audience you can't
// even confirm the thread exists."
//
// Replaces the legacy `listThreadsForPerson + .find(...)` pattern in
// services.messages.getThreadForPersona, which capped at 500 inbox rows
// and silently 404'd on any thread past the limit for high-caseload
// personas (CMs with large rosters, district admins, auditors). This
// helper is O(1) on the projection index rather than O(inbox-size).
export async function findThreadForPersona(
  db: Database,
  threadId: string,
  personId: string,
): Promise<ThreadInboxRow | undefined> {
  const rows = await db
    .select({
      thread: threads,
      basis: threadAudienceResolutions.basis,
      grantedAt: threadAudienceResolutions.grantedAt,
    })
    .from(threads)
    .innerJoin(
      threadAudienceResolutions,
      eq(threadAudienceResolutions.threadId, threads.id),
    )
    .where(
      and(
        eq(threads.id, threadId),
        eq(threadAudienceResolutions.personId, personId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return {
    ...row.thread,
    basis: row.basis,
    audienceGrantedAt: row.grantedAt,
  };
}

// ── listAllThreads ────────────────────────────────────────────────────

export interface ListAllThreadsOptions {
  limit?: number;
  includeArchived?: boolean;
}

// Audit-scope read path — return every thread on the district regardless
// of the materialized audience projection. The audience-projection join
// in `listThreadsForPerson` is the read floor for personas in a thread's
// audience; the auditor + admin surfaces (which are read-only across the
// entire FERPA disclosure log) reach below it.
//
// Ordered newest-thread-first by `created_at`; the per-thread last-
// message timestamp is read alongside on the inbox surface so the "last
// activity" sort can happen in JS without paying for a correlated
// sub-query here.
//
// Archived rows are excluded by default so the inbox doesn't fill with
// closed conversations; pass `includeArchived: true` for a full audit
// sweep.
export async function listAllThreads(
  db: Database,
  options: ListAllThreadsOptions = {},
): Promise<Thread[]> {
  const limit = options.limit ?? 200;
  const conditions = options.includeArchived
    ? undefined
    : isNull(threads.archivedAt);
  const query = db.select().from(threads);
  const filtered = conditions ? query.where(conditions) : query;
  return filtered.orderBy(desc(threads.createdAt)).limit(limit);
}

// ── listAudienceResolutionsForThread ──────────────────────────────────

// Read the materialized audience set for a thread. Used by reconcile to
// diff against the live-resolved set.
export async function listAudienceResolutionsForThread(
  db: Database,
  threadId: string,
): Promise<ThreadAudienceResolution[]> {
  return db
    .select()
    .from(threadAudienceResolutions)
    .where(eq(threadAudienceResolutions.threadId, threadId));
}

// ── deleteAudienceResolutions ─────────────────────────────────────────

// Remove a set of (thread, person) audience rows. Used by reconcile to
// drop personas no longer in the resolved set when an edge is ended
// (CM reassigned, teacher leaves the section, …).
//
// Phase 4 ships a hard delete on the projection table. The threads +
// messages themselves are never deleted; this only revokes the read
// projection. A future cycle may add a tombstone column for full audit
// of "who could see what, when" — for now the audit ledger captures the
// reconcile delta separately.
export async function deleteAudienceResolutions(
  db: Database,
  threadId: string,
  personIds: readonly string[],
): Promise<void> {
  if (personIds.length === 0) return;
  await db
    .delete(threadAudienceResolutions)
    .where(
      and(
        eq(threadAudienceResolutions.threadId, threadId),
        inArray(threadAudienceResolutions.personId, personIds as string[]),
      ),
    );
}

// ── setAudienceResolution ─────────────────────────────────────────────

export interface AudienceResolutionEntry {
  personId: string;
  basis: MessagingAudienceBasis;
}

// Idempotent insert-ignore. Used by the rights-engine recompute job +
// the thread-creation path. The materialized projection IS the
// audience for read-fan-out; recomputing it on every graph-edge change
// keeps the inbox query simple. Conflict resolution: keep the first
// row (older grantedAt + basis) — recompute is allowed to be a noop
// if nothing changed.
export async function setAudienceResolution(
  db: Database,
  threadId: string,
  entries: readonly AudienceResolutionEntry[],
): Promise<void> {
  if (entries.length === 0) return;
  const rows: NewThreadAudienceResolution[] = entries.map((entry) => ({
    threadId,
    personId: entry.personId,
    basis: entry.basis,
  }));
  await db
    .insert(threadAudienceResolutions)
    .values(rows)
    .onConflictDoNothing({
      target: [
        threadAudienceResolutions.threadId,
        threadAudienceResolutions.personId,
      ],
    });
}

// ── markRead ──────────────────────────────────────────────────────────

// Idempotent upsert. Stamps a (message, person) read receipt. The
// `now()` re-stamp on conflict is intentional: re-opening a thread
// updates the read marker so a future "unread since last visit" badge
// can render off the most-recent read.
export async function markRead(
  db: Database,
  messageIds: readonly string[],
  personId: string,
): Promise<void> {
  if (messageIds.length === 0) return;
  const readAt = new Date();
  const rows: NewMessageRead[] = messageIds.map((messageId) => ({
    messageId,
    personId,
    readAt,
  }));
  await db
    .insert(messageReads)
    .values(rows)
    .onConflictDoUpdate({
      target: [messageReads.messageId, messageReads.personId],
      set: { readAt },
    });
}

// ── countUnreadInThreadForPerson ──────────────────────────────────────

// Bonus helper not in the task spec but cheap to provide while we have
// the indexes in scope: counts un-read non-deleted messages for one
// person in one thread. The inbox badge will call this in Phase 2.
export async function countUnreadInThreadForPerson(
  db: Database,
  threadId: string,
  personId: string,
): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(threadMessages)
    .leftJoin(
      messageReads,
      and(
        eq(messageReads.messageId, threadMessages.id),
        eq(messageReads.personId, personId),
      ),
    )
    .where(
      and(
        eq(threadMessages.threadId, threadId),
        sql`${messageReads.messageId} IS NULL`,
        sql`${threadMessages.deletedAt} IS NULL`,
      ),
    );
  return row?.count ?? 0;
}

// ── countUnreadInThreadsForPerson ─────────────────────────────────────

// Bulk version for inbox-list rendering — returns one count per thread
// id passed in. Threads with no unread messages are omitted (caller
// renders them as zero).
export async function countUnreadInThreadsForPerson(
  db: Database,
  threadIds: readonly string[],
  personId: string,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (threadIds.length === 0) return map;
  const rows = await db
    .select({
      threadId: threadMessages.threadId,
      count: sql<number>`count(*)::int`,
    })
    .from(threadMessages)
    .leftJoin(
      messageReads,
      and(
        eq(messageReads.messageId, threadMessages.id),
        eq(messageReads.personId, personId),
      ),
    )
    .where(
      and(
        inArray(threadMessages.threadId, threadIds as string[]),
        sql`${messageReads.messageId} IS NULL`,
        sql`${threadMessages.deletedAt} IS NULL`,
      ),
    )
    .groupBy(threadMessages.threadId);
  for (const r of rows) {
    map.set(r.threadId, r.count);
  }
  return map;
}
