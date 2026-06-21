// The seven §300.503(b) content elements a Prior Written Notice must
// contain. Single source of truth for the field keys, their canonical
// (staff-register) labels, and the completeness check the send floor
// enforces — so the composer, the renderer, and the send gate can never
// drift on what "a complete PWN" means.

export const PWN_BODY_KEYS = [
  "proposedAction",
  "reasonForAction",
  "evaluationSources",
  "proceduralSafeguards",
  "parentResources",
  "alternativesConsidered",
  "otherFactors",
] as const;

export type PwnBodyKey = (typeof PWN_BODY_KEYS)[number];

// Canonical (staff-register) labels. The family-register paraphrase for
// the parent-facing renderer lives with the renderer; these are the names
// used in send-gate error messages and any place that must name the
// statutory element rather than paraphrase it.
export const PWN_BODY_LABELS: Record<PwnBodyKey, string> = {
  proposedAction: "Proposed action",
  reasonForAction: "Basis for action",
  evaluationSources: "Evaluation sources",
  proceduralSafeguards: "Procedural-safeguards statement",
  parentResources: "Parent-help resources",
  alternativesConsidered: "Alternatives considered",
  otherFactors: "Other relevant factors",
};

// The §300.503 fields missing from a PWN profile — empty / whitespace /
// non-string all count as missing. An empty array means the notice is
// complete and may be sent. `otherFactors` is included: §300.503(b)(7)
// requires a statement of any other factors, and "none" is a valid
// non-empty answer the author must affirmatively record.
export function missingPwnBodyFields(
  profile: Readonly<Record<string, unknown>>,
): readonly PwnBodyKey[] {
  return PWN_BODY_KEYS.filter((key) => {
    const v = profile[key];
    return typeof v !== "string" || v.trim().length === 0;
  });
}
