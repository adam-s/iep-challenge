/**
 * The hello frontend plugin. Exercises every frontend seam:
 *   - an ApiBlueprint extension provides the HelloApi implementation;
 *   - a PageBlueprint extension mounts the page at "/" AND declares a
 *     contributable `cards` input (the "owner declares a slot" pattern);
 *   - a NavItemBlueprint extension adds the sidebar link;
 *   - it EXPORTS `HelloCardBlueprint`, fixing attachTo to that input, so
 *     other plugins/modules drop cards onto the page without importing its
 *     internals — Backstage's EntityCardBlueprint pattern.
 */
import { createElement, type ReactElement } from "react";
import {
  apiExtension,
  coreExtensionData,
  createApiFactory,
  createExtensionBlueprint,
  createExtensionInput,
  createFrontendPlugin,
  createRouteRef,
  identityApiRef,
  NavItemBlueprint,
  PageBlueprint,
} from "@keystone/frontend-plugin-api";
import { createHelloClient, helloApiRef } from "./api.js";
import { HelloPage } from "./HelloPage.js";

export { helloApiRef } from "./api.js";
export type { HelloClient } from "./api.js";

const homeRoute = createRouteRef();

/**
 * Drop a card onto the hello page. The blueprint fixes `attachTo` to the
 * page's `cards` input, so contributors never learn the page's id/internals.
 */
export const HelloCardBlueprint = createExtensionBlueprint<
  { readonly element: ReactElement },
  typeof coreExtensionData.reactElement
>({
  kind: "hello-card",
  attachTo: { id: "page:hello/home", input: "cards" },
  output: [coreExtensionData.reactElement],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
  },
});

const homePage = PageBlueprint.makeWithOverrides({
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
      routeRef: homeRoute,
      title: "Hello",
      element: createElement(HelloPage, { cards }),
    });
  },
});

export const helloPlugin = createFrontendPlugin({
  pluginId: "hello",
  routes: { home: homeRoute },
  extensions: [
    // The tRPC client depends on the IdentityApi (to stamp the persona header).
    apiExtension(
      "api",
      createApiFactory({
        api: helloApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createHelloClient(identity),
      }),
    ),
    homePage,
    NavItemBlueprint.make({ name: "home", params: { routeRef: homeRoute, label: "Hello", order: 1 } }),
  ],
});

export default helloPlugin;
