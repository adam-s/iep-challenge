// Curated phrase palette for the goal builder. Drag-and-drop chips slot
// into the four-component canvas (timeframe, conditions, observable
// behavior, criterion).
//
// Sources of phrasing:
//   - Texas SPED Support Q&A: IEP Measurable Annual Goals (Feb 2025).
//     https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf
//   - Recurrent stems from docs/deep-research/assessment/assessment-tools.md
//     (the universal interaction-log synthesis).
//
// Editorial rule: chips must read as a *fragment* that composes into the
// Texas Q&A pattern produced by composeGoalStatement():
//   "[Timeframe], [conditions], the student will [observable_behavior],
//    [criterion]."
//
// Domain and measurement-type keys are loose filters — when the user has
// picked a domain or measurement, the palette ranks domain-specific
// phrases first; "all" phrases stay visible. The builder also accepts
// free-typed custom phrases via the canvas.

export type PaletteSlot =
  | "timeframe"
  | "conditions"
  | "observable_behavior"
  | "criterion";

export type GoalDomain =
  | "academic"
  | "behavior"
  | "communication"
  | "motor"
  | "sel"
  | "adaptive"
  | "transition";

export type MeasurementType =
  | "trial"
  | "percent"
  | "frequency"
  | "duration"
  | "rate"
  | "rubric"
  | "interval";

export type PalettePhrase = {
  id: string;
  slot: PaletteSlot;
  text: string;
  domains?: GoalDomain[]; // when set, surfaced for these domains only
  measurements?: MeasurementType[]; // when set, surfaced for these measurements only
};

// ID convention: "<slot>-<short-tag>". Stable IDs let the canvas track
// dragged chips even when the same text appears multiple times.

export const PALETTE: PalettePhrase[] = [
  // --- Timeframe ---
  { id: "tf-iep-year", slot: "timeframe", text: "By the end of the IEP year" },
  { id: "tf-36-weeks", slot: "timeframe", text: "Within 36 instructional weeks" },
  { id: "tf-9-weeks", slot: "timeframe", text: "Within 9 weeks" },
  { id: "tf-next-ard", slot: "timeframe", text: "By the next ARD review" },
  { id: "tf-eoy-2026", slot: "timeframe", text: "By the end of the 2026 school year" },

  // --- Conditions: academic ---
  {
    id: "cond-grade-text",
    slot: "conditions",
    text: "given a grade-level text",
    domains: ["academic"],
  },
  {
    id: "cond-lexile-text",
    slot: "conditions",
    text: "given a passage at the student's instructional Lexile level",
    domains: ["academic"],
  },
  {
    id: "cond-letter-array",
    slot: "conditions",
    text: "given a 5-letter array",
    domains: ["academic"],
  },
  {
    id: "cond-math-facts-set",
    slot: "conditions",
    text: "given 20 mixed single-digit math facts",
    domains: ["academic"],
  },
  // --- Conditions: behavior / SEL ---
  {
    id: "cond-structured-routine",
    slot: "conditions",
    text: "during a structured classroom routine",
    domains: ["behavior", "sel", "adaptive"],
  },
  {
    id: "cond-unstructured-time",
    slot: "conditions",
    text: "during unstructured times (e.g., transitions, recess)",
    domains: ["behavior", "sel"],
  },
  // --- Conditions: communication ---
  {
    id: "cond-aac-prompt",
    slot: "conditions",
    text: "given a verbal prompt and access to the student's AAC device",
    domains: ["communication"],
  },
  {
    id: "cond-conversation-partner",
    slot: "conditions",
    text: "during a 5-minute conversation with a familiar adult",
    domains: ["communication", "sel"],
  },
  // --- Conditions: motor ---
  {
    id: "cond-fine-motor-task",
    slot: "conditions",
    text: "during a structured fine-motor task",
    domains: ["motor"],
  },
  // --- Conditions: domain-agnostic ---
  {
    id: "cond-small-group",
    slot: "conditions",
    text: "in a small-group setting (≤ 4 students)",
  },
  {
    id: "cond-with-visual-supports",
    slot: "conditions",
    text: "with visual supports",
  },

  // --- Observable behavior: academic ---
  {
    id: "ob-identify-letter",
    slot: "observable_behavior",
    text: "identify the named letter",
    domains: ["academic"],
  },
  {
    id: "ob-decode-cvc",
    slot: "observable_behavior",
    text: "decode CVC words",
    domains: ["academic"],
  },
  {
    id: "ob-main-idea",
    slot: "observable_behavior",
    text: "identify the main idea of the passage",
    domains: ["academic"],
  },
  {
    id: "ob-solve-addition",
    slot: "observable_behavior",
    text: "solve single-digit addition facts",
    domains: ["academic"],
  },
  // --- Observable behavior: behavior / SEL ---
  {
    id: "ob-follow-direction",
    slot: "observable_behavior",
    text: "follow a one-step adult direction within 30 seconds",
    domains: ["behavior", "adaptive"],
  },
  {
    id: "ob-remain-on-task",
    slot: "observable_behavior",
    text: "remain on-task without prompting",
    domains: ["behavior", "sel"],
  },
  {
    id: "ob-self-regulate",
    slot: "observable_behavior",
    text: "use a coping strategy when frustrated",
    domains: ["sel", "behavior"],
  },
  // --- Observable behavior: communication ---
  {
    id: "ob-request-using-aac",
    slot: "observable_behavior",
    text: "request a preferred item using the AAC device",
    domains: ["communication"],
  },
  {
    id: "ob-take-conversational-turns",
    slot: "observable_behavior",
    text: "take three conversational turns on a topic",
    domains: ["communication", "sel"],
  },
  // --- Observable behavior: motor ---
  {
    id: "ob-tripod-grasp",
    slot: "observable_behavior",
    text: "use a tripod grasp on a writing utensil",
    domains: ["motor"],
  },
  // --- Observable behavior: transition ---
  {
    id: "ob-self-advocate",
    slot: "observable_behavior",
    text: "self-advocate for an accommodation",
    domains: ["transition", "sel"],
  },

  // --- Criterion: trial / percent (the modal IEP-goal mode) ---
  {
    id: "crit-80-4of5",
    slot: "criterion",
    text: "with 80% accuracy across 4 of 5 trials",
    measurements: ["trial", "percent"],
  },
  {
    id: "crit-90-3-consec",
    slot: "criterion",
    text: "with 90% accuracy across 3 consecutive sessions",
    measurements: ["trial", "percent"],
  },
  {
    id: "crit-100-2-consec",
    slot: "criterion",
    text: "with 100% accuracy across 2 consecutive sessions",
    measurements: ["trial", "percent"],
  },
  // --- Criterion: frequency ---
  {
    id: "crit-3-incidents-or-fewer",
    slot: "criterion",
    text: "with no more than 3 incidents per week",
    measurements: ["frequency"],
  },
  {
    id: "crit-5-instances-day",
    slot: "criterion",
    text: "with at least 5 independent instances per day",
    measurements: ["frequency"],
  },
  // --- Criterion: duration ---
  {
    id: "crit-15min-on-task",
    slot: "criterion",
    text: "for at least 15 continuous minutes",
    measurements: ["duration"],
  },
  // --- Criterion: rate ---
  {
    id: "crit-30wpm",
    slot: "criterion",
    text: "at 30 correct words per minute",
    measurements: ["rate"],
  },
  // --- Criterion: rubric ---
  {
    id: "crit-rubric-3of3",
    slot: "criterion",
    text: "scoring 3 of 3 on the classroom rubric",
    measurements: ["rubric"],
  },
  // --- Criterion: interval ---
  {
    id: "crit-momentary-80",
    slot: "criterion",
    text: "across 80% of observed intervals",
    measurements: ["interval"],
  },
];

export type PaletteFilter = {
  domain?: GoalDomain | null;
  measurement?: MeasurementType | null;
};

export function paletteFor(slot: PaletteSlot, f: PaletteFilter): PalettePhrase[] {
  const items = PALETTE.filter((p) => p.slot === slot);
  // Rank: exact-match (domain/measurement targeted) first, then unscoped
  // (no domains/measurements set), then scoped-but-non-matching last.
  const rank = (p: PalettePhrase): number => {
    const domainMatch = !p.domains
      ? 0
      : f.domain && p.domains.includes(f.domain)
        ? -2
        : 1;
    const measurementMatch = !p.measurements
      ? 0
      : f.measurement && p.measurements.includes(f.measurement)
        ? -2
        : 1;
    return domainMatch + measurementMatch;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}
