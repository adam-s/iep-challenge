/**
 * Schema for the `directory` config section.
 *
 * The directory is the list of people the dev persona switcher
 * impersonates. Each entry has an `id` (stable, used as the cookie
 * value), a `kind` (one of the nine framework PersonaKinds — see
 * `@plugin/domain-rights/src/enums.ts` for the canonical list), and
 * a `displayName` (free-form label).
 *
 * Tranche 4 will replace the YAML-backed directory with a synced
 * read from the messages app's `people` table — same schema shape,
 * different source. The framework's Resolver layering keeps the
 * dev YAML as a fallback layer beneath the synced production layer.
 */
import { c, type Infer } from "@plugin/core";

/** The 9 persona kinds the directory recognizes. Iter 71 exports
 *  this list so the addPerson action + admin UI can render a
 *  dropdown from the canonical source. */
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

export const Person = c.object({
  id: c.string().identity().label("Person ID"),
  kind: c.enum(PERSONA_KINDS).label("Persona kind"),
  displayName: c.string().label("Display name"),
});
export type Person = Infer<typeof Person>;

export const Directory = c
  .list(Person)
  .merge("keyed")
  .orderable()
  .label("People directory");
