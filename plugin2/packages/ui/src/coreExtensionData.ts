/**
 * Well-known ExtensionDataRefs for UI contributions.
 *
 * Plugins import these to emit (and consume) the standard shapes
 * the host's root extensions expect:
 *
 *   reactElementDataRef   — a React element (page body, nav body, etc.)
 *   routeDataRef          — a typed (path, element, label?, icon?) route
 *   navItemDataRef        — a sidebar nav-item descriptor
 *
 * Same pattern as Backstage's coreExtensionData: a small set of
 * stable, host-known data refs is the lingua franca. Plugins can
 * declare additional refs for custom contributions; these three
 * cover the standard "render a page", "add a nav link", "wrap the
 * layout" cases.
 */
import type { ReactElement, ReactNode, ComponentType } from "react";
import {
  createExtensionDataRef,
  type ApiRef,
  type ExternalRouteRef,
  type RouteRef,
} from "@plugin/core";

export const reactElementDataRef = createExtensionDataRef<ReactElement>({
  id: "core.reactElement",
});

export interface PageRenderContext {
  readonly params: Readonly<Record<string, string>>;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  getApi<T>(ref: ApiRef<T>): Promise<T>;
}

export type PageRenderFn = (
  ctx: PageRenderContext,
) => ReactNode | Promise<ReactNode>;

export interface RouteData {
   
  readonly path: string;
   
  readonly element?: ReactElement;
   
  readonly render?: PageRenderFn;
   
  readonly title?: string;
   
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
}
export const routeDataRef = createExtensionDataRef<RouteData>({
  id: "core.route",
});

export interface NavItemData {
   
  readonly href?: string;
   
  readonly routeRef?:
    | RouteRef<Record<string, never>>
    | ExternalRouteRef<Record<string, never>>;
   
  readonly label: string;
   
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
   
  readonly order?: number;
   
  readonly section?: string;
   
  readonly visibleTo?: readonly string[];
}
export const navItemDataRef = createExtensionDataRef<NavItemData>({
  id: "core.navItem",
});

export interface PageHelpSection {
  readonly heading: string;
  readonly body: string;
   
  readonly bullets?: readonly string[];
}

export interface PageHelpContent {
  readonly title: string;
   
  readonly subtitle?: string;
  readonly sections: readonly PageHelpSection[];
}

export interface PageHelpData {
   
  readonly pathPattern: string;
   
  readonly content: Readonly<
    Record<string, PageHelpContent> & { default: PageHelpContent }
  >;
}

export const pageHelpDataRef = createExtensionDataRef<PageHelpData>({
  id: "core.pageHelp",
});
