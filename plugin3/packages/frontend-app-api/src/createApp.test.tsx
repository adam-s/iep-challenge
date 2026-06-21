import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { render, screen, cleanup } from "@testing-library/react";
import type { ReactElement } from "react";
import {
  apiExtension,
  coreExtensionData,
  createApiFactory,
  createApiRef,
  createExtension,
  createExtensionBlueprint,
  createExtensionInput,
  createFrontendModule,
  createFrontendPlugin,
  createRouteRef,
  NavItemBlueprint,
  PageBlueprint,
  useApi,
} from "@keystone/frontend-plugin-api";
import { createApp } from "./createApp.js";

interface GreeterApi {
  greet(name: string): string;
}
const greeterRef = createApiRef<GreeterApi>().with({ id: "plugin.hello.greeter" });

function HomePage() {
  const greeter = useApi(greeterRef);
  return createElement("h1", null, greeter.greet("world"));
}

const homeRoute = createRouteRef();

const helloPlugin = createFrontendPlugin({
  pluginId: "hello",
  routes: { home: homeRoute },
  extensions: [
    apiExtension("greeter", createApiFactory(greeterRef, { greet: (n) => `hello ${n}` })),
    PageBlueprint.make({
      name: "home",
      params: { path: "/", element: createElement(HomePage), routeRef: homeRoute, title: "Home" },
    }),
    NavItemBlueprint.make({ name: "home", params: { routeRef: homeRoute, label: "Home" } }),
  ],
});

afterEach(() => cleanup());

describe("createApp", () => {
  it("registers contributed APIs in the registry", () => {
    const app = createApp({ plugins: [helloPlugin] });
    expect(app.apis.get(greeterRef)?.greet("x")).toBe("hello x");
  });

  it("renders the page for the current route and the nav link, through the seams", () => {
    const app = createApp({ plugins: [helloPlugin] });
    render(app.element);
    // page body rendered via useApi
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("hello world");
    // nav link rendered via useRouteRef resolving the routeRef to "/"
    const link = screen.getByRole("link", { name: "Home" });
    expect(link.getAttribute("href")).toBe("/");
  });

  it("disables an extension via app-config", () => {
    const app = createApp({
      plugins: [helloPlugin],
      config: { app: { extensions: { "nav-item:hello/home": { disabled: true } } } },
    });
    render(app.element);
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
    // the page still renders — only the nav item was disabled
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("hello world");
  });

  it("passes per-extension config through the configSchema to the factory", () => {
    let received: unknown;
    const configured = createFrontendPlugin({
      pluginId: "cfg",
      extensions: [
        createExtension({
          name: "probe",
          attachTo: { id: "root", input: "apis" },
          output: [coreExtensionData.apiFactory],
          configSchema: {
            defaultValue: { label: "default" },
            parse: (raw) => raw as { label: string },
          },
          factory(ctx) {
            received = ctx.config;
            return [
              coreExtensionData.apiFactory.with(
                createApiFactory(createApiRef<{}>().with({ id: "cfg.noop" }), {}),
              ),
            ];
          },
        }),
      ],
    });
    createApp({
      plugins: [configured],
      config: { app: { extensions: { "cfg/probe": { config: { label: "from-config" } } } } },
    });
    expect(received).toEqual({ label: "from-config" });
  });

  it("composes cross-plugin UI: owner declares an input + exports a blueprint; a plugin AND a module fill it", () => {
    const ownerRoute = createRouteRef();

    // Owner exports a blueprint fixing attachTo to its page's `cards` input.
    const SlotCardBlueprint = createExtensionBlueprint<
      { readonly element: ReactElement },
      typeof coreExtensionData.reactElement
    >({
      kind: "slot-card",
      attachTo: { id: "page:owner/home", input: "cards" },
      output: [coreExtensionData.reactElement],
      *factory(params) {
        yield coreExtensionData.reactElement.with(params.element);
      },
    });

    const ownerPage = PageBlueprint.makeWithOverrides({
      name: "home",
      inputs: { cards: createExtensionInput([coreExtensionData.reactElement]) },
      output: [
        coreExtensionData.reactElement,
        coreExtensionData.routePath,
        coreExtensionData.routeRef.optional(),
        coreExtensionData.title.optional(),
      ],
      factory(originalFactory, ctx) {
        const cards = ctx.inputs.cards
          .map((c) => c.get(coreExtensionData.reactElement))
          .filter((x): x is ReactElement => x !== undefined);
        return originalFactory({
          path: "/",
          routeRef: ownerRoute,
          element: createElement("main", null, "owner-page", ...cards.map((c, i) => createElement("div", { key: i }, c))),
        });
      },
    });

    const owner = createFrontendPlugin({
      pluginId: "owner",
      routes: { home: ownerRoute },
      extensions: [ownerPage],
    });
    // Another plugin contributes a card — no import of owner's internals.
    const contributor = createFrontendPlugin({
      pluginId: "contrib",
      extensions: [SlotCardBlueprint.make({ name: "c", params: { element: createElement("p", null, "card-from-plugin") } })],
    });
    // A module injects a card into the owner plugin without forking it.
    const addon = createFrontendModule({
      pluginId: "owner",
      extensions: [SlotCardBlueprint.make({ name: "m", params: { element: createElement("p", null, "card-from-module") } })],
    });

    const app = createApp({ plugins: [owner, contributor], modules: [addon] });
    render(app.element);
    expect(screen.getByText("card-from-plugin")).toBeTruthy();
    expect(screen.getByText("card-from-module")).toBeTruthy();
  });

  it("fails loudly when a page attaches to a missing input", () => {
    const broken = createFrontendPlugin({
      pluginId: "broken",
      extensions: [
        PageBlueprint.make({
          name: "x",
          attachTo: { id: "app/routes", input: "ghost" },
          params: { path: "/x", element: createElement("div") },
        }),
      ],
    });
    expect(() => createApp({ plugins: [broken] })).toThrow(/declares no such input/);
  });
});
