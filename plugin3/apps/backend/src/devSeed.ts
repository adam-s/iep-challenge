/**
 * Dev seed — a throwaway backend plugin that populates a known fixture on first
 * boot so the UI shows real data without manual setup. The scenario is chosen by
 * the `KS_SEED` env var (default "demo"); `complex` gives rich/off-path workflows
 * for surfacing render bugs. Scenarios live in `@keystone/seed` (shared with tests).
 * Idempotent — runs in a startup hook (after tables exist) and self-heals on
 * restart. NOT registered in production.
 */
import { coreServices, createBackendPlugin } from "@keystone/backend-plugin-api";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { runScenario } from "@keystone/seed";

export const devSeedPlugin = createBackendPlugin({
  pluginId: "dev-seed",
  register(reg) {
    reg.registerInit({
      deps: {
        lifecycle: coreServices.lifecycle,
        logger: coreServices.logger,
        database: coreServices.database,
        matter: matterServiceRef,
        directory: directoryServiceRef,
        documents: documentServiceRef,
        workflows: workflowServiceRef,
        deadlines: coreServices.deadlines,
      },
      async init({ lifecycle, logger, database, matter, directory, documents, workflows, deadlines }) {
        const db = await database.getClient();
        const name = process.env["KS_SEED"];
        lifecycle.addStartupHook(() => {
          const scenario = runScenario({ matter, directory, workflows, documents, deadlines, db }, name);
          logger.info("dev-seed checked", { scenario: scenario.name });
        });
      },
    });
  },
});

export default devSeedPlugin;
