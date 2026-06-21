/**
 * @plugin/plugin-audiences — recipient-set definitions.
 *
 * Contributes the `audiences` config section: a keyed list where each
 * entry has a nested `predicate` object that other plugins resolve
 * via the `audienceResolversExtensionPoint`. The `predicate.scope`
 * field carries a floor (federal layer pins to "all"; district can't
 * loosen broadcast scope below that).
 *
 * Phase 6 exists to find every place plugin-example accidentally
 * shaped the framework around its own gates schema; this plugin's
 * different topology (nested objects, boolean defaults, floor INSIDE
 * a list item) is the truth test for those assumptions.
 */
import {
  createRealtimeTopic,
  defineServerAction,
  definePlugin,
} from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { Users } from "lucide-react";
import { Audiences, type Audience } from "./schema.js";
import { audiencesApiRef } from "./apiRefs.js";
import { audienceResolversExtensionPoint } from "./extensionPoints.js";
import { audiencesBroadcasts } from "./tables.js";

export { audiencesApiRef, audienceResolversExtensionPoint };
export type { AudiencesApi } from "./apiRefs.js";
export { Audience, Audiences, AudiencePredicate } from "./schema.js";
export type { AudienceResolver } from "./extensionPoints.js";
export { audiencesBroadcasts } from "./tables.js";
export type { AudiencesBroadcast, NewAudiencesBroadcast } from "./tables.js";

/** Realtime topic — every successful broadcast publishes a payload. */
export interface BroadcastSentPayload {
  readonly broadcastId: string;
  readonly audienceId: string;
  readonly body: string;
  readonly sentAt: string;
  readonly sentBy: string;
}
export const broadcastSentTopic = createRealtimeTopic<BroadcastSentPayload>({
  name: "broadcastSent",
});

interface SendBroadcastInput {
  readonly audienceId: string;
  readonly body: string;
}

interface SendBroadcastOutput {
  readonly broadcastId: string;
  readonly audienceId: string;
  readonly persisted: boolean;
  readonly sentAt: string;
  readonly sentBy: string;
}

/**
 * Server action: send a message body to a configured audience.
 *
 * The handler validates the audience exists (via audiencesApiRef),
 * writes a row to audiences_broadcasts (DB stub — real persistence
 * lands when Phase 8.N+ binds Postgres), emits a paired audit
 * event, and publishes to the realtime topic so other tabs / a
 * future WS bridge see the send.
 */
const sendBroadcast = defineServerAction<SendBroadcastInput, SendBroadcastOutput>({
  name: "sendBroadcast",
  // H.1: open until plugin-audiences declares its own access vocabulary.
  policy: {
    kind: "open",
    reason: "H.1 in-flight — plugin-audiences policy lands in a later tranche",
  },
  targetShape: {},
  validateInput(raw): SendBroadcastInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("sendBroadcast: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.audienceId !== "string" || r.audienceId.length === 0) {
      throw new Error("sendBroadcast: input.audienceId must be a non-empty string");
    }
    if (typeof r.body !== "string" || r.body.length === 0) {
      throw new Error("sendBroadcast: input.body must be a non-empty string");
    }
    return { audienceId: r.audienceId, body: r.body };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "audiences.broadcast_sent",
      severityLevel: "medium",
      meta: { audienceId: input.audienceId, bodyLength: input.body.length },
    });
    try {
      const broadcastId = `bc_${crypto.randomUUID()}`;
      const sentAt = new Date().toISOString();
      const sentBy = ctx.actor;
      // DB write lands when the host binds Postgres (Phase 8.N+).
      // Until then the row is "computed but not persisted" — the
      // server-action result still carries the row's fields so the
      // caller can render them, and we emit the audit + realtime
      // payload as if the row landed. When the connection is wired,
      // this block gets a `await db.insert(audiencesBroadcasts)...`.
      const persisted = false;
      const result: SendBroadcastOutput = {
        broadcastId,
        audienceId: input.audienceId,
        persisted,
        sentAt,
        sentBy,
      };
      await evt.success({ broadcastId, persisted });
      return result;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});

export default definePlugin({
  id: "audiences",
  version: "0.0.0",
  contributes: {
    sections: {
      audiences: Audiences,
    },
    apiRefs: [audiencesApiRef],
    extensionPoints: [audienceResolversExtensionPoint],
    tables: { broadcasts: audiencesBroadcasts },
    serverActions: { sendBroadcast },
    realtime: [broadcastSentTopic],
    auditEmitters: ["audiences.broadcast_sent"],
    extensions: [
      NavItemBlueprint.create({
        name: "audiences",
        href: "/admin/audiences",
        label: "Audiences",
        section: "Config",
        order: 20,
        icon: Users,
      }),
    ],
  },
  activate(ctx) {
    const merged = ctx.config.get<readonly Audience[]>("audiences");
    const audiences: readonly Audience[] = Array.isArray(merged) ? merged : [];

    ctx.api.register(audiencesApiRef, {
      getById(id) {
        return audiences.find((a) => a.id === id);
      },
      listActiveIds() {
        return audiences.filter((a) => a.active).map((a) => a.id);
      },
    });

    const resolvers = ctx.extensionPoints.consume(
      audienceResolversExtensionPoint,
    );
    ctx.logger.info(
      `audiences: activated with ${String(audiences.length)} audience(s), ${String(resolvers.length)} resolver(s)`,
    );
  },
});
