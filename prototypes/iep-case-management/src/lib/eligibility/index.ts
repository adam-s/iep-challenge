/**
 * Eligibility-type routing.
 *
 * ADR-0006 introduced `students.eligibility_type` with four states:
 *   - `idea`                         — IDEA Part B services per IEP
 *   - `section_504`                  — §504 plan; not IDEA-eligible
 *   - `section_504_dual_with_idea`   — both an IEP AND a §504 plan (rare)
 *   - `child_find_in_progress`       — referred but not yet eligibility-determined
 *
 * Parallel to this, `students.suspected_disability_flag` (OBL-062) triggers
 * §300.534 pre-eligibility protections when the LEA has knowledge of a
 * disability but the student is not yet formally eligible.
 *
 * Every state-changing surface routes through these helpers so a §504-only
 * student does NOT accidentally get pushed through an IDEA-shaped IEP
 * workflow, and so suspected-disability students get IDEA-equivalent
 * procedural protections during the child-find window.
 */

export type EligibilityType =
  | "idea"
  | "section_504"
  | "section_504_dual_with_idea"
  | "child_find_in_progress";

export interface StudentEligibilityState {
  eligibilityType: EligibilityType;
  suspectedDisabilityFlag: boolean;
}

/** Does this student have an active IDEA IEP? (Drives ARD lifecycle eligibility.) */
export function requiresIepWorkflow(s: StudentEligibilityState): boolean {
  return s.eligibilityType === "idea" || s.eligibilityType === "section_504_dual_with_idea";
}

/** Does this student have an active §504 plan? */
export function requires504Workflow(s: StudentEligibilityState): boolean {
  return (
    s.eligibilityType === "section_504" ||
    s.eligibilityType === "section_504_dual_with_idea"
  );
}

/**
 * §300.534 — a student "not eligible" but with suspected disability still
 * gets IDEA procedural protections during discipline events.
 *
 * Returns true when the student should be processed through IDEA discipline
 * rules (manifestation, IAES, stay-put) even without a finalized IEP.
 */
export function requiresPreEligibilityProtection(
  s: StudentEligibilityState,
): boolean {
  if (requiresIepWorkflow(s)) return false; // already covered by full IDEA workflow
  return s.suspectedDisabilityFlag || s.eligibilityType === "child_find_in_progress";
}

/**
 * Which top-level workflow surface should the user be routed into for this
 * student? Used by the case-manager dashboard and the student-detail page.
 */
export type StudentWorkflowSurface =
  | "iep" // IDEA workflow
  | "section_504" // §504-only workflow
  | "iep_and_section_504" // dual
  | "child_find"; // pre-eligibility evaluation queue

export function studentWorkflowSurface(
  s: StudentEligibilityState,
): StudentWorkflowSurface {
  if (s.eligibilityType === "section_504_dual_with_idea") return "iep_and_section_504";
  if (s.eligibilityType === "idea") return "iep";
  if (s.eligibilityType === "section_504") return "section_504";
  return "child_find";
}

/**
 * Compute the procedural-safeguards bundle that must accompany a notice
 * action for this student. §504-only families receive the §104 safeguards
 * notice; IDEA families receive the Part B safeguards notice; child-find
 * gets the Part B safeguards (because we're proposing evaluation).
 */
export type SafeguardsBundle =
  | "idea_part_b"
  | "section_504"
  | "idea_part_b_pre_eligibility";

export function safeguardsBundleFor(
  s: StudentEligibilityState,
): SafeguardsBundle {
  if (requiresIepWorkflow(s)) return "idea_part_b";
  if (requiresPreEligibilityProtection(s)) return "idea_part_b_pre_eligibility";
  return "section_504";
}
