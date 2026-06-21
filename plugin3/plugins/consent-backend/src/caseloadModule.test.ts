/**
 * The consent→caseload cell projection: each consent state maps to a toned chip;
 * no consent yields no cell (the column stays blank, like reviewDue). Pure logic,
 * no backend.
 */
import { describe, it, expect } from "vitest";
import { projectConsentStatus } from "./caseloadModule.js";

describe("projectConsentStatus", () => {
  it("maps each consent state to a toned cell", () => {
    expect(projectConsentStatus("requested")).toEqual({ kind: "consentStatus", label: "Pending", tone: "info" });
    expect(projectConsentStatus("granted")).toEqual({ kind: "consentStatus", label: "Granted", tone: "success" });
    expect(projectConsentStatus("refused")).toEqual({ kind: "consentStatus", label: "Refused", tone: "danger" });
    expect(projectConsentStatus("revoked")).toEqual({ kind: "consentStatus", label: "Revoked", tone: "warning" });
  });

  it("no consent (or an unknown state) → undefined, so the column is blank", () => {
    expect(projectConsentStatus(undefined)).toBeUndefined();
    expect(projectConsentStatus("nonsense")).toBeUndefined();
  });
});
