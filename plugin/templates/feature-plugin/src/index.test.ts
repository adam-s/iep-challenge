import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import myPlugin, { __NAME__ApiRef } from "./index.js";

describe("@plugin/plugin-__NAME__", () => {
  it("activates and exposes its ApiRef", async () => {
    const { host } = await createTestHost({
      plugins: [myPlugin],
      layers: [["L", { __NAME__: [] }]],
    });
    expect(host.activationOrder).toContain("__NAME__");
    expect(host.apiRegistry.get(__NAME__ApiRef).hello()).toContain(
      "__NAME__",
    );
  });

  it("merges seeded layer data into the config", async () => {
    const { resolver } = await createTestHost({
      plugins: [myPlugin],
      layers: [
        [
          "L",
          {
            __NAME__: [
              { id: "one", name: "First" },
              { id: "two", name: "Second" },
            ],
          },
        ],
      ],
    });
    const merged = (await resolver.layers()).value as {
      __NAME__: { id: string; name: string }[];
    };
    expect(merged.__NAME__).toHaveLength(2);
  });
});
