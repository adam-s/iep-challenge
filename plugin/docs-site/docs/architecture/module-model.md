---
title: Module model
description: What a module can and cannot declare, anchoring rules.
sidebar_position: 5
---

# Module model

A module extends **one** host plugin. The shape is nearly the same as
a plugin manifest with two changes: `extends` is required, and the
contribution surface is narrower.

## Manifest shape

```ts
defineModule({
  id: string,
  extends: string,                // host plugin id
  contributes?: ModuleContributes,
  activate?(ctx: ModuleContext): void | Promise<void>,
});
```

### `extends`

The id of the host plugin. The host validator requires the host
plugin to be in the activation set before the module is allowed to
load.

## What a module can contribute

A module can contribute to extension points the host plugin owns:

- `contributesTo: [hostPlugin.somePoint]`
- `accessControl` vocabulary (predicates, predicate registrations,
  policies) for the host plugin's domain.

A module can also reach the runtime context to register lookups,
caches, or background jobs the host plugin's extension point expects.

## What a module cannot contribute

A module **cannot**:

- declare `apiRefs` it owns (that belongs to a plugin),
- declare `extensionPoints` it owns,
- declare `tables`,
- declare top-level `extensions` like pages, routes, or nav items
  (those are domain surfaces and belong to a plugin),
- declare `serverActions` (server actions belong to the plugin whose
  domain they mutate),
- contribute to extension points owned by a **different** plugin
  (only the declared host).

The host validator rejects each of these.

## Why the narrower surface

Modules are a coordination tool, not a unit of domain ownership. A
module says, "I add behavior to plugin X's existing slot." If a
package needs its own routes, its own tables, or its own server
actions, it is a plugin — give it a top-level id and let other code
extend it through its own extension points.

## Naming

Modules are named `<host>-module-<name>` so they sort next to their
host plugin in any directory listing:

- `plugins/templates/`
- `plugins/templates-module-markdown/`
- `plugins/audiences/`
- `plugins/audiences-module-rights-graph/`

The naming is a convention, not a runtime check.

## Next steps

- [Extension points](../framework/extension-points.md)
- [Refs and registries](./refs-and-registries.md)
