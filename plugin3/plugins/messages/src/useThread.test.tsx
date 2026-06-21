/**
 * The realtime path of useThread: a fired MESSAGES_TOPIC event must invalidate →
 * refetch the open thread, and the subscription must be cleaned up on unmount.
 * The unit-level proof of the live comment update (mirrors hello/useNotices).
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { eventsApiRef, type EventsApi } from "@keystone/frontend-plugin-api";
import { useThread } from "./useThread.js";
import { messagesApiRef, type MessagesClient } from "./api.js";

/** A controllable EventsApi: fire events on demand, count active subscriptions. */
function controllableEvents() {
  const byTopic = new Map<string, Set<(d: unknown) => void>>();
  let unsubscribes = 0;
  const api: EventsApi = {
    subscribe(topic, listener) {
      const set = byTopic.get(topic) ?? new Set();
      set.add(listener);
      byTopic.set(topic, set);
      return () => {
        set.delete(listener);
        unsubscribes += 1;
      };
    },
  };
  return {
    api,
    fire: (topic: string) => byTopic.get(topic)?.forEach((l) => l({})),
    count: (topic: string) => byTopic.get(topic)?.size ?? 0,
    unsubscribes: () => unsubscribes,
  };
}

function fakeClient() {
  const threadQuery = vi.fn(async () => ({
    document: { id: "iep-1", matterId: "m-1", type: "iep", state: "draft", title: "t", authorPartyId: "casey", previewLine: "", createdAt: "2026-05-01T00:00:00.000Z" },
    comments: [],
    events: [],
  }));
  const client = {
    getDocumentThread: { query: threadQuery },
    commentOnDocument: { mutate: vi.fn() },
  };
  return { client: client as unknown as MessagesClient, threadQuery };
}

function Probe() {
  useThread("iep-1");
  return null;
}

afterEach(() => cleanup());

describe("useThread — realtime", () => {
  it("refetches the thread when a realtime event fires, and unsubscribes on unmount", async () => {
    const ev = controllableEvents();
    const fake = fakeClient();
    const view = renderInApp(<Probe />, {
      apis: [
        [messagesApiRef, fake.client],
        [eventsApiRef, ev.api],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });

    await waitFor(() => expect(fake.threadQuery).toHaveBeenCalledTimes(1)); // initial load
    expect(ev.count("messages/inbox")).toBe(1); // subscribed to MESSAGES_TOPIC (comments)
    expect(ev.count("iep/notices")).toBe(1); // …AND IEP_TOPIC (signatures / in-effect flip)

    ev.fire("messages/inbox"); // a comment posted elsewhere → realtime signal
    await waitFor(() => expect(fake.threadQuery.mock.calls.length).toBeGreaterThan(1)); // refetched

    const afterComment = fake.threadQuery.mock.calls.length;
    ev.fire("iep/notices"); // a co-signer signed elsewhere → the timeline must refresh too
    await waitFor(() => expect(fake.threadQuery.mock.calls.length).toBeGreaterThan(afterComment));

    view.unmount();
    expect(ev.unsubscribes()).toBe(2); // both subscriptions cleaned up
  });
});
