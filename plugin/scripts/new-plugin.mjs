#!/usr/bin/env node
/**
 * `pnpm new-plugin <name>` — scaffold a new domain plugin.
 *
 * Produces:
 *
 *   plugins/<name>/
 *   ├── package.json                — @plugin/plugin-<name>
 *   ├── tsconfig.json
 *   └── src/
 *       ├── apiRefs.ts              — createApiRef, createRouteRef
 *       ├── index.ts                — definePlugin({ ... })
 *       └── pages.tsx               — (empty PageBlueprint registrations)
 *
 * After running, add one line to apps/host/src/plugins.ts to
 * include the new plugin in the host's activation set.
 *
 * Per D-0040 + plugin-api-contract.md §9.
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const name = process.argv[2];
if (typeof name !== "string" || name.length === 0) {
  console.error("Usage: pnpm new-plugin <name>");
  console.error("  Example: pnpm new-plugin gradebook");
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]*$/.test(name)) {
  console.error(
    `Invalid plugin name "${name}": use lowercase letters, digits, and hyphens; start with a letter.`,
  );
  process.exit(1);
}

const root = process.cwd();
const dir = join(root, "plugins", name);
if (existsSync(dir)) {
  console.error(`plugins/${name}/ already exists. Aborting.`);
  process.exit(1);
}

mkdirSync(join(dir, "src"), { recursive: true });

writeFileSync(
  join(dir, "package.json"),
  JSON.stringify(
    {
      name: `@plugin/plugin-${name}`,
      version: "0.0.0",
      private: true,
      description: `${name} plugin`,
      type: "module",
      main: "./src/index.ts",
      types: "./src/index.ts",
      exports: {
        ".": {
          types: "./src/index.ts",
          default: "./src/index.ts",
        },
        "./apiRefs": {
          types: "./src/apiRefs.ts",
          default: "./src/apiRefs.ts",
        },
      },
      scripts: {
        typecheck: "tsc --noEmit -p tsconfig.json",
        test: "vitest run",
      },
      peerDependencies: {
        "@plugin/core": "workspace:*",
        "@plugin/ui": "workspace:*",
      },
      devDependencies: {
        "@plugin/core": "workspace:*",
        "@plugin/runtime": "workspace:*",
        "@plugin/ui": "workspace:*",
      },
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(
  join(dir, "tsconfig.json"),
  JSON.stringify(
    {
      extends: "../../tsconfig.base.json",
      compilerOptions: {
        rootDir: "./src",
        jsx: "react-jsx",
        types: ["node", "vitest/globals"],
      },
      include: ["src/**/*.ts", "src/**/*.tsx"],
      exclude: ["node_modules", "dist"],
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(
  join(dir, "src/apiRefs.ts"),
  `/**
 * @plugin/plugin-${name} — typed refs.
 *
 * Plugin authors declare their public surface here:
 *   - ApiRefs: host-bound services this plugin implements.
 *   - ActionRefs: server-action handles other plugins / clients call.
 *   - RouteRefs: typed routes the host binds to URL patterns.
 *
 * Other plugins import refs from this file (the only legitimate
 * cross-plugin seam). Implementations go in index.ts's activate().
 */
import { createApiRef, createRouteRef } from "@plugin/core";

export interface ${pascal(name)}Api {
  // Define the methods other code calls on this plugin's API.
}

export const ${camel(name)}ApiRef = createApiRef<${pascal(name)}Api>({
  id: "${name}",
});

export const ${camel(name)}IndexRouteRef = createRouteRef({
  id: "${name}.index",
});
`,
);

writeFileSync(
  join(dir, "src/pages.tsx"),
  `/**
 * @plugin/plugin-${name} — page contributions.
 *
 * Register pages via PageBlueprint. Each blueprint attaches to
 * the host's routes:core/app extension point; the host's catch-all
 * dispatches.
 *
 * Example:
 *
 *   import { PageBlueprint } from "@plugin/ui";
 *
 *   export const indexPageBlueprint = PageBlueprint.create({
 *     name: "${name}-index",
 *     path: "/${name}",
 *     title: "${pascal(name)}",
 *     render: async (ctx) => <${pascal(name)}Page />,
 *   });
 */

export const ${camel(name)}PageExtensions = [
  // PageBlueprint.create({ ... }),
];
`,
);

writeFileSync(
  join(dir, "src/index.ts"),
  `import { definePlugin } from "@plugin/core";
import { ${camel(name)}ApiRef } from "./apiRefs.js";
import { ${camel(name)}PageExtensions } from "./pages.js";

export { ${camel(name)}ApiRef };
export type { ${pascal(name)}Api } from "./apiRefs.js";

export default definePlugin({
  id: "${name}",
  version: "0.0.0",
  contributes: {
    apiRefs: [${camel(name)}ApiRef],
    extensions: [...${camel(name)}PageExtensions],
  },
  activate(ctx) {
    ctx.api.register(${camel(name)}ApiRef, {
      // Implement the methods declared in ${pascal(name)}Api.
    });
    ctx.logger.info("${name}: activated");
  },
});
`,
);

console.log(`✓ Created plugins/${name}/`);
console.log("");
console.log("Next:");
console.log(`  1. Add to apps/host/src/plugins.ts:`);
console.log(`       import ${camel(name)}Plugin from "@plugin/plugin-${name}";`);
console.log(`       // then add ${camel(name)}Plugin to the plugins array.`);
console.log("  2. Add to apps/host/package.json deps:");
console.log(`       "@plugin/plugin-${name}": "workspace:*"`);
console.log("  3. Run: pnpm install");
console.log("");

function pascal(s) {
  return s
    .split(/[-_]+/)
    .filter((p) => p.length > 0)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join("");
}
function camel(s) {
  const p = pascal(s);
  return p[0].toLowerCase() + p.slice(1);
}
