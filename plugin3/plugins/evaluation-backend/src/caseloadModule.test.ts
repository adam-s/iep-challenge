/**
 * The evaluation→caseload cell projection: each state maps to a toned chip; no
 * evaluation (or an unknown state) yields no cell (blank column). Pure logic.
 */
import { describe, it, expect } from "vitest";
import { projectEvaluationStatus } from "./caseloadModule.js";

describe("projectEvaluationStatus", () => {
  it("maps the live states to toned cells", () => {
    expect(projectEvaluationStatus("proposed")).toMatchObject({ kind: "evaluationStatus", label: "Proposed" });
    expect(projectEvaluationStatus("consent_pending")).toMatchObject({ label: "Awaiting consent", tone: "warning" });
    expect(projectEvaluationStatus("testing")).toMatchObject({ label: "Testing", tone: "info" });
    expect(projectEvaluationStatus("report_ready")).toMatchObject({ label: "Report ready", tone: "success" });
    expect(projectEvaluationStatus("consent_refused")).toMatchObject({ label: "Refused", tone: "danger" });
  });

  it("no evaluation (or unknown state) → undefined (blank column)", () => {
    expect(projectEvaluationStatus(undefined)).toBeUndefined();
    expect(projectEvaluationStatus("nonsense")).toBeUndefined();
  });
});
