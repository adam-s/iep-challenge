import { describe, expect, it } from "vitest";
import type { GraphEdge } from "../../rights/types";
import { listParticipantCandidates } from "./participant-candidates";

function edge(
  predicate: GraphEdge["predicate"],
  subjectKind: GraphEdge["subjectKind"],
  subjectId: string,
  objectKind: GraphEdge["objectKind"],
  objectId: string,
): GraphEdge {
  return {
    id: `${predicate}:${subjectId}:${objectId}`,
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

const STUDENT = "stu-1";
const PARENT_A = "p-parent-a";
const PARENT_B = "p-parent-b";
const CASE_MGR = "p-case";
const TEACHER_1 = "p-teach1";
const TEACHER_2 = "p-teach2";
const SECTION_A = "sec-a";
const SECTION_B = "sec-b";

const EDGES: GraphEdge[] = [
  edge("GUARDIAN_OF", "person", PARENT_A, "student", STUDENT),
  edge("GUARDIAN_OF", "person", PARENT_B, "student", STUDENT),
  edge("CASE_MANAGES", "person", CASE_MGR, "student", STUDENT),
  edge("ENROLLED_IN", "student", STUDENT, "section", SECTION_A),
  edge("ENROLLED_IN", "student", STUDENT, "section", SECTION_B),
  edge("TEACHES", "person", TEACHER_1, "section", SECTION_A),
  edge("TEACHES", "person", TEACHER_2, "section", SECTION_B),
];

describe("listParticipantCandidates", () => {
  it("returns both parents for the parent role via GUARDIAN_OF", () => {
    const out = listParticipantCandidates(EDGES, STUDENT, ["parent"]);
    const parents = out.get("parent")?.map((c) => c.userId).sort();
    expect(parents).toEqual([PARENT_A, PARENT_B]);
  });

  it("returns the case manager for special_ed_teacher via CASE_MANAGES", () => {
    const out = listParticipantCandidates(EDGES, STUDENT, [
      "special_ed_teacher",
    ]);
    expect(out.get("special_ed_teacher")).toEqual([{ userId: CASE_MGR }]);
  });

  it("walks student → section → teacher for gen_ed_teacher (deduped)", () => {
    const out = listParticipantCandidates(EDGES, STUDENT, ["gen_ed_teacher"]);
    const teachers = out
      .get("gen_ed_teacher")
      ?.map((c) => c.userId)
      .sort();
    expect(teachers).toEqual([TEACHER_1, TEACHER_2]);
  });

  it("returns an empty list for roles without a graph hint (lea_representative)", () => {
    const out = listParticipantCandidates(EDGES, STUDENT, [
      "lea_representative",
    ]);
    expect(out.get("lea_representative")).toEqual([]);
  });

  it("returns an empty list when the student has no relevant edges", () => {
    const out = listParticipantCandidates(EDGES, "stu-not-here", [
      "parent",
      "gen_ed_teacher",
    ]);
    expect(out.get("parent")).toEqual([]);
    expect(out.get("gen_ed_teacher")).toEqual([]);
  });

  it("returns multiple roles at once when asked", () => {
    const out = listParticipantCandidates(EDGES, STUDENT, [
      "parent",
      "special_ed_teacher",
      "gen_ed_teacher",
    ]);
    expect(out.size).toBe(3);
    expect(out.get("parent")?.length).toBe(2);
    expect(out.get("special_ed_teacher")?.length).toBe(1);
    expect(out.get("gen_ed_teacher")?.length).toBe(2);
  });
});
