import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import personasPlugin, { personasApiRef } from "./index.js";

const layers: ReadonlyArray<readonly [string, unknown]> = [
  [
    "district",
    {
      personas: [
        {
          id: "case_manager",
          label: "Case manager",
          canAuthorThreads: true,
          canAuthorBroadcasts: false,
        },
        {
          id: "administrator",
          label: "District administrator",
          canAuthorThreads: true,
          canAuthorBroadcasts: true,
        },
      ],
    },
  ],
];

describe("@plugin/plugin-personas", () => {
  it("activates and lists the configured persona kinds", async () => {
    const { host } = await createTestHost({
      plugins: [personasPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(personasApiRef);
    expect([...api.listIds()].sort()).toEqual([
      "administrator",
      "case_manager",
    ]);
  });

  it("getLabel returns the configured label", async () => {
    const { host } = await createTestHost({
      plugins: [personasPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(personasApiRef);
    expect(api.getLabel("case_manager")).toBe("Case manager");
    expect(api.getLabel("administrator")).toBe("District administrator");
  });

  it("getLabel returns undefined for unknown kinds", async () => {
    const { host } = await createTestHost({
      plugins: [personasPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(personasApiRef);
    expect(api.getLabel("auditor")).toBeUndefined();
  });

  it("getAffordances surfaces canAuthorThreads + canAuthorBroadcasts", async () => {
    const { host } = await createTestHost({
      plugins: [personasPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(personasApiRef);
    expect(api.getAffordances("case_manager")).toEqual({
      canAuthorThreads: true,
      canAuthorBroadcasts: false,
    });
    expect(api.getAffordances("administrator")).toEqual({
      canAuthorThreads: true,
      canAuthorBroadcasts: true,
    });
  });

  it("getAffordances returns undefined for unknown kinds", async () => {
    const { host } = await createTestHost({
      plugins: [personasPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(personasApiRef);
    // "family" is a valid PersonaKind but not configured in `layers`,
    // so the lookup misses. (Pre-iter-1 this test used "parent",
    // which was the equivalent valid-but-unconfigured kind.)
    expect(api.getAffordances("family")).toBeUndefined();
  });
});
