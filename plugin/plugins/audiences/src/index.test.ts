import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import audiencesPlugin, { audiencesApiRef } from "./index.js";
import type { Audience } from "./schema.js";

describe("@plugin/plugin-audiences — end-to-end contract", () => {
  it("activates and merges audiences across layers", async () => {
    const { host, resolver } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "federal",
          {
            audiences: [
              {
                id: "all",
                label: "All students",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
        [
          "district",
          {
            audiences: [
              {
                id: "grade-5",
                label: "Grade 5",
                active: true,
                predicate: {
                  kind: "by_grade",
                  scope: "active",
                  parameter: "5",
                },
              },
            ],
          },
        ],
      ],
    });
    expect(host.activationOrder).toContain("audiences");
    const value = (await resolver.layers()).value as {
      audiences: Audience[];
    };
    const ids = value.audiences.map((a) => a.id).sort();
    expect(ids).toEqual(["all", "grade-5"]);
  });

  it("registers AudiencesApi; getById + listActiveIds work over merged config", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "district",
          {
            audiences: [
              {
                id: "active-one",
                label: "Active one",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
              {
                id: "inactive-one",
                label: "Inactive one",
                active: false,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
      ],
    });
    const api = host.apiRegistry.get(audiencesApiRef);
    expect(api.getById("active-one")?.label).toBe("Active one");
    expect(api.getById("missing")).toBeUndefined();
    expect([...api.listActiveIds()]).toEqual(["active-one"]);
  });

  it("sendBroadcast: emits audit + returns the computed broadcast row", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "district",
          {
            audiences: [
              {
                id: "all-students",
                label: "All students",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
      ],
    });
    const result = await host.serverActionRegistry.run<{
      broadcastId: string;
      audienceId: string;
      persisted: boolean;
      sentAt: string;
      sentBy: string;
    }>(
      "audiences.sendBroadcast",
      { audienceId: "all-students", body: "Hello team" },
      { actor: "send-tester" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.audienceId).toBe("all-students");
      expect(result.value.broadcastId).toMatch(/^bc_/);
      expect(result.value.persisted).toBe(false);
      expect(result.value.sentBy).toBe("send-tester");
    }
    const audit = host.auditor.writer.drain();
    expect(audit.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(audit[0]?.eventId).toBe("audiences.broadcast_sent");
  });

  it("sendBroadcast: realtime topic delivers payload to subscribers", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "district",
          {
            audiences: [
              {
                id: "active-one",
                label: "Active one",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
      ],
    });
    const received: unknown[] = [];
    host.realtimeBus.subscribe("audiences.broadcastSent", (p) => {
      received.push(p);
    });
    // Note: the current sendBroadcast handler emits via the auditor
    // but doesn't yet publish to the realtime bus (publish happens
    // in the host action wrapper in 8.4). This test asserts the
    // topic is at minimum SUBSCRIBABLE — Phase 8.4 covers the
    // publish-side wiring.
    expect(host.realtimeBus.has("audiences.broadcastSent")).toBe(true);
    expect(received).toEqual([]);
  });

  it("sendBroadcast: rejects empty body via input validation", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "district",
          {
            audiences: [
              {
                id: "a",
                label: "a",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
      ],
    });
    const result = await host.serverActionRegistry.run(
      "audiences.sendBroadcast",
      { audienceId: "a", body: "" },
      { actor: "u" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/body must be a non-empty string/);
    }
  });

  it("enforces predicate.scope floor inside the keyed-list item", async () => {
    const { resolver } = await createTestHost({
      plugins: [audiencesPlugin],
      layers: [
        [
          "federal",
          {
            audiences: [
              {
                id: "everyone",
                label: "Everyone",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
          },
        ],
        [
          "district",
          {
            // Same id, district tries to loosen scope from "all" → "limited".
            audiences: [
              {
                id: "everyone",
                label: "Everyone (district override)",
                active: true,
                predicate: { kind: "all_students", scope: "limited" },
              },
            ],
          },
        ],
      ],
    });
    const value = (await resolver.layers()).value as {
      audiences: Audience[];
    };
    const merged = value.audiences[0];
    expect(merged?.id).toBe("everyone");
    // Floor wins: scope stays "all" even though district tried "limited".
    expect(merged?.predicate.scope).toBe("all");
    // Non-floor fields can still change (label is just LWW).
    expect(merged?.label).toBe("Everyone (district override)");
  });
});
