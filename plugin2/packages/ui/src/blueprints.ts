/**
 * Blueprints — convenience factories for the common UI contribution
 * shapes. Same pattern as Backstage's PageBlueprint / NavItemBlueprint:
 * authors pass the small payload they care about (path, element,
 * label, icon); the blueprint constructs the full ExtensionDefinition
 * (attachTo, output, factory).
 *
 * Plugins SHOULD use these blueprints rather than calling
 * createExtension directly — keeps the attachTo ids consistent and
 * surfaces breaking changes in one place.
 */
import type { ComponentType, ReactElement } from "react";
import {
  createExtension,
  type ExtensionDefinition,
  type ExternalRouteRef,
  type RouteRef,
} from "@plugin/core";
import {
  navItemDataRef,
  pageHelpDataRef,
  routeDataRef,
  type NavItemData,
  type PageHelpData,
  type PageRenderFn,
  type RouteData,
} from "./coreExtensionData.js";

export const PageBlueprint = {
  create(
    params: {
       
      readonly name: string;
       
      readonly path: string;
       
      readonly title?: string;
       
      readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
    } & (
      | {
           
          readonly element: ReactElement;
          readonly render?: never;
        }
      | {
           
          readonly render: PageRenderFn;
          readonly element?: never;
        }
    ),
  ): ExtensionDefinition {
    return createExtension({
      kind: "page",
      name: params.name,
      attachTo: { id: "routes:core/app", input: "routes" },
      output: [routeDataRef],
      factory: () => {
        const route: RouteData = {
          path: params.path,
          ...(params.element !== undefined ? { element: params.element } : {}),
          ...(params.render !== undefined ? { render: params.render } : {}),
          ...(params.title !== undefined ? { title: params.title } : {}),
          ...(params.icon !== undefined ? { icon: params.icon } : {}),
        };
        return [routeDataRef.with(route)];
      },
    });
  },
};

export const NavItemBlueprint = {
  create(params: {
    readonly name: string;
    readonly href?: string;
    readonly routeRef?:
      | RouteRef<Record<string, never>>
      | ExternalRouteRef<Record<string, never>>;
    readonly label: string;
    readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
    readonly order?: number;
    readonly section?: string;
    readonly visibleTo?: readonly string[];
  }): ExtensionDefinition {
    if (params.href === undefined && params.routeRef === undefined) {
      throw new Error(
        `NavItemBlueprint("${params.name}"): one of href or routeRef is required`,
      );
    }
    return createExtension({
      kind: "nav-item",
      name: params.name,
      attachTo: { id: "nav:core/app", input: "items" },
      output: [navItemDataRef],
      factory: () => {
        const item: NavItemData = {
          label: params.label,
          ...(params.href !== undefined ? { href: params.href } : {}),
          ...(params.routeRef !== undefined ? { routeRef: params.routeRef } : {}),
          ...(params.icon !== undefined ? { icon: params.icon } : {}),
          ...(params.order !== undefined ? { order: params.order } : {}),
          ...(params.section !== undefined ? { section: params.section } : {}),
          ...(params.visibleTo !== undefined ? { visibleTo: [...params.visibleTo] } : {}),
        };
        return [navItemDataRef.with(item)];
      },
    });
  },
};

export const PageHelpBlueprint = {
  create(params: {
    readonly name: string;
    readonly pathPattern: string;
    readonly content: PageHelpData["content"];
  }): ExtensionDefinition {
    return createExtension({
      kind: "page-help",
      name: params.name,
      attachTo: { id: "help:core/pages", input: "blocks" },
      output: [pageHelpDataRef],
      factory: () => [
        pageHelpDataRef.with({
          pathPattern: params.pathPattern,
          content: params.content,
        }),
      ],
    });
  },
};
