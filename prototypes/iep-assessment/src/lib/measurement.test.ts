import { describe, expect, it } from "vitest";
import {
  interactionMetadataSchema,
  measurementResultSchema,
  toResultColumns,
} from "./measurement";

describe("measurementResultSchema", () => {
  it("accepts a valid percent payload and rejects trialsCorrect > trialsTotal", () => {
    const ok = measurementResultSchema.safeParse({
      kind: "percent",
      trialsCorrect: 4,
      trialsTotal: 5,
    });
    expect(ok.success).toBe(true);

    const bad = measurementResultSchema.safeParse({
      kind: "percent",
      trialsCorrect: 6,
      trialsTotal: 5,
    });
    expect(bad.success).toBe(false);
  });

  it("requires positive minutes for rate", () => {
    const bad = measurementResultSchema.safeParse({
      kind: "rate",
      count: 30,
      minutes: 0,
    });
    expect(bad.success).toBe(false);
  });

  it("rejects a negative duration", () => {
    const bad = measurementResultSchema.safeParse({
      kind: "duration",
      seconds: -1,
    });
    expect(bad.success).toBe(false);
  });
});

describe("toResultColumns", () => {
  it("derives percent from trials and stores the raw counts", () => {
    const cols = toResultColumns({
      kind: "percent",
      trialsCorrect: 4,
      trialsTotal: 5,
    });
    expect(cols).toEqual({
      resultValue: "80.00",
      resultTrialsCorrect: 4,
      resultTrialsTotal: 5,
    });
  });

  it("stores trials with no derived percent for kind=trial", () => {
    expect(
      toResultColumns({ kind: "trial", trialsCorrect: 5, trialsTotal: 7 }),
    ).toEqual({
      resultValue: null,
      resultTrialsCorrect: 5,
      resultTrialsTotal: 7,
    });
  });

  it("computes rate as count / minutes", () => {
    expect(toResultColumns({ kind: "rate", count: 60, minutes: 2 })).toEqual({
      resultValue: "30.00",
      resultTrialsCorrect: null,
      resultTrialsTotal: null,
    });
  });
});

describe("interactionMetadataSchema", () => {
  it("accepts a typed trials array", () => {
    const r = interactionMetadataSchema.safeParse({
      trials: [
        { correct: true },
        { correct: false, promptLevel: "verbal" },
      ],
    });
    expect(r.success).toBe(true);
  });

  it("requires all FOUR ABC keys (antecedent / behavior / consequence / effect) when ABC is present", () => {
    const missingEffect = interactionMetadataSchema.safeParse({
      abc: { antecedent: "x", behavior: "y", consequence: "z" },
    });
    expect(missingEffect.success).toBe(false);

    const ok = interactionMetadataSchema.safeParse({
      abc: { antecedent: "x", behavior: "y", consequence: "z", effect: "w" },
    });
    expect(ok.success).toBe(true);
  });

  it("accepts a behaviorFunction free-text field", () => {
    const r = interactionMetadataSchema.safeParse({
      behaviorFunction: "escape from a difficult task",
    });
    expect(r.success).toBe(true);
  });

  it("rejects unknown top-level keys via .strict", () => {
    const bad = interactionMetadataSchema.safeParse({ unknown: 1 });
    expect(bad.success).toBe(false);
  });

  it("requires intervalRecording.cells.length to equal intervalCount", () => {
    const ok = interactionMetadataSchema.safeParse({
      intervalRecording: {
        method: "WI",
        intervalCount: 10,
        observationLengthMin: 20,
        cells: Array.from({ length: 10 }, (_, i) => ({
          index: i + 1,
          observed: false,
        })),
      },
    });
    expect(ok.success).toBe(true);

    const bad = interactionMetadataSchema.safeParse({
      intervalRecording: {
        method: "MTS",
        intervalCount: 10,
        observationLengthMin: 20,
        cells: [{ index: 1, observed: true }],
      },
    });
    expect(bad.success).toBe(false);
  });
});

describe("measurementResultSchema — interval", () => {
  it("accepts MTS / WI / PI with observed <= total", () => {
    const r = measurementResultSchema.safeParse({
      kind: "interval",
      method: "WI",
      observed: 6,
      total: 10,
    });
    expect(r.success).toBe(true);
  });

  it("rejects an unknown method", () => {
    const r = measurementResultSchema.safeParse({
      kind: "interval",
      method: "OTHER",
      observed: 1,
      total: 10,
    });
    expect(r.success).toBe(false);
  });

  it("rejects observed > total", () => {
    const r = measurementResultSchema.safeParse({
      kind: "interval",
      method: "PI",
      observed: 11,
      total: 10,
    });
    expect(r.success).toBe(false);
  });
});

describe("toResultColumns — interval", () => {
  it("derives a percent of intervals observed", () => {
    expect(
      toResultColumns({
        kind: "interval",
        method: "WI",
        observed: 6,
        total: 10,
      }),
    ).toEqual({
      resultValue: "60.00",
      resultTrialsCorrect: null,
      resultTrialsTotal: null,
    });
  });
});
