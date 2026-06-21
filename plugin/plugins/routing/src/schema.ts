/**
 * Schema for the `routing` config section.
 *
 * Per D-0020 the messages app's record-shape YAML (rules: { event_type:
 * { targets: [...] } }) is converted at Tranche 4 cutover; plugin-
 * routing stores list-shape natively.
 *
 * Each rule binds an event_type (the identity) to a list of targets;
 * each target is an (audience, template) pair. When plugin-messages
 * ingests an event, routing.routeEvent returns the resolved targets
 * with audience members + rendered bodies attached.
 */
import { c, type Infer } from "@plugin/core";

export const RoutingTarget = c.object({
  audienceId: c.string().identity().label("Audience ID"),
  templateId: c.string().label("Template ID"),
});
export type RoutingTarget = Infer<typeof RoutingTarget>;

export const RoutingRule = c.object({
  eventType: c.string().identity().label("Event type"),
  targets: c
    .list(RoutingTarget)
    .merge("keyed")
    .orderable()
    .label("Targets"),
});
export type RoutingRule = Infer<typeof RoutingRule>;

export const Routing = c
  .list(RoutingRule)
  .merge("keyed")
  .orderable()
  .label("Routing rules");
