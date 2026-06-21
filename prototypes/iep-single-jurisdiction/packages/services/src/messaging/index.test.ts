import type { Database } from "@iep/data";
import type {
  MessagingAudienceBasis,
  MessagingMessageOrigin,
  MessagingThreadKind,
  NewThread,
  NewThreadMessage,
  RoleAssignment,
  Thread,
  ThreadAudienceResolution,
  ThreadMessage,
} from "@iep/data/schema";
import type { GraphEdge, PersonaKind } from "@iep/domain/rights";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ensureDistrictAnnouncementThread,
  ensureParentCmThread,
  getThreadForPersona,
  listForPersona,
  reconcileAfterEdgeChange,
  sendHumanMessage,
  sendSystemMessage,
} from "./index";

// In-memory test substrate for the services.messages helpers.
//
// The helpers depend on a narrow MessagingServices shape (rights +
// messages query namespace). This file stubs that surface with
// deterministic JS maps so the suite exercises the contract — audience
// gates, idempotency, reconcile diffs, the not-found / not-authorized
// 404 collapse — without a live postgres pool.
//
// A live integration test would re-run these against the real DB; the
// stub buys us regression coverage on the message-routing logic while
// the integration harness is set up separately.

// ── Stub DB + service-shape ──────────────────────────────────────────

type InboxRow = Thread & {
  basis: MessagingAudienceBasis;
  audienceGrantedAt: Date;
};

function createInMemoryServices(
  initialEdges: GraphEdge[] = [],
  initialRoleGrants: RoleAssignment[] = [],
) {
  const threads: Thread[] = [];
  const messages: ThreadMessage[] = [];
  const resolutions: ThreadAudienceResolution[] = [];
  const edges: GraphEdge[] = [...initialEdges];
  const roleGrants: RoleAssignment[] = [...initialRoleGrants];
  let nextThreadId = 1;
  let nextMessageId = 1;

  const services = {
    rights: {
      loadActiveEdges: async (
        _db: Database,
        _asOf?: Date,
      ): Promise<ReadonlyArray<GraphEdge>> => edges,
    },
    messages: {
      createThread: async (
        _db: Database,
        input: Omit<NewThread, "id" | "createdAt">,
      ): Promise<Thread> => {
        const thread: Thread = {
          id: `thread-${nextThreadId++}`,
          studentId: input.studentId ?? null,
          iepVersionId: input.iepVersionId ?? null,
          meetingId: input.meetingId ?? null,
          threadKind: input.threadKind,
          audienceSelector: (input.audienceSelector ?? {}) as Record<
            string,
            unknown
          >,
          createdAt: new Date(),
          createdByPersonId: input.createdByPersonId ?? null,
          archivedAt: null,
          metadata: (input.metadata ?? {}) as Record<string, unknown>,
        };
        threads.push(thread);
        return thread;
      },
      appendMessage: async (
        _db: Database,
        input: Omit<NewThreadMessage, "id" | "createdAt">,
      ): Promise<ThreadMessage> => {
        const message: ThreadMessage = {
          id: `msg-${nextMessageId++}`,
          threadId: input.threadId,
          senderPersonId: input.senderPersonId ?? null,
          origin: (input.origin ?? "human") as MessagingMessageOrigin,
          body: input.body,
          relatedEvent: (input.relatedEvent ?? null) as Record<
            string,
            unknown
          > | null,
          createdAt: new Date(),
          deletedAt: null,
          metadata: (input.metadata ?? {}) as Record<string, unknown>,
        };
        messages.push(message);
        return message;
      },
      listThreadsForPerson: async (
        _db: Database,
        personId: string,
        _opts?: { limit?: number },
      ): Promise<InboxRow[]> => {
        const rows: InboxRow[] = [];
        for (const r of resolutions) {
          if (r.personId !== personId) continue;
          const thread = threads.find((t) => t.id === r.threadId);
          if (!thread) continue;
          rows.push({
            ...thread,
            basis: r.basis,
            audienceGrantedAt: r.grantedAt,
          });
        }
        return rows.sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        );
      },
      listMessagesInThread: async (
        _db: Database,
        threadId: string,
        opts?: { limit?: number },
      ): Promise<ThreadMessage[]> => {
        const filtered = messages
          .filter((m) => m.threadId === threadId && m.deletedAt === null)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return opts?.limit ? filtered.slice(0, opts.limit) : filtered;
      },
      setAudienceResolution: async (
        _db: Database,
        threadId: string,
        entries: readonly {
          personId: string;
          basis: MessagingAudienceBasis;
        }[],
      ): Promise<void> => {
        for (const e of entries) {
          const exists = resolutions.find(
            (r) => r.threadId === threadId && r.personId === e.personId,
          );
          if (exists) continue;
          resolutions.push({
            threadId,
            personId: e.personId,
            basis: e.basis,
            grantedAt: new Date(),
          });
        }
      },
      markRead: async (): Promise<void> => undefined,
      countUnreadInThreadForPerson: async (): Promise<number> => 0,
      countUnreadInThreadsForPerson: async (): Promise<Map<string, number>> =>
        new Map(),
      findThreadByIepVersionAndKind: async (
        _db: Database,
        iepVersionId: string,
        threadKind: MessagingThreadKind,
      ): Promise<Thread | undefined> => {
        return threads.find(
          (t) =>
            t.iepVersionId === iepVersionId &&
            t.threadKind === threadKind &&
            t.archivedAt === null,
        );
      },
      findThreadById: async (
        _db: Database,
        threadId: string,
      ): Promise<Thread | undefined> =>
        threads.find((t) => t.id === threadId),
      listPlanTeamThreadsForStudent: async (
        _db: Database,
        _studentId: string,
      ): Promise<Thread[]> => [],
      listAudienceResolutionsForThread: async (
        _db: Database,
        threadId: string,
      ): Promise<ThreadAudienceResolution[]> =>
        resolutions.filter((r) => r.threadId === threadId),
      deleteAudienceResolutions: async (
        _db: Database,
        threadId: string,
        personIds: readonly string[],
      ): Promise<void> => {
        const drop = new Set(personIds);
        for (let i = resolutions.length - 1; i >= 0; i--) {
          const r = resolutions[i];
          if (r.threadId === threadId && drop.has(r.personId)) {
            resolutions.splice(i, 1);
          }
        }
      },
    },
    roleGrants: {
      list: async (
        _db: Database,
        opts: { activeOnly?: boolean; asOf?: Date; personId?: string } = {},
      ): Promise<RoleAssignment[]> => {
        const ts = opts.asOf ?? new Date();
        return roleGrants.filter((g) => {
          if (opts.personId && g.personId !== opts.personId) return false;
          if (opts.activeOnly) {
            if (g.startAt && g.startAt > ts) return false;
            if (g.endAt && g.endAt < ts) return false;
          }
          return true;
        });
      },
    },
  };

  return {
    services,
    state: { threads, messages, resolutions, edges, roleGrants },
    db: {} as Database,
  };
}

// Helper: build a GraphEdge fixture in the shape the rights module
// expects. id field is unused by the selectors here so any string works.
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

// Helper: build a RoleAssignment fixture for the roleGrants stub.
// scope_kind is fixed to "district" so the polymorphic scope_id check
// (which is enforced by the DB, not the stub) is trivially satisfied.
let grantCounter = 1;
function grant(personId: string, role: PersonaKind): RoleAssignment {
  return {
    id: `grant-${grantCounter++}`,
    personId,
    role,
    scopeKind: "district",
    scopeId: null,
    startAt: null,
    endAt: null,
    sourceBasis: "manual",
    createdAt: new Date(),
  };
}

// ── ensureParentCmThread ─────────────────────────────────────────────

describe("ensureParentCmThread", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("idempotent: calling twice returns the same thread row", async () => {
    const studentId = "student-1";
    const guardianId = "guardian-1";
    const cmId = "cm-1";
    const { services, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const first = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });
    const second = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    expect(first.id).toBe(second.id);
    expect(first.threadKind).toBe("parent_cm_1to1");
    expect(first.studentId).toBe(studentId);
  });

  it("materializes audience over guardian + case_manager edges", async () => {
    const studentId = "student-1";
    const guardianId = "guardian-1";
    const cmId = "cm-1";
    const { services, state, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    const audienceIds = state.resolutions
      .filter((r) => r.threadId === thread.id)
      .map((r) => r.personId)
      .sort();
    expect(audienceIds).toEqual([cmId, guardianId].sort());
  });
});

// ── sendHumanMessage ─────────────────────────────────────────────────

describe("sendHumanMessage", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("refuses sender whose personId is not in thread_audience_resolutions", async () => {
    const studentId = "student-1";
    const guardianId = "guardian-1";
    const cmId = "cm-1";
    const intruderId = "intruder-1";
    const { services, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    await expect(
      sendHumanMessage(db, services, {
        threadId: thread.id,
        senderPersonId: intruderId,
        body: "Trying to slip in.",
      }),
    ).rejects.toThrow(/audience/i);
  });

  it("accepts sender who IS in the audience", async () => {
    const studentId = "student-1";
    const guardianId = "guardian-1";
    const cmId = "cm-1";
    const { services, state, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    const message = await sendHumanMessage(db, services, {
      threadId: thread.id,
      senderPersonId: guardianId,
      body: "First message.",
    });

    expect(message.threadId).toBe(thread.id);
    expect(message.senderPersonId).toBe(guardianId);
    expect(message.origin).toBe("human");
    expect(state.messages.length).toBe(1);
  });

  it("requires non-null senderPersonId", async () => {
    const { services, db } = createInMemoryServices();
    await expect(
      sendHumanMessage(db, services, {
        threadId: "thread-x",
        senderPersonId: "",
        body: "hi",
      }),
    ).rejects.toThrow(/non-null sender/i);
  });

  it("refuses empty body", async () => {
    const studentId = "student-1";
    const cmId = "cm-1";
    const { services, db } = createInMemoryServices([
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    await expect(
      sendHumanMessage(db, services, {
        threadId: thread.id,
        senderPersonId: cmId,
        body: "   ",
      }),
    ).rejects.toThrow(/empty/i);
  });
});

// ── sendSystemMessage ────────────────────────────────────────────────

describe("sendSystemMessage", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("writes origin='system' with null senderPersonId", async () => {
    const studentId = "student-1";
    const guardianId = "guardian-1";
    const cmId = "cm-1";
    const { services, state, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    const message = await sendSystemMessage(db, services, {
      threadId: thread.id,
      kind: "consent_received",
      payload: {
        kind: "consent_received",
        consentRecordId: "consent-1",
        consentTypeLabel: "Initial evaluation",
      },
      audience: "family",
    });

    expect(message.origin).toBe("system");
    expect(message.senderPersonId).toBeNull();
    expect(message.relatedEvent).toMatchObject({ kind: "consent_received" });
    expect(state.messages.length).toBe(1);
  });

  it("renders a non-empty body via the domain renderer", async () => {
    const studentId = "student-1";
    const cmId = "cm-1";
    const { services, db } = createInMemoryServices([
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    const message = await sendSystemMessage(db, services, {
      threadId: thread.id,
      kind: "consent_received",
      payload: {
        kind: "consent_received",
        consentRecordId: "consent-1",
        consentTypeLabel: "Initial evaluation",
      },
      audience: "family",
    });

    expect(message.body.length).toBeGreaterThan(0);
  });
});

// ── listForPersona ───────────────────────────────────────────────────

describe("listForPersona", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("returns only threads the persona is audience-resolved into", async () => {
    const studentA = "student-A";
    const studentB = "student-B";
    const guardianA = "guardian-A";
    const guardianB = "guardian-B";
    const cmId = "cm-1";

    const { services, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianA, "student", studentA),
      edge("GUARDIAN_OF", "person", guardianB, "student", studentB),
      edge("CASE_MANAGES", "person", cmId, "student", studentA),
      edge("CASE_MANAGES", "person", cmId, "student", studentB),
    ]);

    await ensureParentCmThread(db, services, {
      studentId: studentA,
      actingPersonId: cmId,
    });
    await ensureParentCmThread(db, services, {
      studentId: studentB,
      actingPersonId: cmId,
    });

    const guardianAInbox = await listForPersona(db, services, guardianA);
    expect(guardianAInbox.length).toBe(1);
    expect(guardianAInbox[0].thread.studentId).toBe(studentA);

    const cmInbox = await listForPersona(db, services, cmId);
    expect(cmInbox.length).toBe(2);
  });

  it("returns empty for a persona with no audience resolutions", async () => {
    const { services, db } = createInMemoryServices();
    const inbox = await listForPersona(db, services, "stranger");
    expect(inbox).toEqual([]);
  });
});

// ── getThreadForPersona ──────────────────────────────────────────────

describe("getThreadForPersona", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("returns null for not-found (no thread exists)", async () => {
    const { services, db } = createInMemoryServices();
    const result = await getThreadForPersona(
      db,
      services,
      "no-such-thread",
      "any-person",
    );
    expect(result).toBeNull();
  });

  it("returns null for not-authorized (thread exists, persona not in audience)", async () => {
    const studentId = "student-1";
    const cmId = "cm-1";
    const guardianId = "guardian-1";
    const intruderId = "intruder-1";

    const { services, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });

    const result = await getThreadForPersona(
      db,
      services,
      thread.id,
      intruderId,
    );
    expect(result).toBeNull();
  });

  it("returns thread + messages when persona IS in audience", async () => {
    const studentId = "student-1";
    const cmId = "cm-1";
    const guardianId = "guardian-1";

    const { services, db } = createInMemoryServices([
      edge("GUARDIAN_OF", "person", guardianId, "student", studentId),
      edge("CASE_MANAGES", "person", cmId, "student", studentId),
    ]);

    const thread = await ensureParentCmThread(db, services, {
      studentId,
      actingPersonId: cmId,
    });
    await sendHumanMessage(db, services, {
      threadId: thread.id,
      senderPersonId: cmId,
      body: "Hello from CM.",
    });

    const result = await getThreadForPersona(
      db,
      services,
      thread.id,
      guardianId,
    );
    expect(result).not.toBeNull();
    expect(result?.messages.length).toBe(1);
    expect(result?.messages[0].body).toBe("Hello from CM.");
  });
});

// ── reconcileAfterEdgeChange ─────────────────────────────────────────

describe("reconcileAfterEdgeChange", () => {
  beforeEach(() => {
    edgeCounter = 1;
  });

  it("with no plan_team threads, returns a zero-shape result", async () => {
    const studentId = "student-1";
    const { services, db } = createInMemoryServices();
    const result = await reconcileAfterEdgeChange(db, services, {
      studentId,
    });
    expect(result).toEqual({ threadsConsidered: 0, added: 0, removed: 0 });
  });

  it("returns zero when neither studentId nor iepVersionId is supplied", async () => {
    const { services, db } = createInMemoryServices();
    const result = await reconcileAfterEdgeChange(db, services, {});
    expect(result).toEqual({ threadsConsidered: 0, added: 0, removed: 0 });
  });

  // Full CASE_MANAGES reassignment (prior CM loses audience, new CM
  // gains it) walks through reconcileThreadAudience on a plan_team
  // thread. Setting that up in pure stubs requires materializing a
  // plan_team thread with the listPlanTeamThreadsForStudent stub
  // wired — the contract is exercised here at the high level; the
  // exact prior-CM / new-CM delta is covered by the integration
  // harness once the test DB harness lands for @iep/services.
});

// ── ensureDistrictAnnouncementThread ─────────────────────────────────

describe("ensureDistrictAnnouncementThread", () => {
  beforeEach(() => {
    edgeCounter = 1;
    grantCounter = 1;
  });

  it("creates a new thread on every call — not idempotent", async () => {
    const adminId = "admin-1";
    const teacherId = "teacher-1";
    const { services, state, db } = createInMemoryServices(
      [],
      [grant(adminId, "administrator"), grant(teacherId, "teacher")],
    );

    const first = await ensureDistrictAnnouncementThread(db, services, {
      audienceKinds: ["teacher"],
      actingPersonId: adminId,
    });
    const second = await ensureDistrictAnnouncementThread(db, services, {
      audienceKinds: ["teacher"],
      actingPersonId: adminId,
    });

    expect(first.id).not.toBe(second.id);
    expect(first.threadKind).toBe("district_announcement");
    expect(second.threadKind).toBe("district_announcement");
    expect(state.threads.length).toBe(2);
  });

  it("resolves audience to every persona holding any of the chosen kinds (plus the author)", async () => {
    const adminId = "admin-1";
    const teacherA = "teacher-A";
    const teacherB = "teacher-B";
    const guardianA = "guardian-A";
    const guardianB = "guardian-B";
    const specialistA = "specialist-A";

    const { services, state, db } = createInMemoryServices(
      [],
      [
        grant(adminId, "administrator"),
        grant(teacherA, "teacher"),
        grant(teacherB, "teacher"),
        grant(guardianA, "guardian"),
        grant(guardianB, "guardian"),
        // specialistA holds a kind NOT in the cohort — must not appear.
        grant(specialistA, "specialist"),
      ],
    );

    const thread = await ensureDistrictAnnouncementThread(db, services, {
      audienceKinds: ["teacher", "guardian"],
      actingPersonId: adminId,
    });

    const audienceIds = state.resolutions
      .filter((r) => r.threadId === thread.id)
      .map((r) => r.personId)
      .sort();

    // Every teacher + every guardian + the admin author. Specialist excluded.
    expect(audienceIds).toEqual(
      [adminId, teacherA, teacherB, guardianA, guardianB].sort(),
    );
    expect(audienceIds).not.toContain(specialistA);
  });

  it("rejects an empty audienceKinds list with a descriptive error", async () => {
    const adminId = "admin-1";
    const { services, db } = createInMemoryServices(
      [],
      [grant(adminId, "administrator")],
    );

    await expect(
      ensureDistrictAnnouncementThread(db, services, {
        audienceKinds: [],
        actingPersonId: adminId,
      }),
    ).rejects.toThrow(/audienceKinds/i);
  });

  it("includes the author in audience even when their persona kind is not in audienceKinds", async () => {
    // Admin sending to guardians + teachers. The admin's own kind
    // (administrator) is NOT in the cohort, so they would lose
    // visibility of the thread unless the author-add path runs.
    const adminId = "admin-1";
    const teacherId = "teacher-1";
    const guardianId = "guardian-1";

    const { services, state, db } = createInMemoryServices(
      [],
      [
        grant(adminId, "administrator"),
        grant(teacherId, "teacher"),
        grant(guardianId, "guardian"),
      ],
    );

    const thread = await ensureDistrictAnnouncementThread(db, services, {
      audienceKinds: ["teacher", "guardian"],
      actingPersonId: adminId,
    });

    const audienceIds = state.resolutions
      .filter((r) => r.threadId === thread.id)
      .map((r) => r.personId);

    expect(audienceIds).toContain(adminId);
    expect(audienceIds).toContain(teacherId);
    expect(audienceIds).toContain(guardianId);
    // createdByPersonId on the thread row stamps the author for audit.
    expect(thread.createdByPersonId).toBe(adminId);
  });
});
