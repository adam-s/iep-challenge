// Texas SPED Support export contract.
//
// `toTexasRow(interaction, goal, opts?)` emits a structured row matching one
// of Texas's published Feb 2025 data-collection forms. CSV / PDF rendering
// is post-Stage-2; this module returns a typed row so the contract is
// testable without committing to a file format.
//
// Texas-mode flag: opts.texas defaults to "extended" (emits our internal
// extras like Student/provider/Episode for app-internal display); pass
// "strict" to emit ONLY the columns the published Texas form actually has —
// Trial-by-Trial and Task Analysis are session-grouped and goal-centric,
// so they have no Student or provider header columns at all.
//
// Texas labels are verbatim per the Stage 2 survey (extracted via
// pdftotext -layout against the Feb 2025 PDFs). When Texas labels something
// "Setting/ Activity" with a literal space after the slash we collapse to
// "Setting/Activity" for ergonomic consumption — this is the only allowed
// massaging and is documented at the call site.
//
// Texas form citations (verified Feb 2025 / Dec 2024 path stamps):
// - Template index:    https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection
// - Trial-by-Trial:    https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-trial-by-trial-recording.pdf
// - Frequency:         https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-frequency-recording.pdf
// - Duration:          https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-duration-recording.pdf
// - Interval (MTS/WI/PI): https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-interval-recording.pdf
// - Task Analysis:     https://spedsupport.tea.texas.gov/sites/default/files/2024-12/task-analysis-form.docx (Word, NOT PDF)
// - ABC Recording:     https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-abc-recording.pdf
// - Hierarchy of Cueing and Prompting (cueing + prompting tiers):
//   https://spedsupport.tea.texas.gov/sites/default/files/2023-10/Hierarchy-of-Cueing-and-Prompting.pdf
// - Q&A IEP Measurable Annual Goals (Feb 2025, four critical components):
//   https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf

import type {
  IntervalMethod,
  MeasurementType,
  PromptLevel,
} from "./measurement";

type GoalDomain =
  | "academic"
  | "behavior"
  | "communication"
  | "motor"
  | "sel"
  | "adaptive"
  | "transition";

export type TexasMode = "strict" | "extended";

export type TexasExportInteraction = {
  capturedAt: Date | string;
  setting: string | null;
  promptLevel: PromptLevel;
  resultValue: string | null;
  resultTrialsCorrect: number | null;
  resultTrialsTotal: number | null;
  durationMinutes: number | null;
  groupSize: number;
  notes: string | null;
  metadata: Record<string, unknown>;
  studentDisplay: string;
  providerDisplay: string;
};

export type TexasExportGoal = {
  statement: string;
  domain: GoalDomain;
  measurementType: MeasurementType;
};

export type TexasExportRow = {
  template: string;
  fields: Record<string, string | number | null>;
  detail: Array<Record<string, string | number | boolean | null>>;
};

// Texas Task Analysis form's 5-letter Support Code legend (verbatim from
// task-analysis-form.docx, Dec 2024):
//   I-independent, V-verbal direction, G-gesture assist, M-adult model, P-physical assist
// Our 6-value enum collapses lossily into Texas's 5 letters (partial_physical
// and full_physical both map to "P" — Texas does not split them).
const PROMPT_LEVEL_TO_TEXAS_CODE: Record<PromptLevel, "I" | "V" | "G" | "M" | "P"> = {
  independent: "I",
  verbal: "V",
  gestural: "G",
  model: "M",
  partial_physical: "P",
  full_physical: "P",
};

const PROMPT_LEVEL_TO_TEXAS_LONG: Record<PromptLevel, string> = {
  independent: "Independent",
  verbal: "Verbal direction",
  gestural: "Gesture assist",
  model: "Adult model",
  partial_physical: "Physical assist (partial)",
  full_physical: "Physical assist (full)",
};

export function texasPromptCode(level: PromptLevel): "I" | "V" | "G" | "M" | "P" {
  return PROMPT_LEVEL_TO_TEXAS_CODE[level];
}

export function texasPromptLong(level: PromptLevel): string {
  return PROMPT_LEVEL_TO_TEXAS_LONG[level];
}

// Texas labels the data-collector column differently across templates:
// academic → "Teacher", behavior/sel → "Observer",
// communication/motor/adaptive/transition → "Provider".
export function texasProviderLabel(domain: GoalDomain): string {
  switch (domain) {
    case "academic":
      return "Teacher";
    case "behavior":
    case "sel":
      return "Observer";
    case "communication":
    case "motor":
    case "adaptive":
    case "transition":
      return "Provider";
  }
}

// Verbatim Texas form names per measurement type.
function templateForType(t: MeasurementType): string {
  switch (t) {
    case "trial":
    case "percent":
      return "Trial-by-Trial Recording";
    case "frequency":
      return "Frequency Recording";
    case "duration":
      return "Duration Recording";
    case "rate":
      return "Frequency Recording (rate)";
    case "rubric":
      return "Sample Grading Rubric";
    case "interval":
      return "Interval Recording";
  }
}

// Verbatim purpose statement per template, lifted from the Texas PDF header
// instructional text. Used by the InfoPanel as a tooltip / subtitle.
export function texasTemplatePurpose(t: MeasurementType): string {
  switch (t) {
    case "trial":
    case "percent":
      return "Trial-by-trial recording is used to capture each opportunity to perform a target skill, marking the response and any support level used.";
    case "frequency":
      return "Frequency recording is a way to measure the number of times a behavior occurs within a given period and is best for behaviors with a distinct beginning and end.";
    case "duration":
      return "Duration recording captures how long a behavior lasts; record the start and end times of each instance.";
    case "rate":
      return "Rate is frequency expressed per unit time (count divided by length of observation).";
    case "rubric":
      return "Rubric scoring is used when a behavior or skill is best described against anchored levels.";
    case "interval":
      return "Interval recording divides an observation period into equal intervals and notes whether the behavior occurred. This form is set up for 10 intervals per observation.";
  }
}

type TrialEntry = { correct: boolean; promptLevel?: PromptLevel };
type IntervalEpisode = {
  startedAt?: string;
  endedAt?: string;
  observed?: boolean;
};
type StepEntry = { name: string; promptLevel: PromptLevel };
type IntervalRecording = {
  method: IntervalMethod;
  intervalCount: number;
  observationLengthMin: number;
  cells: Array<{ index: number; observed: boolean }>;
};

function getArray<T>(meta: Record<string, unknown>, key: string): T[] {
  const v = meta[key];
  return Array.isArray(v) ? (v as T[]) : [];
}

function pickHeader(
  texas: TexasMode,
  strictKeys: Record<string, string | number | null>,
  extendedKeys: Record<string, string | number | null>,
): Record<string, string | number | null> {
  return texas === "strict" ? strictKeys : { ...extendedKeys, ...strictKeys };
}

function trialPercentResult(
  correct: number | null,
  total: number | null,
): string | null {
  if (correct == null || total == null || total === 0) return null;
  // Texas trial-by-trial sheet emits ONE cell labeled "% (or ratio)" — render
  // as ratio when total <= 10 (matches the printed 10-cell grid), else percent.
  return total <= 10
    ? `${correct}/${total}`
    : `${((correct / total) * 100).toFixed(0)}%`;
}

// When the capture flow only collected the headline (correct=N of total=M)
// but not per-trial detail, expand into N successes followed by (M-N) misses
// so the printed 10-cell response row isn't blank. The synthesized array
// preserves the count exactly; it does not claim WHICH specific trials
// succeeded — a teacher who captured per-trial detail in the UI overrides
// this synthesis automatically because the metadata.trials path wins first.
function synthesizeTrials(
  correct: number | null,
  total: number | null,
): TrialEntry[] {
  if (correct == null || total == null || total <= 0) return [];
  const c = Math.max(0, Math.min(correct, total));
  return Array.from({ length: total }, (_, i) => ({ correct: i < c }));
}

// Pull HH:MM from either a Date instance or an ISO timestamp string. The DB
// returns capturedAt as a Date in tests but JSON-serializes to a string
// over the wire — both code paths must produce a non-null Time cell.
function extractTimeHHMM(value: Date | string): string | null {
  const d = typeof value === "string" ? new Date(value) : value;
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function toTexasRow(
  interaction: TexasExportInteraction,
  goal: TexasExportGoal,
  opts: { texas?: TexasMode } = {},
): TexasExportRow {
  const texas = opts.texas ?? "extended";
  const providerLabel = texasProviderLabel(goal.domain);
  const date =
    typeof interaction.capturedAt === "string"
      ? interaction.capturedAt
      : interaction.capturedAt.toISOString();

  const supportCode = texasPromptCode(interaction.promptLevel);
  let fields: Record<string, string | number | null> = {};
  let detail: Array<Record<string, string | number | boolean | null>> = [];

  switch (goal.measurementType) {
    case "trial":
    case "percent": {
      // Texas Trial-by-Trial: header is "Goal:" + "Date:". No Student / Setting /
      // Observer columns — the form is goal-centric. % (or ratio) is one cell.
      const ratio = trialPercentResult(
        interaction.resultTrialsCorrect,
        interaction.resultTrialsTotal,
      );
      fields = pickHeader(
        texas,
        {
          Goal: goal.statement,
          Date: date,
          "% (or ratio)": ratio,
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Setting/Activity": interaction.setting,
          "Support Code": supportCode,
        },
      );
      // Use captured per-trial detail when present; otherwise synthesize a
      // faithful + / − pattern from the headline correct/total counts. The
      // synthesized cells claim N successes total — they don't claim WHICH
      // specific trials succeeded (we'd be fabricating that). A teacher who
      // wants per-trial accuracy can use the per-trial grid in the capture UI.
      const captured = getArray<TrialEntry>(interaction.metadata, "trials");
      const trials =
        captured.length > 0
          ? captured
          : synthesizeTrials(
              interaction.resultTrialsCorrect,
              interaction.resultTrialsTotal,
            );
      detail = trials.map((t, i) => ({
        Trial: i + 1,
        Response: t.correct ? "+" : "−",
        ...(t.promptLevel
          ? { "Support Code": texasPromptCode(t.promptLevel) }
          : {}),
      }));
      break;
    }
    case "frequency": {
      // Texas Frequency: Date / Time / Setting/ Activity / Length of Observation
      // / Tally / Total. Notes is a footer field, not a row column. Texas's
      // Tally cell is a per-occurrence tick mark set (e.g., "||||"); Total
      // is the integer count. Render Tally as ticks so an exported row looks
      // like the printed Texas form rather than two cells with the same digit.
      //
      // Defense against bad numerics: a non-integer like "3.5" would
      // truncate Tally to 3 ticks while Total displays "3.5" — disagreement
      // between the cells. Coerce to a finite non-negative integer for both.
      const rawTotal = interaction.resultValue
        ? Number(interaction.resultValue)
        : null;
      const totalCount =
        rawTotal != null && Number.isFinite(rawTotal) && rawTotal >= 0
          ? Math.floor(rawTotal)
          : null;
      fields = pickHeader(
        texas,
        {
          Date: date,
          // Earlier this was null for any string capturedAt — which is the
          // shape we always get back from the DB. Parse and format
          // unconditionally so the Time cell on the form actually fills.
          Time: extractTimeHHMM(interaction.capturedAt),
          "Setting/Activity": interaction.setting,
          "Length of Observation": interaction.durationMinutes,
          Tally:
            totalCount != null ? "|".repeat(Math.min(50, totalCount)) : null,
          Total: totalCount,
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Support Code": supportCode,
        },
      );
      break;
    }
    case "duration": {
      // Texas Duration: Date / Setting/ Activity / Start Time / End Time /
      // Total Minutes / Notes. We store seconds internally; convert at export.
      // Emit one decimal so 30s → 0.5, 90s → 1.5 (rounded-to-integer would
      // claim 0 / 1 / 2 minutes for those, hiding meaningful trend slope).
      //
      // Defense against bad numerics: a corrupt seconds value (NaN from a
      // direct DB write that bypassed the API's Zod) would silently render
      // as null on the wire, masking the corruption. Render an explicit
      // null only for null input; coerce any non-finite to 0 (visible).
      const totalMinutes = (() => {
        if (interaction.resultValue == null) return null;
        const seconds = Number(interaction.resultValue);
        if (!Number.isFinite(seconds)) return 0;
        return Number((seconds / 60).toFixed(1));
      })();
      const intervals = getArray<IntervalEpisode>(
        interaction.metadata,
        "intervals",
      );
      fields = pickHeader(
        texas,
        {
          Date: date,
          "Setting/Activity": interaction.setting,
          "Total Minutes": totalMinutes,
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Support Code": supportCode,
        },
      );
      detail = intervals.map((iv) => ({
        "Start Time": iv.startedAt ?? null,
        "End Time": iv.endedAt ?? null,
      }));
      break;
    }
    case "interval": {
      // Texas Interval (MTS/WI/PI): one of three sub-modes; 10-cell +/- grid;
      // "Length of Observation" header field; "Interval Duration" derived.
      const ir = interaction.metadata.intervalRecording as
        | IntervalRecording
        | undefined;
      const observationMin = ir?.observationLengthMin ?? null;
      const intervalDurationMin =
        ir && ir.observationLengthMin > 0
          ? +(ir.observationLengthMin / ir.intervalCount).toFixed(2)
          : null;
      const observedCount = ir
        ? ir.cells.filter((c) => c.observed).length
        : interaction.resultTrialsCorrect ?? null;
      fields = pickHeader(
        texas,
        {
          Method: ir?.method ?? null,
          Date: date,
          "Setting/Activity": interaction.setting,
          "Length of Observation": observationMin,
          "Interval Duration": intervalDurationMin,
          Total: observedCount,
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Support Code": supportCode,
        },
      );
      detail =
        ir?.cells.map((c) => ({
          Interval: c.index,
          Mark: c.observed ? "+" : "−",
        })) ?? [];
      break;
    }
    case "rate": {
      fields = pickHeader(
        texas,
        {
          Date: date,
          "Setting/Activity": interaction.setting,
          "Length of Observation": interaction.durationMinutes,
          "Rate (per min)": interaction.resultValue,
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Support Code": supportCode,
        },
      );
      break;
    }
    case "rubric": {
      // Task Analysis rubric: "Steps" + "Support Code" (single letter), with
      // the verbatim Texas legend rendered as a row.
      const steps = getArray<StepEntry>(interaction.metadata, "steps");
      fields = pickHeader(
        texas,
        {
          Goal: goal.statement,
          Date: date,
          "Rubric level": interaction.resultValue,
          Legend:
            "I-independent, V-verbal direction, G-gesture assist, M-adult model, P-physical assist",
          Notes: interaction.notes,
        },
        {
          Student: interaction.studentDisplay,
          [providerLabel]: interaction.providerDisplay,
          "Setting/Activity": interaction.setting,
        },
      );
      detail = steps.map((s, i) => ({
        Steps: `${i + 1}. ${s.name}`,
        "Support Code": texasPromptCode(s.promptLevel),
      }));
      break;
    }
  }

  // ABC fields ride on every behavior-domain row when present — the Texas
  // A-B-C form has FIVE columns (Date/Time, Setting, Antecedent, Behavior,
  // Consequence, Effect). Effect is required at the schema level.
  const abc = interaction.metadata.abc as
    | {
        antecedent: string;
        behavior: string;
        consequence: string;
        effect: string;
      }
    | undefined;
  if (abc && goal.domain === "behavior") {
    fields["Date/Time"] = date;
    fields["Setting"] = interaction.setting;
    fields["Antecedent"] = abc.antecedent;
    fields["Behavior"] = abc.behavior;
    fields["Consequence"] = abc.consequence;
    fields["Effect"] = abc.effect;
  }

  return { template: templateForType(goal.measurementType), fields, detail };
}
