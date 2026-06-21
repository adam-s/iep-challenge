import { describe, expect, it } from "vitest";
import { runArdPrepChecks, passingCount, type ArdPrepInput } from "./prep-checks";
import type { RequiredRole, ParticipantLike } from "./required-roles";

const ANNUAL_REQUIRED_ROLES: RequiredRole[] = [
  { kind: "lea_representative", rationale: "§300.321(a)(4)" },
  { kind: "special_ed_teacher", rationale: "§300.321(a)(3)" },
  { kind: "parent", rationale: "§300.321(a)(1)" },
  { kind: "gen_ed_teacher", rationale: "§300.321(a)(2)" },
];

function input(overrides: Partial<ArdPrepInput> = {}): ArdPrepInput {
  return {
    subtype: "annual",
    scheduledAt: new Date("2026-06-01T15:00:00Z"),
    noticeSentAt: null,
    participants: [],
    specialFactorsConsidered: {},
    parentLanguage: "en",
    parentPersonIds: ["parent-1"],
    requiredRoles: ANNUAL_REQUIRED_ROLES,
    ...overrides,
  };
}

function participant(
  personId: string,
  role: ParticipantLike["resolvedRoleKind"],
  overrides: Partial<ParticipantLike> = {},
): ParticipantLike {
  return {
    personId,
    displayName: personId,
    resolvedRoleKind: role,
    ...overrides,
  };
}

describe("runArdPrepChecks (annual)", () => {
  it("emits one check per required role + notice + special factors", () => {
    const checks = runArdPrepChecks(input());
    // 4 required roles + notice + special_factors = 6
    expect(checks.length).toBe(6);
    expect(passingCount(checks)).toBe(0);
  });

  it("counts notice sent ≥5 school days ahead as passing", () => {
    const noticeAt = new Date("2026-05-12T09:00:00Z");
    const meeting = new Date("2026-05-26T15:00:00Z");
    const checks = runArdPrepChecks(
      input({ noticeSentAt: noticeAt, scheduledAt: meeting }),
    );
    expect(checks.find((c) => c.key === "notice_sent")?.passing).toBe(true);
  });

  it("flags notice sent < 5 school days ahead", () => {
    const noticeAt = new Date("2026-05-30T09:00:00Z");
    const meeting = new Date("2026-06-01T15:00:00Z"); // Mon — 1 school day later
    const checks = runArdPrepChecks(
      input({ noticeSentAt: noticeAt, scheduledAt: meeting }),
    );
    const notice = checks.find((c) => c.key === "notice_sent");
    expect(notice?.passing).toBe(false);
    expect(notice?.detail).toMatch(/≥5/);
  });

  it("requires a parent on the team (against the legal-party id list)", () => {
    const yes = runArdPrepChecks(
      input({ participants: [participant("parent-1", null)] }),
    );
    expect(yes.find((c) => c.key === "parent")?.passing).toBe(true);

    const no = runArdPrepChecks(
      input({ participants: [participant("teacher-1", "special_ed_teacher")] }),
    );
    expect(no.find((c) => c.key === "parent")?.passing).toBe(false);
  });

  it("marks a role 'present' when a participant has the resolved role", () => {
    const checks = runArdPrepChecks(
      input({
        participants: [participant("p1", "gen_ed_teacher")],
      }),
    );
    const genEd = checks.find((c) => c.key === "gen_ed_teacher");
    expect(genEd?.passing).toBe(true);
    expect(genEd?.detail).toMatch(/Present/);
  });

  it("marks a role 'excused with input' when the participant is excused", () => {
    const checks = runArdPrepChecks(
      input({
        participants: [
          participant("p1", "gen_ed_teacher", {
            excusedAt: "2026-05-12T10:00:00Z",
            excusedInputProvided: true,
          }),
        ],
      }),
    );
    const genEd = checks.find((c) => c.key === "gen_ed_teacher");
    expect(genEd?.passing).toBe(true);
    expect(genEd?.detail).toMatch(/Excused with written input/);
  });

  it("adds a Spanish-routing check when parent language is es", () => {
    const checks = runArdPrepChecks(input({ parentLanguage: "es" }));
    expect(checks.some((c) => c.key === "spanish_routing")).toBe(true);
  });

  it("only emits role rows for the required-roles list", () => {
    // Smaller required-role set: no gen-ed teacher (student not in gen-ed).
    const trimmed: RequiredRole[] = ANNUAL_REQUIRED_ROLES.filter(
      (r) => r.kind !== "gen_ed_teacher",
    );
    const checks = runArdPrepChecks(input({ requiredRoles: trimmed }));
    expect(checks.find((c) => c.key === "gen_ed_teacher")).toBeUndefined();
  });
});
