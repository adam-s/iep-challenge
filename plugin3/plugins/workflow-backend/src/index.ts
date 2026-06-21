/**
 * @keystone/plugin-workflow-backend — the workflow primitive as a backend
 * service. There is no tRPC router or UI yet (the workflow surfaces are UI-last,
 * folded after the atomic base); this package's whole job is to own the
 * `workflows` table and expose CRUD to downstream FLOW/DOC plugins.
 *
 * The cross-plugin seam is a plugin-scoped `serviceRef`. A consuming plugin
 * (pwn-backend, consent-backend, …) declares `deps: { workflows: workflowServiceRef }`
 * in its `registerInit`; the registry resolves the factory below, which binds a
 * WorkflowService to the shared Drizzle client and ensures the table exists.
 *
 * Wiring: `apps/backend` does `backend.add(workflowServiceFactory)` once, before
 * any plugin that injects it.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { createWorkflowService, ensureWorkflowTables, type WorkflowService } from "./service.js";

export type { WorkflowService } from "./service.js";
export { createWorkflowService, ensureWorkflowTables, workflowTarget } from "./service.js";
export { workflows, workflowSchemaTables } from "./schema.js";

/** The seam downstream backends inject to read/write workflows. */
export const workflowServiceRef = createServiceRef<WorkflowService>({ id: "plugin.workflow.service" });

/**
 * The default WorkflowService implementation. Plugin-scoped, so it runs once per
 * consuming plugin — but every plugin shares the one Drizzle connection
 * (coreServices.database opens it in its root context), so all instances read
 * and write the same `workflows` table. Table creation is idempotent and lives
 * in `factory` (not `createRootContext`, which only receives root deps —
 * `database` is plugin-scoped).
 */
export const workflowServiceFactory = createServiceFactory({
  service: workflowServiceRef,
  deps: { database: coreServices.database },
  async factory({ database }) {
    const db = await (database as DatabaseService).getClient();
    ensureWorkflowTables(db);
    return createWorkflowService(db);
  },
});

export default workflowServiceFactory;
