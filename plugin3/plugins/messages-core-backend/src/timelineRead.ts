/**
 * The ONE timeline projection — registered channels → auditor byTargets →
 * envelope present? map : skip — extracted behind a service so every surface
 * that renders the matter rail (the SPA's getMatterEvents AND the public read
 * API) projects through identical code. Two readers, one projection: a
 * divergence (a channel one surface shows and the other doesn't, a visibility
 * rule applied differently) is impossible by construction.
 *
 * The channel set lives in the factory's ROOT CONTEXT, shared across plugin
 * instances: messages-core's init copies its extension-point contributions in
 * (modules init first, so the set is complete), and any consumer reads it
 * lazily at request time — boot order between consumers never matters.
 *
 * The matter-access gate stays at the routers (each maps a denial to its own
 * protocol); what lives HERE is the projection's fail-closed core: a row with
 * no valid envelope is not a timeline fact, and any viewer kind not on the
 * staff allowlist gets the FAMILY view (visibility: "family" events only).
 *
 * addChannels is callable by any plugin that injects the service — by design
 * (it IS the contribution seam, fed by messages-core's extension point). The
 * containment: a channel grants no data by itself — every surfaced row still
 * needs a valid envelope, passes the visibility filter, and the routes gate
 * matter access first. Widening channels can never cross matters or kinds.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import {
  TIMELINE_PAYLOAD_KEY,
  TimelineEnvelope,
  type TimelineEvent,
} from "@keystone/plugin-messages-core-common";

/**
 * Staff-side kinds that may see `visibility: "staff"` events. ANY kind not on
 * this allowlist gets the FAMILY view (only `visibility: "family"` events) —
 * fail-closed by direction: a new or unknown persona kind (an advocate, a
 * surrogate parent, a guest) can never silently receive staff-only discipline
 * records. An event with no valid envelope renders for no one.
 */
export const STAFF_KINDS: ReadonlySet<string> = new Set([
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "evaluator",
  "administrator",
  "auditor",
  "system",
]);

export interface TimelineReadService {
  /** Contribute audit channels (messages-core's init copies its extension-point set here). */
  addChannels(channels: readonly string[]): void;
  /**
   * The matter's milestone events as `viewerKind` may see them, oldest-first
   * (time, then stable id). Callers gate matter ACCESS first (matterReadPolicy);
   * this applies the per-event visibility scoping.
   */
  eventsForMatter(matterId: string, viewerKind: string): readonly TimelineEvent[];
}

export const timelineReadServiceRef = createServiceRef<TimelineReadService>({
  id: "plugin.messages.timelineRead",
});

export const timelineReadServiceFactory = createServiceFactory({
  service: timelineReadServiceRef,
  deps: { auditor: coreServices.auditor, workflows: workflowServiceRef },
  // The shared channel registry — ONE set across all plugin instances.
  createRootContext: () => ({ channels: new Set<string>() }),
  factory: ({ auditor, workflows }, ctx: { channels: Set<string> }) =>
    ({
      addChannels(channels) {
        for (const c of channels) ctx.channels.add(c);
      },
      eventsForMatter(matterId, viewerKind) {
        // Milestone targets: the matter's workflows AND the matter itself — a
        // matter-scoped plugin (interop's roster sync) has no workflow row to
        // hang its event on; the matter id is its natural target.
        const targetIds = [matterId, ...workflows.listWorkflowsForMatter(matterId).map((w) => w.id)];
        const familyView = !STAFF_KINDS.has(viewerKind);
        const events: TimelineEvent[] = [];
        for (const channel of ctx.channels) {
          for (const a of auditor.byTargets(channel, targetIds)) {
            const parsed = TimelineEnvelope.safeParse(a.payload?.[TIMELINE_PAYLOAD_KEY]);
            if (!parsed.success) continue; // no/invalid envelope → not a timeline fact
            if (familyView && parsed.data.visibility !== "family") continue;
            events.push({
              id: `audit:${String(a.id)}`,
              kind: "milestone",
              at: a.at,
              actor: a.principalId,
              title: parsed.data.title,
              ...(parsed.data.detail !== undefined ? { detail: parsed.data.detail } : {}),
            });
          }
        }
        // Deterministic rail order: time, then the stable id (same-instant ties).
        return events.sort((x, y) => x.at.localeCompare(y.at) || x.id.localeCompare(y.id));
      },
    }) satisfies TimelineReadService,
});
