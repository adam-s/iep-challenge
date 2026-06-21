/**
 * Universal enums shared across every IEP app. The values live here
 * (not in any app's db/schema) because they're domain primitives —
 * adding a new edge predicate or persona kind affects rights, the
 * messaging audience model, every audit log, etc.
 *
 * Adding a value: edit the `as const` array; consumers narrow via
 * `EdgePredicate` / `PersonaKind` automatically.
 */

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
  "system",
] as const;
export type PersonaKind = (typeof PERSONA_KINDS)[number];
