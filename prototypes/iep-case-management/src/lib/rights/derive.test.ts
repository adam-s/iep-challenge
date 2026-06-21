import { describe, expect, it } from "vitest";
import type { ActingPersona, GraphEdge } from "@/types/graph";
import {
  canSeeIepVersion,
  canSeeStudent,
  deriveVisibility,
  filterVisibleEdges,
} from "./derive";

const TENANT_PERSONS = {
  teacherLee: "p-lee",
  caseManagerPatel: "p-patel",
  specialistRivera: "p-rivera",
  parentA: "p-parentA",
  parentB: "p-parentB",
  admin: "p-admin",
};

const STUDENTS = {
  adam: "s-adam",
  bella: "s-bella",
  cory: "s-cory",
};

const SECTIONS = {
  ela3a: "sec-ela3a",
  mth3a: "sec-mth3a",
};

const IEPV = {
  adamV1: "iv-adam-v1",
  bellaV1: "iv-bella-v1",
  coryV1: "iv-cory-v1",
};

const SUPPORTS = {
  adamExtTime: "sup-adam-extTime",
};

const SERVICES = {
  bellaSlp: "svc-bella-slp",
};

function edge(
  predicate: GraphEdge["predicate"],
  subjectKind: GraphEdge["subjectKind"],
  subjectId: string,
  objectKind: GraphEdge["objectKind"],
  objectId: string,
  extra: Partial<GraphEdge> = {},
): GraphEdge {
  return {
    id: `${predicate}:${subjectId}->${objectId}`,
    predicate,
    subjectKind,
    subjectId,
    objectKind,
    objectId,
    derived: false,
    sourceBasis: "manual",
    ...extra,
  };
}

const FIXTURE_EDGES: GraphEdge[] = [
  // Adam, Bella, Cory enrolled in ELA-3A; Lee teaches it.
  edge("TEACHES", "person", TENANT_PERSONS.teacherLee, "section", SECTIONS.ela3a),
  edge("TEACHES", "person", TENANT_PERSONS.teacherLee, "section", SECTIONS.mth3a),
  edge("ENROLLED_IN", "student", STUDENTS.adam, "section", SECTIONS.ela3a),
  edge("ENROLLED_IN", "student", STUDENTS.bella, "section", SECTIONS.ela3a),
  edge("ENROLLED_IN", "student", STUDENTS.cory, "section", SECTIONS.mth3a),

  // Patel case-manages Adam and Bella but not Cory.
  edge("CASE_MANAGES", "person", TENANT_PERSONS.caseManagerPatel, "student", STUDENTS.adam),
  edge("CASE_MANAGES", "person", TENANT_PERSONS.caseManagerPatel, "student", STUDENTS.bella),

  // Rivera (SLP) services Bella only.
  edge("PROVIDES_SERVICE_TO", "person", TENANT_PERSONS.specialistRivera, "student", STUDENTS.bella),

  // Active IEPs.
  edge("HAS_ACTIVE_IEP", "student", STUDENTS.adam, "iep_version", IEPV.adamV1),
  edge("HAS_ACTIVE_IEP", "student", STUDENTS.bella, "iep_version", IEPV.bellaV1),
  edge("HAS_ACTIVE_IEP", "student", STUDENTS.cory, "iep_version", IEPV.coryV1),

  // CONTAINS chain so RESPONSIBLE_FOR can reach iep_version.
  edge("CONTAINS", "iep_version", IEPV.adamV1, "support", SUPPORTS.adamExtTime),
  edge("CONTAINS", "iep_version", IEPV.bellaV1, "service_plan", SERVICES.bellaSlp),

  // Lee responsible for Adam's extended-time accommodation; Rivera responsible for Bella's SLP service.
  edge("RESPONSIBLE_FOR", "person", TENANT_PERSONS.teacherLee, "support", SUPPORTS.adamExtTime),
  edge("RESPONSIBLE_FOR", "person", TENANT_PERSONS.specialistRivera, "service_plan", SERVICES.bellaSlp),

  // Guardian links — Parent A is Adam's, Parent B is Bella's.
  edge("IS_LEGAL_PARTY_FOR", "person", TENANT_PERSONS.parentA, "student", STUDENTS.adam),
  edge("IS_LEGAL_PARTY_FOR", "person", TENANT_PERSONS.parentB, "student", STUDENTS.bella),
];

const teacherPersona: ActingPersona = {
  personId: TENANT_PERSONS.teacherLee,
  displayName: "Ms. Lee",
  kind: "gen_ed_teacher",
};

const caseManagerPersona: ActingPersona = {
  personId: TENANT_PERSONS.caseManagerPatel,
  displayName: "Mr. Patel",
  kind: "case_manager",
};

const specialistPersona: ActingPersona = {
  personId: TENANT_PERSONS.specialistRivera,
  displayName: "Ms. Rivera",
  kind: "related_service_provider",
};

const parentAPersona: ActingPersona = {
  personId: TENANT_PERSONS.parentA,
  displayName: "Parent A",
  kind: "family",
};

const adminPersona: ActingPersona = {
  personId: TENANT_PERSONS.admin,
  displayName: "Dr. Singh",
  kind: "administrator",
};

const spedTeacherPersona: ActingPersona = {
  personId: TENANT_PERSONS.caseManagerPatel,
  displayName: "Mr. Patel (SPED)",
  kind: "special_ed_teacher",
};

const evaluatorPersona: ActingPersona = {
  personId: "p-evaluator",
  displayName: "Dr. Kim",
  kind: "evaluator",
};

describe("deriveVisibility", () => {
  it("teacher sees students enrolled in their sections", () => {
    const scope = deriveVisibility(teacherPersona, FIXTURE_EDGES);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(true);
    expect(scope.sectionIds.has(SECTIONS.ela3a)).toBe(true);
    expect(scope.sectionIds.has(SECTIONS.mth3a)).toBe(true);
  });

  it("teacher sees IEP versions of those students", () => {
    expect(canSeeIepVersion(teacherPersona, FIXTURE_EDGES, IEPV.adamV1)).toBe(true);
    expect(canSeeIepVersion(teacherPersona, FIXTURE_EDGES, IEPV.bellaV1)).toBe(true);
  });

  it("case manager sees only students they case-manage", () => {
    const scope = deriveVisibility(caseManagerPersona, FIXTURE_EDGES);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(false);
  });

  it("specialist sees only students they provide service to (plus those they're RESPONSIBLE_FOR)", () => {
    const scope = deriveVisibility(specialistPersona, FIXTURE_EDGES);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(false);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(false);
  });

  it("guardian sees only their own child", () => {
    const scope = deriveVisibility(parentAPersona, FIXTURE_EDGES);
    expect(scope.studentIds.size).toBe(1);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(false);
  });

  it("special_ed_teacher sees CASE_MANAGES students AND students in TEACHES sections", () => {
    const scope = deriveVisibility(spedTeacherPersona, FIXTURE_EDGES);
    // Patel case-manages Adam + Bella; assume in this fixture no TEACHES edges
    // for Patel, so scope == case-managed students.
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(false);
  });

  it("evaluator sees only students they are RESPONSIBLE_FOR (evaluation assignment)", () => {
    const evaluationEdge = edge(
      "RESPONSIBLE_FOR",
      "person",
      evaluatorPersona.personId,
      "student",
      STUDENTS.cory,
    );
    const scope = deriveVisibility(evaluatorPersona, [...FIXTURE_EDGES, evaluationEdge]);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(false);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(false);
  });

  it("administrator sees all students", () => {
    const scope = deriveVisibility(adminPersona, FIXTURE_EDGES);
    expect(scope.studentIds.has(STUDENTS.adam)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.bella)).toBe(true);
    expect(scope.studentIds.has(STUDENTS.cory)).toBe(true);
  });
});

describe("canSeeStudent", () => {
  it("returns true / false correctly per persona", () => {
    expect(canSeeStudent(parentAPersona, FIXTURE_EDGES, STUDENTS.adam)).toBe(true);
    expect(canSeeStudent(parentAPersona, FIXTURE_EDGES, STUDENTS.bella)).toBe(false);
    expect(canSeeStudent(caseManagerPersona, FIXTURE_EDGES, STUDENTS.cory)).toBe(false);
    expect(canSeeStudent(adminPersona, FIXTURE_EDGES, STUDENTS.cory)).toBe(true);
  });
});

describe("filterVisibleEdges", () => {
  it("admin sees every edge", () => {
    expect(filterVisibleEdges(adminPersona, FIXTURE_EDGES).length).toBe(
      FIXTURE_EDGES.length,
    );
  });

  it("guardian sees only edges touching their child", () => {
    const filtered = filterVisibleEdges(parentAPersona, FIXTURE_EDGES);
    for (const e of filtered) {
      const touchesAdam =
        (e.subjectKind === "student" && e.subjectId === STUDENTS.adam) ||
        (e.objectKind === "student" && e.objectId === STUDENTS.adam) ||
        (e.subjectKind === "iep_version" && e.subjectId === IEPV.adamV1) ||
        (e.objectKind === "iep_version" && e.objectId === IEPV.adamV1) ||
        (e.subjectKind === "person" && e.subjectId === parentAPersona.personId) ||
        (e.objectKind === "person" && e.objectId === parentAPersona.personId);
      expect(touchesAdam).toBe(true);
    }
  });

  it("teacher sees TEACHES + ENROLLED_IN edges for their sections", () => {
    const filtered = filterVisibleEdges(teacherPersona, FIXTURE_EDGES);
    const teaches = filtered.filter((e) => e.predicate === "TEACHES");
    expect(teaches.length).toBe(2);
  });
});
