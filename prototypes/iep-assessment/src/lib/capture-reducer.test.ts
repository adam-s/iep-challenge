// capture-reducer transition table tests. Validates the step-machine that
// underlies the capture flow.
//
// Lives in src/lib/ because the vitest config only includes src/**/*.test.ts;
// component-folder tests need to live somewhere covered by that pattern.

import { describe, expect, it } from "vitest";
import {
  type CaptureState,
  captureReducer,
  initialCaptureState,
} from "@/components/capture/capture-reducer";
import type { Goal } from "@/components/capture/types";

const academicGoal: Goal = {
  id: "g-academic",
  tenantId: "t-test",
  domain: "academic",
  statement: "Identify uppercase letters",
  baseline: null,
  target: null,
  measurementType: "percent",
  criterionValue: null,
  criterionUnit: null,
  reportingCadence: null,
};

const behaviorGoal: Goal = {
  id: "g-behavior",
  tenantId: "t-test",
  domain: "behavior",
  statement: "Hand-raising",
  baseline: null,
  target: null,
  measurementType: "frequency",
  criterionValue: null,
  criterionUnit: null,
  reportingCadence: null,
};

describe("captureReducer", () => {
  it("starts on the student step with everything unset", () => {
    expect(initialCaptureState.step).toBe("student");
    expect(initialCaptureState.studentId).toBeNull();
    expect(initialCaptureState.goalId).toBeNull();
    expect(initialCaptureState.result).toBeNull();
  });

  it("pick_student advances to goal step and invalidates the goal chain", () => {
    const seeded: CaptureState = {
      ...initialCaptureState,
      studentId: "s-old",
      goalId: "g-old",
      result: { kind: "frequency", count: 3 },
      abc: { antecedent: "a", behavior: "b", consequence: "c", effect: "e" },
    };
    const next = captureReducer(seeded, {
      type: "pick_student",
      studentId: "s-new",
    });
    expect(next.studentId).toBe("s-new");
    expect(next.goalId).toBeNull();
    expect(next.result).toBeNull();
    expect(next.abc).toBeNull();
    expect(next.step).toBe("goal");
  });

  it("pick_goal sets a default result for the goal's measurementType + advances to prompt", () => {
    const next = captureReducer(initialCaptureState, {
      type: "pick_goal",
      goalId: academicGoal.id,
      goal: academicGoal,
    });
    expect(next.goalId).toBe("g-academic");
    expect(next.step).toBe("prompt");
    expect(next.result?.kind).toBe("percent");
  });

  it("pick_goal ALWAYS clears abc + behaviorFunction (event-specific state must not bleed across goals)", () => {
    const seeded: CaptureState = {
      ...initialCaptureState,
      studentId: "s",
      abc: { antecedent: "a", behavior: "b", consequence: "c", effect: "e" },
      behaviorFunction: "escape",
    };
    const toAcademic = captureReducer(seeded, {
      type: "pick_goal",
      goalId: academicGoal.id,
      goal: academicGoal,
    });
    expect(toAcademic.abc).toBeNull();
    expect(toAcademic.behaviorFunction).toBe("");

    // Critical: even when the NEW goal is also behavior-domain, ABC resets.
    // ABC describes one specific incident, not a stable property of the goal.
    const toBehavior = captureReducer(seeded, {
      type: "pick_goal",
      goalId: behaviorGoal.id,
      goal: behaviorGoal,
    });
    expect(toBehavior.abc).toBeNull();
    expect(toBehavior.behaviorFunction).toBe("");
  });

  it("next advances when the current step's value is set, no-op otherwise", () => {
    // No student → can't advance from student step.
    const stuck = captureReducer(initialCaptureState, { type: "next" });
    expect(stuck.step).toBe("student");

    // With student set, next moves to goal.
    const sStudent: CaptureState = {
      ...initialCaptureState,
      studentId: "s",
    };
    const moved = captureReducer(sStudent, { type: "next" });
    expect(moved.step).toBe("goal");
  });

  it("back returns to the previous step", () => {
    const sPrompt: CaptureState = {
      ...initialCaptureState,
      studentId: "s",
      goalId: "g",
      step: "prompt",
    };
    const back = captureReducer(sPrompt, { type: "back" });
    expect(back.step).toBe("goal");
  });

  it("back from student step is a no-op (no underflow)", () => {
    const back = captureReducer(initialCaptureState, { type: "back" });
    expect(back.step).toBe("student");
  });

  it("reset_after_save keeps the student and lands back on the goal step", () => {
    const filled: CaptureState = {
      step: "review",
      studentId: "s-keep",
      goalId: "g",
      promptLevel: "verbal",
      result: { kind: "frequency", count: 5 },
      abc: { antecedent: "a", behavior: "b", consequence: "c", effect: "e" },
      behaviorFunction: "escape",
      setting: "Math",
    };
    const reset = captureReducer(filled, { type: "reset_after_save" });
    expect(reset.studentId).toBe("s-keep");
    expect(reset.goalId).toBeNull();
    expect(reset.result).toBeNull();
    expect(reset.abc).toBeNull();
    expect(reset.behaviorFunction).toBe("");
    expect(reset.promptLevel).toBe("independent");
    expect(reset.step).toBe("goal");
  });

  it("set_abc / set_behavior_function update independently of step", () => {
    const r1 = captureReducer(initialCaptureState, {
      type: "set_abc",
      abc: {
        antecedent: "a",
        behavior: "b",
        consequence: "c",
        effect: "d",
      },
    });
    expect(r1.abc?.effect).toBe("d");
    const r2 = captureReducer(r1, {
      type: "set_behavior_function",
      behaviorFunction: "attention",
    });
    expect(r2.behaviorFunction).toBe("attention");
    expect(r2.abc?.effect).toBe("d");
  });

  it("go_to jumps to an arbitrary step (used by InfoPanel link-backs)", () => {
    const r = captureReducer(initialCaptureState, {
      type: "go_to",
      step: "result",
    });
    expect(r.step).toBe("result");
  });
});
