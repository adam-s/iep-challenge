/**
 * The one file that names every plugin installed in this deployment.
 *
 * Per design doc principles: plugins are explicitly listed, never
 * auto-discovered. New plugins are added here by hand. The order in
 * this array does NOT determine activation order — the host's
 * topological sort on `consumes` does that.
 *
 * Plugins in this build:
 *   plugin-example    — first sample plugin; gates section + GatesApi
 *   plugin-consumer   — consumes GatesApi; contributes a renderer
 *   plugin-audiences  — second feature plugin (Phase 6 truth test);
 *                       audiences section with nested-object floor
 */
import examplePlugin from "@plugin/plugin-example";
import consumerPlugin from "@plugin/plugin-consumer";
import audiencesPlugin from "@plugin/plugin-audiences";
import directoryPlugin from "@plugin/plugin-directory";
import templatesPlugin from "@plugin/plugin-templates";
import routingPlugin from "@plugin/plugin-routing";
import personasPlugin from "@plugin/plugin-personas";
import markdownModule from "@plugin/templates-module-markdown";
import rightsGraphModule from "@plugin/audiences-module-rights-graph";
import meetingsConfigPlugin from "@plugin/plugin-meetings-config";
import meetingsPlugin from "@plugin/plugin-meetings";
// M3: messages plugin deleted; the feed plugin (M1) owns the
// unified Post store and the messaging surface.
import adminProvisioningPlugin from "@plugin/plugin-admin-provisioning";
import calendarPlugin from "@plugin/plugin-calendar";
import feedPlugin from "@plugin/plugin-feed";
import { hostPlugin } from "./hostPlugin.js";

export const plugins = [
  examplePlugin,
  consumerPlugin,
  audiencesPlugin,
  directoryPlugin,
  templatesPlugin,
  routingPlugin,
  personasPlugin,
  markdownModule,
  rightsGraphModule,
  meetingsConfigPlugin,
  meetingsPlugin,
  adminProvisioningPlugin,
  calendarPlugin,
  feedPlugin,
  hostPlugin,
] as const;
