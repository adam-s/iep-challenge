// Eligibility determination under 34 CFR §300.306(b). To find a student
// eligible under IDEA, the team must conclude all three:
//   (1) the student has a disability — one of the 13 IDEA categories
//       under §300.8; AND
//   (2) the disability adversely affects the student's educational
//       performance; AND
//   (3) by reason of the disability the student needs special education
//       and related services.
//
// If any finding is "no," the student is not eligible under IDEA. The
// committee may still consider §504 in that case (parallel regime).

export interface IDEACategory {
  key: string;
  label: string;
  /** Federal anchor for the category definition (all under §300.8). */
  cfrSubsection: string;
}

export const IDEA_CATEGORIES = [
  { key: "autism", label: "Autism", cfrSubsection: "§300.8(c)(1)" },
  { key: "deaf_blindness", label: "Deaf-blindness", cfrSubsection: "§300.8(c)(2)" },
  { key: "deafness", label: "Deafness", cfrSubsection: "§300.8(c)(3)" },
  { key: "emotional_disturbance", label: "Emotional disturbance", cfrSubsection: "§300.8(c)(4)" },
  { key: "hearing_impairment", label: "Hearing impairment", cfrSubsection: "§300.8(c)(5)" },
  { key: "intellectual_disability", label: "Intellectual disability", cfrSubsection: "§300.8(c)(6)" },
  { key: "multiple_disabilities", label: "Multiple disabilities", cfrSubsection: "§300.8(c)(7)" },
  { key: "orthopedic_impairment", label: "Orthopedic impairment", cfrSubsection: "§300.8(c)(8)" },
  { key: "other_health_impairment", label: "Other health impairment (OHI)", cfrSubsection: "§300.8(c)(9)" },
  { key: "specific_learning_disability", label: "Specific learning disability (SLD)", cfrSubsection: "§300.8(c)(10)" },
  { key: "speech_or_language_impairment", label: "Speech or language impairment", cfrSubsection: "§300.8(c)(11)" },
  { key: "traumatic_brain_injury", label: "Traumatic brain injury (TBI)", cfrSubsection: "§300.8(c)(12)" },
  { key: "visual_impairment", label: "Visual impairment incl. blindness", cfrSubsection: "§300.8(c)(13)" },
] as const satisfies ReadonlyArray<IDEACategory>;

export type IDEACategoryKey = (typeof IDEA_CATEGORIES)[number]["key"];

export type EligibilityFindingAnswer = "yes" | "no" | "unknown";

export interface EligibilityFinding {
  key: string;
  /** Plain-language prompt the team must answer. */
  prompt: string;
  /** Citation anchor for this finding. */
  citation: string;
}

export const ELIGIBILITY_FINDINGS = [
  {
    key: "has_disability",
    prompt: "Does the student have a disability under one of the 13 IDEA categories?",
    citation: "34 CFR §300.306(b)(1) — disability finding",
  },
  {
    key: "adversely_affects",
    prompt: "Does the disability adversely affect the student's educational performance?",
    citation: "34 CFR §300.306(b)(1) — adverse-effect finding",
  },
  {
    key: "needs_special_ed",
    prompt:
      "By reason of the disability, does the student need special education and related services?",
    citation: "34 CFR §300.306(b)(1) — need-for-services finding",
  },
] as const satisfies ReadonlyArray<EligibilityFinding>;

export type EligibilityFindingKey = (typeof ELIGIBILITY_FINDINGS)[number]["key"];

export interface EligibilityFindingEntry {
  answer: EligibilityFindingAnswer;
  evidence?: string;
}

export interface EligibilityWorksheetState {
  /** Selected IDEA category (only meaningful when has_disability === yes). */
  category?: IDEACategoryKey;
  findings: Partial<Record<EligibilityFindingKey, EligibilityFindingEntry>>;
  /** Optional committee rationale to attach to the decision. */
  rationale?: string;
}

export type EligibilityDecision = "eligible" | "not_eligible" | "incomplete";

export function computeEligibilityDecision(
  state: EligibilityWorksheetState | null | undefined,
): EligibilityDecision {
  if (!state) return "incomplete";
  for (const f of ELIGIBILITY_FINDINGS) {
    const entry = state.findings?.[f.key];
    if (!entry || entry.answer === "unknown") return "incomplete";
    if (entry.answer === "no") return "not_eligible";
  }
  return "eligible";
}

// Compose a human-readable outcome string that fits eligibilityOutcome
// (the existing free-text column). The structured worksheet remains in
// the form payload; this string is what auditors see in the audit row.
export function composeOutcomeString(
  state: EligibilityWorksheetState,
): string {
  const decision = computeEligibilityDecision(state);
  const lines: string[] = [];
  if (decision === "eligible") {
    const cat = IDEA_CATEGORIES.find((c) => c.key === state.category);
    lines.push(
      `Eligible under IDEA${cat ? ` — primary category: ${cat.label} (${cat.cfrSubsection})` : ""}.`,
    );
  } else if (decision === "not_eligible") {
    lines.push("Not eligible under IDEA. Team may consider §504 separately.");
  } else {
    lines.push("Eligibility incomplete — see findings below.");
  }
  for (const f of ELIGIBILITY_FINDINGS) {
    const entry = state.findings?.[f.key];
    if (!entry) continue;
    const ans = entry.answer.toUpperCase();
    const ev = entry.evidence?.trim();
    lines.push(`· ${f.prompt} [${ans}]${ev ? ` — ${ev}` : ""}`);
  }
  if (state.rationale?.trim()) {
    lines.push(`Rationale: ${state.rationale.trim()}`);
  }
  return lines.join("\n");
}
