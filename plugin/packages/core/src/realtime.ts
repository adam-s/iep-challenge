/**
 * Realtime topic contributions — typed WebSocket-style pub/sub.
 *
 * A plugin declares topics it owns; other plugins (and clients)
 * publish + subscribe by qualified name `${pluginId}.${topic}`. The
 * host wires the transport — Phase 7.6 ships an in-process bus
 * (sync subscribers, no network); Phase 8 swaps in a real WebSocket
 * server when the host's persona surfaces need cross-tab broadcasts.
 *
 * Topics are FIRE-AND-FORGET. Subscribers receive messages, but
 * publishers never see who heard them. State changes that need
 * acknowledgement go through server actions (Phase 7.1), not topics.
 *
 * The contract intentionally stays narrow: every topic has one
 * payload type. No sub-channels, no routing keys, no message
 * filtering at this layer. Filtering happens in the subscriber if
 * needed.
 */

/**
 * A typed topic. The phantom `_payloadType` carrier preserves the
 * payload's type through the topic ref so subscribers and publishers
 * see the same shape without runtime checks.
 */
export interface RealtimeTopic<Payload = unknown> {
  readonly name: string;
  readonly _payloadType?: Payload;
}

/**
 * Create a typed topic. Local name is qualified by the host as
 * `${pluginId}.${name}`.
 */
export function createRealtimeTopic<Payload>(args: {
  name: string;
}): RealtimeTopic<Payload> {
  if (typeof args.name !== "string" || args.name.length === 0) {
    throw new Error(`createRealtimeTopic: name must be a non-empty string`);
  }
  return { name: args.name };
}

export type RealtimeSubscriber<Payload> = (payload: Payload) => void;

export interface RealtimeUnsubscribe {
  (): void;
}
