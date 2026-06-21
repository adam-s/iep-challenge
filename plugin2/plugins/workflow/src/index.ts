import { definePlugin } from "@plugin/core";
import { applySqliteSchema } from "@plugin/runtime";
import {
  WorkflowApi,
  workflowApiRef,
  workflowSchemaTables,
} from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

const workflowPlugin = definePlugin({
  id: "workflow",
  version: "0.0.0",
  contributes: {
    apiRefs: [workflowApiRef],
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    applySqliteSchema(db, workflowSchemaTables);
    const api = new WorkflowApi(db);
    ctx.api.register(workflowApiRef, api);
    ctx.logger.info("workflow: substrate online (schema applied, api bound)");
  },
});

export default workflowPlugin;
