// Tranche-2.9 surface snapshot — pins the full extension graph:
// every kind:plugin/name id + each plugin's nav-item contributions.
import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { navItemDataRef, registerHostUIRoots } from "@plugin/ui";
import examplePlugin from "@plugin/plugin-example";
import audiencesPlugin from "@plugin/plugin-audiences";
import directoryPlugin from "@plugin/plugin-directory";
import templatesPlugin from "@plugin/plugin-templates";
import routingPlugin from "@plugin/plugin-routing";
import personasPlugin from "@plugin/plugin-personas";

describe("tranche-2.9 extension surface", () => {
  it("matches the committed extension-graph snapshot", async () => {
    const { host } = await createTestHost({
      plugins: [
        examplePlugin,
        audiencesPlugin,
        directoryPlugin,
        templatesPlugin,
        routingPlugin,
        personasPlugin,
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
          },
        ],
      ],
    });
    registerHostUIRoots(host.extensionRegistry);
    host.extensionRegistry.resolve();
    const navItems = [
      ...host.extensionRegistry.childrenOf(
        "nav:core/app",
        "items",
        navItemDataRef,
      ),
    ].sort((a, b) => (a.label).localeCompare(b.label));
    expect({
      extensionIds: [...host.extensionRegistry.ids()].sort(),
      navItems: navItems.map((n) => ({
        href: n.href ?? null,
        routeRefId: n.routeRef?.id ?? null,
        label: n.label,
        section: n.section,
        order: n.order,
      })),
    }).toMatchSnapshot();
  });
});
