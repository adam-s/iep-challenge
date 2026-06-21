import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const config = {

  // Suppress the dev overlay + "N issues" indicator during persona walkthroughs.
  // Re-enable per-developer with NEXT_PUBLIC_DEV_OVERLAY=1.
  devIndicators: process.env.NEXT_PUBLIC_DEV_OVERLAY === "1"
    ? undefined
    : false,

  outputFileTracingRoot: resolve(__dirname, "..", ".."),

  

  transpilePackages: [
    "@plugin/core",
    "@plugin/document",
    "@plugin/runtime",
    "@plugin/ui",
    "@plugin/service-cache",
    "@plugin/service-root-health",
    "@plugin/plugin-breadcrumb",
    "@plugin/plugin-directory",
    "@plugin/plugin-document",
    "@plugin/plugin-iep",
    "@plugin/plugin-lesson",
    "@plugin/plugin-matter-workspace",
    "@plugin/plugin-modified-lesson",
    "@plugin/plugin-pwn",
  ],

  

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
