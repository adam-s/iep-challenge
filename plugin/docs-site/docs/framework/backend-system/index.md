---
title: Backend system
description: How the host validates plugin manifests and activates runtime registries.
sidebar_position: 1
---

# Backend system

The backend system is the runtime composition layer. It receives a list of
plugin values, validates their manifests as data, constructs the reference
graph, and activates plugins with scoped runtime contexts.

## Lifecycle

1. `createHost()` validates every plugin manifest before any plugin code runs.
2. The host builds ownership maps for API refs, extension points, server
   actions, state machines, tables, realtime topics, audit emitters, and
   access-control vocabulary.
3. `activate()` creates runtime registries and activates plugins in dependency
   order.
4. Server actions run through the registry pipeline:
   `validateInput`, dependency resolution, `normalize`, policy evaluation, and
   handler invocation.

## Design constraints

- Manifests are data. Validation must not call plugin code.
- Runtime contexts are scoped to the calling plugin.
- Cross-plugin work goes through declared APIs, extension points, or server
  actions.
- Access-control denials fail closed and write framework-owned audit rows.

## Primary source files

- `packages/core/src/types.ts`
- `packages/core/src/definePlugin.ts`
- `packages/core/src/defineModule.ts`
- `packages/runtime/src/createHost.ts`
- `packages/runtime/src/activate.ts`
- `packages/runtime/src/serverActionRegistry.ts`
