---
title: Create a plugin
description: Scaffold, wire, and verify a new domain plugin.
sidebar_position: 4
---

# Create a plugin

A plugin is a self-contained domain unit. It owns its own tables,
server actions, API refs, React components, and pages. The host
activates the plugin at boot with a scoped runtime context.

## Scaffold

```shell
pnpm new-plugin gradebook
```

That generates `plugins/gradebook/`:

```text
plugins/gradebook/
├── package.json              @plugin/plugin-gradebook
├── tsconfig.json
└── src/
    ├── apiRefs.ts            createApiRef + createRouteRef declarations
    ├── index.ts              definePlugin({ id, version, contributes, … })
    └── pages.tsx             PageBlueprint contributions (empty)
```

The `apiRefs.ts` subpath export is the **only** legitimate seam other
plugins use to reach this plugin's typed surface.

## Wire into the host

The scaffold does not touch `apps/host/`. Add the plugin manually so
the activation set is always explicit:

```ts
// apps/host/src/plugins.ts
import gradebookPlugin from "@plugin/plugin-gradebook";

export const plugins = [
  // …existing plugins
  gradebookPlugin,
];
```

And the workspace dependency:

```json
// apps/host/package.json
{
  "dependencies": {
    "@plugin/plugin-gradebook": "workspace:*"
  }
}
```

Then:

```shell
pnpm install
```

The plugin activates on the next host boot.

## Manifest anatomy

```ts
// plugins/gradebook/src/index.ts
import { definePlugin } from "@plugin/core";
import { gradebookApiRef } from "./apiRefs.js";
import { gradebookPageBlueprint } from "./pages.js";

export default definePlugin({
  id: "gradebook",
  version: "0.0.0",
  contributes: {
    apiRefs: [gradebookApiRef],
    extensions: [gradebookPageBlueprint],
    serverActions: { /* qualified by host */ },
    tables: { /* drizzle tables */ },
    stateMachines: { /* xstate machines */ },
  },
  consumes: [
    // sibling apiRefs this plugin reads
  ],
  activate(ctx) {
    // wire stores, register apis, declare schema, etc.
  },
});
```

Every contribution lives under one `contributes.*` field. See
[Architecture → Plugin model](../architecture/plugin-model.md) for the
full field set.

## Verify

Treat the iteration as incomplete until the plugin is actually
reachable. Per the project's verification rule (`plugin/CLAUDE.md`),
an iteration is not done until:

1. `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0` are
   green at workspace root.
2. The host boots: `pnpm --filter @plugin/host dev`.
3. The route the plugin owns returns the expected HTTP code:
   `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/<route>`.
4. A snapshot of the rendered page is captured.

HTTP 200 is necessary, not sufficient. The receipt is the JPEG.

## Next steps

- [Create a module](./create-a-module.md) — extend an existing plugin.
- [Run the host](./run-the-host.md) — boot the Next.js app.
- [Server actions](../framework/server-actions.md) — the plugin's
  mutation surface.
