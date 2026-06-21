import { consentStatusEnum, consentTypeEnum } from "../schema";
import { describe, expect, it } from "vitest";
import {
  CONSENT_STATUS_KEYS,
  CONSENT_STATUS_PRESENTATION,
  CONSENT_TYPE_DETAIL,
  CONSENT_TYPE_KEYS,
  CONSENT_TYPE_LABEL,
} from "@iep/domain/consent";

// Schema-drift guard. The consent_type enum on the data side and the
// label map on the domain side must stay aligned, otherwise the parent
// UI renders raw underscore-stripped values (the actual bug I fixed
// in journey C1 round 3).

describe("consent label map vs schema enum", () => {
  it("every consent_type enum value has a domain-side title", () => {
    for (const k of consentTypeEnum.enumValues) {
      expect(
        Object.prototype.hasOwnProperty.call(CONSENT_TYPE_LABEL, k),
        `consent_type "${k}" has no entry in CONSENT_TYPE_LABEL — add it to packages/domain/src/consent/index.ts`,
      ).toBe(true);
    }
  });

  it("every consent_type enum value has a domain-side detail", () => {
    for (const k of consentTypeEnum.enumValues) {
      expect(
        Object.prototype.hasOwnProperty.call(CONSENT_TYPE_DETAIL, k),
        `consent_type "${k}" has no entry in CONSENT_TYPE_DETAIL — add it to packages/domain/src/consent/index.ts`,
      ).toBe(true);
    }
  });

  it("label map has no orphans pointing at non-existent enum values", () => {
    const enumSet = new Set<string>(consentTypeEnum.enumValues);
    for (const k of Object.keys(CONSENT_TYPE_LABEL)) {
      expect(
        enumSet.has(k),
        `CONSENT_TYPE_LABEL has "${k}" but schema enum doesn't — remove it`,
      ).toBe(true);
    }
  });

  it("CONSENT_TYPE_KEYS array stays in sync with the schema enum", () => {
    const fromKeys = new Set<string>(CONSENT_TYPE_KEYS);
    const fromEnum = new Set<string>(consentTypeEnum.enumValues);
    expect(fromKeys).toEqual(fromEnum);
  });
});

describe("consent_status presentation map vs schema enum", () => {
  it("every consent_status enum value has a presentation entry", () => {
    for (const k of consentStatusEnum.enumValues) {
      expect(
        Object.prototype.hasOwnProperty.call(CONSENT_STATUS_PRESENTATION, k),
        `consent_status "${k}" has no entry in CONSENT_STATUS_PRESENTATION — add it to packages/domain/src/consent/index.ts. This was a real bug: nonresponse_after_reasonable_effort silently rendered as "Requested" before the drift test caught it.`,
      ).toBe(true);
    }
  });

  it("CONSENT_STATUS_KEYS array stays in sync with the schema enum", () => {
    const fromKeys = new Set<string>(CONSENT_STATUS_KEYS);
    const fromEnum = new Set<string>(consentStatusEnum.enumValues);
    expect(fromKeys).toEqual(fromEnum);
  });

  it("presentation map has no orphans pointing at non-existent enum values", () => {
    const enumSet = new Set<string>(consentStatusEnum.enumValues);
    for (const k of Object.keys(CONSENT_STATUS_PRESENTATION)) {
      expect(
        enumSet.has(k),
        `CONSENT_STATUS_PRESENTATION has "${k}" but schema enum doesn't — remove it`,
      ).toBe(true);
    }
  });

  it("every presentation tone is one of the four palette keys", () => {
    const validTones = new Set(["ok", "warn", "danger", "muted"]);
    for (const [k, p] of Object.entries(CONSENT_STATUS_PRESENTATION)) {
      expect(validTones.has(p.tone), `${k} has unknown tone "${p.tone}"`).toBe(
        true,
      );
    }
  });
});
