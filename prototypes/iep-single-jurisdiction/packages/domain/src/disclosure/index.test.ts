import { describe, expect, it } from "vitest";
import {
  EXEMPT_DISCLOSURE_TYPES,
  isRecordableDisclosure,
  prettyDisclosureAction,
  readDisclosureType,
  RECORDABLE_DISCLOSURE_ACTIONS,
} from "./index";

describe("isRecordableDisclosure", () => {
  it("returns true for records_request.responded with no metadata", () => {
    expect(
      isRecordableDisclosure({ action: "records_request.responded" }),
    ).toBe(true);
  });

  it("returns false for routine internal audit actions", () => {
    for (const action of [
      "goal.created",
      "goal.updated",
      "support.created",
      "ard.notice_sent",
      "ard.minutes_signed",
      "progress.interaction_logged",
    ]) {
      expect(isRecordableDisclosure({ action })).toBe(false);
    }
  });

  it("treats school_official_with_legitimate_interest as §99.32(d) exempt — overrides the allowlist", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: {
          disclosureType: "school_official_with_legitimate_interest",
        },
      }),
    ).toBe(false);
  });

  it("treats parent_or_eligible_student as exempt — the parent reading their own log", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: { disclosureType: "parent_or_eligible_student" },
      }),
    ).toBe(false);
  });

  it("a non-allowlisted action stays non-recordable even when metadata names a third-party disclosureType — the allowlist is one-way", () => {
    // Tightened from the prototype's behavior: a future malicious or
    // buggy caller can no longer promote an arbitrary action to
    // "recordable" by setting a metadata key. The allowlist is the
    // single source of truth; adding a verb is a code change with a
    // red-team pass.
    expect(
      isRecordableDisclosure({
        action: "transition.exported_records",
        metadata: { disclosureType: "transfer_of_records" },
      }),
    ).toBe(false);
  });

  it("non-string disclosureType is ignored — falls back to action allowlist", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: { disclosureType: 42 as unknown as string },
      }),
    ).toBe(true);
    expect(
      isRecordableDisclosure({
        action: "goal.created",
        metadata: { disclosureType: 42 as unknown as string },
      }),
    ).toBe(false);
  });

  it("null / undefined metadata is safe", () => {
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: null,
      }),
    ).toBe(true);
    expect(
      isRecordableDisclosure({
        action: "records_request.responded",
        metadata: undefined,
      }),
    ).toBe(true);
  });

  it("every verb in RECORDABLE_DISCLOSURE_ACTIONS is recordable by default", () => {
    // Pins the §99.32(c) canonical set. If a future commit adds a verb,
    // the test still passes; if a future commit removes one, the lift
    // owner must update the family-facing surface AND red-team the
    // removal (it removes a parent right).
    for (const action of RECORDABLE_DISCLOSURE_ACTIONS) {
      expect(isRecordableDisclosure({ action })).toBe(true);
    }
  });

  it("covers every §99.32(c) verb the disclosure surface relies on", () => {
    // Belt-and-suspenders on the canonical list. The set above is the
    // source of truth; this test fails loudly if a verb is silently
    // dropped (refactor, rename, accidental deletion) — the family
    // surface loses a disclosure type without a code review noticing.
    const required = [
      "records_request.responded",
      "records_request.submitted_to_external_agency",
      "records_request.denied",
      "transfer.records_sent_to_receiving_district",
      "medical_record_released",
      "law_enforcement_request_responded",
      "subpoena_responded",
      "third_party_disclosure",
    ];
    for (const verb of required) {
      expect(RECORDABLE_DISCLOSURE_ACTIONS.has(verb)).toBe(true);
    }
  });

  it("every EXEMPT_DISCLOSURE_TYPES value narrows a recordable verb to non-recordable", () => {
    for (const dt of EXEMPT_DISCLOSURE_TYPES) {
      expect(
        isRecordableDisclosure({
          action: "third_party_disclosure",
          metadata: { disclosureType: dt },
        }),
      ).toBe(false);
    }
  });

  it("subpoena_responded is recordable; bare law-enforcement requests are not", () => {
    // §99.31(a)(9) — subpoena responses MUST be logged. A plain
    // "law_enforcement_inquired" verb (not in the allowlist) stays
    // out of the parent log.
    expect(isRecordableDisclosure({ action: "subpoena_responded" })).toBe(true);
    expect(isRecordableDisclosure({ action: "law_enforcement_inquired" })).toBe(
      false,
    );
  });

  it("inter-district transfer is recordable unless the parent gave written consent", () => {
    expect(
      isRecordableDisclosure({
        action: "transfer.records_sent_to_receiving_district",
      }),
    ).toBe(true);
    expect(
      isRecordableDisclosure({
        action: "transfer.records_sent_to_receiving_district",
        metadata: { disclosureType: "with_written_consent" },
      }),
    ).toBe(false);
  });
});

describe("readDisclosureType", () => {
  it("returns the string value", () => {
    expect(readDisclosureType({ disclosureType: "with_written_consent" })).toBe(
      "with_written_consent",
    );
  });
  it("returns null when missing or non-string", () => {
    expect(readDisclosureType({})).toBeNull();
    expect(readDisclosureType(null)).toBeNull();
    expect(readDisclosureType({ disclosureType: 1 })).toBeNull();
  });
});

describe("prettyDisclosureAction", () => {
  it("renders the known verbs", () => {
    expect(prettyDisclosureAction("records_request.responded")).toBe(
      "Records request fulfilled",
    );
    expect(prettyDisclosureAction("records_request.created")).toBe(
      "Records request received",
    );
    expect(
      prettyDisclosureAction("transfer.records_sent_to_receiving_district"),
    ).toBe("Records sent to receiving district");
    expect(prettyDisclosureAction("medical_record_released")).toBe(
      "Health record released",
    );
    expect(prettyDisclosureAction("subpoena_responded")).toBe(
      "Subpoena response sent",
    );
    expect(prettyDisclosureAction("third_party_disclosure")).toBe(
      "Disclosure to a third party",
    );
  });

  it("has a plain-language label for every verb in the recordable allowlist", () => {
    // Family-facing surface obligation: a parent reading the
    // disclosure log shouldn't ever see "records_request.responded"
    // — the page voices it. This pins the contract between the
    // allowlist and the renderer.
    for (const verb of RECORDABLE_DISCLOSURE_ACTIONS) {
      const label = prettyDisclosureAction(verb);
      expect(label).not.toContain("_");
      expect(label).not.toContain(".");
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it("falls back to a humanized form for unknown verbs", () => {
    expect(prettyDisclosureAction("goal.created")).toBe("goal — created");
    expect(prettyDisclosureAction("ard.notice_sent")).toBe("ard — notice sent");
  });
});
