// Definitions — the single source of truth for the InfoPanel.
//
// Every concept the user might want explained gets one entry here. The
// InfoPanel reads from this map; tooltip components and any future search/
// lookup mode read from here too. Citations point to verified Texas SPED
// Support resources extracted in the Stage 2 survey.
//
// Style note: definitions are short on purpose. The InfoPanel renders them
// in a constrained right-side column; long descriptions push the user out
// of the capture rhythm. Keep `short` to a single sentence; `long` to a
// short paragraph.

import type {
  IntervalMethod,
  MeasurementType,
  PromptLevel,
} from "./measurement";

export type Citation = {
  source: string; // human-readable: "Texas SPED Support — Task Analysis Form (Dec 2024)"
  url: string;
  year: string;
};

export type Definition = {
  term: string; // display label
  short: string; // one-line description
  long: string; // 1–3 sentence elaboration
  citation: Citation;
};

const TX_TASK_ANALYSIS: Citation = {
  source: "Texas SPED Support — Task Analysis Form",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2024-12/task-analysis-form.docx",
  year: "Dec 2024",
};

const TX_HIERARCHY_OF_CUEING: Citation = {
  source: "Texas SPED Support — Hierarchy of Cueing and Prompting",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2023-10/Hierarchy-of-Cueing-and-Prompting.pdf",
  year: "2024",
};

const TX_QA_IEP_GOALS: Citation = {
  source: "Texas SPED Support — Q&A: IEP Measurable Annual Goals",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
  year: "Feb 2025",
};

const TX_DATA_INDEX: Citation = {
  source: "Texas SPED Support — Data Collection Resource Library",
  url: "https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection",
  year: "Feb 2025",
};

const TX_TRIAL_BY_TRIAL: Citation = {
  source: "Texas SPED Support — Trial-by-Trial Recording",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-trial-by-trial-recording.pdf",
  year: "Feb 2025",
};

const TX_FREQUENCY: Citation = {
  source: "Texas SPED Support — Frequency Recording",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-frequency-recording.pdf",
  year: "Feb 2025",
};

const TX_DURATION: Citation = {
  source: "Texas SPED Support — Duration Recording",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-duration-recording.pdf",
  year: "Feb 2025",
};

const TX_INTERVAL: Citation = {
  source: "Texas SPED Support — Interval Recording (MTS / WI / PI)",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-interval-recording.pdf",
  year: "Feb 2025",
};

const TX_ABC: Citation = {
  source: "Texas SPED Support — A-B-C Recording",
  url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/data-collection-abc-recording.pdf",
  year: "Feb 2025",
};

// --- Prompt levels: 5-letter Texas Task Analysis legend (canonical short form). ---

export const PROMPT_LEVEL_DEFINITIONS: Record<PromptLevel, Definition> = {
  independent: {
    term: "I — Independent",
    short: "No prompt; the student responds within the expected latency.",
    long: "The student initiates and completes the response without any cue, model, or physical assistance from the adult.",
    citation: TX_TASK_ANALYSIS,
  },
  verbal: {
    term: "V — Verbal direction",
    short: "An adult tells the student what to do.",
    long: "Direct verbal instruction (e.g., 'Pick up the pencil'). Distinguished from a verbal indirect cue, which only hints at the expected behavior.",
    citation: TX_TASK_ANALYSIS,
  },
  gestural: {
    term: "G — Gesture assist",
    short: "An adult points or otherwise gestures toward the expected response.",
    long: "Pointing at the target item, looking deliberately at it, or other non-verbal direction that does not physically guide the student.",
    citation: TX_TASK_ANALYSIS,
  },
  model: {
    term: "M — Adult model",
    short: "An adult demonstrates the response for the student to imitate.",
    long: "The adult performs the target behavior so the student can copy it. Texas distinguishes adult modeling from peer / student modeling in the longer Hierarchy of Cueing and Prompting.",
    citation: TX_TASK_ANALYSIS,
  },
  partial_physical: {
    term: "P — Physical assist (partial)",
    short: "Adult guides the student through part of the response.",
    long: "Hand-over-hand or other physical contact for a portion of the task. Texas's published Task Analysis form does not split partial vs. full — both map to the same letter 'P' on the printed sheet.",
    citation: TX_TASK_ANALYSIS,
  },
  full_physical: {
    term: "P — Physical assist (full)",
    short: "Adult guides the student through the full response.",
    long: "Hand-over-hand or other physical contact through the entire task. Texas's published Task Analysis form does not split partial vs. full — both map to the same letter 'P' on the printed sheet.",
    citation: TX_TASK_ANALYSIS,
  },
};

// --- Texas Hierarchy of Cueing and Prompting (collapsible "more" view). ---
// Two groups: cueing (least invasive) → prompting (more invasive). Each
// group has six levels per the published Texas PDF.
export const HIERARCHY_OF_CUEING_LEVELS: Definition[] = [
  {
    term: "Wait Time",
    short: "Pause and let the student initiate.",
    long: "The least-invasive cue is silence. Allow latency before any other support.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Verbal Indirect Cue",
    short: "Hint at the expected behavior without naming it.",
    long: "E.g., 'What's next?' instead of 'Pick up the pencil.'",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Verbal Direct Cue",
    short: "State the expected behavior.",
    long: "E.g., 'Pick up the pencil.' Same as the 'V' code on the Task Analysis form.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Visual Cue",
    short: "Show a visual signal (e.g., a card or icon).",
    long: "Non-verbal, non-physical visual support that draws attention to the expected response.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Pointing",
    short: "Point at the target item or location.",
    long: "Direct gestural cue. Same family as the 'G' code on the Task Analysis form.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Physical Gesture",
    short: "Use a body movement (other than pointing) to cue.",
    long: "E.g., tapping the desk near the target. Less invasive than physical assist.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Verbal Direction",
    short: "Direct instruction with explicit step-by-step language.",
    long: "Crosses the line from 'cue' to 'prompt' — the adult is giving the answer rather than hinting.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Gesture Assist",
    short: "Demonstrative gesture aimed at completing the response.",
    long: "More directive than a pointing cue; aimed at the response rather than the trigger.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Visual Graphic",
    short: "Provide a written/drawn step-by-step or diagram.",
    long: "Visual scaffolding (worked example, picture sequence) that the student references.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Student Modeling",
    short: "A peer demonstrates the response.",
    long: "Less invasive than adult modeling because peer modeling preserves student agency.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Adult Modeling",
    short: "An adult demonstrates the response.",
    long: "Same family as the 'M' code on the Task Analysis form.",
    citation: TX_HIERARCHY_OF_CUEING,
  },
  {
    term: "Physical Assist",
    short: "Hand-over-hand or contact-based guidance.",
    long: "Most invasive level. Same as the 'P' code on the Task Analysis form (which does not split partial vs. full).",
    citation: TX_HIERARCHY_OF_CUEING,
  },
];

// --- Measurement types ---

export const MEASUREMENT_TYPE_DEFINITIONS: Record<MeasurementType, Definition> = {
  trial: {
    term: "Trial-by-Trial",
    short: "One row per opportunity; mark response as +/−.",
    long: "Used for discrete-trial skills. Texas's printed sheet has 10 trial cells per session block; record each response and any support provided.",
    citation: TX_TRIAL_BY_TRIAL,
  },
  percent: {
    term: "Percent (derived from trials)",
    short: "Trial-by-trial recording aggregated to a single percent.",
    long: "Same form as Trial-by-Trial; the headline cell is rendered as a ratio (e.g., 7/10) on Texas's printed form, or as a percent for larger denominators.",
    citation: TX_TRIAL_BY_TRIAL,
  },
  frequency: {
    term: "Frequency",
    short: "Count of behavior occurrences within an observation period.",
    long: "Best for behaviors with a distinct beginning and end. Texas's form has both Tally and Total cells, plus a Length-of-Observation header.",
    citation: TX_FREQUENCY,
  },
  duration: {
    term: "Duration",
    short: "How long a behavior lasts; record start and end times.",
    long: "Texas's form has Start Time / End Time / Total Minutes columns. We store seconds internally and convert at export.",
    citation: TX_DURATION,
  },
  rate: {
    term: "Rate",
    short: "Frequency divided by length of observation (per minute).",
    long: "A derived metric — Texas does not publish a separate Rate form; rate is captured on the Frequency form's Length of Observation field.",
    citation: TX_FREQUENCY,
  },
  rubric: {
    term: "Rubric / Sample Grading",
    short: "Score against anchored levels.",
    long: "Often used with the Texas Task Analysis form for step-level rubric scoring with the 5-letter Support Code.",
    citation: TX_TASK_ANALYSIS,
  },
  interval: {
    term: "Interval Recording (MTS / WI / PI)",
    short: "Mark whether the behavior occurred during each of N equal intervals.",
    long: "Texas's form is set up for 10 intervals per observation; the user picks Momentary Time Sampling (MTS), Whole Interval (WI), or Partial Interval (PI). Interval Duration = observation length / 10.",
    citation: TX_INTERVAL,
  },
};

export const INTERVAL_METHOD_DEFINITIONS: Record<IntervalMethod, Definition> = {
  MTS: {
    term: "MTS — Momentary Time Sampling",
    short: "Mark + only if the behavior is occurring at the moment the interval ends.",
    long: "Lowest-overhead interval method; the observer only checks at one instant per interval. Tends to undercount behaviors of short duration.",
    citation: TX_INTERVAL,
  },
  WI: {
    term: "WI — Whole Interval Recording",
    short: "Mark + only if the behavior occurs for the ENTIRE interval.",
    long: "Best for measuring behaviors you want to increase (on-task, attending). Tends to undercount.",
    citation: TX_INTERVAL,
  },
  PI: {
    term: "PI — Partial Interval Recording",
    short: "Mark + if the behavior occurs at any point during the interval.",
    long: "Best for measuring behaviors you want to decrease (interfering behaviors). Tends to overcount.",
    citation: TX_INTERVAL,
  },
};

// --- Goal anatomy: Texas's four critical components of a measurable annual goal. ---

export const GOAL_FOUR_COMPONENTS: Definition[] = [
  {
    term: "Timeframe",
    short: "By when the student should achieve the goal.",
    long: "Typically the IEP year (e.g., 'By the end of the IEP year') but may name an ARD-defined date.",
    citation: TX_QA_IEP_GOALS,
  },
  {
    term: "Conditions",
    short: "The instructional or environmental context for the behavior.",
    long: "E.g., 'Given a 5-letter sight-word array' or 'During small-group reading'.",
    citation: TX_QA_IEP_GOALS,
  },
  {
    term: "Observable behavior",
    short: "The action the student will demonstrate.",
    long: "Must be observable and measurable by a third party (e.g., 'Will identify the named letter' rather than 'Will know letters').",
    citation: TX_QA_IEP_GOALS,
  },
  {
    term: "Criterion",
    short: "How well / how often the student must perform.",
    long: "E.g., '80% accuracy across 4 of 5 trials.' Captured numerically in goals.criterionValue + criterionUnit.",
    citation: TX_QA_IEP_GOALS,
  },
];

// --- ABC behavior columns (for the Stage 2 ABC drawer). ---

export const ABC_FIELD_DEFINITIONS: Record<
  "antecedent" | "behavior" | "consequence" | "effect",
  Definition
> = {
  antecedent: {
    term: "Antecedent",
    short: "What happened immediately before the interfering behavior?",
    long: "The trigger / setting event. Texas A-B-C form sub-prompt verbatim.",
    citation: TX_ABC,
  },
  behavior: {
    term: "Behavior",
    short: "Objectively describe the interfering behavior.",
    long: "What the student did — observable and measurable, no interpretation. Texas A-B-C form sub-prompt verbatim.",
    citation: TX_ABC,
  },
  consequence: {
    term: "Consequence",
    short: "What happened immediately after the interfering behavior?",
    long: "The adult / environmental response. Texas A-B-C form sub-prompt verbatim.",
    citation: TX_ABC,
  },
  effect: {
    term: "Effect",
    short: "What effect did the consequence have on the behavior?",
    long: "Did the consequence increase, decrease, or maintain the behavior? Load-bearing for FBA. Texas A-B-C form sub-prompt verbatim.",
    citation: TX_ABC,
  },
};

// --- About this app card ---

export const APP_OVERVIEW: Definition = {
  term: "About this app",
  short:
    "Texas-anchored capture for K–5 IEP assessment events. Schema, exporter, and UI follow Texas SPED Support Feb 2025 conventions.",
  long: "Stage 2 anchors every captured field in a verified Texas form. The full alignment table lives in the Stage 2 survey doc.",
  citation: TX_DATA_INDEX,
};
