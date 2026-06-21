/**
 * @plugin/plugin-routing — event_type → [(audience, template)]
 * binding + the routing engine that resolves an event into rendered
 * message targets.
 *
 * Consumes:
 *   - audiencesApiRef (to look up audience records — plus
 *     resolveMembers when Tranche 2.6's module-audiences-rights-graph
 *     lands)
 *   - templatesApiRef (to render bodies per audience)
 *
 * Per the plugin contract, `consumes` declares activation-order
 * edges: both audiences and templates activate before routing.
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { Route } from "lucide-react";
import { audiencesApiRef } from "@plugin/plugin-audiences/apiRefs";
import { templatesApiRef } from "@plugin/plugin-templates/apiRefs";
import { Routing, type RoutingRule } from "./schema.js";
import { routingApiRef, type RouteResult } from "./apiRefs.js";

export { routingApiRef };
export type { RoutingApi, RouteResult } from "./apiRefs.js";
export { Routing, RoutingRule, RoutingTarget } from "./schema.js";

export default definePlugin({
  id: "routing",
  version: "0.0.0",
  contributes: {
    sections: {
      routing: Routing,
    },
    apiRefs: [routingApiRef],
    extensions: [
      NavItemBlueprint.create({
        name: "routing",
        href: "/admin/routing",
        label: "Routing",
        section: "Config",
        order: 40,
        icon: Route,
      }),
    ],
  },
  consumes: [audiencesApiRef, templatesApiRef],
  activate(ctx) {
    const merged = ctx.config.get<readonly RoutingRule[]>("routing");
    const rules: readonly RoutingRule[] = Array.isArray(merged) ? merged : [];
    const byEventType = new Map<string, RoutingRule>(
      rules.map((r) => [r.eventType, r] as const),
    );
    const audiences = ctx.api.get(audiencesApiRef);
    const templates = ctx.api.get(templatesApiRef);

    ctx.api.register(routingApiRef, {
      routeEvent({ eventType, payload }) {
        const rule = byEventType.get(eventType);
        if (rule === undefined) return [];
        const results: RouteResult[] = [];
        for (const target of rule.targets) {
          const audience = audiences.getById(target.audienceId);
          if (audience === undefined) continue;
          // The body uses the audience id (NOT the empty fallback);
          // templates' render handles fallback internally.
          const body = templates.render({
            templateId: target.templateId,
            audienceId: target.audienceId,
            vars: payload,
          });
          // Member resolution (Tranche 2.6 will populate this via the
          // rights-graph module). For now, return empty so the
          // shape is set and plugin-messages can iterate it harmlessly.
          const memberIds: readonly string[] = [];
          results.push({
            audienceId: target.audienceId,
            templateId: target.templateId,
            body,
            memberIds,
          });
        }
        return results;
      },
      listRoutesForEvent(eventType) {
        const rule = byEventType.get(eventType);
        if (rule === undefined) return [];
        return rule.targets.map((t) => ({
          audienceId: t.audienceId,
          templateId: t.templateId,
        }));
      },
      listEventTypes() {
        return [...byEventType.keys()];
      },
    });

    ctx.logger.info(
      `routing: activated with ${String(rules.length)} rule(s)`,
    );
  },
});
