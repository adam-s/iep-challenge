/**
 * The default `coreServices.events` implementation: an in-process pub/sub bus.
 * `publish(topic, data)` synchronously fans out to every `subscribe`r on that
 * topic; `subscribe` returns an unsubscribe. One bus per backend (root scope).
 * The SSE endpoint (in createBackend) subscribes per connection and writes
 * frames; plugins publish a "changed" signal after a mutation commits.
 *
 * In-process only — a single Node process. A multi-process deploy swaps this
 * for a Redis/NATS-backed bus behind the same `EventsService` contract.
 */
import type { EventsService } from "@keystone/backend-plugin-api";

export function createRealtimeBus(): EventsService {
  const byTopic = new Map<string, Set<(data: unknown) => void>>();
  return {
    publish(topic, data) {
      const listeners = byTopic.get(topic);
      if (listeners === undefined) return;
      // Copy first — a listener may unsubscribe during dispatch. Isolate each:
      // one throwing/slow subscriber must not break the fan-out for the others,
      // nor propagate out of publish() to fail the (already-committed) caller.
      for (const listener of [...listeners]) {
        try {
          listener(data);
        } catch {
          // a faulty subscriber is its own problem, not the bus's
        }
      }
    },
    subscribe(topic, listener) {
      let listeners = byTopic.get(topic);
      if (listeners === undefined) {
        listeners = new Set();
        byTopic.set(topic, listeners);
      }
      listeners.add(listener);
      return () => {
        const set = byTopic.get(topic);
        if (set === undefined) return;
        set.delete(listener);
        if (set.size === 0) byTopic.delete(topic);
      };
    },
  };
}
