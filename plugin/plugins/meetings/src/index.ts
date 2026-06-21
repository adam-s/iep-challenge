/**
 * @plugin/plugin-meetings — ARD lifecycle + sub-flows.
 *
 * Tranche 5.3 lands the skeleton:
 *   - 8 Drizzle tables (students, meetings, participants, audit_log,
 *     graph_edges, consents, pwns, safeguards) registered as table
 *     contributions
 *   - meetingsApiRef stub backed by the in-memory store
 *   - nav items linking to /(app)/meetings + /(app)/students
 *
 * Tranches 5.4–5.12 layer on:
 *   - ardLifecycleMachine (13 states) + 4 sub-machines
 *   - server actions per flow (createMeeting, invite, recordConsent,
 *     draftPwn, considerFactor, recordSignature, adjourn, finalize)
 *   - audit channels per transition (20+)
 *   - lifted UI (AttendanceList, PwnForm, ConsentForm, SafeguardsForm,
 *     SignatureBlock, AuditTrail, FactorsList)
 *   - host routes (/meetings, /meetings/[id], 7 sub-routes,
 *     /students, /notices, /safeguards)
 *   - cross-plugin event publishing (plugin-routing picks them up and
 *     plugin-messages fires broadcasts — the REST coupling dissolves)
 */
import { createRealtimeTopic, definePlugin, identityApiRef } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import {
  CalendarDays,
  GraduationCap,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { meetingsPageExtensions } from "./pages.js";
import { meetingsHelpExtensions } from "./pageHelp.js";
import {
  auditLog,
  caseManagerships,
  consents,
  decisions,
  familyMemberships,
  graphEdges,
  meetingParticipants,
  meetings,
  pwns,
  safeguards,
  stateMachineSnapshots,
  studentPersonas,
  students,
  teacherAssignments,
} from "./tables.js";
import {
  complianceRouteRef,
  meetingsApiRef,
  meetingsListRouteRef,
  studentsListRouteRef,
  todayRouteRef,
  type MeetingsApi,
} from "./apiRefs.js";
import { applySqliteSchema } from "@plugin/runtime";
import { calendarApiRef } from "@plugin/plugin-calendar/apiRefs";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import { feedApiRef } from "@plugin/plugin-feed/apiRefs";
import { publishAllMeetings } from "./calendarPush.js";
import { publishAllMeetingPosts } from "./feedPush.js";
import { bindMeetingsStoreDb, getMeetingsStore } from "./store.js";
import { ardLifecycleMachine } from "./machines/ardLifecycle.js";
import { pwnFlowMachine } from "./machines/pwnFlow.js";
import { consentFlowMachine } from "./machines/consentFlow.js";
import { safeguardsFlowMachine } from "./machines/safeguardsFlow.js";
import { signatureCeremonyMachine } from "./machines/signatureCeremony.js";
import {
  addCaseManagership,
  addStudent,
  addStudentPersonaLink,
  addTeacherAssignment,
  adjournMeeting,
  considerFactor,
  conveneMeeting,
  createMeeting,
  invite,
  reachConsensus,
  recordAttendance,
  recordDecision,
  recordSignature,
  scheduleMeeting,
  sendNotice,
  waiveNotice,
} from "./actions.js";
import {
  acknowledgePwn,
  acknowledgeSafeguards,
  denyConsent,
  draftPwn,
  grantConsent,
  presentSafeguards,
  revokeConsent,
  savePwnFields,
  sendPwn,
  startConsent,
} from "./subFlowActions.js";

export { meetingsApiRef };
export type { MeetingsApi, MeetingSummary } from "./apiRefs.js";
export {
  MEETINGS_FEED_SOURCE,
  MEETINGS_KIND_PRESENTATION,
} from "./feedPush.js";
export {
  auditLog,
  consents,
  graphEdges,
  meetingParticipants,
  meetings,
  pwns,
  safeguards,
  stateMachineSnapshots,
  students,
  type AgreementPosture,
  type ConsentDecision,
  type MeetingState,
  type RequiredRole,
  AGREEMENT_POSTURES,
  CONSENT_DECISIONS,
  MEETING_STATES,
  REQUIRED_ROLES,
} from "./tables.js";
export type {
  AuditEntry,
  Consent,
  GraphEdge,
  Meeting,
  MeetingParticipant,
  NewAuditEntry,
  NewConsent,
  NewGraphEdge,
  NewMeeting,
  NewMeetingParticipant,
  NewPwn,
  NewSafeguard,
  NewStudent,
  Pwn,
  Safeguard,
  Student,
} from "./tables.js";
export { getMeetingsStore } from "./store.js";
export type {
  MeetingsStore,
  StoredAuditEntry,
  StoredMeeting,
  StoredParticipant,
  StoredStudent,
} from "./store.js";
export {
  ardLifecycleMachine,
  currentStateOf,
  isTerminal,
  quorumGate,
  recessAllowed,
  recordingGate,
} from "./machines/ardLifecycle.js";
export type {
  ARDContext,
  ARDEvent,
  ARDSnapshot,
  GuardResult,
  ParticipantContext,
} from "./machines/ardLifecycle.js";
export { pwnFlowMachine } from "./machines/pwnFlow.js";
export type {
  PwnFlowContext,
  PwnFlowEvent,
} from "./machines/pwnFlow.js";
export { consentFlowMachine } from "./machines/consentFlow.js";
export type {
  ConsentFlowContext,
  ConsentFlowEvent,
} from "./machines/consentFlow.js";
export { safeguardsFlowMachine } from "./machines/safeguardsFlow.js";
export type {
  SafeguardsFlowContext,
  SafeguardsFlowEvent,
} from "./machines/safeguardsFlow.js";
export { signatureCeremonyMachine } from "./machines/signatureCeremony.js";
export type {
  RoleStatus,
  SignatureCeremonyContext,
  SignatureCeremonyEvent,
} from "./machines/signatureCeremony.js";
export {
  adjournMeeting,
  considerFactor,
  conveneMeeting,
  createMeeting,
  invite,
  reachConsensus,
  recordAttendance,
  recordSignature,
  sendNotice,
  waiveNotice,
} from "./actions.js";
export type {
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
export {
  acknowledgePwn,
  acknowledgeSafeguards,
  denyConsent,
  draftPwn,
  grantConsent,
  presentSafeguards,
  revokeConsent,
  savePwnFields,
  sendPwn,
  startConsent,
} from "./subFlowActions.js";
export type {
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

// Domain UI — relocated from `@plugin/ui/meetings` in Tranche C
// (D-0036). Avatar/Card/EmptyState stay in `@plugin/ui` since they
// are visual primitives, not meetings concepts.
export {
  AttendanceList,
  type AttendanceListProps,
  type AttendanceRow,
  AuditTrail,
  type AuditTrailProps,
  FactorsList,
  type FactorRow,
  type FactorsListProps,
  MeetingRow,
  type MeetingRowData,
  type MeetingRowProps,
  MeetingStateChip,
  type MeetingStateChipProps,
} from "./components/index.js";

/**
 * Iter 30: realtime topic for cross-actor handoffs. Every meeting
 * state advance + sub-flow event publishes a payload here so client
 * surfaces (CM dashboard, parent inbox, signature ceremony) can
 * subscribe and auto-refresh when something upstream changes.
 *
 * Single topic with a discriminated payload keeps the SSE channel
 * minimal — clients filter by `eventType` on receipt.
 */
export interface MeetingEventPayload {
  readonly eventType: string;
  readonly meetingId: string;
  readonly studentId?: string;
  readonly actor: string;
  readonly at: string;
  readonly extra?: Readonly<Record<string, unknown>>;
}

export const meetingEventTopic = createRealtimeTopic<MeetingEventPayload>({
  name: "event",
});

export default definePlugin({
  id: "meetings",
  version: "0.0.0",
  contributes: {
    apiRefs: [meetingsApiRef],
    tables: {
      students,
      meetings,
      participants: meetingParticipants,
      auditLog,
      graphEdges,
      consents,
      pwns,
      safeguards,
      // Iter 2: persona-relationship tables that back the access-
      // control predicates batch (CASE_MANAGES / PARENTS / TEACHES /
      // IS_STUDENT). Empty at iter 2; iter 6 seeds them.
      caseManagerships,
      familyMemberships,
      teacherAssignments,
      studentPersonas,
      // Iter 6: multi-author meeting decisions table — backs the
      // collab-notes UI (iter 13) and PWN auto-draft (iter 14).
      decisions,
    },
    stateMachines: {
      ardLifecycle: ardLifecycleMachine,
      pwnFlow: pwnFlowMachine,
      consentFlow: consentFlowMachine,
      safeguardsFlow: safeguardsFlowMachine,
      signatureCeremony: signatureCeremonyMachine,
    },
    serverActions: {
      addStudent,
      addCaseManagership,
      addTeacherAssignment,
      addStudentPersonaLink,
      createMeeting,
      invite,
      sendNotice,
      waiveNotice,
      conveneMeeting,
      reachConsensus,
      adjournMeeting,
      recordAttendance,
      recordSignature,
      considerFactor,
      draftPwn,
      savePwnFields,
      sendPwn,
      acknowledgePwn,
      startConsent,
      grantConsent,
      denyConsent,
      revokeConsent,
      presentSafeguards,
      acknowledgeSafeguards,
      recordDecision,
      scheduleMeeting,
    },
    realtime: [meetingEventTopic],
    auditEmitters: [
      "meetings.created",
      "meetings.participant_invited",
      "meetings.notice_sent",
      "meetings.notice_waived",
      "meetings.convened",
      "meetings.consensus_reached",
      "meetings.adjourned",
      "meetings.attendance_recorded",
      "meetings.signature_recorded",
      "meetings.factor_considered",
      "meetings.pwn_drafted",
      "meetings.pwn_fields_saved",
      "meetings.pwn_sent",
      "meetings.pwn_acknowledged",
      "meetings.consent_started",
      "meetings.consent_granted",
      "meetings.consent_denied",
      "meetings.consent_revoked",
      "meetings.safeguards_presented",
      "meetings.safeguards_acknowledged",
      "meetings.decision_recorded",
      "meetings.scheduled",
      // Iter 72: admin provisioning emits one event when a student
      // record is created (the matched familyMembership is implicit
      // in the same write — both go in / both roll back).
      "meetings.student_added",
      // Iter 73: three relationship-link events (CASE_MANAGES,
      // TEACHES, IS_STUDENT). Family links are covered by
      // student_added because that write is atomic with the first
      // guardian; additional family links would need a separate
      // event when a writer for them ships.
      "meetings.case_managership_added",
      "meetings.teacher_assignment_added",
      "meetings.student_persona_linked",
    ],
    // ── Access control (Tranche H.1, D-0048) ─────────────────────
    // Code-declared vocabulary the host's boot-time graph validator
    // cross-checks. H.1 ships one of each — one nodeKind, one
    // predicate, one projection, one policy — to prove the
    // architecture against a real plugin. The remaining 19 actions
    // declare themselves `{ kind: "open" }` in their respective
    // factories; H.6 converts each to a named policy here.
    accessControl: {
      nodeKinds: [
        { id: "person", description: "Acting principal in the access graph" },
        {
          id: "meeting",
          description: "An ARD meeting owned by plugin-meetings",
        },
        // Iter 2: student as a first-class node kind so the
        // person → student predicates (CASE_MANAGES, PARENTS,
        // TEACHES, IS_STUDENT) type-check at boot.
        {
          id: "student",
          description: "A student record owned by plugin-meetings",
        },
      ],
      predicates: [
        {
          id: "meetings.ORGANIZES",
          subjectKind: "person",
          objectKind: "meeting",
          description:
            "The persona named as the meeting's organizer (read from meetings_meetings.organizerPersonId)",
        },
        // Iter 2: persona-relationship predicates batch. No
        // policies reference these yet — they're declared upfront
        // so iter 10+ surface iterations can just write
        // `policies: [{ requires: { edge: { predicate: "meetings.CASE_MANAGES", ... } } }]`
        // without redefining the predicate or its projection. Plan
        // agent's call: declaring the vocabulary as a batch avoids
        // policy churn across many surface iterations.
        {
          id: "meetings.CASE_MANAGES",
          subjectKind: "person",
          objectKind: "student",
          temporal: true,
          description:
            "The persona is the IEP case manager for the student (stable across meetings)",
        },
        {
          id: "meetings.PARENTS",
          subjectKind: "person",
          objectKind: "student",
          temporal: true,
          description:
            "The persona is a legal family member / guardian of the student (FERPA + IDEA access basis)",
        },
        {
          id: "meetings.TEACHES",
          subjectKind: "person",
          objectKind: "student",
          temporal: true,
          description:
            "The persona is one of the student's teachers (sped or gen-ed) for the current school year",
        },
        {
          id: "meetings.IS_STUDENT",
          subjectKind: "person",
          objectKind: "student",
          temporal: true,
          description:
            "The persona IS the student (self-advocacy seam; age 14+ and adult-of-majority students see their own record)",
        },
      ],
      edgeProjections: [
        {
          predicate: "meetings.ORGANIZES",
          from: "meetings_meetings",
          // Column names use Drizzle's JS property names (what
          // getTableColumns() returns), not the snake_case SQL
          // column names. The boot validator verifies the columns
          // exist on the referenced table.
          subject: "organizerPersonId",
          object: "id",
        },
        // Iter 2: each persona-relationship predicate gets its
        // own 1:1 projection table. Empty at iter 2 → projections
        // resolve to zero edges → policies referencing them deny.
        // Iter 6 seeds them; iter 10+ adds the policies.
        // Temporal columns (start_at/end_at) flow through the
        // access-control api's half-open [startAt, endAt) filter.
        {
          predicate: "meetings.CASE_MANAGES",
          from: "meetings_case_managerships",
          subject: "personId",
          object: "studentId",
          validityStart: "startAt",
          validityEnd: "endAt",
        },
        {
          predicate: "meetings.PARENTS",
          from: "meetings_family_memberships",
          subject: "personId",
          object: "studentId",
          validityStart: "startAt",
          validityEnd: "endAt",
        },
        {
          predicate: "meetings.TEACHES",
          from: "meetings_teacher_assignments",
          subject: "personId",
          object: "studentId",
          validityStart: "startAt",
          validityEnd: "endAt",
        },
        {
          predicate: "meetings.IS_STUDENT",
          from: "meetings_student_personas",
          subject: "personId",
          object: "studentId",
          validityStart: "startAt",
          validityEnd: "endAt",
        },
      ],
      policies: [
        {
          id: "meetings.adjournMeeting",
          requires: {
            edge: {
              predicate: "meetings.ORGANIZES",
              subject: "$persona.personId",
              object: "$target.meetingId",
            },
          },
        },
        // Iter 10 (IEP product loop): first promotions from
        // OPEN_H1 to CASE_MANAGES. Both actions go through
        // normalize → { meetingId, studentId } so the policy can
        // reference $target.studentId. Only personas with a
        // meetings.CASE_MANAGES edge to the target student can
        // invite participants or send the 5-day notice.
        {
          id: "meetings.invite",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        {
          id: "meetings.sendNotice",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 11 (IEP product loop): first PARENTS-gated action.
        // Only personas with a meetings.PARENTS edge to the target
        // student can acknowledge a PWN on their behalf. The
        // pwnId → studentId chain is resolved by the action's
        // normalize fn so the policy expression here can reference
        // $target.studentId.
        {
          id: "meetings.acknowledgePwn",
          requires: {
            edge: {
              predicate: "meetings.PARENTS",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 13: collab notes write seam. Only personas with a
        // CASE_MANAGES edge to the target student can record
        // decisions. Iter 18.5 (H.2 combinators) will broaden this
        // to "any invited team member" via an `any` combinator
        // over CASE_MANAGES + INVITED_TO_MEETING; for now,
        // case-manager-only matches the most-common in-meeting
        // note-taking pattern.
        {
          id: "meetings.recordDecision",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 13.5: click-to-schedule wire-up. Only the case manager
        // can pick the meeting's scheduledAt timestamp. Parent
        // counter-proposals route through a separate (forthcoming)
        // indicateAvailability action so the audit trail can
        // distinguish "CM picked the slot" from "parent voted for X".
        {
          id: "meetings.scheduleMeeting",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 14 (IEP product loop): reaching consensus + the PWN
        // auto-draft it triggers. CASE_MANAGES-gated; the auto-draft
        // itself runs under the meetings-bridge actor (an
        // OPEN_H1-policy intra-plugin downstream call), so the
        // policy hop here is the user-facing gate.
        {
          id: "meetings.reachConsensus",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 16 (IEP product loop): consent transitions split
        // along the right legal seam. Initiating the request is a
        // case-manager move; granting / denying / revoking is the
        // parent's unilateral decision per IDEA §300.300 — the
        // school cannot override via mediation or due process.
        {
          id: "meetings.startConsent",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        {
          id: "meetings.grantConsent",
          requires: {
            edge: {
              predicate: "meetings.PARENTS",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        {
          id: "meetings.denyConsent",
          requires: {
            edge: {
              predicate: "meetings.PARENTS",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        {
          id: "meetings.revokeConsent",
          requires: {
            edge: {
              predicate: "meetings.PARENTS",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 17 (IEP product loop): procedural safeguards split
        // by IDEA §300.504. The CM presents the notice; the parent
        // acknowledges receipt to close the delivery window.
        {
          id: "meetings.presentSafeguards",
          requires: {
            edge: {
              predicate: "meetings.CASE_MANAGES",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        {
          id: "meetings.acknowledgeSafeguards",
          requires: {
            edge: {
              predicate: "meetings.PARENTS",
              subject: "$persona.personId",
              object: "$target.studentId",
            },
          },
        },
        // Iter 18.5 (IEP product loop): first multi-clause policy
        // — uses the H.2 `any` combinator to allow ANY relevant
        // team member to record a signature. The case manager
        // leads the ceremony; the parent self-signs the parent
        // row; teachers (gen-ed or sped) self-sign their rows;
        // the meeting organizer (typically the LEA rep) can
        // stamp the LEA row. The recordSignature UI filters by
        // role-self-match; this policy is the auth floor.
        {
          id: "meetings.recordSignature",
          requires: {
            any: [
              {
                edge: {
                  predicate: "meetings.CASE_MANAGES",
                  subject: "$persona.personId",
                  object: "$target.studentId",
                },
              },
              {
                edge: {
                  predicate: "meetings.PARENTS",
                  subject: "$persona.personId",
                  object: "$target.studentId",
                },
              },
              {
                edge: {
                  predicate: "meetings.TEACHES",
                  subject: "$persona.personId",
                  object: "$target.studentId",
                },
              },
              {
                edge: {
                  predicate: "meetings.ORGANIZES",
                  subject: "$persona.personId",
                  object: "$target.meetingId",
                },
              },
            ],
          },
        },
      ],
    },
    extensions: [
      // Iter 49: student-centric per-persona landing. Pinned at the
      // top of the App section so every persona's first click after
      // sign-in is a list of THEIR students with one next step each.
      NavItemBlueprint.create({
        name: "today",
        routeRef: todayRouteRef,
        label: "Today",
        section: "App",
        order: 10,
        icon: Sun,
      }),
      NavItemBlueprint.create({
        name: "meetings",
        routeRef: meetingsListRouteRef,
        label: "Meetings",
        section: "App",
        order: 30,
        icon: CalendarDays,
        // UX4: family and student personas don't have a meetings-
        // list view that makes sense for them — they see meetings
        // through the per-student record. Hide the top-level link.
        visibleTo: [
          "case_manager",
          "special_ed_teacher",
          "gen_ed_teacher",
          "related_service_provider",
          "administrator",
          "evaluator",
          "auditor",
        ],
      }),
      NavItemBlueprint.create({
        name: "students",
        routeRef: studentsListRouteRef,
        // "My students" not "Students" — disambiguates from the
        // ADMIN-section Students link. The page is persona-scoped:
        // case managers see their caseload, teachers their classroom,
        // parents their children, admins the universal roster. The
        // "my" framing is accurate for every non-admin and harmless
        // for admins (who have ADMIN > Students for the manage view).
        label: "My students",
        section: "App",
        order: 40,
        icon: GraduationCap,
        // UX4: auditors don't have students in their workflow —
        // they review district-wide compliance. Hide "My students"
        // for them; the admin-section "Students" remains visible.
        visibleTo: [
          "case_manager",
          "special_ed_teacher",
          "gen_ed_teacher",
          "related_service_provider",
          "family",
          "student",
          "administrator",
          "evaluator",
        ],
      }),
      // Iter 22: admin compliance dashboard. Mounted in the App
      // nav like the other persona-aware surfaces — the page itself
      // gates by persona kind (administrator + auditor see the
      // metrics; other personas see a "this is for admins" framing).
      NavItemBlueprint.create({
        name: "compliance",
        routeRef: complianceRouteRef,
        label: "Compliance",
        section: "App",
        order: 50,
        icon: ShieldCheck,
        // UX4: compliance dashboard is administrator + auditor only.
        // Page-level gate still applies; sidebar matches.
        visibleTo: ["administrator", "auditor"],
      }),
      ...meetingsPageExtensions,
      ...meetingsHelpExtensions,
    ],
  },
  // Iter 72: addStudent's handler resolves identityApiRef at call
  // time to enforce the admin gate (same posture as
  // directory.addPerson). Declared as optionalConsumes (not
  // consumes) because identityApiRef is host-registered post-
  // activation — no plugin contributes it. See D-0048 for the
  // ctx.api seam this depends on.
  // Q2: calendar moved from consumes → optionalConsumes. The
  // meetings plugin publishes events through calendarApi when
  // it's installed (the push-API integration), but the meetings
  // surface must work end-to-end even in environments / test
  // configurations that don't include the calendar plugin. With
  // calendar in `consumes`, the host validator rejected any host
  // composition that omits it — which broke the tranche-4/5
  // boundary tests that exercise meetings standalone.
  //
  // Per the runtime contract, `ctx.api.get(calendarApiRef)` is
  // only valid when the ref is in EITHER consumes or
  // optionalConsumes. The calendar-push code at line ~967 reads
  // from ctx.api.get with an `undefined` fallback (the
  // calendar-not-installed branch is handled gracefully).
  optionalConsumes: [
    identityApiRef,
    calendarApiRef,
    feedApiRef,
    directoryApiRef,
  ],
  activate(ctx) {
    // Bind the SQLite client + apply this plugin's schema before
    // any store query runs (D-0042 / E.5 / E.7). Schema apply is
    // idempotent (CREATE TABLE IF NOT EXISTS) so this is safe to
    // re-run on a migrated db. The polymorphic
    // `stateMachineSnapshots` table is owned by plugin-meetings
    // (E.7); other plugins are free to add to it via the same
    // pattern.
    const db = ctx.db.client() as Parameters<
      typeof bindMeetingsStoreDb
    >[0];
    applySqliteSchema(db, [
      students,
      meetings,
      meetingParticipants,
      auditLog,
      graphEdges,
      consents,
      pwns,
      safeguards,
      stateMachineSnapshots,
      // Iter 2: persona-relationship tables backing the
      // access-control predicates batch.
      caseManagerships,
      familyMemberships,
      teacherAssignments,
      studentPersonas,
      // Iter 6: meeting decisions table.
      decisions,
    ]);
    bindMeetingsStoreDb(db);
    const store = getMeetingsStore();

    const meetingsApiImpl: MeetingsApi = {
      listMeetingIds() {
        return store.listMeetingIds();
      },
      getMeeting(id) {
        const m = store.getMeeting(id);
        if (m === undefined) return undefined;
        return {
          id: m.id,
          studentId: m.studentId,
          state: m.state,
          scheduledAt: m.scheduledAt,
          heldAt: m.heldAt,
          createdAt: m.createdAt,
          // Iter 5: statutory-clock timestamps surfaced via api.
          noticeSentAt: m.noticeSentAt,
          noticeWaiverSignedAt: m.noticeWaiverSignedAt,
          recessStartedAt: m.recessStartedAt,
          recessEndsAt: m.recessEndsAt,
          finalizedAt: m.finalizedAt,
        };
      },
      listForStudent(studentId) {
        return store.listMeetingsForStudent(studentId);
      },
      listCaseManagersForStudent(studentId) {
        return store.listCaseManagerships(studentId);
      },
      listTeachersForStudent(studentId) {
        return store.listTeacherAssignments(studentId);
      },
      listStudentPersonaLinksForStudent(studentId) {
        return store.listStudentPersonaLinks(studentId);
      },
      /**
       * Health Cloud-style unified Care Team read. One list, one
       * shape, one role enum. Internally reads from all four
       * relationship tables; the framework's edge projections
       * still own the schema. See CareTeamRole in apiRefs.ts for
       * the role enum.
       *
       * Sort: case_manager first (the team's "owner"), then
       * teachers, then family, then student-self. Within a role,
       * oldest first (the order the underlying tables return).
       */
      listCareTeam(studentId) {
        const cms = store.listCaseManagerships(studentId).map((r) => ({
          personId: r.personId,
          studentId: r.studentId,
          role: "case_manager" as const,
          startAt: r.startAt,
          endAt: r.endAt,
        }));
        const teachers = store.listTeacherAssignments(studentId).map((r) => ({
          personId: r.personId,
          studentId: r.studentId,
          // The TEACHES projection table doesn't distinguish sped vs
          // gen-ed (the framework predicate is just "teaches"); the
          // person's persona-kind (special_ed_teacher / gen_ed_teacher)
          // is the refinement, looked up at the caller via the
          // directory when needed.
          role: "teacher" as const,
          startAt: r.startAt,
          endAt: r.endAt,
        }));
        const family = store.listFamilyMemberships(studentId).map((r) => ({
          personId: r.personId,
          studentId: r.studentId,
          role: "family" as const,
          startAt: r.startAt,
          endAt: r.endAt,
        }));
        const selves = store.listStudentPersonaLinks(studentId).map((r) => ({
          personId: r.personId,
          studentId: r.studentId,
          role: "student_self" as const,
          startAt: r.startAt,
          endAt: r.endAt,
        }));
        return [...cms, ...teachers, ...family, ...selves];
      },
      listStudents() {
        const ids = store.listStudentIds();
        return ids.flatMap((id) => {
          const s = store.getStudent(id);
          if (s === undefined) return [];
          const guardianPersonIds = store
            .listFamilyMemberships(id)
            .map((m) => m.personId);
          return [
            {
              id: s.id,
              firstName: s.firstName,
              lastName: s.lastName,
              dateOfBirth: s.dateOfBirth,
              grade: s.grade,
              homeLanguage: s.homeLanguage,
              guardianPersonIds,
            },
          ];
        });
      },
      listForCaseManager(personId) {
        return store.listMeetingIdsForCaseManager(personId);
      },
      listForTeacher(personId) {
        return store.listMeetingIdsForTeacher(personId);
      },
      listForStudentPersona(personId) {
        return store.listMeetingIdsForStudentPersona(personId);
      },
      listDecisions(meetingId) {
        return store.listDecisions(meetingId);
      },
      listAuditForMeeting(meetingId) {
        return store.listAudit(meetingId).map((a) => ({
          id: a.id,
          meetingId: a.meetingId,
          action: a.action,
          actorPersonId: a.actorPersonId,
          at: a.at,
        }));
      },
      listConsentsForStudent(studentId) {
        return store.listConsents(studentId).map((c) => ({
          id: c.id,
          studentId: c.studentId,
          meetingId: c.meetingId,
          type: c.type,
          createdAt: c.createdAt,
        }));
      },
      listAccessibleStudentIds(personaId, personaKind) {
        if (personaKind === "administrator" || personaKind === "auditor") {
          return store.listStudentIds();
        }
        const ids = new Set<string>();
        for (const id of store.listStudentIdsCaseManagedBy(personaId)) {
          ids.add(id);
        }
        for (const id of store.listStudentIdsParentedBy(personaId)) {
          ids.add(id);
        }
        for (const id of store.listStudentIdsTaughtBy(personaId)) {
          ids.add(id);
        }
        const own = store.getStudentIdForStudentPersona(personaId);
        if (own !== undefined) ids.add(own);
        return [...ids];
      },
    };
    ctx.api.register(meetingsApiRef, meetingsApiImpl);

    // Cal-rewrite: push every meeting onto the calendar plugin's
    // event store. Calendar lives one plugin away — we consume
    // its ApiRef (optionalConsumes since calendar isn't strictly
    // required for meetings to run) and call publishAllMeetings.
    // Re-published on every activation; the seed endpoint also
    // re-publishes after wiping the meetings store so the calendar
    // never drifts.
    // Q2: calendar is in optionalConsumes — use getOptional so a
    // missing calendar plugin returns `undefined` instead of
    // throwing. (ctx.api.get is consumes-only.)
    const calendar = ctx.api.getOptional(calendarApiRef);
    if (calendar !== undefined) {
      const result = publishAllMeetings({ calendar, store });
      ctx.logger.info(
        `meetings → calendar: published ${String(result.published)} meeting event(s), skipped ${String(result.skipped)}`,
      );
    } else {
      ctx.logger.info(
        "meetings → calendar: calendar plugin not installed; events will not be published",
      );
    }

    // M2: publish every meeting event into the feed plugin as
    // FeedPost rows. Mirrors the calendar push above. Same
    // optional-degradation contract.
    const feed = ctx.api.getOptional(feedApiRef);
    const directory = ctx.api.getOptional(directoryApiRef);
    if (feed !== undefined) {
      const peopleIndex = new Map<string, string>();
      const peopleKindIndex = new Map<string, string>();
      if (directory !== undefined) {
        for (const p of directory.list()) {
          peopleIndex.set(p.id, p.displayName);
          peopleKindIndex.set(p.id, p.kind as string);
        }
      }
      const result = publishAllMeetingPosts({
        feed,
        api: meetingsApiImpl as unknown as Parameters<
          typeof publishAllMeetingPosts
        >[0]["api"],
        store,
        peopleIndex,
        peopleKindIndex,
      });
      ctx.logger.info(
        `meetings → feed: published ${String(result.published)} post(s), skipped ${String(result.skipped)}`,
      );
    } else {
      ctx.logger.info(
        "meetings → feed: feed plugin not installed; posts will not be published",
      );
    }

    ctx.logger.info(
      `meetings: activated (13 tables, 25 server actions, 5 state machines, 5 predicates, 13 policies, calendar + feed push)`,
    );
  },
});
