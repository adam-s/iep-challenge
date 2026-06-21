/**
 * @keystone/dev-tools — light core (safe to import from tests + runtime):
 * the DEBUG logger and the perf reviewer. The Playwright/sharp CLI lives in
 * ./cli.ts and is run via tsx (`keystone-dev …`), never imported here, so
 * pulling the perf utilities into a test never drags in a browser engine.
 */
export { DEBUG, DEBUG_DIR } from "@keystone/debug";

export { QueryTracker, trackQueries } from "./perf/queryTracker.js";
export type { QuerySummary, ScanFinding } from "./perf/queryTracker.js";

export { defaultConfig } from "./config.js";
export type { DevToolsConfig, RouteSpec, PersonaSpec } from "./config.js";
