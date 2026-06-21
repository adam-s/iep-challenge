/**
 * Schema for the `audiences` config section.
 *
 * An audience is a reusable recipient set used by other plugins
 * (notifications, meeting invitations, message broadcasts). The
 * schema deliberately exercises shapes plugin-example didn't:
 *
 *   - A NESTED object inside a keyed-list item (`predicate`)
 *   - A boolean scalar with a default (`active`)
 *   - A field with a floor enforced INSIDE a list item
 *     (`predicate.scope` — federal layer pins it to "all" so
 *     district can't loosen broadcast scope)
 *
 * The structural goal: surface any abstraction leak around
 * merging+provenance inside nested objects within keyed-list items,
 * which D-0012 documented as Phase-2 work and 2.9 close-out
 * implemented. Phase 6 confirms it actually works for a real plugin.
 */
import { c, type Infer } from "@plugin/core";

export const AudiencePredicate = c.object({
  kind: c
    .enum(["all_students", "by_grade", "by_iep_status"])
    .default("all_students")
    .label("Predicate kind"),
  scope: c
    .enum(["all", "active", "limited"])
    .default("all")
    .floor()
    .label("Broadcast scope"),
  parameter: c.string().optional().label("Parameter"),
});
export type AudiencePredicate = Infer<typeof AudiencePredicate>;

export const Audience = c.object({
  id: c.string().identity().label("Audience ID"),
  label: c.string().label("Display label"),
  active: c.boolean().default(true).label("Active"),
  predicate: AudiencePredicate,
});
export type Audience = Infer<typeof Audience>;

export const Audiences = c
  .list(Audience)
  .merge("keyed")
  .orderable()
  .label("Audiences");
