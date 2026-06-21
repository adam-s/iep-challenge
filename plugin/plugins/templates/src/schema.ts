/**
 * Schema for the `templates` config section.
 *
 * Per D-0020 (list-shape conversion deferred to Tranche 4): the
 * messages app's templates.yml is record-shaped; plugin-templates
 * uses list-shape with identity on the keys. When apps/messages is
 * lifted the YAML will be converted (or c.record() lands).
 *
 * Each template has an id + a list of per-audience body strings.
 * Audience "" is the fallback when an audience isn't explicitly
 * listed (matches the messages app's bodies[""] convention).
 *
 * Templates are pure config — no tables, no audit, no realtime —
 * because rendering is per-call and the result is owned by the caller
 * (plugin-routing → plugin-messages).
 */
import { c, type Infer } from "@plugin/core";

export const TemplateBody = c.object({
  audienceId: c.string().identity().label("Audience ID"),
  body: c.string().widget("textarea").label("Body"),
});
export type TemplateBody = Infer<typeof TemplateBody>;

export const Template = c.object({
  id: c.string().identity().label("Template ID"),
  bodies: c.list(TemplateBody).merge("keyed").orderable().label("Per-audience bodies"),
});
export type Template = Infer<typeof Template>;

export const Templates = c
  .list(Template)
  .merge("keyed")
  .orderable()
  .label("Templates");
