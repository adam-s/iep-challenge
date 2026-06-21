/**
 * Plugin-meetings store — Drizzle queries against the SQLite client
 * the host binds in `activate()` (D-0042 / E.5). The public
 * `MeetingsStore` interface is identical to the pre-D-0042
 * Map-backed impl, so every existing caller works unchanged.
 *
 * SnapshotStore impls (ardSnapshots / pwnSnapshots / consentSnapshots
 * / safeguardsSnapshots) are backed by the polymorphic
 * `meetings_state_machine_snapshots` table (E.7), keyed by
 * (machineId, instanceId).
 *
 * Wiring:
 *   activate(ctx) {
 *     const db = ctx.db.client() as BetterSQLite3Database;
 *     applySqliteSchema(db, [students, meetings, meetingParticipants,
 *       auditLog, graphEdges, consents, pwns, safeguards,
 *       stateMachineSnapshots]);
 *     bindMeetingsStoreDb(db);
 *   }
 */
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { type SnapshotStore } from "@plugin/core";
import { hmrSingleton } from "@plugin/runtime";
import type {
  AgreementPosture,
  MeetingState,
  RequiredRole,
} from "./tables.js";
import {
  auditLog as auditLogTable,
  caseManagerships as caseManagershipsTable,
  teacherAssignments as teacherAssignmentsTable,
  studentPersonas as studentPersonasTable,
  familyMemberships as familyMembershipsTable,
  consents as consentsTable,
  decisions as decisionsTable,
  meetingParticipants as participantsTable,
  meetings as meetingsTable,
  pwns as pwnsTable,
  safeguards as safeguardsTable,
  stateMachineSnapshots as snapshotsTable,
  students as studentsTable,
} from "./tables.js";

export interface StoredDecision {
  readonly id: string;
  readonly meetingId: string;
  readonly authorPersonId: string;
  readonly body: string;
  readonly topic: string | null;
  readonly createdAt: string;
  readonly updatedAt: string | null;
}

export interface StoredStudent {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  /**
   * ISO-8601 date string (YYYY-MM-DD). Required — IDEA eligibility
   * windows are date-of-birth-relative (Part C → Part B transition
   * at age 3, eligibility timing for 14+ transition planning, age-out
   * at 22). The store enforces this so a child record can't reach
   * an IEP flow without the data point those flows need.
   */
  readonly dateOfBirth: string;
  readonly grade: string | null;
  readonly homeLanguage: string;
  readonly fieCompletedOn: string | null;
}

/** Family-member → student link (the legal-guardian relationship).
 *  Iter 72: written by addStudent + addFamilyMembership actions; read
 *  by listStudentIdsParentedBy. `startAt` defaults to now; `endAt`
 *  open-ended for active links. */
export interface StoredFamilyMembership {
  readonly id: string;
  readonly personId: string;
  readonly studentId: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
}

/** Iter 73: relationship-row shape shared across the three iter-73
 *  relationship tables (case_managerships, teacher_assignments,
 *  student_personas). Same temporal columns the access-control api's
 *  isActive filter reads. */
export interface StoredRelationship {
  readonly id: string;
  readonly personId: string;
  readonly studentId: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
}

export interface StoredMeeting {
  readonly id: string;
  readonly studentId: string;
  readonly state: MeetingState;
  readonly scheduledAt: string | null;
  readonly heldAt: string | null;
  readonly noticeSentAt: string | null;
  /** Iter 5: surfaced for the statutory-clock timeline (motif #2). */
  readonly noticeWaiverSignedAt: string | null;
  readonly recessStartedAt: string | null;
  readonly recessEndsAt: string | null;
  readonly finalizedAt: string | null;
  readonly requiredRoles: readonly RequiredRole[];
  readonly organizerPersonId: string | null;
  readonly createdAt: string;
}

export interface StoredParticipant {
  readonly id: string;
  readonly meetingId: string;
  readonly personId: string;
  readonly requiredRole: RequiredRole;
  readonly attendedAt: string | null;
  readonly signatureAt: string | null;
  readonly agreement: AgreementPosture | null;
}

export interface StoredAuditEntry {
  readonly id: string;
  readonly meetingId: string | null;
  readonly action: string;
  readonly actorPersonId: string | null;
  readonly at: string;
  readonly metadata: Record<string, unknown>;
}

export interface StoredPwnRow {
  readonly id: string;
  readonly meetingId: string;
  readonly createdAt: string;
  readonly createdBy: string;
}

export interface StoredConsentRow {
  readonly id: string;
  readonly studentId: string;
  readonly meetingId: string | null;
  readonly type: "initial_evaluation" | "initial_services";
  readonly createdAt: string;
}

export interface StoredSafeguardRow {
  readonly id: string;
  readonly meetingId: string;
  readonly createdAt: string;
}

export interface MeetingsStore {
  upsertStudent(s: StoredStudent): void;
  /**
   * Iter 72: atomic "add a student PLUS the first parent/guardian
   * link." Wraps an INSERT into `meetings_students` + an INSERT into
   * `meetings_family_memberships` in one SQLite transaction so the
   * system can't reach a state where a student exists without at
   * least one family link (D-0051; §300.300 / §300.322).
   *
   * Both ids are caller-supplied; both inserts use ON CONFLICT logic
   * (student id collision throws; membership id collision throws —
   * the caller is responsible for unique id generation).
   */
  addStudentWithFirstGuardian(input: {
    readonly student: StoredStudent;
    readonly guardianMembershipId: string;
    readonly guardianPersonId: string;
    readonly guardianLinkStartAt: string;
  }): void;
  getStudent(id: string): StoredStudent | undefined;
  listStudentIds(): readonly string[];
  /** Iter 72: family-link reads (already used by
   *  listStudentIdsParentedBy but exposed here for the admin UI). */
  listFamilyMemberships(studentId: string): readonly StoredFamilyMembership[];

  /* ── Iter 73 — three relationship writers ──────────────────────
   * Each adds an open-ended link (endAt = null) for the given
   * person + student pair. Caller supplies the id; the writer
   * throws on duplicate-id collision. `startAt` defaults to the
   * current ISO timestamp when undefined.
   *
   * D-0051 already covers the parent link (created atomically with
   * the student); iter 73 covers the other three predicate types.
   * --------------------------------------------------------------- */
  addCaseManagership(input: {
    readonly id: string;
    readonly personId: string;
    readonly studentId: string;
    readonly startAt?: string;
  }): void;
  addTeacherAssignment(input: {
    readonly id: string;
    readonly personId: string;
    readonly studentId: string;
    readonly startAt?: string;
  }): void;
  addStudentPersonaLink(input: {
    readonly id: string;
    readonly personId: string;
    readonly studentId: string;
    readonly startAt?: string;
  }): void;
  /* Iter 73: relationship reads — admin-page list surface. */
  listCaseManagerships(studentId: string): readonly StoredRelationship[];
  listTeacherAssignments(studentId: string): readonly StoredRelationship[];
  listStudentPersonaLinks(studentId: string): readonly StoredRelationship[];

  createMeeting(m: StoredMeeting): StoredMeeting;
  updateMeeting(id: string, patch: Partial<StoredMeeting>): StoredMeeting;
  getMeeting(id: string): StoredMeeting | undefined;
  listMeetingIds(): readonly string[];
  listMeetingsForStudent(studentId: string): readonly string[];
  /**
   * Iter 53: stable content-fingerprint over every meetings column
   * the StudentJourney derivation reads (createdAt, scheduledAt,
   * heldAt, notice/recess/finalized timestamps). Cheap to recompute
   * — one indexed query, no joins. Used as a cache key so a derived
   * journey is reused as long as none of its inputs have changed.
   *
   * Deterministic for identical inputs; changes the moment ANY
   * journey-relevant timestamp on ANY meeting for the student
   * shifts.
   */
  fingerprintForStudent(studentId: string): string;
  /**
   * Iter 7 (IEP product loop): the case manager's caseload.
   * Returns the meetings whose student is connected to `personId`
   * via the iter-2 `meetings.CASE_MANAGES` predicate (read from
   * the meetings_case_managerships table). Newest createdAt first.
   *
   * Empty for personas with no case-managerships.
   *
   * Other persona scoping (PARENTS, TEACHES, IS_STUDENT) lands in
   * later iterations using the same pattern.
   */
  listMeetingIdsForCaseManager(personId: string): readonly string[];
  /**
   * Iter 19 (IEP product loop): teacher's filtered caseload. Returns
   * the meetings whose student is connected to `personId` via the
   * iter-2 `meetings.TEACHES` predicate (read from
   * meetings_teacher_assignments). Gen-ed teachers, sped teachers,
   * and (when teacher assignments cover them) related-service
   * providers all surface here. Newest createdAt first.
   */
  listMeetingIdsForTeacher(personId: string): readonly string[];
  /**
   * Iter 21 (IEP product loop): roster shape backing the
   * persona-scoped /students page. Each method returns the student
   * IDs the persona is connected to via the matching predicate.
   * Sorted alphabetically by lastName so the listing reads as a
   * roster, not a creation-order log.
   */
  listStudentIdsCaseManagedBy(personId: string): readonly string[];
  listStudentIdsParentedBy(personId: string): readonly string[];
  listStudentIdsTaughtBy(personId: string): readonly string[];
  /**
   * Iter 20 (IEP product loop): student's self-view. Returns the
   * meeting ids whose student is bound to the persona via the iter-2
   * `meetings.IS_STUDENT` predicate (read from
   * meetings_student_personas). Used for the age-14+ self-advocacy
   * surface.
   */
  listMeetingIdsForStudentPersona(personId: string): readonly string[];
  /**
   * Iter 20: companion to listMeetingIdsForStudentPersona —
   * resolves the studentId the persona IS (singular; a persona
   * represents exactly one student). Returns undefined when the
   * persona has no IS_STUDENT row.
   */
  getStudentIdForStudentPersona(personId: string): string | undefined;
  /**
   * Iter 12 (IEP product loop): meeting decisions feed.
   * Returns decisions for a meeting in chronological order
   * (oldest first — the meeting played out in this order).
   */
  listDecisions(meetingId: string): readonly StoredDecision[];
  /**
   * Iter 13: record a new decision authored by personId on a
   * meeting. Returns the persisted row.
   */
  addDecision(spec: {
    id: string;
    meetingId: string;
    authorPersonId: string;
    body: string;
    topic: string | null;
    createdAt: string;
  }): StoredDecision;

  addParticipant(p: StoredParticipant): void;
  updateParticipant(
    id: string,
    patch: Partial<StoredParticipant>,
  ): StoredParticipant;
  findParticipant(
    meetingId: string,
    personId: string,
  ): StoredParticipant | undefined;
  listParticipants(meetingId: string): readonly StoredParticipant[];

  recordAudit(entry: StoredAuditEntry): void;
  listAudit(meetingId: string): readonly StoredAuditEntry[];

  addPwn(row: StoredPwnRow): void;
  getPwn(id: string): StoredPwnRow | undefined;
  listPwns(meetingId: string): readonly StoredPwnRow[];

  addConsent(row: StoredConsentRow): void;
  getConsent(id: string): StoredConsentRow | undefined;
  listConsents(studentId: string): readonly StoredConsentRow[];

  addSafeguard(row: StoredSafeguardRow): void;
  getSafeguard(id: string): StoredSafeguardRow | undefined;
  listSafeguards(meetingId: string): readonly StoredSafeguardRow[];

  readonly ardSnapshots: SnapshotStore;
  readonly pwnSnapshots: SnapshotStore;
  readonly consentSnapshots: SnapshotStore;
  readonly safeguardsSnapshots: SnapshotStore;

  reset(): void;
}

// ── DB binding ─────────────────────────────────────────────────────

interface DbSlot {
  db: BetterSQLite3Database | undefined;
}

const slot = hmrSingleton<DbSlot>(
  "plugin-meetings.store-db",
  () => ({ db: undefined }),
);

export function bindMeetingsStoreDb(db: BetterSQLite3Database): void {
  slot.read().db = db;
}

function requireDb(): BetterSQLite3Database {
  const db = slot.read().db;
  if (db === undefined) {
    throw new Error(
      "meetings store: no SQLite client bound. Call bindMeetingsStoreDb(db) " +
        "from plugin activate() before invoking getMeetingsStore().",
    );
  }
  return db;
}

// ── Row mapping ────────────────────────────────────────────────────

type StudentRow = typeof studentsTable.$inferSelect;
type MeetingRow = typeof meetingsTable.$inferSelect;
type ParticipantRow = typeof participantsTable.$inferSelect;
type AuditRow = typeof auditLogTable.$inferSelect;
type PwnRow = typeof pwnsTable.$inferSelect;
type ConsentRow = typeof consentsTable.$inferSelect;
type SafeguardRow = typeof safeguardsTable.$inferSelect;

function mapStudent(r: StudentRow): StoredStudent {
  return {
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    dateOfBirth: r.dateOfBirth,
    grade: r.grade ?? null,
    homeLanguage: r.homeLanguage,
    fieCompletedOn: r.fieCompletedOn ?? null,
  };
}

function mapMeeting(r: MeetingRow): StoredMeeting {
  return {
    id: r.id,
    studentId: r.studentId,
    state: r.state,
    scheduledAt: r.scheduledAt ?? null,
    heldAt: r.heldAt ?? null,
    noticeSentAt: r.noticeSentAt ?? null,
    noticeWaiverSignedAt: r.noticeWaiverSignedAt ?? null,
    recessStartedAt: r.recessStartedAt ?? null,
    recessEndsAt: r.recessEndsAt ?? null,
    finalizedAt: r.finalizedAt ?? null,
    requiredRoles: r.requiredRoles,
    organizerPersonId: r.organizerPersonId ?? null,
    createdAt: r.createdAt,
  };
}

function mapParticipant(r: ParticipantRow): StoredParticipant {
  return {
    id: r.id,
    meetingId: r.meetingId,
    personId: r.personId,
    requiredRole: r.requiredRole,
    attendedAt: r.attendedAt ?? null,
    signatureAt: r.signatureAt ?? null,
    agreement: r.agreement ?? null,
  };
}

function mapAudit(r: AuditRow): StoredAuditEntry {
  return {
    id: r.id,
    meetingId: r.meetingId ?? null,
    action: r.action,
    actorPersonId: r.actorPersonId ?? null,
    at: r.at,
    metadata: r.metadata,
  };
}

function mapPwn(r: PwnRow): StoredPwnRow {
  return {
    id: r.id,
    meetingId: r.meetingId,
    createdAt: r.createdAt,
    // The schema column `acknowledged_by` repurposed as `createdBy`
    // for the StoredPwnRow shape — pre-D-0042 the store didn't
    // serialize `createdBy` so we carry the actor through here.
    // PwnRow has no createdBy column today; default to an empty
    // string so reads don't blow up. Server actions write through
    // addPwn which the rewrite preserves.
    createdBy: r.acknowledgedBy ?? "",
  };
}

function mapConsent(r: ConsentRow): StoredConsentRow {
  return {
    id: r.id,
    studentId: r.studentId,
    meetingId: r.meetingId ?? null,
    type: r.type as StoredConsentRow["type"],
    createdAt: r.createdAt,
  };
}

function mapSafeguard(r: SafeguardRow): StoredSafeguardRow {
  return {
    id: r.id,
    meetingId: r.meetingId,
    createdAt: r.createdAt,
  };
}

// ── Snapshot store helper (E.7 polymorphic table) ──────────────────

function snapshotStoreFor(
  db: BetterSQLite3Database,
  machineId: string,
): SnapshotStore {
  return {
    get(instanceId) {
      const rows = db
        .select()
        .from(snapshotsTable)
        .where(
          and(
            eq(snapshotsTable.machineId, machineId),
            eq(snapshotsTable.instanceId, instanceId),
          ),
        )
        .all() as Array<typeof snapshotsTable.$inferSelect>;
      return rows[0]?.snapshot;
    },
    set(instanceId, snapshot) {
      const now = new Date().toISOString();
      // Upsert (INSERT OR REPLACE) — better-sqlite3 + drizzle
      // supports ON CONFLICT DO UPDATE.
      db.insert(snapshotsTable)
        .values({
          machineId,
          instanceId,
          snapshot: snapshot as Record<string, unknown>,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [snapshotsTable.machineId, snapshotsTable.instanceId],
          set: {
            snapshot: snapshot as Record<string, unknown>,
            updatedAt: now,
          },
        })
        .run();
    },
  };
}

// ── Public accessor ────────────────────────────────────────────────

const NULL_STORE: MeetingsStore = (() => {
  const noop = (): never => requireDb() as never;
  return {
    upsertStudent: noop,
    addStudentWithFirstGuardian: noop,
    getStudent: noop,
    listStudentIds: noop,
    listFamilyMemberships: noop,
    addCaseManagership: noop,
    addTeacherAssignment: noop,
    addStudentPersonaLink: noop,
    listCaseManagerships: noop,
    listTeacherAssignments: noop,
    listStudentPersonaLinks: noop,
    createMeeting: noop,
    updateMeeting: noop,
    getMeeting: noop,
    listMeetingIds: noop,
    listMeetingsForStudent: noop,
    fingerprintForStudent: noop,
    listMeetingIdsForCaseManager: noop,
    listMeetingIdsForTeacher: noop,
    listMeetingIdsForStudentPersona: noop,
    getStudentIdForStudentPersona: noop,
    listStudentIdsCaseManagedBy: noop,
    listStudentIdsParentedBy: noop,
    listStudentIdsTaughtBy: noop,
    listDecisions: noop,
    addDecision: noop,
    addParticipant: noop,
    updateParticipant: noop,
    findParticipant: noop,
    listParticipants: noop,
    recordAudit: noop,
    listAudit: noop,
    addPwn: noop,
    getPwn: noop,
    listPwns: noop,
    addConsent: noop,
    getConsent: noop,
    listConsents: noop,
    addSafeguard: noop,
    getSafeguard: noop,
    listSafeguards: noop,
    ardSnapshots: { get: noop, set: noop },
    pwnSnapshots: { get: noop, set: noop },
    consentSnapshots: { get: noop, set: noop },
    safeguardsSnapshots: { get: noop, set: noop },
    // reset is a no-op pre-bind so beforeEach() idioms don't blow up.
    reset() {},
  };
})();

export function getMeetingsStore(): MeetingsStore {
  if (slot.read().db === undefined) return NULL_STORE;
  const db = requireDb();
  return {
    upsertStudent(s) {
      db.insert(studentsTable)
        .values({
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          dateOfBirth: s.dateOfBirth,
          grade: s.grade,
          homeLanguage: s.homeLanguage,
          fieCompletedOn: s.fieCompletedOn,
          createdAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: studentsTable.id,
          set: {
            firstName: s.firstName,
            lastName: s.lastName,
            dateOfBirth: s.dateOfBirth,
            grade: s.grade,
            homeLanguage: s.homeLanguage,
            fieCompletedOn: s.fieCompletedOn,
          },
        })
        .run();
    },
    addStudentWithFirstGuardian(input) {
      // Atomic: both inserts succeed or neither does. Drizzle's
      // sync transaction (better-sqlite3 backend) wraps in
      // BEGIN/COMMIT and ROLLBACK on throw, so a unique-id conflict
      // or precondition failure leaves both tables untouched for
      // the failed pair. The student-id collision is the more
      // common failure mode (the membership id is random-tailed).
      db.transaction((tx) => {
        const existing = tx
          .select({ id: studentsTable.id })
          .from(studentsTable)
          .where(eq(studentsTable.id, input.student.id))
          .all();
        if (existing.length > 0) {
          throw new Error(
            `addStudentWithFirstGuardian: student id "${input.student.id}" already exists`,
          );
        }
        tx.insert(studentsTable)
          .values({
            id: input.student.id,
            firstName: input.student.firstName,
            lastName: input.student.lastName,
            dateOfBirth: input.student.dateOfBirth,
            grade: input.student.grade,
            homeLanguage: input.student.homeLanguage,
            fieCompletedOn: input.student.fieCompletedOn,
            createdAt: new Date().toISOString(),
          })
          .run();
        tx.insert(familyMembershipsTable)
          .values({
            id: input.guardianMembershipId,
            personId: input.guardianPersonId,
            studentId: input.student.id,
            startAt: input.guardianLinkStartAt,
            endAt: null,
          })
          .run();
      });
    },
    listFamilyMemberships(studentId) {
      return db
        .select()
        .from(familyMembershipsTable)
        .where(eq(familyMembershipsTable.studentId, studentId))
        .all()
        .map((r) => ({
          id: r.id,
          personId: r.personId,
          studentId: r.studentId,
          startAt: r.startAt ?? null,
          endAt: r.endAt ?? null,
        }));
    },
    addCaseManagership(input) {
      db.insert(caseManagershipsTable)
        .values({
          id: input.id,
          personId: input.personId,
          studentId: input.studentId,
          startAt: input.startAt ?? new Date().toISOString(),
          endAt: null,
        })
        .run();
    },
    addTeacherAssignment(input) {
      db.insert(teacherAssignmentsTable)
        .values({
          id: input.id,
          personId: input.personId,
          studentId: input.studentId,
          startAt: input.startAt ?? new Date().toISOString(),
          endAt: null,
        })
        .run();
    },
    addStudentPersonaLink(input) {
      db.insert(studentPersonasTable)
        .values({
          id: input.id,
          personId: input.personId,
          studentId: input.studentId,
          startAt: input.startAt ?? new Date().toISOString(),
          endAt: null,
        })
        .run();
    },
    listCaseManagerships(studentId) {
      return db
        .select()
        .from(caseManagershipsTable)
        .where(eq(caseManagershipsTable.studentId, studentId))
        .all()
        .map((r) => ({
          id: r.id,
          personId: r.personId,
          studentId: r.studentId,
          startAt: r.startAt ?? null,
          endAt: r.endAt ?? null,
        }));
    },
    listTeacherAssignments(studentId) {
      return db
        .select()
        .from(teacherAssignmentsTable)
        .where(eq(teacherAssignmentsTable.studentId, studentId))
        .all()
        .map((r) => ({
          id: r.id,
          personId: r.personId,
          studentId: r.studentId,
          startAt: r.startAt ?? null,
          endAt: r.endAt ?? null,
        }));
    },
    listStudentPersonaLinks(studentId) {
      return db
        .select()
        .from(studentPersonasTable)
        .where(eq(studentPersonasTable.studentId, studentId))
        .all()
        .map((r) => ({
          id: r.id,
          personId: r.personId,
          studentId: r.studentId,
          startAt: r.startAt ?? null,
          endAt: r.endAt ?? null,
        }));
    },
    getStudent(id) {
      const rows = db
        .select()
        .from(studentsTable)
        .where(eq(studentsTable.id, id))
        .all() as StudentRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapStudent(r);
    },
    listStudentIds() {
      return db
        .select({ id: studentsTable.id })
        .from(studentsTable)
        .all()
        .map((r) => r.id);
    },
    createMeeting(m) {
      const existing = db
        .select()
        .from(meetingsTable)
        .where(eq(meetingsTable.id, m.id))
        .all();
      if (existing.length > 0) {
        throw new Error(`meeting already exists: ${m.id}`);
      }
      db.insert(meetingsTable)
        .values({
          id: m.id,
          studentId: m.studentId,
          state: m.state,
          scheduledAt: m.scheduledAt,
          heldAt: m.heldAt,
          noticeSentAt: m.noticeSentAt,
          recessStartedAt: m.recessStartedAt,
          recessEndsAt: m.recessEndsAt,
          finalizedAt: m.finalizedAt,
          requiredRoles: [...m.requiredRoles],
          organizerPersonId: m.organizerPersonId,
          createdAt: m.createdAt,
        })
        .run();
      return m;
    },
    updateMeeting(id, patch) {
      const found = this.getMeeting(id);
      if (found === undefined) {
        throw new Error(`meeting not found: ${id}`);
      }
      const next: StoredMeeting = { ...found, ...patch };
      const update: Record<string, unknown> = {};
      if (patch.state !== undefined) update["state"] = patch.state;
      if (patch.scheduledAt !== undefined) update["scheduledAt"] = patch.scheduledAt;
      if (patch.heldAt !== undefined) update["heldAt"] = patch.heldAt;
      if (patch.noticeSentAt !== undefined)
        update["noticeSentAt"] = patch.noticeSentAt;
      if (patch.recessStartedAt !== undefined)
        update["recessStartedAt"] = patch.recessStartedAt;
      if (patch.recessEndsAt !== undefined)
        update["recessEndsAt"] = patch.recessEndsAt;
      if (patch.finalizedAt !== undefined)
        update["finalizedAt"] = patch.finalizedAt;
      if (patch.requiredRoles !== undefined)
        update["requiredRoles"] = [...patch.requiredRoles];
      if (patch.organizerPersonId !== undefined)
        update["organizerPersonId"] = patch.organizerPersonId;
      if (Object.keys(update).length > 0) {
        db.update(meetingsTable)
          .set(update)
          .where(eq(meetingsTable.id, id))
          .run();
      }
      return next;
    },
    getMeeting(id) {
      const rows = db
        .select()
        .from(meetingsTable)
        .where(eq(meetingsTable.id, id))
        .all() as MeetingRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapMeeting(r);
    },
    listMeetingIds() {
      return db
        .select({ id: meetingsTable.id })
        .from(meetingsTable)
        .all()
        .map((r) => r.id);
    },
    listMeetingsForStudent(studentId) {
      return db
        .select({ id: meetingsTable.id })
        .from(meetingsTable)
        .where(eq(meetingsTable.studentId, studentId))
        .all()
        .map((r) => r.id);
    },
    fingerprintForStudent(studentId) {
      // Sorted by id so the hash is order-independent. Only the
      // columns buildJourneyFacts + buildEventDetails read — adding
      // a column to either derivation would mean the cache could
      // miss a journey input change, so the SELECT lists and the
      // pure derivation modules' read sets must stay in lockstep.
      const meetingRows = db
        .select({
          id: meetingsTable.id,
          createdAt: meetingsTable.createdAt,
          scheduledAt: meetingsTable.scheduledAt,
          heldAt: meetingsTable.heldAt,
          noticeSentAt: meetingsTable.noticeSentAt,
          noticeWaiverSignedAt: meetingsTable.noticeWaiverSignedAt,
          recessStartedAt: meetingsTable.recessStartedAt,
          recessEndsAt: meetingsTable.recessEndsAt,
          finalizedAt: meetingsTable.finalizedAt,
        })
        .from(meetingsTable)
        .where(eq(meetingsTable.studentId, studentId))
        .all()
        .sort((a, b) => a.id.localeCompare(b.id));
      // Iter 54: triennial reevaluation projection reads
      // students.fieCompletedOn, so include it in the fingerprint
      // — otherwise a FIE-date edit wouldn't bust the cache.
      const studentRow = db
        .select({ fieCompletedOn: studentsTable.fieCompletedOn })
        .from(studentsTable)
        .where(eq(studentsTable.id, studentId))
        .all()[0] ?? { fieCompletedOn: null };
      // Iter 56: event-detail derivation reads participants, audit,
      // decisions, pwns, safeguards (per meeting) + consents (per
      // student). The fingerprint covers every column those reads
      // touch — anything less would mean a sub-table edit (e.g. a
      // new signature) wouldn't bust the cache.
      const meetingIds = meetingRows.map((r) => r.id);
      const participantRows =
        meetingIds.length === 0
          ? []
          : db
              .select({
                id: participantsTable.id,
                meetingId: participantsTable.meetingId,
                personId: participantsTable.personId,
                requiredRole: participantsTable.requiredRole,
                attendedAt: participantsTable.attendedAt,
                signatureAt: participantsTable.signatureAt,
              })
              .from(participantsTable)
              .all()
              .filter((p) => meetingIds.includes(p.meetingId))
              .sort((a, b) => a.id.localeCompare(b.id));
      const auditRows =
        meetingIds.length === 0
          ? []
          : db
              .select({
                id: auditLogTable.id,
                meetingId: auditLogTable.meetingId,
                action: auditLogTable.action,
                actorPersonId: auditLogTable.actorPersonId,
                at: auditLogTable.at,
              })
              .from(auditLogTable)
              .all()
              .filter(
                (a) =>
                  a.meetingId !== null && meetingIds.includes(a.meetingId),
              )
              .sort((a, b) => a.id.localeCompare(b.id));
      const decisionRows =
        meetingIds.length === 0
          ? []
          : db
              .select({
                id: decisionsTable.id,
                meetingId: decisionsTable.meetingId,
                updatedAt: decisionsTable.updatedAt,
                createdAt: decisionsTable.createdAt,
              })
              .from(decisionsTable)
              .all()
              .filter((d) => meetingIds.includes(d.meetingId))
              .sort((a, b) => a.id.localeCompare(b.id));
      const pwnRows =
        meetingIds.length === 0
          ? []
          : db
              .select({
                id: pwnsTable.id,
                meetingId: pwnsTable.meetingId,
                createdAt: pwnsTable.createdAt,
                status: pwnsTable.status,
              })
              .from(pwnsTable)
              .all()
              .filter((p) => meetingIds.includes(p.meetingId))
              .sort((a, b) => a.id.localeCompare(b.id));
      const safeguardRows =
        meetingIds.length === 0
          ? []
          : db
              .select({
                id: safeguardsTable.id,
                meetingId: safeguardsTable.meetingId,
                createdAt: safeguardsTable.createdAt,
              })
              .from(safeguardsTable)
              .all()
              .filter((s) => meetingIds.includes(s.meetingId))
              .sort((a, b) => a.id.localeCompare(b.id));
      const consentRows = db
        .select({
          id: consentsTable.id,
          studentId: consentsTable.studentId,
          meetingId: consentsTable.meetingId,
          type: consentsTable.type,
          createdAt: consentsTable.createdAt,
        })
        .from(consentsTable)
        .where(eq(consentsTable.studentId, studentId))
        .all()
        .sort((a, b) => a.id.localeCompare(b.id));
      return createHash("sha1")
        .update(
          JSON.stringify({
            studentRow,
            meetingRows,
            participantRows,
            auditRows,
            decisionRows,
            pwnRows,
            safeguardRows,
            consentRows,
          }),
        )
        .digest("hex");
    },
    listDecisions(meetingId) {
      const rows = db
        .select()
        .from(decisionsTable)
        .where(eq(decisionsTable.meetingId, meetingId))
        .all() as {
          id: string;
          meetingId: string;
          authorPersonId: string;
          body: string;
          topic: string | null;
          createdAt: string;
          updatedAt: string | null;
        }[];
      return rows
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((r) => ({
          id: r.id,
          meetingId: r.meetingId,
          authorPersonId: r.authorPersonId,
          body: r.body,
          topic: r.topic,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        }));
    },
    addDecision(spec) {
      db.insert(decisionsTable)
        .values({
          id: spec.id,
          meetingId: spec.meetingId,
          authorPersonId: spec.authorPersonId,
          body: spec.body,
          topic: spec.topic,
          createdAt: spec.createdAt,
          updatedAt: null,
        })
        .run();
      return {
        id: spec.id,
        meetingId: spec.meetingId,
        authorPersonId: spec.authorPersonId,
        body: spec.body,
        topic: spec.topic,
        createdAt: spec.createdAt,
        updatedAt: null,
      };
    },
    listMeetingIdsForCaseManager(personId) {
      // Iter 7: join case_managerships → meetings (via studentId)
      // to surface the case manager's caseload. Drizzle's typed
      // join is more readable than a sub-select here. Newest
      // createdAt first so the dashboard sort matches the legacy
      // /meetings page.
      return db
        .select({ id: meetingsTable.id, createdAt: meetingsTable.createdAt })
        .from(meetingsTable)
        .innerJoin(
          caseManagershipsTable,
          eq(meetingsTable.studentId, caseManagershipsTable.studentId),
        )
        .where(eq(caseManagershipsTable.personId, personId))
        .all()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => r.id);
    },
    listMeetingIdsForTeacher(personId) {
      // Iter 19: parallels listMeetingIdsForCaseManager but joins
      // through meetings_teacher_assignments. A teacher persona
      // (gen-ed or sped) sees only meetings for students they
      // TEACH. dedupe in case a student has multiple teacher
      // assignment rows for the same person (shouldn't happen in
      // practice; cheap insurance).
      const ids = db
        .select({ id: meetingsTable.id, createdAt: meetingsTable.createdAt })
        .from(meetingsTable)
        .innerJoin(
          teacherAssignmentsTable,
          eq(meetingsTable.studentId, teacherAssignmentsTable.studentId),
        )
        .where(eq(teacherAssignmentsTable.personId, personId))
        .all()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => r.id);
      return Array.from(new Set(ids));
    },
    listMeetingIdsForStudentPersona(personId) {
      // Iter 20: join meetings_student_personas → meetings via
      // studentId. A student persona binds to exactly one student
      // record (the persona IS the student); they see only their
      // own meetings.
      return db
        .select({ id: meetingsTable.id, createdAt: meetingsTable.createdAt })
        .from(meetingsTable)
        .innerJoin(
          studentPersonasTable,
          eq(meetingsTable.studentId, studentPersonasTable.studentId),
        )
        .where(eq(studentPersonasTable.personId, personId))
        .all()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => r.id);
    },
    getStudentIdForStudentPersona(personId) {
      const row = db
        .select({ studentId: studentPersonasTable.studentId })
        .from(studentPersonasTable)
        .where(eq(studentPersonasTable.personId, personId))
        .get();
      return row?.studentId;
    },
    listStudentIdsCaseManagedBy(personId) {
      return db
        .select({ studentId: caseManagershipsTable.studentId })
        .from(caseManagershipsTable)
        .where(eq(caseManagershipsTable.personId, personId))
        .all()
        .map((r) => r.studentId);
    },
    listStudentIdsParentedBy(personId) {
      return db
        .select({ studentId: familyMembershipsTable.studentId })
        .from(familyMembershipsTable)
        .where(eq(familyMembershipsTable.personId, personId))
        .all()
        .map((r) => r.studentId);
    },
    listStudentIdsTaughtBy(personId) {
      // dedupe in case teacher_assignments has multiple rows
      // pointing the same teacher at the same student (different
      // years / settings; not seeded but possible).
      const ids = db
        .select({ studentId: teacherAssignmentsTable.studentId })
        .from(teacherAssignmentsTable)
        .where(eq(teacherAssignmentsTable.personId, personId))
        .all()
        .map((r) => r.studentId);
      return Array.from(new Set(ids));
    },
    addParticipant(p) {
      const existing = db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.id, p.id))
        .all();
      if (existing.length > 0) {
        throw new Error(`participant already exists: ${p.id}`);
      }
      db.insert(participantsTable)
        .values({
          id: p.id,
          meetingId: p.meetingId,
          personId: p.personId,
          requiredRole: p.requiredRole,
          attendedAt: p.attendedAt,
          signatureAt: p.signatureAt,
          agreement: p.agreement,
        })
        .run();
    },
    updateParticipant(id, patch) {
      const rows = db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.id, id))
        .all() as ParticipantRow[];
      const existing = rows[0];
      if (existing === undefined) {
        throw new Error(`participant not found: ${id}`);
      }
      const update: Record<string, unknown> = {};
      if (patch.meetingId !== undefined) update["meetingId"] = patch.meetingId;
      if (patch.personId !== undefined) update["personId"] = patch.personId;
      if (patch.requiredRole !== undefined)
        update["requiredRole"] = patch.requiredRole;
      if (patch.attendedAt !== undefined) update["attendedAt"] = patch.attendedAt;
      if (patch.signatureAt !== undefined)
        update["signatureAt"] = patch.signatureAt;
      if (patch.agreement !== undefined) update["agreement"] = patch.agreement;
      if (Object.keys(update).length > 0) {
        db.update(participantsTable)
          .set(update)
          .where(eq(participantsTable.id, id))
          .run();
      }
      return { ...mapParticipant(existing), ...patch };
    },
    findParticipant(meetingId, personId) {
      const rows = db
        .select()
        .from(participantsTable)
        .where(
          and(
            eq(participantsTable.meetingId, meetingId),
            eq(participantsTable.personId, personId),
          ),
        )
        .all() as ParticipantRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapParticipant(r);
    },
    listParticipants(meetingId) {
      const rows = db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.meetingId, meetingId))
        .all() as ParticipantRow[];
      return rows.map(mapParticipant);
    },
    recordAudit(entry) {
      db.insert(auditLogTable)
        .values({
          id: entry.id,
          meetingId: entry.meetingId,
          action: entry.action,
          actorPersonId: entry.actorPersonId,
          at: entry.at,
          metadata: entry.metadata,
        })
        .run();
    },
    listAudit(meetingId) {
      const rows = db
        .select()
        .from(auditLogTable)
        .where(eq(auditLogTable.meetingId, meetingId))
        .all() as AuditRow[];
      rows.sort((a, b) => a.at.localeCompare(b.at));
      return rows.map(mapAudit);
    },
    addPwn(row) {
      const existing = db
        .select()
        .from(pwnsTable)
        .where(eq(pwnsTable.id, row.id))
        .all();
      if (existing.length > 0) {
        throw new Error(`pwn already exists: ${row.id}`);
      }
      db.insert(pwnsTable)
        .values({
          id: row.id,
          meetingId: row.meetingId,
          createdAt: row.createdAt,
          // Stash createdBy on acknowledgedBy column (no dedicated
          // column for it in the schema today; mapPwn projects it
          // back). Future migration can add a created_by column.
          acknowledgedBy: row.createdBy,
        })
        .run();
    },
    getPwn(id) {
      const rows = db
        .select()
        .from(pwnsTable)
        .where(eq(pwnsTable.id, id))
        .all() as PwnRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapPwn(r);
    },
    listPwns(meetingId) {
      const rows = db
        .select()
        .from(pwnsTable)
        .where(eq(pwnsTable.meetingId, meetingId))
        .all() as PwnRow[];
      return rows.map(mapPwn);
    },
    addConsent(row) {
      const existing = db
        .select()
        .from(consentsTable)
        .where(eq(consentsTable.id, row.id))
        .all();
      if (existing.length > 0) {
        throw new Error(`consent already exists: ${row.id}`);
      }
      db.insert(consentsTable)
        .values({
          id: row.id,
          studentId: row.studentId,
          meetingId: row.meetingId,
          type: row.type,
          createdAt: row.createdAt,
        })
        .run();
    },
    getConsent(id) {
      const rows = db
        .select()
        .from(consentsTable)
        .where(eq(consentsTable.id, id))
        .all() as ConsentRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapConsent(r);
    },
    listConsents(studentId) {
      const rows = db
        .select()
        .from(consentsTable)
        .where(eq(consentsTable.studentId, studentId))
        .all() as ConsentRow[];
      return rows.map(mapConsent);
    },
    addSafeguard(row) {
      const existing = db
        .select()
        .from(safeguardsTable)
        .where(eq(safeguardsTable.id, row.id))
        .all();
      if (existing.length > 0) {
        throw new Error(`safeguard already exists: ${row.id}`);
      }
      db.insert(safeguardsTable)
        .values({
          id: row.id,
          meetingId: row.meetingId,
          createdAt: row.createdAt,
        })
        .run();
    },
    getSafeguard(id) {
      const rows = db
        .select()
        .from(safeguardsTable)
        .where(eq(safeguardsTable.id, id))
        .all() as SafeguardRow[];
      const r = rows[0];
      return r === undefined ? undefined : mapSafeguard(r);
    },
    listSafeguards(meetingId) {
      const rows = db
        .select()
        .from(safeguardsTable)
        .where(eq(safeguardsTable.meetingId, meetingId))
        .all() as SafeguardRow[];
      return rows.map(mapSafeguard);
    },
    ardSnapshots: snapshotStoreFor(db, "ardLifecycle"),
    pwnSnapshots: snapshotStoreFor(db, "pwnFlow"),
    consentSnapshots: snapshotStoreFor(db, "consentFlow"),
    safeguardsSnapshots: snapshotStoreFor(db, "safeguardsFlow"),
    reset() {
      db.delete(snapshotsTable).run();
      db.delete(safeguardsTable).run();
      db.delete(consentsTable).run();
      db.delete(pwnsTable).run();
      db.delete(auditLogTable).run();
      db.delete(participantsTable).run();
      db.delete(meetingsTable).run();
      db.delete(studentsTable).run();
    },
  };
}
