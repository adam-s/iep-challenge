/**
 * A root-scoped service that owns the single Hono app. The plugin-scoped
 * httpRouter (see services.ts) mounts each plugin's sub-app under
 * `/api/<pluginId>` by calling `mount` here (Hono's `app.route`). Kept
 * separate from coreServices because owning the concrete app is a defaults
 * concern; the contract (`HttpRouterService`) lives in backend-plugin-api.
 */
import { createServiceRef } from "@keystone/backend-plugin-api";
import type { Hono } from "hono";

export interface RootHttpRouterService {
  readonly app: Hono;
  /** Mount a plugin's Hono sub-app at `path` (e.g. `/api/hello`). */
  mount(path: string, router: Hono): void;
}

export const rootHttpRouterServiceRef = createServiceRef<RootHttpRouterService, "root">({
  id: "core.rootHttpRouter",
  scope: "root",
});
