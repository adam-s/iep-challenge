import { describe, expect, it } from "vitest";
import {
  type GoalRow,
  validateGoal,
  validateGoalsForFinalization,
} from "./goal-validator";

const fullFields = {
  timeframe: "By the end of the 36-week IEP cycle",
  conditions: "Given a 4th-grade passage and a graphic organizer",
  behavior: "the student will identify the main idea",
  criterion: "with 80% accuracy across 4 of 5 weekly probes",
};

function completeGoal(over: Partial<GoalRow> = {}): GoalRow {
  return {
    id: "g-1",
    domain: "reading",
    baseline: "Identifies main idea in 30% of grade-level passages",
    target: "Identifies main idea in 80% of grade-level passages",
    measurementMethod: "weekly curriculum-based probe",
    metadata: { fields: fullFields },
    ...over,
  };
}

describe("vague-language detection (OBL-011 / Endrew F. defense)", () => {
  it("rejects 'improve' as the entire criterion", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, criterion: "improve" } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("criterion");
  });

  it("rejects 'work on' as the entire behavior", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, behavior: "work on" } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("behavior");
  });

  it("rejects 'Develop skills.' (case + trailing punctuation tolerated)", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, behavior: "Develop skills." } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("behavior");
  });

  it("accepts a qualified vague phrase ('improve reading to 80%')", () => {
    const r = validateGoal(
      completeGoal({
        metadata: {
          fields: {
            ...fullFields,
            behavior: "improve reading comprehension to 80% accuracy",
          },
        },
      }),
    );
    expect(r.ok).toBe(true);
  });
});

describe("validateGoal — happy path", () => {
  it("complete goal passes", () => {
    expect(validateGoal(completeGoal())).toEqual({ ok: true });
  });
});

describe("validateGoal — column-field failures", () => {
  it("missing baseline is reported", () => {
    const r = validateGoal(completeGoal({ baseline: null }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("baseline");
  });

  it("missing target is reported", () => {
    const r = validateGoal(completeGoal({ target: "  " }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("target");
  });

  it("missing measurementMethod is reported", () => {
    const r = validateGoal(completeGoal({ measurementMethod: null }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("measurementMethod");
  });
});

describe("validateGoal — metadata-field failures", () => {
  it("missing timeframe in metadata.fields is reported", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, timeframe: undefined } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("timeframe");
  });

  it("missing conditions is reported", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, conditions: "" } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("conditions");
  });

  it("one-character narrative trips the >=3-char floor", () => {
    const r = validateGoal(
      completeGoal({
        metadata: { fields: { ...fullFields, behavior: "x" } },
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toContain("behavior");
  });

  it("no metadata.fields at all → all four narrative fields missing", () => {
    const r = validateGoal(completeGoal({ metadata: {} }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.missing).toEqual(
        expect.arrayContaining(["timeframe", "conditions", "behavior", "criterion"]),
      );
    }
  });
});

describe("validateGoalsForFinalization", () => {
  it("empty goals[] returns OBL-011 'no goals' failure", () => {
    const r = validateGoalsForFinalization([]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/no measurable annual goals/);
      expect(r.perGoal).toEqual([]);
    }
  });

  it("all-complete array passes", () => {
    expect(
      validateGoalsForFinalization([completeGoal(), completeGoal({ id: "g-2" })]),
    ).toEqual({ ok: true });
  });

  it("mixed array surfaces per-goal issues with reason and count", () => {
    const r = validateGoalsForFinalization([
      completeGoal(),
      completeGoal({ id: "g-2", baseline: null }),
      completeGoal({
        id: "g-3",
        metadata: { fields: { ...fullFields, criterion: undefined } },
      }),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/2 goals missing/);
      expect(r.perGoal.map((p) => p.goalId).sort()).toEqual(["g-2", "g-3"]);
      const g2 = r.perGoal.find((p) => p.goalId === "g-2");
      expect(g2?.missing).toContain("baseline");
      const g3 = r.perGoal.find((p) => p.goalId === "g-3");
      expect(g3?.missing).toContain("criterion");
    }
  });
});
