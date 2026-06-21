import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import audiencesPlugin from "@plugin/plugin-audiences";
import templatesPlugin from "@plugin/plugin-templates";
import routingPlugin, { routingApiRef } from "./index.js";

describe("@plugin/plugin-routing — end-to-end", () => {
  const layers: ReadonlyArray<readonly [string, unknown]> = [
    [
      "district",
      {
        audiences: [
          {
            id: "family_plus_team",
            label: "Family + team",
            active: true,
            predicate: { kind: "all_students", scope: "all" },
          },
          {
            id: "formal_record",
            label: "Formal record",
            active: true,
            predicate: { kind: "all_students", scope: "all" },
          },
        ],
        templates: [
          {
            id: "pwn_sent",
            bodies: [
              { audienceId: "", body: "PWN for {{student.firstName}}" },
              {
                audienceId: "family_plus_team",
                body: "{{actor.firstName}} sent a PWN for {{student.firstName}}",
              },
            ],
          },
        ],
        routing: [
          {
            eventType: "meetings.pwn.sent",
            targets: [
              { audienceId: "family_plus_team", templateId: "pwn_sent" },
              { audienceId: "formal_record", templateId: "pwn_sent" },
            ],
          },
        ],
      },
    ],
  ];

  it("activates after audiences + templates", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [...layers],
    });
    // Both deps must activate before routing.
    const order = host.activationOrder;
    expect(order.indexOf("audiences")).toBeLessThan(order.indexOf("routing"));
    expect(order.indexOf("templates")).toBeLessThan(order.indexOf("routing"));
  });

  it("listEventTypes returns every configured event_type", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(routingApiRef);
    expect(api.listEventTypes()).toEqual(["meetings.pwn.sent"]);
  });

  it("listRoutesForEvent returns the (audience, template) pairs", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(routingApiRef);
    expect(api.listRoutesForEvent("meetings.pwn.sent")).toEqual([
      { audienceId: "family_plus_team", templateId: "pwn_sent" },
      { audienceId: "formal_record", templateId: "pwn_sent" },
    ]);
  });

  it("routeEvent renders bodies per audience using the audience's body when present and falling back otherwise", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(routingApiRef);
    const results = api.routeEvent({
      eventType: "meetings.pwn.sent",
      payload: {
        actor: { firstName: "Casey" },
        student: { firstName: "Sam" },
      },
    });
    expect(results).toHaveLength(2);
    const family = results.find((r) => r.audienceId === "family_plus_team");
    const formal = results.find((r) => r.audienceId === "formal_record");
    expect(family?.body).toBe("Casey sent a PWN for Sam");
    // formal_record isn't in templates, falls back to ""
    expect(formal?.body).toBe("PWN for Sam");
  });

  it("routeEvent returns [] for an unknown event_type", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(routingApiRef);
    expect(api.routeEvent({ eventType: "missing", payload: {} })).toEqual([]);
  });

  it("routeEvent skips targets whose audience id is unknown", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, templatesPlugin, routingPlugin],
      layers: [
        [
          "district",
          {
            audiences: [
              {
                id: "family_plus_team",
                label: "Family + team",
                active: true,
                predicate: { kind: "all_students", scope: "all" },
              },
            ],
            templates: [
              {
                id: "pwn_sent",
                bodies: [{ audienceId: "", body: "x" }],
              },
            ],
            routing: [
              {
                eventType: "evt",
                targets: [
                  { audienceId: "family_plus_team", templateId: "pwn_sent" },
                  { audienceId: "ghost", templateId: "pwn_sent" },
                ],
              },
            ],
          },
        ],
      ],
    });
    const api = host.apiRegistry.get(routingApiRef);
    const results = api.routeEvent({ eventType: "evt", payload: {} });
    expect(results.map((r) => r.audienceId)).toEqual(["family_plus_team"]);
  });
});
