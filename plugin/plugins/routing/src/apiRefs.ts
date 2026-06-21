/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * plugin-messages (Tranche 4) consumes this to resolve an ingested
 * event into ready-to-send message rows. The result carries the
 * audience id, template id, rendered body, and the resolved member
 * list ready for fan-out.
 */
import { createApiRef } from "@plugin/core";

export interface RouteResult {
  readonly audienceId: string;
  readonly templateId: string;
  readonly body: string;
  /** Member ids resolved through audiencesApiRef.resolveMembers (or
   * an empty array if the resolver isn't installed / no resolver
   * matches the audience predicate's kind). */
  readonly memberIds: readonly string[];
}

export interface RoutingApi {
  /** Resolve an event into the rendered targets to fan out. */
  routeEvent(args: {
    eventType: string;
    payload: Record<string, unknown>;
  }): readonly RouteResult[];
  /** Inspect the (audience, template) bindings for an event type
   * without resolving members or rendering — admin/debug surface. */
  listRoutesForEvent(eventType: string): ReadonlyArray<{
    audienceId: string;
    templateId: string;
  }>;
  /** Every event type the plugin has a rule for. */
  listEventTypes(): readonly string[];
}

export const routingApiRef = createApiRef<RoutingApi>({
  id: "plugin.routing",
});
