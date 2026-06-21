import type { WidgetDefinition } from "./types.js";
import { counter } from "./widgets/counter.js";
import { stopwatch } from "./widgets/stopwatch.js";
import { textNote } from "./widgets/text-note.js";
import { frequency } from "./widgets/frequency.js";
import { duration } from "./widgets/duration.js";
import { interval } from "./widgets/interval.js";
import { trialByTrial } from "./widgets/trial-by-trial.js";
import { taskAnalysis } from "./widgets/task-analysis.js";
import { abc } from "./widgets/abc.js";
import { rating } from "./widgets/rating.js";
import { choice } from "./widgets/choice.js";
import { checklist } from "./widgets/checklist.js";
import { numberWidget } from "./widgets/number.js";
import { rubric } from "./widgets/rubric.js";
import { latency } from "./widgets/latency.js";
import { date } from "./widgets/date.js";
import { masteryRow } from "./widgets/mastery-row.js";
import { thermometer } from "./widgets/thermometer.js";
import { zonePicker } from "./widgets/zone-picker.js";
import { promptLevel } from "./widgets/prompt-level.js";

// Re-export types so client code can use a single import path
// (`@iep/widgets/registry` gives both components and types).
export * from "./types.js";

/**
 * React-component registry. Imports each widget's `.tsx` file, so this
 * module — and anything transitively importing it — must be a client
 * component. Server-side code that only needs schemas should import from
 * `@iep/widgets/types` instead.
 */

// Each entry is generic over its own Config/Value pair; we hand them out
// keyed by string at runtime.
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyWidget = WidgetDefinition<any, any>;
/* eslint-enable @typescript-eslint/no-explicit-any */

export const WIDGETS: Record<string, AnyWidget> = {
  [frequency.kind]: frequency,
  [duration.kind]: duration,
  [interval.kind]: interval,
  [trialByTrial.kind]: trialByTrial,
  [taskAnalysis.kind]: taskAnalysis,
  [abc.kind]: abc,
  [rating.kind]: rating,
  [choice.kind]: choice,
  [checklist.kind]: checklist,
  [numberWidget.kind]: numberWidget,
  [rubric.kind]: rubric,
  [latency.kind]: latency,
  [date.kind]: date,
  [masteryRow.kind]: masteryRow,
  [thermometer.kind]: thermometer,
  [zonePicker.kind]: zonePicker,
  [promptLevel.kind]: promptLevel,
  [counter.kind]: counter,
  [stopwatch.kind]: stopwatch,
  [textNote.kind]: textNote,
};

// Palette ordering: TEA forms → composability primitives → SEL /
// student-facing → simple primitives.
export const PALETTE: AnyWidget[] = [
  frequency,
  duration,
  interval,
  trialByTrial,
  taskAnalysis,
  abc,
  rating,
  choice,
  checklist,
  numberWidget,
  rubric,
  latency,
  date,
  masteryRow,
  thermometer,
  zonePicker,
  promptLevel,
  counter,
  stopwatch,
  textNote,
];

export function getWidget(kind: string): AnyWidget | undefined {
  return WIDGETS[kind];
}
