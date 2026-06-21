---
title: Registries
description: Runtime registry ownership and lookup contracts.
sidebar_position: 2
---

# Registries

Registries are the backend system's runtime indexes. They convert manifest
contributions into lookup surfaces with explicit ownership rules.

| Registry | Owns | Write path | Read path |
| --- | --- | --- | --- |
| `ApiRegistry` | API ref implementations | `ctx.api.register()` | `ctx.api.get()` |
| `ExtensionPointRegistry` | extension-point contributions | `ctx.extensionPoints.contribute()` | owner or host reads |
| `ServerActionRegistry` | server actions | activation registration | `run()` |
| `StateMachineRegistry` | state machine specs | activation registration | server-action context |
| `TableRegistry` | Drizzle tables | activation registration | plugin-scoped DB context |
| `RealtimeBus` | realtime topics | activation registration | publish and subscribe |
| `AccessControlRegistry` | access vocabulary and policies | manifest merge | policy evaluator |

## Ownership rule

A plugin can register or publish only to surfaces it owns. A plugin that needs a
sibling capability must declare the dependency and use the appropriate registry
surface instead of importing implementation state.
