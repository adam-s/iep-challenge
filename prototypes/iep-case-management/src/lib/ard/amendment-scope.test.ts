import { describe, expect, it } from "vitest";
import {
  AMENDMENT_FIELD_KINDS,
  fieldKindLabel,
  isGreenZone,
  pwnScopeFor,
  validateAmendmentScope,
  type AmendmentFieldKind,
} from "./amendment-scope";

const ANY_IEP_VERSION_ID = "11111111-1111-1111-1111-111111111111";
const LONG = "Move pull-out OT from Room 12 to Room 14 due to scheduling conflict.";

const GREEN: AmendmentFieldKind[] = [
  "service_location",
  "service_schedule",
  "support_setting",
  "support_description",
  "present_levels",
  "accommodation_add",
];
const RED: AmendmentFieldKind[] = [
  "goal_text",
  "eligibility",
  "placement_change",
  "consent_requiring",
];

describe("validateAmendmentScope — green zone", () => {
  it.each(GREEN)("permits %s with a long description", (fieldKind) => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind,
      description: LONG,
    });
    expect(r.ok).toBe(true);
    expect(r.blocked).toHaveLength(0);
    expect(r.checks).toHaveLength(4);
    expect(r.checks.every((c) => c.ok)).toBe(true);
  });
});

describe("validateAmendmentScope — red zone", () => {
  it.each(RED)("blocks %s even with a long description", (fieldKind) => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind,
      description: LONG,
    });
    expect(r.ok).toBe(false);
    expect(r.blocked.length).toBeGreaterThan(0);
    // Field-is-amendable + no-fresh-consent both fail for red-zone.
    expect(r.checks.filter((c) => !c.ok).length).toBeGreaterThanOrEqual(2);
  });

  it("goal_text block message names annual goals", () => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind: "goal_text",
      description: LONG,
    });
    expect(r.blocked[0].reason.toLowerCase()).toContain("annual goals");
  });

  it("placement_change block names LRE / placement", () => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind: "placement_change",
      description: LONG,
    });
    expect(r.blocked[0].reason.toLowerCase()).toMatch(/placement|lre/);
  });
});

describe("validateAmendmentScope — description gate", () => {
  it("blocks a green-zone amendment with a too-short description", () => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind: "service_location",
      description: "too short",
    });
    expect(r.ok).toBe(false);
    expect(r.blocked.some((b) => b.field === "Description")).toBe(true);
  });

  it("trims whitespace before counting", () => {
    const padded = "   " + "x".repeat(20) + "   ";
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind: "service_location",
      description: padded,
    });
    expect(r.ok).toBe(true);
  });

  it("rejects exactly 19 characters", () => {
    const r = validateAmendmentScope({
      iepVersionId: ANY_IEP_VERSION_ID,
      fieldKind: "service_location",
      description: "x".repeat(19),
    });
    expect(r.ok).toBe(false);
  });
});

describe("pwnScopeFor", () => {
  it("routes service_location and placement_change to scope=placement", () => {
    expect(pwnScopeFor("service_location")).toBe("placement");
    expect(pwnScopeFor("placement_change")).toBe("placement");
  });

  it("routes other green-zone kinds to scope=fape_provision", () => {
    expect(pwnScopeFor("service_schedule")).toBe("fape_provision");
    expect(pwnScopeFor("support_setting")).toBe("fape_provision");
    expect(pwnScopeFor("support_description")).toBe("fape_provision");
    expect(pwnScopeFor("present_levels")).toBe("fape_provision");
    expect(pwnScopeFor("accommodation_add")).toBe("fape_provision");
  });

  it("defaults defensively for unmapped/eligibility kinds", () => {
    expect(pwnScopeFor("eligibility")).toBe("fape_provision");
  });
});

describe("isGreenZone + fieldKindLabel", () => {
  it("classifies each enum value", () => {
    for (const k of AMENDMENT_FIELD_KINDS) {
      expect(typeof isGreenZone(k)).toBe("boolean");
      expect(fieldKindLabel(k).length).toBeGreaterThan(0);
    }
  });

  it("green-zone set matches expected list", () => {
    const greens = AMENDMENT_FIELD_KINDS.filter(isGreenZone);
    expect(new Set(greens)).toEqual(new Set(GREEN));
  });
});
