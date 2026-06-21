/**
 * Realtime inbox topic — the first activation of the framework's
 * dormant RealtimeBus seam (foundation-hardening.md §3, "live-inbox").
 *
 * ONE topic (`messages.inbox`), not one-per-person: the RealtimeBus
 * declares topics by static qualified name and is fire-and-forget with
 * no routing layer ("filtering happens in the subscriber" — see
 * @plugin/core realtime.ts). So `messages.send` publishes an InboxEvent
 * carrying its recipient set, and a subscriber (the future per-person
 * SSE bridge) keeps only events whose recipientPartyIds include its
 * viewer, then calls router.refresh(). The signal carries no message
 * body — it's a cache-bust nudge, not data transport.
 *
 * Server-side only today: the bus is in-process, so with no subscriber
 * the publish is a no-op. The client transport (an SSE route bridging
 * this bus to the browser + a useRealtime hook) is the remaining piece,
 * deferred to a supervised session because its payoff is only verifiable
 * against a running app.
 */
import { createRealtimeTopic } from "@plugin/core";

export interface InboxEvent {
  /** Parties who should see the new message — subscribers filter on this. */
  readonly recipientPartyIds: readonly string[];
  readonly matterId: string;
  readonly messageId: string;
  readonly threadRootId: string;
}

export const inboxTopic = createRealtimeTopic<InboxEvent>({ name: "inbox" });

/** Qualified bus name — `${pluginId}.${topic.name}`. The single source
 * of truth for publishers/subscribers; do not re-type the literal. */
export const INBOX_TOPIC_ID = "messages.inbox";
