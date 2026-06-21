/**
 * Schema for the `personas` config section.
 *
 * Keyed by persona kind (matching @plugin/domain-rights's
 * PERSONA_KINDS); each entry has a display label + author
 * affordances. The label is rendered everywhere the UI mentions a
 * role; affordances gate buttons (broadcasts admin only, threads
 * for everyone, etc.).
 *
 * Per D-0020 the messages app's record-shape YAML stays record at
 * source; this plugin uses list-shape with identity on `id` (the
 * persona kind).
 */
import { c, type Infer } from "@plugin/core";

/**
 * `id` is a free-form string (not enum) because the framework's
 * .identity() decorator lives on c.string(), not c.enum(). At
 * runtime the values are expected to be one of PERSONA_KINDS from
 * @plugin/domain-rights; validation of that constraint belongs in
 * the plugin's activate() (or a future c.enum().identity()
 * decorator on the framework).
 */
export const Persona = c.object({
  id: c.string().identity().label("Persona kind"),
  label: c.string().label("Display label"),
  canAuthorThreads: c.boolean().default(true).label("Can author threads"),
  canAuthorBroadcasts: c
    .boolean()
    .default(false)
    .label("Can author broadcasts"),
});
export type Persona = Infer<typeof Persona>;

export const Personas = c
  .list(Persona)
  .merge("keyed")
  .orderable()
  .label("Personas");
