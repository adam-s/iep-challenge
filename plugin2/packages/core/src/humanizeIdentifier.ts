/**
 * Turn a snake_case identifier into a human-readable phrase:
 *   case_manager       → "case manager"
 *   gen_ed_teacher     → "gen ed teacher"
 *   special_ed_teacher → "special ed teacher"
 *
 * Lowercase; CSS `text-transform: capitalize` (or a sentence-case
 * wrapper) handles display casing per surface.
 */
export function humanizeIdentifier(id: string): string {
  return id.replace(/_/g, " ");
}
