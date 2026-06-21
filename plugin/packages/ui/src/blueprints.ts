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

/**
 * Page extension factory. Each call returns one ExtensionDefinition
 * that attaches a route to the host's routes registry.
 *
 * Two forms — choose based on whether the page needs request
 * context:
 *
 * Trivial (static, no params, no host context):
 *
 *   PageBlueprint.create({
 *     name: "audiences",
 *     path: "/admin/audiences",
 *     title: "Audiences",
 *     element: <AudiencesAdminPage />,
 *   })
 *
 * Context-aware (per-request data, dynamic params,
 * `getApi(...)`):
 *
 *   PageBlueprint.create({
 *     name: "meeting-detail",
 *     path: "/meetings/:meetingId",
 *     title: "Meeting",
 *     render: async (ctx) => {
 *       const identity = await ctx.getApi(identityApiRef);
 *       const persona = await identity.getActivePersona();
 *       return <MeetingDetailPage meetingId={ctx.params.meetingId} persona={persona} />;
 *     },
 *   })
 *
 * Exactly one of `element` or `render` is required.
 */
export const PageBlueprint = {
  create(
    params: {
      /** Local name (extension id becomes `page:${pluginId}/${name}`). */
      readonly name: string;
      /** URL path (supports `:param` and trailing `*` splat — see matchRoute). */
      readonly path: string;
      /** Display title; falls back to name. */
      readonly title?: string;
      /** Icon used when a NavItemBlueprint pairs with this page. */
      readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
    } & (
      | {
          /** Pre-rendered element for trivial pages. */
          readonly element: ReactElement;
          readonly render?: never;
        }
      | {
          /** Render function for context-aware pages. */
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

/**
 * Nav-item extension factory. Adds a link to the sidebar; the link's
 * href usually matches a PageBlueprint's path.
 */
export const NavItemBlueprint = {
  create(params: {
    /** Local name (extension id becomes `nav-item:${pluginId}/${name}`). */
    readonly name: string;
    /**
     * URL the link points to. Plugins should prefer `routeRef` so the
     * host owns the URL space (D-0030); `href` is the escape hatch for
     * non-route URLs. Exactly one of href/routeRef is required; when
     * both are present, routeRef wins at render time.
     */
    readonly href?: string;
    readonly routeRef?:
      | RouteRef<Record<string, never>>
      | ExternalRouteRef<Record<string, never>>;
    /** Display label. */
    readonly label: string;
    /** Optional icon. */
    readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
    /** Sort order; lower first. Default 100. */
    readonly order?: number;
    /** Section group; default "Plugins". */
    readonly section?: string;
    /**
     * Persona-kind allowlist (UX4). When provided, the sidebar
     * only renders this nav item when the active persona's `kind`
     * is in the set. Omit to keep the item visible to every
     * persona (default — preserves pre-UX4 behavior).
     */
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

/**
 * Iter 29: page-help blueprint. Plugins contribute one help block
 * per page surface via `PageHelpBlueprint.create({ pathPattern,
 * content })`. The host's HelpDrawer resolves the block by matching
 * the current pathname + active persona kind.
 *
 * The persona-aware shape (content.default + content[kind]) is the
 * load-bearing design: a parent reading the same page gets a
 * different explanation than the case manager. Help drawer makes
 * the persona-awareness thesis literally explicit instead of
 * implicit.
 */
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
