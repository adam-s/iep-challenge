/**
 * The SPA entrypoint. The whole frontend composition: fetch the backend's
 * frontend-projected config, then createApp with the installed plugins + the
 * shell chrome + a dev identity + the config api, then render inside a React
 * Query provider (the reactive server-state cache the tRPC clients use).
 *
 * Two nav links seat the skeleton: an app-owned "Home" (an empty landing,
 * built from the same Page/NavItem blueprints a plugin uses but namespaced
 * "app"), and the hello plugin's wired surface. Adding a plugin is one line
 * in `plugins`.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "@keystone/ui";
import { readConfig } from "@keystone/config";
import { createApp } from "@keystone/frontend-app-api";
import {
  apiExtension,
  configApiRef,
  createApiFactory,
  createBrowserEventsApi,
  createRouteRef,
  eventsApiRef,
  identityApiRef,
  NavItemBlueprint,
  PageBlueprint,
} from "@keystone/frontend-plugin-api";
import { appShellExtensions } from "@keystone/app-shell";
import { helloPlugin } from "@keystone/plugin-hello";
import { caseloadPlugin } from "@keystone/plugin-caseload";
import { messagesPlugin } from "@keystone/plugin-messages";
import { iepPlugin } from "@keystone/plugin-iep";
import { consentPlugin } from "@keystone/plugin-consent";
import { evaluationPlugin } from "@keystone/plugin-evaluation";
import "@keystone/ui/tokens.css";
import "./styles.css";
import { HomePage } from "./home/HomePage.js";
import { LabPage } from "./lab/LabPage.js";
import { LabGithubPage } from "./lab-github/LabGithubPage.js";
import { KvLab } from "./lab/KvLab.js";
import { IepPreviewPage } from "./preview/IepPreviewPage.js";
import { CaseloadPreviewPage } from "./preview/CaseloadPreviewPage.js";
import { createDevIdentityApi } from "./devIdentity.js";

// Surface EVERY mutation failure. Without a mutation onError, a denied/failed action
// does nothing visible — the "nothing happens" bug (e.g. a non-member clicking Grant
// gets a silent 403). A mutation that sets its own onError overrides this; today none
// do, so this is the global safety net for all of them.
const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Something went wrong") },
  },
});

// The app-owned "Home" surface — an empty landing + its sidebar link, built
// from the same blueprints a plugin uses. Lives at /home so the hello plugin
// keeps "/" (the wired exemplar the e2e capstone drives).
const homeRoute = createRouteRef();
const homePage = PageBlueprint.make({
  name: "home",
  params: { path: "/home", element: <HomePage />, routeRef: homeRoute, title: "Home" },
});
const homeNav = NavItemBlueprint.make({
  name: "home",
  params: { routeRef: homeRoute, label: "Home", order: 0 },
});


// TEMP — Slice 1 · B2 component lab at /lab (no nav link). Remove at Stage E.
const labRoute = createRouteRef();
const labPage = PageBlueprint.make({
  name: "lab",
  params: { path: "/lab", element: <LabPage />, routeRef: labRoute, title: "Lab" },
});

// TEMP — Slice 1 composed IEP page PREVIEW (static sample data) at /preview/iep. Throwaway.
const iepPreviewRoute = createRouteRef();
const iepPreviewPage = PageBlueprint.make({
  name: "iep-preview",
  params: { path: "/preview/iep", element: <IepPreviewPage />, routeRef: iepPreviewRoute, title: "IEP preview" },
});

// TEMP — group the throwaway experiment pages under an "Experiments" nav section.
const labNav = NavItemBlueprint.make({
  name: "lab",
  params: { routeRef: labRoute, label: "Component lab", section: "Experiments", order: 1 },
});
const iepPreviewNav = NavItemBlueprint.make({
  name: "iep-preview",
  params: { routeRef: iepPreviewRoute, label: "IEP preview", section: "Experiments", order: 2 },
});

// TEMP — GitHub-lab at /lab-github: GitHub PR components rebuilt from Kibo. Throwaway.
const labGithubRoute = createRouteRef();
const labGithubPage = PageBlueprint.make({
  name: "lab-github",
  params: { path: "/lab-github", element: <LabGithubPage />, routeRef: labGithubRoute, title: "GitHub-lab" },
});
const labGithubNav = NavItemBlueprint.make({
  name: "lab-github",
  params: { routeRef: labGithubRoute, label: "GitHub-lab", section: "Experiments", order: 4 },
});

// TEMP — key/value display options to compare (keep one, delete the rest). /lab/kv.
const kvRoute = createRouteRef();
const kvPage = PageBlueprint.make({
  name: "kv-lab",
  params: { path: "/lab/kv", element: <KvLab />, routeRef: kvRoute, title: "Key/Value lab" },
});
const kvNav = NavItemBlueprint.make({
  name: "kv-lab",
  params: { routeRef: kvRoute, label: "Key/Value lab", section: "Experiments", order: 6 },
});

// Caseload preview (static, master–detail with stat-tile detail) at /preview/caseload.
const caseloadRoute = createRouteRef();
const caseloadPage = PageBlueprint.make({
  name: "caseload-preview",
  params: { path: "/preview/caseload", element: <CaseloadPreviewPage />, routeRef: caseloadRoute, title: "Caseload preview" },
});
const caseloadNav = NavItemBlueprint.make({
  name: "caseload-preview",
  params: { routeRef: caseloadRoute, label: "Caseload preview", section: "Experiments", order: 3 },
});

/** Load the backend's visibility-projected config; degrade to empty if unreachable. */
async function loadFrontendConfig() {
  try {
    const res = await fetch("/api/config");
    if (!res.ok) throw new Error(`/api/config responded ${res.status}`);
    return readConfig((await res.json()) as Record<string, unknown>);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[keystone] could not load /api/config — using empty config", err);
    return readConfig({});
  }
}

async function bootstrap(): Promise<void> {
  const config = await loadFrontendConfig();

  const app = createApp({
    plugins: [helloPlugin, caseloadPlugin, messagesPlugin, iepPlugin, consentPlugin, evaluationPlugin],
    extensions: [
      // The dashboard chrome (overrides the app/layout + app/nav builtins).
      ...appShellExtensions,
      // The app-owned Home surface (empty landing) + its nav link.
      homePage,
      homeNav,
      labPage,
      labGithubPage,
      iepPreviewPage,
      caseloadPage,
      kvPage,
      labNav,
      labGithubNav,
      iepPreviewNav,
      caseloadNav,
      kvNav,
      // The dev identity, provided through the well-known identityApiRef.
      apiExtension("dev-identity", createApiFactory(identityApiRef, createDevIdentityApi())),
      // The frontend config (each plugin reads its own section via configApiRef).
      apiExtension("app-config", createApiFactory(configApiRef, config)),
      // Realtime: SSE-backed topic subscriptions (each plugin invalidates its own queries).
      apiExtension("events", createApiFactory(eventsApiRef, createBrowserEventsApi())),
    ],
  });

  const container = document.getElementById("root");
  if (container === null) throw new Error("app: #root element not found");

  createRoot(container).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        {app.element}
        <Toaster richColors position="top-right" />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void bootstrap();
