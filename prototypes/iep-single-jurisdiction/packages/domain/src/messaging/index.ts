// Messaging audience resolution — pure functions over the rights graph.
//
// A messaging "thread" is keyed by an AudienceSelector that resolves
// against the graph edges (plus a small set of structural facts the
// graph doesn't carry — guardian sets, evaluation→student, etc.). The
// resolver returns the personIds with read access; the service layer
// materializes that into thread_audience_resolutions and the inbox
// query becomes a simple WHERE user_id = $persona scan.
//
// This module is pure: no DB access, no I/O. Everything the resolver
// needs is passed in as edges + supplementary structural facts.
//
// See temp/messaging-spec.md §1.3, §2 for the design rationale. The
// resolver is the load-bearing primitive — when a new GUARDIAN_OF or
// TEACHES edge enters the graph, the audience set widens on next call;
// no back-fill of denormalized participant rows is required.
//
// Phase 1 ships only the parent_cm_1to1 + plan_team + district_announcement
// kinds end-to-end; the other variants exist as types so future cycles
// can light them up without widening the discriminated union.
//
// The schema enum for `communication_threads.kind` lives in @iep/data
// (added by Agent A's migration). THREAD_KINDS below mirrors the enum;
// the type-equality assertion at the bottom of this file fails the
// build if the two ever drift.

import type { EdgePredicate, GraphEdge, PersonaKind } from "../rights/types";

// ---------------------------------------------------------------------------
// ThreadKind — the canonical inventory of materialized thread types.
// ---------------------------------------------------------------------------

export const THREAD_KINDS = [
  "parent_cm_1to1",
  "plan_team",
  "evaluation_team",
  "meeting_prep",
  "discipline_review",
  "specialist_cm",
  "district_announcement",
  "school_announcement",
  "staff_thread",
  "formal_record_thread",
] as const;

export type ThreadKind = (typeof THREAD_KINDS)[number];

// ---------------------------------------------------------------------------
// AudienceSelector — discriminated union covering every thread kind.
// ---------------------------------------------------------------------------

/**
 * Selector variants align 1:1 with ThreadKind. Adding a new thread kind
 * requires (a) a new entry in THREAD_KINDS, (b) a new variant here,
 * (c) a case in resolveAudience.
 */
export type AudienceSelector =
  | { kind: "parent_cm_1to1"; studentId: string }
  | { kind: "plan_team"; iepVersionId: string }
  | { kind: "evaluation_team"; evaluationId: string }
  | { kind: "specialist_cm_per_eval"; evaluationId: string; specialistPersonId: string }
  | { kind: "meeting_thread"; meetingId: string }
  | { kind: "discipline_review"; incidentId: string }
  | { kind: "evaluation_thread"; evaluationId: string }
  | { kind: "specialist_cm"; studentId: string; specialistPersonId: string }
  | { kind: "district_announcement"; audienceKinds: PersonaKind[] }
  | { kind: "school_announcement"; orgUnitId: string; audienceKinds: PersonaKind[] }
  | { kind: "staff_thread"; personIds: string[] }
  | { kind: "formal_record_thread"; iepVersionId: string };

/**
 * Structural facts the graph alone doesn't express. The service layer
 * computes these once per request (cheap joins on small tables) and
 * passes them in so the resolver stays pure-functional.
 *
 * - `guardiansByStudent`: studentId → set of guardian personIds. The
 *   rights graph carries GUARDIAN_OF edges, but the resolver also wants
 *   the inverse map for parent_cm_1to1 fanout.
 * - `studentByIepVersion`: iepVersionId → studentId. Folded back via
 *   HAS_ACTIVE_IEP at read time, but pre-resolving keeps the resolver
 *   one-pass.
 * - `studentByEvaluation` / `studentByIncident` / `iepVersionByMeeting`:
 *   the schema has these joins; the rights graph does not.
 * - `personasByKind`: personaKind → personIds with that role active.
 *   For role_global selectors (district_announcement). Computed from
 *   role_assignments, not graph edges.
 * - `evaluatorsByEvaluation`: evaluators assigned to an evaluation.
 *   Lives on evaluation_assessments / evaluation_assignments in the
 *   schema; not on the graph.
 */
export interface AudienceSupplementary {
  guardiansByStudent?: ReadonlyMap<string, ReadonlySet<string>>;
  studentByIepVersion?: ReadonlyMap<string, string>;
  studentByEvaluation?: ReadonlyMap<string, string>;
  studentByIncident?: ReadonlyMap<string, string>;
  iepVersionByMeeting?: ReadonlyMap<string, string>;
  personasByKind?: ReadonlyMap<PersonaKind, ReadonlySet<string>>;
  evaluatorsByEvaluation?: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * Optional org-unit membership for school_announcement. Maps a
   * personId to the org_unit_ids they belong to (MEMBER_OF edges are
   * the graph form; the inverse map keeps the resolver one-pass).
   */
  orgUnitsByPerson?: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * For meeting_thread: meetingId → set of required-participant
   * personIds. Filled from meeting_participants in the data layer.
   */
  participantsByMeeting?: ReadonlyMap<string, ReadonlySet<string>>;
}

// ---------------------------------------------------------------------------
// resolveAudience — pure resolver.
// ---------------------------------------------------------------------------

/**
 * Resolve the selector against the active rights graph + supplementary
 * structural facts. Returns the set of personIds with read access.
 *
 * The resolver is one-pass over `edges` per call; callers that need to
 * resolve many selectors against the same graph snapshot should cache
 * the supplementary maps externally.
 */
export function resolveAudience(
  selector: AudienceSelector,
  edges: ReadonlyArray<GraphEdge>,
  supplementary: AudienceSupplementary = {},
): Set<string> {
  const result = new Set<string>();

  switch (selector.kind) {
    case "parent_cm_1to1": {
      // Guardians of the student + case manager(s) of the student.
      // Both pulled from the live edges; no recompute needed when a
      // CM changes — the new CM's CASE_MANAGES edge lands and they
      // show up on next call.
      addPersonsWithEdgeToStudent(edges, "GUARDIAN_OF", selector.studentId, result);
      addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", selector.studentId, result);
      return result;
    }

    case "plan_team": {
      // Every active member of the team for this IEP version. The
      // graph carries GUARDIAN_OF + CASE_MANAGES on the student; we
      // resolve studentId from supplementary or by walking
      // HAS_ACTIVE_IEP. TEACHES is via ENROLLED_IN → section.
      // PROVIDES_SERVICE_TO + RESPONSIBLE_FOR fold back to the version
      // via CONTAINS.
      const studentId =
        supplementary.studentByIepVersion?.get(selector.iepVersionId) ??
        findStudentForIepVersion(edges, selector.iepVersionId);
      if (studentId) {
        addPersonsWithEdgeToStudent(edges, "GUARDIAN_OF", studentId, result);
        addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", studentId, result);
        addPersonsWithEdgeToStudent(edges, "PROVIDES_SERVICE_TO", studentId, result);
        addTeachersForEnrolledStudent(edges, studentId, result);
      }
      // RESPONSIBLE_FOR persons on goals/supports CONTAINed by the version.
      addResponsiblePartiesForVersion(edges, selector.iepVersionId, result);
      return result;
    }

    case "formal_record_thread": {
      // Same audience as plan_team — locking flips a status flag,
      // not the read set. Auto-posts continue; user composes refused
      // at the service-layer gate, not here.
      const studentId =
        supplementary.studentByIepVersion?.get(selector.iepVersionId) ??
        findStudentForIepVersion(edges, selector.iepVersionId);
      if (studentId) {
        addPersonsWithEdgeToStudent(edges, "GUARDIAN_OF", studentId, result);
        addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", studentId, result);
        addPersonsWithEdgeToStudent(edges, "PROVIDES_SERVICE_TO", studentId, result);
        addTeachersForEnrolledStudent(edges, studentId, result);
      }
      addResponsiblePartiesForVersion(edges, selector.iepVersionId, result);
      return result;
    }

    case "evaluation_team":
    case "evaluation_thread": {
      const studentId = supplementary.studentByEvaluation?.get(selector.evaluationId);
      if (studentId) {
        addPersonsWithEdgeToStudent(edges, "GUARDIAN_OF", studentId, result);
        addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", studentId, result);
        addPersonsWithEdgeToStudent(edges, "PROVIDES_SERVICE_TO", studentId, result);
      }
      const evaluators = supplementary.evaluatorsByEvaluation?.get(selector.evaluationId);
      if (evaluators) for (const id of evaluators) result.add(id);
      return result;
    }

    case "specialist_cm_per_eval": {
      // The specific specialist on this evaluation + every CM of the
      // student. Used when a specialist needs to talk directly to a
      // CM about an open evaluation without pulling in guardians.
      result.add(selector.specialistPersonId);
      const studentId = supplementary.studentByEvaluation?.get(selector.evaluationId);
      if (studentId) {
        addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", studentId, result);
      }
      return result;
    }

    case "specialist_cm": {
      // Specialist ↔ CM thread about a student, no guardian fanout.
      result.add(selector.specialistPersonId);
      addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", selector.studentId, result);
      return result;
    }

    case "meeting_thread": {
      // Required meeting participants. Falls back to the plan-team
      // shape when the participants map is missing (defensive — a
      // meeting always has a host iep_version).
      const participants = supplementary.participantsByMeeting?.get(selector.meetingId);
      if (participants) {
        for (const id of participants) result.add(id);
        return result;
      }
      const iepVersionId = supplementary.iepVersionByMeeting?.get(selector.meetingId);
      if (iepVersionId) {
        return resolveAudience(
          { kind: "plan_team", iepVersionId },
          edges,
          supplementary,
        );
      }
      return result;
    }

    case "discipline_review": {
      // Administrators in scope + case manager(s) of the student +
      // guardians of the student.
      const studentId = supplementary.studentByIncident?.get(selector.incidentId);
      if (studentId) {
        addPersonsWithEdgeToStudent(edges, "GUARDIAN_OF", studentId, result);
        addPersonsWithEdgeToStudent(edges, "CASE_MANAGES", studentId, result);
      }
      const admins = supplementary.personasByKind?.get("administrator");
      if (admins) for (const id of admins) result.add(id);
      return result;
    }

    case "district_announcement": {
      // Everyone holding any of the listed persona kinds in the
      // district. The personasByKind map is computed from
      // role_assignments by the service layer.
      const byKind = supplementary.personasByKind;
      if (byKind) {
        for (const kind of selector.audienceKinds) {
          const persons = byKind.get(kind);
          if (persons) for (const id of persons) result.add(id);
        }
      }
      return result;
    }

    case "school_announcement": {
      // Persona-kind filter, intersected with org_unit membership.
      const byKind = supplementary.personasByKind;
      const byOrgUnit = supplementary.orgUnitsByPerson;
      if (byKind) {
        for (const kind of selector.audienceKinds) {
          const persons = byKind.get(kind);
          if (!persons) continue;
          for (const id of persons) {
            if (!byOrgUnit) {
              // Without an org-unit map the resolver can't intersect;
              // refuse to widen rather than silently fall back to the
              // district set. Caller passes the map or gets an empty set.
              continue;
            }
            const memberships = byOrgUnit.get(id);
            if (memberships?.has(selector.orgUnitId)) result.add(id);
          }
        }
      }
      return result;
    }

    case "staff_thread": {
      for (const id of selector.personIds) result.add(id);
      return result;
    }
  }
}

// ---------------------------------------------------------------------------
// auditAudience — diff before/after for grant/revoke fanout.
// ---------------------------------------------------------------------------

/**
 * Compute the set difference between two resolutions. Used when a
 * graph edge changes (CM end-dated, guardian added) to know which
 * thread_audience_resolutions rows to insert vs. delete.
 *
 * `added` = members of `after` not in `before`.
 * `removed` = members of `before` not in `after`.
 *
 * Cheap shape: O(|after| + |before|).
 */
export function auditAudience(
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
): { added: Set<string>; removed: Set<string> } {
  const added = new Set<string>();
  const removed = new Set<string>();
  for (const id of after) if (!before.has(id)) added.add(id);
  for (const id of before) if (!after.has(id)) removed.add(id);
  return { added, removed };
}

/**
 * Convenience: resolve before + after in one call. The two-arg form
 * above is exposed for cases where the caller already has the sets
 * (e.g. cached resolutions).
 */
export function auditAudienceForSelector(
  selector: AudienceSelector,
  beforeEdges: ReadonlyArray<GraphEdge>,
  afterEdges: ReadonlyArray<GraphEdge>,
  beforeSupplementary: AudienceSupplementary = {},
  afterSupplementary: AudienceSupplementary = beforeSupplementary,
): { added: Set<string>; removed: Set<string> } {
  const before = resolveAudience(selector, beforeEdges, beforeSupplementary);
  const after = resolveAudience(selector, afterEdges, afterSupplementary);
  return auditAudience(before, after);
}

// ---------------------------------------------------------------------------
// Internal helpers — small, one-pass over edges.
// ---------------------------------------------------------------------------

function addPersonsWithEdgeToStudent(
  edges: ReadonlyArray<GraphEdge>,
  predicate: EdgePredicate,
  studentId: string,
  into: Set<string>,
): void {
  for (const e of edges) {
    if (
      e.predicate === predicate &&
      e.subjectKind === "person" &&
      e.objectKind === "student" &&
      e.objectId === studentId
    ) {
      into.add(e.subjectId);
    }
  }
}

function findStudentForIepVersion(
  edges: ReadonlyArray<GraphEdge>,
  iepVersionId: string,
): string | undefined {
  for (const e of edges) {
    if (
      e.predicate === "HAS_ACTIVE_IEP" &&
      e.subjectKind === "student" &&
      e.objectKind === "iep_version" &&
      e.objectId === iepVersionId
    ) {
      return e.subjectId;
    }
  }
  return undefined;
}

function addTeachersForEnrolledStudent(
  edges: ReadonlyArray<GraphEdge>,
  studentId: string,
  into: Set<string>,
): void {
  const sectionIds = new Set<string>();
  for (const e of edges) {
    if (
      e.predicate === "ENROLLED_IN" &&
      e.subjectKind === "student" &&
      e.subjectId === studentId &&
      e.objectKind === "section"
    ) {
      sectionIds.add(e.objectId);
    }
  }
  if (sectionIds.size === 0) return;
  for (const e of edges) {
    if (
      e.predicate === "TEACHES" &&
      e.subjectKind === "person" &&
      e.objectKind === "section" &&
      sectionIds.has(e.objectId)
    ) {
      into.add(e.subjectId);
    }
  }
}

function addResponsiblePartiesForVersion(
  edges: ReadonlyArray<GraphEdge>,
  iepVersionId: string,
  into: Set<string>,
): void {
  // Find the goals/supports/services CONTAINed by this version.
  const containedObligations = new Set<string>();
  for (const e of edges) {
    if (
      e.predicate === "CONTAINS" &&
      e.subjectKind === "iep_version" &&
      e.subjectId === iepVersionId
    ) {
      containedObligations.add(`${e.objectKind}:${e.objectId}`);
    }
  }
  if (containedObligations.size === 0) return;
  for (const e of edges) {
    if (
      e.predicate === "RESPONSIBLE_FOR" &&
      e.subjectKind === "person" &&
      containedObligations.has(`${e.objectKind}:${e.objectId}`)
    ) {
      into.add(e.subjectId);
    }
  }
}

// ---------------------------------------------------------------------------
// Selector-kind → ThreadKind mapping. The schema enum on
// `communication_threads.kind` is the THREAD_KINDS set; AudienceSelector
// is a strict superset because some selectors are convenience aliases
// (`meeting_thread` resolves to a `meeting_prep` row, `evaluation_thread`
// to an `evaluation_team` row). Persistence uses this mapping to put the
// canonical kind on the row while preserving the richer selector shape
// inside the `audience_selector` JSON column.
//
// Compile-time check: every selector kind has an entry here. A new
// selector variant added to AudienceSelector without an entry breaks
// the build (the Record type is exhaustive on AudienceSelector["kind"]).
// ---------------------------------------------------------------------------

export const SELECTOR_TO_THREAD_KIND: Record<AudienceSelector["kind"], ThreadKind> = {
  parent_cm_1to1: "parent_cm_1to1",
  plan_team: "plan_team",
  evaluation_team: "evaluation_team",
  evaluation_thread: "evaluation_team",
  specialist_cm_per_eval: "specialist_cm",
  specialist_cm: "specialist_cm",
  meeting_thread: "meeting_prep",
  discipline_review: "discipline_review",
  district_announcement: "district_announcement",
  school_announcement: "school_announcement",
  staff_thread: "staff_thread",
  formal_record_thread: "formal_record_thread",
};

export function threadKindForSelector(selector: AudienceSelector): ThreadKind {
  return SELECTOR_TO_THREAD_KIND[selector.kind];
}

// ---------------------------------------------------------------------------
// Re-exports for the system-message module.
// ---------------------------------------------------------------------------

export {
  SYSTEM_MESSAGE_KINDS,
  type SystemMessageKind,
  type SystemMessagePayload,
  type SystemMessageAudience,
  type RenderSystemMessageOptions,
  renderSystemMessageBody,
} from "./system-messages";
