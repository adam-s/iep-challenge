// SMART goal draft — sample data for the goal-builder form surface. Ported
// from the prototype's composer sample data; fictional fixtures.

export type SmartCriterion = {
  key: "specific" | "measurable" | "achievable" | "relevant" | "time-bound";
  label: string;
  met: boolean;
  hint: string;
};

export const draftGoal = {
  area: "Reading · oral reading fluency",
  textDraft:
    "By June 2026, given grade-level passages from the third-grade benchmark set, Alex will read 70 words correctly per minute on three consecutive weekly probes.",
  baseline: "48 wpm (February 12, 2026)",
  aim: "70 wpm",
  measurementSource: "AIMSweb Plus · CBM-R",
  cadence: "Weekly",
  smart: [
    { key: "specific", label: "Specific", met: true, hint: "Names exactly what Alex will do (read passages) under what conditions (grade-level, benchmark set)." },
    { key: "measurable", label: "Measurable", met: true, hint: "Words per minute is observable and countable; we have a measurement source." },
    { key: "achievable", label: "Achievable", met: true, hint: "70 wpm is +22 from the baseline. At the current slope (+1.2 wpm/week) this is reachable by June." },
    { key: "relevant", label: "Relevant", met: true, hint: "Reading fluency is the area named in the present-levels statement." },
    { key: "time-bound", label: "Time-bound", met: true, hint: "June 2026 deadline; weekly probes give us 14 data points to read the trend." },
  ] satisfies SmartCriterion[],
  variants: [
    { label: "Less ambitious — 65 wpm by June", reason: "Stays above current trajectory but with safer cushion." },
    { label: "More ambitious — 75 wpm by June", reason: "Stretch goal; would require an additional reading block." },
    { label: "Different unit — passages above grade level at 60 wpm", reason: "Shifts the measure toward comprehension under load." },
  ],
};
