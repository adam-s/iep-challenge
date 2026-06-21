// Tranche-3 close-out snapshot. Pins the full installed-plugin
// surface including the new meetings-config sections + nav items.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { navItemDataRef, registerHostUIRoots } from "@plugin/ui";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import consumerPlugin from "@plugin/plugin-consumer";
import directoryPlugin from "@plugin/plugin-directory";
import templatesPlugin from "@plugin/plugin-templates";
import routingPlugin from "@plugin/plugin-routing";
import personasPlugin from "@plugin/plugin-personas";
import meetingsConfigPlugin from "@plugin/plugin-meetings-config";

describe("tranche-3 surface", () => {
  it("matches the committed tranche-3 surface snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [
        examplePlugin,
        consumerPlugin,
        audiencesPlugin,
        directoryPlugin,
        templatesPlugin,
        routingPlugin,
        personasPlugin,
        meetingsConfigPlugin,
      ],
      layers: [
        [
          "base",
          {
            gates: [],
            audiences: [],
            directory: [],
            templates: [],
            routing: [],
            personas: [],
            district: {},
            roles: [],
            factors: [],
            "meeting-gates": [],
            "pwn-fields": [],
            timelines: [],
            terminology: {},
            citations: [],
          },
        ],
      ],
    });
    registerHostUIRoots(host.extensionRegistry);
    host.extensionRegistry.resolve();
    const surface = {
      plugins: [...host.activationOrder].sort(),
      sections: host.plugins.flatMap((p) =>
        Object.keys(p.contributes.sections ?? {}),
      ).sort(),
      navItems: [
        ...host.extensionRegistry.childrenOf(
          "nav:core/app",
          "items",
          navItemDataRef,
        ),
      ]
        .map((n) => `${n.section ?? ""}|${n.href}`)
        .sort(),
    };
    expect(surface).toMatchSnapshot();
  });
});
