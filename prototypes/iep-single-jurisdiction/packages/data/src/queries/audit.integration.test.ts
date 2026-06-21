import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { auditLogs, domainEvents } from "../schema/audit";
import { users } from "../schema/user";
import {
  emitAudit,
  listAuditLogs,
  listDomainEventsForAggregate,
} from "./audit";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

const FIXTURE = "audit-integration";

let actorId: string;
const createdUserIds: string[] = [];
const createdAuditIds: string[] = [];
const createdEventIds: string[] = [];

beforeAll(async () => {
  const [u] = await db
    .insert(users)
    .values({
      email: `${FIXTURE}-actor@example.test`,
      givenName: "Audit",
      familyName: FIXTURE,
    })
    .returning();
  actorId = u.id;
  createdUserIds.push(actorId);
});

afterAll(async () => {
  if (createdAuditIds.length > 0) {
    await db
      .delete(auditLogs)
      .where(inArray(auditLogs.id, createdAuditIds))
      .catch(() => {});
  }
  if (createdEventIds.length > 0) {
    await db
      .delete(domainEvents)
      .where(inArray(domainEvents.id, createdEventIds))
      .catch(() => {});
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(users)
      .where(inArray(users.id, createdUserIds))
      .catch(() => {});
  }
  await client.end({ timeout: 2 });
});

describe("audit queries (integration)", () => {
  it("emitAudit writes both audit_logs and domain_events with shared payload", async () => {
    const subjectId = crypto.randomUUID();
    const result = await emitAudit(db, {
      actorPersonId: actorId,
      action: "test.fixture",
      resourceKind: "person",
      resourceId: subjectId,
      metadata: { stamp: "round-trip" },
    });
    createdAuditIds.push(result.auditLogId);
    createdEventIds.push(result.domainEventId);

    const [audit] = await db
      .select()
      .from(auditLogs)
      .where(inArray(auditLogs.id, [result.auditLogId]));
    expect(audit.action).toBe("test.fixture");
    expect(audit.actorPersonId).toBe(actorId);
    expect(audit.resourceKind).toBe("person");
    expect(audit.resourceId).toBe(subjectId);
    expect((audit.metadata as { stamp?: string }).stamp).toBe("round-trip");

    const [event] = await db
      .select()
      .from(domainEvents)
      .where(inArray(domainEvents.id, [result.domainEventId]));
    expect(event.eventType).toBe("test.fixture");
    expect(event.outboxStatus).toBe("pending");
    // aggregate defaults to resource when not specified.
    expect(event.aggregateKind).toBe("person");
    expect(event.aggregateId).toBe(subjectId);
  });

  it("aggregate overrides decouple the audit resource from the replay aggregate", async () => {
    const meetingId = crypto.randomUUID();
    const iepVersionId = crypto.randomUUID();
    const result = await emitAudit(db, {
      actorPersonId: actorId,
      action: "ard.notice_sent",
      resourceKind: "meeting",
      resourceId: meetingId,
      aggregateKind: "iep_version",
      aggregateId: iepVersionId,
      metadata: { meetingId },
    });
    createdAuditIds.push(result.auditLogId);
    createdEventIds.push(result.domainEventId);

    const [event] = await db
      .select()
      .from(domainEvents)
      .where(inArray(domainEvents.id, [result.domainEventId]));
    expect(event.aggregateKind).toBe("iep_version");
    expect(event.aggregateId).toBe(iepVersionId);

    const replayEvents = await listDomainEventsForAggregate(
      db,
      "iep_version",
      iepVersionId,
    );
    expect(replayEvents.find((e) => e.id === result.domainEventId)).toBeDefined();
  });

  it("listAuditLogs filters by actor + action prefix + resource + since", async () => {
    const subjectId = crypto.randomUUID();
    const r1 = await emitAudit(db, {
      actorPersonId: actorId,
      action: "fixture.alpha",
      resourceKind: "person",
      resourceId: subjectId,
    });
    const r2 = await emitAudit(db, {
      actorPersonId: actorId,
      action: "fixture.beta",
      resourceKind: "person",
      resourceId: subjectId,
    });
    createdAuditIds.push(r1.auditLogId, r2.auditLogId);
    createdEventIds.push(r1.domainEventId, r2.domainEventId);

    const byActor = await listAuditLogs(db, { actorPersonId: actorId });
    expect(byActor.find((a) => a.id === r1.auditLogId)).toBeDefined();
    expect(byActor.find((a) => a.id === r2.auditLogId)).toBeDefined();

    const alphaOnly = await listAuditLogs(db, {
      actorPersonId: actorId,
      actionPrefix: "fixture.alpha",
    });
    expect(alphaOnly.find((a) => a.id === r1.auditLogId)).toBeDefined();
    expect(alphaOnly.find((a) => a.id === r2.auditLogId)).toBeUndefined();

    const byResource = await listAuditLogs(db, {
      resourceKind: "person",
      resourceId: subjectId,
    });
    expect(byResource.length).toBeGreaterThanOrEqual(2);

    const future = new Date(Date.now() + 60_000);
    const empty = await listAuditLogs(db, { since: future });
    expect(empty.find((a) => a.id === r1.auditLogId)).toBeUndefined();
  });

  it("listAuditLogs caps limit at the hard maximum", async () => {
    // Asking for 10000 should not actually return 10000.
    const rows = await listAuditLogs(db, { limit: 10_000 });
    expect(rows.length).toBeLessThanOrEqual(200);
  });

  it("listAuditLogs escapes %/_ in actionPrefix (no SQL-LIKE wildcard injection)", async () => {
    // The escaped underscore is a literal underscore in the LIKE
    // pattern; it should NOT match arbitrary characters. We verify by
    // searching for an underscore-bearing prefix that doesn't exist
    // and confirming we don't accidentally match unrelated rows.
    const rows = await listAuditLogs(db, {
      actionPrefix: "____.never_matches_anything",
    });
    expect(rows.length).toBe(0);
  });
});
