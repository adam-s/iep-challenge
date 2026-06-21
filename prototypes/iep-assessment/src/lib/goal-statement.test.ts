import { describe, expect, it } from "vitest";
import { composeGoalStatement, composedFallback } from "./goal-statement";

describe("composeGoalStatement", () => {
  it("composes all four components into a Texas Q&A-formatted statement", () => {
    expect(
      composeGoalStatement({
        timeframe: "By the end of the IEP year",
        conditions: "given a 5-letter array of upper-case letters",
        observableBehavior: "identify the named letter by pointing or selecting",
        criterion: "with 80% accuracy across 4 of 5 trials",
      }),
    ).toBe(
      "By the end of the IEP year, given a 5-letter array of upper-case letters, the student will identify the named letter by pointing or selecting, with 80% accuracy across 4 of 5 trials",
    );
  });

  it("strips a leading 'Student will' from the observable-behavior field", () => {
    const out = composeGoalStatement({
      timeframe: "By the end of the IEP year",
      conditions: "given X",
      observableBehavior: "Student will identify Y",
      criterion: "with Z",
    });
    expect(out).not.toContain("the student will Student will");
    expect(out).toContain("the student will identify Y");
  });

  it("strips a bare leading 'Will identify' (no preceding 'Student')", () => {
    const out = composeGoalStatement({
      timeframe: "By the end of the IEP year",
      conditions: "given X",
      observableBehavior: "Will identify Y",
      criterion: "with Z",
    });
    // Pre-fix bug: composed as "the student will Will identify Y".
    expect(out).not.toContain("will Will");
    expect(out).toContain("the student will identify Y");
  });

  it("handles 'the Student will' (capital S) and hyphenated variants", () => {
    expect(
      composeGoalStatement({
        timeframe: "T",
        conditions: "C",
        observableBehavior: "the Student will pick Z",
        criterion: "K",
      }),
    ).toContain("the student will pick Z");

    expect(
      composeGoalStatement({
        timeframe: "T",
        conditions: "C",
        observableBehavior: "Student-will compute X",
        criterion: "K",
      }),
    ).toContain("the student will compute X");
  });

  it("handles non-breaking-space whitespace (PDF copies sometimes emit U+00A0)", () => {
    const nbsp = " ";
    const out = composeGoalStatement({
      timeframe: "T",
      conditions: "C",
      observableBehavior: `Student${nbsp}will${nbsp}identify Y`,
      criterion: "K",
    });
    expect(out).toContain("the student will identify Y");
  });

  it("skips blank components without breaking punctuation", () => {
    expect(
      composeGoalStatement({
        timeframe: "By the end of the IEP year",
        conditions: null,
        observableBehavior: "raise their hand before speaking",
        criterion: "",
      }),
    ).toBe(
      "By the end of the IEP year, the student will raise their hand before speaking",
    );
  });

  it("returns an empty string when all four components are blank", () => {
    expect(
      composeGoalStatement({
        timeframe: null,
        conditions: undefined,
        observableBehavior: "",
        criterion: "   ",
      }),
    ).toBe("");
  });
});

describe("composedFallback (no 'student will' prefix)", () => {
  it("joins all four slots in canonical order with `, `", () => {
    expect(
      composedFallback({
        timeframe: "By the end of the IEP year",
        conditions: "given a 5-letter array",
        observableBehavior: "identify the named letter",
        criterion: "with 80% accuracy across 4 of 5 trials",
      }),
    ).toBe(
      "By the end of the IEP year, given a 5-letter array, identify the named letter, with 80% accuracy across 4 of 5 trials",
    );
  });

  it("skips blank slots without dropping commas elsewhere", () => {
    expect(
      composedFallback({
        timeframe: "By April",
        conditions: "",
        observableBehavior: "name letters",
        criterion: "with 4 of 5",
      }),
    ).toBe("By April, name letters, with 4 of 5");
  });

  it("does NOT prefix observable behavior with 'the student will'", () => {
    // This is the key divergence from composeGoalStatement: the saved
    // headline value matches what's typed in the slot input.
    const out = composedFallback({
      timeframe: "T",
      conditions: "C",
      observableBehavior: "identify Y",
      criterion: "K",
    });
    expect(out).not.toContain("student will");
    expect(out).toBe("T, C, identify Y, K");
  });

  it("returns empty string when every slot is blank", () => {
    expect(
      composedFallback({
        timeframe: null,
        conditions: undefined,
        observableBehavior: "",
        criterion: "   ",
      }),
    ).toBe("");
  });
});
