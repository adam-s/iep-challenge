---
title: Framework
description: Plugin, module, extension, service, and access-control architecture.
sidebar_position: 1
sidebar_label: Overview
---

# Framework

The framework is the contract surface between the host and a plugin.
This section covers every contribution shape a plugin declares —
plugin and module manifests, extension points, services, server
actions, state machines, realtime, tables, configuration, audit,
access control, and testing — plus the lifecycle the host runs
across them.

If you are new to the project, read these first:

1. [Plugin system](./plugin-system.md)
2. [Module system](./module-system.md)
3. [Extension points](./extension-points.md)
4. [Services](./services.md)
5. [Backend system](./backend-system/index.md)
6. [Frontend system](./frontend-system/index.md)
7. [Access control](./access-control.md)

The deeper contract surfaces are:

- [Server actions](./server-actions.md)
- [State machines](./state-machines.md)
- [Realtime](./realtime.md)
- [Tables and storage](./tables.md)
- [Audit](./audit.md)
- [Configuration](./configuration.md)
- [Testing](./testing.md)

For source-level inventory, see [Reference](/reference/generated-index)
— it is regenerated from the workspace by `pnpm docs:generate`.
