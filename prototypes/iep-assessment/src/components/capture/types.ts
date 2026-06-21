// Shared types for the capture flow + dev panel. Mirrors API response shapes.

import type { MeasurementType, PromptLevel } from "@/lib/measurement";

export type Student = {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
};

export type Goal = {
  id: string;
  tenantId: string;
  domain:
    | "academic"
    | "behavior"
    | "communication"
    | "motor"
    | "sel"
    | "adaptive"
    | "transition";
  statement: string;
  baseline: string | null;
  target: string | null;
  measurementType: MeasurementType;
  criterionValue: string | null;
  criterionUnit: string | null;
  reportingCadence: string | null;
};

export type Interaction = {
  id: string;
  studentId: string;
  goalId: string;
  capturedAt: string;
  promptLevel: PromptLevel;
  resultValue: string | null;
  resultTrialsCorrect: number | null;
  resultTrialsTotal: number | null;
  setting: string | null;
  groupSize: number;
};

// Optional per-detail arrays. When populated they flow into the Texas form
// PDF (per-trial grid, Steps table, Start/End time cells). When empty, the
// PDF synthesizes faithful counts from the headline (see toTexasRow).
export type TrialDetail = { correct: boolean; promptLevel?: PromptLevel };
export type StepDetail = { name: string; promptLevel: PromptLevel };
export type EpisodeDetail = { startedAt: string; endedAt: string };

export type ResultInputState =
  | {
      kind: "trial";
      trialsCorrect: number;
      trialsTotal: number;
      trials?: TrialDetail[];
    }
  | {
      kind: "percent";
      trialsCorrect: number;
      trialsTotal: number;
      trials?: TrialDetail[];
    }
  | { kind: "frequency"; count: number }
  | { kind: "duration"; seconds: number; episodes?: EpisodeDetail[] }
  | { kind: "rate"; count: number; minutes: number }
  | { kind: "rubric"; level: number; max: number; steps?: StepDetail[] }
  | {
      kind: "interval";
      method: "MTS" | "WI" | "PI";
      observed: number;
      total: number;
      observationLengthMin: number;
      cells: Array<{ index: number; observed: boolean }>;
    };

export function defaultResultFor(t: MeasurementType): ResultInputState {
  switch (t) {
    case "trial":
      return { kind: "trial", trialsCorrect: 0, trialsTotal: 5 };
    case "percent":
      return { kind: "percent", trialsCorrect: 0, trialsTotal: 5 };
    case "frequency":
      return { kind: "frequency", count: 0 };
    case "duration":
      return { kind: "duration", seconds: 0 };
    case "rate":
      return { kind: "rate", count: 0, minutes: 1 };
    case "rubric":
      // Pre-populate with five blank step rows so the Texas Task Analysis
      // form has a starting structure. Teachers can rename + add/remove.
      return {
        kind: "rubric",
        level: 0,
        max: 3,
        steps: Array.from({ length: 5 }, () => ({
          name: "",
          promptLevel: "independent" as const,
        })),
      };
    case "interval":
      return {
        kind: "interval",
        method: "WI",
        observed: 0,
        total: 10,
        observationLengthMin: 20,
        cells: Array.from({ length: 10 }, (_, i) => ({
          index: i + 1,
          observed: false,
        })),
      };
  }
}
