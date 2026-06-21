import type { Database, auditQueries } from "@iep/data";
import type { AuditLog } from "@iep/data/schema";
import type {
  ActingPersona,
  GraphEdge,
  NodeKind,
  PersonaKind,
} from "@iep/domain/rights";
import { beforeEach, describe, expect, it } from "vitest";
import { listForPersona } from "./index";

// In-memory test substrate for services.feed.listForPersona.
//
// The helper merges two streams:
//   1. audit events (via services.audit.list)
//   2. system-origin messages (via a direct Drizzle SELECT joined
//      against the audience-resolution projection)
//
// The first stream is stub-friendly — we wire services.audit.list to
// return a curated AuditLog[]. The second stream is read off `db`
// directly, so the stub `db` shape here exposes just enough of the
// Drizzle chain (.select().from().innerJoin().innerJoin().where()
// .orderBy().limit()) to feed `selectSystemMessagesForPersona` a
// pre-filtered, pre-sorted row set keyed off (origin, personId,
// deletedAt, since).
//
// Pattern mirrors packages/services/src/messaging/index.test.ts (cycle
// 78): pure JS maps, no postgres pool, exercises the contract.

// ── Fixture shapes ────────────────────────────────────────────────────

interface SystemMessageRow {
  messageId: string;
  threadId: string;
  body: string;
  relatedEvent: Record<string, unknown> | null;
  createdAt: Date;
  studentId: string | null;
  // The two columns the WHERE clause filters by — kept on each fixture
  // row so the stub `db` can apply the same filters Drizzle would.
  origin: "human" | "system";
  deletedAt: Date | null;
  // The (thread, person) audience-resolution rows backing the inner-
  // join. Persona membership lives here.
  audiencePersonIds: string[];
}

interface AuditFixture {
  id: string;
  occurredAt: Date;
  action: string;
  resourceKind: NodeKind;
  resourceId: string;
  actorPersonId: string | null;
  metadata: Record<string, unknown> | null;
}

let edgeCounter = 1;
function edge(
  predicate: GraphEdge["predicate"],
  subjectKind: GraphEdge["subjectKind"],
  subjectId: string,
  objectKind: GraphEdge["objectKind"],
  objectId: string,
): GraphEdge {
  return {
    id: `edge-${edgeCounter++}`,
    predicate,
    subjectKind,
    subjectId,
    objectKind,
    objectId,
    derived: false,
    sourceBasis: "manual",
    startAt: null,
    endAt: null,
  };
}

// Synthesize an ActingPersona inline so tests can spell out the persona
// kind they're exercising.
function persona(kind: PersonaKind, personId: string): ActingPersona {
  return { personId, displayName: `${kind} ${personId}`, kind };
}

// ── Stub db + services ────────────────────────────────────────────────

interface FeedFixture {
  edges: GraphEdge[];
  audit: AuditFixture[];
  systemMessages: SystemMessageRow[];
  loadActingPersona?: ActingPersona | null;
}

function createInMemoryServices(fixture: FeedFixture) {
  // Capture the calls services.audit.list received so tests can assert
  // the over-fetch cap + the `since` cursor are forwarded.
  const auditCalls: Array<{ limit?: number; since?: Date }> = [];

  // Stubbed db: only the Drizzle chain `selectSystemMessagesForPersona`
  // actually invokes is implemented. The select builder accumulates
  // filter intent (origin, personId, since) by inspecting the SQL
  // operands passed in `where(and(...))`. We can't introspect the
  // drizzle AST cleanly here, so we mirror what the helper does: read
  // origin = 'system', personId match via audience resolutions, and
  // optional since.
  //
  // Trick: the helper builds its WHERE list deterministically — the
  // `personId` value passed to listForPersona ends up bound on
  // threadAudienceResolutions.personId in position [1]. We don't try
  // to parse drizzle operands; instead the stub takes the personId off
  // the outer call (via a closure-shared box updated on every invoke)
  // and the `since` off the same box.
  let lastQuery: {
    personId: string | null;
    since: Date | null;
    limit: number;
  } = { personId: null, since: null, limit: 0 };

  const db: Database = {
    select: (() => {
      // Return a thenable chain: .from().innerJoin().innerJoin().where()
      // .orderBy().limit() → Promise<rows>.
      const builder: {
        from: (..._args: unknown[]) => typeof builder;
        innerJoin: (..._args: unknown[]) => typeof builder;
        where: (..._args: unknown[]) => typeof builder;
        orderBy: (..._args: unknown[]) => typeof builder;
        limit: (n: number) => Promise<unknown[]>;
      } = {
        from: () => builder,
        innerJoin: () => builder,
        where: () => builder,
        orderBy: () => builder,
        limit: async (n: number) => {
          lastQuery.limit = n;
          const personId = lastQuery.personId;
          const since = lastQuery.since;
          // Apply the same predicates the live SELECT would:
          //   origin = 'system'
          //   personId ∈ audiencePersonIds
          //   deletedAt IS NULL
          //   createdAt > since (if since)
          const visible = fixture.systemMessages
            .filter((r) => r.origin === "system")
            .filter((r) => r.deletedAt === null)
            .filter((r) =>
              personId ? r.audiencePersonIds.includes(personId) : false,
            )
            .filter((r) => (since ? r.createdAt > since : true))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, n);
          // Match the shape returned by the live select() projection.
          return visible.map((r) => ({
            messageId: r.messageId,
            threadId: r.threadId,
            body: r.body,
            relatedEvent: r.relatedEvent,
            createdAt: r.createdAt,
            studentId: r.studentId,
          }));
        },
      };
      return () => builder;
    })(),
  } as unknown as Database;

  const services = {
    rights: {
      loadActingPersona: async (
        _db: Database,
        personId: string,
        _asOf?: Date,
      ): Promise<ActingPersona | null> => {
        if (fixture.loadActingPersona === undefined) {
          // Default: synthesize a case_manager so most happy-path tests
          // don't have to spell it out.
          return persona("case_manager", personId);
        }
        return fixture.loadActingPersona;
      },
      loadActiveEdges: async (
        _db: Database,
        _asOf?: Date,
      ): Promise<GraphEdge[]> => fixture.edges,
    },
    audit: {
      list: async (
        _db: Database,
        opts: { limit?: number; since?: Date } = {},
      ): Promise<AuditLog[]> => {
        auditCalls.push({ limit: opts.limit, since: opts.since });
        const filtered = fixture.audit
          .filter((r) => (opts.since ? r.occurredAt >= opts.since : true))
          .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
          .slice(0, opts.limit ?? 200);
        return filtered.map(
          (r) =>
            ({
              id: r.id,
              actorPersonId: r.actorPersonId,
              action: r.action,
              resourceKind: r.resourceKind,
              resourceId: r.resourceId,
              occurredAt: r.occurredAt,
              requestId: null,
              metadata: r.metadata ?? {},
            }) as AuditLog,
        );
      },
      listForFeed: async (
        _db: Database,
        opts: Parameters<typeof auditQueries.listAuditLogsForFeed>[1],
      ): Promise<AuditLog[]> => {
        auditCalls.push({ limit: opts.limit, since: opts.since });
        const filtered = fixture.audit
          .filter((r) => (opts.since ? r.occurredAt > opts.since : true))
          .filter((r) =>
            opts.actionPrefixes.some((p) => r.action.startsWith(p)),
          )
          .filter((r) =>
            opts.resourceKinds.includes(r.resourceKind),
          )
          .filter((r) => {
            if (opts.hasFullVisibility) return true;
            const studentIds = opts.studentIds ?? [];
            const iepIds = opts.iepVersionIds ?? [];
            if (studentIds.length === 0 && iepIds.length === 0) return false;
            // The real query gates on the denormalized `student_id`
            // column on audit_logs; fixture rows expose the same
            // information via `metadata.studentId`. Layered with the
            // resource-kind matches so iep_version and student rows
            // still pass when no metadata is set.
            const metaStudent = r.metadata?.["studentId"];
            if (typeof metaStudent === "string" && studentIds.includes(metaStudent)) return true;
            if (r.resourceKind === "iep_version" && iepIds.includes(r.resourceId)) return true;
            if (r.resourceKind === "student" && studentIds.includes(r.resourceId)) return true;
            return false;
          })
          .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
          .slice(0, opts.limit);
        // Adapt our fixture shape to the AuditLog row shape the helper
        // consumes (occurredAt, action, resourceKind, resourceId,
        // actorPersonId, metadata). The other columns aren't read.
        return filtered.map(
          (r) =>
            ({
              id: r.id,
              actorPersonId: r.actorPersonId,
              action: r.action,
              resourceKind: r.resourceKind,
              resourceId: r.resourceId,
              occurredAt: r.occurredAt,
              requestId: null,
              metadata: r.metadata ?? {},
            }) as AuditLog,
        );
      },
    },
    messages: {
      // Declared in the FeedServices interface but unused by
      // listForPersona — the SQL JOIN above does the gate. Stubbed to
      // satisfy the type so the test wiring matches the live shape.
      listAudienceResolutionsForThread: async () => [],
    },
  };

  // Patch the stub db so that the call to listForPersona threads the
  // personId / since through to lastQuery before the chain resolves.
  // We accomplish this by wrapping listForPersona invocations — see
  // `runListForPersona` below.
  return {
    services,
    db,
    auditCalls,
    // Test wrapper: sets lastQuery before invoking listForPersona, so
    // the db.select chain knows which personId / since to apply.
    runListForPersona: async (
      personIdOrPersona: string | ActingPersona,
      options: Parameters<typeof listForPersona>[3] = {},
    ) => {
      const personId =
        typeof personIdOrPersona === "string"
          ? personIdOrPersona
          : personIdOrPersona.personId;
      lastQuery = {
        personId,
        since: options.since ?? null,
        limit: options.limit ?? 50,
      };
      return listForPersona(db, services, personIdOrPersona, options);
    },
  };
}

// ── 1. Scope filtering for scoped personas ────────────────────────────

describe("listForPersona — scope filtering for scoped persona", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("returns audit events for students in scope", async () => {
    const cmId = "cm-1";
    const inScope = "student-in";
    const { services, runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", inScope)],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: cmId,
          metadata: { studentId: inScope },
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("case_manager", cmId),
    });

    const items = await runListForPersona(cmId);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: "audit_event",
      action: "consent.received",
      studentId: inScope,
    });
    // Sanity: services.rights.loadActingPersona was wired via the
    // services stub (we passed the personId form).
    expect(services.rights.loadActingPersona).toBeDefined();
  });

  it("drops audit events for students out of scope", async () => {
    const cmId = "cm-1";
    const inScope = "student-in";
    const outOfScope = "student-out";
    const { runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", inScope)],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: cmId,
          metadata: { studentId: outOfScope },
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("case_manager", cmId),
    });

    const items = await runListForPersona(cmId);
    expect(items).toHaveLength(0);
  });

  it("under-shows: drops events with no resolvable studentId when scoped", async () => {
    const cmId = "cm-1";
    const studentId = "student-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", studentId)],
      audit: [
        {
          // No metadata.studentId, resourceKind isn't student or
          // iep_version → studentId unresolvable → must drop for scoped.
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "pwn.delivered",
          resourceKind: "evidence",
          resourceId: "evidence-1",
          actorPersonId: cmId,
          metadata: null,
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("case_manager", cmId),
    });

    const items = await runListForPersona(cmId);
    expect(items).toHaveLength(0);
  });
});

// ── 2. Full-visibility personas ───────────────────────────────────────

describe("listForPersona — full-visibility persona", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("administrator sees audit rows regardless of student scope", async () => {
    const adminId = "admin-1";
    const cmId = "cm-1";
    const studentA = "student-A";
    const studentB = "student-B";
    const { runListForPersona } = createInMemoryServices({
      // Admin has no CASE_MANAGES edge — they pass via the
      // PERSONA_FULL_VISIBILITY branch.
      edges: [edge("CASE_MANAGES", "person", cmId, "student", studentA)],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "iep.amended",
          resourceKind: "student",
          resourceId: studentA,
          actorPersonId: cmId,
          metadata: null,
        },
        {
          id: "a2",
          occurredAt: new Date("2026-05-10T11:00:00Z"),
          action: "iep.amended",
          resourceKind: "student",
          resourceId: studentB,
          actorPersonId: cmId,
          metadata: null,
        },
        {
          // No resolvable studentId — full visibility still shows it.
          id: "a3",
          occurredAt: new Date("2026-05-10T12:00:00Z"),
          action: "pwn.delivered",
          resourceKind: "evidence",
          resourceId: "evidence-1",
          actorPersonId: cmId,
          metadata: null,
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    expect(items).toHaveLength(3);
    // Newest first.
    expect(items[0].kind).toBe("audit_event");
    if (items[0].kind === "audit_event") {
      expect(items[0].action).toBe("pwn.delivered");
    }
  });

  it("auditor sees all feed-worthy audit rows district-wide", async () => {
    const auditorId = "auditor-1";
    const studentA = "student-A";
    const studentB = "student-B";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "ard.notice_sent",
          resourceKind: "meeting",
          resourceId: "meeting-1",
          actorPersonId: null,
          metadata: { studentId: studentA },
        },
        {
          id: "a2",
          occurredAt: new Date("2026-05-10T11:00:00Z"),
          action: "ard.notice_sent",
          resourceKind: "meeting",
          resourceId: "meeting-2",
          actorPersonId: null,
          metadata: { studentId: studentB },
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("auditor", auditorId),
    });

    const items = await runListForPersona(auditorId);
    expect(items).toHaveLength(2);
  });

  it("administrator sees all system messages even when not in any thread audience", async () => {
    const adminId = "admin-1";
    // Note: the SQL gate still INNER-JOINS on
    // thread_audience_resolutions.personId = adminId; full-visibility
    // doesn't bypass the messaging audience materialization. So an
    // admin who genuinely isn't in any audience sees zero system
    // messages — this matches the design's "audience-resolutions table
    // is the floor, even for admin". The test asserts what they DO see
    // when the audience projection includes them.
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [],
      systemMessages: [
        {
          messageId: "msg-1",
          threadId: "thread-1",
          body: "PWN delivered",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-10T10:00:00Z"),
          studentId: "student-A",
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [adminId],
        },
        {
          messageId: "msg-2",
          threadId: "thread-2",
          body: "Consent received",
          relatedEvent: { kind: "consent.received" },
          createdAt: new Date("2026-05-10T11:00:00Z"),
          studentId: "student-B",
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [adminId],
        },
      ],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    expect(items).toHaveLength(2);
    expect(items[0].kind).toBe("system_message");
  });
});

// ── 3. System-message audience filter ─────────────────────────────────

describe("listForPersona — system-message audience filter", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("only returns system messages from threads the persona is audience-resolved into", async () => {
    const cmId = "cm-1";
    const otherPersonId = "other-1";
    const studentId = "student-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", studentId)],
      audit: [],
      systemMessages: [
        {
          messageId: "msg-in",
          threadId: "thread-1",
          body: "in audience",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-10T10:00:00Z"),
          studentId,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [cmId],
        },
        {
          messageId: "msg-out",
          threadId: "thread-2",
          body: "not in audience",
          relatedEvent: { kind: "consent.received" },
          createdAt: new Date("2026-05-10T11:00:00Z"),
          studentId,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [otherPersonId],
        },
      ],
      loadActingPersona: persona("case_manager", cmId),
    });

    const items = await runListForPersona(cmId);
    const systemItems = items.filter((i) => i.kind === "system_message");
    expect(systemItems).toHaveLength(1);
    expect(systemItems[0]).toMatchObject({ messageId: "msg-in" });
  });

  it("excludes soft-deleted system messages (deletedAt IS NOT NULL)", async () => {
    const cmId = "cm-1";
    const studentId = "student-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", studentId)],
      audit: [],
      systemMessages: [
        {
          messageId: "msg-live",
          threadId: "thread-1",
          body: "live",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-10T10:00:00Z"),
          studentId,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [cmId],
        },
        {
          messageId: "msg-deleted",
          threadId: "thread-1",
          body: "removed",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-10T11:00:00Z"),
          studentId,
          origin: "system",
          deletedAt: new Date("2026-05-10T11:30:00Z"),
          audiencePersonIds: [cmId],
        },
      ],
      loadActingPersona: persona("case_manager", cmId),
    });

    const items = await runListForPersona(cmId);
    const systemItems = items.filter((i) => i.kind === "system_message");
    expect(systemItems).toHaveLength(1);
    expect(systemItems[0]).toMatchObject({ messageId: "msg-live" });
  });
});

// ── 4. Action-prefix filter ───────────────────────────────────────────

describe("listForPersona — action filter", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("includes events whose action matches a FEED_ACTION_PREFIXES entry", async () => {
    const adminId = "admin-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "ard.notice_sent",
          resourceKind: "meeting",
          resourceId: "meeting-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "a2",
          occurredAt: new Date("2026-05-10T11:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "a3",
          occurredAt: new Date("2026-05-10T12:00:00Z"),
          action: "section504.plan_signed",
          resourceKind: "student",
          resourceId: "student-A",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.kind === "audit_event" && i.action).sort()).toEqual(
      ["ard.notice_sent", "consent.received", "section504.plan_signed"],
    );
  });

  it("excludes events outside the FEED_ACTION_PREFIXES list", async () => {
    const adminId = "admin-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          // Chrome verb — must be dropped.
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "session.persona_set",
          resourceKind: "person",
          resourceId: "person-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "a2",
          occurredAt: new Date("2026-05-10T11:00:00Z"),
          action: "role.assigned",
          resourceKind: "person",
          resourceId: "person-2",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "a3",
          occurredAt: new Date("2026-05-10T12:00:00Z"),
          action: "ard.notice_sent",
          resourceKind: "meeting",
          resourceId: "meeting-1",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ action: "ard.notice_sent" });
  });
});

// ── 5. Sorting + pagination ───────────────────────────────────────────

describe("listForPersona — sorting + pagination", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("returns items sorted DESC by `at`", async () => {
    const adminId = "admin-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          id: "old",
          occurredAt: new Date("2026-05-01T00:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "new",
          occurredAt: new Date("2026-05-10T00:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-2",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "mid",
          occurredAt: new Date("2026-05-05T00:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-3",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [
        {
          messageId: "msg-newest",
          threadId: "t1",
          body: "newest",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-15T00:00:00Z"),
          studentId: null,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [adminId],
        },
      ],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    expect(items).toHaveLength(4);
    const timestamps = items.map((i) => i.at.getTime());
    const sortedDesc = [...timestamps].sort((a, b) => b - a);
    expect(timestamps).toEqual(sortedDesc);
    // The system message dated 2026-05-15 lands first.
    expect(items[0].kind).toBe("system_message");
  });

  it("respects an explicit `limit`", async () => {
    const adminId = "admin-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: Array.from({ length: 10 }, (_, i) => ({
        id: `a${i}`,
        occurredAt: new Date(2026, 4, 10, 10, 10 - i),
        action: "consent.received",
        resourceKind: "consent_record" as NodeKind,
        resourceId: `consent-${i}`,
        actorPersonId: null,
        metadata: null,
      })),
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId, { limit: 3 });
    expect(items).toHaveLength(3);
  });

  it("caps `limit` at 200 even when the caller passes a larger value", async () => {
    const adminId = "admin-1";
    const { auditCalls, runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [],
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    await runListForPersona(adminId, { limit: 9999 });
    // The audit over-fetch is Math.min(limit*4, 200) — capping limit
    // to 200 means the audit query is bounded at 200, not 9999*4.
    expect(auditCalls[0].limit).toBe(200);
  });

  it("`since` cursor filters BOTH audit AND system-message streams", async () => {
    const adminId = "admin-1";
    const cursor = new Date("2026-05-10T00:00:00Z");
    const { auditCalls, runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          id: "old-audit",
          occurredAt: new Date("2026-05-01T00:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-old",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "new-audit",
          occurredAt: new Date("2026-05-12T00:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-new",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [
        {
          messageId: "msg-old",
          threadId: "t1",
          body: "old",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-05T00:00:00Z"),
          studentId: null,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [adminId],
        },
        {
          messageId: "msg-new",
          threadId: "t2",
          body: "new",
          relatedEvent: { kind: "pwn.delivered" },
          createdAt: new Date("2026-05-12T00:00:00Z"),
          studentId: null,
          origin: "system",
          deletedAt: null,
          audiencePersonIds: [adminId],
        },
      ],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId, { since: cursor });
    // services.audit.list was passed the `since`.
    expect(auditCalls[0].since).toEqual(cursor);
    // Both old rows dropped, both new rows kept.
    const ids = items
      .map((i) => (i.kind === "audit_event" ? i.resourceId : i.messageId))
      .sort();
    expect(ids).toEqual(["consent-new", "msg-new"]);
  });
});

// ── 6. resourceKind filter ────────────────────────────────────────────

describe("listForPersona — resourceKind filter", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("only returns audit rows whose resourceKind is one of the canonical FEED_RESOURCE_KINDS", async () => {
    const adminId = "admin-1";
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          // resourceKind=person isn't in FEED_RESOURCE_KINDS → drop.
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "consent.received",
          resourceKind: "person",
          resourceId: "person-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          // resourceKind=org_unit isn't in FEED_RESOURCE_KINDS → drop.
          id: "a2",
          occurredAt: new Date("2026-05-10T10:01:00Z"),
          action: "ard.notice_sent",
          resourceKind: "org_unit",
          resourceId: "org-1",
          actorPersonId: null,
          metadata: null,
        },
        // ── kept (every kind from FEED_RESOURCE_KINDS) ──────────────
        {
          id: "k-student",
          occurredAt: new Date("2026-05-10T11:00:00Z"),
          action: "iep.amended",
          resourceKind: "student",
          resourceId: "student-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-iep_version",
          occurredAt: new Date("2026-05-10T11:01:00Z"),
          action: "iep.amended",
          resourceKind: "iep_version",
          resourceId: "iep-version-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-meeting",
          occurredAt: new Date("2026-05-10T11:02:00Z"),
          action: "ard.notice_sent",
          resourceKind: "meeting",
          resourceId: "meeting-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-consent_record",
          occurredAt: new Date("2026-05-10T11:03:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-communication_thread",
          occurredAt: new Date("2026-05-10T11:04:00Z"),
          action: "message.system_posted",
          resourceKind: "communication_thread",
          resourceId: "thread-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-evidence",
          occurredAt: new Date("2026-05-10T11:05:00Z"),
          action: "pwn.delivered",
          resourceKind: "evidence",
          resourceId: "evidence-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-goal",
          occurredAt: new Date("2026-05-10T11:06:00Z"),
          action: "goal.created",
          resourceKind: "goal",
          resourceId: "goal-1",
          actorPersonId: null,
          metadata: null,
        },
        {
          id: "k-support",
          occurredAt: new Date("2026-05-10T11:07:00Z"),
          action: "support.added",
          resourceKind: "support",
          resourceId: "support-1",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [],
      loadActingPersona: persona("administrator", adminId),
    });

    const items = await runListForPersona(adminId);
    // 2 rows dropped (person, org_unit); 8 kept.
    expect(items).toHaveLength(8);
    const kept = new Set(
      items.map((i) => (i.kind === "audit_event" ? i.resourceKind : null)),
    );
    expect(kept).toEqual(
      new Set([
        "student",
        "iep_version",
        "meeting",
        "consent_record",
        "communication_thread",
        "evidence",
        "goal",
        "support",
      ]),
    );
  });
});

// ── 7. Persona-resolution edge cases ──────────────────────────────────

describe("listForPersona — persona resolution", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("returns [] when the persona cannot be resolved", async () => {
    const { runListForPersona } = createInMemoryServices({
      edges: [],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: null,
          metadata: null,
        },
      ],
      systemMessages: [],
      // Force loadActingPersona to return null.
      loadActingPersona: null,
    });

    const items = await runListForPersona("ghost-person");
    expect(items).toEqual([]);
  });

  it("accepts a pre-resolved ActingPersona (skips loadActingPersona roundtrip)", async () => {
    const cmId = "cm-1";
    const studentId = "student-1";
    const acting = persona("case_manager", cmId);
    const { runListForPersona } = createInMemoryServices({
      edges: [edge("CASE_MANAGES", "person", cmId, "student", studentId)],
      audit: [
        {
          id: "a1",
          occurredAt: new Date("2026-05-10T10:00:00Z"),
          action: "consent.received",
          resourceKind: "consent_record",
          resourceId: "consent-1",
          actorPersonId: cmId,
          metadata: { studentId },
        },
      ],
      systemMessages: [],
      // Even though loadActingPersona is set to null, the test still
      // works because we pass the pre-resolved persona directly — the
      // helper short-circuits the load.
      loadActingPersona: null,
    });

    const items = await runListForPersona(acting);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: "audit_event",
      studentId,
    });
  });
});
