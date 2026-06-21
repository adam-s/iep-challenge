/**
 * Drizzle table schemas owned by plugin-meetings.
 *
 * SQLite-flavored after D-0042. Column-type mappings from the
 * previous Postgres declarations:
 *   pg `boolean`                    → integer(..., { mode: "boolean" })
 *   pg `jsonb`                      → text(..., { mode: "json" })
 *   pg `timestamp(.., {tz: true})`  → text(...)   (ISO 8601 strings)
 *
 * Names prefixed `meetings_*` so they don't collide with messages
 * tables in the host tableRegistry (createHost validates uniqueness).
 *
 * Each row that owns an xstate actor carries a `machineSnapshot`
 * column (JSON-mode text) — the SnapshotStore from D-0026 writes
 * `actor.getPersistedSnapshot()` to it per transition.
 */
import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/** ARD lifecycle states — denormalized column matching the machine. */
export const MEETING_STATES = [
  "proposed",
  "notice_pending",
  "in_meeting",
  "reconciled",
  "recess_pending",
  "adjourned_recording",
  "forced_implementation",
  "finalized_locked",
] as const;
export type MeetingState = (typeof MEETING_STATES)[number];

/** §300.321 / 19 TAC §89.1050(d) — required-role classification. */
export const REQUIRED_ROLES = [
  "lea_representative",
  "parent",
  "gen_ed_teacher",
  "special_ed_teacher",
  "evaluator",
  "related_service_provider",
  "interpreter",
  "transition_designee",
  "advocate",
  "part_c_coordinator",
  "child",
  "other",
] as const;
export type RequiredRole = (typeof REQUIRED_ROLES)[number];

/** OBL-037/038 — agreement posture required at recording. */
export const AGREEMENT_POSTURES = [
  "agree",
  "agree_with_exceptions",
  "disagree",
] as const;
export type AgreementPosture = (typeof AGREEMENT_POSTURES)[number];

/** Consent decisions for initial services. */
export const CONSENT_DECISIONS = [
  "pending",
  "granted",
  "denied",
  "revoked",
] as const;
export type ConsentDecision = (typeof CONSENT_DECISIONS)[number];

export const students = sqliteTable("meetings_students", {
  id: text("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  grade: text("grade"),
  homeLanguage: text("home_language").notNull().default("English"),
  fieCompletedOn: text("fie_completed_on"),
  partCExited: integer("part_c_exited", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: text("created_at").notNull(),
});

export const meetings = sqliteTable("meetings_meetings", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  subtype: text("subtype").notNull().default("initial_post_fie"),
  state: text("state").$type<MeetingState>().notNull().default("proposed"),
  scheduledAt: text("scheduled_at"),
  heldAt: text("held_at"),
  noticeSentAt: text("notice_sent_at"),
  noticeWaiverSignedAt: text("notice_waiver_signed_at"),
  recessStartedAt: text("recess_started_at"),
  recessEndsAt: text("recess_ends_at"),
  recessWaivedAt: text("recess_waived_at"),
  forcedImplementationAt: text("forced_implementation_at"),
  finalizedAt: text("finalized_at"),
  specialFactorsConsidered: text("special_factors_considered", {
    mode: "json",
  })
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  recorderNotes: text("recorder_notes"),
  activePhysicalDanger: integer("active_physical_danger", { mode: "boolean" })
    .notNull()
    .default(false),
  expellableOffense: integer("expellable_offense", { mode: "boolean" })
    .notNull()
    .default(false),
  requiredRoles: text("required_roles", { mode: "json" })
    .$type<RequiredRole[]>()
    .notNull()
    .default([]),
  organizerPersonId: text("organizer_person_id"),
  /** Persisted xstate snapshot of the ARD lifecycle actor. */
  machineSnapshot: text("machine_snapshot", { mode: "json" }),
  createdAt: text("created_at").notNull(),
});

export const meetingParticipants = sqliteTable("meetings_participants", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  personId: text("person_id").notNull(),
  requiredRole: text("required_role").$type<RequiredRole>().notNull(),
  invitedAt: text("invited_at"),
  rsvpAt: text("rsvp_at"),
  attendedAt: text("attended_at"),
  signatureAt: text("signature_at"),
  agreement: text("agreement").$type<AgreementPosture>(),
  excusedAt: text("excused_at"),
  excusedInputOnFile: integer("excused_input_on_file", { mode: "boolean" })
    .notNull()
    .default(false),
  participationMode: text("participation_mode").notNull().default("in_person"),
});

export const auditLog = sqliteTable("meetings_audit_log", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id"),
  action: text("action").notNull(),
  actorPersonId: text("actor_person_id"),
  at: text("at").notNull(),
  metadata: text("metadata", { mode: "json" })
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
});

export const graphEdges = sqliteTable("meetings_graph_edges", {
  id: text("id").primaryKey(),
  predicate: text("predicate").notNull(),
  subjectKind: text("subject_kind").notNull(),
  subjectId: text("subject_id").notNull(),
  objectKind: text("object_kind").notNull(),
  objectId: text("object_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

export const consents = sqliteTable("meetings_consents", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  meetingId: text("meeting_id"),
  type: text("type").notNull(),
  decision: text("decision")
    .$type<ConsentDecision>()
    .notNull()
    .default("pending"),
  decidedAt: text("decided_at"),
  decidedBy: text("decided_by"),
  revokedAt: text("revoked_at"),
  revokedBy: text("revoked_by"),
  notes: text("notes"),
  machineSnapshot: text("machine_snapshot", { mode: "json" }),
  createdAt: text("created_at").notNull(),
});

export const pwns = sqliteTable("meetings_pwns", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  status: text("status").notNull().default("draft"),
  fieldsJson: text("fields_json", { mode: "json" })
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  draftedAt: text("drafted_at"),
  sentAt: text("sent_at"),
  acknowledgedAt: text("acknowledged_at"),
  acknowledgedBy: text("acknowledged_by"),
  machineSnapshot: text("machine_snapshot", { mode: "json" }),
  createdAt: text("created_at").notNull(),
});

export const safeguards = sqliteTable("meetings_safeguards", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  status: text("status").notNull().default("presented"),
  acknowledgedAt: text("acknowledged_at"),
  acknowledgedBy: text("acknowledged_by"),
  machineSnapshot: text("machine_snapshot", { mode: "json" }),
  createdAt: text("created_at").notNull(),
});

/**
 * Polymorphic xstate snapshot store (E.7).
 *
 * Every machine that needs persistence — ardLifecycle, pwnFlow,
 * consentFlow, safeguardsFlow — writes its actor snapshot here
 * keyed by (machineId, instanceId). Backstage-shaped to avoid
 * per-machine table proliferation. `snapshot` carries the
 * actor.getPersistedSnapshot() return value as JSON-mode text.
 */
// ────────────────────────────────────────────────────────────────
// Iter 2 (IEP product loop): persona-relationship tables that back
// the access-control predicates batch.
//
// Each table is a 1:1 source for one edge projection. The framework's
// projection model is "one table = one predicate"; per-row WHERE
// filtering isn't supported. Hence four small tables instead of one
// polymorphic one (the existing meetings_graph_edges table stays for
// general-purpose edge storage that doesn't need projection).
//
// Temporal columns (start_at, end_at) follow the existing
// graph_edges convention so the access-control api's `isActive`
// half-open [startAt, endAt) filter applies uniformly.
//
// These tables are EMPTY at iter 2. Iter 6 seeds them as part of the
// fixture expansion; iter 10+ adds policies that reference the
// CASE_MANAGES / PARENTS / TEACHES / IS_STUDENT predicates.
// ────────────────────────────────────────────────────────────────

/** CASE_MANAGES — case manager → student (the IEP case-manager link). */
export const caseManagerships = sqliteTable("meetings_case_managerships", {
  id: text("id").primaryKey(),
  personId: text("person_id").notNull(),
  studentId: text("student_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

/** PARENTS — family member → student (the legal-guardian link). */
export const familyMemberships = sqliteTable("meetings_family_memberships", {
  id: text("id").primaryKey(),
  personId: text("person_id").notNull(),
  studentId: text("student_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

/** TEACHES — teacher (sped or gen-ed) → student. */
export const teacherAssignments = sqliteTable("meetings_teacher_assignments", {
  id: text("id").primaryKey(),
  personId: text("person_id").notNull(),
  studentId: text("student_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

/** IS_STUDENT — student persona → student record (self-advocacy seam). */
export const studentPersonas = sqliteTable("meetings_student_personas", {
  id: text("id").primaryKey(),
  personId: text("person_id").notNull(),
  studentId: text("student_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

/**
 * Iter 6 (IEP product loop): meeting decisions table — multi-author
 * notes captured during a meeting with attribution. Backs iter 13's
 * collaborative-notes UI + iter 14's PWN auto-draft (the PWN draft
 * is populated from the decision stream when the state machine
 * reaches `consensus`).
 *
 * Distinct from the existing `meetings.recorderNotes` field on the
 * meetings table (which is a single-author free-text block from the
 * legacy schema). Decisions are structured + multi-author + audited.
 */
export const decisions = sqliteTable("meetings_decisions", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  authorPersonId: text("author_person_id").notNull(),
  /** Free-text body. iter 13's UI parses simple markdown; iter 14's
   * PWN draft groups by decision-topic (proposed below). */
  body: text("body").notNull(),
  /** Optional decision-topic categorization for PWN grouping
   * (proposed action / explanation / other options considered).
   * Free-text so authors can add new topics; the PWN draft picks
   * up unknown topics as "other context". */
  topic: text("topic"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at"),
});

export const stateMachineSnapshots = sqliteTable(
  "meetings_state_machine_snapshots",
  {
    machineId: text("machine_id").notNull(),
    instanceId: text("instance_id").notNull(),
    snapshot: text("snapshot", { mode: "json" }),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.machineId, t.instanceId] }),
  }),
);

export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type Meeting = typeof meetings.$inferSelect;
export type NewMeeting = typeof meetings.$inferInsert;
export type MeetingParticipant = typeof meetingParticipants.$inferSelect;
export type NewMeetingParticipant = typeof meetingParticipants.$inferInsert;
export type AuditEntry = typeof auditLog.$inferSelect;
export type NewAuditEntry = typeof auditLog.$inferInsert;
export type GraphEdge = typeof graphEdges.$inferSelect;
export type NewGraphEdge = typeof graphEdges.$inferInsert;
export type Consent = typeof consents.$inferSelect;
export type NewConsent = typeof consents.$inferInsert;
export type Pwn = typeof pwns.$inferSelect;
export type NewPwn = typeof pwns.$inferInsert;
export type Safeguard = typeof safeguards.$inferSelect;
export type NewSafeguard = typeof safeguards.$inferInsert;
export type CaseManagership = typeof caseManagerships.$inferSelect;
export type NewCaseManagership = typeof caseManagerships.$inferInsert;
export type FamilyMembership = typeof familyMemberships.$inferSelect;
export type NewFamilyMembership = typeof familyMemberships.$inferInsert;
export type TeacherAssignment = typeof teacherAssignments.$inferSelect;
export type NewTeacherAssignment = typeof teacherAssignments.$inferInsert;
export type StudentPersona = typeof studentPersonas.$inferSelect;
export type NewStudentPersona = typeof studentPersonas.$inferInsert;
export type Decision = typeof decisions.$inferSelect;
export type NewDecision = typeof decisions.$inferInsert;
