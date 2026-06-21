/**
 * The caseload backend — the cross-plugin aggregator. The plugin:
 *   - owns the `caseload.contributors` ExtensionPoint (seeded with an array a
 *     domain module pushes into; modules init first, so it's full by request time);
 *   - on init, builds the tRPC router over the injected matter + directory +
 *     access-control services and the collected contributors, and mounts it on
 *     the Hono httpRouter at `/api/caseload/trpc` with a principal-resolving context.
 *
 * The aggregator imports NO domain plugin — enrichment arrives only through the
 * ExtensionPoint. The `CaseloadRouter` type (from ./router) is what the frontend
 * tRPC client imports, type-only, for end-to-end typing.
 */
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { coreServices, createBackendModule, createBackendPlugin } from "@keystone/backend-plugin-api";
import { CASELOAD_PLUGIN_ID, MILESTONES_CHANNEL, type CaseloadContributor } from "@keystone/plugin-caseload-common";
import { matterServiceRef } from "@keystone/plugin-matter-backend";
import { directoryServiceRef } from "@keystone/plugin-directory-backend";
import { workflowServiceRef } from "@keystone/plugin-workflow-backend";
import { documentServiceRef } from "@keystone/plugin-document-backend";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { createCaseloadRouter } from "./router.js";
import { caseloadContributorExtensionPoint } from "./extensionPoint.js";

export { caseloadContributorExtensionPoint } from "./extensionPoint.js";
export type { CaseloadRouter } from "./router.js";
export { assembleCaseload, type AssembleCaseloadDeps } from "./service.js";

/** Registers the age-milestones channel on the matter rail (fired clocks render there). */
export const milestonesTimelineModule = createBackendModule({
  pluginId: "messages",
  moduleId: "milestones-timeline",
  register(reg) {
    reg.registerInit({
      deps: { timeline: timelineChannelsExtensionPoint },
      init({ timeline }) {
        timeline.addChannel(MILESTONES_CHANNEL);
      },
    });
  },
});

export const caseloadBackendPlugin = createBackendPlugin({
  pluginId: CASELOAD_PLUGIN_ID,
  register(reg) {
    // Contributors collected here; the router closes over this array reference,
    // so every module's `addContributor` (run before this plugin's init) is seen.
    const contributors: CaseloadContributor[] = [];
    const keys = new Set<string>();
    reg.registerExtensionPoint(caseloadContributorExtensionPoint, {
      addContributor: (c) => {
        // A key collision would silently clobber one plugin's cell with another's
        // (order-dependent). Per the framework's stance, a misconfigured graph is
        // a BOOT ERROR, not a silent drop.
        if (keys.has(c.key)) {
          throw new Error(`caseload: duplicate contributor key "${c.key}" — two plugins claim the same cell`);
        }
        keys.add(c.key);
        contributors.push(c);
      },
    });

    reg.registerInit({
      deps: {
        http: coreServices.httpRouter,
        auth: coreServices.auth,
        accessControl: coreServices.accessControl,
        auditor: coreServices.auditor,
        deadlines: coreServices.deadlines,
        logger: coreServices.logger,
        matter: matterServiceRef,
        directory: directoryServiceRef,
        workflows: workflowServiceRef,
        documents: documentServiceRef,
      },
      async init({ http, auth, accessControl, auditor, deadlines, logger, matter, directory, workflows, documents }) {
        const caseloadRouter = createCaseloadRouter({
          matter,
          directory,
          accessControl,
          auditor,
          deadlines,
          workflows,
          documents,
          contributors,
          onContributorError: (key, err) =>
            logger.error(`caseload contributor "${key}" failed — skipping its cells`, { err: String(err) }),
        });

        const trpcApp = new Hono();
        trpcApp.use(
          "/trpc/*",
          trpcServer({
            endpoint: `/api/${CASELOAD_PLUGIN_ID}/trpc`,
            router: caseloadRouter,
            createContext: (_opts, c) => ({
              principal: auth.principalFromHeaders(c.req.raw.headers),
            }),
          }),
        );
        http.use(trpcApp);

        logger.info("caseload backend ready", { contributors: contributors.length });
      },
    });
  },
});

export default caseloadBackendPlugin;
