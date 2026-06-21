/**
 * The well-known data refs that the app root + blueprints speak.
 * Mirrors Backstage's `coreExtensionData`: a small, stable vocabulary
 * every framework extension yields, so contributions compose without
 * each plugin inventing its own refs for "a React element" or "a path".
 */
import type { ReactElement } from "react";
import { createExtensionDataRef } from "./extensions.js";
import type { AnyRouteRef, RouteRef, AnyRouteRefParams } from "./routing.js";
import type { AnyApiFactory } from "./apis.js";

export type IconComponent = React.ComponentType<{ readonly size?: number }>;

export const coreExtensionData = {
  /** A renderable React element — page body, app-root element, etc. */
  reactElement: createExtensionDataRef<ReactElement>().with({ id: "core.reactElement" }),
  /** The path a routable extension lives at. */
  routePath: createExtensionDataRef<string>().with({ id: "core.routing.path" }),
  /** The RouteRef a routable extension is addressable by. */
  routeRef: createExtensionDataRef<RouteRef<AnyRouteRefParams>>().with({ id: "core.routing.ref" }),
  /** A human title (page title, nav label fallback). */
  title: createExtensionDataRef<string>().with({ id: "core.title" }),
  /** An icon component. */
  icon: createExtensionDataRef<IconComponent>().with({ id: "core.icon" }),
  /** A utility-API factory, contributed via ApiBlueprint to `root:apis`. */
  apiFactory: createExtensionDataRef<AnyApiFactory>().with({ id: "core.api.factory" }),
  /** A sidebar nav item descriptor. */
  navItem: createExtensionDataRef<NavItemData>().with({ id: "core.navItem" }),
} as const;

export interface NavItemData {
  readonly label: string;
  readonly routeRef: AnyRouteRef;
  readonly icon?: IconComponent;
  readonly order?: number;
  readonly section?: string;
}
