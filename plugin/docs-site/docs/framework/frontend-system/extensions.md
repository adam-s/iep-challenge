---
title: Frontend extensions
description: The extension tree, data refs, and typed inputs.
sidebar_position: 2
---

# Frontend extensions

Pages, nav items, and panels share a common primitive: the
**extension**. An extension is a typed contribution to the host's
extension tree. The host resolves the tree at boot and hands each
node a typed bag of inputs from its declared dependencies.

## Create an extension

```ts
import { createExtension, createExtensionDataRef } from "@plugin/core";

const titleDataRef = createExtensionDataRef<string>({
  id: "messages.inbox.title",
});

export const inboxExtension = createExtension({
  name: "inbox",
  attachTo: { id: "core.routes", input: "routes" },
  output: [titleDataRef],
  factory(ctx) {
    return [titleDataRef, "Inbox"];
  },
});
```

Each extension declares:

- a **name** scoped under the owning plugin id,
- an **attach point** naming the parent extension and the input slot,
- a list of **output data refs** the extension produces,
- a list of **inputs** the extension consumes from child extensions,
- a **factory** that produces typed outputs from typed inputs.

## Blueprints

Most plugin code never writes a raw `createExtension` call.
Blueprints — `PageBlueprint`, `NavItemBlueprint`, and the like —
wrap the lower-level primitive with the inputs/outputs already
shaped for the slot:

```tsx
PageBlueprint.create({
  name: "messages-inbox",
  path: "/messages",
  element: <Inbox />,
});
```

is approximately equivalent to a `createExtension` that attaches to
`core.routes`, outputs a route record, and provides the element. The
blueprint is a focused factory; the underlying tree is the contract.

## Extension data refs

A data ref is the typed currency the tree passes between nodes:

```ts
import { createExtensionDataRef } from "@plugin/core";

export const navItemDataRef = createExtensionDataRef<{
  to: string;
  label: string;
}>({ id: "core.nav.item" });
```

A node `output`-s a value typed by the ref. A parent node `input`-s
the aggregated values from its children. The host carries the type
through the tree, so the parent does not cast.

## Why a tree rather than a flat registry

The tree composes. A nav-group extension can take many nav-item
inputs and emit a single grouped nav output. The catch-all router
extension can take many page inputs and emit one resolved route
table. The shape of the tree is the shape of the application.

A flat registry would force every extension owner to reinvent the
collection logic. The tree gives one collection mechanism — typed
inputs — for every parent.

## Ordering

Frontend extension contributions, like extension-point contributions,
do not create activation-order edges. Owners should not read their
own input list during `activate()` if they need the complete set —
they read it at render time, which is after the tree has resolved.

## Next steps

- [Extension points](../extension-points.md)
- [Frontend overview](./index.md)
