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

/**
 * Context passed to a `PageBlueprint`'s `render(ctx)` function.
 *
 * The catch-all calls `render(ctx)` per-request and returns the
 * resulting `ReactNode`. Plugin pages use this context to:
 *
 * - read URL params (the matched dynamic segments) and the
 *   pathname / search params;
 * - resolve canonical or plugin ApiRefs via `getApi(ref)` — the
 *   same accessor as `getServerApi` from `@plugin/runtime`, threaded
 *   through the per-request scope.
 *
 * Plugin pages never touch `next/*` or `@/boot`. Everything host-
 * shaped flows through `ctx.getApi(...)`. (D-0039 §6.)
 */
export interface PageRenderContext {
  readonly params: Readonly<Record<string, string>>;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  getApi<T>(ref: ApiRef<T>): Promise<T>;
}

/**
 * Function form of a page contribution. Returns the React tree
 * the host renders at the matched path. Async-aware (server
 * components can `await` data fetches).
 */
export type PageRenderFn = (
  ctx: PageRenderContext,
) => ReactNode | Promise<ReactNode>;

export interface RouteData {
  /** URL pathname this route serves (e.g. "/admin/audiences"). */
  readonly path: string;
  /**
   * Pre-rendered React element. Used for trivial pages that need
   * no params and no host context. One of `element` or `render`
   * is required.
   */
  readonly element?: ReactElement;
  /**
   * Render function — receives the matched params and a
   * `getApi(ref)` accessor for host-bound services. Used for
   * pages that depend on request-scoped state (active persona,
   * URL params, search params). One of `element` or `render` is
   * required.
   */
  readonly render?: PageRenderFn;
  /** Display title for breadcrumb / tab; falls back to extension name. */
  readonly title?: string;
  /** Icon used in the nav when this route opts into a nav item. */
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
}
export const routeDataRef = createExtensionDataRef<RouteData>({
  id: "core.route",
});

export interface NavItemData {
  /**
   * URL the link points to. Plugins should prefer `routeRef` so the
   * host owns the URL space (D-0030); `href` is the escape hatch for
   * non-route URLs (a CDN link, a `/api/...` endpoint, etc.).
   *
   * Exactly one of `href` and `routeRef` is required. When both are
   * present, `routeRef` wins.
   */
  readonly href?: string;
  /**
   * Typed handle to a route the host binds at boot. The host
   * resolves this to a URL via its RouteBindings; the plugin
   * source never hardcodes the URL.
   */
  readonly routeRef?:
    | RouteRef<Record<string, never>>
    | ExternalRouteRef<Record<string, never>>;
  /** Display label in the sidebar. */
  readonly label: string;
  /** Optional icon. */
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  /** Lower numbers sort first; default 100. */
  readonly order?: number;
  /** Nav section name; default "Plugins". */
  readonly section?: string;
  /**
   * Persona-kind allowlist (UX4). When provided, the sidebar
   * resolver only renders this nav item if the active persona's
   * `kind` is in the set. When omitted, the item is visible to
   * every persona (current behavior — backwards compatible).
   *
   * Strings here match the persona-kind union used by the
   * directory plugin (`case_manager`, `family`, `administrator`,
   * etc.). Encoded as readonly string[] at this boundary so the
   * UI package doesn't need to depend on the directory plugin's
   * kind type.
   */
  readonly visibleTo?: readonly string[];
}
export const navItemDataRef = createExtensionDataRef<NavItemData>({
  id: "core.navItem",
});

/**
 * Iter 29: page-help block contribution. Each plugin that owns a
 * page can contribute one help block per page surface; the topbar's
 * "?" button opens a side drawer that picks the matching block by
 * `pathPattern` and renders the persona-aware sections.
 *
 * The persona-aware shape is the load-bearing design choice: a
 * parent reading the same page gets a different explanation than
 * the case manager reading it. The help drawer makes the persona-
 * awareness thesis literally explicit instead of implicit — and
 * doubles as in-product onboarding.
 *
 * Content is plain data (serializable across the RSC boundary) so
 * the HelpDrawer client component can receive it via props.
 */
export interface PageHelpSection {
  readonly heading: string;
  readonly body: string;
  /** Optional bullet list under the body. */
  readonly bullets?: readonly string[];
}

export interface PageHelpContent {
  readonly title: string;
  /** One-line summary under the title. */
  readonly subtitle?: string;
  readonly sections: readonly PageHelpSection[];
}

export interface PageHelpData {
  /** URL path pattern this help block covers — matched verbatim
   *  or via the same matcher PageBlueprint uses (e.g. `/meetings`
   *  or `/meetings/:meetingId/conversation`). */
  readonly pathPattern: string;
  /** Per-persona-kind content. `default` is the fallback when no
   *  kind-specific block exists. */
  readonly content: Readonly<
    Record<string, PageHelpContent> & { default: PageHelpContent }
  >;
}

export const pageHelpDataRef = createExtensionDataRef<PageHelpData>({
  id: "core.pageHelp",
});
