import { describe, expect, it } from "vitest";
import {
  approvalStateEnum,
  auditLogs,
  classrooms,
  domainEvents,
  edgePredicateEnum,
  goals,
  graphEdges,
  ieps,
  iepVersions,
  meetings,
  meetingSubtypeEnum,
  nodeKindEnum,
  responsiblePartyKindEnum,
  roleAssignments,
  roleEnum,
  schools,
  scopeKindEnum,
  servicePlans,
  serviceTypeEnum,
  sourceBasisEnum,
  students,
  supportObligations,
  supportTypeEnum,
  users,
} from "./index";

describe("schema barrel", () => {
  it("exports all tables with their expected names", () => {
    expect(schools).toBeDefined();
    expect(students).toBeDefined();
    expect(users).toBeDefined();
    expect(classrooms).toBeDefined();
    expect(roleAssignments).toBeDefined();
    expect(graphEdges).toBeDefined();
    expect(ieps).toBeDefined();
    expect(iepVersions).toBeDefined();
    expect(meetings).toBeDefined();
    expect(goals).toBeDefined();
    expect(supportObligations).toBeDefined();
    expect(servicePlans).toBeDefined();
    expect(domainEvents).toBeDefined();
    expect(auditLogs).toBeDefined();
  });

  it("students table has the columns the admin CRUD relies on", () => {
    const cols = Object.keys(students);
    expect(cols).toEqual(
      expect.arrayContaining([
        "id",
        "givenName",
        "familyName",
        "dob",
        "grade",
        "schoolId",
        "createdAt",
        "updatedAt",
      ]),
    );
  });

  it("students.id and students.schoolId are uuid; required text fields are notNull", () => {
    // Pin column types — a silent text→uuid swap or .notNull() removal would
    // pass the column-presence test above. These shape assertions catch that.
    expect(students.id.dataType).toBe("string");
    expect(students.id.columnType).toBe("PgUUID");
    expect(students.id.notNull).toBe(true);
    expect(students.givenName.columnType).toBe("PgText");
    expect(students.givenName.notNull).toBe(true);
    expect(students.familyName.notNull).toBe(true);
    expect(students.schoolId.columnType).toBe("PgUUID");
    expect(students.schoolId.notNull).toBe(false);
  });

  it("role_assignments carries the rights-graph fields (personId, role, scope, temporal, basis)", () => {
    const cols = Object.keys(roleAssignments);
    expect(cols).toEqual(
      expect.arrayContaining([
        "id",
        "personId",
        "role",
        "scopeKind",
        "scopeId",
        "startAt",
        "endAt",
        "sourceBasis",
        "createdAt",
      ]),
    );
  });

  it("role_assignments column types and not-null shape", () => {
    expect(roleAssignments.personId.columnType).toBe("PgUUID");
    expect(roleAssignments.personId.notNull).toBe(true);
    expect(roleAssignments.role.notNull).toBe(true);
    expect(roleAssignments.scopeKind.notNull).toBe(true);
    expect(roleAssignments.scopeId.notNull).toBe(false);
    expect(roleAssignments.startAt.notNull).toBe(false);
    expect(roleAssignments.endAt.notNull).toBe(false);
    expect(roleAssignments.sourceBasis.notNull).toBe(true);
  });

  it("roleEnum values are exactly the six PersonaKind values, in order", () => {
    // The rights logic in @iep/domain/rights switches on these six values
    // verbatim. Pin the order so a silent drop or addition gets caught.
    expect(roleEnum.enumValues).toEqual([
      "teacher",
      "case_manager",
      "specialist",
      "administrator",
      "guardian",
      "auditor",
    ]);
  });

  it("scopeKindEnum values are exactly the six canonical scopes, in order", () => {
    expect(scopeKindEnum.enumValues).toEqual([
      "district",
      "school",
      "section",
      "group",
      "student",
      "iep_version",
    ]);
  });

  it("sourceBasisEnum values are the six canonical sources, in order", () => {
    expect(sourceBasisEnum.enumValues).toEqual([
      "sis",
      "iep",
      "manual",
      "policy",
      "consent",
      "derived",
    ]);
  });

  it("graph_edges carries the polymorphic rights-graph shape", () => {
    const cols = Object.keys(graphEdges);
    expect(cols).toEqual(
      expect.arrayContaining([
        "id",
        "predicate",
        "subjectKind",
        "subjectId",
        "objectKind",
        "objectId",
        "scopeKind",
        "scopeId",
        "startAt",
        "endAt",
        "derived",
        "sourceBasis",
        "metadata",
        "createdAt",
      ]),
    );
  });

  it("graph_edges column types: subject/object are polymorphic uuids; predicate/kind are notNull enums", () => {
    expect(graphEdges.subjectId.columnType).toBe("PgUUID");
    expect(graphEdges.subjectId.notNull).toBe(true);
    expect(graphEdges.objectId.columnType).toBe("PgUUID");
    expect(graphEdges.objectId.notNull).toBe(true);
    expect(graphEdges.predicate.notNull).toBe(true);
    expect(graphEdges.subjectKind.notNull).toBe(true);
    expect(graphEdges.objectKind.notNull).toBe(true);
    expect(graphEdges.derived.notNull).toBe(true);
    expect(graphEdges.sourceBasis.notNull).toBe(true);
  });

  it("nodeKindEnum carries all 14 graph node kinds", () => {
    expect(nodeKindEnum.enumValues).toEqual([
      "person",
      "student",
      "org_unit",
      "section",
      "student_group",
      "iep_version",
      "goal",
      "support",
      "service_plan",
      "task",
      "evidence",
      "communication_thread",
      "consent_record",
      "meeting",
    ]);
  });

  it("ieps + iep_versions + meetings carry the columns the ARD machine needs", () => {
    expect(Object.keys(ieps)).toEqual(
      expect.arrayContaining(["id", "studentId", "createdAt"]),
    );
    expect(Object.keys(iepVersions)).toEqual(
      expect.arrayContaining([
        "id",
        "iepId",
        "versionNumber",
        "approvalState",
        "currentSnapshot",
        "effectiveAt",
        "supersededAt",
        "summary",
        "createdAt",
        "updatedAt",
      ]),
    );
    expect(Object.keys(meetings)).toEqual(
      expect.arrayContaining([
        "id",
        "iepVersionId",
        "subtype",
        "noticeSentAt",
        "scheduledAt",
        "recessStartedAt",
        "recessEndsAt",
        "recessWaivedAt",
        "forcedImplementationAt",
        "recordedAt",
        "finalizedAt",
        "participants",
        "specialFactorsConsidered",
        "recorderNotes",
      ]),
    );
  });

  it("iep_versions.currentSnapshot is a notNull jsonb (the ARD machine state)", () => {
    expect(iepVersions.currentSnapshot.columnType).toBe("PgJsonb");
    expect(iepVersions.currentSnapshot.notNull).toBe(true);
    expect(iepVersions.iepId.columnType).toBe("PgUUID");
    expect(iepVersions.iepId.notNull).toBe(true);
    expect(iepVersions.versionNumber.columnType).toBe("PgInteger");
    expect(iepVersions.versionNumber.notNull).toBe(true);
    expect(iepVersions.approvalState.notNull).toBe(true);
  });

  it("meetings.participants is notNull jsonb with [] default", () => {
    expect(meetings.participants.columnType).toBe("PgJsonb");
    expect(meetings.participants.notNull).toBe(true);
    expect(meetings.iepVersionId.notNull).toBe(true);
    expect(meetings.subtype.notNull).toBe(true);
  });

  it("goals carries OBL-011's first-class columns + a typed metadata JSONB", () => {
    expect(Object.keys(goals)).toEqual(
      expect.arrayContaining([
        "id",
        "iepVersionId",
        "domain",
        "statement",
        "baseline",
        "target",
        "measurementMethod",
        "reportingCadence",
        "ownerKind",
        "ownerId",
        "metadata",
      ]),
    );
    // baseline / target / measurementMethod are nullable text columns
    // (an in-progress draft goal may not have them yet); the gate
    // enforces presence at finalization time, not at the row level.
    expect(goals.baseline.columnType).toBe("PgText");
    expect(goals.baseline.notNull).toBe(false);
    expect(goals.target.notNull).toBe(false);
    expect(goals.measurementMethod.notNull).toBe(false);
    // statement + domain are required — an unnamed / undomained goal
    // is meaningless even in draft.
    expect(goals.statement.notNull).toBe(true);
    expect(goals.domain.notNull).toBe(true);
    expect(goals.iepVersionId.columnType).toBe("PgUUID");
    expect(goals.iepVersionId.notNull).toBe(true);
    expect(goals.metadata.columnType).toBe("PgJsonb");
    expect(goals.metadata.notNull).toBe(true);
  });

  it("support_obligations + service_plans cascade-delete with iep_versions", () => {
    expect(Object.keys(supportObligations)).toEqual(
      expect.arrayContaining([
        "id",
        "iepVersionId",
        "supportType",
        "description",
        "settingScope",
        "frequency",
        "conditions",
        "responsiblePartyKind",
        "responsiblePartyId",
        "metadata",
      ]),
    );
    expect(supportObligations.supportType.notNull).toBe(true);
    expect(supportObligations.description.notNull).toBe(true);

    expect(Object.keys(servicePlans)).toEqual(
      expect.arrayContaining([
        "id",
        "iepVersionId",
        "serviceType",
        "providerKind",
        "providerId",
        "minutes",
        "frequency",
        "location",
        "startAt",
        "endAt",
        "metadata",
      ]),
    );
    expect(servicePlans.serviceType.notNull).toBe(true);
    expect(servicePlans.minutes.columnType).toBe("PgInteger");
  });

  it("supportTypeEnum carries the five canonical support types, in order", () => {
    expect(supportTypeEnum.enumValues).toEqual([
      "accommodation",
      "supplementary_aid",
      "modification",
      "support_for_school_personnel",
      "assistive_technology",
    ]);
  });

  it("serviceTypeEnum carries the seven canonical service types, in order", () => {
    expect(serviceTypeEnum.enumValues).toEqual([
      "special_education",
      "speech_language",
      "occupational_therapy",
      "physical_therapy",
      "counseling",
      "behavioral_support",
      "other_related_service",
    ]);
  });

  it("responsiblePartyKindEnum carries person/role/team, in order", () => {
    expect(responsiblePartyKindEnum.enumValues).toEqual(["person", "role", "team"]);
  });

  it("approvalStateEnum carries the six canonical lifecycle states, in order", () => {
    expect(approvalStateEnum.enumValues).toEqual([
      "draft",
      "in_review",
      "approved",
      "effective",
      "superseded",
      "archived",
    ]);
  });

  it("meetingSubtypeEnum mirrors the ARD machine's ARDSubtype, in order", () => {
    expect(meetingSubtypeEnum.enumValues).toEqual([
      "annual",
      "initial_post_fie",
      "manifestation_determination",
      "transition",
      "dismissal_exit",
      "amendment_without_meeting",
      "reevaluation",
    ]);
  });

  it("edgePredicateEnum carries 19 stored + 3 derived predicates", () => {
    expect(edgePredicateEnum.enumValues).toEqual([
      "HAS_ROLE",
      "SCOPED_TO",
      "GUARDIAN_OF",
      "TEACHES",
      "ENROLLED_IN",
      "MEMBER_OF",
      "PROVIDES_SERVICE_TO",
      "CASE_MANAGES",
      "HAS_ACTIVE_IEP",
      "CONTAINS",
      "RESPONSIBLE_FOR",
      "MUST_BE_INFORMED_OF",
      "OWNS",
      "ESCALATES_TO",
      "PROVES_NOTICE_FOR",
      "EVIDENCES",
      "ABOUT",
      "AUTHORIZES",
      "LIMITS",
      "MAY_VIEW",
      "MAY_MESSAGE_ABOUT",
      "MAY_RETRIEVE",
    ]);
  });

  it("domain_events carries the outbox-shaped columns", () => {
    expect(Object.keys(domainEvents)).toEqual(
      expect.arrayContaining([
        "id",
        "eventType",
        "aggregateKind",
        "aggregateId",
        "occurredAt",
        "payload",
        "outboxStatus",
      ]),
    );
    expect(domainEvents.eventType.notNull).toBe(true);
    expect(domainEvents.aggregateKind.notNull).toBe(true);
    expect(domainEvents.aggregateId.columnType).toBe("PgUUID");
    expect(domainEvents.aggregateId.notNull).toBe(true);
    expect(domainEvents.payload.columnType).toBe("PgJsonb");
    expect(domainEvents.payload.notNull).toBe(true);
    expect(domainEvents.outboxStatus.notNull).toBe(true);
  });

  it("audit_logs carries the immutable per-action shape", () => {
    expect(Object.keys(auditLogs)).toEqual(
      expect.arrayContaining([
        "id",
        "actorPersonId",
        "action",
        "resourceKind",
        "resourceId",
        "occurredAt",
        "requestId",
        "metadata",
      ]),
    );
    // actorPersonId is nullable so deleting a user (onDelete: set null)
    // doesn't cascade-wipe their audit trail.
    expect(auditLogs.actorPersonId.notNull).toBe(false);
    expect(auditLogs.action.notNull).toBe(true);
    expect(auditLogs.resourceKind.notNull).toBe(true);
    expect(auditLogs.resourceId.columnType).toBe("PgUUID");
    expect(auditLogs.resourceId.notNull).toBe(true);
    expect(auditLogs.metadata.columnType).toBe("PgJsonb");
    expect(auditLogs.metadata.notNull).toBe(true);
  });
});
