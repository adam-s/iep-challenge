import { describe, expect, it } from "vitest";
import {
  texasPromptCode,
  texasPromptLong,
  texasProviderLabel,
  texasTemplatePurpose,
  toTexasRow,
} from "./texas-export";

const baseInteraction = {
  capturedAt: new Date("2026-05-09T13:00:00Z"),
  setting: "Math (general ed)",
  promptLevel: "verbal" as const,
  resultValue: null,
  resultTrialsCorrect: null,
  resultTrialsTotal: null,
  durationMinutes: null,
  groupSize: 1,
  notes: null,
  metadata: {} as Record<string, unknown>,
  studentDisplay: "B. Bell",
  providerDisplay: "Ms. Avery (Resource Teacher)",
};

describe("texasProviderLabel", () => {
  it("switches by goal domain", () => {
    expect(texasProviderLabel("academic")).toBe("Teacher");
    expect(texasProviderLabel("behavior")).toBe("Observer");
    expect(texasProviderLabel("sel")).toBe("Observer");
    expect(texasProviderLabel("communication")).toBe("Provider");
    expect(texasProviderLabel("motor")).toBe("Provider");
    expect(texasProviderLabel("adaptive")).toBe("Provider");
    expect(texasProviderLabel("transition")).toBe("Provider");
  });
});

describe("texasPromptCode", () => {
  it("collapses both physical levels to 'P'", () => {
    expect(texasPromptCode("partial_physical")).toBe("P");
    expect(texasPromptCode("full_physical")).toBe("P");
  });

  it("emits the expected single-letter codes for the other four", () => {
    expect(texasPromptCode("independent")).toBe("I");
    expect(texasPromptCode("verbal")).toBe("V");
    expect(texasPromptCode("gestural")).toBe("G");
    expect(texasPromptCode("model")).toBe("M");
  });
});

describe("texasPromptLong", () => {
  it("matches the verbatim Texas Task Analysis legend", () => {
    expect(texasPromptLong("independent")).toBe("Independent");
    expect(texasPromptLong("verbal")).toBe("Verbal direction");
    expect(texasPromptLong("gestural")).toBe("Gesture assist");
    expect(texasPromptLong("model")).toBe("Adult model");
  });
});

describe("texasTemplatePurpose", () => {
  // Snapshot-shape: each purpose string starts with the form name (or its
  // close synonym) so a paraphrase that drops the Texas verbatim phrase
  // surfaces as a test failure rather than a meaningless length check.
  it.each([
    ["trial", /^Trial-by-trial recording/],
    ["percent", /^Trial-by-trial recording/],
    ["frequency", /^Frequency recording is a way to measure/],
    ["duration", /^Duration recording captures how long/],
    ["rate", /^Rate is frequency expressed per unit time/],
    ["rubric", /^Rubric scoring is used when/],
    ["interval", /^Interval recording divides an observation period/],
  ] as const)("%s has the verbatim Texas purpose statement", (t, re) => {
    expect(texasTemplatePurpose(t)).toMatch(re);
  });
});

describe("toTexasRow — Trial-by-Trial Recording", () => {
  it("strict mode emits only the published Texas columns (no Student / provider / Setting)", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultTrialsCorrect: 3,
        resultTrialsTotal: 5,
        metadata: {
          trials: [
            { correct: true },
            { correct: true, promptLevel: "verbal" },
            { correct: false },
            { correct: true },
            { correct: false, promptLevel: "model" },
          ],
        },
      },
      {
        statement: "Identify uppercase letters",
        domain: "academic",
        measurementType: "percent",
      },
      { texas: "strict" },
    );

    expect(row.template).toBe("Trial-by-Trial Recording");
    expect(row.fields.Goal).toBe("Identify uppercase letters");
    expect(row.fields.Date).toBeDefined();
    expect(row.fields["% (or ratio)"]).toBe("3/5");
    expect(row.fields.Notes).toBeNull();
    // strict drops these:
    expect(row.fields.Student).toBeUndefined();
    expect(row.fields.Teacher).toBeUndefined();
    expect(row.fields["Setting/Activity"]).toBeUndefined();
    expect(row.fields["Support Code"]).toBeUndefined();
    // detail row uses verbatim Texas labels: Trial / Response / Support Code
    expect(row.detail).toHaveLength(5);
    expect(row.detail[1]).toMatchObject({
      Trial: 2,
      Response: "+",
      "Support Code": "V",
    });
  });

  it("extended mode adds Student / Teacher / Setting/Activity / Support Code", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultTrialsCorrect: 4,
        resultTrialsTotal: 5,
      },
      {
        statement: "Solve single-digit addition",
        domain: "academic",
        measurementType: "percent",
      },
      { texas: "extended" },
    );
    expect(row.fields.Student).toBe("B. Bell");
    expect(row.fields.Teacher).toBe("Ms. Avery (Resource Teacher)");
    expect(row.fields["Setting/Activity"]).toBe("Math (general ed)");
    expect(row.fields["Support Code"]).toBe("V");
  });

  it("renders large total counts as a percentage instead of a ratio", () => {
    const row = toTexasRow(
      { ...baseInteraction, resultTrialsCorrect: 18, resultTrialsTotal: 20 },
      { statement: "g", domain: "academic", measurementType: "percent" },
      { texas: "strict" },
    );
    expect(row.fields["% (or ratio)"]).toBe("90%");
  });
});

describe("toTexasRow — Frequency Recording", () => {
  it("uses 'Length of Observation' (no unit suffix) and splits Tally / Total", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultValue: "5",
        durationMinutes: 30,
      },
      {
        statement: "Hand-raising",
        domain: "behavior",
        measurementType: "frequency",
      },
      { texas: "strict" },
    );
    expect(row.template).toBe("Frequency Recording");
    expect(row.fields["Length of Observation"]).toBe(30);
    // Texas form has BOTH Tally and Total cells
    expect(row.fields.Tally).toBeDefined();
    expect(row.fields.Total).toBeDefined();
    // Time is a separate Texas column (not in our old exporter)
    expect(row.fields).toHaveProperty("Time");
  });
});

describe("toTexasRow — Duration Recording", () => {
  it("emits 'Total Minutes' converted from seconds", () => {
    const row = toTexasRow(
      { ...baseInteraction, resultValue: "600" }, // 600 seconds → 10 minutes
      {
        statement: "On-task reading",
        domain: "academic",
        measurementType: "duration",
      },
      { texas: "strict" },
    );
    expect(row.template).toBe("Duration Recording");
    expect(row.fields["Total Minutes"]).toBe(10);
  });

  it("renders per-episode Start Time / End Time from metadata.intervals", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultValue: "180",
        metadata: {
          intervals: [
            {
              startedAt: "2026-05-09T13:05:00Z",
              endedAt: "2026-05-09T13:08:00Z",
            },
          ],
        },
      },
      {
        statement: "Seated posture",
        domain: "behavior",
        measurementType: "duration",
      },
      { texas: "strict" },
    );
    expect(row.detail[0]).toMatchObject({
      "Start Time": "2026-05-09T13:05:00Z",
      "End Time": "2026-05-09T13:08:00Z",
    });
  });
});

describe("toTexasRow — Interval Recording", () => {
  it("emits Method / Length of Observation / Interval Duration / Total + 10-cell grid", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        metadata: {
          intervalRecording: {
            method: "WI",
            intervalCount: 10,
            observationLengthMin: 20,
            cells: Array.from({ length: 10 }, (_, i) => ({
              index: i + 1,
              observed: i < 6,
            })),
          },
        },
      },
      {
        statement: "On-task during silent reading",
        domain: "behavior",
        measurementType: "interval",
      },
      { texas: "strict" },
    );
    expect(row.template).toBe("Interval Recording");
    expect(row.fields.Method).toBe("WI");
    expect(row.fields["Length of Observation"]).toBe(20);
    expect(row.fields["Interval Duration"]).toBe(2);
    expect(row.fields.Total).toBe(6);
    expect(row.detail).toHaveLength(10);
    expect(row.detail[5]).toMatchObject({ Interval: 6, Mark: "+" });
    expect(row.detail[6]).toMatchObject({ Interval: 7, Mark: "−" });
  });
});

describe("toTexasRow — ABC behavior add-on", () => {
  it("attaches all five ABC fields when goal.domain is 'behavior'", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultValue: "4",
        durationMinutes: 30,
        metadata: {
          abc: {
            antecedent: "Teacher gave a multi-step direction",
            behavior: "Student left seat and walked to door",
            consequence: "Teacher restated direction one-on-one",
            effect: "Student returned to seat and complied",
          },
        },
      },
      {
        statement: "Hand-raising",
        domain: "behavior",
        measurementType: "frequency",
      },
      { texas: "strict" },
    );
    expect(row.fields["Date/Time"]).toBeDefined();
    expect(row.fields.Setting).toBe("Math (general ed)");
    expect(row.fields.Antecedent).toBe(
      "Teacher gave a multi-step direction",
    );
    expect(row.fields.Behavior).toBe(
      "Student left seat and walked to door",
    );
    expect(row.fields.Consequence).toBe(
      "Teacher restated direction one-on-one",
    );
    expect(row.fields.Effect).toBe(
      "Student returned to seat and complied",
    );
  });

  it("does NOT attach ABC fields when goal.domain is academic", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultValue: "4",
        metadata: {
          abc: {
            antecedent: "a",
            behavior: "b",
            consequence: "c",
            effect: "d",
          },
        },
      },
      {
        statement: "Hand-raising",
        domain: "academic",
        measurementType: "frequency",
      },
    );
    expect(row.fields.Antecedent).toBeUndefined();
    expect(row.fields.Effect).toBeUndefined();
  });
});

describe("toTexasRow — Task Analysis (rubric)", () => {
  it("renders the verbatim Texas legend and per-step Support Code", () => {
    const row = toTexasRow(
      {
        ...baseInteraction,
        resultValue: "3",
        metadata: {
          steps: [
            { name: "Pinch laces between fingers", promptLevel: "model" },
            { name: "Cross laces", promptLevel: "verbal" },
            {
              name: "Pull tight",
              promptLevel: "partial_physical",
            },
          ],
        },
      },
      {
        statement: "Tie shoelaces",
        domain: "adaptive",
        measurementType: "rubric",
      },
      { texas: "strict" },
    );
    expect(row.template).toBe("Sample Grading Rubric");
    expect(row.fields.Legend).toBe(
      "I-independent, V-verbal direction, G-gesture assist, M-adult model, P-physical assist",
    );
    expect(row.detail[0]).toMatchObject({
      Steps: "1. Pinch laces between fingers",
      "Support Code": "M",
    });
    expect(row.detail[2]).toMatchObject({
      Steps: "3. Pull tight",
      "Support Code": "P",
    });
  });
});
