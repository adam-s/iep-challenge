---
title: Refs and registries
description: Typed opaque references and the registries that bind implementations.
sidebar_position: 6
---

# Refs and registries

A **ref** is the contract. A **registry** is where the host binds an
implementation to the contract. Refs flow through plugin code as plain
values; registries are constructed by `createHost` and live on the
runtime.

## The ref family

| Ref | Created with | Binds | Read more |
| --- | --- | --- | --- |
| `ApiRef<T>` | `createApiRef<T>({ id })` | Service surface implementing `T` | [Services](../framework/services.md) |
| `ActionRef<I, O>` | `createActionRef<I, O>({ id })` | Server action with input `I`, output `O` | [Server actions](../framework/server-actions.md) |
| `RouteRef<P>` | `createRouteRef({ id, params })` | URL pattern owned by this plugin | [Frontend system](../framework/frontend-system/index.md) |
| `ExternalRouteRef<P>` | `createExternalRouteRef({ id, params })` | URL the host binds to another plugin's internal ref | [Frontend system](../framework/frontend-system/index.md) |
| `ExtensionPoint<T>` | `createExtensionPoint<T>({ id })` | Multi-value contribution slot | [Extension points](../framework/extension-points.md) |
| `RealtimeTopic<P>` | `createRealtimeTopic<P>({ name })` | Pub/sub channel with payload `P` | [Realtime](../framework/realtime.md) |
| `ExtensionDataRef<V>` | `createExtensionDataRef<V>({ id })` | Datum produced by a frontend extension | [Frontend system](../framework/frontend-system/index.md) |

Every ref:

- carries an **id** (a string the host qualifies with the owning
  plugin's id),
- carries a **phantom type** that compiles away at runtime,
- is created with `create*` (not `define*` — see
  [Naming conventions](./naming-conventions.md)).

## The registries

The host constructs one registry per ref family at `createHost(...)`
time, validates all declared refs, and exposes them to plugin code
through plugin-scoped contexts.

| Registry | Lifecycle verb | Read verbs |
| --- | --- | --- |
| `ApiRegistry` | `register(ref, impl)` | `get(ref)`, `has(id)`, `list()` |
| `ExtensionPointRegistry` | `declarePoint(point)` then `contribute(point, item)` | owner reads aggregated set |
| `ServerActionRegistry` | host registers from `contributes.serverActions` | `run(qualifiedName, input)` |
| `StateMachineRegistry` | host registers from `contributes.stateMachines` | server-action context |
| `TableRegistry` | host registers from `contributes.tables` | plugin-scoped DB context |
| `RealtimeBus` | `declareTopic(topic)` then `publish(topic, payload)` | `subscribe(topic, fn)` |

The verbs differ because the lifecycles differ. ApiRefs are
register-once and single-value. Extension points are declare-once and
contribute-many. Topics are declare-once and publish-many. The verb
matches the lifecycle, not the implementation type.

## Ownership invariants

A plugin can write to a registry only via its plugin-scoped context.
The context only exposes write methods for refs the plugin owns:

```ts
activate(ctx) {
  // OK — messagesApiRef is in contributes.apiRefs
  ctx.api.register(messagesApiRef, messagesImpl);

  // RUNTIME ERROR — not in this plugin's apiRefs
  ctx.api.register(meetingsApiRef, fakeImpl);
}
```

The host's validation phase builds the ownership maps before any
`activate` runs.

## Why opaque tokens

A ref is opaque on purpose. The consumer sees the **type**, not the
**implementation**. The consumer cannot reach into the implementation
and pull out an internal helper, cannot import the module the
implementation lives in, and cannot pass a sibling plugin's class
instance through the public surface.

Decoupling the contract from the implementation is what lets the host
swap implementations at boot — for tests, for deployment-specific
overrides, for the `service-cache` adapter in front of a slow
implementation. The plugin code never changes.

## Next steps

- [Host runtime](./host-runtime.md)
- [Naming conventions](./naming-conventions.md)
- [Backend system → Registries](../framework/backend-system/registries.md)
