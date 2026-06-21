// Compose the four critical components of a measurable annual goal into a
// single readable statement. Texas Q&A IEP Measurable Annual Goals (Feb 2025)
// codifies the four components as: timeframe, conditions, observable_behavior,
// criterion. The conventional Texas-flavored ordering is:
//
//   "[Timeframe], [conditions], the student will [observable_behavior],
//    [criterion]."
//
// Components left blank are skipped; punctuation is collapsed so the preview
// stays readable while the editor is half-filled.

export type FourComponentGoal = {
  timeframe: string | null | undefined;
  conditions: string | null | undefined;
  observableBehavior: string | null | undefined;
  criterion: string | null | undefined;
};

export function composeGoalStatement(g: FourComponentGoal): string {
  const parts: string[] = [];
  const tf = (g.timeframe ?? "").trim();
  const cond = (g.conditions ?? "").trim();
  const beh = (g.observableBehavior ?? "").trim();
  const crit = (g.criterion ?? "").trim();

  if (tf) parts.push(tf);
  if (cond) parts.push(cond);
  if (beh) parts.push(`the student will ${stripLeadingStudentWill(beh)}`);
  if (crit) parts.push(crit);

  return parts.join(", ").replace(/\s+/g, " ").trim();
}

// Some users will type "Student will identify the named letter" into the
// observable-behavior field. Strip leading "[the] student will" or a bare
// leading "will" so we don't double up the verb in the composed statement.
//
// The whitespace class matches NBSPs and other Unicode whitespace via the
// `u` flag (some PDF copies emit U+00A0 / U+2009 between words).
function stripLeadingStudentWill(s: string): string {
  return s.replace(/^\s*(?:(?:the\s+)?student[\s \-]+)?will\s+/iu, "");
}

// Fallback statement when the user hasn't typed an explicit headline.
// Joins the four slots in canonical Texas Q&A order with `, `, skipping
// blanks. Unlike composeGoalStatement, this does NOT prefix "the student
// will" — the saved value matches what the user actually wrote in each
// slot input rather than a Texas-rendered statement, so the displayed
// preview and the persisted value can stay aligned.
//
// Lives here (not inline in the goal builder) so vitest can pin the order
// and delimiter; a typo swapping slot order or dropping the comma would
// silently corrupt every persisted goal authored without an explicit
// headline.
export function composedFallback(g: FourComponentGoal): string {
  const parts = [g.timeframe, g.conditions, g.observableBehavior, g.criterion]
    .map((p) => (p ?? "").trim())
    .filter(Boolean);
  return parts.join(", ");
}
