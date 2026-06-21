/**
 * The host's own plugin manifest (D-0041 evolution).
 *
 * The host's UI surfaces — `/`, `/admin`, `/admin/persona`,
 * `/admin/:section` — are composition-root concerns that read the
 * activated plugin set, dev-mode auth, and the merged config tree.
 * Rather than putting these in `@plugin/ui` (which would mean the
 * framework layer owns host-shaped UI), or leaving them as
 * hand-written `apps/host/app/<route>/page.tsx` files (which keeps
 * the page tree divided across two systems), the host expresses
 * them as a plugin manifest just like any other plugin.
 *
 * The catch-all dispatches them uniformly. `apps/host/app/`
 * keeps only the catch-all + layout + API routes; everything
 * else flows through `PageBlueprint`s.
 *
 * Host pages CAN import `getHost`, `cookies`, etc. — they live in
 * `apps/host`. The no-host-imports rule applies to PLUGIN pages
 * (under `plugins/*`); host pages are free to compose.
 */
import { definePlugin } from "@plugin/core";
import { PageBlueprint } from "@plugin/ui";
import { HomePage } from "./pages/HomePage.js";
import { AdminIndexPage } from "./pages/AdminIndexPage.js";
import { PersonaSwitchPage } from "./pages/PersonaSwitchPage.js";
import { AdminSectionPage } from "./pages/AdminSectionPage.js";

export const hostPlugin = definePlugin({
  id: "host",
  version: "0.0.0",
  contributes: {
    extensions: [
      // `/` is a persona-aware redirect (never renders); HomePage
      // resolves the current persona and sends them to /feed (family)
      // or /students (everyone else) or /admin/persona (no persona).
      PageBlueprint.create({
        name: "home",
        path: "/",
        title: "Home",
        render: HomePage,
      }),
      PageBlueprint.create({
        name: "admin",
        path: "/admin",
        title: "Admin",
        render: AdminIndexPage,
      }),
      PageBlueprint.create({
        name: "admin-persona",
        path: "/admin/persona",
        title: "Switch persona",
        render: PersonaSwitchPage,
      }),
      PageBlueprint.create({
        name: "admin-section",
        path: "/admin/:section",
        title: "Section editor",
        render: AdminSectionPage,
      }),
    ],
  },
  activate(ctx) {
    ctx.logger.info("host: activated (4 host pages)");
  },
});
