/**
 * RealtimeBus — in-process pub/sub backing for plugin-contributed
 * realtime topics.
 *
 * Phase 7.6 ships the in-process transport: subscribers run
 * synchronously when publish is called. No network, no serialization,
 * no client-side bridge. Phase 8 introduces a WebSocket front for
 * cross-process / cross-tab broadcasts; the bus's PUBLIC contract
 * (declareTopic / publish / subscribe) stays the same.
 *
 * The bus is intentionally fire-and-forget. Errors thrown by one
 * subscriber don't stop others from receiving the message — they get
 * logged via the host's logger when wired, captured in this iteration
 * to a per-call collector returned from publish() so callers can
 * react if they want.
 */
import type { RealtimeSubscriber, RealtimeTopic, RealtimeUnsubscribe } from "@plugin/core";

export interface RealtimeTopicEntry {
  readonly pluginId: string;
  readonly localName: string;
  readonly qualifiedName: string;
  readonly topic: RealtimeTopic<unknown>;
}

export interface RealtimePublishResult {
  readonly delivered: number;
  readonly errors: readonly Error[];
}

export class RealtimeBus {
  readonly #topics = new Map<string, RealtimeTopicEntry>();
  readonly #subscribers = new Map<string, Set<RealtimeSubscriber<unknown>>>();

  declareTopic(pluginId: string, topic: RealtimeTopic<unknown>): void {
    const qualifiedName = `${pluginId}.${topic.name}`;
    if (this.#topics.has(qualifiedName)) {
      throw new Error(
        `RealtimeBus: duplicate topic "${qualifiedName}" — within a plugin every topic name must be unique`,
      );
    }
    this.#topics.set(qualifiedName, {
      pluginId,
      localName: topic.name,
      qualifiedName,
      topic,
    });
  }

  has(qualifiedName: string): boolean {
    return this.#topics.has(qualifiedName);
  }

  list(): readonly RealtimeTopicEntry[] {
    return [...this.#topics.values()];
  }

  ids(): readonly string[] {
    return [...this.#topics.keys()];
  }

  subscribe<Payload>(
    qualifiedName: string,
    handler: RealtimeSubscriber<Payload>,
  ): RealtimeUnsubscribe {
    if (!this.#topics.has(qualifiedName)) {
      throw new Error(
        `RealtimeBus.subscribe: unknown topic "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      );
    }
    let bucket = this.#subscribers.get(qualifiedName);
    if (bucket === undefined) {
      bucket = new Set();
      this.#subscribers.set(qualifiedName, bucket);
    }
    const cast = handler as RealtimeSubscriber<unknown>;
    bucket.add(cast);
    return () => {
      bucket?.delete(cast);
    };
  }

  publish<Payload>(qualifiedName: string, payload: Payload): RealtimePublishResult {
    if (!this.#topics.has(qualifiedName)) {
      throw new Error(
        `RealtimeBus.publish: unknown topic "${qualifiedName}" — known: ${this.ids().join(", ") || "(none)"}`,
      );
    }
    const bucket = this.#subscribers.get(qualifiedName);
    if (bucket === undefined || bucket.size === 0) {
      return { delivered: 0, errors: [] };
    }
    let delivered = 0;
    const errors: Error[] = [];
    for (const subscriber of bucket) {
      try {
        subscriber(payload);
        delivered += 1;
      } catch (err) {
        errors.push(err instanceof Error ? err : new Error(String(err)));
      }
    }
    return { delivered, errors };
  }
}
