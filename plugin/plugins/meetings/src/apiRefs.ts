/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * The meetings plugin exposes a minimal read surface today (list
 * meeting ids, get a meeting). Mutations land as defineServerAction
 * calls in actions.ts so the host's audit + persistence pipeline
 * wraps them automatically.
 *
 * Action refs (D-0029) sit alongside the api ref so client
 * components resolve typed callables via `useServerAction(ref)`
 * — no string ids on the client.
 */
import {
  createActionRef,
  createApiRef,
  createRouteRef,
} from "@plugin/core";
import type {
  ConsiderFactorInput,
  ConsiderFactorOutput,
  CreateMeetingInput,
  CreateMeetingOutput,
  InviteInput,
  InviteOutput,
  MeetingActionInput,
  MeetingStateChangedOutput,
  RecordAttendanceInput,
  RecordAttendanceOutput,
  RecordSignatureInput,
  RecordSignatureOutput,
} from "./actions.js";
import type {
  AcknowledgePwnInput,
  AcknowledgePwnOutput,
  AcknowledgeSafeguardsInput,
  AcknowledgeSafeguardsOutput,
  DraftPwnInput,
  DraftPwnOutput,
  PresentSafeguardsInput,
  PresentSafeguardsOutput,
  SavePwnFieldsInput,
  SavePwnFieldsOutput,
  SendPwnInput,
  SendPwnOutput,
  StartConsentInput,
  StartConsentOutput,
} from "./subFlowActions.js";
import type { MeetingState } from "./tables.js";

export interface MeetingSummary {
  readonly id: string;
  readonly studentId: string;
  readonly state: MeetingState;
  readonly scheduledAt: string | null;
  readonly heldAt: string | null;
  readonly createdAt: string;
  // Iter 5: timestamps that back the statutory-clock timeline
  // (motif #2). Exposed via the api so the page can render the
  // gate set without grabbing the store directly.
  readonly noticeSentAt: string | null;
  readonly noticeWaiverSignedAt: string | null;
  readonly recessStartedAt: string | null;
  readonly recessEndsAt: string | null;
  readonly finalizedAt: string | null;
}

/**
 * Iter 72: read-only student summary surface for the admin
 * provisioning page. Doesn't carry every column on the students
 * table — just enough to render the roster.
 */
export interface StudentSummary {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly dateOfBirth: string;
  readonly grade: string | null;
  readonly homeLanguage: string;
  /** Person ids of every active family/guardian link. */
  readonly guardianPersonIds: readonly string[];
}

/** Iter 73: per-relationship row returned by the listX-ForStudent
 *  accessors. Same fields as StoredRelationship but mirrored on the
 *  api boundary so plugins consuming MeetingsApi don't need to
 *  import @plugin/plugin-meetings's store types. */
export interface RelationshipSummary {
  readonly id: string;
  readonly personId: string;
  readonly studentId: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
}

/**
 * Care-team member role union. The Salesforce Health Cloud model:
 * one Care Team table, one role enum, one read shape across the UI.
 * The DB still has four relationship tables (case_managerships,
 * teacher_assignments, family_memberships, student_personas) because
 * each backs a distinct access-control predicate (CASE_MANAGES,
 * PARENTS, TEACHES, IS_STUDENT) and the framework's edgeProjections
 * don't currently support a `where` clause that would let one table
 * back multiple predicates filtered by role.
 *
 * The unified shape below is the UI/read-API consolidation: callers
 * see ONE list of care-team members instead of four typed lists.
 * The schema collapse waits on a framework iter that adds filtered
 * projections.
 */
export type CareTeamRole =
  | "case_manager"
  | "teacher"
  | "family"
  | "student_self";

export interface CareTeamMember {
  readonly personId: string;
  readonly studentId: string;
  readonly role: CareTeamRole;
  readonly startAt: string | null;
  readonly endAt: string | null;
}

export interface MeetingsApi {
  listMeetingIds(): readonly string[];
  getMeeting(id: string): MeetingSummary | undefined;
  listForStudent(studentId: string): readonly string[];
  /**
   * Iter 72: full student roster for the admin provisioning page.
   * Returns every student in the system in declaration order
   * (createdAt ascending). Other personas use the persona-scoped
   * `listFor*` methods; admin gets the unfiltered view.
   */
  listStudents(): readonly StudentSummary[];
  /**
   * Iter 73: per-student relationship readers for the admin
   * assignments page. Each returns the active links of the given
   * predicate type for the student, oldest first.
   */
  listCaseManagersForStudent(
    studentId: string,
  ): readonly RelationshipSummary[];
  listTeachersForStudent(
    studentId: string,
  ): readonly RelationshipSummary[];
  listStudentPersonaLinksForStudent(
    studentId: string,
  ): readonly RelationshipSummary[];
  /**
   * Unified Care Team read (Salesforce Health Cloud Care Team
   * pattern). Returns every active relationship to the student
   * (case manager, teacher, parent/guardian, student-self) as a
   * single CareTeamMember[] with a typed role enum. Callers don't
   * need to know about the four underlying tables.
   *
   * For the family role, the row's personId comes from
   * `student.guardianPersonIds` (parents are stored on the student
   * row, not in a separate join table at iter 2). This adapter
   * normalizes that asymmetry.
   */
  listCareTeam(studentId: string): readonly CareTeamMember[];
  /**
   * Iter 7: case manager's caseload. Returns meeting IDs whose
   * student is connected to `personId` via the iter-2
   * `meetings.CASE_MANAGES` relationship. Used by the
   * /meetings dashboard when the active persona is a
   * case_manager. Newest createdAt first.
   */
  listForCaseManager(personId: string): readonly string[];
  /**
   * Iter 19: teacher's filtered caseload. Returns meeting IDs whose
   * student is connected to `personId` via the iter-2
   * `meetings.TEACHES` relationship. Backs the /my-students page
   * when the active persona is a gen_ed_teacher / sped_teacher /
   * related_service_provider. Newest createdAt first.
   */
  listForTeacher(personId: string): readonly string[];
  /**
   * Iter 20: student self-view. Returns meeting IDs for the student
   * the persona IS (resolved via `meetings.IS_STUDENT` edge from
   * meetings_student_personas). Singular subject — a student persona
   * binds to exactly one student record. Newest createdAt first.
   */
  listForStudentPersona(personId: string): readonly string[];
  /**
   * Iter 12: chronological decision feed for a meeting. Used by
   * the collab-notes UI (iter 13) and the PWN auto-draft
   * (iter 14, which groups decisions by topic to fill PWN fields).
   */
  listDecisions(meetingId: string): readonly MeetingDecision[];
  /**
   * Iter 76: audit-log entries for one meeting, oldest-first. Backs
   * the timeline tab on the student workspace. Returns the raw
   * actor/action/at/metadata triples; the consumer humanizes them.
   */
  listAuditForMeeting(meetingId: string): readonly MeetingAuditEntry[];
  /**
   * Iter 76: consent records for one student (initial-eval and
   * initial-services). Timeline tab uses these alongside meeting
   * + audit events to compose the chronological feed.
   */
  listConsentsForStudent(studentId: string): readonly MeetingConsentEntry[];
  /**
   * Cross-relationship viewer scope. Returns every student id
   * the given persona has access to via case-management,
   * teaching, family, or student-self relationships.
   * Administrators and auditors receive the full district
   * roster. Used by surfaces that need a "what can this
   * persona read" boundary without leaking the underlying
   * relationship tables (e.g. /feed inbox, / homepage
   * stream).
   */
  listAccessibleStudentIds(
    personaId: string,
    personaKind: string,
  ): readonly string[];
}

export interface MeetingAuditEntry {
  readonly id: string;
  readonly meetingId: string | null;
  readonly action: string;
  readonly actorPersonId: string | null;
  readonly at: string;
}

export interface MeetingConsentEntry {
  readonly id: string;
  readonly studentId: string;
  readonly meetingId: string | null;
  readonly type: "initial_evaluation" | "initial_services";
  readonly createdAt: string;
}

export interface MeetingDecision {
  readonly id: string;
  readonly meetingId: string;
  readonly authorPersonId: string;
  readonly body: string;
  readonly topic: string | null;
  readonly createdAt: string;
  readonly updatedAt: string | null;
}

export const meetingsApiRef = createApiRef<MeetingsApi>({
  id: "plugin.meetings",
});

/* ---------------------------------------------------------------
 * Action refs — ids match the qualified names the registry uses.
 * --------------------------------------------------------------- */

export const createMeetingActionRef = createActionRef<
  CreateMeetingInput,
  CreateMeetingOutput
>({ id: "meetings.createMeeting" });

export const inviteActionRef = createActionRef<InviteInput, InviteOutput>({
  id: "meetings.invite",
});

export const sendNoticeActionRef = createActionRef<
  MeetingActionInput,
  MeetingStateChangedOutput
>({ id: "meetings.sendNotice" });

export const waiveNoticeActionRef = createActionRef<
  MeetingActionInput,
  MeetingStateChangedOutput
>({ id: "meetings.waiveNotice" });

export const conveneMeetingActionRef = createActionRef<
  MeetingActionInput,
  MeetingStateChangedOutput
>({ id: "meetings.conveneMeeting" });

export const reachConsensusActionRef = createActionRef<
  MeetingActionInput,
  MeetingStateChangedOutput
>({ id: "meetings.reachConsensus" });

export const adjournMeetingActionRef = createActionRef<
  MeetingActionInput & { readonly at?: string },
  MeetingStateChangedOutput
>({ id: "meetings.adjournMeeting" });

export const recordAttendanceActionRef = createActionRef<
  RecordAttendanceInput,
  RecordAttendanceOutput
>({ id: "meetings.recordAttendance" });

export const recordSignatureActionRef = createActionRef<
  RecordSignatureInput,
  RecordSignatureOutput
>({ id: "meetings.recordSignature" });

export const considerFactorActionRef = createActionRef<
  ConsiderFactorInput,
  ConsiderFactorOutput
>({ id: "meetings.considerFactor" });

/**
 * Iter 72 (admin provisioning): add a brand-new student to the system,
 * atomically linking at least one parent/guardian as the first
 * familyMembership. The action enforces D-0051 — no student exists
 * without a parent. Both writes happen in a single SQLite transaction.
 *
 * `guardianPersonId` must refer to a Person already in the directory
 * (YAML seed or runtime-added via directory.addPerson). The handler
 * does NOT create the parent — the admin adds the parent first via
 * /admin/people OR uses the new-student form's inline
 * "+ Add new parent…" mode which calls directory.addPerson before
 * this action runs (iter 79w).
 */
export interface AddStudentInput {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  /** ISO date (YYYY-MM-DD). Required (D-0051 / §300.300 timing). */
  readonly dateOfBirth: string;
  readonly grade: string | null;
  readonly homeLanguage: string;
  /** PersonId of the first parent/guardian to link. */
  readonly guardianPersonId: string;
}
export interface AddStudentOutput {
  readonly studentId: string;
  readonly guardianMembershipId: string;
  readonly createdAt: string;
}
export const addStudentActionRef = createActionRef<
  AddStudentInput,
  AddStudentOutput
>({ id: "meetings.addStudent" });

/**
 * Iter 73 (admin provisioning): the three relationship-link actions.
 * Same input/output shape across all three — the predicate they
 * write is identified by which action you call. The corresponding
 * read methods are on MeetingsApi (listFor*).
 *
 * All three are admin-gated inline in the handler (same posture as
 * addPerson + addStudent). They are NOT participant-of-meeting
 * writes — those go through `invite`. These are the longer-lived
 * STAFFING relationships: "Sam is the special-ed teacher assigned to
 * Maya for the year"; not "Sam is invited to Maya's IEP meeting on
 * Tuesday."
 */
export interface AddRelationshipInput {
  readonly personId: string;
  readonly studentId: string;
}
export interface AddRelationshipOutput {
  readonly id: string;
  readonly personId: string;
  readonly studentId: string;
  readonly startAt: string;
}
export const addCaseManagershipActionRef = createActionRef<
  AddRelationshipInput,
  AddRelationshipOutput
>({ id: "meetings.addCaseManagership" });
export const addTeacherAssignmentActionRef = createActionRef<
  AddRelationshipInput,
  AddRelationshipOutput
>({ id: "meetings.addTeacherAssignment" });
export const addStudentPersonaLinkActionRef = createActionRef<
  AddRelationshipInput,
  AddRelationshipOutput
>({ id: "meetings.addStudentPersonaLink" });

/**
 * Iter 13.5 (IEP product loop): pick a candidate slot for a meeting.
 * Sets meetings_meetings.scheduledAt; does NOT advance the ARD state
 * machine (state stays `proposed` until sendNotice/waiveNotice fires).
 * CASE_MANAGES-gated.
 */
export interface ScheduleMeetingInput {
  readonly meetingId: string;
  /** ISO timestamp of the chosen slot. */
  readonly scheduledAt: string;
}
export interface ScheduleMeetingOutput {
  readonly meetingId: string;
  readonly scheduledAt: string;
}
export const scheduleMeetingActionRef = createActionRef<
  ScheduleMeetingInput,
  ScheduleMeetingOutput
>({ id: "meetings.scheduleMeeting" });

/**
 * Iter 13 (IEP product loop): record a decision during the meeting.
 * Multi-author write seam backing the collab-notes UI; PWN
 * auto-draft (iter 14) reads from the same store.
 */
export interface RecordDecisionInput {
  readonly meetingId: string;
  readonly body: string;
  /** Optional topic categorization (e.g. "proposed action",
   * "explanation", "other options"); free-text. */
  readonly topic?: string | null;
}
export interface RecordDecisionOutput {
  readonly decisionId: string;
  readonly meetingId: string;
  readonly createdAt: string;
}
export const recordDecisionActionRef = createActionRef<
  RecordDecisionInput,
  RecordDecisionOutput
>({ id: "meetings.recordDecision" });

export const draftPwnActionRef = createActionRef<
  DraftPwnInput,
  DraftPwnOutput
>({ id: "meetings.draftPwn" });

export const savePwnFieldsActionRef = createActionRef<
  SavePwnFieldsInput,
  SavePwnFieldsOutput
>({ id: "meetings.savePwnFields" });

export const sendPwnActionRef = createActionRef<SendPwnInput, SendPwnOutput>({
  id: "meetings.sendPwn",
});

export const acknowledgePwnActionRef = createActionRef<
  AcknowledgePwnInput,
  AcknowledgePwnOutput
>({ id: "meetings.acknowledgePwn" });

export const startConsentActionRef = createActionRef<
  StartConsentInput,
  StartConsentOutput
>({ id: "meetings.startConsent" });

export const grantConsentActionRef = createActionRef<
  { consentId: string; note?: string },
  { consentId: string; status: string; at: string }
>({ id: "meetings.grantConsent" });

export const denyConsentActionRef = createActionRef<
  { consentId: string; note?: string },
  { consentId: string; status: string; at: string }
>({ id: "meetings.denyConsent" });

export const revokeConsentActionRef = createActionRef<
  { consentId: string; note?: string },
  { consentId: string; status: string; at: string }
>({ id: "meetings.revokeConsent" });

export const presentSafeguardsActionRef = createActionRef<
  PresentSafeguardsInput,
  PresentSafeguardsOutput
>({ id: "meetings.presentSafeguards" });

export const acknowledgeSafeguardsActionRef = createActionRef<
  AcknowledgeSafeguardsInput,
  AcknowledgeSafeguardsOutput
>({ id: "meetings.acknowledgeSafeguards" });

/* ---------------------------------------------------------------
 * Route refs (D-0030). One per plugin-owned navigable surface.
 * The host binds each ref's id to a URL pattern at boot — plugin
 * source never hardcodes URLs.
 * --------------------------------------------------------------- */

export const meetingsListRouteRef = createRouteRef({
  id: "meetings.list",
});

export const meetingDetailRouteRef = createRouteRef<{ meetingId: string }>({
  id: "meetings.detail",
  params: ["meetingId"],
});

export const studentsListRouteRef = createRouteRef({
  id: "meetings.students",
});

// Iter 51: per-student detail page (linked from /students cards + rows).
export const studentDetailRouteRef = createRouteRef<{ studentId: string }>({
  id: "meetings.studentDetail",
  params: ["studentId"],
});

export const complianceRouteRef = createRouteRef({
  id: "meetings.compliance",
});

// Iter 49: student-centric per-persona landing.
export const todayRouteRef = createRouteRef({
  id: "meetings.today",
});
