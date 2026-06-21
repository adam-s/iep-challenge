---
title: Host runtime
description: createHost, validation, activate.
sidebar_position: 7
---

# Host runtime

The host runtime is the layer that turns a list of plugin manifests
into a running application. It lives in `@plugin/runtime`. The
public entry point is `createHost`.

## `createHost({ plugins })`

```ts
import { createHost } from "@plugin/runtime";
import { plugins } from "./plugins.js";

const host = await createHost({ plugins });
```

`createHost`:

1. **Validates every manifest** as pure data. No plugin code runs
   during this phase.
2. **Builds ownership maps** for API refs, extension points, server
   actions, state machines, tables, realtime topics, audit emitters,
   and access-control vocabulary.
3. **Constructs registries** from the maps.
4. **Topologically sorts plugins** by API-ref `consumes` edges.
5. **Activates plugins** in that order, passing each one a
   plugin-scoped context.

If any validation step fails, the host throws and activation never
runs. The first failure halts the boot — the host never tries to
activate an inconsistent graph.

## Validation phase

The validation phase checks, at minimum:

- duplicate plugin ids,
- duplicate qualified action / table / topic / machine names,
- unresolved API refs (a `consumes` ref that no plugin contributes),
- unresolved extension points (a `contributesTo` that names a point
  no plugin owns),
- module anchoring (`extends` names a plugin in the set),
- access-control vocabulary consistency,
- server-action policy refs resolving to known policies,
- target-shape declarations covering every `$target.<field>` path the
  policy expression references.

Each failure surfaces with a message that names the plugin and the
offending field.

## Activation phase

`activate()` receives a plugin-scoped context:

```ts
activate(ctx) {
  ctx.logger.info("activating");

  // declare a frontend route ref binding
  ctx.routes.bind(messagesRoute, "/messages/:conversationId");

  // register an api impl
  ctx.api.register(messagesApiRef, makeMessagesApi(ctx));

  // contribute to a host plugin's point
  ctx.extensionPoints.contribute(navigationPoint, /* … */);
}
```

`activate` may be `async`. The host awaits it before activating the
next plugin in the order.

## Server-action pipeline

Once activation completes, server actions run through a fixed
pipeline:

```text
┌─────────────────────────────────────────────────────────────┐
│ host.run(qualifiedName, rawInput)                           │
└─────────────────────────────────────────────────────────────┘
        │
        ▼
   1. validateInput(rawInput)
        │
        ▼
   2. resolve deps (ApiRefs declared on the action)
        │
        ▼
   3. normalize(input, ctx) → target bag
        │
        ▼
   4. resolve acting principal
        │
        ▼
   5. evaluate policy(target, principal)
        │           │
        │           └─ deny → write framework-owned audit row,
        │                     throw to caller
        │
        ▼
   6. handler(input, ctx) → output
        │
        ▼
   7. (success audit emitted by handler, where applicable)
```

The pipeline is the same for every server action regardless of which
plugin owns it. The plugin author writes the `handler`; the host owns
every other step.

## Post-activation reads

Extension-point contributions do not create activation-order edges.
A plugin that consumes its own extension point during `activate()`
may see a partial set. Choices:

- read the point lazily at the moment of use (e.g. in a server
  action),
- read it from host-level glue after `activate()` returns,
- add a dedicated post-activation hook to the runtime if the framework
  needs one.

## Test host

`@plugin/runtime` exposes `createTestHost(...)` with the same shape as
`createHost` but configured for in-memory tests. Tests use it to
compose any subset of plugins and reach the registries directly:

```ts
import { createTestHost } from "@plugin/runtime";

const host = createTestHost({ plugins: [messagesPlugin] });
const messages = host.apiRegistry.get(messagesApiRef);
```

See [Testing](../framework/testing.md) for the full pattern.

## Next steps

- [Backend system](../framework/backend-system/index.md)
- [Registries](../framework/backend-system/registries.md)
- [Lifecycle](../framework/backend-system/lifecycle.md)
