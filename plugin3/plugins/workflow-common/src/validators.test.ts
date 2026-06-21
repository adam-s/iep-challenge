/**
 * The pure workflow validators. `requireWorkflowId` and `validateParticipant`
 * guard the boundary of every workflow-advancing action; their strictness is a
 * §300.321 quorum floor (a typo'd role must NOT be cast straight through), so
 * the rejection paths are the load-bearing assertions.
 */
import { describe, expect, it } from "vitest";
import { requireWorkflowId, validateParticipant } from "./index.js";

describe("requireWorkflowId", () => {
  it("returns the id for a well-formed input", () => {
    expect(requireWorkflowId({ workflowId: "wf-1" }, "pwn.send")).toBe("wf-1");
  });

  it("throws when input is not an object", () => {
    expect(() => requireWorkflowId(null, "pwn.send")).toThrowError(/input must be an object/);
    expect(() => requireWorkflowId("wf-1", "pwn.send")).toThrowError(/input must be an object/);
  });

  it("throws when workflowId is missing or empty", () => {
    expect(() => requireWorkflowId({}, "pwn.send")).toThrowError(/workflowId is required/);
    expect(() => requireWorkflowId({ workflowId: "" }, "pwn.send")).toThrowError(/workflowId is required/);
  });

  it("throws on a non-string workflowId (the typeof half of the guard)", () => {
    // A regression to `if (!id)` would let 42 through; this catches it.
    expect(() => requireWorkflowId({ workflowId: 42 }, "pwn.send")).toThrowError(/workflowId is required/);
  });
});

describe("validateParticipant", () => {
  it("accepts a minimal valid participant", () => {
    expect(validateParticipant({ personId: "p-1", requiredRole: "parent" }, "convene")).toEqual({
      personId: "p-1",
      requiredRole: "parent",
    });
  });

  it("passes the optional fields through untouched", () => {
    const full = {
      personId: "p-1",
      requiredRole: "lea_representative",
      attendedAt: "2026-01-01",
      signatureAt: "2026-01-02",
      agreement: "agree",
      excused: { excusedAt: "2026-01-03", agreementOnFile: true },
    };
    // A regression that strips optional fields would fail here.
    expect(validateParticipant(full, "convene")).toEqual(full);
  });

  it("throws on a non-object", () => {
    expect(() => validateParticipant(42, "convene")).toThrowError(/participant must be an object/);
  });

  it("throws when personId is missing/empty", () => {
    expect(() => validateParticipant({ requiredRole: "parent" }, "convene")).toThrowError(
      /participant\.personId is required/,
    );
  });

  it("rejects a spoofed/typo'd role (the quorum floor)", () => {
    expect(() => validateParticipant({ personId: "p-1", requiredRole: "sped_teacher" }, "convene")).toThrowError(
      /participant\.requiredRole "sped_teacher" is invalid/,
    );
  });

  it("rejects a non-string attendedAt", () => {
    expect(() =>
      validateParticipant({ personId: "p-1", requiredRole: "parent", attendedAt: 5 }, "convene"),
    ).toThrowError(/participant\.attendedAt must be a string/);
  });
});
