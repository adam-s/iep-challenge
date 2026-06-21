---
title: The five concepts
description: Plugin, module, ref, extension, activate — the smallest unit of vocabulary.
sidebar_position: 2
---

# The five concepts

Five concepts cover the whole framework. Learn these and the rest of
the docs are reading comprehension.

## 1. Plugin

A self-contained domain unit. Created with `definePlugin({ ... })`.
A plugin owns tables, server actions, API refs, React components,
pages, state machines, and audit channels for its domain.

```ts
export default definePlugin({
  id: "messages",
  version: "0.0.0",
  contributes: { /* … */ },
  consumes: [ /* sibling apiRefs */ ],
  activate(ctx) { /* one-shot init */ },
});
```

A plugin **never** imports another plugin's mutable state. It reads a
sibling's typed `apiRefs` or `extensionPoints` subpath export.

## 2. Module

A contribution package anchored to **one** host plugin. Created with
`defineModule({ id, extends, ... })`. A module declares the plugin it
extends and contributes to extension points the host plugin owns.

```ts
export default defineModule({
  id: "templates-module-markdown",
  extends: "templates",
  contributes: { /* contributesTo a host plugin's points */ },
  activate(ctx) { /* register contributions */ },
});
```

A module does not own a domain. It does not declare tables, top-level
navigation, or routes.

## 3. Ref

A typed opaque token naming a thing. The plugin holds the **ref**; the
host binds the **implementation** at activation. Refs come in a small
family:

- `ApiRef<T>` — a typed cross-plugin API surface.
- `ActionRef<I, O>` — a typed handle to a server action.
- `RouteRef<P>` / `ExternalRouteRef<P>` — a typed URL with params.
- `ExtensionPoint<T>` — a typed contribution slot.
- `RealtimeTopic<P>` — a typed pub/sub channel.
- `ExtensionDataRef<V>` — a typed datum a frontend extension produces.

Every ref is created with `create*` and carries an id plus a phantom
type. Carrying the type through the ref is what lets the consumer get
fully-typed handlers without a runtime cast.

## 4. Extension

A contribution to the host's extension tree. The most common shape is
a UI extension built from a blueprint:

```ts
PageBlueprint.create({
  name: "messages-inbox",
  path: "/messages",
  element: <Inbox />,
});

NavItemBlueprint.create({
  name: "messages-nav",
  to: "/messages",
  label: "Messages",
});
```

Extensions resolve into a host-owned tree at boot. The host renders
them at the application's attachment points.

## 5. Activate

The one function on the plugin manifest that has side effects.
`activate(ctx)` runs once per host boot in topologically-sorted
order, with a plugin-scoped runtime context.

```ts
activate(ctx) {
  ctx.api.register(messagesApiRef, makeMessagesApi(ctx));
  ctx.extensionPoints.contribute(/* … */);
}
```

The activation context is **plugin-scoped**: a plugin can only
register against APIs and extension points it owns or contributes to.
The host's validator builds the ownership maps before any `activate()`
runs.

## How they compose

```text
                       ┌────────────────────────────────┐
                       │ Plugin A                       │
                       │   contributes:                 │
                       │     apiRefs:        [aApi]     │ ◄──┐
                       │     extensionPoints:[aPoint]   │ ◄──┤
                       │   activate(ctx):               │    │
                       │     ctx.api.register(aApi, …)  │    │
                       └────────────────────────────────┘    │
                                                             │
                       ┌────────────────────────────────┐    │
                       │ Plugin B                       │    │
                       │   consumes: [aApi]             │────┘
                       │   activate(ctx):               │
                       │     const api =                │
                       │       ctx.api.get(aApi)        │
                       └────────────────────────────────┘

                       ┌────────────────────────────────┐
                       │ Module M (extends "A")         │
                       │   contributesTo: [aPoint]      │────► aPoint
                       └────────────────────────────────┘
```

## Next steps

- [The four accessors](./accessors.md)
- [Plugin model](./plugin-model.md)
- [Refs and registries](./refs-and-registries.md)
