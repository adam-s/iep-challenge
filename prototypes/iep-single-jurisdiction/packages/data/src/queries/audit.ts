import type { NodeKind } from "@iep/domain/rights";
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  like,
  lte,
  not,
  or,
} from "drizzle-orm";
import type { Database } from "../client";
import {
  type AuditLog,
  type DomainEvent,
  auditLogs,
  domainEvents,
} from "../schema/audit";

// Emit an audit row + the matching domain event in one call. Caller
// passes the same `tx` they're using for the mutation so the audit
// write is atomic with the data write — a transaction abort rolls
// back both. Layered on top of existing actions; never replaces them.
//
// aggregateKind/aggregateId default to resourceKind/resourceId when
// not specified. ARD events override (resourceKind="meeting",
// aggregateKind="iep_version") so /history can group + replay events
// by the iep_version their meeting belongs to.
//
// audit_logs.metadata captures the full before/after + caller metadata
// (for SHA tamper-evidence in a future iteration, we'd hash that
// metadata blob and store only the hash; v1 keeps the payload).
// domain_events.payload mirrors the same shape for replay.
export interface EmitAuditInput {
  actorPersonId: string;
  action: string;
  resourceKind: NodeKind;
  resourceId: string;
  aggregateKind?: NodeKind;
  aggregateId?: string;
  // Denormalized student scope. Optional because (a) some events aren't
  // student-scoped (role grants, district announcements, session noise)
  // and (b) historical callers haven't been migrated yet. When set,
  // persisted to `audit_logs.student_id` so the feed query can do a
  // single-pass `student_id = ANY($scope)` filter instead of fanning
  // out to derive scope from metadata at read time.
  studentId?: string;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  requestId?: string;
}

export async function emitAudit(
  db: Database,
  input: EmitAuditInput,
): Promise<{ auditLogId: string; domainEventId: string }> {
  const aggregateKind = input.aggregateKind ?? input.resourceKind;
  const aggregateId = input.aggregateId ?? input.resourceId;
  // For backward compatibility with callers that still pass studentId
  // only in metadata, mirror the top-level field into metadata too —
  // any read path that grepped metadata.studentId keeps working.
  const metadataStudentId =
    input.metadata && typeof input.metadata.studentId === "string"
      ? (input.metadata.studentId as string)
      : undefined;
  const effectiveStudentId = input.studentId ?? metadataStudentId;
  const fullPayload: Record<string, unknown> = {
    actorPersonId: input.actorPersonId,
    ...(input.before !== undefined ? { before: input.before } : {}),
    ...(input.after !== undefined ? { after: input.after } : {}),
    ...(input.requestId ? { requestId: input.requestId } : {}),
    ...(input.metadata ?? {}),
    ...(effectiveStudentId ? { studentId: effectiveStudentId } : {}),
  };

  const [auditRow] = await db
    .insert(auditLogs)
    .values({
      actorPersonId: input.actorPersonId,
      action: input.action,
      resourceKind: input.resourceKind,
      resourceId: input.resourceId,
      studentId: effectiveStudentId,
      requestId: input.requestId,
      metadata: fullPayload,
    })
    .returning({ id: auditLogs.id });

  const [eventRow] = await db
    .insert(domainEvents)
    .values({
      eventType: input.action,
      aggregateKind,
      aggregateId,
      payload: fullPayload,
    })
    .returning({ id: domainEvents.id });

  return { auditLogId: auditRow.id, domainEventId: eventRow.id };
}

export type ListAuditLogsOptions = {
  actorPersonId?: string;
  // Prefix match: "ard." matches all ARD verbs. "ard.notice_sent"
  // matches exactly.
  actionPrefix?: string;
  // Exclude one or more prefixes — useful for keeping noisy housekeeping
  // verbs ("session.*") out of state-change rollups on the audit landing.
  excludeActionPrefixes?: ReadonlyArray<string>;
  resourceKind?: NodeKind;
  resourceId?: string;
  since?: Date;
  // Exclude rows with occurredAt > this clock. Useful when the seed
  // injects future-dated events for dashboard demos and a caller
  // (the harness's auditor derivation) needs the "real, already-
  // happened" feed rather than the future-leaning marketing feed.
  before?: Date;
  limit?: number;
};

const AUDIT_LOG_HARD_LIMIT = 200;

// Newest-first audit list. limit is capped at AUDIT_LOG_HARD_LIMIT so
// a single page load can't drag the whole table into memory.
export async function listAuditLogs(
  db: Database,
  opts: ListAuditLogsOptions = {},
): Promise<AuditLog[]> {
  const filters = [];
  if (opts.actorPersonId) {
    filters.push(eq(auditLogs.actorPersonId, opts.actorPersonId));
  }
  if (opts.actionPrefix) {
    // Escape % and _ so a literal underscore in the prefix doesn't
    // become a wildcard. Actions follow a tight dotted vocabulary
    // (e.g. "ard.notice_sent") so this is mostly defense in depth.
    const escaped = opts.actionPrefix.replace(/[%_]/g, "\\$&");
    filters.push(like(auditLogs.action, `${escaped}%`));
  }
  if (opts.excludeActionPrefixes && opts.excludeActionPrefixes.length > 0) {
    for (const p of opts.excludeActionPrefixes) {
      const escaped = p.replace(/[%_]/g, "\\$&");
      filters.push(not(like(auditLogs.action, `${escaped}%`)));
    }
  }
  if (opts.resourceKind) {
    filters.push(eq(auditLogs.resourceKind, opts.resourceKind));
  }
  if (opts.resourceId) {
    filters.push(eq(auditLogs.resourceId, opts.resourceId));
  }
  if (opts.since) {
    filters.push(gte(auditLogs.occurredAt, opts.since));
  }
  if (opts.before) {
    filters.push(lte(auditLogs.occurredAt, opts.before));
  }
  const limit = Math.min(opts.limit ?? AUDIT_LOG_HARD_LIMIT, AUDIT_LOG_HARD_LIMIT);
  return db
    .select()
    .from(auditLogs)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(auditLogs.occurredAt))
    .limit(limit);
}

// Feed-shaped read for `services.feed.listForPersona`. Pushes the
// rights-scope check into the SQL WHERE so the over-fetch + post-
// filter pattern (the previous implementation pulled `limit * 4` and
// dropped rows that fell outside scope at the JS layer) collapses into
// a single bounded scan.
//
// The gate has three pieces:
//   1. action prefix (`ard.*`, `iep.*`, `pwn.*`, …) — feed-worthy verbs.
//   2. resource kind (`student`, `iep_version`, `meeting`, …) — feed-
//      worthy resource categories.
//   3. visibility:
//        - admin / auditor: every row matching (1) + (2).
//        - scoped persona: rows whose `student_id` ∈ scope OR whose
//          `resource_kind = 'iep_version'` AND `resource_id` ∈ scope
//          (covers historical rows where `student_id` is NULL but the
//          iep_version → student fold still resolves).
//
// Rows with NULL `student_id` are deliberately dropped for scoped
// personas — better to under-show a row whose subject we can't prove
// than to leak across caseloads. Admin / auditor see them.
export type ListAuditLogsForFeedOptions = {
  limit: number;
  since?: Date;
  // Feed-worthy action prefixes. The query OR's a LIKE per prefix; an
  // empty list returns no rows (the caller's misconfiguration is more
  // surprising than an empty inbox).
  actionPrefixes: ReadonlyArray<string>;
  // Feed-worthy resource kinds. The query uses IN($kinds); an empty
  // list returns no rows for the same reason.
  resourceKinds: ReadonlyArray<NodeKind>;
  // Visibility scope. When `hasFullVisibility` is true we skip the
  // per-student gate and return everything matching (action, kind).
  // Otherwise the WHERE only admits rows whose student_id is in
  // `studentIds` OR whose iep_version resourceId is in `iepVersionIds`.
  hasFullVisibility: boolean;
  studentIds?: ReadonlyArray<string>;
  iepVersionIds?: ReadonlyArray<string>;
};

export async function listAuditLogsForFeed(
  db: Database,
  opts: ListAuditLogsForFeedOptions,
): Promise<AuditLog[]> {
  const limit = Math.min(opts.limit, AUDIT_LOG_HARD_LIMIT);
  if (opts.actionPrefixes.length === 0 || opts.resourceKinds.length === 0) {
    return [];
  }

  const filters = [];

  // (1) action prefix. LIKE-or chain — Postgres handles the escape on
  // each prefix individually, same as listAuditLogs above.
  const prefixClauses = opts.actionPrefixes.map((p) => {
    const escaped = p.replace(/[%_]/g, "\\$&");
    return like(auditLogs.action, `${escaped}%`);
  });
  const actionClause =
    prefixClauses.length === 1 ? prefixClauses[0] : or(...prefixClauses);
  if (actionClause) filters.push(actionClause);

  // (2) resource kind.
  filters.push(inArray(auditLogs.resourceKind, [...opts.resourceKinds]));

  // (3) since-cursor.
  if (opts.since) {
    filters.push(gt(auditLogs.occurredAt, opts.since));
  }

  // (4) visibility gate. Scoped personas only see rows whose student
  // is in their caseload OR whose iep_version is in their version
  // scope. NULL student_id rows are dropped for scoped personas.
  if (!opts.hasFullVisibility) {
    const scopeClauses = [];
    if (opts.studentIds && opts.studentIds.length > 0) {
      scopeClauses.push(inArray(auditLogs.studentId, [...opts.studentIds]));
    }
    if (opts.iepVersionIds && opts.iepVersionIds.length > 0) {
      scopeClauses.push(
        and(
          eq(auditLogs.resourceKind, "iep_version"),
          inArray(auditLogs.resourceId, [...opts.iepVersionIds]),
        ),
      );
    }
    if (scopeClauses.length === 0) {
      // Scoped persona with zero scope → empty feed. Short-circuit so
      // we don't generate a degenerate WHERE that pulls everything.
      return [];
    }
    const visibilityClause =
      scopeClauses.length === 1 ? scopeClauses[0] : or(...scopeClauses);
    if (visibilityClause) filters.push(visibilityClause);
  }

  return db
    .select()
    .from(auditLogs)
    .where(and(...filters))
    .orderBy(desc(auditLogs.occurredAt))
    .limit(limit);
}

// Used by /case-manager/[iepVersionId]/history — load every domain
// event with `(aggregate_kind, aggregate_id)` matching the IEP version,
// in chronological order so replayARDLifecycle walks them correctly.
export async function listDomainEventsForAggregate(
  db: Database,
  aggregateKind: NodeKind,
  aggregateId: string,
): Promise<DomainEvent[]> {
  return db
    .select()
    .from(domainEvents)
    .where(
      and(
        eq(domainEvents.aggregateKind, aggregateKind),
        eq(domainEvents.aggregateId, aggregateId),
      ),
    )
    .orderBy(domainEvents.occurredAt);
}
