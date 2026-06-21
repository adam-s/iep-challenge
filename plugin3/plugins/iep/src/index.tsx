/**
 * The iep frontend plugin — the IEP-as-pull-request sign action. It owns the merge
 * box and CONTRIBUTES it into surfaces owned by others, using THEIR exported
 * blueprints (so it never reaches into their internals, and they never import iep):
 *   - ThreadMergeBoxBlueprint  → below the standalone /thread conversation;
 *   - StudentChangeMergeBoxBlueprint → the caseload student "Change" tab.
 * Plus an ApiBlueprint providing the tRPC client (deps: identityApiRef), registered
 * app-wide so the merge box's useIep works wherever it's mounted.
 */
import {
  apiExtension,
  createApiFactory,
  createFrontendPlugin,
  identityApiRef,
} from "@keystone/frontend-plugin-api";
import { ThreadMergeBoxBlueprint } from "@keystone/plugin-messages";
import { StudentChangeMergeBoxBlueprint, StudentChangeSidePanelBlueprint } from "@keystone/plugin-caseload";
import { createIepClient, iepApiRef } from "./api.js";
import { IepMergeBox } from "./IepMergeBox.js";
import { IepSidePanel } from "./IepSidePanel.js";

export { iepApiRef } from "./api.js";
export type { IepClient } from "./api.js";
export { IepMergeBox } from "./IepMergeBox.js";
export { IepSidePanel } from "./IepSidePanel.js";

export const iepPlugin = createFrontendPlugin({
  pluginId: "iep",
  extensions: [
    apiExtension(
      "api",
      createApiFactory({
        api: iepApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createIepClient(identity),
      }),
    ),
    ThreadMergeBoxBlueprint.make({ name: "thread", params: { element: <IepMergeBox /> } }),
    StudentChangeMergeBoxBlueprint.make({ name: "student-change", params: { element: <IepMergeBox /> } }),
    StudentChangeSidePanelBlueprint.make({ name: "student-change-panel", params: { element: <IepSidePanel /> } }),
  ],
});

export default iepPlugin;
