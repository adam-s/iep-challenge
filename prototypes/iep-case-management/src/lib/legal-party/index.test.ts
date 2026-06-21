import { describe, expect, it } from "vitest";
import type { GraphEdge } from "@/types/graph";
import {
  decisionMakingParty,
  type LegalPartyEdge,
  type LegalPartyMetadata,
  rankLegalParties,
  resolveLegalParties,
  validateAdultStudentTransition,
  validateSurrogateAppointment,
} from "./index";

function makeEdge(
  subjectId: string,
  objectId: string,
  metadata: LegalPartyMetadata,
  overrides: Partial<GraphEdge> = {},
): LegalPartyEdge {
  return {
    id: `IS_LEGAL_PARTY_FOR:${subjectId}->${objectId}`,
    predicate: "IS_LEGAL_PARTY_FOR",
    subjectKind: "person",
    subjectId,
    objectKind: "student",
    objectId,
    derived: false,
    sourceBasis: "manual",
    ...overrides,
    // @ts-expect-error — metadata is not on GraphEdge yet; the runtime row
    // carries it through. legal-party helpers tolerate this.
    metadata,
  } as LegalPartyEdge;
}

const STUDENT = "s-1";
const PARENT_BIO = "p-bio";
const PARENT_SURROGATE = "p-surr";
const STUDENT_ADULT = "p-adult";

describe("resolveLegalParties", () => {
  it("returns active legal-party edges for a student at asOf", () => {
    const edges: GraphEdge[] = [
      makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" }),
      makeEdge(PARENT_SURROGATE, "s-other", { partyType: "surrogate_parent" }),
    ];
    const parties = resolveLegalParties(STUDENT, edges);
    expect(parties.length).toBe(1);
    expect(parties[0].subjectId).toBe(PARENT_BIO);
  });

  it("filters out edges that ended before asOf", () => {
    const edges: GraphEdge[] = [
      makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" }, {
        endAt: "2025-01-01T00:00:00Z",
      }),
    ];
    const parties = resolveLegalParties(STUDENT, edges, new Date("2026-01-01"));
    expect(parties.length).toBe(0);
  });
});

describe("validateSurrogateAppointment", () => {
  it("accepts a fully populated §300.519 metadata block", () => {
    const e = makeEdge(PARENT_SURROGATE, STUDENT, {
      partyType: "surrogate_parent",
      surrogate: {
        trigger: "ward_of_state",
        appointedAt: "2025-09-01",
        appointedBy: "p-admin",
        selectionCriteria: {
          notLeaEmployee: true,
          noPersonalOrProfessionalConflict: true,
          hasKnowledgeAndSkills: true,
          notLeaContractor: true,
        },
      },
    });
    expect(validateSurrogateAppointment(e)).toEqual({ ok: true });
  });

  it("rejects when partyType is not surrogate_parent", () => {
    const e = makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" });
    expect(validateSurrogateAppointment(e).ok).toBe(false);
  });

  it("rejects when a selection-criterion prong is false", () => {
    const e = makeEdge(PARENT_SURROGATE, STUDENT, {
      partyType: "surrogate_parent",
      surrogate: {
        trigger: "ward_of_state",
        appointedAt: "2025-09-01",
        appointedBy: "p-admin",
        selectionCriteria: {
          notLeaEmployee: false,
          noPersonalOrProfessionalConflict: true,
          hasKnowledgeAndSkills: true,
          notLeaContractor: true,
        },
      },
    });
    const r = validateSurrogateAppointment(e);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/LEA employee/);
  });

  it("rejects when surrogate metadata block is missing entirely", () => {
    const e = makeEdge(PARENT_SURROGATE, STUDENT, { partyType: "surrogate_parent" });
    expect(validateSurrogateAppointment(e).ok).toBe(false);
  });
});

describe("validateAdultStudentTransition", () => {
  it("accepts a fully populated §300.520 metadata block", () => {
    const e = makeEdge(STUDENT_ADULT, STUDENT, {
      partyType: "self_adult_student",
      adultStudent: {
        rightsTransferredAt: "2026-03-01",
        noticeProvidedToBothAt: "2026-02-15",
      },
    });
    expect(validateAdultStudentTransition(e)).toEqual({ ok: true });
  });

  it("rejects when dual-notice was not delivered", () => {
    const e = makeEdge(STUDENT_ADULT, STUDENT, {
      partyType: "self_adult_student",
      adultStudent: {
        rightsTransferredAt: "2026-03-01",
        noticeProvidedToBothAt: "",
      },
    });
    expect(validateAdultStudentTransition(e).ok).toBe(false);
  });
});

describe("decisionMakingParty", () => {
  it("returns the self_adult_student edge when present, even alongside parents", () => {
    const parent = makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" });
    const adult = makeEdge(STUDENT_ADULT, STUDENT, {
      partyType: "self_adult_student",
      adultStudent: {
        rightsTransferredAt: "2026-03-01",
        noticeProvidedToBothAt: "2026-02-15",
      },
    });
    expect(decisionMakingParty([parent, adult])).toBe(adult);
  });

  it("falls back to ranking when no adult-student edge exists", () => {
    const parent = makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" });
    const guardian = makeEdge("p-guardian", STUDENT, { partyType: "guardian" });
    expect(decisionMakingParty([parent, guardian])).toBe(guardian);
  });

  it("returns null when no parties", () => {
    expect(decisionMakingParty([])).toBeNull();
  });
});

describe("rankLegalParties", () => {
  it("orders self_adult_student > guardian > surrogate > biological_parent", () => {
    const parent = makeEdge(PARENT_BIO, STUDENT, { partyType: "biological_parent" });
    const guardian = makeEdge("p-guardian", STUDENT, { partyType: "guardian" });
    const surrogate = makeEdge(PARENT_SURROGATE, STUDENT, {
      partyType: "surrogate_parent",
    });
    const adult = makeEdge(STUDENT_ADULT, STUDENT, { partyType: "self_adult_student" });
    const ranked = rankLegalParties([parent, surrogate, adult, guardian]);
    expect(ranked.map((e) => e.subjectId)).toEqual([
      STUDENT_ADULT,
      "p-guardian",
      PARENT_SURROGATE,
      PARENT_BIO,
    ]);
  });
});
