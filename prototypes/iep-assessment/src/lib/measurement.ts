// Measurement contract — single source of truth for the polymorphic result
// shape and the typed metadata jsonb shape on the interactions table. Both
// the API route (validation) and the capture UI (input rendering) import
// from here so they cannot drift.
//
// Each measurement type maps to one of Texas SPED Support's six recording
// templates (Feb 2025 rev). See schema/enums.ts measurementTypeEnum for the
// crosswalk.

import { z } from "zod";

export const PROMPT_LEVELS = [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
] as const;
export type PromptLevel = (typeof PROMPT_LEVELS)[number];

export const promptLevelSchema = z.enum(PROMPT_LEVELS);

export const MEASUREMENT_TYPES = [
  "trial",
  "percent",
  "frequency",
  "duration",
  "rate",
  "rubric",
  "interval",
] as const;
export type MeasurementType = (typeof MEASUREMENT_TYPES)[number];

// Interval-recording sub-modes published on Texas's data-collection-interval-recording.pdf.
// MTS = Momentary Time Sampling, WI = Whole Interval, PI = Partial Interval.
export const INTERVAL_METHODS = ["MTS", "WI", "PI"] as const;
export type IntervalMethod = (typeof INTERVAL_METHODS)[number];

export const intervalMethodSchema = z.enum(INTERVAL_METHODS);

// Typed metadata shape. The interactions.metadata jsonb column is a free
// jsonb at the Postgres level, but every write goes through this Zod schema
// so the load-bearing sub-keys keep their shape. Anything outside this shape
// lives in `extra` and is opaque.
//
// metadata.trials: per-opportunity detail for trial / percent goals.
//   Required to losslessly export Texas's per-trial +/- grid.
// metadata.intervals: per-episode detail for duration recording (start/end pairs).
// metadata.steps: per-step support level for task-analysis goals.
// metadata.intervalRecording: per-interval grid for the interval measurement
//   type (Texas data-collection-interval-recording.pdf, MTS / WI / PI).
//   `cells` length matches `intervalCount` (typically 10 per Texas's printed form).
// metadata.behaviorFunction: free-text "hypothesized function" — Texas
//   Competing Pathways tool requires a function attribution but does not
//   publish a canonical 4-function vocabulary. Stage 3 may controlled-vocab this.
// metadata.abc: ABC fields for behavior-domain interactions.
//   Texas's A-B-C form has FIVE columns: Date/Time, Setting, Antecedent,
//   Behavior, Consequence, Effect. Effect is load-bearing for FBA — it's
//   required when ABC is present.
export const trialEntrySchema = z.object({
  correct: z.boolean(),
  promptLevel: promptLevelSchema.optional(),
});
export const intervalEntrySchema = z.object({
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  observed: z.boolean().optional(),
});
export const stepEntrySchema = z.object({
  name: z.string().min(1),
  promptLevel: promptLevelSchema,
});
export const intervalCellSchema = z.object({
  index: z.number().int().min(1),
  observed: z.boolean(),
});
export const intervalRecordingSchema = z
  .object({
    method: intervalMethodSchema,
    intervalCount: z.number().int().min(1).max(60),
    observationLengthMin: z.number().int().min(1),
    cells: z.array(intervalCellSchema),
  })
  .refine((v) => v.cells.length === v.intervalCount, {
    message: "cells.length must equal intervalCount",
    path: ["cells"],
  });
export const abcSchema = z.object({
  antecedent: z.string().min(1),
  behavior: z.string().min(1),
  consequence: z.string().min(1),
  effect: z.string().min(1),
});

export const interactionMetadataSchema = z
  .object({
    trials: z.array(trialEntrySchema).optional(),
    intervals: z.array(intervalEntrySchema).optional(),
    steps: z.array(stepEntrySchema).optional(),
    intervalRecording: intervalRecordingSchema.optional(),
    abc: abcSchema.optional(),
    behaviorFunction: z.string().optional(),
    extra: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type InteractionMetadata = z.infer<typeof interactionMetadataSchema>;

// Per-measurement-type result schema. Returns the Zod object the API route
// uses to validate the result_* columns of an interaction insert. The schema
// also describes what the input UI should render.
//
// Trial / percent: trialsCorrect + trialsTotal; resultValue is derived
// (percent = correct/total * 100). The API stores both raw and derived.
// Frequency: a non-negative integer count.
// Duration: a non-negative integer of seconds.
// Rate: count + minutes; resultValue is count/minutes.
// Rubric: integer 0..max (default 3).
export type MeasurementResult =
  | { kind: "trial"; trialsCorrect: number; trialsTotal: number }
  | { kind: "percent"; trialsCorrect: number; trialsTotal: number }
  | { kind: "frequency"; count: number }
  | { kind: "duration"; seconds: number }
  | { kind: "rate"; count: number; minutes: number }
  | { kind: "rubric"; level: number; max?: number }
  | { kind: "interval"; method: IntervalMethod; observed: number; total: number };

export const measurementResultSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("trial"),
      trialsCorrect: z.number().int().min(0),
      trialsTotal: z.number().int().min(1),
    })
    .refine((v) => v.trialsCorrect <= v.trialsTotal, {
      message: "trialsCorrect must be <= trialsTotal",
      path: ["trialsCorrect"],
    }),
  z
    .object({
      kind: z.literal("percent"),
      trialsCorrect: z.number().int().min(0),
      trialsTotal: z.number().int().min(1),
    })
    .refine((v) => v.trialsCorrect <= v.trialsTotal, {
      message: "trialsCorrect must be <= trialsTotal",
      path: ["trialsCorrect"],
    }),
  z.object({
    kind: z.literal("frequency"),
    count: z.number().int().min(0),
  }),
  z.object({
    kind: z.literal("duration"),
    seconds: z.number().int().min(0),
  }),
  z.object({
    kind: z.literal("rate"),
    count: z.number().int().min(0),
    minutes: z.number().positive(),
  }),
  z.object({
    kind: z.literal("rubric"),
    level: z.number().int().min(0),
    max: z.number().int().min(1).optional(),
  }),
  z
    .object({
      kind: z.literal("interval"),
      method: intervalMethodSchema,
      observed: z.number().int().min(0),
      total: z.number().int().min(1),
    })
    .refine((v) => v.observed <= v.total, {
      message: "observed must be <= total",
      path: ["observed"],
    }),
]);

export type MeasurementColumns = {
  resultValue: string | null; // numeric serialized as string by drizzle
  resultTrialsCorrect: number | null;
  resultTrialsTotal: number | null;
};

// Project a validated MeasurementResult onto the interactions row's result_* columns.
export function toResultColumns(r: MeasurementResult): MeasurementColumns {
  switch (r.kind) {
    case "trial":
      return {
        resultValue: null,
        resultTrialsCorrect: r.trialsCorrect,
        resultTrialsTotal: r.trialsTotal,
      };
    case "percent":
      return {
        resultValue: ((r.trialsCorrect / r.trialsTotal) * 100).toFixed(2),
        resultTrialsCorrect: r.trialsCorrect,
        resultTrialsTotal: r.trialsTotal,
      };
    case "frequency":
      return {
        resultValue: String(r.count),
        resultTrialsCorrect: null,
        resultTrialsTotal: null,
      };
    case "duration":
      return {
        resultValue: String(r.seconds),
        resultTrialsCorrect: null,
        resultTrialsTotal: null,
      };
    case "rate":
      return {
        resultValue: (r.count / r.minutes).toFixed(2),
        resultTrialsCorrect: null,
        resultTrialsTotal: null,
      };
    case "rubric":
      return {
        resultValue: String(r.level),
        resultTrialsCorrect: null,
        resultTrialsTotal: null,
      };
    case "interval":
      return {
        resultValue: ((r.observed / r.total) * 100).toFixed(2),
        resultTrialsCorrect: null,
        resultTrialsTotal: null,
      };
  }
}

// Display label + unit per measurement type. Used by the dev panel and the
// capture UI to render the criterion line ("Target: 80% across 4 of 5 trials").
export function measurementLabel(t: MeasurementType): {
  label: string;
  unit: string;
} {
  switch (t) {
    case "trial":
      return { label: "Trials correct", unit: "of total" };
    case "percent":
      return { label: "Percent correct", unit: "%" };
    case "frequency":
      return { label: "Frequency", unit: "events" };
    case "duration":
      return { label: "Duration", unit: "seconds" };
    case "rate":
      return { label: "Rate", unit: "per minute" };
    case "rubric":
      return { label: "Rubric level", unit: "" };
    case "interval":
      return { label: "Intervals observed", unit: "of total" };
  }
}
