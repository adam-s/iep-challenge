import type { MeasurementResult, MeasurementType } from "./types";

// Default-result factory — what the capture surface starts with for a goal
// of a given measurement type. The save button stays disabled until the
// result diverges from this default.
export function defaultResultFor(t: MeasurementType): MeasurementResult {
  switch (t) {
    case "trial":
      return { kind: "trial", trialsCorrect: 0, trialsTotal: 0 };
    case "percent":
      return { kind: "percent", trialsCorrect: 0, trialsTotal: 0 };
    case "frequency":
      return { kind: "frequency", count: 0 };
    case "duration":
      return { kind: "duration", seconds: 0 };
    case "rate":
      return { kind: "rate", count: 0, minutes: 1 };
    case "rubric":
      return { kind: "rubric", level: 0, max: 5 };
    case "interval":
      return { kind: "interval", method: "PI", observed: 0, total: 10 };
  }
}

// Has the teacher entered something worth saving?
export function isResultEmpty(r: MeasurementResult): boolean {
  switch (r.kind) {
    case "trial":
    case "percent":
      return r.trialsTotal === 0;
    case "frequency":
      return r.count === 0;
    case "duration":
      return r.seconds === 0;
    case "rate":
      return r.count === 0;
    case "rubric":
      return r.level === 0;
    case "interval":
      return r.observed === 0 && r.total === 0;
  }
}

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

export function promptLevelLabel(p: string): string {
  switch (p) {
    case "independent":
      return "Independent";
    case "verbal":
      return "Verbal";
    case "gestural":
      return "Gestural";
    case "model":
      return "Model";
    case "partial_physical":
      return "Partial physical";
    case "full_physical":
      return "Full physical";
    default:
      return p;
  }
}
