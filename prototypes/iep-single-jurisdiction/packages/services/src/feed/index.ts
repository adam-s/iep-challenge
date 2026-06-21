import "server-only";
import type { Database } from "@iep/data";
import { auditQueries, messagingQueries, rightsQueries } from "@iep/data";
import {
  threadAudienceResolutions,
  threadMessages,
} from "@iep/data/schema";
import type { ActingPersona, NodeKind } from "@iep/domain/rights";
import { deriveVisibility } from "@iep/domain/rights";
import { and, desc, eq, gt, sql } from "drizzle-orm";

// services.feed.listForPersona — the notifications stream a persona
// opens to see "what just happened on the kids I'm responsible for."
//
// Two source streams, merged into one timeline:
//
//   1. Audit events (audit_logs)
//        — every state-machine transition leaves an audit row. We
//          filter to the domain-meaningful resource kinds + verbs and
//          gate each row against the persona's rights-graph scope.
//
//   2. System-origin messages (messaging_messages WHERE origin =
//      "system") — the auto-posts written by mutations like
//      pwn.sent / consent.received / ard.consensus_reached. These are
//      already gated by the messaging audience-resolution projection,
//      so the gate here is "is the persona in the thread's audience?"
//
// Both streams collapse into a sorted-desc `FeedItem[]` so the surface
// renders one chronological list. Pagination cursor is `since` —
// callers pass the timestamp of the oldest visible item to fetch a
// newer page, or omit it for a fresh inbox load.
//
// No new tables; pure JOIN over audit_logs + messaging_messages +
// messaging_thread_audience_resolutions, gated by the same rights
// derivation the read surfaces use.

// ── FeedItem shape ────────────────────────────────────────────────────

export type FeedItem =
  | {
      kind: "audit_event";
      at: Date;
      action: string;
      resourceKind: string;
      resourceId: string;
      actorPersonId: string | null;
      studentId: string | null;
    }
  | {
      kind: "system_message";
      at: Date;
      threadId: string;
      messageId: string;
      systemKind: string;
      body: string;
      // The original structured payload that backed the auto-post. Page
      // renderers feed it to `renderSystemBodyForAudience` to re-voice the
      // body per audience (family vs. staff) — without it, the row falls
      // back to the persisted body, which may carry staff acronyms.
      relatedEvent: unknown;
      studentId: string | null;
    };

// ── Options ──────────────────────────────────────────────────────────

export interface ListForPersonaOptions {
  /** Cap the merged stream. Defaults to 50; max 200. */
  limit?: number;
  /** Cursor: only return items strictly newer than this. */
  since?: Date;
}

// ── Sub-service shape ────────────────────────────────────────────────

interface FeedServices {
  rights: {
    loadActingPersona: typeof rightsQueries.loadActingPersona;
    loadActiveEdges: typeof rightsQueries.loadActiveEdges;
  };
  audit: {
    list: typeof auditQueries.listAuditLogs;
    listForFeed: typeof auditQueries.listAuditLogsForFeed;
  };
  messages: {
    listAudienceResolutionsForThread: typeof messagingQueries.listAudienceResolutionsForThread;
  };
}

// Resource kinds we surface in the feed. Anything outside this set is
// filtered out — keeps housekeeping verbs (role.*, session.*) and any
// raw-graph noise off the persona's "what happened on my kids" stream.
//
// Note: the audit table uses the NodeKind enum which collapses some
// domain concepts — `evaluation`, `pwn`, `discipline_incident` from
// the spec all land as `resourceKind: "evidence"` or `"student"` in
// real audit rows. We filter by resourceKind here and then by the
// `action` prefix later to keep evidence-rows we actually want
// (evaluation.*, pwn.*) and drop evidence-rows we don't (e.g. raw
// notice writes that go through a separate code path).
const FEED_RESOURCE_KINDS: ReadonlyArray<NodeKind> = [
  "student",
  "iep_version",
  "meeting",
  "consent_record",
  "communication_thread",
  "evidence",
  "goal",
  "support",
];

// Action prefixes we treat as feed-worthy. Anything outside this set is
// chrome noise (session login, role provisioning, etc.) and gets
// dropped during the post-fetch filter.
const FEED_ACTION_PREFIXES: ReadonlyArray<string> = [
  "ard.",
  "iep.",
  "consent.",
  "evaluation.",
  "pwn.",
  "discipline.",
  "goal.",
  "support.",
  "meeting.",
  "message.system_posted",
  "section504.",
  "transfer.",
  "transition.",
];

const PERSONA_FULL_VISIBILITY: ReadonlyArray<string> = [
  "administrator",
  "auditor",
];

// ── listForPersona ────────────────────────────────────────────────────

/**
 * Build a feed stream for one persona. Joins gated audit events with
 * gated system messages and returns a sorted-desc, limit-capped slice.
 *
 * Accepts either a personId (we'll resolve the persona) or a pre-
 * resolved ActingPersona — call-sites that already loaded the persona
 * for an auth check skip the second roundtrip.
 */
export async function listForPersona(
  db: Database,
  services: FeedServices,
  personIdOrPersona: string | ActingPersona,
  options: ListForPersonaOptions = {},
): Promise<FeedItem[]> {
  const limit = Math.min(options.limit ?? 50, 200);

  // 1. Resolve persona + load active edges. The edges power both the
  //    visibility scope and the iepVersion → studentId fold below.
  const persona =
    typeof personIdOrPersona === "string"
      ? await services.rights.loadActingPersona(db, personIdOrPersona)
      : personIdOrPersona;
  if (!persona) return [];

  const edges = await services.rights.loadActiveEdges(db);
  const scope = deriveVisibility(persona, edges);
  const hasFullVisibility = PERSONA_FULL_VISIBILITY.includes(persona.kind);

  // 2. Fold iepVersionId → studentId from HAS_ACTIVE_IEP edges. The
  //    SQL pass below uses the iep_version set as a second visibility
  //    arm for rows whose `student_id` predates the denormalization
  //    (NULL) but whose `resource_kind = 'iep_version'` resolves to a
  //    student in scope. The map itself stays around for the JS-side
  //    studentId resolution attached to each FeedItem.
  const studentByIepVersion = new Map<string, string>();
  for (const e of edges) {
    if (
      e.predicate === "HAS_ACTIVE_IEP" &&
      e.subjectKind === "student" &&
      e.objectKind === "iep_version"
    ) {
      studentByIepVersion.set(e.objectId, e.subjectId);
    }
  }

  // 3. Audit events: single SQL pass with the rights-scope check
  //    pushed into the WHERE clause. Replaces the cycle-78 over-fetch
  //    pattern (`limit * 4` pulled, post-filtered in JS) — now that
  //    `audit_logs.student_id` is denormalized at write time, the
  //    visibility gate is `student_id = ANY($scope)` (with the
  //    iep_version arm covering historical rows). The result count
  //    matches `limit` exactly for scoped personas; admin/auditor get
  //    the full set up to `limit`.
  const auditRows = await services.audit.listForFeed(db, {
    limit,
    since: options.since,
    actionPrefixes: FEED_ACTION_PREFIXES,
    resourceKinds: FEED_RESOURCE_KINDS,
    hasFullVisibility,
    studentIds: hasFullVisibility ? undefined : Array.from(scope.studentIds),
    iepVersionIds: hasFullVisibility
      ? undefined
      : Array.from(scope.iepVersionIds),
  });

  const auditItems: FeedItem[] = auditRows.map((row) => ({
    kind: "audit_event",
    at: row.occurredAt,
    action: row.action,
    resourceKind: row.resourceKind,
    resourceId: row.resourceId,
    actorPersonId: row.actorPersonId ?? null,
    // Prefer the denormalized column when populated; fall back through
    // the iep_version fold + metadata for rows that predate the
    // student_id column.
    studentId:
      row.studentId ??
      resolveStudentId(
        {
          resourceKind: row.resourceKind,
          resourceId: row.resourceId,
          metadata: row.metadata as Record<string, unknown> | null,
        },
        studentByIepVersion,
      ),
  }));

  // 4. System messages: read messaging_messages where origin = 'system'
  //    AND thread_id is in the persona's audience-resolution set.
  //    Single INNER JOIN over the audience-projection table keeps the
  //    visibility gate at the SQL layer.
  const systemMessageRows = await selectSystemMessagesForPersona(
    db,
    persona.personId,
    {
      limit: Math.min(limit * 2, 200),
      since: options.since,
    },
  );

  const systemItems: FeedItem[] = systemMessageRows.map((row) => {
    const related = row.relatedEvent as Record<string, unknown> | null;
    const systemKind =
      related && typeof related.kind === "string" ? related.kind : "unknown";
    return {
      kind: "system_message",
      at: row.createdAt,
      threadId: row.threadId,
      messageId: row.messageId,
      systemKind,
      body: row.body,
      relatedEvent: row.relatedEvent,
      studentId: row.studentId ?? null,
    } satisfies FeedItem;
  });

  // 5. Merge + sort desc + cap.
  const merged = [...auditItems, ...systemItems];
  merged.sort((a, b) => b.at.getTime() - a.at.getTime());
  return merged.slice(0, limit);
}

// ── helpers ──────────────────────────────────────────────────────────

/**
 * Resolve studentId for the FeedItem when the audit row's denormalized
 * `student_id` is NULL — historical rows from before cycle 79 and
 * future event categories that aren't student-scoped. Layered:
 *
 *   1. resourceKind === "student" → resourceId IS the studentId.
 *   2. resourceKind === "iep_version" → look it up in the
 *      HAS_ACTIVE_IEP fold built from active edges.
 *   3. metadata.studentId fallback — caller may have stashed it in
 *      metadata even when the new top-level column wasn't populated.
 *
 * Returns null when nothing resolves; the FeedItem renders without a
 * student attribution rather than fabricating one.
 */
function resolveStudentId(
  row: {
    resourceKind: NodeKind;
    resourceId: string;
    metadata: Record<string, unknown> | null;
  },
  studentByIepVersion: Map<string, string>,
): string | null {
  if (row.resourceKind === "student") return row.resourceId;
  if (row.resourceKind === "iep_version") {
    return studentByIepVersion.get(row.resourceId) ?? null;
  }
  const metaStudent = row.metadata?.studentId;
  if (typeof metaStudent === "string" && metaStudent.length > 0) {
    return metaStudent;
  }
  return null;
}

interface SystemMessageRow {
  messageId: string;
  threadId: string;
  body: string;
  relatedEvent: Record<string, unknown> | null;
  createdAt: Date;
  studentId: string | null;
}

/**
 * SQL-level read for system-origin messages the persona can see. The
 * INNER JOIN against thread_audience_resolutions IS the visibility
 * gate — the rights-engine messaging recompute already materializes
 * (thread × person) rows for every persona who should be in the
 * audience, so this query never has to re-derive the audience here.
 */
async function selectSystemMessagesForPersona(
  db: Database,
  personId: string,
  options: { limit: number; since?: Date },
): Promise<SystemMessageRow[]> {
  // Imported here (not at module top) to keep the public surface lean
  // — call-sites of the feed don't need the messaging schema.
  const { threads } = await import("@iep/data/schema");

  const conditions = [
    eq(threadMessages.origin, "system"),
    eq(threadAudienceResolutions.personId, personId),
    sql`${threadMessages.deletedAt} IS NULL`,
  ];
  if (options.since) {
    conditions.push(gt(threadMessages.createdAt, options.since));
  }

  const rows = await db
    .select({
      messageId: threadMessages.id,
      threadId: threadMessages.threadId,
      body: threadMessages.body,
      relatedEvent: threadMessages.relatedEvent,
      createdAt: threadMessages.createdAt,
      studentId: threads.studentId,
    })
    .from(threadMessages)
    .innerJoin(
      threadAudienceResolutions,
      eq(threadAudienceResolutions.threadId, threadMessages.threadId),
    )
    .innerJoin(threads, eq(threads.id, threadMessages.threadId))
    .where(and(...conditions))
    .orderBy(desc(threadMessages.createdAt))
    .limit(options.limit);

  return rows.map((r) => ({
    messageId: r.messageId,
    threadId: r.threadId,
    body: r.body,
    relatedEvent: r.relatedEvent as Record<string, unknown> | null,
    createdAt: r.createdAt,
    studentId: r.studentId ?? null,
  }));
}
