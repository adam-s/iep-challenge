/**
 * Centralized audit helper. Every state-changing API route binds this to a
 * Drizzle transaction so the audit row commits in lockstep with the data
 * write — no audit drift.
 *
 * For actions with downstream consumers (notifications, integrations), the
 * helper also emits a domain_events row inside the same transaction. That's
 * the outbox primitive the design doc calls for.
 */

import { createHash, randomUUID } from "node:crypto";
import { auditLogs, domainEvents } from "@/db/schema";
import { getDb } from "@/db/client";
import { DEBUG } from "@/lib/debug";
import type { NodeKind } from "@/types/graph";

type Db = ReturnType<typeof getDb>;
export type DbOrTx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface RecordAuditInput {
  tenantId: string;
  actorPersonId: string;
  /** Verb form, e.g. "session.created" or "progress_report.approved". */
  action: string;
  resourceKind: NodeKind;
  resourceId: string;
  /** Optional state hashes for tamper evidence. */
  before?: unknown;
  after?: unknown;
  requestId?: string;
  metadata?: Record<string, unknown>;
  /**
   * If true, also emit a domain_events row with the same action+payload.
   * Used for actions consumers care about (notifications, integrations).
   */
  emitDomainEvent?: boolean;
}

export interface RecordAuditResult {
  auditId: string;
  domainEventId?: string;
}

/**
 * Record an audit row + optional domain_event. First arg is a Drizzle
 * transaction or db handle — pass the tx from withWriteRoute() so audit
 * commits with the data write.
 */
export async function recordAudit(
  txOrDb: DbOrTx,
  input: RecordAuditInput,
): Promise<RecordAuditResult> {
  const beforeHash = input.before ? sha256(JSON.stringify(input.before)) : undefined;
  const afterHash = input.after ? sha256(JSON.stringify(input.after)) : undefined;
  const requestId = input.requestId ?? randomUUID();

  const [auditRow] = await txOrDb
    .insert(auditLogs)
    .values({
      tenantId: input.tenantId,
      actorPersonId: input.actorPersonId,
      action: input.action,
      resourceKind: input.resourceKind,
      resourceId: input.resourceId,
      beforeHash,
      afterHash,
      requestId,
      metadata: input.metadata ?? {},
    })
    .returning({ id: auditLogs.id });

  let domainEventId: string | undefined;
  if (input.emitDomainEvent) {
    const [eventRow] = await txOrDb
      .insert(domainEvents)
      .values({
        tenantId: input.tenantId,
        eventType: input.action,
        aggregateKind: input.resourceKind,
        aggregateId: input.resourceId,
        payload: {
          actorPersonId: input.actorPersonId,
          before: input.before ?? null,
          after: input.after ?? null,
          requestId,
          ...(input.metadata ?? {}),
        },
      })
      .returning({ id: domainEvents.id });
    domainEventId = eventRow.id;
  }

  DEBUG("audit", "recorded", () => ({
    action: input.action,
    actor: input.actorPersonId,
    resource: `${input.resourceKind}:${input.resourceId}`,
    auditId: auditRow.id,
    domainEventId,
  }));

  return { auditId: auditRow.id, domainEventId };
}

/**
 * Record a denied access attempt. Always written to the un-transactioned db
 * so denials are observable even when the parent tx rolls back.
 */
export async function recordDeniedAttempt(args: {
  tenantId: string;
  actorPersonId: string;
  action: string;
  resourceKind: NodeKind;
  resourceId: string;
  reason: string;
  requestId?: string;
}): Promise<void> {
  await recordAudit(getDb(), {
    tenantId: args.tenantId,
    actorPersonId: args.actorPersonId,
    action: `${args.action}.denied`,
    resourceKind: args.resourceKind,
    resourceId: args.resourceId,
    requestId: args.requestId,
    metadata: { reason: args.reason },
  });
}

function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}
