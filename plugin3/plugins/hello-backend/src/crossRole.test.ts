/**
 * Cross-role correctness — the deterministic, in-process proof that the access
 * model holds across personas: a STAFF persona posts to the shared notice board,
 * a PARENT (family) persona reads what staff posted (shared state crosses roles),
 * and the parent is DENIED posting (the policy is server-enforced, not just a UI
 * affordance). This is the fast CI-friendly half of "prove cross roles work";
 * the live-propagation half is the Playwright two-tab E2E.
 */
import { describe, it, expect } from "vitest";
import { bootTestBackend } from "@keystone/backend-test-utils";
import { coreServices, createBackendPlugin, type EventsService } from "@keystone/backend-plugin-api";
import { helloBackendPlugin, type HelloRouter } from "./index.js";

const staff = { id: "casey", kind: "case_manager" } as const;
const parent = { id: "pat", kind: "family" } as const;

/** Read an SSE body stream until `marker` appears (or time out); returns the buffer. */
async function readSSEUntil(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  marker: string,
  budgetMs = 3000,
): Promise<string> {
  const decoder = new TextDecoder();
  let buf = "";
  const start = performance.now();
  while (performance.now() - start < budgetMs) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    if (buf.includes(marker)) return buf;
  }
  throw new Error(`SSE: never saw "${marker}"; got: ${buf}`);
}

describe("hello notices — cross-role correctness", () => {
  it("staff posts to the shared board; a parent reads it; the parent is DENIED posting", async () => {
    const t = await bootTestBackend({ features: [helloBackendPlugin] });
    try {
      const staffClient = t.client<HelloRouter>("hello", staff);
      const parentClient = t.client<HelloRouter>("hello", parent);

      // staff (authorized) writes to the SHARED board
      const posted = await staffClient.postNotice.mutate({ text: "Conference moved to Friday" });
      expect(posted.authorId).toBe("casey");

      // the parent reads what STAFF wrote — shared state crosses the role boundary
      const seen = await parentClient.notices.query();
      expect(seen.map((n) => n.text)).toContain("Conference moved to Friday");

      // the parent CANNOT post — server-enforced FORBIDDEN, not just a hidden button
      await expect(parentClient.postNotice.mutate({ text: "I should not be able to post" })).rejects.toThrow(
        /denied/i,
      );

      // and the denied write left no trace on the shared board
      const after = await parentClient.notices.query();
      expect(after).toHaveLength(1);
    } finally {
      await t.stop();
    }
  });

  it("rejects an empty notice at the zod boundary (for staff)", async () => {
    const t = await bootTestBackend({ features: [helloBackendPlugin] });
    try {
      const staffClient = t.client<HelloRouter>("hello", staff);
      await expect(staffClient.postNotice.mutate({ text: "" })).rejects.toThrow();
    } finally {
      await t.stop();
    }
  });

  it("a staff post pushes a realtime SSE event on the shared topic (a parent's live signal)", async () => {
    const t = await bootTestBackend({ features: [helloBackendPlugin] });
    try {
      const res = await t.backend.app.fetch(new Request("http://x/api/events?topics=hello/notices"));
      const reader = res.body?.getReader();
      if (reader === undefined) throw new Error("no SSE body");
      await readSSEUntil(reader, "event: ready"); // subscription is live — no publish/subscribe race
      await t.client<HelloRouter>("hello", staff).postNotice.mutate({ text: "live!" });
      const frame = await readSSEUntil(reader, "event: hello/notices"); // the push arrived
      expect(frame).toContain("hello/notices");
      await reader.cancel();
    } finally {
      await t.stop();
    }
  });

  it("the SSE channel is SIGNAL-ONLY: published data never reaches the client (no leak)", async () => {
    // A probe plugin captures the bus so the test can publish a payload directly.
    let bus: EventsService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      register(reg) {
        reg.registerInit({ deps: { events: coreServices.events }, init: ({ events }) => void (bus = events) });
      },
    });
    const t = await bootTestBackend({ features: [helloBackendPlugin, probe] });
    try {
      const res = await t.backend.app.fetch(new Request("http://x/api/events?topics=probe/x"));
      const reader = res.body?.getReader();
      if (reader === undefined) throw new Error("no SSE body");
      await readSSEUntil(reader, "event: ready");
      bus?.publish("probe/x", { secret: "DO-NOT-LEAK" }); // publish WITH a payload
      const frame = await readSSEUntil(reader, "event: probe/x");
      expect(frame).not.toContain("DO-NOT-LEAK"); // payload withheld
      expect(frame).toMatch(/event: probe\/x\r?\ndata: \{\}/); // only the empty signal rides
      await reader.cancel();
    } finally {
      await t.stop();
    }
  });

  it("a malformed (newline-injected) topic is filtered, not subscribed — the stream still opens", async () => {
    const t = await bootTestBackend({ features: [helloBackendPlugin] });
    try {
      // The bad topic contains a newline; it must be dropped (else it would break
      // the SSE `event:` field). The valid topic still works.
      const res = await t.backend.app.fetch(
        new Request("http://x/api/events?topics=hello/notices,bad%0Atopic"),
      );
      const reader = res.body?.getReader();
      if (reader === undefined) throw new Error("no SSE body");
      await readSSEUntil(reader, "event: ready"); // opened fine despite the bad topic
      await t.client<HelloRouter>("hello", staff).postNotice.mutate({ text: "ok" });
      await readSSEUntil(reader, "event: hello/notices"); // valid topic still delivers
      await reader.cancel();
    } finally {
      await t.stop();
    }
  });

  it("notices is rejected for an anonymous caller (no persona header → 401)", async () => {
    const t = await bootTestBackend({ features: [helloBackendPlugin] });
    try {
      // No x-keystone-persona header → no principal → protectedProcedure 401s.
      const res = await t.backend.app.fetch(new Request("http://x/api/hello/trpc/notices"));
      expect(res.status).toBe(401);
    } finally {
      await t.stop();
    }
  });
});
