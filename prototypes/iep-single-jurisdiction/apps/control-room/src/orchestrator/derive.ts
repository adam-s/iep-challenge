import {
  auditQueries,
  disciplineQueries,
  evaluationQueries,
  iepQueries,
  noticeQueries,
  observationQueries,
  pwnQueries,
  rightsQueries,
  type Database,
} from "@iep/data";
import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  disciplineStateByStudentFor,
  schoolYearFor,
} from "@iep/domain/discipline";
import type { ActingPersona, PersonaKind } from "@iep/domain/rights";
import { DEBUG } from "./debug";
import type { ResolvedPersona } from "./personas";

// PersonaSnapshot.derived — what a persona *should* see, computed from
// the database + @iep/domain/rights without reading any DOM. The control
// room's free assertion compares this against the rendered view to catch
// UI bugs (rendered ≠ derived).
//
// Phase A only models the evaluation queue, since that's what the
// evaluation-pipeline workflow exercises. Future phases extend this
// module with iep / pwn / consent surfaces.

export type QueueItem = {
  // Matches the rendered `data-queue-kind` attribute on case-manager /
  // admin evaluation list rows.
  queueKind: string;
  // The subject id (here: an evaluation id). Matches `data-subject`.
  subjectId: string;
  // Free-form short label for human reading on the persona card.
  label: string;
};

export type BadgeItem = {
  // Matches the rendered `data-badge-kind` attribute on queue rows.
  // Used for data-event signals on entities whose primary state didn't
  // change — REED captured during `consent_pending`, attendee signed
  // before quorum, etc. See CLAUDE.md "data events that don't
  // transition a state machine need their own surface signal".
  badgeKind: string;
  subjectId: string;
};

export type DerivedView = {
  queue: QueueItem[];
  badges: BadgeItem[];
  visibleStudents: { id: string; name: string }[];
  // Audit feed for auditor + administrator personas; other personas
  // get an empty slice. Populated by listAuditLogs below, ordered
  // desc by occurredAt, capped at 25, filtered to <= wall-clock now
  // so seeded future-dated rows don't dominate.
  auditSlice: Array<{ kind: string; subjectId: string; occurredAt: string }>;
  // Reserved for the "what can this persona DO right now" projection.
  // Populated by a future cycle that wires decision availability
  // through derive — today this is always [].
  decisionsAvailable: Array<{ kind: string; subjectId: string }>;
};

export async function derive(
  db: Database,
  persona: ResolvedPersona,
): Promise<DerivedView> {
  const acting = await loadActingPersona(db, persona.personId);
  if (!acting) {
    DEBUG("derive", "no active persona — empty view", () => ({
      label: persona.label,
    }));
    return emptyView();
  }
  const edges = await rightsQueries.loadActiveEdges(db);
  const scope = rightsQueries
    ? deriveVisibilityFromEdges(acting, edges)
    : { studentIds: new Set<string>(), iepVersionIds: new Set<string>() };

  const studentIds = Array.from(scope.studentIds);
  if (studentIds.length === 0) {
    return emptyView();
  }

  // PWNs are LEA → parent artifacts (decision-0004). Admin reviews,
  // case_manager originates, guardian receives. Teachers don't act on
  // PWNs and shouldn't see them as queue items even when the student
  // is in their section. Filter at derive time so the rendered/derived
  // agreement stays clean — `pwn-*` queueKinds only appear in
  // observers who have a role in the PWN lifecycle.
  const personaActsOnPwns =
    acting.kind === "administrator" ||
    acting.kind === "case_manager" ||
    acting.kind === "guardian";

  // Discipline is admin + case_manager only per decision-0005. Family
  // is informed via PWN; teachers don't manage cumulative-day arithmetic.
  const personaActsOnDiscipline =
    acting.kind === "administrator" || acting.kind === "case_manager";

  // Notices have two surfaces. Guardian sees their own unacknowledged
  // notices (recipient-keyed). Admin/CM see all notices on the IEP
  // versions in scope, surfaced through /admin/notices as a watchlist;
  // queueKinds are `notice-delivered` and `notice-acknowledged` so the
  // harness picks up the post-ack transition.
  const personaActsOnGuardianNotices = acting.kind === "guardian";
  const personaActsOnWatchlistNotices =
    acting.kind === "administrator" || acting.kind === "case_manager";

  // Behavior observations — teacher logs, case_manager / admin see.
  // Guardian doesn't see (sees progress via reports). Recent window
  // bounded to 7 days; older entries roll into the progress report
  // and disappear from the queue.
  const personaActsOnObservations =
    acting.kind === "teacher" ||
    acting.kind === "case_manager" ||
    acting.kind === "administrator";
  const observationSince = new Date(Date.now() - 7 * 86_400_000);

  const watchlistVersionIds = personaActsOnWatchlistNotices
    ? Array.from(scope.iepVersionIds)
    : [];

  const [
    evals,
    pwnRowsPerStudent,
    disciplineIncidents,
    students,
    pendingNotices,
    watchlistNotices,
    observations,
    amendments,
  ] = await Promise.all([
      evaluationQueries.listEvaluationsForStudents(db, studentIds),
      personaActsOnPwns
        ? Promise.all(
            studentIds.map((sid) => pwnQueries.listPwnsForStudent(db, sid)),
          )
        : Promise.resolve([] as Awaited<
            ReturnType<typeof pwnQueries.listPwnsForStudent>
          >[]),
      personaActsOnDiscipline
        ? disciplineQueries.listIncidentsForStudents(db, studentIds)
        : Promise.resolve(
            [] as Awaited<
              ReturnType<typeof disciplineQueries.listIncidentsForStudents>
            >,
          ),
      db ? listStudentsForIds(db, studentIds) : Promise.resolve([]),
      personaActsOnGuardianNotices
        ? noticeQueries.listNoticesForRecipient(db, acting.personId, {
            unacknowledgedOnly: true,
          })
        : Promise.resolve(
            [] as Awaited<
              ReturnType<typeof noticeQueries.listNoticesForRecipient>
            >,
          ),
      watchlistVersionIds.length > 0
        ? noticeQueries.listNoticesByVersions(db, watchlistVersionIds)
        : Promise.resolve(
            [] as Awaited<
              ReturnType<typeof noticeQueries.listNoticesByVersions>
            >,
          ),
      personaActsOnObservations
        ? observationQueries.listBehaviorObservationsForStudents(
            db,
            studentIds,
            { since: observationSince },
          )
        : Promise.resolve(
            [] as Awaited<
              ReturnType<
                typeof observationQueries.listBehaviorObservationsForStudents
              >
            >,
          ),
      // OBL-020 amendment cascade — every persona with a student in
      // scope sees amendment meetings as queue items. Distinct from
      // the evaluation flow (which has its own state machine); these
      // are "amendment-without-meeting" rows, identified by subtype.
      iepQueries.listAmendmentsForStudents(db, studentIds),
    ]);

  // REED captured is a sub-state signal — the eval's primary state
  // machine doesn't advance when REED lands, but every observer shell
  // surfaces a `REED ✓` badge on the row. Derive folds the same set
  // and emits BadgeItems so the agreement check can confirm marker
  // parity across personas.
  const evaluationIds = evals.map((e) => e.id);
  const reedByEvaluation =
    evaluationIds.length === 0
      ? new Set<string>()
      : await evaluationQueries.listEvaluationsWithReed(db, evaluationIds);

  // Fold discipline incidents through the machine via the shared
  // helper. Only students with ≥1 incident this school year appear —
  // matches the admin + case-manager landing surfaces. The default
  // `regular_placement` state for a student with no incidents on
  // file isn't part of the queue (would be visual noise).
  const currentSchoolYear = schoolYearFor(new Date().toISOString().slice(0, 10));
  const disciplineStateByStudent = disciplineStateByStudentFor(
    currentSchoolYear,
    disciplineIncidents,
    defaultCalendarRegistry(),
  );
  const disciplineQueueItems: QueueItem[] = Array.from(
    disciplineStateByStudent.entries(),
  ).map(([sid, state]) => ({
    queueKind: `discipline-${state}`,
    subjectId: sid,
    label: `discipline ${state} for student ${sid}`,
  }));

  // Guardians only see PWNs that are delivered or further — drafts are
  // still being prepared inside the school. Admin + case_manager see
  // every state including drafts.
  const surfacePwn = (status: string): boolean => {
    if (acting.kind === "guardian") {
      return status !== "drafted";
    }
    return true;
  };

  const queue: QueueItem[] = [
    ...evals.map((e) => ({
      queueKind: `evaluation-${e.state}`,
      subjectId: e.id,
      label: `eval ${e.state} for student ${e.studentId}`,
    })),
    ...pwnRowsPerStudent
      .flat()
      .filter((p) => surfacePwn(p.status))
      .map((p) => ({
        queueKind: `pwn-${p.status}`,
        subjectId: p.id,
        label: `pwn ${p.status} for student ${p.studentId}`,
      })),
    ...disciplineQueueItems,
    ...pendingNotices.map((n) => ({
      queueKind: "notice-pending",
      subjectId: n.id,
      label: `notice pending acknowledgement for recipient ${n.recipientPersonId}`,
    })),
    ...watchlistNotices
      .filter((n) => n.status === "delivered" || n.status === "acknowledged")
      .map((n) => ({
        queueKind: `notice-${n.status}`,
        subjectId: n.id,
        label: `notice ${n.status} for recipient ${n.recipientPersonId}`,
      })),
    ...observations.map((o) => ({
      queueKind: "observation-logged",
      subjectId: o.id,
      label: `behavior observation for student ${o.studentId}`,
    })),
    ...amendments.map((a) => ({
      queueKind: a.finalizedAt ? "amendment-finalized" : "amendment-recorded",
      subjectId: a.id,
      label: `amendment ${a.finalizedAt ? "finalized" : "recorded"} for student ${a.studentId}`,
    })),
  ];

  const badges: BadgeItem[] = Array.from(reedByEvaluation).map((id) => ({
    badgeKind: "reed-captured",
    subjectId: id,
  }));

  // Auditor + administrator get a derived auditSlice — the journey
  // loop's signal that an action emitted an audit row. Other personas
  // get an empty slice (audit visibility is district-scoped for
  // these two kinds; teacher/case_manager/specialist/guardian see
  // their own audit-trail via student-scoped queries elsewhere).
  // Cap at 25 most-recent rows so the derivedHash is stable enough
  // that an unrelated row from far back doesn't flip every cell.
  // Exclude session.* events to match the /audit page filter.
  const auditSlice =
    acting.kind === "auditor" || acting.kind === "administrator"
      ? (
          await auditQueries.listAuditLogs(db, {
            limit: 25,
            // The seed injects future-dated rows so the dashboard's
            // calendar reads as "upcoming"; the harness's cascade
            // check needs the real "already-happened" feed so a
            // harness-emitted row (occurredAt = now()) actually
            // reaches the top of desc(occurredAt). Cap at wall-clock
            // now to drop future events.
            before: new Date(),
            excludeActionPrefixes: ["session."],
          })
        ).map((row) => ({
          kind: row.action,
          subjectId: row.resourceId,
          occurredAt: row.occurredAt.toISOString(),
        }))
      : [];

  return {
    queue,
    badges,
    visibleStudents: students,
    auditSlice,
    decisionsAvailable: [],
  };
}

function emptyView(): DerivedView {
  return {
    queue: [],
    badges: [],
    visibleStudents: [],
    auditSlice: [],
    decisionsAvailable: [],
  };
}

// Thin wrappers around @iep/data so engine code doesn't need to know the
// exact module paths or argument order.

async function loadActingPersona(
  db: Database,
  personId: string,
): Promise<ActingPersona | null> {
  return rightsQueries.loadActingPersona(db, personId);
}

async function listStudentsForIds(
  _db: Database,
  studentIds: string[],
): Promise<{ id: string; name: string }[]> {
  // Student-name resolution is deferred until a workflow assertion needs
  // it — Phase A only surfaces queue items keyed by id. When name lookup
  // lands, add a students-query call here (the students table lives in
  // @iep/data, separate from users).
  if (studentIds.length === 0) return [];
  return studentIds.map((id) => ({ id, name: id }));
}

// deriveVisibility lives in @iep/domain/rights but takes the same shape
// the apps' rights service exposes (loaded edges). We import the function
// once here so the engine doesn't need to know the indirection.
import { deriveVisibility } from "@iep/domain/rights";
function deriveVisibilityFromEdges(
  persona: ActingPersona,
  edges: Awaited<ReturnType<typeof rightsQueries.loadActiveEdges>>,
): { studentIds: Set<string>; iepVersionIds: Set<string> } {
  const v = deriveVisibility(persona, edges);
  return { studentIds: v.studentIds, iepVersionIds: v.iepVersionIds };
}

// Re-export for callers that want the type ad-hoc.
export type { ActingPersona, PersonaKind };
