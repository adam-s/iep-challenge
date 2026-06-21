/**
 * @keystone/plugin-matter-backend — the matter primitive as a backend service.
 * Owns the doc_matters table; exposes MatterService via a plugin-scoped
 * serviceRef downstream backends inject. The low-/no-UI half (the matter shell +
 * pages are UI-last). Same factory shape as workflow/directory: ensure the table
 * in `factory`, bind to the shared Drizzle connection.
 *
 * Wiring: `apps/backend` does `backend.add(matterServiceFactory)` once.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { createMatterService, ensureMatterTables, type MatterService } from "./service.js";

export type { MatterService } from "./service.js";
export { createMatterService, ensureMatterTables } from "./service.js";
export { matters, matterSchemaTables } from "./schema.js";

/** The seam downstream backends inject to read/write matters. */
export const matterServiceRef = createServiceRef<MatterService>({ id: "plugin.matter.service" });

export const matterServiceFactory = createServiceFactory({
  service: matterServiceRef,
  deps: { database: coreServices.database },
  async factory({ database }) {
    const db = await (database as DatabaseService).getClient();
    ensureMatterTables(db);
    return createMatterService(db);
  },
});

export default matterServiceFactory;
