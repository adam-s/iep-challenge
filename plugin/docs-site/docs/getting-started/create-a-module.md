---
title: Create a module
description: Extend an existing plugin through one of its extension points.
sidebar_position: 5
---

# Create a module

A module is a contribution package anchored to **one** host plugin. It
declares `extends: "<host-plugin-id>"` and contributes to extension
points the host plugin owns. Modules are how external code adds
behavior to a plugin without owning that plugin's domain.

## When a module is the right shape

Use a module when the package …

- adds rows to an existing plugin's extension point (e.g. a new
  template formatter on the templates plugin),
- is deployment-specific (e.g. district-specific access-control
  vocabulary on the access-control plugin), or
- ships a back-end-only adapter that has no domain of its own.

Use a top-level plugin instead when the package owns a domain,
storage, server actions, or user-facing navigation.

## Scaffold

```shell
pnpm new-module templates markdown
```

That produces `plugins/templates-module-markdown/`:

```text
plugins/templates-module-markdown/
├── package.json              @plugin/templates-module-markdown
├── tsconfig.json
└── src/
    └── index.ts              defineModule({ id, extends: "templates", … })
```

The `<host>-module-<name>` directory naming groups modules with their
host plugin in a sorted listing.

## Wire into the host

```ts
// apps/host/src/plugins.ts
import templatesPlugin from "@plugin/plugin-templates";
import markdownModule from "@plugin/templates-module-markdown";

export const plugins = [
  // …
  templatesPlugin,
  markdownModule,
];
```

And the workspace dependency in `apps/host/package.json`:

```json
{
  "dependencies": {
    "@plugin/templates-module-markdown": "workspace:*"
  }
}
```

## Manifest anatomy

```ts
// plugins/templates-module-markdown/src/index.ts
import { defineModule } from "@plugin/core";
import { templateFormattersExtensionPoint }
  from "@plugin/plugin-templates/extensionPoints";

export default defineModule({
  id: "templates-module-markdown",
  extends: "templates",                   // host plugin id
  contributes: {
    contributesTo: [templateFormattersExtensionPoint],
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(templateFormattersExtensionPoint, {
      name: "markdown",
      format(input) {
        return renderMarkdown(input);
      },
    });
  },
});
```

## Anchoring rules

A module …

1. **Must declare a host.** `defineModule` requires `extends`.
2. **Must install with its host.** The host validates that the
   `extends` plugin id is in the activation set.
3. **Contributes only to extension points owned by its host plugin.**
   Attempting to contribute to a sibling plugin's point fails
   validation.
4. **Cannot define routes, tables, or top-level navigation.** Those
   require a real plugin.

## Next steps

- [Extension points](../framework/extension-points.md) — the slot a
  module contributes to.
- [Run the host](./run-the-host.md)
