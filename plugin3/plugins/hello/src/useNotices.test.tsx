/**
 * The realtime path of useNotices, exercised (not the inert stub): a fired
 * topic event must invalidate → refetch the notices query, and the subscription
 * must be cleaned up on unmount. This is the unit-level proof of the live-update
 * the Playwright E2E shows end-to-end.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { eventsApiRef, type EventsApi } from "@keystone/frontend-plugin-api";
import { useNotices } from "./useNotices.js";
import { helloApiRef, type HelloClient } from "./api.js";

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
  const noticesQuery = vi.fn(async () => []);
  const client = {
    status: { query: vi.fn() },
    greet: { mutate: vi.fn() },
    reset: { mutate: vi.fn() },
    notices: { query: noticesQuery },
    postNotice: { mutate: vi.fn() },
  };
  return { client: client as unknown as HelloClient, noticesQuery };
}

function Probe() {
  useNotices();
  return null;
}

afterEach(() => cleanup());

describe("useNotices — realtime", () => {
  it("refetches the board when a realtime event fires, and unsubscribes on unmount", async () => {
    const ev = controllableEvents();
    const fake = fakeClient();
    const view = renderInApp(<Probe />, {
      apis: [
        [helloApiRef, fake.client],
        [eventsApiRef, ev.api],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });

    await waitFor(() => expect(fake.noticesQuery).toHaveBeenCalledTimes(1)); // initial load
    expect(ev.count("hello/notices")).toBe(1); // subscribed to the topic

    ev.fire("hello/notices"); // a post happened elsewhere → realtime signal
    await waitFor(() => expect(fake.noticesQuery.mock.calls.length).toBeGreaterThan(1)); // refetched

    view.unmount();
    expect(ev.unsubscribes()).toBe(1); // cleaned up
  });
});
