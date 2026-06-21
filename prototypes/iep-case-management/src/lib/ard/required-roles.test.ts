import { describe, expect, it } from "vitest";
import {
  requiredRolesForArd,
  roleStatus,
  type ParticipantLike,
  type RoleKind,
} from "./required-roles";

function kinds(roles: { kind: RoleKind }[]): RoleKind[] {
  return roles.map((r) => r.kind);
}

describe("requiredRolesForArd", () => {
  it("always requires LEA rep + SPED teacher + parent", () => {
    const r = requiredRolesForArd({
      studentAgeAtMeeting: 8,
      meetingSubtype: "annual",
      hasGenEdEnrollment: false,
      discussingNewEvaluationData: false,
    });
    expect(kinds(r)).toContain("lea_representative");
    expect(kinds(r)).toContain("special_ed_teacher");
    expect(kinds(r)).toContain("parent");
  });

  it("requires gen-ed teacher when student has gen-ed enrollment", () => {
    const without = requiredRolesForArd({
      studentAgeAtMeeting: 10,
      meetingSubtype: "annual",
      hasGenEdEnrollment: false,
      discussingNewEvaluationData: false,
    });
    const withEnrollment = requiredRolesForArd({
      studentAgeAtMeeting: 10,
      meetingSubtype: "annual",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: false,
    });
    expect(kinds(without)).not.toContain("gen_ed_teacher");
    expect(kinds(withEnrollment)).toContain("gen_ed_teacher");
  });

  it("requires evaluator on subtype 'initial_post_fie'", () => {
    const r = requiredRolesForArd({
      studentAgeAtMeeting: 7,
      meetingSubtype: "initial_post_fie",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: false,
    });
    expect(kinds(r)).toContain("evaluator");
  });

  it("requires evaluator on subtype 'reevaluation'", () => {
    const r = requiredRolesForArd({
      studentAgeAtMeeting: 11,
      meetingSubtype: "reevaluation",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: false,
    });
    expect(kinds(r)).toContain("evaluator");
  });

  it("requires evaluator when discussingNewEvaluationData is set, even on annual", () => {
    const r = requiredRolesForArd({
      studentAgeAtMeeting: 11,
      meetingSubtype: "annual",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: true,
    });
    expect(kinds(r)).toContain("evaluator");
  });

  it("requires transition designee at age 14 (Texas floor)", () => {
    const r13 = requiredRolesForArd({
      studentAgeAtMeeting: 13,
      meetingSubtype: "annual",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: false,
    });
    const r14 = requiredRolesForArd({
      studentAgeAtMeeting: 14,
      meetingSubtype: "annual",
      hasGenEdEnrollment: true,
      discussingNewEvaluationData: false,
    });
    expect(kinds(r13)).not.toContain("transition_designee");
    expect(kinds(r14)).toContain("transition_designee");
  });
});

describe("roleStatus", () => {
  const participants: ParticipantLike[] = [
    { personId: "p1", displayName: "Ms. Robinson", resolvedRoleKind: "special_ed_teacher" },
    { personId: "p2", displayName: "Mr. Brooks", resolvedRoleKind: "lea_representative" },
  ];

  it("reports 'present' when a participant has the required role and is not excused", () => {
    const r = roleStatus("special_ed_teacher", participants);
    expect(r.status).toBe("present");
    expect(r.fillerName).toBe("Ms. Robinson");
  });

  it("reports 'missing' when no participant fills the role", () => {
    expect(roleStatus("gen_ed_teacher", participants).status).toBe("missing");
  });

  it("reports 'excused_with_input' when participant is excused with written input on file", () => {
    const r = roleStatus("special_ed_teacher", [
      {
        personId: "p1",
        displayName: "Ms. Robinson",
        resolvedRoleKind: "special_ed_teacher",
        excusedAt: "2026-05-12T10:00:00.000Z",
        excusedInputProvided: true,
      },
    ]);
    expect(r.status).toBe("excused_with_input");
    expect(r.fillerName).toBe("Ms. Robinson");
  });

  it("does NOT count excusal without written input as covered", () => {
    const r = roleStatus("special_ed_teacher", [
      {
        personId: "p1",
        resolvedRoleKind: "special_ed_teacher",
        excusedAt: "2026-05-12T10:00:00.000Z",
        excusedInputProvided: false,
      },
    ]);
    expect(r.status).toBe("missing");
  });
});
