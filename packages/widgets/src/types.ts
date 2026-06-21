import { z } from "zod";
import type { ComponentType } from "react";

/**
 * Types and Zod schemas only — no React. Imported by the server-side
 * queries layer to validate JSON in/out of SQLite. Widget React components
 * live in `./registry` and the per-widget `.tsx` files; they bring React
 * client APIs (`useState`, `useEffect`) with them, which means anything
 * importing them transitively must be a client component. Keeping this
 * module React-free is what lets server code call `validateItems` /
 * `validateValues` without poisoning the import graph.
 */

// ---- generic component prop shapes ---------------------------------------

export type ConfigureProps<C> = {
  config: C;
  onChange: (next: C) => void;
};

export type RunProps<C, V> = {
  config: C;
  value: V | undefined;
  onChange: (next: V) => void;
};

export type WidgetDefinition<C, V> = {
  kind: string;
  label: string;
  description: string;
  defaultConfig: C;
  configSchema: z.ZodType<C>;
  valueSchema: z.ZodType<V>;
  Configure: ComponentType<ConfigureProps<C>>;
  Run: ComponentType<RunProps<C, V>>;
};

// ---- template + result envelope shapes -----------------------------------

export const templateItemSchema = z.object({
  instanceId: z.string().min(1),
  kind: z.string().min(1),
  config: z.unknown(),
});

export type TemplateItem = z.infer<typeof templateItemSchema>;

export const templateItemsSchema = z.array(templateItemSchema);

export type ResultValues = Record<string, unknown>;
export const resultValuesSchema = z.record(z.string(), z.unknown());

// ---- per-widget schemas (single source of truth) -------------------------

export const counterConfigSchema = z.object({
  label: z.string(),
  min: z.number().nullable(),
  max: z.number().nullable(),
  step: z.number().positive(),
});
export type CounterConfig = z.infer<typeof counterConfigSchema>;

export const counterValueSchema = z.object({
  count: z.number().int(),
});
export type CounterValue = z.infer<typeof counterValueSchema>;

export const stopwatchConfigSchema = z.object({
  label: z.string(),
});
export type StopwatchConfig = z.infer<typeof stopwatchConfigSchema>;

export const stopwatchValueSchema = z.object({
  seconds: z.number().min(0),
});
export type StopwatchValue = z.infer<typeof stopwatchValueSchema>;

export const textNoteConfigSchema = z.object({
  label: z.string(),
  placeholder: z.string(),
  rows: z.number().int().min(1).max(20),
});
export type TextNoteConfig = z.infer<typeof textNoteConfigSchema>;

export const textNoteValueSchema = z.object({
  text: z.string(),
});
export type TextNoteValue = z.infer<typeof textNoteValueSchema>;

// ---- prompt-level legends (Texas SPED Support) ---------------------------

// Six-level legend, used by Trial-by-Trial convention. Source:
// prototypes/iep-assessment/src/lib/measurement.ts; cited to Texas
// SPED Support's Hierarchy of Cueing and Prompting (Oct 2023 rev) and
// Task Analysis form (Dec 2024 rev) in definitions.ts.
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

// Five-letter legend printed on TEA's Task Analysis form. Partial / full
// physical aren't split on this form — both map to "P-physical assist".
export const TASK_ANALYSIS_LEVELS = [
  "independent",
  "verbal",
  "gestural",
  "model",
  "physical",
] as const;
export type TaskAnalysisLevel = (typeof TASK_ANALYSIS_LEVELS)[number];
export const taskAnalysisLevelSchema = z.enum(TASK_ANALYSIS_LEVELS);

// ---- Texas: Frequency recording ------------------------------------------

export const frequencyConfigSchema = z.object({
  targetBehavior: z.string(),
});
export type FrequencyConfig = z.infer<typeof frequencyConfigSchema>;

export const frequencyValueSchema = z.object({
  setting: z.string(),
  observationMinutes: z.number().int().min(0),
  count: z.number().int().min(0),
  notes: z.string().optional(),
});
export type FrequencyValue = z.infer<typeof frequencyValueSchema>;

// ---- Texas: Duration recording -------------------------------------------

export const durationEpisodeSchema = z.object({
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime(),
});
export type DurationEpisode = z.infer<typeof durationEpisodeSchema>;

export const durationConfigSchema = z.object({
  targetBehavior: z.string(),
});
export type DurationConfig = z.infer<typeof durationConfigSchema>;

export const durationValueSchema = z.object({
  setting: z.string(),
  episodes: z.array(durationEpisodeSchema),
  notes: z.string().optional(),
});
export type DurationValue = z.infer<typeof durationValueSchema>;

// ---- Texas: Interval recording (MTS / WI / PI) ---------------------------

export const INTERVAL_METHODS = ["MTS", "WI", "PI"] as const;
export type IntervalMethod = (typeof INTERVAL_METHODS)[number];
export const intervalMethodSchema = z.enum(INTERVAL_METHODS);

export const intervalConfigSchema = z.object({
  targetBehavior: z.string(),
  method: intervalMethodSchema,
  intervalCount: z.number().int().min(1).max(60),
  observationMinutes: z.number().int().min(1),
});
export type IntervalConfig = z.infer<typeof intervalConfigSchema>;

export const intervalValueSchema = z.object({
  setting: z.string(),
  cells: z.array(z.boolean()),
});
export type IntervalValue = z.infer<typeof intervalValueSchema>;

// ---- Texas: Trial-by-Trial recording -------------------------------------

export const TRIAL_RESPONSES = ["+", "-", "NR"] as const;
export type TrialResponse = (typeof TRIAL_RESPONSES)[number];
export const trialResponseSchema = z.enum(TRIAL_RESPONSES);

export const trialEntrySchema = z.object({
  response: trialResponseSchema,
  promptLevel: promptLevelSchema.optional(),
});
export type TrialEntry = z.infer<typeof trialEntrySchema>;

export const trialByTrialConfigSchema = z.object({
  goal: z.string(),
  trialCount: z.number().int().min(1).max(40),
  showPromptLevels: z.boolean(),
});
export type TrialByTrialConfig = z.infer<typeof trialByTrialConfigSchema>;

export const trialByTrialValueSchema = z.object({
  trials: z.array(trialEntrySchema),
  notes: z.string().optional(),
});
export type TrialByTrialValue = z.infer<typeof trialByTrialValueSchema>;

// ---- Texas: Task Analysis ------------------------------------------------

export const taskAnalysisConfigSchema = z.object({
  goal: z.string(),
  steps: z.array(z.string().min(1)),
});
export type TaskAnalysisConfig = z.infer<typeof taskAnalysisConfigSchema>;

export const taskAnalysisValueSchema = z.object({
  rubricLevel: z.string().optional(),
  supports: z.array(taskAnalysisLevelSchema),
  notes: z.string().optional(),
});
export type TaskAnalysisValue = z.infer<typeof taskAnalysisValueSchema>;

// ---- Texas: A-B-C recording ----------------------------------------------

export const abcIncidentSchema = z.object({
  when: z.string().datetime(),
  setting: z.string(),
  antecedent: z.string(),
  behavior: z.string(),
  consequence: z.string(),
  effect: z.string(),
});
export type AbcIncident = z.infer<typeof abcIncidentSchema>;

export const abcConfigSchema = z.object({
  targetBehavior: z.string().optional(),
});
export type AbcConfig = z.infer<typeof abcConfigSchema>;

export const abcValueSchema = z.object({
  incidents: z.array(abcIncidentSchema),
});
export type AbcValue = z.infer<typeof abcValueSchema>;

// ---- Tier 1: Rating (Likert-shape — DBR / MAS / QABF / Vineland) ---------

export const ratingConfigSchema = z.object({
  label: z.string(),
  min: z.number().int(),
  max: z.number().int(),
  step: z.number().positive(),
  anchorLow: z.string(),
  anchorMid: z.string().optional(),
  anchorHigh: z.string(),
});
export type RatingConfig = z.infer<typeof ratingConfigSchema>;

export const ratingValueSchema = z.object({
  score: z.number(),
});
export type RatingValue = z.infer<typeof ratingValueSchema>;

// ---- Tier 1: Choice (single-select from options) -------------------------

export const choiceConfigSchema = z.object({
  label: z.string(),
  options: z.array(z.string().min(1)),
  placeholder: z.string().optional(),
});
export type ChoiceConfig = z.infer<typeof choiceConfigSchema>;

export const choiceValueSchema = z.object({
  value: z.string(),
});
export type ChoiceValue = z.infer<typeof choiceValueSchema>;

// ---- Tier 1: Checklist (multi-select from options) -----------------------

export const checklistConfigSchema = z.object({
  label: z.string(),
  options: z.array(z.string().min(1)),
});
export type ChecklistConfig = z.infer<typeof checklistConfigSchema>;

export const checklistValueSchema = z.object({
  selected: z.array(z.string()),
});
export type ChecklistValue = z.infer<typeof checklistValueSchema>;

// ---- Tier 1: Number with units (CBM probes — WCPM, EPM, raw scores) ------

export const numberConfigSchema = z.object({
  label: z.string(),
  unit: z.string().optional(),
  min: z.number().nullable(),
  max: z.number().nullable(),
  step: z.number().positive(),
  benchmark: z.number().nullable(),
});
export type NumberConfig = z.infer<typeof numberConfigSchema>;

export const numberValueSchema = z.object({
  value: z.number(),
});
export type NumberValue = z.infer<typeof numberValueSchema>;

// ---- Tier 2: Rubric (anchor-based ordinal — handwriting, social, etc.) ---

export const rubricLevelSchema = z.object({
  score: z.number(),
  name: z.string().min(1),
  description: z.string(),
});
export type RubricLevel = z.infer<typeof rubricLevelSchema>;

export const rubricConfigSchema = z.object({
  label: z.string(),
  levels: z.array(rubricLevelSchema).min(2),
});
export type RubricConfig = z.infer<typeof rubricConfigSchema>;

export const rubricValueSchema = z.object({
  score: z.number(),
  anchorName: z.string(),
});
export type RubricValue = z.infer<typeof rubricValueSchema>;

// ---- Tier 2: Latency (prompt → response delay) ---------------------------

export const latencyConfigSchema = z.object({
  label: z.string(),
  promptLabel: z.string().optional(),
  responseLabel: z.string().optional(),
});
export type LatencyConfig = z.infer<typeof latencyConfigSchema>;

export const latencyValueSchema = z.object({
  seconds: z.number().min(0),
});
export type LatencyValue = z.infer<typeof latencyValueSchema>;

// ---- Tier 2: Date / DateTime --------------------------------------------

export const dateConfigSchema = z.object({
  label: z.string(),
  withTime: z.boolean(),
});
export type DateConfig = z.infer<typeof dateConfigSchema>;

export const dateValueSchema = z.object({
  value: z.string(),
});
export type DateValue = z.infer<typeof dateValueSchema>;

// ---- Tier 2: Mastery row (items × small ordinal — VB-MAPP / ABLLS-R) ----

export const masteryRowConfigSchema = z.object({
  label: z.string(),
  items: z.array(z.string().min(1)).min(1),
  maxScore: z.number().int().min(1).max(10),
});
export type MasteryRowConfig = z.infer<typeof masteryRowConfigSchema>;

export const masteryRowValueSchema = z.object({
  scores: z.array(z.number()),
});
export type MasteryRowValue = z.infer<typeof masteryRowValueSchema>;

// ---- Tier 3: Thermometer (1-5 with color + emoji — SEL check-ins) -------

export const thermometerConfigSchema = z.object({
  label: z.string(),
  scale: z.number().int().min(2).max(10),
  emoji: z.array(z.string()).optional(),
});
export type ThermometerConfig = z.infer<typeof thermometerConfigSchema>;

export const thermometerValueSchema = z.object({
  value: z.number().int(),
});
export type ThermometerValue = z.infer<typeof thermometerValueSchema>;

// ---- Tier 3: Zone picker (Zones of Regulation — 4 colored zones) --------

export const ZONES = ["blue", "green", "yellow", "red"] as const;
export type Zone = (typeof ZONES)[number];
export const zoneSchema = z.enum(ZONES);

export const zonePickerConfigSchema = z.object({
  label: z.string(),
});
export type ZonePickerConfig = z.infer<typeof zonePickerConfigSchema>;

export const zonePickerValueSchema = z.object({
  zone: zoneSchema,
});
export type ZonePickerValue = z.infer<typeof zonePickerValueSchema>;

// ---- Tier 3: Prompt-level pick (standalone — 5- or 6-letter legend) -----

export const promptLevelConfigSchema = z.object({
  label: z.string(),
  hierarchy: z.enum(["5-letter", "6-letter"]),
});
export type PromptLevelConfig = z.infer<typeof promptLevelConfigSchema>;

export const promptLevelValueSchema = z.object({
  level: z.string(),
});
export type PromptLevelValue = z.infer<typeof promptLevelValueSchema>;

// ---- kind → schema maps + validate functions -----------------------------

import type { ZodTypeAny } from "zod";

export const KIND_CONFIG_SCHEMAS: Record<string, ZodTypeAny> = {
  counter: counterConfigSchema,
  stopwatch: stopwatchConfigSchema,
  "text-note": textNoteConfigSchema,
  frequency: frequencyConfigSchema,
  duration: durationConfigSchema,
  interval: intervalConfigSchema,
  "trial-by-trial": trialByTrialConfigSchema,
  "task-analysis": taskAnalysisConfigSchema,
  abc: abcConfigSchema,
  rating: ratingConfigSchema,
  choice: choiceConfigSchema,
  checklist: checklistConfigSchema,
  number: numberConfigSchema,
  rubric: rubricConfigSchema,
  latency: latencyConfigSchema,
  date: dateConfigSchema,
  "mastery-row": masteryRowConfigSchema,
  thermometer: thermometerConfigSchema,
  "zone-picker": zonePickerConfigSchema,
  "prompt-level": promptLevelConfigSchema,
};

export const KIND_VALUE_SCHEMAS: Record<string, ZodTypeAny> = {
  counter: counterValueSchema,
  stopwatch: stopwatchValueSchema,
  "text-note": textNoteValueSchema,
  frequency: frequencyValueSchema,
  duration: durationValueSchema,
  interval: intervalValueSchema,
  "trial-by-trial": trialByTrialValueSchema,
  "task-analysis": taskAnalysisValueSchema,
  abc: abcValueSchema,
  rating: ratingValueSchema,
  choice: choiceValueSchema,
  checklist: checklistValueSchema,
  number: numberValueSchema,
  rubric: rubricValueSchema,
  latency: latencyValueSchema,
  date: dateValueSchema,
  "mastery-row": masteryRowValueSchema,
  thermometer: thermometerValueSchema,
  "zone-picker": zonePickerValueSchema,
  "prompt-level": promptLevelValueSchema,
};

export const WIDGET_KINDS: readonly string[] = Object.keys(KIND_CONFIG_SCHEMAS);

export function validateItems(items: TemplateItem[]): void {
  for (const item of items) {
    const schema = KIND_CONFIG_SCHEMAS[item.kind];
    if (!schema) throw new Error(`unknown widget kind: ${item.kind}`);
    schema.parse(item.config);
  }
}

export function validateValues(
  values: Record<string, unknown>,
  items: TemplateItem[],
): void {
  const byId = new Map(items.map((i) => [i.instanceId, i.kind] as const));
  for (const [instanceId, value] of Object.entries(values)) {
    const kind = byId.get(instanceId);
    if (!kind) continue;
    const schema = KIND_VALUE_SCHEMAS[kind];
    if (!schema) throw new Error(`unknown widget kind: ${kind}`);
    schema.parse(value);
  }
}
