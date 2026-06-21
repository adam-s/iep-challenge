/**
 * Universal enums shared across every IEP app. The values live here
 * (not in any app's db/schema) because they're domain primitives —
 * adding a new edge predicate or persona kind affects rights, the
 * messaging audience model, every audit log, etc.
 *
 * Adding a value: edit the `as const` array; consumers narrow via
 * `EdgePredicate` / `PersonaKind` automatically.
 */

/** Edge kinds in the rights graph. */
export const EDGE_PREDICATES = [
  "GUARDIAN_OF",
  "CASE_MANAGES",
  "TEACHES",
  "EVALUATED",
  "LEA_REPRESENTATIVE_AT",
  "INVITED_TO",
  "MUST_BE_INFORMED_OF",
  "RESPONSIBLE_FOR",
] as const;
export type EdgePredicate = (typeof EDGE_PREDICATES)[number];

/**
 * Persona kind — the viewer's primary role across the IEP suite.
 *
 * Iter 1 (IEP product loop) expanded this from 6 to 9 kinds to
 * match the per-persona UX commitments in the strategic analysis
 * and the WA OSPI feasibility-study journey-map personas:
 *
 *   - `family` — formerly `parent`; matches IDEA + OSPI usage where
 *     legal guardians, surrogates, and adult relatives all count.
 *     Distinct from the meetings-plugin `requiredRole: "parent"`
 *     string which is the IDEA-mandated meeting-role (34 CFR §300.321).
 *   - `student` — first-class self-advocacy, especially age 14+.
 *   - `special_ed_teacher` / `gen_ed_teacher` — the IDEA legal floor
 *     distinguishes them; formerly conflated under `teacher`.
 *   - `related_service_provider` — formerly `specialist`; matches
 *     OT/PT/SLP disciplinary terms.
 *   - `evaluator` — psych eval / FIE author; distinct gating.
 *
 * `administrator` remains one kind (building / district / state are
 * scoped via metadata, not enum splits, until proven necessary).
 */
export const PERSONA_KINDS = [
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "family",
  "student",
  "administrator",
  "evaluator",
  "auditor",
] as const;
export type PersonaKind = (typeof PERSONA_KINDS)[number];
