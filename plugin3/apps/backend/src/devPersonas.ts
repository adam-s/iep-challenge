/**
 * Dev personas — a throwaway, UNGATED endpoint that serves the impersonation
 * roster for the dev persona switcher: every active seeded person (id, kind,
 * displayName). The switcher is used by ALL roles, so it can't ride an admin-gated
 * people list; it rides this dev-only route instead (mirrors how plugin2's
 * directory served the persona list). NOT registered in production. GET /api/dev/personas.
 */
import { Hono } from "hono";
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";

export const devPersonasPlugin = createBackendPlugin({
  pluginId: "dev",
  register(reg) {
    reg.registerInit({
      deps: { http: coreServices.httpRouter, directory: directoryServiceRef },
      init({ http, directory }) {
        const app = new Hono();
        app.get("/personas", (c) => {
          // Every active seeded person is switchable (the demo set is all real
          // humans). A 1000-row page is plenty for a dev directory.
          const { people } = directory.listPeople(1, 1000);
          const personas = people
            .filter((p) => p.active)
            .map((p) => ({ id: p.id, kind: p.kind, displayName: p.displayName }));
          return c.json(personas);
        });
        http.use(app);
      },
    });
  },
});

export default devPersonasPlugin;
