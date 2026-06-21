---
title: Plugin model
description: Manifest fields, contribution ownership, and runtime context.
sidebar_position: 4
---

# Plugin model

A plugin's manifest is **pure data**. `definePlugin()` returns the
manifest object unchanged after freezing it; no plugin code runs at
import time. The host walks the manifest as data during validation and
again as data during activation.

## Manifest shape

```ts
definePlugin({
  id: string,
  version: string,
  contributes: PluginContributes,
  consumes?: ApiRef<unknown>[],
  activate?(ctx: PluginContext): void | Promise<void>,
});
```

### `id`

The stable identifier for the plugin. Every contribution is qualified
by this id at the host layer:

- `${pluginId}.${apiRef.id}`
- `${pluginId}.${serverAction.name}`
- `${pluginId}.${stateMachineName}`
- `${pluginId}.${realtimeTopic.name}`

### `version`

A semver string. Today the host records it; tomorrow it gates
compatibility checks.

### `contributes`

The single source of truth for what the plugin owns. Each field maps
to one registry the host builds at boot.

| Field | Owns | Read more |
| --- | --- | --- |
| `apiRefs` | typed cross-plugin API refs the plugin **owns** (others consume them) | [Refs and registries](./refs-and-registries.md) |
| `extensionPoints` | typed contribution slots the plugin **owns** | [Extension points](../framework/extension-points.md) |
| `contributesTo` | extension points **owned by another plugin** that this plugin contributes to | [Extension points](../framework/extension-points.md) |
| `serverActions` | server actions the plugin handles | [Server actions](../framework/server-actions.md) |
| `tables` | Drizzle tables the plugin owns | [Tables and storage](../framework/tables.md) |
| `stateMachines` | xstate state machine specs | [State machines](../framework/state-machines.md) |
| `realtime` | typed realtime topics | [Realtime](../framework/realtime.md) |
| `extensions` | frontend extension contributions (pages, nav items, widgets) | [Frontend system](../framework/frontend-system/index.md) |
| `routes` | route refs the plugin owns | [Frontend system](../framework/frontend-system/index.md) |
| `accessControl` | persona kinds, predicates, policies, vocabulary | [Access control](../framework/access-control.md) |
| `sections` | declarative config sections the plugin schema-owns | [Configuration](../framework/configuration.md) |

### `consumes`

The API refs this plugin reads at runtime. Every ref the plugin
references in `ctx.api.get(...)` or `ctx.deps` must be listed here.
The host validates this declaration before activation.

### `activate`

The one function with side effects. Receives a **plugin-scoped**
context with `logger`, `config`, `auditor`, `db`, `api`,
`extensionPoints`, `stateMachines`, `realtime`, and `ops` surfaces. A
plugin cannot reach beyond its declared surfaces from inside
`activate`.

## Contribution ownership

The plugin that contributes a surface owns that surface. The host
enforces this at validation time and again at runtime via the
plugin-scoped context:

- A plugin registers API ref implementations only for refs in its own
  `contributes.apiRefs`.
- A plugin declares server actions only for actions in its own
  `contributes.serverActions`.
- A plugin spawns state machines only for qualified machine names it
  owns.
- A plugin publishes realtime topics only for topics it owns.
- A plugin emits audit channels only for channels it declares, and
  cannot emit framework-reserved channels.

## Cross-plugin work

Cross-plugin work has four legitimate paths:

1. **API refs** for service-style reads.
2. **Extension points** for many-to-one contributions.
3. **Server actions** for policy-gated mutations.
4. **Realtime topics** for fire-and-forget notifications.

A direct import of another plugin's mutable state is rejected by
`__tests__/boundary.test.ts` and the
`framework/no-cross-plugin-imports` ESLint rule.

## Activation order

The host topologically sorts plugins by API-ref `consumes` edges.
Activation runs in that order. Extension-point contributions do **not**
create activation-order edges, so owners should not assume the full
contribution set is available inside their own `activate()` body. See
[Backend system → Lifecycle](../framework/backend-system/lifecycle.md).

## Next steps

- [Module model](./module-model.md)
- [Host runtime](./host-runtime.md)
- [Server actions](../framework/server-actions.md)
