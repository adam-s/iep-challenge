// Unit test of the pure personIntake module (component-logic-separation.md):
// the validators + slug/id builders AddPersonForm used to inline are now
// testable without React or a server.
import { describe, expect, it } from "vitest";
import {
  defaultRoleForKind,
  familyError,
  guardianNameError,
  newPartyId,
  newStudentId,
  slugify,
  staffEdgeKindFor,
  staffError,
  studentOnlyError,
  transferInError,
} from "./personIntake.js";

describe("personIntake.slugify", () => {
  it("lowercases, dashes, and trims to a clean slug", () => {
    expect(slugify("  Lena Ahmed!! ")).toBe("lena-ahmed");
    expect(slugify("Tahlia   Ahmed")).toBe("tahlia-ahmed");
  });
  it("returns empty when there is no alphanumeric content", () => {
    expect(slugify("!!! ")).toBe("");
    expect(slugify("   ")).toBe("");
  });
});

describe("personIntake id builders", () => {
  it("newStudentId is matter-prefixed and slugged", () => {
    expect(newStudentId("Tahlia Ahmed")).toMatch(/^matter-tahlia-ahmed-[a-z0-9]+$/);
  });
  it("newPartyId is slug + suffix", () => {
    expect(newPartyId("Lena Ahmed")).toMatch(/^lena-ahmed-[a-z0-9]+$/);
  });
});

describe("personIntake.familyError", () => {
  it("requires both parent and student names", () => {
    expect(familyError("", "Tahlia")).toBe(
      "Parent or guardian name is required.",
    );
    expect(familyError("Lena", "")).toBe("Student name is required.");
  });
  it("rejects names with no alphanumerics", () => {
    expect(familyError("!!!", "Tahlia")).toContain("at least one letter");
  });
  it("passes a well-formed pair", () => {
    expect(familyError("Lena Ahmed", "Tahlia Ahmed")).toBeNull();
  });
});

describe("personIntake.transferInError", () => {
  it("layers prior-district + iep-date on top of the family checks", () => {
    expect(transferInError("Lena", "Tahlia", "", "2025-01-01")).toBe(
      "Prior district name is required.",
    );
    expect(transferInError("Lena", "Tahlia", "Maple USD", "")).toBe(
      "Date of the prior IEP is required.",
    );
    expect(
      transferInError("Lena", "Tahlia", "Maple USD", "2025-01-01"),
    ).toBeNull();
  });
});

describe("personIntake single-field validators", () => {
  it("studentOnlyError + staffError + guardianNameError require a name", () => {
    expect(studentOnlyError("")).toBe("Student name is required.");
    expect(staffError("")).toBe("Name is required.");
    expect(guardianNameError("")).toBe("Parent or guardian name is required.");
    expect(studentOnlyError("Tahlia")).toBeNull();
    expect(staffError("Jordan Park")).toBeNull();
    expect(guardianNameError("Reza Ahmed")).toBeNull();
  });
});

describe("personIntake role + edge maps", () => {
  it("defaultRoleForKind covers every persona kind", () => {
    expect(defaultRoleForKind("case_manager")).toBe("Case Manager");
    expect(defaultRoleForKind("family")).toBe("Parent");
    expect(defaultRoleForKind("evaluator")).toBe("Evaluator");
  });
  it("staffEdgeKindFor maps only CM + teachers to an edge", () => {
    expect(staffEdgeKindFor("case_manager")).toBe("case_manager");
    expect(staffEdgeKindFor("special_ed_teacher")).toBe("teacher");
    expect(staffEdgeKindFor("gen_ed_teacher")).toBe("teacher");
    expect(staffEdgeKindFor("evaluator")).toBeNull();
    expect(staffEdgeKindFor("administrator")).toBeNull();
  });
});
