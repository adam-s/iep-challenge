/**
 * @keystone/plugin-directory-backend — the directory edge substrate as a backend
 * service. Like workflow, this is the low-/no-UI half: it owns the
 * `directory_edges` table and exposes the DirectoryService via a plugin-scoped
 * serviceRef. The directory's Party/personaKind richness + its pages are UI-last.
 *
 * Downstream plugins (matter-backend, document-backend, pwn-backend) inject
 * `directoryServiceRef`, load the principal's active edges, and pass them to
 * `accessControl.canPerform` so an edge-gated policy (matter.read, …) resolves
 * against real relationships instead of staying fail-closed/undecidable.
 *
 * Wiring: `apps/backend` does `backend.add(directoryServiceFactory)` once.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { createDirectoryService, ensureDirectoryTables, type DirectoryService } from "./service.js";

export type { DirectoryService } from "./service.js";
export { createDirectoryService, ensureDirectoryTables } from "./service.js";
export { directoryEdges, directoryPeople, directorySchemaTables } from "./schema.js";

/** The seam downstream backends inject to load relationship edges for a decision. */
export const directoryServiceRef = createServiceRef<DirectoryService>({ id: "plugin.directory.service" });

/** Plugin-scoped; binds to the shared Drizzle connection and ensures the table on first injection. */
export const directoryServiceFactory = createServiceFactory({
  service: directoryServiceRef,
  deps: { database: coreServices.database },
  async factory({ database }) {
    const db = await (database as DatabaseService).getClient();
    ensureDirectoryTables(db);
    return createDirectoryService(db);
  },
});

export default directoryServiceFactory;
