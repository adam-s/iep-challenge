import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const config = {
  // Pin Next's workspace-root detection to plugin/. Without this, Next
  // finds the parent waypoint repo's pnpm-lock.yaml first and warns
  // about "multiple lockfiles" (file-tracing then captures the wrong tree).
  outputFileTracingRoot: resolve(__dirname, ".."),

  // Plugins are workspace packages; Next needs to transpile them since
  // they ship TypeScript source (not compiled dist). Every package
  // under packages/ and plugins/ is listed — omitting one causes Next
  // to either fall back to a stale build (silently) or fail to
  // resolve `.js` extensions inside workspace packages.
  transpilePackages: [
    "@plugin/core",
    "@plugin/runtime",
    "@plugin/ui",
    "@plugin/domain-rights",
    "@plugin/domain-expression",
    "@plugin/service-auth",
    "@plugin/service-cache",
    "@plugin/service-root-health",
    "@plugin/service-scheduler",
    "@plugin/plugin-admin-provisioning",
    "@plugin/plugin-audiences",
    "@plugin/audiences-module-rights-graph",
    "@plugin/plugin-calendar",
    "@plugin/plugin-consumer",
    "@plugin/plugin-directory",
    "@plugin/plugin-example",
    "@plugin/plugin-meetings",
    "@plugin/plugin-meetings-config",
    "@plugin/plugin-messages",
    "@plugin/plugin-personas",
    "@plugin/plugin-routing",
    "@plugin/plugin-templates",
    "@plugin/templates-module-markdown",
  ],

  // The workspace packages use TypeScript's nodenext `.js` import
  // convention (per DECISIONS.md D-0006 — keeps packages directly
  // runnable under Node). Webpack 5's extensionAlias maps those
  // ".js" import strings to ".ts" / ".tsx" source files at resolution
  // time. Without this, every import inside the @plugin/* packages
  // (which all use `from "./foo.js"`) fails Module Not Found.
  webpack: (config) => {
    config.resolve = config.resolve ?? {};
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".jsx": [".tsx", ".jsx"],
    };
    return config;
  },
};

export default config;
