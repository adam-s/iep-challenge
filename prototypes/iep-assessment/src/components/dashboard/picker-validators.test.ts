// Runtime guards on the picker components. The mutation tester
// confirmed these survived without behavioral coverage — a future
// refactor that loosens isEligibilityValue / isGradeValue to "always
// true" lets stray strings through to the API where they 400 with
// generic errors. Defense in depth.

import { describe, expect, it } from "vitest";
import {
  ELIGIBILITY_VALUES,
  isEligibilityValue,
} from "./eligibility-picker";
import { isGradeValue, GRADE_OPTIONS } from "./grade-picker";

describe("isEligibilityValue", () => {
  it("accepts every Texas-14 enum value", () => {
    for (const v of ELIGIBILITY_VALUES) {
      expect(isEligibilityValue(v)).toBe(true);
    }
  });

  it("rejects strings outside the enum", () => {
    expect(isEligibilityValue("foo")).toBe(false);
    expect(isEligibilityValue("Autism")).toBe(false); // wrong casing
    expect(isEligibilityValue("")).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isEligibilityValue(null)).toBe(false);
    expect(isEligibilityValue(undefined)).toBe(false);
    expect(isEligibilityValue(123)).toBe(false);
    expect(isEligibilityValue({})).toBe(false);
  });
});

describe("isGradeValue", () => {
  it("accepts every grade option", () => {
    for (const opt of GRADE_OPTIONS) {
      expect(isGradeValue(opt.value)).toBe(true);
    }
  });

  it("rejects strings outside the grade list", () => {
    expect(isGradeValue("13")).toBe(false);
    expect(isGradeValue("kindergarten")).toBe(false); // we use "K" not the long name
  });

  it("rejects non-strings", () => {
    expect(isGradeValue(null)).toBe(false);
    expect(isGradeValue(0)).toBe(false);
  });
});
