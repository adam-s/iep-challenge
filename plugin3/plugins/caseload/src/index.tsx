/**
 * The caseload frontend plugin. Wires the surface's frontend seams:
 *   - an ApiBlueprint extension provides the tRPC client (deps: identityApiRef);
 *   - a PageBlueprint mounts the page at "/caseload";
 *   - a NavItemBlueprint adds the sidebar link.
 *
 * The student detail page declares a contributable `mergeBox` input (the IEP sign
 * box lives in the "Change" tab). Cross-plugin enrichment of the caseload LIST
 * still lives in the backend contributor ExtensionPoint — the list page stays a
 * thin DTO renderer.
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
  NavItemBlueprint,
  PageBlueprint,
} from "@keystone/frontend-plugin-api";
import { CASELOAD_PLUGIN_ID } from "@keystone/plugin-caseload-common";
import { caseloadApiRef, createCaseloadClient } from "./api.js";
import { CaseloadPage } from "./CaseloadPage.js";
import { PeopleAdminPage } from "./PeopleAdminPage.js";
import { StudentDetailPage } from "./StudentDetailPage.js";
import { caseloadRoute, peopleRoute, studentDetailRoute } from "./routes.js";

export { caseloadApiRef } from "./api.js";
export type { CaseloadClient } from "./api.js";

/**
 * Drop a box into the student detail "Change" tab (below the IEP conversation).
 * The blueprint fixes `attachTo` to the page's `mergeBox` input, so the iep plugin
 * contributes its sign box without caseload importing iep (and vice versa).
 */
export const StudentChangeMergeBoxBlueprint = createExtensionBlueprint<
  { readonly element: ReactElement },
  typeof coreExtensionData.reactElement
>({
  kind: "student-change-merge-box",
  attachTo: { id: "page:caseload/student-detail", input: "mergeBox" },
  output: [coreExtensionData.reactElement],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
  },
});

/** Drop a panel into the Change tab's right rail (beside the IEP conversation). */
export const StudentChangeSidePanelBlueprint = createExtensionBlueprint<
  { readonly element: ReactElement },
  typeof coreExtensionData.reactElement
>({
  kind: "student-change-side-panel",
  attachTo: { id: "page:caseload/student-detail", input: "sidePanel" },
  output: [coreExtensionData.reactElement],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
  },
});

/**
 * Drop a stage-action region into the student's State-timeline tab (above the
 * timeline). This is the seam every workflow stage plugs into — consent contributes
 * its request/grant/refuse box here; evaluation, eligibility, ARD follow the same
 * way, without caseload importing any of them.
 */
export const StudentTimelineActionBlueprint = createExtensionBlueprint<
  { readonly element: ReactElement },
  typeof coreExtensionData.reactElement
>({
  kind: "student-timeline-action",
  attachTo: { id: "page:caseload/student-detail", input: "timelineActions" },
  output: [coreExtensionData.reactElement],
  *factory(params) {
    yield coreExtensionData.reactElement.with(params.element);
  },
});

const studentDetailPage = PageBlueprint.makeWithOverrides({
  name: "student-detail",
  inputs: {
    mergeBox: createExtensionInput([coreExtensionData.reactElement], { singleton: true, optional: true }),
    sidePanel: createExtensionInput([coreExtensionData.reactElement], { singleton: true, optional: true }),
    // A LIST (each workflow stage contributes its action region to the timeline tab).
    timelineActions: createExtensionInput([coreExtensionData.reactElement]),
  },
  output: [
    coreExtensionData.reactElement,
    coreExtensionData.routePath,
    coreExtensionData.routeRef.optional(),
    coreExtensionData.title.optional(),
  ],
  factory(originalFactory, ctx) {
    const mergeBox = ctx.inputs.mergeBox?.get(coreExtensionData.reactElement);
    const sidePanel = ctx.inputs.sidePanel?.get(coreExtensionData.reactElement);
    const timelineActions = ctx.inputs.timelineActions
      .map((a) => a.get(coreExtensionData.reactElement))
      .filter((x): x is ReactElement => x !== undefined);
    return originalFactory({
      path: "/student/:matterId/:tab",
      routeRef: studentDetailRoute,
      title: "Student",
      element: createElement(StudentDetailPage, { mergeBox, sidePanel, timelineActions }),
    });
  },
});

export const caseloadPlugin = createFrontendPlugin({
  pluginId: CASELOAD_PLUGIN_ID,
  routes: { caseload: caseloadRoute, studentDetail: studentDetailRoute, people: peopleRoute },
  extensions: [
    apiExtension(
      "api",
      createApiFactory({
        api: caseloadApiRef,
        deps: { identity: identityApiRef },
        factory: ({ identity }) => createCaseloadClient(identity),
      }),
    ),
    PageBlueprint.make({
      name: "home",
      params: { path: "/caseload", element: <CaseloadPage />, routeRef: caseloadRoute, title: "Caseload" },
    }),
    studentDetailPage,
    PageBlueprint.make({
      name: "people",
      params: { path: "/people", element: <PeopleAdminPage />, routeRef: peopleRoute, title: "People" },
    }),
    NavItemBlueprint.make({ name: "home", params: { routeRef: caseloadRoute, label: "Caseload", order: 1 } }),
    NavItemBlueprint.make({ name: "people", params: { routeRef: peopleRoute, label: "People", order: 2 } }),
  ],
});

export default caseloadPlugin;
