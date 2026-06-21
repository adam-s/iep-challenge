/**
 * The messages frontend plugin. Wires the conversation surface:
 *   - an ApiBlueprint extension provides the tRPC client (deps: identityApiRef);
 *   - a PageBlueprint mounts the standalone thread at "/thread/:documentId" AND
 *     declares a contributable `mergeBox` input (the "owner declares a slot"
 *     pattern — hello's `cards`, here for the conversation).
 *
 * It EXPORTS `ThreadView`/`MatterChange` so the student Change tab mounts the same
 * conversation, and `ThreadMergeBoxBlueprint` so the iep plugin drops its sign box
 * into the thread without messages importing iep. `useThreadDocumentId` is the
 * contract a contributed box uses to learn which IEP it's acting on.
 */
import { createElement, type ReactElement } from "react";
import {
  apiExtension,
  coreExtensionData,
  createApiFactory,
  createExtensionBlueprint,
  createExtensionInput,
  createFrontendPlugin,
  identityApiRef,
  PageBlueprint,
} from "@keystone/frontend-plugin-api";
import { createMessagesClient, messagesApiRef } from "./api.js";
import { ThreadPage } from "./ThreadPage.js";
import { threadRoute } from "./routes.js";

export { messagesApiRef } from "./api.js";
export type { MessagesClient } from "./api.js";
export { ThreadView } from "./ThreadView.js";
export { MatterChange } from "./MatterChange.js";
export { useThreadDocumentId, ThreadDocumentIdProvider } from "./ThreadContext.js";

/**
 * Drop a box (e.g. the iep merge box) below the thread conversation. The blueprint
 * fixes `attachTo` to the thread page's `mergeBox` input, so contributors never
 * learn the page's id — they call `.make({ element: <IepMergeBox/> })`.
 */
export const ThreadMergeBoxBlueprint = createExtensionBlueprint<
  { readonly element: ReactElement },
  typeof coreExtensionData.reactElement
>({
  kind: "thread-merge-box",
  attachTo: { id: "page:messages/thread", input: "mergeBox" },
  output: [coreExtensionData.reactElement],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
  },
});

const threadPage = PageBlueprint.makeWithOverrides({
  name: "thread",
  inputs: { mergeBox: createExtensionInput([coreExtensionData.reactElement], { singleton: true, optional: true }) },
  output: [
    coreExtensionData.reactElement,
    coreExtensionData.routePath,
    coreExtensionData.routeRef.optional(),
    coreExtensionData.title.optional(),
  ],
  factory(originalFactory, ctx) {
    const mergeBox = ctx.inputs.mergeBox?.get(coreExtensionData.reactElement);
    return originalFactory({
      path: "/thread/:documentId",
      routeRef: threadRoute,
      title: "Conversation",
      element: createElement(ThreadPage, { mergeBox }),
    });
  },
});

export const messagesPlugin = createFrontendPlugin({
  pluginId: "messages",
  routes: { thread: threadRoute },
  extensions: [
    apiExtension(
      "api",
      createApiFactory({
        api: messagesApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createMessagesClient(identity),
      }),
    ),
    threadPage,
  ],
});

export default messagesPlugin;
