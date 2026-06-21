import { describe, expect, it } from "vitest";
import {
  requires504Workflow,
  requiresIepWorkflow,
  requiresPreEligibilityProtection,
  safeguardsBundleFor,
  studentWorkflowSurface,
} from "./index";

describe("requiresIepWorkflow", () => {
  it("true for IDEA and dual", () => {
    expect(requiresIepWorkflow({ eligibilityType: "idea", suspectedDisabilityFlag: false })).toBe(true);
    expect(
      requiresIepWorkflow({
        eligibilityType: "section_504_dual_with_idea",
        suspectedDisabilityFlag: false,
      }),
    ).toBe(true);
  });

  it("false for §504-only and child-find", () => {
    expect(requiresIepWorkflow({ eligibilityType: "section_504", suspectedDisabilityFlag: false })).toBe(false);
    expect(
      requiresIepWorkflow({
        eligibilityType: "child_find_in_progress",
        suspectedDisabilityFlag: false,
      }),
    ).toBe(false);
  });
});

describe("requires504Workflow", () => {
  it("true for §504 and dual", () => {
    expect(requires504Workflow({ eligibilityType: "section_504", suspectedDisabilityFlag: false })).toBe(true);
    expect(
      requires504Workflow({
        eligibilityType: "section_504_dual_with_idea",
        suspectedDisabilityFlag: false,
      }),
    ).toBe(true);
  });

  it("false for IDEA-only and child-find", () => {
    expect(requires504Workflow({ eligibilityType: "idea", suspectedDisabilityFlag: false })).toBe(false);
  });
});

describe("requiresPreEligibilityProtection", () => {
  it("true for suspected-disability student not yet IDEA-eligible", () => {
    expect(
      requiresPreEligibilityProtection({
        eligibilityType: "section_504",
        suspectedDisabilityFlag: true,
      }),
    ).toBe(true);
  });

  it("true for any child-find-in-progress student", () => {
    expect(
      requiresPreEligibilityProtection({
        eligibilityType: "child_find_in_progress",
        suspectedDisabilityFlag: false,
      }),
    ).toBe(true);
  });

  it("false once IDEA workflow is active (full protections already)", () => {
    expect(
      requiresPreEligibilityProtection({
        eligibilityType: "idea",
        suspectedDisabilityFlag: true,
      }),
    ).toBe(false);
  });
});

describe("studentWorkflowSurface", () => {
  it("routes to correct surface", () => {
    expect(
      studentWorkflowSurface({ eligibilityType: "idea", suspectedDisabilityFlag: false }),
    ).toBe("iep");
    expect(
      studentWorkflowSurface({ eligibilityType: "section_504", suspectedDisabilityFlag: false }),
    ).toBe("section_504");
    expect(
      studentWorkflowSurface({
        eligibilityType: "section_504_dual_with_idea",
        suspectedDisabilityFlag: false,
      }),
    ).toBe("iep_and_section_504");
    expect(
      studentWorkflowSurface({
        eligibilityType: "child_find_in_progress",
        suspectedDisabilityFlag: false,
      }),
    ).toBe("child_find");
  });
});

describe("safeguardsBundleFor", () => {
  it("IDEA bundle for IEP students", () => {
    expect(safeguardsBundleFor({ eligibilityType: "idea", suspectedDisabilityFlag: false })).toBe(
      "idea_part_b",
    );
  });
  it("IDEA pre-eligibility bundle for suspected-disability §504 students", () => {
    expect(
      safeguardsBundleFor({ eligibilityType: "section_504", suspectedDisabilityFlag: true }),
    ).toBe("idea_part_b_pre_eligibility");
  });
  it("§504 bundle for §504-only without suspicion", () => {
    expect(
      safeguardsBundleFor({ eligibilityType: "section_504", suspectedDisabilityFlag: false }),
    ).toBe("section_504");
  });
});
