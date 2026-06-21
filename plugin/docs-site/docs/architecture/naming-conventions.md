---
title: Naming conventions
description: create*, define*, use*, getServer*.
sidebar_position: 8
---

# Naming conventions

The function-prefix convention encodes what the function returns and
where it can be used. Each prefix is load-bearing — picking the wrong
one signals the wrong intent to every future reader.

| Prefix | Returns | Examples |
| --- | --- | --- |
| `create*` | A typed reference, registry, or runtime handle. The returned value is an opaque token the host binds an implementation to. | `createApiRef`, `createActionRef`, `createRouteRef`, `createExternalRouteRef`, `createExtensionPoint`, `createRealtimeTopic`, `createExtensionDataRef`, `createExtension`, `createHost`, `createMutator`, `createResolver` |
| `define*` | A plugin contribution payload. The returned value plugs into a `contributes.<slot>` field on a plugin manifest. | `definePlugin`, `defineModule`, `defineServerAction`, `defineStateMachine` |
| `use*` | A client-only React hook. | `useApi`, `useServerAction`, `useRouteRef` |
| `getServer*` | A server-side accessor that reaches the host. | `getServerApi` |

## Fresh-reader heuristic

If the result has an `.id` and serves as a typed key, it is `create*`.
If the result is something the plugin's `contributes` map lists, it is
`define*`.

## Registry method verbs

Registry classes share a core verb set with lifecycle-specific
additions:

| Verb | Use |
| --- | --- |
| `register(...)` | Declare-once write to a single-value registry (ApiRegistry, ServerActionRegistry, StateMachineRegistry, TableRegistry). |
| `declarePoint(...)` | Declare-once write to a multi-value accumulator (ExtensionPointRegistry). |
| `declareTopic(...)` | Declare-once write to a pub-sub slot (RealtimeBus). |
| `contribute(...)` | Append to a declared multi-value slot (ExtensionPointRegistry). |
| `publish(...)` | Fan-out to a declared pub-sub slot (RealtimeBus). |

The verbs differ because the lifecycles differ:

- ApiRefs are register-once and single-value.
- Extension points are declare-once and contribute-many.
- Topics are declare-once and publish-many.

Secondary introspection — `get`, `has`, `list`, `ids` — is consistent
across registries where the lifecycle makes the operation meaningful.

## Naming framework symbols

A few small rules for picking names inside the framework:

- The thing a plugin reads is the **noun**: `messagesApiRef`,
  `templateFormattersExtensionPoint`. Not `messagesService`,
  `templateFormatters`.
- The factory that constructs it carries the matching verb prefix:
  `createApiRef`, `createExtensionPoint`.
- Avoid `Manager`, `Helper`, `Util`. They name the shape, not the
  thing.

## Why every prefix earns its place

A reader who scans an import line should know, without opening the
file, whether the symbol is a contract token, a contribution payload,
a hook, or a server-side accessor. The prefix is the type at the
import site.
