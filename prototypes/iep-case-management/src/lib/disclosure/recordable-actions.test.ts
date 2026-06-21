import { describe, expect, it } from "vitest";
import {
  isRecordableDisclosure,
  prettyDisclosureAction,
  readDisclosureType,
} from "./recordable-actions";

describe("isRecordableDisclosure", () => {
  it("treats records_request.responded as recordable by default", () => {
    expect(
      isRecordableDisclosure({ action: "records_request.responded" }),
    ).toBe(true);
  });

  it("treats internal school-official actions as exempt by default", () => {
    expect(isRecordableDisclosure({ action: "iep_version.finalized" })).toBe(
      false,
    );
    expect(isRecordableDisclosure({ action: "goal_measurement.captured" })).toBe(
      false,
    );
    expect(isRecordableDisclosure({ action: "ard.amendment_recorded" })).toBe(
      false,
    );
  });

  it("exempts an allowlisted action when metadata flags LEI", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: { disclosureType: "school_official_with_legitimate_interest" },
      }),
    ).toBe(false);
  });

  it("exempts an allowlisted action when metadata flags parent self", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: { disclosureType: "parent_or_eligible_student" },
      }),
    ).toBe(false);
  });

  it("recordable when metadata flags a §99.32(a) outside type even for an exempt action", () => {
    expect(
      isRecordableDisclosure({
        action: "iep_version.finalized",
        metadata: { disclosureType: "subpoena_or_court_order" },
      }),
    ).toBe(true);
    expect(
      isRecordableDisclosure({
        action: "iep_version.finalized",
        metadata: { disclosureType: "transfer_to_another_school" },
      }),
    ).toBe(true);
  });

  it("ignores non-string disclosureType in metadata", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: { disclosureType: 42 as unknown as string },
      }),
    ).toBe(true);
  });

  it("handles null/undefined metadata", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: null,
      }),
    ).toBe(true);
    expect(
      isRecordableDisclosure({ action: "iep_version.finalized" }),
    ).toBe(false);
  });
});

describe("readDisclosureType", () => {
  it("returns null for missing or wrong-typed values", () => {
    expect(readDisclosureType(null)).toBeNull();
    expect(readDisclosureType(undefined)).toBeNull();
    expect(readDisclosureType({})).toBeNull();
    expect(readDisclosureType({ disclosureType: 42 })).toBeNull();
  });

  it("returns the string when set", () => {
    expect(
      readDisclosureType({ disclosureType: "subpoena_or_court_order" }),
    ).toBe("subpoena_or_court_order");
  });
});

describe("prettyDisclosureAction", () => {
  it("labels canonical actions in plain language", () => {
    expect(prettyDisclosureAction("records_request.responded")).toBe(
      "Records request fulfilled",
    );
    expect(prettyDisclosureAction("records_request.created")).toBe(
      "Records request received",
    );
  });

  it("falls back to a humanized version for unknown actions", () => {
    expect(prettyDisclosureAction("evaluation.transitioned")).toContain(
      "evaluation",
    );
  });
});
