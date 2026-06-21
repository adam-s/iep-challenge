#!/usr/bin/env node
/**
 * `pnpm new-module <host> <name>` — scaffold a new module that
 * extends a host plugin's extension point.
 *
 * Produces:
 *
 *   plugins/<host>-module-<name>/
 *   ├── package.json                — @plugin/<host>-module-<name>
 *   ├── tsconfig.json
 *   └── src/
 *       └── index.ts                — defineModule({ extends: "<host>", ... })
 *
 * Per D-0040 + plugin-api-contract.md §5, §10.
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const host = process.argv[2];
const name = process.argv[3];
if (
  typeof host !== "string" ||
  host.length === 0 ||
  typeof name !== "string" ||
  name.length === 0
) {
  console.error("Usage: pnpm new-module <host> <name>");
  console.error("  Example: pnpm new-module audiences rights-graph");
  process.exit(1);
}
const validate = (s, label) => {
  if (!/^[a-z][a-z0-9-]*$/.test(s)) {
    console.error(
      `Invalid ${label} "${s}": use lowercase letters, digits, and hyphens; start with a letter.`,
    );
    process.exit(1);
  }
};
validate(host, "host");
validate(name, "name");

const id = `${host}-module-${name}`;
const root = process.cwd();
const dir = join(root, "plugins", id);
if (existsSync(dir)) {
  console.error(`plugins/${id}/ already exists. Aborting.`);
  process.exit(1);
}

mkdirSync(join(dir, "src"), { recursive: true });

writeFileSync(
  join(dir, "package.json"),
  JSON.stringify(
    {
      name: `@plugin/${id}`,
      version: "0.0.0",
      private: true,
      description: `${name} module — extends @plugin/plugin-${host}`,
      type: "module",
      main: "./src/index.ts",
      types: "./src/index.ts",
      exports: {
        ".": {
          types: "./src/index.ts",
          default: "./src/index.ts",
        },
      },
      scripts: {
        typecheck: "tsc --noEmit -p tsconfig.json",
        test: "vitest run",
      },
      peerDependencies: {
        "@plugin/core": "workspace:*",
        [`@plugin/plugin-${host}`]: "workspace:*",
      },
      devDependencies: {
        "@plugin/core": "workspace:*",
        [`@plugin/plugin-${host}`]: "workspace:*",
        "@plugin/runtime": "workspace:*",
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
        types: ["node", "vitest/globals"],
      },
      include: ["src/**/*.ts"],
      exclude: ["node_modules", "dist"],
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(
  join(dir, "src/index.ts"),
  `/**
 * @plugin/${id} — extends @plugin/plugin-${host} by
 * contributing to one of its extension points.
 *
 * See plugin-api-contract.md §5 for the defineModule contract.
 */
import { defineModule } from "@plugin/core";
// import { someExtensionPoint } from "@plugin/plugin-${host}/extensionPoints";

export default defineModule({
  id: "${id}",
  extends: "${host}",
  version: "0.0.0",
  contributes: {
    // contributesTo: [someExtensionPoint],
  },
  activate(ctx) {
    // ctx.extensionPoints.contribute(someExtensionPoint, { ... });
    ctx.logger.info("${id}: activated");
  },
});
`,
);

console.log(`✓ Created plugins/${id}/`);
console.log("");
console.log("Next:");
console.log(`  1. Add to apps/host/src/plugins.ts:`);
console.log(
  `       import ${camel(name)}Module from "@plugin/${id}";`,
);
console.log(`       // then add ${camel(name)}Module to the plugins array.`);
console.log("  2. Add to apps/host/package.json deps:");
console.log(`       "@plugin/${id}": "workspace:*"`);
console.log("  3. Run: pnpm install");
console.log("");

function camel(s) {
  const parts = s
    .split(/[-_]+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return s;
  return parts
    .map((p, i) =>
      i === 0 ? p[0].toLowerCase() + p.slice(1) : p[0].toUpperCase() + p.slice(1),
    )
    .join("");
}
